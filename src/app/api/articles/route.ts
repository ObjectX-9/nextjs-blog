import { Article, ArticleDocument, ArticleStatus, ArticleTitle, PaginatedArticleList, PaginatedArticles } from "@/app/model/article";
import type { ArticleEditorMetadata, ArticleTableItem } from "@/app/model/article";
import {
  ApiErrors,
  successResponse,
  withErrorHandler,
} from "@/app/api/data";
import { createApiParams, parseRequestBody, RequestValidator } from "@/utils/api-helpers";
import { UpdateFilter } from "mongodb";
import { articleCategoryDb, articleDb } from "@/utils/db-instances";
import { verifyAdmin } from "@/utils/auth";
import { IdHelper } from "@/utils/db-helpers";
import { getNonAlgorithmExerciseFilter } from "./algorithm-exercise-filter";
import { ARTICLE_CATEGORY_OPTION_SORT, ARTICLE_CATEGORY_SORT, ARTICLE_LIST_PROJECTION } from "./list-options";
import { invalidatePublishedCategoryCounts } from "./category-counts";
import { invalidateArticleTableCounts } from "./table-counts";
import { readAdminArticleTable } from "./admin-table-page";
import { readNoteArticleTable } from "./note-article-table";
import { isNoteCollection } from "@/app/articles/note-collections";
import { getContentGroups } from "@/lib/public-content";

/**
 * 创建新文章
 */
