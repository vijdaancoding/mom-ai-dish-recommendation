"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { db } from "@/lib/db";
import { parseIngredients, parseLines } from "@/lib/ingredients";
import { dishes, type Cuisine, type Effort } from "@/lib/schema";

function readForm(form: FormData) {
  const name = String(form.get("name") ?? "").trim();
  if (!name) throw new Error("Dish needs a name");

  const prepMinutes = Number(form.get("prepMinutes") ?? 30);

  return {
    name,
    cuisine: (String(form.get("cuisine") ?? "pakistani") as Cuisine) ?? "pakistani",
    prepMinutes: Number.isFinite(prepMinutes) ? Math.max(1, prepMinutes) : 30,
    effort: (String(form.get("effort") ?? "medium") as Effort) ?? "medium",
    ingredients: parseIngredients(String(form.get("ingredients") ?? "")),
    moodTags: String(form.get("moodTags") ?? "")
      .split(",")
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean),
    method: parseLines(String(form.get("method") ?? "")),
    notes: String(form.get("notes") ?? "").trim() || null,
  };
}

export async function createDish(form: FormData) {
  const values = readForm(form);
  await db.insert(dishes).values({ ...values, source: "family" });
  revalidatePath("/catalogue");
  redirect("/catalogue");
}

export async function updateDish(id: number, form: FormData) {
  const values = readForm(form);
  await db.update(dishes).set(values).where(eq(dishes.id, id));
  revalidatePath("/catalogue");
  redirect("/catalogue");
}

export async function deleteDish(id: number) {
  await db.delete(dishes).where(eq(dishes.id, id));
  revalidatePath("/catalogue");
  redirect("/catalogue");
}
