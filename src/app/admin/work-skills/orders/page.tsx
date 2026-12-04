import Link from "next/link";
import { redirect } from "next/navigation";
import { verifyAdmin } from "@/utils/auth";
import { normalizeSkillBuyerEmail } from "@/lib/skill-buyer-auth";
import { skillOrderId, skillOrdersCollection } from "@/lib/skill-orders";
import { skillPriceAmount } from "@/lib/skill-price";
import { Button } from "@/components/ui/button";
import OrderActions from "./OrderActions";

export const dynamic = "force-dynamic";
const labels = { pending: "待付款", paid: "已付款", refund_pending: "退款待确认", refunded: "已退款" };

export default async function AdminSkillOrdersPage({ searchParams }: { searchParams: { q?: string } }) {
  if (!(await verifyAdmin())) redirect("/login");
  const query = typeof searchParams.q === "string" ? searchParams.q.trim().toLowerCase() : "";
  const email = normalizeSkillBuyerEmail(query);
  const orders = query && !email && !skillOrderId(query) ? [] :
    await (await skillOrdersCollection()).find(email ? { email } : skillOrderId(query) ? { _id: query } : {})
      .sort({ createdAt: -1 }).limit(50).toArray();

  return (
    <div className="space-y-5">
      <div className="admin-page-heading">
        <h1>商品订单</h1>
        <Button asChild variant="outline"><Link href="/admin/work-skills">返回 Skills 管理</Link></Button>
      </div>
      <form className="flex flex-wrap gap-2">
        <label className="sr-only" htmlFor="skill-orders-search">订单号或购买邮箱</label>
        <input id="skill-orders-search" name="q" maxLength={254} defaultValue={query} placeholder="搜索订单号或购买邮箱"
          className="min-h-9 w-full rounded-lg border border-border bg-background px-3 text-sm sm:w-72" />
        <Button type="submit" variant="outline">查询</Button>
      </form>
      {!query && <p className="text-sm text-muted-foreground">显示最近 50 笔订单</p>}
      <div className="admin-settings-panel overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead><tr className="border-b border-border">
            {["商品和订单号", "购买邮箱", "金额", "状态", "操作"].map((label) => <th key={label} className="px-3 py-2 font-medium">{label}</th>)}
          </tr></thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order._id} className="border-b border-border last:border-0">
                <td className="px-3 py-3"><p>{order.title}</p><p className="font-mono text-xs text-muted-foreground">{order._id}</p></td>
                <td className="break-all px-3 py-3">
                  <p>{order.email}</p>
                  {order.buyerId && <p className="text-xs text-muted-foreground">邮箱已验证</p>}
                </td>
                <td className="px-3 py-3 tabular-nums">¥{skillPriceAmount(order.priceFen)}</td>
                <td className="whitespace-nowrap px-3 py-3">{labels[order.status]}</td>
                <td className="px-3 py-3"><OrderActions id={order._id} status={order.status} /></td>
              </tr>
            ))}
            {!orders.length && <tr><td colSpan={5} className="px-3 py-6 text-center text-muted-foreground">没有符合条件的订单</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
