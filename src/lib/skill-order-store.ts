import { getDb } from "@/lib/mongodb";
import type { SkillOrder } from "@/lib/skill-orders";

export async function skillOrdersCollection() {
  return (await getDb()).collection<SkillOrder>("skillOrders");
}
