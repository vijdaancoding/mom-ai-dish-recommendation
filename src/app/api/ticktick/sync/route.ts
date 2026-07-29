import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";

import { replaceGroceries } from "@/lib/queries";
import {
  findGroceryProject,
  getProjectData,
  isConnected,
  listProjects,
  tasksToItems,
} from "@/lib/ticktick";

export const runtime = "nodejs";
export const maxDuration = 30;

/**
 * GET with ?debug=1 is the setup spike: it reports exactly what the API hands
 * back, so you can see whether the SHARED grocery list is visible and whether
 * completed tasks come through. Run this once before trusting the sync.
 */
export async function GET(request: Request) {
  if (!(await isConnected())) {
    return NextResponse.json(
      { error: "TickTick is not connected" },
      { status: 409 },
    );
  }

  const debug = new URL(request.url).searchParams.get("debug") === "1";
  if (!debug) {
    return NextResponse.json({ connected: true });
  }

  try {
    const projects = await listProjects();
    const target = await findGroceryProject();

    if (!target) {
      return NextResponse.json({
        verdict:
          "The grocery list was NOT found. If it is shared rather than owned, this is the shared-project limitation — try connecting as the account that owns the list, or fall back to screenshot import.",
        lookingFor: process.env.TICKTICK_LIST_NAME ?? "Groceries",
        visibleProjects: projects.map((p) => ({ id: p.id, name: p.name })),
      });
    }

    const data = await getProjectData(target.id);
    const { items, sawCompletedTasks } = tasksToItems(data.tasks ?? []);

    return NextResponse.json({
      verdict: sawCompletedTasks
        ? "Working. Completed tasks come through, so checked = bought maps correctly."
        : "List is visible, but NO completed tasks were returned. Either nothing is checked off right now, or the API omits completed tasks — check an item off in TickTick and re-run this to tell the two apart.",
      project: { id: target.id, name: target.name },
      taskCount: data.tasks?.length ?? 0,
      sawCompletedTasks,
      sampleRawTasks: (data.tasks ?? []).slice(0, 5),
      mappedItems: items,
      visibleProjects: projects.map((p) => ({ id: p.id, name: p.name })),
    });
  } catch (error) {
    console.error("ticktick debug failed", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Debug failed" },
      { status: 502 },
    );
  }
}

export async function POST() {
  if (!(await isConnected())) {
    return NextResponse.json(
      { error: "TickTick is not connected" },
      { status: 409 },
    );
  }

  try {
    const project = await findGroceryProject();
    if (!project) {
      return NextResponse.json(
        {
          error: `Couldn't find a list called "${
            process.env.TICKTICK_LIST_NAME ?? "Groceries"
          }" in TickTick.`,
        },
        { status: 404 },
      );
    }

    const data = await getProjectData(project.id);
    const { items, sawCompletedTasks } = tasksToItems(data.tasks ?? []);

    if (items.length === 0) {
      return NextResponse.json(
        { error: `"${project.name}" came back empty — nothing to import.` },
        { status: 422 },
      );
    }

    await replaceGroceries(items, "ticktick");
    revalidatePath("/pantry");
    revalidatePath("/");

    return NextResponse.json({
      imported: items.length,
      bought: items.filter((i) => i.bought).length,
      // Surfaced so the UI can warn rather than silently importing a pantry
      // where nothing is marked as bought.
      sawCompletedTasks,
    });
  } catch (error) {
    console.error("ticktick sync failed", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Sync failed" },
      { status: 502 },
    );
  }
}
