# mom-ai-dish-recommendation

Recommends dishes to cook based on ingredients available :3

A small family app: it knows what's in the kitchen, what we've eaten recently,
and how much time and patience there is tonight — and suggests what to cook.
Pakistani home cooking, plus a few Western basics. Built for one person on one
phone.

## How it works

- **Pantry** = editable staples (always in the kitchen) + this week's groceries.
  Groceries come from TickTick, a screenshot of the list, or typed in.
- **Cook** ranks the family dish catalogue against tonight's mood, time, and
  what's actually in stock, and avoids anything cooked in the last week.
- **Surprise me** researches a real dish we've *never* made that fits the
  pantry, with a method to follow. Save it and it joins the catalogue.

The catalogue starts from 62 seeded dishes and grows from there.

## Setup

```bash
npm install
cp .env.example .env      # then fill it in
npm run db:push           # create the tables
npm run seed              # 62 starter dishes + staples
npm run dev
```

You need at minimum `DATABASE_URL` (Neon/Vercel Postgres), `GOOGLE_API_KEY`
([AI Studio](https://aistudio.google.com/apikey)), and `APP_PASSCODE`.

## TickTick sync

Grocery sync is optional; the app works fine without it.

1. Register an app at [developer.ticktick.com](https://developer.ticktick.com)
   with redirect URI `http://localhost:3000/api/ticktick/callback` (and your
   deployed URL for production).
2. Set `TICKTICK_CLIENT_ID`, `TICKTICK_CLIENT_SECRET`, `TICKTICK_REDIRECT_URI`
   and `TICKTICK_LIST_NAME`.
3. Pantry → **Connect TickTick**.
4. **Run the check**: visit `/api/ticktick/sync?debug=1`. It reports which
   lists are visible and whether completed tasks come back, and tells you
   plainly which of the two failure modes you're in if not.

The open question this settles: the API reads the *authenticated user's*
projects, and it isn't documented whether a **shared** list's tasks come
through. If the shared list isn't visible, try connecting as the account that
*owns* it. If that fails too, use screenshot import — it's a fallback, not a
downgrade.

The second thing `debug=1` catches: if completed tasks are omitted from the
API response, "checked = bought" can't be detected, and the sync says so
rather than silently importing a pantry where nothing is marked bought.

## Model

Everything runs on Gemini 3.1 Flash Lite. Model IDs are per-route constants in
`src/lib/ai.ts` — `parse`, `recommend`, and `surprise` — so any single call can
be moved up a tier without touching the others.

`surprise` is the one to watch. It's open-ended research plus multi-constraint
reasoning, which is the opposite of what Flash-Lite is tuned for. If its
suggestions come back generic, off-region, or repetitive, change that one line.

## Layout

```
src/
  app/
    page.tsx            Cook — mood, time, recommendations, Surprise Me
    pantry/             Staples, groceries, imports, health notes
    catalogue/          Family dish CRUD
    api/
      recommend/        Catalogue ranking
      surprise/         Two-stage research + structured dish
      parse-groceries/  Screenshot or text -> items
      ticktick/         OAuth, callback, sync (+ debug)
  lib/
    ai.ts               Gemini client, model constants, JSON/grounded helpers
    schema.ts           Drizzle tables
    queries.ts          Data access + pantry context assembly
    ticktick.ts         OAuth, refresh, project/task mapping
data/seed-dishes.json   The 62 starter dishes
```

## Notes

- Auth is a shared passcode behind an unguessable URL. It stops a stray link
  being usable; it is not real security.
- Parsed screenshots are **always** shown for correction before saving. A bad
  silent import poisons every recommendation for the rest of the week.
- Recommendations are re-checked against the catalogue server-side, so a
  hallucinated dish ID is dropped rather than displayed.
- Ingredient stock status on Surprise Me results is computed locally, not
  taken from the model.
