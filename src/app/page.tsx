import { CookScreen } from "@/components/cook-screen";
import { getGroceries } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const groceries = await getGroceries();
  return <CookScreen hasGroceries={groceries.some((g) => g.bought)} />;
}
