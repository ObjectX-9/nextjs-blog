import { articlesService } from '@/app/business/articles';
import type { Article } from '@/app/model/article';

let pendingContent: { id: string; result: Promise<Article | undefined> } | undefined;

export function preloadArticleContent(id: string) {
  if (pendingContent?.id === id) return;

  const pending = { id, result: articlesService.getArticle(id).catch(() => undefined) };
  pendingContent = pending;
  window.setTimeout(() => {
    if (pendingContent === pending) pendingContent = undefined;
  }, 10_000);
}

export async function loadArticleContent(id: string, signal: AbortSignal): Promise<Article> {
  const pending = pendingContent?.id === id ? pendingContent : undefined;
  if (pending) {
    const article = await pending.result;
    if (signal.aborted) throw signal.reason;
    if (pendingContent === pending) pendingContent = undefined;
    if (article) return article;
  }

  return articlesService.getArticle(id, signal);
}
