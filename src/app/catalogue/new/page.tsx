import { DishForm } from "@/components/dish-form";

import { createDish } from "../actions";

export default function NewDishPage() {
  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold">Add a dish</h1>
      <DishForm action={createDish} submitLabel="Save dish" />
    </div>
  );
}
