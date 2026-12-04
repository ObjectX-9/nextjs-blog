"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";

export default function SkillOrderRecovery() {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function recover(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/skill-orders/recover", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: data.get("orderId"), email: data.get("email") }),
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "暂时无法发送，请稍后重试");
      }
      setNotice("若订单已付款且邮箱匹配，购买凭证将发到邮箱。");
    } catch (error) {
      setError(error instanceof Error ? error.message : "暂时无法发送，请稍后重试");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={recover} aria-busy={busy} className="space-y-4 rounded-xl border border-gray-200 bg-zinc-50/50 p-5">
      <h2 className="font-semibold">用邮箱找回订单</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1.5 text-sm">订单号
          <input name="orderId" className="min-h-11 rounded-lg border border-gray-300 bg-white px-3" maxLength={32} required />
        </label>
        <label className="grid gap-1.5 text-sm">购买邮箱
          <input name="email" type="email" autoComplete="email" maxLength={254}
            className="min-h-11 rounded-lg border border-gray-300 bg-white px-3" required />
        </label>
      </div>
      <Button type="submit" variant="outline" disabled={busy}>{busy ? "发送中…" : "重新发送购买凭证"}</Button>
      {notice && <p role="status" className="text-sm text-gray-600">{notice}</p>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </form>
  );
}
