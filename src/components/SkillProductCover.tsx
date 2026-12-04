import Image from "next/image";
import { Package } from "lucide-react";

export default function SkillProductCover({ src, background, sizes, onError, bare }: {
  src?: string;
  background?: string;
  sizes: string;
  onError?: () => void;
  bare?: boolean;
}) {
  const bareImage = bare && Boolean(src);
  return (
    <div className={`relative isolate grid aspect-[16/9] overflow-hidden rounded-2xl ${bareImage ? "" : "p-4"}`}
      style={bareImage ? undefined : { backgroundColor: background ?? "#e9eef4" }}>
      {!bareImage && <div className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-br from-white/70 via-white/15 to-transparent" />}
      {src ? (
        <div className={`absolute flex items-center justify-center ${bareImage ? "inset-0" : "inset-4 sm:inset-5"}`}>
          <Image src={src} alt="" width={0} height={0} sizes={sizes} onError={onError}
            className={`h-auto max-h-full w-auto max-w-full flex-none object-contain ${bareImage ? "rounded-2xl" : "rounded-xl"}`} />
        </div>
      ) : (
        <div aria-hidden="true" className="grid place-items-center">
          <div className="relative aspect-[5/4] w-20 sm:w-24">
            <div className="absolute inset-0 -translate-x-3 translate-y-1 -rotate-12 rounded-2xl border border-white/70 bg-white/35" />
            <div className="absolute inset-0 translate-x-3 translate-y-1 rotate-12 rounded-2xl border border-white/70 bg-white/55" />
            <div className="relative grid h-full place-items-center rounded-2xl border border-white bg-white/90 text-slate-700 shadow-[0_10px_24px_-10px_rgba(30,41,59,0.32)]">
              <div className="flex flex-col items-center gap-1.5">
                <Package size={28} strokeWidth={1.55} />
                <span className="font-mono text-[10px] font-semibold tracking-widest">ZIP</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
