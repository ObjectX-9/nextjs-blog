'use client';

import AdminCardCover from "@/app/admin/components/AdminCardCover";
import { lazy, Suspense, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { ArticleStatus, type ArticleCategoryOption, type ArticleTableItem, type PaginatedArticles } from '@/app/model/article';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { Alert, Empty, Modal, Input, Select, Button, Space, message as antMessage, Tag } from 'antd';
import { Button as LinkButton } from '@/components/ui/button';
import { PlusOutlined, ApartmentOutlined, HolderOutlined, ArrowUpOutlined, ArrowDownOutlined } from '@ant-design/icons';
import { articlesService } from '@/app/business/articles';
import { getNoteArticleCategories, type NoteTopic } from '@/app/articles/note-categories';
import { noteCollections, type NoteCollectionId } from '@/app/articles/note-collections';
import ArticleTable, { type ArticleColumn, type ArticleTableProps } from './ArticleTable';
import { articleFirstPage as firstPage, preloadAdminLink } from '../first-page-data';

const CategoryModal = dynamic(() => import('@/components/admin/CategoryModal'));

const SortableArticleTable = lazy(() => import('./SortableArticleTable'));

type ArticleTablePage = PaginatedArticles<ArticleTableItem>;
type InitialArticlesData = { table: ArticleTablePage; categories: ArticleCategoryOption[] };
type NoteCollectionScope = { collection: NoteCollectionId; categoryPrefix: string; topics: NoteTopic[]; initialCategory?: string; initialPage: number };
type ArticleTableCache = Map<string, { data: ArticleTablePage; expiresAt: number; prefetched: boolean }>;
type PendingArticlePage = { key: string; controller: AbortController; result: Promise<ArticleTablePage | undefined> };
const displayedServerPages = new WeakSet<InitialArticlesData>();

function cacheArticlePage(cache: ArticleTableCache, key: string, data: ArticleTablePage, prefetched = false) {
  if (!cache.has(key) && cache.size >= 30) {
    const oldest = cache.keys().next();
    if (!oldest.done) cache.delete(oldest.value);
  }
  const ttl = prefetched ? 20_000 : 5 * 60 * 1000;
  cache.set(key, { data, prefetched, expiresAt: Date.now() + ttl });
}

const { Search } = Input;

// 表格列配置
const getColumns = (
  categories: ArticleCategoryOption[],
  onDelete: (article: ArticleTableItem) => void,
  canSort: boolean,
  moveRow: (from: number, to: number) => void,
  rowCount: number,
  busy: boolean
): ArticleColumn[] => [
  {
    title: '标题',
    key: 'title',
    render: ({ _id, title, coverImage, editHref }, index) => (
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        {canSort && !editHref && (
          <Space size={2}>
            <Button type="text" size="small" icon={<ArrowUpOutlined />} aria-label={`上移 ${title}`} disabled={index === 0} onClick={() => moveRow(index, index - 1)} />
            <Button type="text" size="small" icon={<ArrowDownOutlined />} aria-label={`下移 ${title}`} disabled={index === rowCount - 1} onClick={() => moveRow(index, index + 1)} />
          </Space>
        )}
        <AdminCardCover src={coverImage} variant="thumbnail" />
        <Link href={editHref ?? `/admin/articles/edit/${_id}`} prefetch={false} onClick={preloadAdminLink} className="admin-text-link break-words [overflow-wrap:anywhere]">
          {title}
        </Link>
      </div>
    ),
  },
  {
    title: '分类',
    key: 'category',
    className: 'hidden md:table-cell',
    render: ({ categoryId }) => categories.find(category => category._id === categoryId)?.name || '-',
  },
  {
    title: '状态',
    key: 'status',
    width: 82,
    render: ({ status, editHref }) => (
      <Tag color={status === ArticleStatus.PUBLISHED ? 'success' : 'warning'}>
        {editHref ? '示例' : status === ArticleStatus.PUBLISHED ? '已发布' : '草稿'}
      </Tag>
    ),
  },
  {
    title: '排序',
    key: 'order',
    width: 70,
    className: 'hidden lg:table-cell',
    render: ({ order, editHref }) => editHref ? '-' : order || 0,
  },
  {
    title: '更新时间',
    key: 'updatedAt',
    className: 'hidden lg:table-cell',
    render: ({ updatedAt }) => updatedAt
      ? <span suppressHydrationWarning>{new Date(updatedAt).toLocaleDateString()}</span>
      : '-',
  },
  {
    title: '操作',
    key: 'action',
    width: 120,
    render: (record) => (
      <Space size={4} wrap>
        <Link href={record.editHref ?? `/admin/articles/edit/${record._id}`} prefetch={false} onClick={preloadAdminLink} className="admin-text-link">
          编辑
        </Link>
        {!record.editHref && (
          <Button type="text" size="small" danger aria-label={`删除 ${record.title}`} disabled={busy} onClick={() => onDelete(record)}>
            删除
          </Button>
        )}
      </Space>
    ),
  },
];

const ArticlesClient = ({ initialData, noteCollection }: { initialData?: InitialArticlesData; noteCollection?: NoteCollectionScope }) => {
  const [firstRenderData] = useState(() => initialData && !displayedServerPages.has(initialData) ? initialData : undefined);
  const [articles, setArticles] = useState<ArticleTableItem[]>(firstRenderData?.table.items ?? []);
  const [originalArticles, setOriginalArticles] = useState<ArticleTableItem[]>(firstRenderData?.table.items ?? []);
  const [categories, setCategories] = useState<ArticleCategoryOption[]>(firstRenderData?.categories ?? []);
  const [loading, setLoading] = useState(!firstRenderData);
  const [listError, setListError] = useState(false);
  const [articleToDelete, setArticleToDelete] = useState<ArticleTableItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [message, messageContext] = antMessage.useMessage();
  const [savingOrder, setSavingOrder] = useState(false);
  const [listRevision, setListRevision] = useState(0);
  const activeTableRequest = useRef<AbortController | null>(null);
  const articleCache = useRef<ArticleTableCache>(new Map());
  const pagePrefetch = useRef<PendingArticlePage | null>(null);
  const cancelPagePrefetch = useCallback(() => {
    pagePrefetch.current?.controller.abort();
    pagePrefetch.current = null;
  }, []);
  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState<ArticleStatus | ''>('');
  const [categoryFilter, setCategoryFilter] = useState(noteCollection?.initialCategory ?? '');
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [sortBy, setSortBy] = useState<'latest' | 'order'>(firstPage.sortBy);

  // 分页状态
  const [pagination, setPagination] = useState({
    current: noteCollection?.initialPage ?? firstPage.page,
    pageSize: firstPage.limit,
    total: firstRenderData?.table.pagination.total ?? 0,
  });

  // 防抖搜索
  const [searchDebounced, setSearchDebounced] = useState('');

  useEffect(() => {
    if (searchText.trim() === searchDebounced) return;

    const timer = setTimeout(() => {
      setSearchDebounced(searchText.trim());
      setPagination(prev => prev.current === 1 ? prev : { ...prev, current: 1 });
    }, 500);

    return () => clearTimeout(timer);
  }, [searchText, searchDebounced]);

  const scopedCategories = useMemo(() => noteCollection && getNoteArticleCategories(categories, noteCollection), [noteCollection, categories]);
  const categoryOptions = scopedCategories ?? categories;
  const selectedTopic = scopedCategories?.find(({ _id }) => _id === categoryFilter)?.topicId;
  const sortableCount = noteCollection ? articles.filter(({ editHref }) => !editHref).length : articles.length;
  const sortEligible = sortBy === 'order' && !searchText.trim() && !searchDebounced && !statusFilter
    && (scopedCategories ? scopedCategories.some(({ articleCategoryId }) => articleCategoryId === categoryFilter) : !!categoryFilter);
  const canSort = sortEligible && !loading && sortableCount > 1
    && articles.length === pagination.total && articles.every(article => article.categoryId === categoryFilter);
  const collection = noteCollection?.collection;
  const newArticleHref = collection
    ? `/admin/articles/new?collection=${collection}&category=${encodeURIComponent(categoryFilter)}`
    : '/admin/articles/new';
  const settingsQuery = (edit: string) => new URLSearchParams({ edit, category: categoryFilter, page: String(pagination.current) });

  const tableQuery = useMemo(() => ({
    page: pagination.current,
    limit: pagination.pageSize,
    sortBy,
    status: statusFilter || undefined,
    categoryId: categoryFilter || undefined,
    search: searchDebounced || undefined,
    collection,
  }), [pagination.current, pagination.pageSize, sortBy, statusFilter, categoryFilter, searchDebounced, collection]);

  useEffect(() => cancelPagePrefetch, [cancelPagePrefetch]);

  useEffect(() => {
    if (!firstRenderData) return;
    displayedServerPages.add(firstRenderData);
    const initialQuery = { ...firstPage, page: noteCollection?.initialPage ?? firstPage.page, categoryId: noteCollection?.initialCategory || undefined, collection };
    cacheArticlePage(articleCache.current, JSON.stringify(initialQuery), firstRenderData.table);
  }, [firstRenderData, noteCollection, collection]);

  useEffect(() => {
    const key = JSON.stringify(tableQuery);
    const cache = articleCache.current;
    const cached = cache.get(key);
    const pending = pagePrefetch.current;
    if (pending && pending.key !== key) cancelPagePrefetch();

    setListError(false);
    const applyPage = ({ items, pagination: { total } }: ArticleTablePage) => {
      const lastPage = Math.max(1, Math.ceil(total / tableQuery.limit));
      if (tableQuery.page > lastPage) {
        setPagination(previous => ({ ...previous, current: lastPage, total }));
        return;
      }
      setArticles(items);
      setOriginalArticles(items);
      setPagination(prev => ({ ...prev, total }));
    };

    if (cached && cached.expiresAt > Date.now()) {
      if (cached.prefetched) cacheArticlePage(cache, key, cached.data);
      applyPage(cached.data);
      setLoading(false);
      return;
    }

    cache.delete(key);
    const controller = new AbortController();
    activeTableRequest.current = controller;
    setLoading(true);

    const fetchPage = async () => {
      if (controller.signal.aborted) return;
      try {
        const prepared = pending?.key === key ? await pending.result : undefined;
        if (controller.signal.aborted) return;
        const data = prepared ?? await articlesService.getArticleTable(tableQuery, controller.signal);
        if (controller.signal.aborted) return;
        cacheArticlePage(cache, key, data);
        applyPage(data);
      } catch {
        if (controller.signal.aborted) return;
        setListError(true);
        setArticles([]);
        setOriginalArticles([]);
        setPagination(prev => ({ ...prev, total: 0 }));
      } finally {
        if (activeTableRequest.current === controller) activeTableRequest.current = null;
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    queueMicrotask(() => void fetchPage());

    return () => {
      controller.abort();
      if (activeTableRequest.current === controller) activeTableRequest.current = null;
    };
  }, [tableQuery, listRevision, cancelPagePrefetch]);

  // 获取分类列表
  const fetchCategories = useCallback(async () => {
    try {
      const response = await articlesService.getCategories();
      setCategories(response || []);
    } catch (error) {
      message.error('获取分类列表失败');
    }
  }, [message]);

  const refreshArticles = useCallback(() => {
    activeTableRequest.current?.abort();
    cancelPagePrefetch();
    articleCache.current.clear();
    setListRevision(revision => revision + 1);
  }, [cancelPagePrefetch]);

  const handleDelete = async () => {
    if (!articleToDelete?._id || deleting) return;
    setDeleting(true);
    try {
      await articlesService.deleteArticle(articleToDelete._id);
      message.success('文章已删除');
      setArticleToDelete(null);
      refreshArticles();
    } catch {
      message.error('删除失败，请重试');
    } finally {
      setDeleting(false);
    }
  };

  // 处理拖拽排序
  const moveRow = useCallback(
    (dragIndex: number, hoverIndex: number) => {
      if (!canSort || savingOrder || dragIndex >= sortableCount || hoverIndex < 0 || hoverIndex >= sortableCount) return;

      setArticles(current => {
        const newArticles = [...current];
        const [draggedRow] = newArticles.splice(dragIndex, 1);
        if (!draggedRow) return current;
        newArticles.splice(hoverIndex, 0, draggedRow);
        return newArticles;
      });
    },
    [canSort, savingOrder, sortableCount]
  );

  const hasOrderChanges = articles.some((article, index) => article._id !== originalArticles[index]?._id);

  useEffect(() => {
    if (loading || listError || savingOrder || hasOrderChanges || searchText.trim() !== searchDebounced ||
      tableQuery.page * tableQuery.limit >= pagination.total) return;

    const timer = setTimeout(() => {
      if (document.hidden || activeTableRequest.current || pagePrefetch.current) return;
      const nextQuery = { ...tableQuery, page: tableQuery.page + 1 };
      const key = JSON.stringify(nextQuery);
      const cache = articleCache.current;
      const cached = cache.get(key);
      if (cached && cached.expiresAt > Date.now()) return;

      const controller = new AbortController();
      const result = articlesService.getArticleTable(nextQuery, controller.signal).then(data => {
        if (controller.signal.aborted) return undefined;
        cacheArticlePage(cache, key, data, true);
        return data;
      }).catch(() => undefined).finally(() => {
        if (pagePrefetch.current?.controller === controller) pagePrefetch.current = null;
      });
      pagePrefetch.current = { key, controller, result };
    }, 200);
    return () => clearTimeout(timer);
  }, [tableQuery, pagination.total, loading, listError, savingOrder, hasOrderChanges, searchText, searchDebounced]);

  const columns = useMemo(
    () => getColumns(categoryOptions, setArticleToDelete, canSort, moveRow, sortableCount, hasOrderChanges || savingOrder),
    [categoryOptions, canSort, moveRow, sortableCount, hasOrderChanges, savingOrder],
  );
  const hasFilters = !!(searchText || categoryFilter || statusFilter);
  const resetFilters = () => {
    setSearchText('');
    setSearchDebounced('');
    setCategoryFilter('');
    setStatusFilter('');
    resetPage();
  };

  // 保存排序
  const saveOrder = async () => {
    if (!canSort || !hasOrderChanges || savingOrder) return;

    try {
      setSavingOrder(true);
      await articlesService.updateArticlesOrder(articles.slice(0, sortableCount).map((article, index) => ({
        _id: article._id!,
        order: index + 1,
      })));
      message.success('排序保存成功');
      setOriginalArticles(articles);
      refreshArticles();
    } catch (error) {
      message.error('排序保存失败，调整已保留，可重试。');
    } finally {
      setSavingOrder(false);
    }
  };

  const resetPage = () => {
    setPagination(prev => prev.current === 1 ? prev : { ...prev, current: 1 });
  };

  useEffect(() => {
    if (firstRenderData) return;
    let active = true;
    queueMicrotask(() => {
      if (active) void fetchCategories();
    });
    return () => { active = false; };
  }, [fetchCategories, firstRenderData]);

  const tableProps: ArticleTableProps = {
    columns,
    articles,
    loading: loading || savingOrder,
    empty: listError ? (
      <Alert type="error" showIcon message="无法加载文章" action={<Button onClick={refreshArticles}>重试</Button>} />
    ) : (
      <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={hasFilters ? '没有符合条件的文章' : '还没有文章'}>
        {hasFilters ? <Button onClick={resetFilters}>清除筛选</Button> : <Link href={newArticleHref} className="admin-text-link">新建第一篇文章</Link>}
      </Empty>
    ),
    pagination: {
      current: pagination.current,
      pageSize: pagination.pageSize,
      total: pagination.total,
      showTotal: (total) => `共 ${total} 篇`,
      disabled: hasOrderChanges || savingOrder,
      showSizeChanger: true,
      showQuickJumper: true,
      pageSizeOptions: [...new Set([10, 20, 50, 100, pagination.pageSize])].sort((a, b) => a - b),
      onChange: (current, pageSize) => {
        setPagination(prev => ({
          ...prev,
          current: pageSize === prev.pageSize ? current : 1,
          pageSize,
        }));
      },
    },
  };

  return (
    <div className="min-w-0">
      {messageContext}
      {/* 头部 */}
      <div className="admin-page-heading">
        <h1>{collection ? `${noteCollections[collection].title}管理` : '文章管理'}</h1>
        <Space wrap>
          {collection === 'agent-notes' && (
            <Space wrap>
              <Button disabled={hasOrderChanges || savingOrder} href={`${noteCollections[collection].adminPath}?${settingsQuery('settings')}`}>页面设置</Button>
              {selectedTopic && <Button disabled={hasOrderChanges || savingOrder} href={`${noteCollections[collection].adminPath}?${settingsQuery(selectedTopic)}`}>编辑专题</Button>}
            </Space>
          )}
          <Button
            icon={<ApartmentOutlined />}
            aria-label="管理分类"
            onClick={() => setShowCategoryModal(true)}
            disabled={hasOrderChanges || savingOrder}
          >
            管理分类
          </Button>
          <LinkButton className="admin-action" asChild>
            <Link href={newArticleHref} className="gap-2"><PlusOutlined /> 新建文档</Link>
          </LinkButton>
        </Space>
      </div>

      <div className="admin-settings-panel admin-table-card">
        {/* 搜索和筛选 */}
        <div className="admin-toolbar">
          <Search
            placeholder="搜索文章标题"
            aria-label="搜索文章标题"
            disabled={hasOrderChanges || savingOrder}
            allowClear
            style={{ width: 300 }}
            value={searchText}
            onChange={e => setSearchText(e.target.value)}
            onSearch={value => { setSearchDebounced(value.trim()); resetPage(); }}
          />
          <Select
            className="min-w-32 flex-1 sm:flex-none"
            style={{ width: 160 }}
            disabled={hasOrderChanges || savingOrder}
            value={categoryFilter}
            onChange={value => {
              setCategoryFilter(value ?? '');
              resetPage();
            }}
            placeholder="选择分类"
            aria-label="选择分类"
            allowClear
          >
            <Select.Option value="">全部分类</Select.Option>
            {categoryOptions.map(category => (
              <Select.Option key={category._id} value={category._id}>
                {category.name}
              </Select.Option>
            ))}
          </Select>
          <Select
            className="min-w-32 flex-1 sm:flex-none"
            style={{ width: 160 }}
            disabled={hasOrderChanges || savingOrder}
            value={statusFilter}
            onChange={value => {
              setStatusFilter(value ?? '');
              resetPage();
            }}
            placeholder="选择状态"
            aria-label="选择状态"
            allowClear
          >
            <Select.Option value="">全部状态</Select.Option>
            <Select.Option value={ArticleStatus.PUBLISHED}>已发布</Select.Option>
            <Select.Option value={ArticleStatus.DRAFT}>草稿</Select.Option>
          </Select>
          <Select
            className="min-w-32 flex-1 sm:flex-none"
            style={{ width: 160 }}
            disabled={hasOrderChanges || savingOrder}
            value={sortBy}
            onChange={value => {
              setSortBy(value);
              resetPage();
            }}
            placeholder="排序方式"
            aria-label="排序方式"
          >
            <Select.Option value="latest">按时间排序</Select.Option>
            <Select.Option value="order">按自定义排序</Select.Option>
          </Select>
          {hasFilters && <Button onClick={resetFilters} disabled={hasOrderChanges || savingOrder}>清除筛选</Button>}
        </div>

        {sortEligible && !loading && pagination.total > pagination.pageSize && (
          <div className="mb-4 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
            <p>调整顺序时需要显示此分类的全部文章。</p>
            <Button size="small" onClick={() => setPagination(previous => ({ ...previous, current: 1, pageSize: previous.total }))}>显示全部 {pagination.total} 篇</Button>
          </div>
        )}

        {/* 排序提示和操作 */}
        {canSort && (
          <div className="mb-4 rounded-lg border border-border bg-muted/40 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-muted-foreground" role="status">
                <HolderOutlined className="mr-2" />
                {hasOrderChanges ? '排序有未保存的修改' : '可拖拽行，也可使用上移、下移按钮调整顺序'}
              </div>
              <Space>
                {hasOrderChanges && (
                  <>
                    <Button onClick={() => setArticles(originalArticles)} disabled={savingOrder} size="small">
                      重置
                    </Button>
                    <Button
                      type="primary"
                      onClick={saveOrder}
                      size="small"
                      loading={loading || savingOrder}
                    >
                      保存排序
                    </Button>
                  </>
                )}
              </Space>
            </div>
          </div>
        )}

        {canSort && !savingOrder ? (
          <Suspense fallback={<ArticleTable {...tableProps} />}>
            <SortableArticleTable tableProps={tableProps} moveRow={moveRow} />
          </Suspense>
        ) : <ArticleTable {...tableProps} />}
      </div>

      <Modal
        open={!!articleToDelete}
        title="删除这篇文章？"
        onCancel={() => { if (!deleting) setArticleToDelete(null); }}
        onOk={handleDelete}
        okText="删除文章"
        okButtonProps={{ danger: true }}
        cancelButtonProps={{ disabled: deleting }}
        confirmLoading={deleting}
      >
        <p className="break-words">{articleToDelete?.title}</p>
        <p className="mt-2 text-muted-foreground">删除后无法恢复。</p>
      </Modal>

      {/* 分类管理模态框 */}
      {showCategoryModal && (
        <CategoryModal
          isOpen={showCategoryModal}
          onClose={() => setShowCategoryModal(false)}
          onCategoriesChange={() => { void fetchCategories(); if (noteCollection) refreshArticles(); }}
          categoryPrefix={noteCollection?.categoryPrefix}
        />
      )}
    </div>
  );
};

export default ArticlesClient;
