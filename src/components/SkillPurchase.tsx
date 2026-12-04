"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { AlertTriangle, ArrowRight, ChevronUp, Download, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import SkillEmailLogin from "@/components/SkillEmailLogin";
import SkillUsageNotes from "@/components/SkillUsageNotes";
import { skillPriceAmount } from "@/lib/skill-price";

export default function SkillPurchase({ skillId, priceFen, enabled, emailEnabled, email }: {
  skillId: string;
  priceFen: number;
  enabled: boolean;
  emailEnabled: boolean;
  email?: string;
}) {
  const router = useRouter();
  const submitting = useRef(false);
  const usageDialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [loginOpen, setLoginOpen] = useState(false);
  const [usageChecked, setUsageChecked] = useState(false);
  const [usageAccepted, setUsageAccepted] = useState(false);
  const loginId = useId();
  const usageTitleId = useId();
  const canPurchase = enabled && Boolean(email || emailEnabled);

  async function startOrder(acceptedUsage: boolean) {
    if (!acceptedUsage || submitting.current || !enabled || !email) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/skill-orders", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ skillId, acceptedUsage }),
      });
      const data = await response.json();
      if (response.status === 401) router.refresh();
      if (!response.ok) throw new Error(data.error || "下单失败，请重试");
      router.push(data.href);
    } catch (error) {
      setError(error instanceof Error ? error.message : "下单失败，请重试");
      submitting.current = false;
      setBusy(false);
    }
  }

  function handlePurchase() {
    if (!usageAccepted) {
      setUsageChecked(false);
      usageDialog.current?.showModal();
      return;
    }
    if (email) {
      void startOrder(usageAccepted);
    } else {
      setLoginOpen((open) => !open);
    }
  }

  function continuePurchase() {
    if (!usageChecked || !canPurchase) return;
    setUsageAccepted(true);
    setLoginOpen(true);
    usageDialog.current?.close();
    if (email) void startOrder(usageChecked);
  }

  const purchaseLabel = busy ? "正在创建订单…" : !usageAccepted ? "立即购买"
    : email ? "继续付款" : loginOpen ? "收起邮箱验证" : "填写购买邮箱";

  return (
    <section aria-label="购买 Skill" aria-busy={busy}
      className="overflow-hidden rounded-3xl border border-zinc-200 bg-white shadow-sm">
      <div className="border-b border-zinc-200 bg-zinc-50 px-5 py-5 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-zinc-900">单件买断</h2>
          <Button asChild variant="ghost" size="sm" className="gap-1.5 rounded-lg text-zinc-600">
            <Link href="/vertical-skills/orders"><FileText size={14} aria-hidden="true" /> 我的订单</Link>
          </Button>
        </div>
        <p className="mt-1 flex items-baseline gap-1 font-semibold text-zinc-950">
          <span className="text-2xl">¥</span>
          <span className="text-5xl leading-none tracking-tight tabular-nums">{skillPriceAmount(priceFen)}</span>
        </p>
      </div>

      <div className="space-y-3 p-5 sm:px-6">
        <a href="#skill-usage" className="flex min-h-9 w-fit items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-sm font-semibold text-amber-950 underline-offset-4 hover:bg-amber-100 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700">
          <AlertTriangle size={15} className="shrink-0 text-amber-700" aria-hidden="true" /> 购买前请阅读使用须知
        </a>
        <Button type="button" onClick={handlePurchase}
          disabled={busy || !canPurchase}
          aria-haspopup={usageAccepted ? undefined : "dialog"}
          aria-expanded={usageAccepted && !email ? loginOpen : undefined}
          aria-controls={!email && loginOpen ? loginId : undefined}
          className="h-12 w-full justify-between rounded-xl bg-zinc-950 px-4 text-base font-semibold text-white hover:bg-zinc-800
            focus-visible:ring-zinc-600 disabled:opacity-100 disabled:bg-zinc-100 disabled:text-zinc-600">
          {purchaseLabel}
          {!email && loginOpen ? <ChevronUp size={18} aria-hidden="true" /> : <ArrowRight size={18} aria-hidden="true" />}
        </Button>

        {!canPurchase ? (
          <p role="status" className="text-sm leading-relaxed text-zinc-600">
            {enabled ? "当前环境的邮箱验证暂不可用。" : "支付宝网页支付暂未开放。"}
          </p>
        ) : (
          <p className="flex items-start gap-2 text-sm leading-relaxed text-zinc-600">
            <Download size={16} className="mt-0.5 shrink-0" aria-hidden="true" /> 支付宝付款后即可下载 ZIP
          </p>
        )}

        {canPurchase && (email || loginOpen) && (
          <div id={loginId} className="space-y-2 border-t border-zinc-100 pt-3">
            <SkillEmailLogin email={email} enabled={emailEnabled} />
            <p className="text-sm leading-relaxed text-zinc-600">
              {email ? "购买凭证将发送到这个邮箱。" : "验证邮箱后购买，换设备也能用同一邮箱下载。"}
            </p>
          </div>
        )}
        {error && <p role="alert" className="rounded-xl bg-red-50 px-3.5 py-3 text-sm text-red-800">{error}</p>}
      </div>

      <dialog ref={usageDialog} aria-labelledby={usageTitleId}
        onClick={(event) => {
          if (event.target === event.currentTarget) usageDialog.current?.close();
        }}
        className="fixed inset-0 m-auto max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_2rem)] max-w-lg overflow-y-auto rounded-3xl border border-zinc-200 bg-white p-0 text-zinc-950 shadow-xl backdrop:bg-black/40">
        <div>
          <header className="flex items-center gap-3 border-b border-amber-200 bg-amber-50 px-5 py-4 sm:px-6">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-800">
              <AlertTriangle size={18} aria-hidden="true" />
            </span>
            <h2 id={usageTitleId} className="text-lg font-semibold tracking-tight text-amber-950">购买与使用须知</h2>
          </header>
          <div className="px-5 py-4 sm:px-6">
            <SkillUsageNotes paid />
          </div>
          <div className="space-y-4 border-t border-zinc-100 bg-white px-5 py-4 sm:px-6">
            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm font-semibold leading-5 text-amber-950">
              <input type="checkbox" checked={usageChecked} onChange={(event) => setUsageChecked(event.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-amber-800" />
              我已阅读并了解怎么使用 Skill
            </label>
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="outline" className="h-10 rounded-xl" onClick={() => usageDialog.current?.close()}>
                取消
              </Button>
              <Button type="button" className="h-10 rounded-xl bg-zinc-950 text-white hover:bg-zinc-800"
                disabled={!usageChecked || busy || !canPurchase} onClick={continuePurchase}>
                {email ? "继续付款" : "继续验证邮箱"}
              </Button>
            </div>
          </div>
        </div>
      </dialog>
    </section>
  );
}
