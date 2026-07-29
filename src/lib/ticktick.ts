import "server-only";

import { eq } from "drizzle-orm";

import { db } from "./db";
import { tokens } from "./schema";

const AUTH_URL = "https://ticktick.com/oauth/authorize";
const TOKEN_URL = "https://ticktick.com/oauth/token";
const API_BASE = "https://api.ticktick.com/open/v1";
const PROVIDER = "ticktick";

export type TickTickProject = {
  id: string;
  name: string;
  closed?: boolean;
  kind?: string;
};

export type TickTickTask = {
  id: string;
  projectId: string;
  title: string;
  /** 0 = open, 2 = completed. See the caveat in `syncGroceries`. */
  status?: number;
  completedTime?: string;
};

export type ProjectData = {
  project: TickTickProject;
  tasks: TickTickTask[];
};

export function isConfigured(): boolean {
  return Boolean(
    process.env.TICKTICK_CLIENT_ID &&
      process.env.TICKTICK_CLIENT_SECRET &&
      process.env.TICKTICK_REDIRECT_URI,
  );
}

const SCOPE = "tasks:read tasks:write";

export function authorizeUrl(state: string): string {
  // Built by hand rather than with URLSearchParams: that encodes the space in
  // `scope` as "+", and OAuth servers commonly reject anything but "%20"
  // there. encodeURIComponent gives us %20.
  const params = [
    ["client_id", process.env.TICKTICK_CLIENT_ID!],
    ["scope", SCOPE],
    ["state", state],
    ["redirect_uri", process.env.TICKTICK_REDIRECT_URI!],
    ["response_type", "code"],
  ]
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join("&");

  return `${AUTH_URL}?${params}`;
}

type TokenResponse = {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
};

async function requestToken(body: Record<string, string>): Promise<void> {
  const credentials = Buffer.from(
    `${process.env.TICKTICK_CLIENT_ID}:${process.env.TICKTICK_CLIENT_SECRET}`,
  ).toString("base64");

  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${credentials}`,
    },
    body: new URLSearchParams({
      client_id: process.env.TICKTICK_CLIENT_ID!,
      client_secret: process.env.TICKTICK_CLIENT_SECRET!,
      scope: SCOPE,
      redirect_uri: process.env.TICKTICK_REDIRECT_URI!,
      ...body,
    }),
  });

  if (!response.ok) {
    throw new Error(
      `TickTick token request failed (${response.status}): ${await response.text()}`,
    );
  }

  const data = (await response.json()) as TokenResponse;
  const expiresAt = new Date(Date.now() + (data.expires_in ?? 3600) * 1000);

  await db
    .insert(tokens)
    .values({
      provider: PROVIDER,
      accessToken: data.access_token,
      refreshToken: data.refresh_token ?? null,
      expiresAt,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: tokens.provider,
      set: {
        accessToken: data.access_token,
        // Keep the existing refresh token if this response didn't include one.
        ...(data.refresh_token ? { refreshToken: data.refresh_token } : {}),
        expiresAt,
        updatedAt: new Date(),
      },
    });
}

export async function exchangeCode(code: string): Promise<void> {
  await requestToken({ code, grant_type: "authorization_code" });
}

export async function isConnected(): Promise<boolean> {
  const rows = await db
    .select({ provider: tokens.provider })
    .from(tokens)
    .where(eq(tokens.provider, PROVIDER))
    .limit(1);
  return rows.length > 0;
}

export async function disconnect(): Promise<void> {
  await db.delete(tokens).where(eq(tokens.provider, PROVIDER));
}

/**
 * Return a usable access token, refreshing if it's within 60s of expiry.
 * A sync that silently starts failing an hour after setup is worse than no
 * sync at all, so refresh failures throw loudly rather than returning stale.
 */
async function accessToken(): Promise<string> {
  const rows = await db
    .select()
    .from(tokens)
    .where(eq(tokens.provider, PROVIDER))
    .limit(1);
  const row = rows[0];
  if (!row) throw new Error("TickTick is not connected");

  if (row.expiresAt.getTime() - Date.now() > 60_000) {
    return row.accessToken;
  }

  if (!row.refreshToken) {
    throw new Error(
      "TickTick access token expired and no refresh token is stored — reconnect.",
    );
  }

  await requestToken({
    refresh_token: row.refreshToken,
    grant_type: "refresh_token",
  });

  const refreshed = await db
    .select()
    .from(tokens)
    .where(eq(tokens.provider, PROVIDER))
    .limit(1);
  return refreshed[0]!.accessToken;
}

async function api<T>(path: string): Promise<T> {
  const token = await accessToken();
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(
      `TickTick ${path} failed (${response.status}): ${await response.text()}`,
    );
  }
  return (await response.json()) as T;
}

export function listProjects(): Promise<TickTickProject[]> {
  return api<TickTickProject[]>("/project");
}

export function getProjectData(projectId: string): Promise<ProjectData> {
  return api<ProjectData>(`/project/${projectId}/data`);
}

/** Find the grocery list by name, case-insensitively. */
export async function findGroceryProject(
  name = process.env.TICKTICK_LIST_NAME ?? "Groceries",
): Promise<TickTickProject | null> {
  const projects = await listProjects();
  const needle = name.trim().toLowerCase();
  return (
    projects.find((p) => p.name.trim().toLowerCase() === needle) ??
    projects.find((p) => p.name.trim().toLowerCase().includes(needle)) ??
    null
  );
}

/**
 * Map TickTick tasks to grocery items.
 *
 * IMPORTANT CAVEAT, and the thing the setup spike is meant to settle: the Open
 * API's project-data endpoint is documented around open tasks, and may not
 * return completed ones at all. Two possible shapes:
 *
 *   1. Completed tasks ARE returned, carrying status 2. Then status is the
 *      bought/not-bought signal and this maps cleanly.
 *   2. Completed tasks are OMITTED. Then everything returned is still-to-buy,
 *      and we cannot see what was bought from this endpoint alone.
 *
 * We handle (1) correctly and detect (2) so the sync route can say so plainly
 * rather than quietly importing an empty pantry.
 */
export function tasksToItems(tasks: TickTickTask[]) {
  const items = tasks
    .map((task) => ({
      name: task.title.trim().toLowerCase(),
      bought: task.status === 2 || Boolean(task.completedTime),
    }))
    .filter((item) => item.name.length > 0);

  return {
    items,
    sawCompletedTasks: items.some((i) => i.bought),
  };
}