export const POST = withErrorHandler(async (request: Request) => {
  const article = await parseRequestBody(request);

  // 验证必需字段
  RequestValidator.validateRequired(article, ['title', 'content', 'categoryId']);
  RequestValidator.validateObjectIds(article, ['categoryId']);

  // 如果没有提供 order，获取当前最大 order 并加 1
  let order = article.order;
  if (order === undefined) {
    const lastArticle = await articleDb.findOne(
      { categoryId: article.categoryId },
      { sort: { order: -1 }, projection: { _id: 0, order: 1 } }
    );
    order = (lastArticle?.order || 0) + 1;
  }

  const articleToInsert: Omit<Article, '_id'> = {
    ...article,
    order: Number(order),
    likes: 0,
    views: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const result = await articleDb.insertOne(articleToInsert);
  invalidateArticleTableCounts();
  if (articleToInsert.status === ArticleStatus.PUBLISHED) invalidatePublishedCategoryCounts();

  return successResponse({
    _id: result._id,
    ...articleToInsert,
  }, '文章创建成功');
});

/**
 * 获取文章列表或单篇文章
 */
export const GET = withErrorHandler<[Request], Article | ArticleEditorMetadata | PaginatedArticles | PaginatedArticles<ArticleTableItem> | PaginatedArticleList<ArticleTitle>>(async (request: Request) => {
  const params = createApiParams(request);
  // 获取参数
  const id = params.getObjectId("id");
  const status = params.getString("status");
  const categoryId = params.getString("categoryId");
  const search = params.getString("search");
  const sortBy = params.getString("sortBy") || 'latest';
  const view = params.getString("view");
  const requestedCollection = params.getString("collection");
  const noteCollection = view === "table" && isNoteCollection(requestedCollection) ? requestedCollection : undefined;
  const listOnly = view === 'list' || view === 'titles';
  const { page, limit } = params.getPagination();

  // 验证是否为管理员
  const isAdmin = await verifyAdmin();
  if (noteCollection && !isAdmin) throw ApiErrors.UNAUTHORIZED();

  // 如果有 ID，获取单篇文章
  if (id) {
    const article = view === 'editor-metadata'
      ? await articleDb.aggregate<ArticleEditorMetadata>([
        { $match: { _id: IdHelper.toObjectId(id) } },
        { $project: {
          _id: 0, title: 1, order: 1, categoryId: 1, status: 1, tags: 1, summary: 1, coverImage: 1,
          contentPreview: { $substrCP: [{ $convert: { input: '$content', to: 'string', onError: '', onNull: '' } }, 0, 400] },
        } },
      ]).then(([metadata]) => metadata)
      : await articleDb.findById(id);
    if (!article) {
      throw ApiErrors.ARTICLE_NOT_FOUND();
    }

    // 检查文章所属分类是否为管理员专用
    if (article.categoryId && !isAdmin) {
      const category = await articleCategoryDb.findOne(
        { _id: article.categoryId }, { projection: { _id: 0, isAdminOnly: 1 } },
      );
      if (category?.isAdminOnly) {
        throw ApiErrors.ARTICLE_NOT_FOUND(); // 返回找不到文章，而不是权限错误
      }
    }

    return successResponse(article, '获取文章成功');
  }

  const [selectedCategory, publicCategories, exerciseFilter] = await Promise.all([
    !isAdmin && categoryId
      ? articleCategoryDb.findOne({ _id: categoryId }, { projection: { _id: 0, isAdminOnly: 1 } })
      : undefined,
    !isAdmin && !categoryId
      ? articleCategoryDb.find({ isAdminOnly: { $ne: true } }, { projection: { _id: 1 } })
      : undefined,
    view === 'list' && status === ArticleStatus.PUBLISHED ? getNonAlgorithmExerciseFilter() : undefined,
  ]);

  if (selectedCategory?.isAdminOnly || publicCategories?.length === 0) {
    return successResponse<PaginatedArticles>({
      items: [],
      pagination: { page: 1, limit, total: 0, totalPages: 0, hasMore: false },
    }, '获取文章列表成功');
  }

  const query: any = { ...exerciseFilter };
  if (status) query.status = status as ArticleStatus;
  if (categoryId) {
    query.categoryId = categoryId;
  } else if (publicCategories) {
    query.categoryId = { $in: publicCategories.map((category) => category._id?.toString()) };
  }
  if (search) {
    const pattern = view === 'table' ? search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : search;
    query.title = { $regex: pattern, $options: 'i' };
  }

  // 根据排序类型设置排序规则
  let sortOptions: any;
  if (sortBy === 'order') {
    // 按 order 字段排序，主要用于分类内的自定义排序
    sortOptions = ARTICLE_CATEGORY_SORT;
  } else {
    // 默认按最新时间排序，主要用于首页展示
    sortOptions = {
      createdAt: -1,
      _id: -1
    };
  }

  if (listOnly) {
    const skip = (page - 1) * limit;
    if (!Number.isSafeInteger(skip) || page < 1 || limit < 1 || limit >= 2_147_483_647) {
      throw ApiErrors.BAD_REQUEST('分页参数无效');
    }

    const items = await articleDb.find(query, {
      projection: view === 'titles'
        ? { _id: 1, title: 1 }
        : ARTICLE_LIST_PROJECTION,
      sort: sortOptions,
      skip,
      limit: limit + 1,
    });

    return successResponse<PaginatedArticleList<ArticleTitle>>({
      items: items.slice(0, limit),
      pagination: { page, limit, hasMore: items.length > limit },
    }, '获取文章列表成功');
  }

  if (view === 'table' && isAdmin) {
    const skip = (page - 1) * limit;
    if (!Number.isSafeInteger(skip) || page < 1 || limit < 1 || limit >= 2_147_483_647) {
      throw ApiErrors.BAD_REQUEST('分页参数无效');
    }
    if (noteCollection) {
      const [groups, categories] = await Promise.all([
        noteCollection === "agent-notes" ? getContentGroups(noteCollection) : [],
        articleCategoryDb.find({}, { projection: { name: 1 }, sort: ARTICLE_CATEGORY_OPTION_SORT }),
      ]);
      return successResponse(await readNoteArticleTable(noteCollection, groups, categories, {
        filter: query, categoryId, search, status, page, limit, sort: sortOptions,
      }), '获取文章列表成功');
    }
    return successResponse(await readAdminArticleTable(query, page, limit, sortOptions), '获取文章列表成功');
  }

  const paginatedData = await articleDb.paginate(query, {
    page,
    limit,
    sort: sortOptions,
    projection: view === 'table' ? { _id: 1, title: 1, categoryId: 1, status: 1, order: 1, updatedAt: 1 } : undefined,
  });

  return successResponse<PaginatedArticles>(paginatedData, '获取文章列表成功');
});

// 更新文章
export const PUT = withErrorHandler<[Request], Article | null>(async (request: Request) => {
  const params = createApiParams(request);
  const id = params.getRequiredObjectId("id");
  const article = await parseRequestBody(request);
  const metadataOnly = params.getString('view') === 'editor-metadata';

  // 验证必需字段
  RequestValidator.validateRequired(article, metadataOnly ? ['title'] : ['title', 'content']);
  RequestValidator.validateObjectIds(article, ['categoryId']);
  if (article.order !== undefined) {
    RequestValidator.validateNumbers(article, ['order']);
  }

  const articleToUpdate: Partial<ArticleDocument> = {
    ...RequestValidator.sanitize(article, metadataOnly ? ['title', 'categoryId', 'order', 'status'] : ['title', 'content', 'categoryId', 'order', 'status']),
    updatedAt: new Date().toISOString(),
  };

  if (metadataOnly) {
    if (typeof article.summary === 'string') articleToUpdate.summary = article.summary;
    if (typeof article.coverImage === 'string') articleToUpdate.coverImage = article.coverImage;
    if (Array.isArray(article.tags) && article.tags.every((tag: unknown) => typeof tag === 'string')) {
      articleToUpdate.tags = article.tags;
    }
  }

  if (article.order !== undefined) {
    articleToUpdate.order = Number(article.order);
  }

  const result = await articleDb.updateById(id, { $set: articleToUpdate as UpdateFilter<any> });

  if (result.matchedCount === 0) {
    throw ApiErrors.ARTICLE_NOT_FOUND();
  }
  invalidateArticleTableCounts();
  if (articleToUpdate.categoryId !== undefined || articleToUpdate.status !== undefined) {
    invalidatePublishedCategoryCounts();
  }

  if (metadataOnly) return successResponse(null, '文章设置更新成功');

  return successResponse<Article>({
    _id: id,
    ...article,
  }, '文章更新成功');
});

// 删除文章
export const DELETE = withErrorHandler(async (request: Request) => {
  const params = createApiParams(request);
  const id = params.getRequiredObjectId("id");

  const result = await articleDb.deleteById(id);

  if (result.deletedCount === 0) {
    throw ApiErrors.ARTICLE_NOT_FOUND();
  }
  invalidateArticleTableCounts();
  invalidatePublishedCategoryCounts();

  return successResponse(null, '文章删除成功');
});

// 批量更新文章排序
export const PATCH = withErrorHandler(async (request: Request) => {
  const body = await parseRequestBody(request);
  const { articles } = body;

  // 验证输入
  if (!Array.isArray(articles) || articles.length === 0) {
    throw ApiErrors.BAD_REQUEST('articles 参数必须是非空数组');
  }

  // 验证每个文章项
  for (const article of articles) {
    if (!article._id || typeof article.order !== 'number') {
      throw ApiErrors.VALIDATION_ERROR('每个文章项必须包含 _id 和 order 字段');
    }
  }

  // 批量更新
  const bulkOps = articles.map(article => ({
    updateOne: {
      filter: { _id: IdHelper.toObjectId(article._id) },
      update: {
        $set: {
          order: article.order,
          updatedAt: new Date().toISOString()
        }
      }
    }
  }));

  // 获取原生collection进行批量操作
  const collection = await articleDb.getRawCollection();
  const result = await collection.bulkWrite(bulkOps);

  return successResponse({
    modifiedCount: result.modifiedCount,
    matchedCount: result.matchedCount
  }, '文章排序更新成功');
});
