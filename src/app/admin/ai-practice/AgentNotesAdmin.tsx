import Link from "next/link";
import AdminCardCover from "@/app/admin/components/AdminCardCover";
import PublicContentForm from "@/app/admin/components/PublicContentForm";
import { ARTICLE_CATEGORY_SORT } from "@/app/api/articles/list-options";
import { getCollectionCategoryName } from "@/app/articles/components/collection-category-name";
import { ArticleStatus } from "@/app/model/article";
import { articleCategoryDb, articleDb } from "@/utils/db-instances";
import type { ContentGroup } from "@/lib/public-content";

export type AgentNotesSearchParams = { category?: string; edit?: string; page?: string };

const pathname = "/admin/ai-practice/agent-notes";
const pageSize = 12;

function contentValue(group: ContentGroup, key: string) {
  return group.fields.find((field) => field.key === key)?.value ?? "";
}

export default async function AgentNotesAdmin({ groups, searchParams }: {
  groups: ContentGroup[];
  searchParams: AgentNotesSearchParams;
}) {
  const settings = groups.find(({ entry }) => !entry);
  const editGroup = searchParams.edit === "settings" ? settings
    : groups.find(({ entry }) => entry && entry.id === searchParams.edit);
  const requestedPage = Number(searchParams.page);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 && requestedPage < Number.MAX_SAFE_INTEGER / pageSize
    ? requestedPage : 1;
  const categoryQuery = searchParams.category ? { category: searchParams.category } : {};
  const listHref = { pathname, query: { ...categoryQuery, page } };

  if (editGroup) {
    return (
      <div className="space-y-4">
        <Link href={listHref} prefetch={false} className="admin-text-link">返回分类和文档</Link>
        <PublicContentForm key={searchParams.edit} section="agent-notes" groups={[editGroup]} />
      </div>
    );
  }

  const prefix = settings ? contentValue(settings, "categoryPrefix") : "";
  const articleCategories = await articleCategoryDb.find({}, {
    projection: { name: 1 },
    sort: { isTop: -1, order: 1, name: 1 },
  });
  const remote = articleCategories.flatMap(({ _id, name }) => {
    const label = getCollectionCategoryName(name, prefix);
    return _id && label ? [{ id: _id, label }] : [];
  });
  const notesByTopic = new Map<string, { id: string; title: string; summary: string }[]>();
  for (const group of groups) {
    if (group.entry?.role !== "note") continue;
    const { id, topicId } = group.entry;
    const notes = notesByTopic.get(topicId) ?? [];
    notes.push({ id, title: contentValue(group, `${id}-title`), summary: contentValue(group, `${id}-summary`) });
    notesByTopic.set(topicId, notes);
  }
  const topics = groups.flatMap((group) => {
    if (group.entry?.role !== "note-topic") return [];
    const { id, sourceName } = group.entry;
    return [{
      id,
      label: contentValue(group, `${id}-name`),
      articleCategoryId: remote.find(({ label }) => label === sourceName)?.id,
    }];
  });
  const mergedIds = new Set(topics.map(({ articleCategoryId }) => articleCategoryId));
  const categories = [
    ...topics,
    ...remote.filter(({ id }) => !mergedIds.has(id)).map(({ id, label }) => ({ id, label, articleCategoryId: id })),
  ];
  const selected = categories.find(({ id, articleCategoryId }) =>
    searchParams.category === id || (searchParams.category && searchParams.category === articleCategoryId),
  ) ?? categories[0];
  const notes = selected ? notesByTopic.get(selected.id) ?? [] : [];
  const documents = selected?.articleCategoryId ? await articleDb.paginate(
    { categoryId: selected.articleCategoryId },
    { page, limit: pageSize, sort: ARTICLE_CATEGORY_SORT, projection: { title: 1, status: 1, summary: 1, coverImage: 1 } },
  ) : undefined;

  return (
    <>
      <div className="flex flex-wrap justify-end gap-3">
        <Link href={{ pathname, query: { ...categoryQuery, page, edit: "settings" } }} className="admin-text-link">页面设置</Link>
        {selected && topics.some(({ id }) => id === selected.id) && (
          <Link href={{ pathname, query: { category: selected.id, page, edit: selected.id } }} className="admin-text-link">编辑当前分类</Link>
        )}
      </div>
      <div className="grid items-start gap-5 md:grid-cols-[13rem_minmax(0,1fr)]">
        <nav aria-label="文档分类" className="admin-settings-panel space-y-3">
          <h2 className="font-semibold">文档分类</h2>
          {categories.length ? (
            <ul className="space-y-1">
              {categories.map(({ id, label }) => (
                <li key={id}>
                  <Link href={{ pathname, query: { category: id } }} aria-current={selected?.id === id ? "page" : undefined}
                    className="block rounded-lg px-3 py-2 hover:bg-muted aria-[current=page]:bg-muted aria-[current=page]:font-semibold">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted-foreground">暂无分类</p>}
        </nav>
        <section aria-label="文档列表" className="min-w-0 space-y-3">
          <h2 className="font-semibold">{selected?.label ?? "文档列表"}</h2>
          {notes.length === 0 && !documents?.items.length && <p className="admin-settings-panel text-muted-foreground">此分类暂无文档</p>}
          <ul className="grid gap-3 xl:grid-cols-2">
            {notes.map(({ id, title, summary }) => (
              <li key={id} className="admin-settings-panel flex flex-col gap-2">
                <Link href={{ pathname, query: { category: selected.id, page, edit: id } }} className="admin-text-link break-words font-semibold">{title}</Link>
                {summary && <p className="text-sm text-muted-foreground">{summary}</p>}
                <span className="mt-auto text-sm text-muted-foreground">示例</span>
              </li>
            ))}
            {documents?.items.map(({ _id, title, status, summary, coverImage }) => (
              <li key={_id} className="admin-settings-panel flex flex-col overflow-hidden !p-0">
                <AdminCardCover src={coverImage} />
                <div className="flex flex-1 flex-col gap-2 p-4">
                  <Link href={`/admin/articles/edit/${_id}`} prefetch={false} className="admin-text-link break-words font-semibold">{title}</Link>
                  {summary && <p className="line-clamp-3 text-sm text-muted-foreground">{summary}</p>}
                  <span className="mt-auto text-sm text-muted-foreground">{status === ArticleStatus.PUBLISHED ? "已发布" : "草稿"}</span>
                </div>
              </li>
            ))}
          </ul>
          {documents && (page > 1 || documents.pagination.totalPages > 1) && (
            <nav aria-label="文档分页" className="flex flex-wrap items-center gap-4 text-sm">
              {page > 1 && <Link href={{ pathname, query: { category: selected.id, page: Math.max(1, Math.min(page - 1, documents.pagination.totalPages)) } }} className="admin-text-link">上一页</Link>}
              <span className="text-muted-foreground">第 {page} / {Math.max(1, documents.pagination.totalPages)} 页</span>
              {documents.pagination.hasMore && <Link href={{ pathname, query: { category: selected.id, page: page + 1 } }} className="admin-text-link">下一页</Link>}
            </nav>
          )}
        </section>
      </div>
    </>
  );
}
