import { getPublicContentMedia } from "@/lib/public-content-media";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: { path: string[] } }) {
  const media = await getPublicContentMedia(`/${params.path.join("/")}`);
  if (!media) return new Response(null, { status: 404 });

  const headers = new Headers({
    "Content-Type": media.contentType,
    "Cache-Control": "public, max-age=86400",
    "X-Content-Type-Options": "nosniff",
  });
  if (media.contentType === "application/zip") headers.set("Content-Disposition", "attachment");
  return new Response(new Uint8Array(media.data.value()), { headers });
}
