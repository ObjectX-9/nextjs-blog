'use client';

import { memo, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { showMessage } from "@/components/showMessage";
import { articlesService } from '@/app/business/articles';
import { useNearViewport } from '@/hooks/useNearViewport';

function useLocalStorage<T>(key: string, initialValue: T) {
  // 获取值
  const getStoredValue = useCallback(() => {
    try {
      if (typeof window === 'undefined') return initialValue;
      const item = window.localStorage.getItem(key);
      return item ? JSON.parse(item) : initialValue;
    } catch (error) {
      console.error(`读取本地存储出错 (${key}):`, error);
      return initialValue;
    }
  }, [key, initialValue]);

  // 设置值
  const setStoredValue = useCallback((value: T) => {
    try {
      if (typeof window === 'undefined') return;
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      console.error(`写入本地存储出错 (${key}):`, error);
    }
  }, [key]);

  return useMemo(() => ({ getStoredValue, setStoredValue }), [getStoredValue, setStoredValue]);
}

// 点赞图标组件
const LikeIcon = ({ isLiked, isLiking }: { isLiked: boolean; isLiking: boolean }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill={isLiked ? "currentColor" : "none"}
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={`flex-shrink-0 ${isLiking ? "motion-safe:animate-pulse" : ""}`}
    style={{ verticalAlign: 'baseline' }}
    aria-hidden="true"
  >
    <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"></path>
  </svg>
);

interface LikeButtonProps {
  articleId: string;
  initialLikes: number;
}

function LikeButton({ articleId, initialLikes }: LikeButtonProps) {
  const [likes, setLikes] = useState(initialLikes);
  const [isLiking, setIsLiking] = useState(false);
  const [isLiked, setIsLiked] = useState(false);
  const { ref, nearViewport } = useNearViewport<HTMLButtonElement>();
  const loadedArticleId = useRef<string>();
  const pendingLike = useRef(false);

  // 使用自定义钩子管理本地存储
  const likedStorage = useLocalStorage(`liked_${articleId}`, false);
  const likesStorage = useLocalStorage(`likes_count_${articleId}`, initialLikes);

  // 初始化状态
  useEffect(() => {
    if (!nearViewport) return;

    const liked = likedStorage.getStoredValue();
    setIsLiked(liked);
    const storedLikes = likesStorage.getStoredValue();
    setLikes(storedLikes > initialLikes ? storedLikes : initialLikes);
    loadedArticleId.current = articleId;
  }, [articleId, initialLikes, likedStorage, likesStorage, nearViewport]);

  // 处理点赞事件
  const handleLike = useCallback(async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();

    if (isLiked || (loadedArticleId.current !== articleId && likedStorage.getStoredValue())) {
      showMessage("info", '您已经点过赞了');
      return;
    }

    if (pendingLike.current) return;
    pendingLike.current = true;
    setIsLiking(true);
    try {
      const response = await articlesService.updateArticleLikes(articleId);
      const newLikes = response.likes ?? (likes || 0) + 1;
      setLikes(newLikes);
      setIsLiked(true);
      likedStorage.setStoredValue(true);
      likesStorage.setStoredValue(newLikes);
      showMessage("success", '点赞成功');
    } catch (error) {
      showMessage("error", `点赞失败: ${error instanceof Error ? error.message : '未知错误'}`);
    } finally {
      pendingLike.current = false;
      setIsLiking(false);
    }
  }, [articleId, isLiked, likedStorage, likes, likesStorage]);

  return (
    <button
      type="button"
      ref={ref}
      className={`flex min-h-6 items-center gap-1 rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500 ${isLiking ? 'opacity-50' : 'cursor-pointer'}`}
      onClick={handleLike}
      aria-disabled={isLiking}
      aria-busy={isLiking}
      aria-pressed={isLiked}
      aria-label={isLiked ? "已点赞" : "点赞"}
      title={isLiked ? "您已经点过赞了" : "点赞支持"}
      data-testid="like-button"
    >
      <LikeIcon isLiked={isLiked} isLiking={isLiking} />
      <span>{likes}</span>
    </button>
  );
}

export default memo(LikeButton);
