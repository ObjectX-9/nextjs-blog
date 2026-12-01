export function isContentUrl(value: string) {
  if (/^\/(?![\/\\])/.test(value)) return !/[\\\u0000-\u0020\u007f]/.test(value);
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}
