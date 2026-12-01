export const ARTICLE_LIST_PROJECTION = {
    _id: 1, title: 1, createdAt: 1, likes: 1, views: 1, categoryId: 1, summary: 1,
};

export const ARTICLE_CATEGORY_SORT = { order: 1, createdAt: -1, _id: -1 } as const;
export const ARTICLE_CATEGORY_OPTION_SORT = { isTop: -1, order: 1, name: 1 } as const;
