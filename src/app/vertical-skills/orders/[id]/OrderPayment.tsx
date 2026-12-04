"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, Check, Clock, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import CopyPromptButton from "@/components/CopyPromptButton";
import { skillAgentCommand } from "@/lib/skill-agent-command";
import type { SkillOrderStatus } from "@/lib/skill-orders";
import type { SkillReceiptDelivery } from "@/lib/skill-receipts";
import ReceiptDelivery from "./ReceiptDelivery";
import SkillDownloadButton from "@/components/SkillDownloadButton";

export default function OrderPayment({ orderId, skillId, title, initialStatus, initialReceipt, payUrl }: {
  orderId: string;
  skillId: string;
  title: string;
  initialStatus: SkillOrderStatus;
  initialReceipt: SkillReceiptDelivery;
  payUrl: string | null;
}) {
  const [status, setStatus] = useState(initialStatus);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (status !== "pending") return;
    const controller = new AbortController();
    let checking = false;
    async function refreshPayment() {
      if (document.hidden || checking) return;
      checking = true;
      setConfirming(true);
      try {
        const response = await fetch(`/api/skill-orders/${orderId}`, {
          method: "POST", cache: "no-store", signal: controller.signal,
        });
        if (response.ok) {
          const data = await response.json();
          setStatus((current) => current === "pending" ? data.status : current);
          setNotice("");
        } else {
          setNotice("暂时无法确认到账，将自动重试。已完成付款请稍候。");
        }
      } catch {
        if (!controller.signal.aborted) setNotice("网络暂不可用，恢复后会自动确认付款。");
      } finally {
        checking = false;
        if (!controller.signal.aborted) setConfirming(false);
      }
    }
    void refreshPayment();
    const timer = window.setInterval(refreshPayment, 15_000);
    window.addEventListener("focus", refreshPayment);
    document.addEventListener("visibilitychange", refreshPayment);
    return () => {
      window.clearInterval(timer);
      controller.abort();
      window.removeEventListener("focus", refreshPayment);
      document.removeEventListener("visibilitychange", refreshPayment);
    };
  }, [orderId, status]);

  async function checkPayment() {
    if (busy) return;
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch(`/api/skill-orders/${orderId}`, { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "暂时无法确认付款");
      setStatus((current) => current === "pending" ? data.status : current);
      if (data.status === "pending") setNotice("尚未确认到账。若已付款，请稍后再查单。");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "暂时无法确认付款，请稍后重试");
    } finally {
      setBusy(false);
    }
  }

  if (status === "paid") return (
    <div className="space-y-4">
      <div role="status" className="flex items-center gap-3 rounded-2xl bg-emerald-50 px-4 py-3.5 text-emerald-900">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-emerald-100">
          <Check size={18} aria-hidden="true" />
        </span>
        <p className="text-sm font-semibold">付款成功，可以下载 ZIP。</p>
      </div>
      <div className="flex flex-wrap gap-2 [&>button]:h-11 [&>button]:rounded-xl [&>button]:px-4 [&>button]:text-sm">
        <SkillDownloadButton href={`/api/work-skills/${skillId}/download`} className="h-11 gap-2 rounded-xl px-4" />
        <CopyPromptButton text={skillAgentCommand(skillId, title, true)} label="复制执行指令" />
      </div>
      <ReceiptDelivery orderId={orderId} initialReceipt={initialReceipt} onStatusChange={setStatus} />
      <section aria-labelledby="skill-start-title" className="rounded-2xl bg-zinc-50 p-4 sm:p-5">
        <h2 id="skill-start-title" className="text-sm font-semibold text-zinc-950">下载后，怎么开始使用？</h2>
        <ol className="mt-4 list-decimal space-y-3 pl-5 text-sm leading-relaxed text-zinc-700 marker:font-semibold marker:text-zinc-950">
          <li><span className="font-medium text-zinc-950">解压 ZIP。</span>阅读文件夹中的 <code className="text-xs">SKILL.md</code> 或 <code className="text-xs">README.md</code>，了解需要准备的素材和工具。</li>
          <li><span className="font-medium text-zinc-950">在 Codex 中打开工作区。</span>把解压后的完整文件夹放进该工作区，让 Codex 可以读取其中的文件。</li>
          <li><span className="font-medium text-zinc-950">复制上方执行指令。</span>粘贴到 Codex 对话中，按提示提供素材、说明目标，并确认生成结果。</li>
        </ol>
        <p className="mt-4 border-t border-zinc-200 pt-3 text-xs leading-relaxed text-zinc-500">需要生成图片或视频时，请按商品详情中的最佳实践配置相应工具和模型，相关服务费用由对应平台收取。</p>
      </section>
    </div>
  );

  if (status !== "pending") return (
    <p role="status" className="rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm font-medium text-zinc-700">
      {status === "refunded" ? "订单已退款。" : "退款结果待确认。"}
    </p>
  );

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 rounded-2xl bg-zinc-50 px-4 py-3.5">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-zinc-200 text-zinc-800">
          <Clock size={18} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p role="status" className="text-sm font-semibold text-zinc-950">{confirming ? "正在确认付款…" : "等待支付宝确认到账"}</p>
          <p className="mt-0.5 text-sm leading-relaxed text-zinc-700">
            {payUrl ? "付款后会自动确认到账并显示下载按钮。已完成付款请稍候，无需重复支付。" : "当前无法发起支付宝付款，已付款订单会自动确认到账。"}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {payUrl && (
          <Button asChild className="h-11 grow gap-2 rounded-xl bg-zinc-950 px-4 text-white hover:bg-zinc-800 focus-visible:ring-zinc-600">
            <a href={payUrl} target="_blank" rel="noopener noreferrer">前往支付宝付款 <ArrowUpRight size={16} aria-hidden="true" /></a>
          </Button>
        )}
        <Button type="button" variant="outline" className="h-11 grow gap-2 rounded-xl px-4" disabled={busy || confirming} onClick={checkPayment}>
          <RefreshCw size={15} className={busy ? "motion-safe:animate-spin" : undefined} aria-hidden="true" />
          {busy ? "正在查单…" : "我已付款，查单"}
        </Button>
      </div>
      {notice && <p role="status" className="rounded-xl bg-zinc-50 px-4 py-3 text-sm text-zinc-700">{notice}</p>}
    </div>
  );
}
