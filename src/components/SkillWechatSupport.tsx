"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { Headphones, QrCode, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSiteStore } from "@/store/site";

export default function SkillWechatSupport() {
  const qrcode = useSiteStore((state) => state.site?.qrcode?.trim());
  const loading = useSiteStore((state) => state.loading);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [failedSource, setFailedSource] = useState<string>();

  function openDialog() {
    const dialog = dialogRef.current;
    if (!dialog || dialog.open) return;
    setFailedSource(undefined);
    setOpen(true);
    dialog.showModal();
  }

  return (
    <section aria-labelledby="skill-support" className="rounded-3xl border border-zinc-200 bg-white p-5 shadow-sm sm:px-6">
      <div className="flex items-start gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-zinc-100 text-zinc-900">
          <Headphones size={17} aria-hidden="true" />
        </span>
        <div>
          <h2 id="skill-support" className="text-sm font-semibold text-zinc-950">客服支持</h2>
          <p className="mt-1 text-sm leading-relaxed text-zinc-600">购买、下载或使用问题，可通过微信联系。</p>
        </div>
      </div>
      <Button type="button" variant="outline" aria-haspopup="dialog" aria-controls="skill-wechat-dialog" onClick={openDialog}
        className="mt-3 min-h-10 w-full justify-between gap-2 rounded-xl border-zinc-200 px-3 text-zinc-900">
        微信客服 <QrCode size={16} aria-hidden="true" />
      </Button>

      <dialog id="skill-wechat-dialog" ref={dialogRef} aria-labelledby="skill-wechat-title" aria-describedby="skill-wechat-hint"
        onClose={() => setOpen(false)} onClick={(event) => {
          if (event.target === event.currentTarget) dialogRef.current?.close();
        }}
        className="fixed inset-0 m-auto max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_2rem)] max-w-xs overflow-y-auto rounded-3xl border border-zinc-200 bg-white p-0 text-zinc-950 shadow-xl backdrop:bg-black/40">
        <div className="space-y-3 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 id="skill-wechat-title" className="text-lg font-semibold">微信客服</h2>
            <Button type="button" variant="ghost" size="icon" className="h-8 w-8 rounded-full"
              aria-label="关闭微信客服" onClick={() => dialogRef.current?.close()}>
              <X size={17} aria-hidden="true" />
            </Button>
          </div>
          <p id="skill-wechat-hint" role="status" className="text-sm leading-relaxed text-zinc-600">
            {qrcode === failedSource && failedSource
              ? "二维码加载失败，请稍后重试。"
              : qrcode ? "打开微信扫一扫，联系客服。"
              : loading ? "正在加载二维码…" : "站点尚未配置微信二维码。"}
          </p>
          {open && qrcode && qrcode !== failedSource && (
            <div className="rounded-2xl border border-zinc-200 bg-white p-3">
              <Image src={qrcode} alt="微信客服二维码" width={240} height={240} unoptimized
                onError={() => setFailedSource(qrcode)} className="mx-auto h-auto max-w-full object-contain" />
            </div>
          )}
        </div>
      </dialog>
    </section>
  );
}
