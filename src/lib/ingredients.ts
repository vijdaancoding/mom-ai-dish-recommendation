import type { Ingredient } from "./schema";

/**
 * Ingredients are edited as one-per-line text, with a trailing `*` marking an
 * ingredient the dish genuinely can't be made without:
 *
 *   chicken*
 *   tomato*
 *   coriander
 */
export function parseIngredients(text: string): Ingredient[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const essential = line.endsWith("*");
      return {
        name: (essential ? line.slice(0, -1) : line).trim().toLowerCase(),
        essential,
      };
    })
    .filter((i) => i.name.length > 0);
}

export function formatIngredients(ingredients: Ingredient[]): string {
  return ingredients
    .map((i) => (i.essential ? `${i.name}*` : i.name))
    .join("\n");
}

export function parseLines(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

/**
 * Match a dish ingredient against what's in the kitchen. Deliberately fuzzy in
 * one direction only — "chicken" in stock satisfies "chicken breast", but not
 * the other way round, so we never claim to have something we don't.
 */
export function haveIngredient(name: string, inStock: string[]): boolean {
  const needle = name.trim().toLowerCase();
  return inStock.some((item) => {
    const hay = item.trim().toLowerCase();
    return hay === needle || needle.includes(hay);
  });
}
