import { request } from "@/utils/request";
import type { NoteCollectionId } from "@/app/articles/note-collections";
import type { ArticleOverview, ArticleEditorMetadata, ArticleEditorSettings, ArticleCategoryOption } from "../model/article";
import { Article, ArticleCountByCategory, ArticleStatus, ArticleTableItem, ArticleTitle, PaginatedArticleList, PaginatedArticles, ArticleCategory } from "../model/article";

interface GetArticlesParams {
  page?: number;
  limit?: number;
  status?: string;
  categoryId?: string;
  search?: string;
  sortBy?: 'latest' | 'order';
}

interface GetCategoriesParams {
  includeStats?: boolean;
}

class ArticlesBusiness {
  /**
   * 创建新文章
   */
  async createArticle(article: Omit<Article, '_id'>): Promise<Article> {
    const response = await request.post<Article>('articles', article);
    return response.data;
  }

  /**
   * 获取文章列表
   */
  async getArticles(
    params: GetArticlesParams
  ): Promise<PaginatedArticles> {

    const { page = 1, limit = 10, status, categoryId, sortBy = 'latest', search } = params;

    const queryParams: Record<string, string> = {
      page: page.toString(),
      limit: limit.toString(),
    };

    if (status) {
      queryParams.status = status;
    }

    if (categoryId) {
      queryParams.categoryId = categoryId;
    }

    if (sortBy) {
      queryParams.sortBy = sortBy;
    }

    if (search) {
      queryParams.search = search;
    }

    console.log('🌐 发送的查询参数:', queryParams);

    const response = await request.get<PaginatedArticles>('articles', {
      ...queryParams,
    });

    console.log('🌐 API返回数据:', {
      itemsCount: response.data.items?.length || 0,
      pagination: response.data.pagination
    });

    return response.data;
  }

  async getPublishedArticleList({ page, limit, categoryId, sortBy }: Pick<GetArticlesParams, 'page' | 'limit' | 'categoryId' | 'sortBy'>, signal?: AbortSignal): Promise<PaginatedArticleList> {
    const response = await request.get<PaginatedArticleList>('articles', {
      page,
      limit,
      categoryId,
      sortBy,
      status: ArticleStatus.PUBLISHED,
      view: 'list',
    }, { signal });
    return response.data;
  }

  async getArticleTitles(limit: number): Promise<ArticleTitle[]> {
    const response = await request.get<PaginatedArticleList<ArticleTitle>>('articles', { limit, view: 'titles' });
    return response.data.items;
  }

  async getArticleTable(params: GetArticlesParams & { collection?: NoteCollectionId }, signal: AbortSignal): Promise<PaginatedArticles<ArticleTableItem>> {
    const response = await request.get<PaginatedArticles<ArticleTableItem>>('articles', {
      ...params,
      view: 'table',
    }, { signal });
    return response.data;
  }

  /**
   * 获取单篇文章
   */
  async getArticle(id: string, signal?: AbortSignal): Promise<Article> {
    const response = await request.get<Article>(`articles`, {
      id,
    }, { signal });
    return response.data;
  }

  async getEditorMetadata(id: string, signal: AbortSignal): Promise<ArticleEditorMetadata> {
    const { data } = await request.get<ArticleEditorMetadata>('articles', { id, view: 'editor-metadata' }, { signal });
    return data;
  }

  async updateEditorMetadata(id: string, settings: ArticleEditorSettings): Promise<void> {
    await request.put(`articles?id=${id}&view=editor-metadata`, settings);
  }

  async getCategoryOptions(signal: AbortSignal): Promise<ArticleCategoryOption[]> {
    const { data } = await request.get<ArticleCategoryOption[]>('articles/categories', { view: 'options' }, { signal });
    return data;
  }

  /**
   * 更新文章
   */
  async updateArticle(id: string, article: Partial<Article>): Promise<Article> {
    const response = await request.put<Article>(`articles?id=${id}`, article);
    return response.data;
  }

  /**
   * 删除文章
   */
  async deleteArticle(id: string): Promise<void> {
    const response = await request.delete<void>(`articles?id=${id}`);
    return response.data;
  }

  /**
   * 获取每个分类的文章数量
   */
  async getArticleCountByCategory(signal?: AbortSignal): Promise<ArticleCountByCategory[]> {
    // 直接调用统计API，避免获取大量文章数据
    const response = await request.get<ArticleCountByCategory[]>('articles/categories/stats', undefined, { signal });
    return response.data;
  }

  async getArticleOverview(signal: AbortSignal, category?: string): Promise<ArticleOverview> {
    const response = await request.get<ArticleOverview>('articles/categories/stats', { view: 'overview', category }, { signal });
    return response.data;
  }

  /**
   * 更新文章浏览量
   */
  async updateArticleViews(id: string): Promise<void> {
    console.log("✅ ~ id:", id)
    const response = await request.post<void>(`articles/${id}/view`);
    return response.data;
  }

  /**
   * 更新文章点赞数
   */
  async updateArticleLikes(id: string): Promise<{ likes: number }> {
    const response = await request.post<{ likes: number }>(`articles/${id}/like`);
    return response.data;
  }

  /**
   * 获取文章分类列表
   */
  async getCategories(params: GetCategoriesParams = {}): Promise<ArticleCategory[]> {
    const { includeStats = false } = params;

    const queryParams: Record<string, string> = {};

    if (includeStats) {
      queryParams.includeStats = 'true';
    }

    const response = await request.get<ArticleCategory[]>('articles/categories', queryParams);
    return response.data;
  }

  /**
   * 创建文章分类
   */
  async createCategory(category: Omit<ArticleCategory, '_id' | 'createdAt' | 'updatedAt'>): Promise<ArticleCategory> {
    const response = await request.post<ArticleCategory>('articles/categories', category);
    return response.data;
  }

  /**
   * 更新文章分类
   */
  async updateCategory(id: string, category: Partial<Omit<ArticleCategory, '_id' | 'createdAt' | 'updatedAt'>>): Promise<ArticleCategory> {
    const response = await request.put<ArticleCategory>('articles/categories', {
      id,
      ...category
    });
    return response.data;
  }

  /**
   * 删除文章分类
   */
  async deleteCategory(id: string): Promise<void> {
    const response = await request.delete<void>(`articles/categories?id=${id}`);
    return response.data;
  }

  /**
   * 批量更新文章排序
   */
  async updateArticlesOrder(articles: Array<{ _id: string, order: number }>): Promise<{ modifiedCount: number, matchedCount: number }> {
    const response = await request.patch<{ modifiedCount: number, matchedCount: number }>('articles', {
      articles
    });
    return response.data;
  }
}

export const articlesService = new ArticlesBusiness();
