import { NextResponse } from "next/server";
import { streamLocalUpload, uploadContentType, uploadPath } from "@/lib/local-uploads";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function serveUpload(request: Request, { params }: { params: { path: string[] } }) {
  try {
    const filePath = uploadPath(params.path);
    const contentType = uploadContentType(filePath);
    if (!contentType) return new NextResponse(null, { status: 404 });
    const rangeHeader = request.headers.has("if-range") ? null : request.headers.get("range");
    const { body, size, range } = await streamLocalUpload(filePath, { rangeHeader, headersOnly: request.method === 'HEAD' });
    if (range === false) {
      return new NextResponse(null, {
        status: 416,
        headers: { "Accept-Ranges": "bytes", "Content-Range": `bytes */${size}` },
      });
    }

    return new NextResponse(body, {
      status: range ? 206 : 200,
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(range ? range.end - range.start + 1 : size),
        "Accept-Ranges": "bytes",
        ...(range && { "Content-Range": `bytes ${range.start}-${range.end}/${size}` }),
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return new NextResponse(null, { status: 404 });
  }
}

export const GET = serveUpload;
export const HEAD = serveUpload;
