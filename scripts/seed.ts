import "dotenv/config";

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { db } from "../src/lib/db";
import { dishes, staples } from "../src/lib/schema";
import type { Cuisine, Effort, Ingredient } from "../src/lib/schema";

/**
 * Things that live in the kitchen permanently and are bought in bulk rather
 * than weekly. Mom can toggle any of these off from the pantry screen — the
 * point is that the default is "we have it", so she never has to tell the app
 * about salt.
 */
const STAPLES = [
  "oil",
  "ghee",
  "salt",
  "sugar",
  "atta",
  "flour",
  "rice",
  "basmati rice",
  "onion",
  "tomato",
  "potato",
  "garlic",
  "ginger",
  "green chilli",
  "red chilli powder",
  "turmeric",
  "cumin",
  "coriander powder",
  "garam masala",
  "whole spices",
  "black pepper",
  "chaat masala",
  "masoor daal",
  "moong daal",
  "chana daal",
  "maash daal",
  "chickpeas",
  "yogurt",
  "egg",
  "tea",
  "vinegar",
  "soy sauce",
  "ketchup",
  "pasta",
  "macaroni",
  "spaghetti",
];

type SeedDish = {
  name: string;
  cuisine: Cuisine;
  prepMinutes: number;
  effort: Effort;
  moodTags: string[];
  notes?: string;
  ingredients: Ingredient[];
};

async function main() {
  const raw = readFileSync(
    join(process.cwd(), "data", "seed-dishes.json"),
    "utf-8",
  );
  const seedDishes: SeedDish[] = JSON.parse(raw);

  console.log(`Seeding ${STAPLES.length} staples...`);
  await db
    .insert(staples)
    .values(STAPLES.map((name) => ({ name, inStock: true })))
    .onConflictDoNothing();

  console.log(`Seeding ${seedDishes.length} dishes...`);
  await db.insert(dishes).values(
    seedDishes.map((d) => ({
      name: d.name,
      cuisine: d.cuisine,
      ingredients: d.ingredients,
      prepMinutes: d.prepMinutes,
      effort: d.effort,
      moodTags: d.moodTags,
      notes: d.notes ?? null,
      method: [] as string[],
      source: "seed" as const,
    })),
  );

  console.log("Done.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
