"use server";

import { eq, not } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { db } from "@/lib/db";
import { parseLines } from "@/lib/ingredients";
import { replaceGroceries, setSetting } from "@/lib/queries";
import { groceries, staples } from "@/lib/schema";

export async function toggleStaple(id: number) {
  await db
    .update(staples)
    .set({ inStock: not(staples.inStock) })
    .where(eq(staples.id, id));
  revalidatePath("/pantry");
}

export async function addStaple(form: FormData) {
  const name = String(form.get("name") ?? "")
    .trim()
    .toLowerCase();
  if (!name) return;
  await db
    .insert(staples)
    .values({ name, inStock: true })
    .onConflictDoNothing();
  revalidatePath("/pantry");
}

export async function removeStaple(id: number) {
  await db.delete(staples).where(eq(staples.id, id));
  revalidatePath("/pantry");
}

export async function toggleGrocery(id: number) {
  await db
    .update(groceries)
    .set({ bought: not(groceries.bought) })
    .where(eq(groceries.id, id));
  revalidatePath("/pantry");
}

/**
 * Manual/pasted entry. Everything typed here is treated as bought — you don't
 * paste a list of things you didn't buy.
 */
export async function saveGroceryText(form: FormData) {
  const items = parseLines(String(form.get("items") ?? "")).map((name) => ({
    name,
    bought: true,
  }));
  await replaceGroceries(items, "manual");
  revalidatePath("/pantry");
  revalidatePath("/");
}

/** Commit the reviewed output of a screenshot parse. */
export async function saveParsedGroceries(
  items: { name: string; bought: boolean }[],
) {
  await replaceGroceries(items, "screenshot");
  revalidatePath("/pantry");
  revalidatePath("/");
}

export async function saveHealthNotes(form: FormData) {
  await setSetting("health_notes", String(form.get("healthNotes") ?? "").trim());
  revalidatePath("/pantry");
}
