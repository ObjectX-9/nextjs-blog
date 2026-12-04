import { FrontendDocument } from "@/utils/db-helpers";
import { ObjectId } from "mongoose";

export interface Article {
  _id?: string;

  // 文章标题
  title: string;

  // 排序
  order?: number;

  // 文章链接(slug)
  url?: string;

  // 文章分类
  category?: string;

  // 文章分类ID
  categoryId?: string;

  // 文章标签（可以有多个）
  tags?: string[];

  // 文章内容(Markdown格式)
  content: string;

  // OSS存储路径
  ossPath: string;

  // 文章状态(draft-草稿/published-已发布)
  status: ArticleStatus;

  // 文章摘要
  summary?: string;

  // 封面图片URL
  coverImage?: string;

  // 点赞数
  likes?: number;

  // 阅读数
  views?: number;

  // 创建时间
  createdAt: string;

  // 更新时间（可选）
  updatedAt?: string;
}

// 文章状态枚举
export enum ArticleStatus {
  DRAFT = 'draft',
  PUBLISHED = 'published'
}

// 文章分类接口
export interface ArticleCategory {
  _id?: string;
  name: string;
  // 排序
  order: number;
  description?: string;
  // 是否置顶
  isTop?: boolean;
  // 分类状态
  status?: 'completed' | 'in_progress';
  // 是否仅管理员可见
  isAdminOnly?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ArticleCountByCategory {
  categoryId: string;
  categoryName: string;
  count: number;
  order: number;
  status: string;
  createdAt: string;
  updatedAt: string;
  description?: string;
  isTop: boolean;
  isAdminOnly?: boolean;
}

export type ArticleListItem = Pick<Article, '_id' | 'title' | 'createdAt' | 'likes' | 'views' | 'categoryId' | 'summary'>;
export type ArticleTitle = Pick<Article, '_id' | 'title'>;
export const ARTICLE_CATEGORY_LIMIT = 100;

export interface ArticleOverview {
  categories: ArticleCountByCategory[];
  articles: ArticleListItem[] | null;
}

export type ArticleTableItem = Pick<Article, '_id' | 'title' | 'categoryId' | 'status' | 'order' | 'updatedAt' | 'coverImage'> & { editHref?: string };
export type ArticleEditorSettings = Pick<Article, 'title' | 'categoryId' | 'order' | 'status' | 'tags' | 'summary' | 'coverImage'>;
export type ArticleEditorMetadata = ArticleEditorSettings & { contentPreview: string };
export type ArticleCategoryOption = Pick<ArticleCategory, '_id' | 'name' | 'isAdminOnly'>;

export interface PaginatedArticles<T = Article> {
  items: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasMore: boolean;
  };
}

export interface PaginatedArticleList<T = ArticleListItem> {
  items: T[];
  pagination: Pick<PaginatedArticles['pagination'], 'page' | 'limit' | 'hasMore'>;
}

export type ArticleDocument = Article & FrontendDocument;
