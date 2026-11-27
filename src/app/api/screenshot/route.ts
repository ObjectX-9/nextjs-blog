import { NextResponse } from "next/server";

const SCREENSHOT_TTL = 60_000;
const SCREENSHOT_CACHE_LIMIT = 128;
const cachedScreenshots = new Map<string, { screenshot: string; expiresAt: number }>();
const pendingScreenshots = new Map<string, Promise<string | undefined>>();

function loadScreenshot(url: string): Promise<string | undefined> {
  const cached = cachedScreenshots.get(url);
  if (cached && cached.expiresAt > Date.now()) return Promise.resolve(cached.screenshot);

  const pending = pendingScreenshots.get(url);
  if (pending) return pending;

  const request = fetch(
    `https://api.microlink.io/?url=${encodeURIComponent(url)}&screenshot=true&meta=false`,
    { signal: AbortSignal.timeout(8_000) }
  ).then(async (response) => {
    const data = await response.json();
    const screenshot = data.data?.screenshot?.url;
    if (typeof screenshot !== "string" || !screenshot) return undefined;

    if (response.ok) {
      cachedScreenshots.delete(url);
      cachedScreenshots.set(url, { screenshot, expiresAt: Date.now() + SCREENSHOT_TTL });
      if (cachedScreenshots.size > SCREENSHOT_CACHE_LIMIT) {
        const oldest = cachedScreenshots.keys().next().value;
        if (oldest !== undefined) cachedScreenshots.delete(oldest);
      }
    }
    return screenshot;
  }).finally(() => pendingScreenshots.delete(url));

  pendingScreenshots.set(url, request);
  return request;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const url = searchParams.get("url");

  if (!url) {
    return NextResponse.json({ error: "URL is required" }, { status: 400 });
  }

  try {
    return NextResponse.json({ screenshot: await loadScreenshot(url) });
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to get screenshot" },
      { status: 500 }
    );
  }
}
