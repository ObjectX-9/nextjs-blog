import React from 'react';
import { Heart, Eye } from 'lucide-react';

interface ActionButtonsProps {
  inspirationId: string;
  likes: number;
  views: number;
  hasLiked: boolean;
  onLike: (id: string) => void;
  isMobile?: boolean;
}

/**
 * 灵感笔记操作按钮组件，包含点赞和查看数
 */
export const ActionButtons: React.FC<ActionButtonsProps> = ({
  inspirationId,
  likes,
  views,
  hasLiked,
  onLike,
  isMobile = false
}) => {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-gray-500 text-xs tabular-nums">
      <button
        type="button"
        aria-pressed={hasLiked}
        aria-label={`${hasLiked ? '已点赞' : '点赞'}，共 ${likes || 0} 次`}
        onClick={(e) => {
          e.stopPropagation();
          onLike(inspirationId);
        }}
        className={`flex min-h-6 min-w-6 items-center space-x-1 rounded-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500 motion-reduce:transition-none ${
          hasLiked ? "text-red-600" : "hover:text-red-600"
        }`}
      >
        <Heart aria-hidden="true" size={isMobile ? 12 : 14} fill={hasLiked ? "currentColor" : "none"} />
        <span>{likes || 0}</span>
      </button>
      <span className="flex items-center space-x-1">
        <Eye aria-hidden="true" size={isMobile ? 12 : 14} />
        <span className="sr-only">浏览次数：</span>
        <span>{views || 0}</span>
      </span>
    </div>
  );
};

export default ActionButtons;
