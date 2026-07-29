import Link from "next/link";

import { formatIngredients } from "@/lib/ingredients";
import type { Dish } from "@/lib/schema";

export function DishForm({
  dish,
  action,
  submitLabel,
}: {
  dish?: Dish;
  action: (form: FormData) => Promise<void>;
  submitLabel: string;
}) {
  return (
    <form action={action} className="space-y-5">
      <div>
        <label htmlFor="name" className="mb-1.5 block font-semibold">
          Dish name
        </label>
        <input
          id="name"
          name="name"
          className="field"
          defaultValue={dish?.name}
          placeholder="Aloo Gosht"
          required
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="cuisine" className="mb-1.5 block font-semibold">
            Cuisine
          </label>
          <select
            id="cuisine"
            name="cuisine"
            className="field"
            defaultValue={dish?.cuisine ?? "pakistani"}
          >
            <option value="pakistani">Pakistani</option>
            <option value="western">Western</option>
          </select>
        </div>
        <div>
          <label htmlFor="effort" className="mb-1.5 block font-semibold">
            Effort
          </label>
          <select
            id="effort"
            name="effort"
            className="field"
            defaultValue={dish?.effort ?? "medium"}
          >
            <option value="quick">Quick</option>
            <option value="medium">Medium</option>
            <option value="project">Project</option>
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="prepMinutes" className="mb-1.5 block font-semibold">
          Prep time (minutes)
        </label>
        <input
          id="prepMinutes"
          name="prepMinutes"
          type="number"
          inputMode="numeric"
          min={1}
          className="field"
          defaultValue={dish?.prepMinutes ?? 30}
          required
        />
      </div>

      <div>
        <label htmlFor="ingredients" className="mb-1.5 block font-semibold">
          Ingredients
        </label>
        <p className="mb-2 text-sm text-[var(--muted)]">
          One per line. Add <code className="font-semibold">*</code> after
          anything the dish genuinely can&rsquo;t be made without.
        </p>
        <textarea
          id="ingredients"
          name="ingredients"
          className="field font-mono text-sm"
          rows={8}
          defaultValue={
            dish ? formatIngredients(dish.ingredients) : "chicken*\ntomato*\ncoriander"
          }
        />
      </div>

      <div>
        <label htmlFor="moodTags" className="mb-1.5 block font-semibold">
          Mood tags
        </label>
        <input
          id="moodTags"
          name="moodTags"
          className="field"
          placeholder="comfort, light, spicy"
          defaultValue={dish?.moodTags.join(", ")}
        />
      </div>

      <div>
        <label htmlFor="notes" className="mb-1.5 block font-semibold">
          Notes
        </label>
        <input
          id="notes"
          name="notes"
          className="field"
          placeholder="Sunday staple. Needs soaking ahead."
          defaultValue={dish?.notes ?? ""}
        />
      </div>

      <div>
        <label htmlFor="method" className="mb-1.5 block font-semibold">
          Method <span className="font-normal text-[var(--muted)]">(optional)</span>
        </label>
        <p className="mb-2 text-sm text-[var(--muted)]">
          One step per line. Only needed for dishes you don&rsquo;t already know
          by heart.
        </p>
        <textarea
          id="method"
          name="method"
          className="field text-sm"
          rows={5}
          defaultValue={dish?.method.join("\n")}
        />
      </div>

      <div className="flex gap-3 pt-2">
        <button type="submit" className="btn btn-primary flex-1">
          {submitLabel}
        </button>
        <Link href="/catalogue" className="btn btn-secondary">
          Cancel
        </Link>
      </div>
    </form>
  );
}
