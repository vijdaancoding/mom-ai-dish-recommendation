import { NextResponse } from "next/server";

import {
  MODEL,
  ThinkingLevel,
  Type,
  generateGrounded,
  generateJson,
} from "@/lib/ai";
import { haveIngredient } from "@/lib/ingredients";
import { getDishes, getPantryContext } from "@/lib/queries";

export const runtime = "nodejs";
export const maxDuration = 120;

/**
 * Stage 1 researches candidates with Google Search grounding; stage 2 turns the
 * winner into structured data. Two calls rather than one because grounding and
 * responseSchema can't be combined on the same request.
 */

const RESEARCH_SYSTEM = `You are a research assistant for Pakistani home cooking.

You suggest real, traditional dishes that a home cook in Pakistan would
recognise by name. Everyday household cooking and regional specialities both
count — Punjabi, Sindhi, Pashtun, Balochi, Kashmiri, Muhajir, Hyderabadi.

Absolute rules:
- Only real dishes with established names. Never invent a dish.
- Never invent fusion. Nothing "-inspired", nothing "-style twist", no
  crossovers between cuisines that don't traditionally exist.
- Restaurant-only dishes that no one cooks at home are a poor fit.`;

const EXTRACT_SYSTEM = `You turn a researched dish into structured data for a
home cook who has never made it before.

Rules:
- Pick exactly ONE dish from the research notes — the best fit for the
  constraints given.
- The name must be the dish's real, recognised name.
- ingredients must list everything needed, with essential = true for anything
  the dish genuinely cannot be made without.
- method is 4 to 8 short steps. She is an experienced cook: say what to do, not
  why. No preamble, no serving suggestions.
- why is ONE sentence, addressed to the cook, referring to her actual
  ingredients or mood. Never generic praise.
- origin is a short phrase naming the region or tradition, e.g. "Sindhi
  everyday cooking".`;

const SCHEMA = {
  type: Type.OBJECT,
  properties: {
    name: { type: Type.STRING },
    origin: { type: Type.STRING },
    why: { type: Type.STRING },
    prepMinutes: { type: Type.INTEGER },
    effort: { type: Type.STRING, enum: ["quick", "medium", "project"] },
    ingredients: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          essential: { type: Type.BOOLEAN },
        },
        required: ["name", "essential"],
      },
    },
    method: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: [
    "name",
    "origin",
    "why",
    "prepMinutes",
    "effort",
    "ingredients",
    "method",
  ],
};

type SurpriseDish = {
  name: string;
  origin: string;
  why: string;
  prepMinutes: number;
  effort: "quick" | "medium" | "project";
  ingredients: { name: string; essential: boolean }[];
  method: string[];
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

  const inKitchen = [...pantry.staples, ...pantry.groceries];
  const known = catalogue.map((d) => d.name);

  const constraints = [
    `In the kitchen: ${inKitchen.join(", ") || "(nothing recorded)"}`,
    `Time available: ${maxMinutes} minutes`,
    `Mood: ${mood || "no particular mood"}`,
    pantry.healthNotes ? `Health notes: ${pantry.healthNotes}` : "",
    ``,
    `Already in her catalogue — do NOT suggest any of these, or close variants:`,
    known.join(", ") || "(none)",
  ]
    .filter(Boolean)
    .join("\n");

  try {
    // Stage 1 — research. Grounded in search where quota allows, otherwise
    // from the model's own knowledge.
    const { text: research, grounded } = await generateGrounded({
      model: MODEL.surprise,
      system: RESEARCH_SYSTEM,
      prompt: `Find 4 or 5 traditional Pakistani home-cooked dishes this cook could make tonight but has never made before.

${constraints}

For each candidate give: the dish name, the region or tradition it comes from, roughly how long it takes, its main ingredients, and which ingredients she would still need to buy.

Prefer dishes that need at most 2 ingredients she doesn't already have. Prefer dishes that are genuinely different from what is already in her catalogue rather than near-duplicates.`,
    });

    if (!research.trim()) {
      return NextResponse.json(
        { error: "Research came back empty. Try again." },
        { status: 502 },
      );
    }

    // Stage 2 — pick one and structure it.
    const dish = await generateJson<SurpriseDish>({
      model: MODEL.surprise,
      system: EXTRACT_SYSTEM,
      parts: [
        {
          text: `## Research notes\n${research}\n\n## Her situation\n${constraints}\n\nPick the single best dish and return it as structured data. It must not be one of the catalogue dishes listed above.`,
        },
      ],
      schema: SCHEMA,
      thinkingLevel: ThinkingLevel.MEDIUM,
    });

    // Guard the two rules the model is most likely to bend.
    const normalised = dish.name.trim().toLowerCase();
    if (known.some((k) => k.trim().toLowerCase() === normalised)) {
      return NextResponse.json(
        {
          error: `It came back with "${dish.name}", which is already in your dishes. Try again.`,
        },
        { status: 422 },
      );
    }

    // Compute stock status ourselves rather than trusting the model to.
    const ingredients = (dish.ingredients ?? []).map((ing) => ({
      ...ing,
      inStock: haveIngredient(ing.name, inKitchen),
    }));
    const missingIngredients = ingredients
      .filter((i) => !i.inStock)
      .map((i) => i.name);

    return NextResponse.json({
      dish: {
        ...dish,
        ingredients,
        missingIngredients,
      },
      // Surfaced so the UI can say the suggestion wasn't search-backed,
      // rather than quietly presenting a less-researched result as equal.
      grounded,
    });
  } catch (error) {
    console.error("surprise failed", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Surprise failed" },
      { status: 502 },
    );
  }
}
