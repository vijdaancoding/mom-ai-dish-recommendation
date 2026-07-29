import { NextResponse } from "next/server";

import { MODEL, ThinkingLevel, Type, generateJson } from "@/lib/ai";

export const runtime = "nodejs";
export const maxDuration = 60;

const SYSTEM = `You read grocery lists and return them as structured data.

The input is a screenshot of a checklist app, or pasted text from one.

Rules:
- A checked, ticked, or struck-through item WAS bought. Set bought = true.
- An unchecked item was NOT bought. Set bought = false.
- If there is no checkbox or visual completion state at all, assume bought = true.
- Normalise each item to a plain ingredient name: "2kg chicken" -> "chicken",
  "Tomatoes (ripe)" -> "tomato", "1 dozen eggs" -> "egg". Singular, lowercase,
  no quantities, no brand names, no parenthetical notes.
- Ignore everything that is not a grocery item: list titles, dates, section
  headers, app UI text, navigation labels, banners, and counts like "5 items".
- If the image is not a grocery list, or you cannot read any items with
  confidence, return an empty items array. Do not guess or invent items.`;

const SCHEMA = {
  type: Type.OBJECT,
  properties: {
    items: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING, description: "Plain lowercase ingredient" },
          bought: { type: Type.BOOLEAN },
        },
        required: ["name", "bought"],
      },
    },
  },
  required: ["items"],
};

type ParseResult = { items: { name: string; bought: boolean }[] };

export async function POST(request: Request) {
  let body: { image?: string; mimeType?: string; text?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { image, mimeType, text } = body;
  if (!image && !text) {
    return NextResponse.json(
      { error: "Provide either an image or text" },
      { status: 400 },
    );
  }

  const parts = image
    ? [
        { inlineData: { data: image, mimeType: mimeType ?? "image/png" } },
        { text: "Extract the grocery items from this screenshot." },
      ]
    : [{ text: `Extract the grocery items from this list:\n\n${text}` }];

  try {
    const result = await generateJson<ParseResult>({
      model: MODEL.parse,
      system: SYSTEM,
      parts,
      schema: SCHEMA,
      thinkingLevel: ThinkingLevel.LOW,
    });

    // Normalise and de-duplicate. A screenshot can legitimately show the same
    // item twice (two list sections); the pantry shouldn't.
    const seen = new Set<string>();
    const items = (result.items ?? [])
      .map((item) => ({
        name: String(item.name ?? "").trim().toLowerCase(),
        bought: Boolean(item.bought),
      }))
      .filter((item) => {
        if (!item.name || seen.has(item.name)) return false;
        seen.add(item.name);
        return true;
      });

    return NextResponse.json({ items });
  } catch (error) {
    console.error("parse-groceries failed", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Parse failed" },
      { status: 502 },
    );
  }
}
