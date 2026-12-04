"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, Check, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";

type EmailAction = { action: "logout" } | { action: "request"; email: string } |
  { action: "verify"; email: string; challenge: string; code: string };

async function emailAction(body: EmailAction) {
  const response = await fetch("/api/skill-orders/email", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "操作失败，请重试");
  return result;
}

export default function SkillEmailLogin({ email, enabled, onVerified }: {
  email?: string;
  enabled: boolean;
  onVerified?: () => void | Promise<void>;
}) {
  const router = useRouter();
  const [address, setAddress] = useState("");
  const [challenge, setChallenge] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [sentAddress, setSentAddress] = useState("");
  const [resendAt, setResendAt] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const sameAddress = address.trim().toLowerCase() === sentAddress;
  const countdown = sameAddress ? secondsLeft : 0;

  useEffect(() => {
    if (!resendAt) return;
    function updateCountdown() {
      setSecondsLeft(Math.max(0, Math.ceil((resendAt - Date.now()) / 1000)));
    }
    updateCountdown();
    const timer = window.setInterval(updateCountdown, 1000);
    return () => window.clearInterval(timer);
  }, [resendAt]);

  async function sendCode() {
    if (busy || countdown > 0) return;
    setBusy(true);
    setSending(true);
    setError("");
    try {
      const data = await emailAction({ action: "request", email: address });
      setChallenge(data.challenge);
      setCode("");
      setSentAddress(address.trim().toLowerCase());
      setSecondsLeft(data.resendAfterSeconds);
      setResendAt(Date.now() + data.resendAfterSeconds * 1000);
    } catch (error) {
      setError(error instanceof Error ? error.message : "发送失败，请重试");
    } finally {
      setSending(false);
      setBusy(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!challenge) {
      await sendCode();
      return;
    }
    setBusy(true);
    setError("");
    try {
      await emailAction({ action: "verify", email: address, challenge, code });
      setChallenge("");
      setCode("");
      if (onVerified) await onVerified();
      else router.refresh();
    } catch (error) {
      setError(error instanceof Error ? error.message : "操作失败，请重试");
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    setBusy(true);
    setError("");
    try {
      await emailAction({ action: "logout" });
      setAddress("");
      router.refresh();
    } catch {
      setError("退出失败，请重试");
    } finally {
      setBusy(false);
    }
  }

  if (email) return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-emerald-100 text-emerald-800">
          <Check size={16} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-zinc-600">已验证邮箱</p>
          <p className="break-all text-sm font-medium text-zinc-950">{email}</p>
        </div>
        <Button type="button" variant="ghost" size="sm" className="shrink-0 rounded-lg text-zinc-600"
          onClick={logout} disabled={busy}>退出登录</Button>
      </div>
      {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
    </div>
  );

  if (!enabled) return <p role="status" className="text-sm text-zinc-600">邮箱登录暂未开放。</p>;

  return (
    <form onSubmit={submit} aria-busy={busy} className="space-y-3">
      <div className="flex flex-wrap items-end gap-2">
        <label className="grid min-w-0 flex-1 basis-48 gap-1.5 text-sm font-medium text-zinc-800">
          {challenge ? "邮箱验证码" : "购买邮箱"}
          {challenge ? (
            <input key="code" name="code" value={code} onChange={(event) => setCode(event.target.value)}
              inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}"
              placeholder="6 位数字" maxLength={6} required disabled={busy}
              className="h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-base tabular-nums
                focus-visible:border-zinc-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-200" />
          ) : (
            <span className="relative block">
              <Mail size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
              <input name="email" type="email" autoComplete="email" maxLength={254} required disabled={busy}
                value={address} onChange={(event) => setAddress(event.target.value)} placeholder="name@example.com"
                className="h-11 w-full rounded-xl border border-zinc-300 bg-white pl-9 pr-3 text-base
                  focus-visible:border-zinc-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-200" />
            </span>
          )}
        </label>
        <Button type="submit" disabled={busy || (!challenge && countdown > 0)}
          className="h-11 grow gap-2 rounded-xl bg-zinc-900 px-4 text-white hover:bg-zinc-800">
          {sending ? "发送中…" : challenge ? (busy ? "验证中…" : "验证并登录") : (countdown > 0 ? `${countdown} 秒后可发送` : "发送验证码")}
          <ArrowRight size={15} aria-hidden="true" />
        </Button>
      </div>
      {challenge && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-zinc-50 px-3 py-2 text-sm leading-relaxed text-zinc-600">
          <p className="break-all" role="status">验证码已发送至 {address}，5 分钟内有效。</p>
          <button type="button" className="rounded-sm font-medium text-zinc-800 underline underline-offset-4 disabled:cursor-not-allowed disabled:text-zinc-400 disabled:no-underline"
            disabled={busy || countdown > 0} onClick={sendCode}>
            {sending ? "正在重发…" : countdown > 0 ? `${countdown} 秒后可重发` : "重发验证码"}
          </button>
          <button type="button" className="rounded-sm font-medium text-zinc-800 underline underline-offset-4" disabled={busy}
            onClick={() => { setChallenge(""); setCode(""); setError(""); }}>更换邮箱</button>
        </div>
      )}
      {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
    </form>
  );
}
