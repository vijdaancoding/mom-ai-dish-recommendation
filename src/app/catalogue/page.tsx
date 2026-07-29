import Link from "next/link";

import { getDishes } from "@/lib/queries";

export const dynamic = "force-dynamic";

const SOURCE_LABEL: Record<string, string> = {
  seed: "Starter",
  family: "Ours",
  surprise_saved: "Discovered",
};

export default async function CataloguePage() {
  const all = await getDishes();
  const pakistani = all.filter((d) => d.cuisine === "pakistani");
  const western = all.filter((d) => d.cuisine === "western");

  return (
    <div>
      <header className="mb-6 flex items-baseline justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Our dishes</h1>
          <p className="text-sm text-[var(--muted)]">
            {all.length} {all.length === 1 ? "dish" : "dishes"}
          </p>
        </div>
        <Link href="/catalogue/new" className="btn btn-primary">
          Add
        </Link>
      </header>

      {all.length === 0 ? (
        <p className="card p-6 text-center text-[var(--muted)]">
          No dishes yet. Run <code>npm run seed</code>, or add one by hand.
        </p>
      ) : null}

      <Section title="Pakistani" dishes={pakistani} />
      <Section title="Western" dishes={western} />
    </div>
  );
}

function Section({
  title,
  dishes,
}: {
  title: string;
  dishes: Awaited<ReturnType<typeof getDishes>>;
}) {
  if (dishes.length === 0) return null;

  return (
    <section className="mb-8">
      <h2 className="mb-3 text-sm font-bold tracking-wide text-[var(--muted)] uppercase">
        {title}
      </h2>
      <ul className="space-y-2">
        {dishes.map((dish) => (
          <li key={dish.id}>
            <Link
              href={`/catalogue/${dish.id}`}
              className="card flex items-center justify-between gap-3 p-4"
            >
              <div className="min-w-0">
                <p className="truncate font-semibold">{dish.name}</p>
                <p className="text-sm text-[var(--muted)]">
                  {dish.prepMinutes} min · {dish.effort}
                  {dish.moodTags.length > 0
                    ? ` · ${dish.moodTags.slice(0, 3).join(", ")}`
                    : ""}
                </p>
              </div>
              <span
                className="shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold"
                style={{
                  background: "var(--accent-soft)",
                  color: "var(--accent)",
                }}
              >
                {SOURCE_LABEL[dish.source] ?? dish.source}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
