'use client';

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { ArticleStatus, type ArticleCategory, type ArticleTableItem, type PaginatedArticles } from '@/app/model/article';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { Table, Input, Select, Button, Space, message as antMessage, Tag } from 'antd';
import { PlusOutlined, ApartmentOutlined, HolderOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { articlesService } from '@/app/business/articles';
import { DndProvider, useDrag, useDrop } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';

const CategoryModal = dynamic(() => import('@/components/admin/CategoryModal'));

// 拖拽行组件
interface DragableRowProps {
  index: number;
  moveRow: (dragIndex: number, hoverIndex: number) => void;
  className?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
  'data-row-key'?: string;
}

const DragableRow: React.FC<DragableRowProps> = ({ index, moveRow, className, style, children, ...restProps }) => {
  const ref = useRef<HTMLTableRowElement>(null);

  const [{ handlerId }, drop] = useDrop<
    { index: number },
    void,
    { handlerId: unknown }
  >({
    accept: 'row',
    collect(monitor) {
      return {
        handlerId: monitor.getHandlerId(),
      };
    },
    hover(item, monitor) {
      if (!ref.current) {
        return;
      }
      const dragIndex = item.index;
      const hoverIndex = index;

      if (dragIndex === hoverIndex) {
        return;
      }

      const hoverBoundingRect = ref.current?.getBoundingClientRect();
      const hoverMiddleY = (hoverBoundingRect.bottom - hoverBoundingRect.top) / 2;
      const clientOffset = monitor.getClientOffset();
      const hoverClientY = clientOffset!.y - hoverBoundingRect.top;

      if (dragIndex < hoverIndex && hoverClientY < hoverMiddleY) {
        return;
      }

      if (dragIndex > hoverIndex && hoverClientY > hoverMiddleY) {
        return;
      }

      moveRow(dragIndex, hoverIndex);
      item.index = hoverIndex;
    },
  });

  const [{ isDragging }, drag] = useDrag<
    { index: number },
    void,
    { isDragging: boolean }
  >({
    type: 'row',
    item: { index },
    collect: (monitor) => ({
      isDragging: monitor.isDragging(),
    }),
  });

  const opacity = isDragging ? 0.5 : 1;

  drag(drop(ref));

  return (
    <tr
      ref={ref}
      className={className}
      style={{ cursor: 'move', opacity, ...style }}
      data-handler-id={handlerId}
      {...restProps}
    >
      {children}
    </tr>
  );
};

type ArticleTablePage = PaginatedArticles<ArticleTableItem>;

const { Search } = Input;

// 表格列配置
const getColumns = (
  categories: ArticleCategory[],
  handleDelete: (id: string) => void,
  canSort: boolean
): ColumnsType<ArticleTableItem> => {
  const baseColumns: ColumnsType<ArticleTableItem> = [
    {
      title: '标题',
      dataIndex: 'title',
      key: 'title',
      render: (text: string, record: ArticleTableItem) => (
        <Space>
          {canSort && <HolderOutlined style={{ cursor: 'move', color: '#999' }} />}
          <Link href={`/admin/articles/edit/${record._id}`} prefetch={false} className="text-blue-500 hover:text-blue-600">
            {text}
          </Link>
        </Space>
      ),
    },
    {
      title: '分类',
      dataIndex: 'categoryId',
      key: 'category',
      render: (categoryId: string) => categories.find(c => c._id === categoryId)?.name || '-',
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: ArticleStatus) => (
        <Tag color={status === ArticleStatus.PUBLISHED ? 'success' : 'warning'}>
          {status === ArticleStatus.PUBLISHED ? '已发布' : '草稿'}
        </Tag>
      ),
    },
    {
      title: '排序',
      dataIndex: 'order',
      key: 'order',
      width: 100,
      render: (order: number) => order || 0,
    },
    {
      title: '更新时间',
      dataIndex: 'updatedAt',
      key: 'updatedAt',
      render: (date: string) => date ? new Date(date).toLocaleDateString() : '-',
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: ArticleTableItem) => (
        <Space size="middle">
          <Link href={`/admin/articles/edit/${record._id}`} prefetch={false} className="text-blue-500 hover:text-blue-600">
            编辑
          </Link>
          <Button type="link" danger onClick={() => handleDelete(record._id!.toString())}>
            删除
          </Button>
        </Space>
      ),
    },
  ];

  return baseColumns;
};

