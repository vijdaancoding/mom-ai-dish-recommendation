import { NextResponse } from "next/server";

import { MODEL, ThinkingLevel, Type, generateJson } from "@/lib/ai";
import { haveIngredient } from "@/lib/ingredients";
import { getDishes, getPantryContext } from "@/lib/queries";

export const runtime = "nodejs";
export const maxDuration = 60;

const SYSTEM = `You help one family decide what to cook tonight. The cook is an
experienced home cook in Pakistan. You are given her dish catalogue, what is in
her kitchen right now, and what she has cooked recently.

Recommend exactly 3 dishes, best first.

Hard rules:
- Recommend ONLY dishes from the supplied catalogue. Use the exact dishId and
  name given. Never invent a dish, never rename one.
- A dish missing an ingredient marked essential may only be recommended if you
  name a real, specific substitution in the substitution field. If there is no
  honest substitution, do not recommend that dish.
- A substitution must use something listed as in the kitchen, or an ordinary
  cupboard item. Never assume anything you were not told about — she has no
  garden, no allotment, and nothing you did not see in the list.
- Do not recommend anything cooked in the last 7 days unless fewer than 3
  dishes would otherwise qualify.
- Respect the time limit. A dish whose prep time exceeds the limit may only
  appear if fewer than 3 dishes fit, and you must say so in the reason.
- Respect the health notes if any are given.

Writing the reason:
- One sentence, addressed directly to the cook, second person.
- Refer to the actual mood, time, or ingredients you were given. "You have
  spinach and mutton, and it suits a slow evening" is good. "A delicious and
  flavourful classic" is useless — never write that kind of sentence.
- Do not restate the prep time; it is displayed separately.

List in missingIngredients only ingredients the dish needs that are not in the
kitchen. Leave it empty when everything is on hand.`;

const SCHEMA = {
  type: Type.OBJECT,
  properties: {
    recommendations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          dishId: { type: Type.INTEGER },
          name: { type: Type.STRING },
          why: { type: Type.STRING },
          missingIngredients: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          substitution: { type: Type.STRING },
        },
        required: ["dishId", "name", "why", "missingIngredients"],
      },
    },
  },
  required: ["recommendations"],
};

type Recommendation = {
  dishId: number;
  name: string;
  why: string;
  missingIngredients: string[];
  substitution?: string;
};

export async function POST(request: Request) {
  let body: { mood?: string; maxMinutes?: number };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const mood = String(body.mood ?? "").trim();
  const maxMinutes = Number(body.maxMinutes) || 90;

  const [catalogue, pantry] = await Promise.all([
    getDishes(),
    getPantryContext(),
  ]);

  if (catalogue.length === 0) {
    return NextResponse.json(
      { error: "No dishes in the catalogue yet. Add some first." },
      { status: 409 },
    );
  }

  const inKitchen = [...pantry.staples, ...pantry.groceries];

  const prompt = [
    `## In the kitchen right now`,
    inKitchen.join(", ") || "(nothing recorded)",
    ``,
    `## On the shopping list but NOT bought (treat as unavailable)`,
    pantry.notBought.join(", ") || "(none)",
    ``,
    `## Cooked recently`,
    pantry.recentlyCooked.length
      ? pantry.recentlyCooked
          .map((r) => `${r.name} (${r.daysAgo} days ago)`)
          .join(", ")
      : "(nothing logged)",
    ``,
    pantry.healthNotes ? `## Health notes\n${pantry.healthNotes}\n` : "",
    `## Tonight`,
    `Mood: ${mood || "no particular mood"}`,
    `Time available: ${maxMinutes} minutes`,
    ``,
    `## The catalogue`,
    JSON.stringify(
      catalogue.map((d) => ({
        dishId: d.id,
        name: d.name,
        prepMinutes: d.prepMinutes,
        effort: d.effort,
        moodTags: d.moodTags,
        notes: d.notes ?? undefined,
        ingredients: d.ingredients,
      })),
    ),
  ].join("\n");

  try {
    const result = await generateJson<{ recommendations: Recommendation[] }>({
      model: MODEL.recommend,
      system: SYSTEM,
      parts: [{ text: prompt }],
      schema: SCHEMA,
      thinkingLevel: ThinkingLevel.MEDIUM,
    });

    // Trust the catalogue, not the model, for anything displayed as fact.
    // A hallucinated dishId is dropped rather than shown, and the missing
    // ingredients are recomputed here rather than taken from the response —
    // the model reliably picks sensible dishes but is not reliable at
    // set-difference over 30-odd pantry items, and a wrong "you have
    // everything" sends her to the stove to find out otherwise.
    const byId = new Map(catalogue.map((d) => [d.id, d]));
    const recommendations = (result.recommendations ?? [])
      .map((rec) => {
        const dish = byId.get(rec.dishId);
        if (!dish) return null;

        const missing = dish.ingredients
          .filter((ing) => !haveIngredient(ing.name, inKitchen))
          .map((ing) => ing.name);

        return {
          dishId: dish.id,
          name: dish.name,
          prepMinutes: dish.prepMinutes,
          effort: dish.effort,
          why: rec.why,
          missingIngredients: missing,
          // Only meaningful when something is actually missing.
          substitution: missing.length > 0 ? rec.substitution || undefined : undefined,
        };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null)
      .slice(0, 3);

    if (recommendations.length === 0) {
      return NextResponse.json(
        {
          error:
            "Couldn't find anything that fits. Try allowing more time, or check the pantry is up to date.",
        },
        { status: 422 },
      );
    }

    return NextResponse.json({ recommendations });
  } catch (error) {
    console.error("recommend failed", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Recommend failed" },
      { status: 502 },
    );
  }
}
