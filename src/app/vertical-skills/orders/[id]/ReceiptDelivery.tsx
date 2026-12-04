"use client";

import { useEffect, useState } from "react";
import { Mail, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { SkillReceiptDelivery } from "@/lib/skill-receipts";
import type { SkillOrderStatus } from "@/lib/skill-orders";

const dateFormat = new Intl.DateTimeFormat("zh-CN", {
  timeZone: "Asia/Shanghai", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});
const labels = {
  waiting: "购买凭证等待发送",
  sending: "购买凭证正在发送",
  retrying: "购买凭证正在自动重试",
  sent: "购买凭证已发送",
  unavailable: "购买凭证暂时无法发送",
};

export default function ReceiptDelivery({ orderId, initialReceipt, onStatusChange }: {
  orderId: string;
  initialReceipt: SkillReceiptDelivery;
  onStatusChange: (status: SkillOrderStatus) => void;
}) {
  const [delivery, setDelivery] = useState(initialReceipt);
  const [sending, setSending] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!delivery.resendAt) {
      setSecondsLeft(0);
      return;
    }
    const deadline = new Date(delivery.resendAt).getTime();
    const update = () => setSecondsLeft(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [delivery.resendAt]);

  useEffect(() => {
    if (delivery.state === "sent" || delivery.state === "unavailable") return;
    const controller = new AbortController();
    let fetching = false;
    async function refreshDelivery() {
      if (document.hidden || fetching) return;
      fetching = true;
      try {
        const response = await fetch(`/api/skill-orders/${orderId}`, { cache: "no-store", signal: controller.signal });
        if (!response.ok) return;
        const data = await response.json();
        onStatusChange(data.status);
        setDelivery(data.receipt);
      } catch {
        // Keep the last known state until the next refresh.
      } finally {
        fetching = false;
      }
    }
    void refreshDelivery();
    const timer = window.setInterval(refreshDelivery, 15_000);
    window.addEventListener("focus", refreshDelivery);
    document.addEventListener("visibilitychange", refreshDelivery);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshDelivery);
      document.removeEventListener("visibilitychange", refreshDelivery);
    };
  }, [orderId, delivery.state, onStatusChange]);

  async function resend() {
    if (sending || secondsLeft > 0) return;
    setSending(true);
    setError("");
    try {
      const response = await fetch(`/api/skill-orders/${orderId}/receipt`, { method: "POST" });
      const data = await response.json();
      if (data.receipt) setDelivery(data.receipt);
      if (data.status) onStatusChange(data.status);
      if (!response.ok) throw new Error(data.error || "发送失败，请稍后重试");
    } catch (error) {
      setError(error instanceof Error ? error.message : "发送失败，请稍后重试");
    } finally {
      setSending(false);
    }
  }

  return (
    <section aria-label="购买凭证邮件" className="space-y-3 rounded-2xl border border-zinc-200 p-4">
      <div className="flex items-start gap-3">
        <Mail size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-zinc-500" />
        <div className="min-w-0 space-y-1">
          <p role="status" className="text-sm font-semibold text-zinc-950">{sending ? "正在重新发送购买凭证…" : labels[delivery.state]}</p>
          <p className="break-all text-sm text-zinc-600">{delivery.email}</p>
          {delivery.state === "sent" && delivery.sentAt && (
            <p className="text-xs leading-relaxed text-zinc-500">发送于 {dateFormat.format(new Date(delivery.sentAt))}（北京时间），邮件中的按钮可直接下载 ZIP。</p>
          )}
          {delivery.state === "retrying" && (
            <p className="text-xs leading-relaxed text-zinc-500">邮件暂未发送成功，系统会自动补发。{delivery.nextAttemptAt && `下一次尝试时间为 ${dateFormat.format(new Date(delivery.nextAttemptAt))}（北京时间）。`}</p>
          )}
          {delivery.state === "unavailable" && <p className="text-xs text-zinc-500">你可以通过上方按钮下载已购买的 ZIP。</p>}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-3">
        <p className="text-xs text-zinc-500">未收到时，可先检查垃圾邮件。</p>
        <Button type="button" variant="outline" onClick={resend}
          disabled={sending || secondsLeft > 0 || delivery.state === "unavailable"}
          className="h-10 gap-2 rounded-full px-4 text-xs">
          <RefreshCw size={14} aria-hidden="true" className={sending ? "motion-safe:animate-spin" : undefined} />
          {secondsLeft > 0 ? `${secondsLeft} 秒后可重发` : "重新发送购买凭证"}
        </Button>
      </div>
      {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
    </section>
  );
}
