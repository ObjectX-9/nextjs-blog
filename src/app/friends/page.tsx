"use client";

import { Skeleton, SkeletonStatus } from "@/components/ui/skeleton";
import type { Friend } from "@/config/friends";
import Image from "next/image";
import Link from "next/link";
import { memo, useState, useEffect, useLayoutEffect, useRef, type CSSProperties } from "react";
import "./styles.css";
import ShareButton from "@/components/ShareButton";
import { useDeviceDetection } from "@/hooks/useDeviceDetection";

interface FriendWithId extends Friend {
  _id: string;
}

// 过滤出审核通过的友链

// Cache management
const CACHE_KEYS = {
  FRIENDS: "friends_data",
  LAST_SUBMIT: "friends_last_submit",
  SUBMIT_COUNT: "friends_submit_count",
};

const CACHE_DURATION = 5 * 60 * 1000;
const REFRESH_INTERVAL = 30_000;
const SUBMIT_COOLDOWN = 24 * 60 * 60 * 1000; // 24 hours
const MAX_DAILY_SUBMISSIONS = 3; // 每天最多提交次数

interface CachedFriends {
  data: FriendWithId[];
  timestamp: number;
}

function getCachedFriends(): CachedFriends | null {
  try {
    const entry = localStorage.getItem(CACHE_KEYS.FRIENDS);
    if (!entry) return null;
    const cached: CachedFriends = JSON.parse(entry);
    if (Array.isArray(cached.data) && Number.isFinite(cached.timestamp) && Date.now() - cached.timestamp <= CACHE_DURATION) {
      return cached;
    }
  } catch {
    // Storage may be unavailable.
  }
  return null;
}

function cacheFriends(data: FriendWithId[]) {
  try {
    localStorage.setItem(CACHE_KEYS.FRIENDS, JSON.stringify({ data, timestamp: Date.now() }));
  } catch {
    // Keep the loaded list in React state.
  }
}

function sameFriendCards(previous: FriendWithId[], next: FriendWithId[]) {
  return previous.length === next.length && previous.every((friend, index) => {
    const nextFriend = next[index];
    return friend._id === nextFriend._id && friend.name === nextFriend.name &&
      friend.avatar === nextFriend.avatar && friend.link === nextFriend.link &&
      friend.title === nextFriend.title && friend.description === nextFriend.description &&
      friend.location === nextFriend.location;
  });
}

// Mobile card view component
const MobileCard = memo(function MobileCard({ friend }: { friend: FriendWithId }) {
  const [failedAvatar, setFailedAvatar] = useState<string>();
  return (
  <div className="bg-white rounded-lg shadow-sm hover:shadow-md transition-shadow duration-300 overflow-hidden flex items-center p-3 gap-4">
    <Link href={friend.link} target="_blank" aria-label={friend.name} className="relative h-16 w-16 flex-shrink-0 rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-700">
      {!friend.avatar || failedAvatar === friend.avatar ? (
        <span aria-hidden="true" className="absolute inset-0 grid place-items-center rounded-full bg-gray-100 text-xl font-medium text-gray-600">{Array.from(friend.name)[0] || "友"}</span>
      ) : <Image
        src={friend.avatar}
        alt={friend.name}
        fill
        sizes="64px"
        className="object-cover rounded-full"
        onError={() => setFailedAvatar(friend.avatar)}
      />}
    </Link>
    <div className="flex-grow min-w-0">
      <h3 className="font-medium text-base mb-0.5 truncate">{friend.name}</h3>
      <p className="text-gray-600 text-sm mb-1 truncate">{friend.title} | {friend.description}</p>
      {friend.location && (
        <p className="text-gray-500 text-xs mb-1 truncate">
          {" "}
          {friend.location}
        </p>
      )}
      <Link
        href={friend.link}
        target="_blank"
        className="text-gray-600 hover:text-gray-900 text-xs inline-flex items-center rounded-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-700 motion-reduce:transition-none"
      >
        访问主页 →
      </Link>
    </div>
  </div>
  );
});

