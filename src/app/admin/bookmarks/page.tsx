"use client";

import AdminCardCover from "@/app/admin/components/AdminCardCover";
import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { BOOKMARK_TABLE_PAGE_SIZE as pageSize, type BookmarkTablePage, type IBookmark } from "@/app/model/bookmark";
import { bookmarksBusiness } from "@/app/business/bookmarks";
import {
  App as AntApp,
  Alert,
  Button,
  Empty,
  Input,
  Select,
  Table,
  Modal,
  Typography,
  Space,
  Tabs,
  message,
} from "antd";
import { EditOutlined, DeleteOutlined, PlusOutlined } from "@ant-design/icons";
import { MessageInstance } from "antd/es/message/interface";

const { Title } = Typography;
const { TextArea } = Input;
const { TabPane } = Tabs;
const pageCacheDuration = 20_000;
const pageCacheLimit = 6;

interface EditingBookmark {
  categoryId: string;
  newCategoryId: string;
  bookmarkId: string;
  bookmark: Partial<IBookmark>;
}

// 提取错误处理函数
const handleApiError = (
  error: unknown,
  messageApi: MessageInstance,
  customMessage: string
) => {
  console.error(`Error ${customMessage}:`, error);
  messageApi.error(customMessage);
};

// 提取表格列定义到组件外部
const createCategoryColumns = (handleDeleteCategory: (id: string) => void) => [
  {
    title: "名称",
    dataIndex: "name",
    key: "name",
  },
  {
    title: "书签数量",
    dataIndex: "count",
    key: "bookmarkCount",
  },
  {
    title: "操作",
    key: "action",
    render: (_: unknown, record: BookmarkTablePage["categories"][number]) => (
      <Button
        type="primary"
        danger
        onClick={() => handleDeleteCategory(record._id!.toString())}
        icon={<DeleteOutlined />}
      >
        删除
      </Button>
    ),
  },
];

const createBookmarkColumns = (
  startEditingBookmark: (
    categoryId: string,
    bookmarkId: string,
    bookmark: IBookmark
  ) => void,
  handleDeleteBookmark: (id: string) => void
) => [
    {
      title: "标题",
      dataIndex: "title",
      key: "title",
      render: (title: string, record: IBookmark) => (
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <AdminCardCover src={record.imageUrl} variant="thumbnail" />
          <span className="break-words [overflow-wrap:anywhere]">{title}</span>
        </div>
      ),
    },
    {
      title: "链接",
      dataIndex: "url",
      key: "url",
      ellipsis: true,
      render: (url: string) => (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="admin-text-link"
        >
          {url}
        </a>
      ),
    },
    {
      title: "分类",
      key: "category",
      dataIndex: "categoryName",
    },
    {
      title: "操作",
      key: "action",
      render: (_: unknown, record: IBookmark & { categoryName: string }) => (
          <Space size={4} wrap>
            <Button
              onClick={() =>
                startEditingBookmark(
                  record.categoryId,
                  record._id?.toString() || "",
                  record
                )
              }
              icon={<EditOutlined />}
            >
              编辑
            </Button>
            <Button
              danger
              aria-label={`删除 ${record.title}`}
              onClick={() => handleDeleteBookmark(record._id?.toString() || "")}
              icon={<DeleteOutlined />}
            >
              删除
            </Button>
          </Space>
      ),
    },
  ];

// Modal 配置
const modalConfig = {
  addBookmark: {
    title: "添加新书签",
    okText: "添加",
    cancelText: "取消",
  },
  editBookmark: {
    title: "编辑书签",
    okText: "保存",
    cancelText: "取消",
  },
  deleteConfirm: {
    title: "确认删除",
    okText: "确认",
    cancelText: "取消",
  },
};

