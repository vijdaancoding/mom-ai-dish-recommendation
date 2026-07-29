"use server";

import { revalidatePath } from "next/cache";

import { db } from "@/lib/db";
import { dishExists, logCooked } from "@/lib/queries";
import { dishes, type Effort, type Ingredient } from "@/lib/schema";

export async function markCooked(dishName: string, dishId?: number | null) {
  await logCooked(dishName, dishId);
  revalidatePath("/");
}

/** Promote a Surprise Me result into the permanent catalogue. */
export async function saveSurpriseDish(dish: {
  name: string;
  prepMinutes: number;
  effort: Effort;
  ingredients: Ingredient[];
  method: string[];
  origin?: string;
}): Promise<{ ok: boolean; message: string }> {
  if (await dishExists(dish.name)) {
    return { ok: false, message: `${dish.name} is already in your dishes.` };
  }

  await db.insert(dishes).values({
    name: dish.name,
    cuisine: "pakistani",
    ingredients: dish.ingredients.map((i) => ({
      name: i.name,
      essential: i.essential,
    })),
    prepMinutes: dish.prepMinutes,
    effort: dish.effort,
    moodTags: [],
    notes: dish.origin ?? null,
    method: dish.method,
    source: "surprise_saved",
  });

  revalidatePath("/catalogue");
  return { ok: true, message: `Saved ${dish.name} to your dishes.` };
}