interface FriendHoverProps {
  friend: FriendWithId;
  hovered: boolean;
  onHover: (name: string | null) => void;
}

const FriendAvatar = memo(function FriendAvatar({ friend, hovered, onHover }: FriendHoverProps) {
  const [failedAvatar, setFailedAvatar] = useState<string>();
  const anchor = `--${friend.name.toLowerCase().replace(/\s+/g, "-")}`;
  return (
    <li
      style={{ "--for": `${anchor}-name` } as CSSProperties}
      className="relative aspect-square overflow-hidden cursor-pointer"
      onMouseEnter={() => onHover(friend.name)}
      onMouseLeave={() => onHover(null)}
      onFocus={() => onHover(friend.name)}
      onBlur={() => onHover(null)}
    >
      <Link href={friend.link} target="_blank" aria-label={friend.name} className="absolute inset-0 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gray-700">
        {!friend.avatar || failedAvatar === friend.avatar ? (
          <span aria-hidden="true" className="absolute inset-0 grid place-items-center bg-gray-100 text-2xl font-medium text-gray-600">{Array.from(friend.name)[0] || "友"}</span>
        ) : <Image
          src={friend.avatar}
          alt={friend.name}
          fill
          sizes="(min-width: 1488px) 144px, (min-width: 1280px) 132px, (min-width: 1024px) 112px, 112px"
          className={`object-cover transition-transform duration-300 ${hovered ? "scale-125 brightness-75" : ""}`}
          style={{ "--is": `${anchor}-avatar` } as CSSProperties}
          onError={() => setFailedAvatar(friend.avatar)}
        />}
      </Link>
    </li>
  );
});

const FriendLink = memo(function FriendLink({ friend, hovered, onHover }: FriendHoverProps) {
  const anchor = `--${friend.name.toLowerCase().replace(/\s+/g, "-")}`;
  return (
    <li
      style={{ "--for": `${anchor}-avatar`, "--bg": `url('${friend.avatar}')` } as CSSProperties}
      onMouseEnter={() => onHover(friend.name)}
      onMouseLeave={() => onHover(null)}
      onFocus={() => onHover(friend.name)}
      onBlur={() => onHover(null)}
    >
      <Link
        href={friend.link}
        target="_blank"
        className={`transition-colors duration-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-700 motion-reduce:transition-none ${hovered ? "active" : ""}`}
        style={{ "--is": `${anchor}-name` } as CSSProperties}
      >
        {friend.name}
      </Link>
      <span className="text-gray-700">: {friend.title} | {friend.description}</span>
    </li>
  );
});

const DesktopView = memo(function DesktopView({ friends }: { friends: FriendWithId[] }) {
  const [hoveredName, setHoveredName] = useState<string | null>(null);

  return (
    <div className="container hidden md:block">
      <ul className="avatars grid grid-cols-3 gap-3 relative">
        {friends.map((friend, index) => (
          <FriendAvatar key={`avatar-${friend.name}-${index}`} friend={friend} hovered={hoveredName === friend.name} onHover={setHoveredName} />
        ))}
      </ul>
      <ul className="links space-y-2">
        {friends.map((friend, index) => (
          <FriendLink key={`link-${friend.name}-${index}`} friend={friend} hovered={hoveredName === friend.name} onHover={setHoveredName} />
        ))}
      </ul>
    </div>
  );
});

// 新友链的初始状态
const initialNewFriend: Friend = {
  avatar: "",
  name: "",
  title: "",
  description: "",
  link: "",
  position: "",
  location: "",
  isApproved: false,
};