export default function BookmarksManagementPage() {
  const { modal: adminModal } = AntApp.useApp();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [bookmarkPage, setBookmarkPage] = useState(1);
  const [listRevision, setListRevision] = useState(0);
  const listRequest = useRef<AbortController | null>(null);
  const pageCache = useRef(new Map<string, { data: BookmarkTablePage; expiresAt: number }>());
  const [categories, setCategories] = useState<BookmarkTablePage["categories"]>([]);
  const [bookmarks, setBookmarks] = useState<IBookmark[]>([]);
  const [bookmarkTotal, setBookmarkTotal] = useState(0);
  const [activeTab, setActiveTab] = useState("bookmarks");
  const [newCategory, setNewCategory] = useState({
    name: "",
  });
  const [newBookmark, setNewBookmark] = useState<Partial<IBookmark>>({
    title: "",
    url: "",
    description: "",
  });
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("");
  const [showAddBookmark, setShowAddBookmark] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [editingBookmark, setEditingBookmark] =
    useState<EditingBookmark | null>(null);
  const [messageApi, contextHolder] = message.useMessage();
  const [filterCategoryId, setFilterCategoryId] = useState<string>("all");

  const queryTerm = query.trim();
  useEffect(() => {
    if (queryTerm === search) return;
    const timer = setTimeout(() => {
      setSearch(queryTerm);
      setBookmarkPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [queryTerm, search]);

  useEffect(() => {
    if (queryTerm !== search) return;

    const params = {
      page: bookmarkPage,
      categoryId: filterCategoryId === "all" ? undefined : filterCategoryId,
      q: search || undefined,
    };
    const key = JSON.stringify(params);
    const cache = pageCache.current;
    const cached = cache.get(key);
    cache.delete(key);
    setLoadError(false);

    const applyPage = ({ categories, items, total }: BookmarkTablePage) => {
      setCategories(categories);
      setSelectedCategoryId(current => categories.some(category => category._id === current) ? current : categories[0]?._id || "");
      if (filterCategoryId !== "all" && !categories.some(category => category._id === filterCategoryId)) {
        setFilterCategoryId("all");
        setBookmarkPage(1);
        return false;
      }
      const lastPage = Math.max(1, Math.ceil(total / pageSize));
      if (bookmarkPage > lastPage) {
        setBookmarkPage(lastPage);
        return false;
      }
      setBookmarks(items);
      setBookmarkTotal(total);
      return true;
    };

    if (cached && cached.expiresAt > Date.now()) {
      if (applyPage(cached.data)) cache.set(key, cached);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    listRequest.current = controller;
    setLoading(true);

    bookmarksBusiness.getBookmarkTable(params, controller.signal).then(data => {
      if (controller.signal.aborted || !applyPage(data)) return;
      const oldest = cache.keys().next().value;
      if (cache.size >= pageCacheLimit && oldest !== undefined) cache.delete(oldest);
      cache.set(key, { data, expiresAt: Date.now() + pageCacheDuration });
    }).catch(() => {
      if (!controller.signal.aborted) setLoadError(true);
    }).finally(() => {
      if (listRequest.current === controller) listRequest.current = null;
      if (!controller.signal.aborted) setLoading(false);
    });

    return () => controller.abort();
  }, [bookmarkPage, filterCategoryId, listRevision, queryTerm, search]);

  const reload = useCallback(() => {
    listRequest.current?.abort();
    pageCache.current.clear();
    setListRevision(revision => revision + 1);
  }, []);

  const handleDeleteCategory = useCallback(
    async (categoryId: string) => {
      adminModal.confirm({
        ...modalConfig.deleteConfirm,
        content: "确定要删除这个分类及其所有书签吗？",
        onOk: async () => {
          setIsUpdating(true);
          try {
            await bookmarksBusiness.deleteBookmarkCategory(categoryId);
            if (categoryId === filterCategoryId) {
              setFilterCategoryId("all");
              setBookmarkPage(1);
            }
            reload();
            messageApi.success("分类删除成功");
          } catch (error) {
            handleApiError(error, messageApi, "删除分类失败");
          } finally {
            setIsUpdating(false);
          }
        },
      });
    },
    [adminModal, filterCategoryId, messageApi, reload]
  );

  const handleDeleteBookmark = useCallback(
    async (bookmarkId: string) => {
      adminModal.confirm({
        ...modalConfig.deleteConfirm,
        content: "确定要删除这个书签吗？",
        onOk: async () => {
          setIsUpdating(true);
          try {
            await bookmarksBusiness.deleteBookmark(bookmarkId);
            reload();
            messageApi.success("书签删除成功");
          } catch (error) {
            handleApiError(error, messageApi, "删除书签失败");
          } finally {
            setIsUpdating(false);
          }
        },
      });
    },
    [adminModal, messageApi, reload]
  );

  const startEditingBookmark = useCallback(
    (categoryId: string, bookmarkId: string, bookmark: IBookmark) => {
      setEditingBookmark({
        categoryId,
        newCategoryId: categoryId,
        bookmarkId,
        bookmark: { ...bookmark },
      });
    },
    []
  );

  const bookmarkRows = useMemo(() => {
    const names = new Map(categories.map(({ _id, name }) => [_id, name]));
    return bookmarks.map(bookmark => ({ ...bookmark, categoryName: names.get(bookmark.categoryId) ?? "" }));
  }, [bookmarks, categories]);

  const resetFilters = () => {
    setQuery("");
    setSearch("");
    setFilterCategoryId("all");
    setBookmarkPage(1);
  };
  // 使用 useMemo 优化表格列配置
  const categoryColumns = useMemo(
    () => createCategoryColumns(handleDeleteCategory),
    [handleDeleteCategory]
  );

  const bookmarkColumns = useMemo(
    () =>
      createBookmarkColumns(
        startEditingBookmark,
        handleDeleteBookmark
      ),
    [startEditingBookmark, handleDeleteBookmark]
  );

  const handleAddCategory = async () => {
    if (newCategory.name?.trim()) {
      setIsUpdating(true);
      try {
        await bookmarksBusiness.createBookmarkCategory({ name: newCategory.name });
        reload();
        setNewCategory({ name: "" });
        messageApi.success("分类创建成功");
      } catch (error) {
        handleApiError(error, messageApi, "创建分类失败");
      } finally {
        setIsUpdating(false);
      }
    }
  };

  const handleAddBookmark = async () => {
    if (newBookmark.title && newBookmark.url && selectedCategoryId) {
      setIsUpdating(true);
      try {
        await bookmarksBusiness.createBookmark({
          ...newBookmark,
          categoryId: selectedCategoryId,
        } as Omit<IBookmark, '_id' | 'createdAt' | 'updatedAt'>);
        reload();
        setNewBookmark({ title: "", url: "", description: "" });
        setShowAddBookmark(false);
        messageApi.success("书签创建成功");
      } catch (error) {
        handleApiError(error, messageApi, "创建书签失败");
      } finally {
        setIsUpdating(false);
      }
    }
  };

  const handleEditBookmarkSave = async () => {
    if (editingBookmark) {
      setIsUpdating(true);
      try {
        await bookmarksBusiness.updateBookmark({
          _id: editingBookmark.bookmarkId,
          ...editingBookmark.bookmark,
          categoryId: editingBookmark.newCategoryId,
        } as IBookmark);
        reload();
        setEditingBookmark(null);
        messageApi.success("书签更新成功");
      } catch (error) {
        handleApiError(error, messageApi, "更新书签失败");
      } finally {
        setIsUpdating(false);
      }
    }
  };

  return (
    <div className="min-w-0">
      {contextHolder}
      <div className="admin-page-heading"><Title level={2}>书签管理</Title></div>
      {loadError && <Alert type="error" showIcon message="无法加载书签" action={<Button onClick={reload}>重试</Button>} />}

      <Tabs activeKey={activeTab} onChange={setActiveTab} className="mb-4">
        <TabPane tab="书签列表" key="bookmarks" />
        <TabPane tab="分类管理" key="categories" />
      </Tabs>

      {activeTab === "categories" && (
        <div className="admin-settings-panel admin-table-card space-y-4">
          <Space wrap className="w-full">
            <Input
              value={newCategory.name}
              onChange={(e) =>
                setNewCategory({ ...newCategory, name: e.target.value })
              }
              aria-label="分类名称"
              placeholder="请输入分类名称"
            />
            <Button
              type="primary"
              onClick={handleAddCategory}
              loading={isUpdating}
              disabled={!newCategory.name?.trim()}
            >
              添加分类
            </Button>
          </Space>

          <Table
            columns={categoryColumns}
            dataSource={categories}
            loading={loading}
            rowKey={(record) => record._id?.toString() || ""}
            pagination={false}
          />
        </div>
      )}

      {activeTab === "bookmarks" && (
        <div className="admin-settings-panel admin-table-card">
          <div className="admin-toolbar">
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => setShowAddBookmark(true)}
              disabled={!categories.length}
            >
              添加书签
            </Button>
            <Input
              allowClear
              aria-label="搜索书签"
              placeholder="搜索标题或链接"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              style={{ maxWidth: 240 }}
            />
            <Select
              aria-label="书签分类筛选"
              style={{ width: 160 }}
              value={filterCategoryId}
              onChange={(value) => { setFilterCategoryId(value); setBookmarkPage(1); }}
              placeholder="选择分类筛选"
            >
              <Select.Option value="all">全部分类</Select.Option>
              {categories.map((category) => (
                <Select.Option
                  key={category._id?.toString()}
                  value={category._id?.toString() || ""}
                >
                  {category.name}
                </Select.Option>
              ))}
            </Select>
            {(query || filterCategoryId !== "all") && <Button onClick={resetFilters}>清除筛选</Button>}
          </div>

          <Table
            columns={bookmarkColumns}
            dataSource={bookmarkRows}
            loading={loading || queryTerm !== search}
            locale={{ emptyText: (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={query || filterCategoryId !== "all" ? "没有符合条件的书签" : "暂无书签"}>
                {!categories.length && !loadError && <Button onClick={() => setActiveTab("categories")}>先添加分类</Button>}
              </Empty>
            ) }}
            rowKey={(record) => record._id?.toString() || ""}
            pagination={{ pageSize, current: bookmarkPage, total: bookmarkTotal, showSizeChanger: false, onChange: setBookmarkPage }}
          />
        </div>
      )}

      <Modal
        {...modalConfig.addBookmark}
        open={showAddBookmark}
        onOk={handleAddBookmark}
        onCancel={() => setShowAddBookmark(false)}
        confirmLoading={isUpdating}
      >
        <Space direction="vertical" className="w-full">
          <Select
            className="w-full"
            aria-label="书签分类"
            value={selectedCategoryId || undefined}
            onChange={setSelectedCategoryId}
            placeholder="选择分类"
          >
            {categories.map((category) => (
              <Select.Option
                key={category._id?.toString()}
                value={category._id?.toString() || ""}
              >
                {category.name}
              </Select.Option>
            ))}
          </Select>
          <Input
            value={newBookmark.title}
            onChange={(e) =>
              setNewBookmark({ ...newBookmark, title: e.target.value })
            }
            aria-label="书签标题"
            placeholder="请输入书签标题"
          />
          <Input
            value={newBookmark.url}
            onChange={(e) =>
              setNewBookmark({ ...newBookmark, url: e.target.value })
            }
            aria-label="书签链接"
            placeholder="请输入链接地址"
          />
          <TextArea
            value={newBookmark.description}
            onChange={(e) =>
              setNewBookmark({ ...newBookmark, description: e.target.value })
            }
            placeholder="请输入书签描述"
            rows={4}
          />
        </Space>
      </Modal>

      <Modal
        {...modalConfig.editBookmark}
        open={!!editingBookmark}
        onOk={handleEditBookmarkSave}
        onCancel={() => setEditingBookmark(null)}
        confirmLoading={isUpdating}
      >
        {editingBookmark && (
          <Space direction="vertical" className="w-full">
            <Select
              className="w-full"
              value={editingBookmark.newCategoryId}
              onChange={(value) =>
                setEditingBookmark({
                  ...editingBookmark,
                  newCategoryId: value,
                })
              }
            >
              {categories.map((category) => (
                <Select.Option
                  key={category._id?.toString()}
                  value={category._id?.toString() || ""}
                >
                  {category.name}
                </Select.Option>
              ))}
            </Select>
            <Input
              value={editingBookmark.bookmark.title}
              onChange={(e) =>
                setEditingBookmark({
                  ...editingBookmark,
                  bookmark: {
                    ...editingBookmark.bookmark,
                    title: e.target.value,
                  },
                })
              }
              placeholder="书签标题"
            />
            <Input
              value={editingBookmark.bookmark.url}
              onChange={(e) =>
                setEditingBookmark({
                  ...editingBookmark,
                  bookmark: {
                    ...editingBookmark.bookmark,
                    url: e.target.value,
                  },
                })
              }
              placeholder="链接地址"
            />
            <TextArea
              value={editingBookmark.bookmark.description}
              onChange={(e) =>
                setEditingBookmark({
                  ...editingBookmark,
                  bookmark: {
                    ...editingBookmark.bookmark,
                    description: e.target.value,
                  },
                })
              }
              placeholder="书签描述"
              rows={4}
            />
          </Space>
        )}
      </Modal>
    </div>
  );
}
