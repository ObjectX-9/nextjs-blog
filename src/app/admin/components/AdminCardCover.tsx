import type { ReactNode } from "react";
import AdminPreviewImage from "./AdminPreviewImage";

type CoverProps = {
  src?: string;
  children?: ReactNode;
  alt?: string;
  variant?: "card" | "wide" | "thumbnail";
  fit?: "cover" | "contain";
  backgroundColor?: string;
  framed?: boolean;
};

const sizes = {
  card: "(max-width: 639px) 100vw, (max-width: 1535px) 50vw, 28rem",
  wide: "(max-width: 639px) 100vw, 36rem",
  thumbnail: "5rem",
};

export default function AdminCardCover({ src, children, alt = "", variant = "card", fit = "cover", backgroundColor, framed }: CoverProps) {
  const url = src?.trim() ?? "";
  if (!children && !/^(?:https?:\/\/|\/(?![\/\\]))/i.test(url)) return null;

  const thumbnail = variant === "thumbnail";
  return (
    <div
      className={thumbnail ? "w-20 shrink-0 overflow-hidden rounded-lg border border-border bg-muted" : "overflow-hidden border-b border-border bg-muted"}
      style={{ backgroundColor }}
    >
      <div className={variant === "wide" ? "relative mx-auto aspect-video w-full max-w-xl" : "relative aspect-video"}>
        {children ?? (
          <AdminPreviewImage src={url} alt={alt} sizes={sizes[variant]} framed={framed}
            className={fit === "contain" ? (backgroundColor ? "object-contain p-[6%]" : "object-contain") : "object-cover"} />
        )}
      </div>
    </div>
  );
}
