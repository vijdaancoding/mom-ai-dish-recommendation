import { GroceryImport } from "@/components/grocery-import";
import { TickTickSync } from "@/components/ticktick-sync";
import {
  getGroceries,
  getLastImport,
  getSetting,
  getStaples,
} from "@/lib/queries";
import { isConfigured, isConnected } from "@/lib/ticktick";

import {
  addStaple,
  removeStaple,
  saveGroceryText,
  saveHealthNotes,
  toggleGrocery,
  toggleStaple,
} from "./actions";

export const dynamic = "force-dynamic";

const SOURCE_LABEL: Record<string, string> = {
  ticktick: "TickTick",
  screenshot: "screenshot",
  manual: "typed in",
};

export default async function PantryPage() {
  const [staples, groceries, lastImport, healthNotes, ticktickConnected] =
    await Promise.all([
      getStaples(),
      getGroceries(),
      getLastImport(),
      getSetting("health_notes"),
      isConfigured() ? isConnected() : Promise.resolve(false),
    ]);

  return (
    <div className="space-y-10">
      <section>
        <h1 className="text-2xl font-bold">This week&rsquo;s groceries</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">
          {lastImport
            ? `Last updated ${formatWhen(lastImport.at)} from ${
                SOURCE_LABEL[lastImport.source] ?? lastImport.source
              }.`
            : "Nothing imported yet this week."}
        </p>

        {groceries.length > 0 ? (
          <ul className="mt-4 space-y-1">
            {groceries.map((item) => (
              <li key={item.id}>
                <form action={toggleGrocery.bind(null, item.id)}>
                  <button
                    type="submit"
                    className="flex w-full items-center gap-3 rounded-xl px-2 py-3 text-left"
                  >
                    <span
                      aria-hidden
                      className="flex size-6 shrink-0 items-center justify-center rounded-md border-2 text-sm font-bold"
                      style={{
                        borderColor: item.bought
                          ? "var(--primary)"
                          : "var(--border)",
                        background: item.bought
                          ? "var(--primary)"
                          : "transparent",
                        color: "var(--primary-fg)",
                      }}
                    >
                      {item.bought ? "✓" : ""}
                    </span>
                    <span
                      className={
                        item.bought ? "" : "text-[var(--muted)] line-through"
                      }
                    >
                      {item.name}
                    </span>
                  </button>
                </form>
              </li>
            ))}
          </ul>
        ) : null}

        <div className="mt-5 space-y-3">
          <TickTickSync
            configured={isConfigured()}
            connected={ticktickConnected}
          />
          <GroceryImport />

          <details className="card p-4">
            <summary className="cursor-pointer font-semibold">
              Type the list instead
            </summary>
            <form action={saveGroceryText} className="mt-3 space-y-3">
              <textarea
                name="items"
                rows={6}
                className="field text-sm"
                placeholder={"chicken\ntomato\nspinach\nyogurt"}
                defaultValue={groceries.map((g) => g.name).join("\n")}
              />
              <p className="text-sm text-[var(--muted)]">
                One per line. This replaces the whole list for this week.
              </p>
              <button type="submit" className="btn btn-primary w-full">
                Save list
              </button>
            </form>
          </details>
        </div>
      </section>

      <section>
        <h2 className="text-xl font-bold">Always in the kitchen</h2>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Tap anything you&rsquo;ve run out of.
        </p>

        <ul className="mt-4 flex flex-wrap gap-2">
          {staples.map((staple) => (
            <li key={staple.id}>
              <form action={toggleStaple.bind(null, staple.id)}>
                <button
                  type="submit"
                  aria-pressed={staple.inStock}
                  className="rounded-full border px-3.5 py-2 text-sm font-medium"
                  style={{
                    borderColor: staple.inStock
                      ? "var(--primary)"
                      : "var(--border)",
                    background: staple.inStock
                      ? "var(--primary)"
                      : "transparent",
                    color: staple.inStock
                      ? "var(--primary-fg)"
                      : "var(--muted)",
                  }}
                >
                  {staple.name}
                </button>
              </form>
            </li>
          ))}
        </ul>

        <form action={addStaple} className="mt-4 flex gap-2">
          <input
            name="name"
            className="field"
            placeholder="Add a staple"
            aria-label="Add a staple"
          />
          <button type="submit" className="btn btn-secondary">
            Add
          </button>
        </form>

        {staples.some((s) => !s.inStock) ? (
          <details className="mt-4">
            <summary className="cursor-pointer text-sm text-[var(--muted)]">
              Remove a staple permanently
            </summary>
            <ul className="mt-2 flex flex-wrap gap-2">
              {staples
                .filter((s) => !s.inStock)
                .map((staple) => (
                  <li key={staple.id}>
                    <form action={removeStaple.bind(null, staple.id)}>
                      <button
                        type="submit"
                        className="rounded-full border border-[var(--border)] px-3 py-1.5 text-sm"
                        style={{ color: "var(--danger)" }}
                      >
                        {staple.name} &times;
                      </button>
                    </form>
                  </li>
                ))}
            </ul>
          </details>
        ) : null}
      </section>

      <section>
        <h2 className="text-xl font-bold">Health notes</h2>
        <p className="mt-1 mb-3 text-sm text-[var(--muted)]">
          Anything the suggestions should always keep in mind.
        </p>
        <form action={saveHealthNotes} className="space-y-3">
          <textarea
            name="healthNotes"
            rows={3}
            className="field text-sm"
            placeholder="Go easy on oil. Less red meat during the week."
            defaultValue={healthNotes ?? ""}
          />
          <button type="submit" className="btn btn-secondary w-full">
            Save notes
          </button>
        </form>
      </section>
    </div>
  );
}

function formatWhen(date: Date): string {
  const hours = Math.floor((Date.now() - date.getTime()) / (1000 * 60 * 60));
  if (hours < 1) return "just now";
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? "yesterday" : `${days} days ago`;
}
