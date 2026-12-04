"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, Check, Clock, Download, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import CopyPromptButton from "@/components/CopyPromptButton";
import { skillAgentCommand } from "@/lib/skill-agent-command";
import type { SkillOrderStatus } from "@/lib/skill-orders";

export default function OrderPayment({ orderId, skillId, title, initialStatus, payUrl }: {
  orderId: string;
  skillId: string;
  title: string;
  initialStatus: SkillOrderStatus;
  payUrl: string | null;
}) {
  const [status, setStatus] = useState(initialStatus);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (status !== "pending") return;
    const controller = new AbortController();
    const timer = window.setInterval(async () => {
      if (document.hidden) return;
      try {
        const response = await fetch(`/api/skill-orders/${orderId}`, { cache: "no-store", signal: controller.signal });
        if (response.ok) setStatus((await response.json()).status);
      } catch {
        // The separate status button remains available if a poll fails.
      }
    }, 4000);
    return () => { window.clearInterval(timer); controller.abort(); };
  }, [orderId, status]);

  async function checkPayment() {
    if (busy) return;
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch(`/api/skill-orders/${orderId}`, { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "暂时无法确认付款");
      setStatus(data.status);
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
        <Button asChild className="h-11 gap-2 rounded-xl px-4">
          <a href={`/api/work-skills/${skillId}/download`} download><Download size={16} aria-hidden="true" /> 下载 ZIP</a>
        </Button>
        <CopyPromptButton text={skillAgentCommand(skillId, title, true)} label="复制执行指令" />
      </div>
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
          <p role="status" className="text-sm font-semibold text-zinc-950">等待支付宝确认到账</p>
          <p className="mt-0.5 text-sm leading-relaxed text-zinc-700">
            {payUrl ? "支付宝将在新页面打开，完成付款后可返回此页下载。" : "当前无法发起支付宝付款。已付款可在此查询。"}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {payUrl && (
          <Button asChild className="h-11 grow gap-2 rounded-xl bg-zinc-950 px-4 text-white hover:bg-zinc-800 focus-visible:ring-zinc-600">
            <a href={payUrl} target="_blank" rel="noopener noreferrer">前往支付宝付款 <ArrowUpRight size={16} aria-hidden="true" /></a>
          </Button>
        )}
        <Button type="button" variant="outline" className="h-11 grow gap-2 rounded-xl px-4" disabled={busy} onClick={checkPayment}>
          <RefreshCw size={15} className={busy ? "motion-safe:animate-spin" : undefined} aria-hidden="true" />
          {busy ? "正在查单…" : "我已付款，查单"}
        </Button>
      </div>
      {notice && <p role="status" className="rounded-xl bg-zinc-50 px-4 py-3 text-sm text-zinc-700">{notice}</p>}
    </div>
  );
}