const validateFriendData = (friend: Friend) => {
  // 验证URL格式
  const urlRegex = /^(https?:\/\/)?([\da-z.-]+)\.([a-z.]{2,6})([/\w .-]*)*\/?$/;

  if (!urlRegex.test(friend.avatar)) {
    throw new Error("头像URL格式不正确");
  }

  if (!urlRegex.test(friend.link)) {
    throw new Error("链接URL格式不正确");
  }

  // 验证必填字段长度
  if (friend.name.length < 2 || friend.name.length > 20) {
    throw new Error("名字长度应在2-20个字符之间");
  }

  if (friend.title.length < 2 || friend.title.length > 50) {
    throw new Error("标题长度应在2-50个字符之间");
  }

  if (friend.description.length < 2 || friend.description.length > 200) {
    throw new Error("描述长度应在2-200个字符之间");
  }

  // 检查XSS注入
  const xssRegex = /<[^>]*>?/gm;
  if (
    xssRegex.test(friend.name) ||
    xssRegex.test(friend.title) ||
    xssRegex.test(friend.description) ||
    xssRegex.test(friend.position as string) ||
    xssRegex.test(friend.location as string)
  ) {
    throw new Error("输入内容包含非法字符");
  }
};

const checkSubmitLimit = () => {
  const lastSubmit = localStorage.getItem(CACHE_KEYS.LAST_SUBMIT);
  const submitCount = localStorage.getItem(CACHE_KEYS.SUBMIT_COUNT);
  const now = Date.now();

  if (lastSubmit) {
    const lastSubmitTime = parseInt(lastSubmit);
    // 如果距离上次提交不到24小时
    if (now - lastSubmitTime < SUBMIT_COOLDOWN) {
      const nextSubmitTime = new Date(lastSubmitTime + SUBMIT_COOLDOWN);
      throw new Error(
        `提交过于频繁，请在 ${nextSubmitTime.toLocaleString()} 后再试`
      );
    }
  }

  // 检查每日提交次数
  if (submitCount) {
    const { count, date } = JSON.parse(submitCount);
    const today = new Date().toDateString();

    if (date === today && count >= MAX_DAILY_SUBMISSIONS) {
      throw new Error(`每日最多提交${MAX_DAILY_SUBMISSIONS}次友链，请明天再试`);
    }
  }
};

const updateSubmitRecord = () => {
  const now = Date.now();
  const today = new Date().toDateString();

  // 更新最后提交时间
  localStorage.setItem(CACHE_KEYS.LAST_SUBMIT, now.toString());

  // 更新每日提交次数
  const submitCount = localStorage.getItem(CACHE_KEYS.SUBMIT_COUNT);
  if (submitCount) {
    const { count, date } = JSON.parse(submitCount);
    if (date === today) {
      localStorage.setItem(
        CACHE_KEYS.SUBMIT_COUNT,
        JSON.stringify({
          count: count + 1,
          date: today,
        })
      );
    } else {
      localStorage.setItem(
        CACHE_KEYS.SUBMIT_COUNT,
        JSON.stringify({
          count: 1,
          date: today,
        })
      );
    }
  } else {
    localStorage.setItem(
      CACHE_KEYS.SUBMIT_COUNT,
      JSON.stringify({
        count: 1,
        date: today,
      })
    );
  }
};

