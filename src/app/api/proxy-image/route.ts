import { streamLocalUpload, uploadContentType, uploadPath } from "@/lib/local-uploads";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const imageUrl = searchParams.get("url");

  if (!imageUrl) {
    return NextResponse.json({ error: "No image URL provided" }, { status: 400 });
  }

  try {
    if (imageUrl.startsWith("/uploads/")) {
      const filePath = uploadPath(imageUrl.slice("/uploads/".length).split("/"));
      const { body, size } = await streamLocalUpload(filePath);
      return new NextResponse(body, {
        headers: {
          "Content-Type": uploadContentType(filePath) || "application/octet-stream",
          "Content-Length": String(size),
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
    const response = await fetch(imageUrl, { signal: request.signal });
    if (!response.ok) {
      throw new Error(`Failed to fetch image from ${imageUrl}`);
    }

    const headers = {
      "Content-Type": response.headers.get("content-type") || "image/jpeg",
      "Access-Control-Allow-Origin": "*",
    };

    return new NextResponse(response.body, { headers });
  } catch (error) {
    console.error("Error proxying image:", error);
    return NextResponse.json(
      { error: "Failed to proxy image" },
      { status: 500 }
    );
  }
}
