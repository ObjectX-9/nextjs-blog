"use client";

import { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function CopyPromptButton({ text, label = "复制 Prompt", className = "" }: { text: string; label?: string; className?: string }) {
  const [feedback, setFeedback] = useState<{ status: "idle" | "copied" | "error" }>({ status: "idle" });
  const { status } = feedback;

  useEffect(() => {
    if (feedback.status === "idle") return;
    const timer = setTimeout(() => setFeedback({ status: "idle" }), 2200);
    return () => clearTimeout(timer);
  }, [feedback]);

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(text);
      setFeedback({ status: "copied" });
    } catch {
      setFeedback({ status: "error" });
    }
  }

  return (
    <Button type="button" variant="outline" size="sm" className={`gap-2 ${className}`} onClick={copyPrompt}>
      {status === "copied" ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
      <span aria-live="polite">{status === "copied" ? "已复制" : status === "error" ? "复制失败，重试" : label}</span>
    </Button>
  );
}
