import { isValidBvid } from "@/app/utils/bilibili";

export const skillProductMediaDirectory = "skill-products";
export const skillProductImageMaxBytes = 4 * 1024 * 1024;
export const skillProductVideoMaxBytes = 32 * 1024 * 1024;
export const skillProductImageExtension = /\.(?:png|jpe?g|webp|gif|avif)$/i;
export const skillProductVideoExtension = /\.(?:mp4|webm)$/i;

export function getSkillDemoVideoUrls({ demoVideoUrls, demoVideoUrl }: {
  demoVideoUrls?: string[];
  demoVideoUrl?: string;
}) {
  return demoVideoUrls ?? (demoVideoUrl ? [demoVideoUrl] : []);
}

export function parseSkillDemoVideo(value: string) {
  const source = value.trim();
  if (source.length > 2048) return null;
  if (/^\/uploads\/videos\/skill-products\/[a-z0-9-]+\.(?:mp4|webm)$/i.test(source)) {
    return { kind: "file", url: source } as const;
  }

  let url: URL;
  try {
    url = new URL(source);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password) return null;

  if (url.hostname === "www.bilibili.com" || url.hostname === "bilibili.com") {
    const match = url.pathname.match(/^\/video\/([^/]+)\/?$/);
    if (!match || !isValidBvid(match[1])) return null;
    const bvid = match[1];
    const page = url.searchParams.get("p") ?? "";
    const validPage = /^[1-9]\d{0,3}$/.test(page) ? page : "1";
    const embed = new URL("https://player.bilibili.com/player.html");
    embed.search = new URLSearchParams({ bvid, page: validPage, autoplay: "0" }).toString();
    const watch = `https://www.bilibili.com/video/${bvid}${validPage === "1" ? "" : `?p=${validPage}`}`;
    return { kind: "bilibili", url: watch, embedUrl: embed.href } as const;
  }

  return skillProductVideoExtension.test(url.pathname) ? { kind: "file", url: url.href } as const : null;
}
