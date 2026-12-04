"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Download, Loader2, RefreshCw } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";

export default function SkillDownloadButton({ href, className, size }: {
  href: string;
  className?: string;
  size?: ButtonProps["size"];
}) {
  const request = useRef<AbortController | null>(null);
  const [state, setState] = useState<"idle" | "preparing" | "started" | "failed">("idle");
  const [error, setError] = useState("");
  const [needsLogin, setNeedsLogin] = useState(false);

  useEffect(() => () => {
    request.current?.abort();
    request.current = null;
  }, []);

  async function download() {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 60_000);
    setState("preparing");
    setError("");
    setNeedsLogin(false);
    try {
      const response = await fetch(href, { cache: "no-store", credentials: "same-origin", signal: controller.signal });
      if ([401, 402, 403].includes(response.status)) {
        setNeedsLogin(true);
        throw new Error("请用购买时的邮箱验证登录，再下载此 Skill。");
      }
      if (response.status === 404) throw new Error("ZIP 暂不可用，请稍后重试或联系微信客服。");
      if (!response.ok) throw new Error("暂时无法下载，请稍后重试。");
      if (!response.headers.get("content-type")?.includes("application/zip")) {
        throw new Error("未能获取 ZIP 文件，请刷新页面后重试。");
      }
      const blob = await response.blob();
      if (!blob.size) throw new Error("下载文件为空，请稍后重试。");
      if (request.current !== controller) return;
      let filename = "skill.zip";
      const encodedName = response.headers.get("content-disposition")?.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
      if (encodedName) {
        try { filename = decodeURIComponent(encodedName); } catch { /* Use the fallback filename. */ }
      }
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      // Give the browser time to consume the Blob before releasing its URL.
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setState("started");
    } catch (error) {
      if (request.current !== controller) return;
      setState("failed");
      setError(controller.signal.aborted ? "下载超时，请检查网络后重试。"
        : error instanceof TypeError ? "网络连接失败，请检查网络后重试。"
        : error instanceof Error ? error.message : "下载失败，请重试。");
    } finally {
      window.clearTimeout(timeout);
      if (request.current === controller) request.current = null;
    }
  }

  const Icon = state === "preparing" ? Loader2 : state === "failed" ? RefreshCw : Download;
  return (
    <div className="inline-flex min-w-0 flex-col items-start gap-2">
      <Button type="button" size={size} className={className} disabled={state === "preparing"}
        aria-busy={state === "preparing"} onClick={download}>
        <Icon size={16} aria-hidden="true" className={state === "preparing" ? "motion-safe:animate-spin" : undefined} />
        {state === "preparing" ? "正在准备下载…" : state === "failed" ? "重试下载" : state === "started" ? "再次下载 ZIP" : "下载 ZIP"}
      </Button>
      {state === "preparing" && <p role="status" className="text-xs text-zinc-500">正在获取 ZIP，请稍候。</p>}
      {state === "started" && <p role="status" className="max-w-xs text-xs leading-relaxed text-zinc-600">文件已交给浏览器下载，请在下载列表中查看。</p>}
      {state === "failed" && <div role="alert" className="max-w-xs space-y-1 text-sm leading-relaxed text-red-800">
        <p>{error}</p>
        {needsLogin && <Link href="/vertical-skills/orders" className="inline-flex min-h-9 items-center font-medium underline underline-offset-4">验证购买邮箱</Link>}
      </div>}
    </div>
  );
}