export default function Friends() {
  const isMobile = useDeviceDetection(768);
  const [showAddForm, setShowAddForm] = useState(false);
  const addFormDialogRef = useRef<HTMLDialogElement>(null);
  const [newFriend, setNewFriend] = useState<Friend>(initialNewFriend);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [friends, setFriends] = useState<FriendWithId[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const cached = getCachedFriends();
    let displayedFriends = cached?.data;
    let lastAttempt = cached?.timestamp ?? 0;
    let pending = false;

    if (cached) {
      setFriends(cached.data);
      setLoading(false);
    }

    const refresh = async () => {
      const startedAt = Date.now();
      if (signal.aborted || pending || startedAt - lastAttempt < REFRESH_INTERVAL) return;
      pending = true;
      lastAttempt = startedAt;

      try {
        const response = await fetch("/api/friends?approved=true&view=cards", { signal });
        const data: { success?: boolean; friends?: FriendWithId[] } = await response.json();
        if (!response.ok || !data.success || !Array.isArray(data.friends)) {
          throw new Error("Failed to fetch friends");
        }
        if (signal.aborted) return;

        if (!displayedFriends || !sameFriendCards(displayedFriends, data.friends)) {
          displayedFriends = data.friends;
          setFriends(displayedFriends);
        }
        setError(null);
        cacheFriends(data.friends);
      } catch (error) {
        if (signal.aborted) return;
        console.error("Error fetching friends:", error);
        if (!displayedFriends) setError(error instanceof Error ? error.message : "Failed to fetch friends");
      } finally {
        pending = false;
        if (!signal.aborted) setLoading(false);
      }
    };

    const refreshWhenVisible = () => {
      if (!document.hidden) void refresh();
    };
    queueMicrotask(refreshWhenVisible);
    const interval = setInterval(refreshWhenVisible, REFRESH_INTERVAL);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      controller.abort();
      clearInterval(interval);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, []);

  useLayoutEffect(() => {
    const dialog = addFormDialogRef.current;
    if (!showAddForm || !dialog) return;
    const previousOverflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      dialog.close();
      document.body.style.overflow = previousOverflow;
    };
  }, [showAddForm]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      // 检查提交限制
      checkSubmitLimit();

      // 验证数据
      validateFriendData(newFriend);

      const response = await fetch("/api/friends/submit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ friend: newFriend }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "提交失败");
      }

      // 更新提交记录
      updateSubmitRecord();

      setNewFriend(initialNewFriend);
      setShowAddForm(false);
      alert("提交成功！请等待审核。");
    } catch (error) {
      console.error("Error submitting friend:", error);
      alert(error instanceof Error ? error.message : "提交失败，请重试。");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="h-dvh w-full overflow-y-auto custom-scrollbar-thin">
        <section className="speakers px-4 py-8 sm:px-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <h1 className="text-2xl font-bold">🔗 友情链接</h1>
            <div className="flex items-center gap-2">
              <Skeleton className="size-11 rounded-lg" />
              <Skeleton className="h-11 w-20 rounded-lg" />
            </div>
          </div>
          <p className="mb-6">友情链接，记录生活中的朋友们。</p>
          <SkeletonStatus>正在加载友情链接</SkeletonStatus>
          {isMobile ? (
            <div className="space-y-6">
              {[0, 1, 2].map((index) => (
                <div key={index} className="flex items-center gap-4 rounded-lg border border-zinc-100 p-3">
                  <Skeleton className="size-16 shrink-0 rounded-full" />
                  <div className="min-w-0 flex-1 space-y-2.5">
                    <Skeleton className="h-4 w-24 max-w-full" />
                    <Skeleton className="h-3 w-4/5" />
                    <Skeleton className="h-3 w-2/3" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="container hidden md:block">
              <div className="avatars grid grid-cols-3 gap-3">
                {Array.from({ length: 6 }, (_, index) => <Skeleton key={index} className="aspect-square rounded-lg" />)}
              </div>
              <div className="links space-y-2">
                {Array.from({ length: 6 }, (_, index) => <Skeleton key={index} className="h-4 w-4/5" />)}
              </div>
            </div>
          )}
        </section>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="h-dvh w-full overflow-y-auto custom-scrollbar-thin">
        <section className="speakers py-8 px-4 sm:px-8">
          <div className="flex justify-between items-center mb-6">
            <h1 className="text-2xl font-bold">🔗 友情链接</h1>
          </div>
          <p role="alert" className="text-sm text-gray-600">友链暂时无法加载，请稍后刷新重试。</p>
        </section>
      </div>
    );
  }

  return (
    <div className="h-dvh w-full overflow-y-auto custom-scrollbar-thin">
      <section className="speakers py-8 px-4 sm:px-8">
        <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
          <h1 className="text-2xl font-bold">🔗 友情链接</h1>
          <div className="flex items-center gap-2">
            <ShareButton title="友情链接" />
            <button
              type="button"
              onClick={() => setShowAddForm(true)}
              className="min-h-11 px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-700 motion-reduce:transition-none"
            >
              提交友链
            </button>
          </div>
        </div>
        <div className="mb-6 last:mb-0">友情链接，记录生活中的朋友们。</div>

        {showAddForm && (
          <dialog
            ref={addFormDialogRef}
            aria-labelledby="friend-submission-title"
            className="fixed inset-0 m-0 h-full max-h-none w-full max-w-none border-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50 backdrop:bg-transparent"
            onCancel={(event) => {
              event.preventDefault();
              setShowAddForm(false);
            }}
          >
            <div className="bg-white rounded-lg p-6 w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain">
              <h2 id="friend-submission-title" className="text-xl font-bold mb-4">提交友链</h2>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <input
                    type="text"
                    value={newFriend.avatar}
                    onChange={(e) =>
                      setNewFriend({ ...newFriend, avatar: e.target.value })
                    }
                    className="min-h-11 w-full p-2 border rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500"
                    aria-label="头像 URL"
                    placeholder="头像URL"
                    required
                  />
                </div>
                <div>
                  <input
                    type="text"
                    value={newFriend.name}
                    onChange={(e) =>
                      setNewFriend({ ...newFriend, name: e.target.value })
                    }
                    className="min-h-11 w-full p-2 border rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500"
                    aria-label="名字"
                    placeholder="名字"
                    required
                  />
                </div>
                <div>
                  <input
                    type="text"
                    value={newFriend.title}
                    onChange={(e) =>
                      setNewFriend({ ...newFriend, title: e.target.value })
                    }
                    className="min-h-11 w-full p-2 border rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500"
                    aria-label="标题"
                    placeholder="标题"
                    required
                  />
                </div>
                <div>
                  <input
                    type="text"
                    value={newFriend.description}
                    onChange={(e) =>
                      setNewFriend({ ...newFriend, description: e.target.value })
                    }
                    className="min-h-11 w-full p-2 border rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500"
                    aria-label="描述"
                    placeholder="描述"
                    required
                  />
                </div>
                <div>
                  <input
                    type="text"
                    value={newFriend.link}
                    onChange={(e) =>
                      setNewFriend({ ...newFriend, link: e.target.value })
                    }
                    className="min-h-11 w-full p-2 border rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500"
                    aria-label="链接"
                    placeholder="链接"
                    required
                  />
                </div>
                <div>
                  <input
                    type="text"
                    value={newFriend.position}
                    onChange={(e) =>
                      setNewFriend({ ...newFriend, position: e.target.value })
                    }
                    className="min-h-11 w-full p-2 border rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500"
                    aria-label="职位（可选）"
                    placeholder="职位（可选）"
                  />
                </div>
                <div>
                  <input
                    type="text"
                    value={newFriend.location}
                    onChange={(e) =>
                      setNewFriend({ ...newFriend, location: e.target.value })
                    }
                    className="min-h-11 w-full p-2 border rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500"
                    aria-label="地点（可选）"
                    placeholder="地点（可选）"
                  />
                </div>
                <div className="flex justify-end space-x-2">
                  <button
                    type="button"
                    onClick={() => setShowAddForm(false)}
                    className="min-h-11 px-4 py-2 bg-gray-200 rounded hover:bg-gray-300 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500 motion-reduce:transition-none"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="min-h-11 px-4 py-2 bg-gray-900 text-white rounded hover:bg-gray-800 transition-colors disabled:bg-gray-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-700 motion-reduce:transition-none"
                  >
                    {isSubmitting ? "提交中..." : "提交"}
                  </button>
                </div>
              </form>
            </div>
          </dialog>
        )}

        {friends.length === 0 ? (
          <p role="status" className="py-10 text-center text-sm text-gray-500">暂无友情链接</p>
        ) : isMobile ? (
          <div className="grid grid-cols-1 gap-6">
            {friends.map((friend, index) => (
              <MobileCard
                key={`mobile-${friend.name}-${index}`}
                friend={friend}
              />
            ))}
          </div>
        ) : (
          <DesktopView friends={friends} />
        )}
      </section>
    </div>
  );
}