const ArticlesPage = () => {
  const [articles, setArticles] = useState<ArticleTableItem[]>([]);
  const [originalArticles, setOriginalArticles] = useState<ArticleTableItem[]>([]);
  const [categories, setCategories] = useState<ArticleCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingOrder, setSavingOrder] = useState(false);
  const [listRevision, setListRevision] = useState(0);
  const articleCache = useRef(new Map<string, { data: ArticleTablePage; expiresAt: number }>());
  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState<ArticleStatus | ''>('');
  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [sortBy, setSortBy] = useState<'latest' | 'order'>('order');

  // 分页状态
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });

  // 防抖搜索
  const [searchDebounced, setSearchDebounced] = useState('');

  useEffect(() => {
    if (searchText === searchDebounced) return;

    const timer = setTimeout(() => {
      setSearchDebounced(searchText);
      setPagination(prev => prev.current === 1 ? prev : { ...prev, current: 1 });
    }, 500);

    return () => clearTimeout(timer);
  }, [searchText, searchDebounced]);

  // 判断是否可以排序
  const canSort = useMemo(() => {
    return sortBy === 'order' && !searchDebounced && !statusFilter && categoryFilter !== '';
  }, [sortBy, searchDebounced, statusFilter, categoryFilter]);

  useEffect(() => {
    const params = {
      page: pagination.current,
      limit: pagination.pageSize,
      sortBy,
      status: statusFilter || undefined,
      categoryId: categoryFilter || undefined,
      search: searchDebounced || undefined,
    };
    const key = JSON.stringify(params);
    const cache = articleCache.current;
    const cached = cache.get(key);

    const applyPage = ({ items, pagination: { total } }: ArticleTablePage) => {
      setArticles(items);
      setOriginalArticles(items);
      setPagination(prev => ({ ...prev, total }));
    };

    if (cached && cached.expiresAt > Date.now()) {
      applyPage(cached.data);
      setLoading(false);
      return;
    }

    cache.delete(key);
    const controller = new AbortController();
    setLoading(true);

    articlesService.getArticleTable(params, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        if (cache.size >= 30) {
          const oldest = cache.keys().next();
          if (!oldest.done) cache.delete(oldest.value);
        }
        cache.set(key, { data, expiresAt: Date.now() + 5 * 60 * 1000 });
        applyPage(data);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        antMessage.error('获取文章列表失败');
        setArticles([]);
        setOriginalArticles([]);
        setPagination(prev => ({ ...prev, total: 0 }));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [pagination.current, pagination.pageSize, sortBy, statusFilter, categoryFilter, searchDebounced, listRevision]);

  // 获取分类列表
  const fetchCategories = useCallback(async () => {
    try {
      const response = await articlesService.getCategories();
      setCategories(response || []);
    } catch (error) {
      antMessage.error('获取分类列表失败');
    }
  }, []);

  const refreshArticles = useCallback(() => {
    articleCache.current.clear();
    setListRevision(revision => revision + 1);
  }, []);

  // 删除文章
  const handleDelete = useCallback(async (id: string) => {
    try {
      await articlesService.deleteArticle(id);
      antMessage.success('删除成功');
      refreshArticles();
    } catch (error) {
      antMessage.error('删除失败');
    }
  }, [refreshArticles]);

  // 处理拖拽排序
  const moveRow = useCallback(
    (dragIndex: number, hoverIndex: number) => {
      if (!canSort) return;

      setArticles(current => {
        const newArticles = [...current];
        const [draggedRow] = newArticles.splice(dragIndex, 1);
        if (!draggedRow) return current;
        newArticles.splice(hoverIndex, 0, draggedRow);
        return newArticles;
      });
    },
    [canSort]
  );

  const hasOrderChanges = articles.some((article, index) => article._id !== originalArticles[index]?._id);
  const columns = useMemo(() => getColumns(categories, handleDelete, canSort), [categories, handleDelete, canSort]);

  // 保存排序
  const saveOrder = async () => {
    if (!canSort || !hasOrderChanges) return;

    try {
      setSavingOrder(true);
      await articlesService.updateArticlesOrder(articles.map((article, index) => ({
        _id: article._id!,
        order: index + 1,
      })));
      antMessage.success('排序保存成功');
      setOriginalArticles(articles);
      refreshArticles();
    } catch (error) {
      antMessage.error('排序保存失败');
      setArticles(originalArticles);
    } finally {
      setSavingOrder(false);
    }
  };

  const resetPage = () => {
    setPagination(prev => prev.current === 1 ? prev : { ...prev, current: 1 });
  };

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  return (
    <DndProvider backend={HTML5Backend}>
      <div className="p-6">
        {/* 头部 */}
        <div className="mb-6 flex justify-between items-center">
          <h1 className="text-2xl font-bold text-gray-800">技术文档管理</h1>
          <Space>
            <Button
              type="primary"
              icon={<ApartmentOutlined />}
              onClick={() => setShowCategoryModal(true)}
              style={{ background: '#22c55e' }}
            >
              管理分类
            </Button>
            <Link href="/admin/articles/new" passHref>
              <Button type="primary" icon={<PlusOutlined />} style={{ background: '#3b82f6' }}>
                新建文档
              </Button>
            </Link>
          </Space>
        </div>

        {/* 搜索和筛选 */}
        <div className="mb-4 flex gap-4 flex-wrap items-center">
          <Search
            placeholder="搜索文章标题"
            allowClear
            style={{ width: 300 }}
            value={searchText}
            onChange={e => setSearchText(e.target.value)}
          />
          <Select
            style={{ width: 200 }}
            value={categoryFilter}
            onChange={value => {
              setCategoryFilter(value ?? '');
              resetPage();
            }}
            placeholder="选择分类"
            allowClear
          >
            <Select.Option value="">全部分类</Select.Option>
            {categories?.map(category => (
              <Select.Option key={category._id} value={category._id}>
                {category.name}
              </Select.Option>
            ))}
          </Select>
          <Select
            style={{ width: 200 }}
            value={statusFilter}
            onChange={value => {
              setStatusFilter(value ?? '');
              resetPage();
            }}
            placeholder="选择状态"
            allowClear
          >
            <Select.Option value="">全部状态</Select.Option>
            <Select.Option value={ArticleStatus.PUBLISHED}>已发布</Select.Option>
            <Select.Option value={ArticleStatus.DRAFT}>草稿</Select.Option>
          </Select>
          <Select
            style={{ width: 200 }}
            value={sortBy}
            onChange={value => {
              setSortBy(value);
              resetPage();
            }}
            placeholder="排序方式"
          >
            <Select.Option value="latest">按时间排序</Select.Option>
            <Select.Option value="order">按自定义排序</Select.Option>
          </Select>
        </div>

        {/* 排序提示和操作 */}
        {canSort && (
          <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
            <div className="flex justify-between items-center">
              <div className="text-blue-700">
                <HolderOutlined className="mr-2" />
                当前可进行拖拽排序，拖拽行可调整文章顺序
              </div>
              <Space>
                {hasOrderChanges && (
                  <>
                    <Button onClick={() => setArticles(originalArticles)} size="small">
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

        {/* 文章列表 */}
        <Table
          columns={columns}
          dataSource={articles}
          rowKey="_id"
          loading={loading || savingOrder}
          pagination={{
            current: pagination.current,
            pageSize: pagination.pageSize,
            total: pagination.total,
            showTotal: (total, range) => {
              const currentPageCount = articles.length;
              return `第 ${range[0]}-${range[1]} 条，共 ${total} 条 (当前页: ${currentPageCount} 条)`;
            },
            showSizeChanger: true,
            showQuickJumper: true,
            pageSizeOptions: ['10', '20', '50', '100'],
            onChange: (current, pageSize) => {
              setPagination(prev => ({
                ...prev,
                current: pageSize === prev.pageSize ? current : 1,
                pageSize,
              }));
            },
          }}
          components={canSort ? { body: { row: DragableRow } } : undefined}
          onRow={canSort ? (_, index): DragableRowProps => ({ index: index ?? 0, moveRow }) : undefined}
        />

        {/* 分类管理模态框 */}
        {showCategoryModal && (
          <CategoryModal
            isOpen={showCategoryModal}
            onClose={() => setShowCategoryModal(false)}
            onCategoriesChange={fetchCategories}
          />
        )}
      </div>
    </DndProvider>
  );
};

export default ArticlesPage;
