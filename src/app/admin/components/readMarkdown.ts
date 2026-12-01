export async function readMarkdown(path: string, signal: AbortSignal): Promise<string> {
  const query = new URLSearchParams({ url: path });
  const response = await fetch(`/api/proxy-content?${query}`, { signal });
  if (!response.ok) throw new Error('无法加载原有正文');

  const { data } = await response.json();
  if (typeof data?.content !== 'string') throw new Error('无法读取正文内容');
  return data.content;
}
