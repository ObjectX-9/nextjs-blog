"use client";

import { App, Button } from "antd";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { SkillOrderStatus } from "@/lib/skill-orders";

export default function OrderActions({ id, status }: { id: string; status: SkillOrderStatus }) {
  const router = useRouter();
  const { modal, message } = App.useApp();
  const [busy, setBusy] = useState(false);

  async function run(action: "check" | "refund" | "record-refunded" | "restore-paid") {
    setBusy(true);
    try {
      const response = await fetch(`/api/skill-orders/${id}/${action === "refund" ? "refund" : "admin"}`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "订单操作失败");
      message.success(result.status === "pending" ? "尚未确认付款" : "已更新订单");
    } catch (error) {
      message.error(error instanceof Error ? error.message : "订单操作失败");
    } finally {
      router.refresh();
      setBusy(false);
    }
  }

  function confirm(action: "refund" | "record-refunded" | "restore-paid", title: string, content: string) {
    modal.confirm({
      title, content, okText: "确认", cancelText: "取消",
      okType: action === "restore-paid" ? "primary" : "danger", onOk: () => run(action),
    });
  }

  if (status === "pending") return <Button size="small" disabled={busy} onClick={() => void run("check")}>查单</Button>;
  if (status === "paid") return (
    <Button size="small" danger disabled={busy} onClick={() => confirm("refund", "全额退款？", "退款成功后，订单的后续下载权限将撤销。")}>退款</Button>
  );
  if (status === "refund_pending") return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground">请先在 ZPAY 商户后台核对退款结果。</p>
      <div className="flex flex-wrap gap-2">
        <Button size="small" danger disabled={busy} onClick={() => confirm("record-refunded", "登记已退款？", "仅在 ZPAY 确认全额退款成功后登记。")}>登记已退款</Button>
        <Button size="small" disabled={busy} onClick={() => confirm("restore-paid", "恢复已付款状态？", "仅在 ZPAY 确认退款没有发生、也没有正在处理时恢复。")}>恢复已付款</Button>
      </div>
    </div>
  );
  return null;
}
