"use client";

import { useState, useTransition } from "react";

import { markCooked, saveSurpriseDish } from "@/app/actions";
import type { Effort, Ingredient } from "@/lib/schema";

type Recommendation = {
  dishId: number;
  name: string;
  prepMinutes: number;
  effort: Effort;
  why: string;
  missingIngredients: string[];
  substitution?: string;
};

type SurpriseDish = {
  name: string;
  origin: string;
  why: string;
  prepMinutes: number;
  effort: Effort;
  ingredients: (Ingredient & { inStock: boolean })[];
  method: string[];
  missingIngredients: string[];
  grounded?: boolean;
};

const TIMES = [15, 30, 60, 90];

export function CookScreen({ hasGroceries }: { hasGroceries: boolean }) {
  const [mood, setMood] = useState("");
  const [maxMinutes, setMaxMinutes] = useState(60);
  const [loading, setLoading] = useState<null | "recommend" | "surprise">(null);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<Recommendation[] | null>(null);
  const [surprise, setSurprise] = useState<SurpriseDish | null>(null);

  async function run(kind: "recommend" | "surprise") {
    setLoading(kind);
    setError(null);
    setResults(null);
    setSurprise(null);
    try {
      const response = await fetch(`/api/${kind}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mood, maxMinutes }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Something went wrong");
      if (kind === "recommend") setResults(data.recommendations);
      else setSurprise({ ...data.dish, grounded: data.grounded });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(null);
    }
  }

  return (
    <div>
      <h1 className="text-3xl font-bold">What&rsquo;s cooking?</h1>
      {!hasGroceries ? (
        <p className="mt-2 text-sm text-[var(--muted)]">
          No groceries recorded this week — suggestions will use staples only.
        </p>
      ) : null}

      <div className="mt-6 space-y-5">
        <div>
          <label htmlFor="mood" className="mb-1.5 block font-semibold">
            How are you feeling?
          </label>
          <input
            id="mood"
            className="field"
            value={mood}
            onChange={(e) => setMood(e.target.value)}
            placeholder="something light — or comfort food"
          />
        </div>

        <div>
          <span className="mb-2 block font-semibold">How much time?</span>
          <div className="flex gap-2">
            {TIMES.map((minutes) => (
              <button
                key={minutes}
                type="button"
                aria-pressed={maxMinutes === minutes}
                onClick={() => setMaxMinutes(minutes)}
                className="flex-1 rounded-xl border py-3 font-semibold"
                style={{
                  borderColor:
                    maxMinutes === minutes ? "var(--primary)" : "var(--border)",
                  background:
                    maxMinutes === minutes ? "var(--primary)" : "var(--surface)",
                  color:
                    maxMinutes === minutes
                      ? "var(--primary-fg)"
                      : "var(--foreground)",
                }}
              >
                {minutes === 90 ? "90+" : minutes}
                <span className="block text-xs font-normal opacity-80">min</span>
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          className="btn btn-primary w-full text-lg"
          onClick={() => run("recommend")}
          disabled={loading !== null}
        >
          {loading === "recommend" ? "Thinking…" : "What should I cook?"}
        </button>

        <button
          type="button"
          className="btn btn-secondary w-full"
          onClick={() => run("surprise")}
          disabled={loading !== null}
        >
          {loading === "surprise" ? "Looking for something new…" : "Surprise me"}
        </button>
      </div>

      {error ? (
        <p className="mt-6 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 text-[var(--danger)]">
          {error}
        </p>
      ) : null}

      {results ? (
        <ul className="mt-8 space-y-3">
          {results.map((rec) => (
            <RecommendationCard key={rec.dishId} rec={rec} />
          ))}
        </ul>
      ) : null}

      {surprise ? <SurpriseCard dish={surprise} /> : null}
    </div>
  );
}

function RecommendationCard({ rec }: { rec: Recommendation }) {
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();

  return (
    <li className="card p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-bold">{rec.name}</h2>
        <span className="shrink-0 text-sm text-[var(--muted)]">
          {rec.prepMinutes} min
        </span>
      </div>

      <p className="mt-2">{rec.why}</p>

      {rec.missingIngredients.length > 0 ? (
        <p className="mt-3 text-sm text-[var(--muted)]">
          <span className="font-semibold text-[var(--accent)]">Need: </span>
          {rec.missingIngredients.join(", ")}
        </p>
      ) : null}

      {rec.substitution ? (
        <p className="mt-1 text-sm text-[var(--muted)]">
          <span className="font-semibold">Instead: </span>
          {rec.substitution}
        </p>
      ) : null}

      <button
        type="button"
        className="btn btn-secondary mt-4 w-full"
        disabled={done || pending}
        onClick={() =>
          start(async () => {
            await markCooked(rec.name, rec.dishId);
            setDone(true);
          })
        }
      >
        {done ? "Logged ✓" : "We made this"}
      </button>
    </li>
  );
}

function SurpriseCard({ dish }: { dish: SurpriseDish }) {
  const [saved, setSaved] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();

  return (
    <div
      className="mt-8 rounded-2xl border-2 p-5"
      style={{
        borderColor: "var(--accent)",
        background: "var(--accent-soft)",
      }}
    >
      <p
        className="text-xs font-bold tracking-wide uppercase"
        style={{ color: "var(--accent)" }}
      >
        Something new · {dish.origin}
      </p>

      <div className="mt-2 flex items-baseline justify-between gap-3">
        <h2 className="text-xl font-bold">{dish.name}</h2>
        <span className="shrink-0 text-sm text-[var(--muted)]">
          {dish.prepMinutes} min
        </span>
      </div>

      <p className="mt-2">{dish.why}</p>

      {dish.missingIngredients.length > 0 ? (
        <p className="mt-3 text-sm">
          <span className="font-semibold" style={{ color: "var(--accent)" }}>
            You&rsquo;d need to buy:{" "}
          </span>
          {dish.missingIngredients.join(", ")}
        </p>
      ) : (
        <p className="mt-3 text-sm font-semibold" style={{ color: "var(--primary)" }}>
          You have everything for this.
        </p>
      )}

      {dish.grounded === false ? (
        <p className="mt-3 text-xs text-[var(--muted)]">
          Suggested from memory rather than a fresh search — worth a quick
          sanity check before shopping for it.
        </p>
      ) : null}

      <details className="mt-4">
        <summary className="cursor-pointer font-semibold">
          Ingredients &amp; method
        </summary>
        <ul className="mt-3 space-y-1 text-sm">
          {dish.ingredients.map((ing) => (
            <li key={ing.name} className="flex items-center gap-2">
              <span
                aria-hidden
                style={{
                  color: ing.inStock ? "var(--primary)" : "var(--muted)",
                }}
              >
                {ing.inStock ? "✓" : "○"}
              </span>
              <span className={ing.inStock ? "" : "text-[var(--muted)]"}>
                {ing.name}
                {ing.essential ? "" : " (optional)"}
              </span>
            </li>
          ))}
        </ul>
        <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm">
          {dish.method.map((step, i) => (
            <li key={i}>{step}</li>
          ))}
        </ol>
      </details>

      <div className="mt-5 flex gap-3">
        <button
          type="button"
          className="btn btn-primary flex-1"
          disabled={saved !== null || pending}
          onClick={() =>
            start(async () => {
              const result = await saveSurpriseDish({
                name: dish.name,
                prepMinutes: dish.prepMinutes,
                effort: dish.effort,
                ingredients: dish.ingredients.map(({ name, essential }) => ({
                  name,
                  essential,
                })),
                method: dish.method,
                origin: dish.origin,
              });
              setSaved(result.message);
            })
          }
        >
          {saved ? "Saved ✓" : "Save to our dishes"}
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          disabled={done || pending}
          onClick={() =>
            start(async () => {
              await markCooked(dish.name, null);
              setDone(true);
            })
          }
        >
          {done ? "Logged ✓" : "We made this"}
        </button>
      </div>

      {saved ? (
        <p className="mt-3 text-sm text-[var(--muted)]">{saved}</p>
      ) : null}
    </div>
  );
}
