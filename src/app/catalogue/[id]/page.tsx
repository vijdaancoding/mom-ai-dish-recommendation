import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";

import { DishForm } from "@/components/dish-form";
import { db } from "@/lib/db";
import { dishes } from "@/lib/schema";

import { deleteDish, updateDish } from "../actions";

export const dynamic = "force-dynamic";

export default async function EditDishPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const dishId = Number(id);
  if (!Number.isInteger(dishId)) notFound();

  const rows = await db
    .select()
    .from(dishes)
    .where(eq(dishes.id, dishId))
    .limit(1);
  const dish = rows[0];
  if (!dish) notFound();

  const update = updateDish.bind(null, dishId);
  const remove = deleteDish.bind(null, dishId);

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold">{dish.name}</h1>
      <DishForm dish={dish} action={update} submitLabel="Save changes" />

      <form action={remove} className="mt-10 border-t border-[var(--border)] pt-6">
        <button
          type="submit"
          className="btn btn-secondary w-full"
          style={{ color: "var(--danger)" }}
        >
          Delete this dish
        </button>
      </form>
    </div>
  );
}
