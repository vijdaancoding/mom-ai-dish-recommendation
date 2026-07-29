import "server-only";

import { and, desc, eq, gte, sql } from "drizzle-orm";

import { db } from "./db";
import {
  cookedLog,
  dishes,
  groceries,
  settings,
  staples,
  type Dish,
  type Grocery,
  type Staple,
} from "./schema";

/** The Monday of the current week, as a YYYY-MM-DD string. */
export function currentWeekOf(now = new Date()): string {
  const d = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  const day = d.getUTCDay(); // 0 = Sunday
  const diff = day === 0 ? 6 : day - 1;
  d.setUTCDate(d.getUTCDate() - diff);
  return d.toISOString().slice(0, 10);
}

export async function getDishes(): Promise<Dish[]> {
  return db.select().from(dishes).orderBy(dishes.name);
}

export async function getStaples(): Promise<Staple[]> {
  return db.select().from(staples).orderBy(staples.name);
}

export async function getGroceries(): Promise<Grocery[]> {
  return db
    .select()
    .from(groceries)
    .where(eq(groceries.weekOf, currentWeekOf()))
    .orderBy(groceries.name);
}

/** Dish names cooked in the last `days` days, most recent first. */
export async function getRecentlyCooked(
  days = 14,
): Promise<{ dishName: string; cookedAt: Date }[]> {
  const since = new Date();
  since.setDate(since.getDate() - days);
  return db
    .select({ dishName: cookedLog.dishName, cookedAt: cookedLog.cookedAt })
    .from(cookedLog)
    .where(gte(cookedLog.cookedAt, since))
    .orderBy(desc(cookedLog.cookedAt));
}

export async function getSetting(key: string): Promise<string | null> {
  const rows = await db
    .select()
    .from(settings)
    .where(eq(settings.key, key))
    .limit(1);
  return rows[0]?.value ?? null;
}

export async function setSetting(key: string, value: string): Promise<void> {
  await db
    .insert(settings)
    .values({ key, value })
    .onConflictDoUpdate({ target: settings.key, set: { value } });
}

/** When the current week's groceries were last imported, if ever. */
export async function getLastImport(): Promise<{
  at: Date;
  source: string;
} | null> {
  const rows = await db
    .select({ at: groceries.importedAt, source: groceries.source })
    .from(groceries)
    .where(eq(groceries.weekOf, currentWeekOf()))
    .orderBy(desc(groceries.importedAt))
    .limit(1);
  return rows[0] ?? null;
}

/**
 * Replace this week's groceries wholesale. An import is a snapshot of the
 * list, not a merge — a merge would silently keep items that were deleted
 * from the source list.
 */
export async function replaceGroceries(
  items: { name: string; bought: boolean }[],
  source: "ticktick" | "screenshot" | "manual",
): Promise<void> {
  const weekOf = currentWeekOf();
  await db.delete(groceries).where(eq(groceries.weekOf, weekOf));
  if (items.length === 0) return;
  await db.insert(groceries).values(
    items.map((item) => ({
      name: item.name.trim().toLowerCase(),
      bought: item.bought,
      weekOf,
      source,
    })),
  );
}

/**
 * Everything the model needs to reason about what can be cooked right now.
 * `inStock` is staples that are on hand plus groceries actually bought —
 * an unbought item on the list is a shopping intention, not an ingredient.
 */
export async function getPantryContext() {
  const [stapleRows, groceryRows, recent, health] = await Promise.all([
    getStaples(),
    getGroceries(),
    getRecentlyCooked(14),
    getSetting("health_notes"),
  ]);

  return {
    staples: stapleRows.filter((s) => s.inStock).map((s) => s.name),
    groceries: groceryRows.filter((g) => g.bought).map((g) => g.name),
    notBought: groceryRows.filter((g) => !g.bought).map((g) => g.name),
    recentlyCooked: recent.map((r) => ({
      name: r.dishName,
      daysAgo: Math.floor(
        (Date.now() - r.cookedAt.getTime()) / (1000 * 60 * 60 * 24),
      ),
    })),
    healthNotes: health,
  };
}

export async function logCooked(
  dishName: string,
  dishId?: number | null,
): Promise<void> {
  await db.insert(cookedLog).values({ dishName, dishId: dishId ?? null });
}

export async function countDishes(): Promise<number> {
  const rows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(dishes);
  return rows[0]?.count ?? 0;
}

export async function dishExists(name: string): Promise<boolean> {
  const rows = await db
    .select({ id: dishes.id })
    .from(dishes)
    .where(and(eq(sql`lower(${dishes.name})`, name.trim().toLowerCase())))
    .limit(1);
  return rows.length > 0;
}
