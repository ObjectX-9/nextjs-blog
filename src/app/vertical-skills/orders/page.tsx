import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { currentSkillBuyerContext, listBuyerSkillOrders } from "@/lib/skill-orders";
import SkillBackLink from "@/components/SkillBackLink";
import SkillEmailLogin from "@/components/SkillEmailLogin";
import { skillEmailLoginEnabled } from "@/lib/skill-buyer-auth";
import { skillPriceAmount } from "@/lib/skill-price";
import { skillReceiptEmailEnabled } from "@/lib/skill-receipts";
import SkillOrderRecovery from "./SkillOrderRecovery";

export const dynamic = "force-dynamic";
export const metadata = { referrer: "no-referrer" as const, robots: { index: false, follow: false } };

const labels = { pending: "待确认付款", paid: "已付款", refund_pending: "退款待确认", refunded: "已退款" };

export default async function SkillOrdersPage({ searchParams }: { searchParams: { claim?: string; receipt?: string } }) {
  const buyer = await currentSkillBuyerContext();
  const orders = await listBuyerSkillOrders(buyer);
  return (
    <main className="h-dvh min-w-0 flex-1 overflow-y-auto bg-white">
      <div className="blog-reading-column mx-auto max-w-3xl space-y-5 px-4 pb-24 pt-8 sm:px-6 sm:pt-16">
        <SkillBackLink href="/vertical-skills" label="返回垂类 Skills" />
        <h1 className="text-2xl font-bold sm:text-3xl">我的订单</h1>
        <section className="space-y-3 rounded-xl border border-gray-200 p-5">
          {!buyer.account && (
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-zinc-950">验证购买邮箱，找回你的订单</h2>
              <p className="text-sm leading-relaxed text-zinc-600">请输入付款时使用的邮箱，验证后即可查看购买记录并下载 Skill。换设备后也可以通过同一邮箱找回。</p>
            </div>
          )}
          <SkillEmailLogin email={buyer.account?.email} enabled={skillEmailLoginEnabled()} />
        </section>
        {searchParams.claim === "expired" && <p role="alert" className="text-sm text-red-700">购买凭证已过期或无效，请重新发送。</p>}
        {orders.length > 0 ? (
          <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200">
            {orders.map((order) => (
              <li key={order._id}>
                <Link href={`/vertical-skills/orders/${order._id}`}
                  className="flex min-h-16 items-center gap-4 px-4 py-3 hover:bg-zinc-50">
                  <div className="min-w-0 flex-1">
                    <p className="break-words font-medium">{order.title}</p>
                    <p className="text-xs text-gray-600">{labels[order.status]}</p>
                  </div>
                  <span className="shrink-0 text-sm tabular-nums">¥{skillPriceAmount(order.priceFen)}</span>
                  <ChevronRight size={16} className="shrink-0" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        ) : buyer.account ? (
          <div className="space-y-2 rounded-xl border border-zinc-200 p-5">
            <p className="font-medium text-zinc-950">此邮箱暂无订单</p>
            <p className="text-sm leading-relaxed text-zinc-600">如果已经购买，请确认当前登录的是付款时使用的邮箱，也可以用订单号重新发送购买凭证。</p>
            <Link href="/vertical-skills" className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-zinc-950 underline underline-offset-4">浏览 Skills <ChevronRight size={14} aria-hidden="true" /></Link>
          </div>
        ) : null}
        {skillReceiptEmailEnabled() && (
          <details id="recover-receipt" open={searchParams.claim === "expired" || searchParams.receipt === "recover"}>
            <summary className="cursor-pointer text-sm text-gray-600">重新发送购买凭证</summary>
            <div className="mt-3"><SkillOrderRecovery /></div>
          </details>
        )}
      </div>
    </main>
  );
}
