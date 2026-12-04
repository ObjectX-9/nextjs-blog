"use client";

import { Skeleton, SkeletonStatus } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import {
  Bot,
  ChevronRight,
  Forward,
  History,
  Home,
  Laptop,
  Menu,
  Package,
  Slack,
  Users,
  Camera,
  FolderHeart,
  Github,
  Folder,
  Globe,
  MapPin,
  FileEdit,
  Eye,
  ImageIcon,
  Video,
  Smartphone,
  Sparkles,
  Workflow,
  BookOpen,
  Blocks,
  Wrench,
  Lightbulb, // 添加 Lightbulb 图标
  CheckSquare, // 添加 CheckSquare 图标用于 Todo
  Target, // 添加 Target 图标用于项目需求
  Dumbbell, // 添加 Dumbbell 图标用于健身记录
  Plane, // 添加 Plane 图标用于旅行记录
  ExternalLink, // 添加 ExternalLink 图标用于外部文章
  MessageSquare, // 添加 MessageSquare 图标用于留言板
} from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import defaultAvatar from "../../public/avatar.png";
import { usePathname, useRouter } from "next/navigation";
import { memo, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { ISocialLink } from "@/app/model/social-link";
import { useSiteStore } from "@/store/site";
import { socialLinkBusiness } from "@/app/business/social-link";
import { materialCategories, materialsPath } from "@/app/ai-practice/generation";

type NavItem = {
  title: string;
  href: string;
  prefix: ReactNode;
  adminOnly?: boolean;
  spaceBefore?: boolean;
};

const homeNavItem = { title: "首页&简介", href: "/", prefix: <Home size={16} /> };

const navGroups: { title: string; items: NavItem[]; compact?: boolean }[] = [
  {
    title: "技术积累",
    items: [
      { title: "技术栈", href: "/stack", prefix: <Slack size={16} /> },
      { title: "技术文章", href: "/articles", prefix: <BookOpen size={16} /> },
      { title: "收录文章", href: "/external-articles", prefix: <ExternalLink size={16} /> },
    ],
  },
  {
    title: "AI 实践",
    compact: true,
    items: [
      { title: "垂类 Agent 开发", href: "/ai-practice/vertical-agents", prefix: <Workflow size={16} /> },
      { title: "Agent 开发笔记", href: "/agent-notes", prefix: <Bot size={16} /> },
      { title: "全栈开发笔记", href: "/full-stack-notes", prefix: <BookOpen size={16} /> },
      { title: "工作 Skills", href: "/work-skills", prefix: <Wrench size={16} /> },
      { title: "AI 生图", href: "/ai-practice/image", prefix: <ImageIcon size={16} />, spaceBefore: true },
      { title: "AI 生视频", href: "/ai-practice/video", prefix: <Video size={16} /> },
    ],
  },
  {
    title: "AI 物料",
    compact: true,
    items: materialCategories.map(({ id, name }) => {
      const Icon = id === "mobile-app" ? Smartphone : id === "web-design" ? Globe : Sparkles;
      return { title: name, href: materialsPath(id), prefix: <Icon size={16} /> };
    }),
  },
  {
    title: "自研产品",
    items: [
      { title: "我的产品", href: "/products", prefix: <Package size={16} /> },
      { title: "垂类 Skills", href: "/vertical-skills", prefix: <Wrench size={16} /> },
    ],
  },
  {
    title: "项目与工作",
    items: [
      { title: "项目", href: "/projects", prefix: <Folder size={16} /> },
      { title: "待办事项", href: "/todos", prefix: <CheckSquare size={16} />, adminOnly: true },
      { title: "项目需求", href: "/project-requirements", prefix: <Target size={16} />, adminOnly: true },
      { title: "demo", href: "/demos", prefix: <Blocks size={16} /> },
      { title: "工作空间", href: "/workspace", prefix: <Laptop size={16} /> },
      { title: "导航站", href: "/bookmarks", prefix: <FolderHeart size={16} /> },
    ],
  },
  {
    title: "生活记录",
    items: [
      { title: "灵感笔记", href: "/inspirations", prefix: <Lightbulb size={16} /> },
      { title: "时间笔记", href: "/timeline", prefix: <History size={16} /> },
      { title: "生活相册", href: "/album", prefix: <Camera size={16} /> },
      { title: "健身打卡", href: "/fitness", prefix: <Dumbbell size={16} /> },
      { title: "旅行记录", href: "/travel", prefix: <Plane size={16} /> },
    ],
  },
  {
    title: "交流互动",
    items: [
      { title: "留言板", href: "/guestbook", prefix: <MessageSquare size={16} /> },
      { title: "友链", href: "/friends", prefix: <Users size={16} /> },
    ],
  },
];

const preloadNavData: Partial<Record<string, () => Promise<unknown>>> = {
  "/": () => import("@/app/business/work-experience").then(({ workExperienceBusiness }) =>
    workExperienceBusiness.getWorkExperiences()),
  "/stack": () => import("@/app/business/stacks").then(({ stacksBusiness }) => stacksBusiness.getStacks()),
  "/work-skills": () => import("@/app/business/work-skills").then(({ getCatalogSkills }) => getCatalogSkills()),
  "/inspirations": () => import("@/app/business/inspirations").then(({ inspirationsBusiness }) =>
    inspirationsBusiness.getFeedPage(1)),
  "/album": () => import("@/app/business/photos").then(({ ALBUM_PAGE_SIZE, photosBusiness }) =>
    photosBusiness.getPhotoGrid(1, ALBUM_PAGE_SIZE, "")),
  "/timeline": () => import("@/app/business/timelines").then(({ timelinesBusiness }) => timelinesBusiness.getTimelineEvents()),
  "/fitness": () => import("@/app/business/fitness").then(({ fitnessBusiness }) => fitnessBusiness.getFitnessRecords()),
  "/travel": () => import("@/app/business/travel").then(({ travelBusiness }) => travelBusiness.getTravelRecords()),
  "/workspace": () => import("@/app/business/workspace").then(({ workspaceBusiness }) =>
    workspaceBusiness.getWorkspaceItems()),
  "/bookmarks": () => import("@/app/business/bookmarks").then<unknown>(({ bookmarksBusiness }) =>
    window.matchMedia(DESKTOP_NAVIGATION).matches
      ? bookmarksBusiness.getBookmarkOverview()
      : bookmarksBusiness.getBookmarkCategoryStats("recent")),
  "/projects": () => import("@/app/projects/public-data").then(({ loadProjectOverview }) =>
    loadProjectOverview()),
  "/products": () => import("@/app/projects/public-data").then(({ loadProjectOverview }) =>
    loadProjectOverview()),
  "/guestbook": () => socialLinkBusiness.getSharedSocialLinks(),
};
const pendingNavigationData = new Set<string>();
const DESKTOP_NAVIGATION = "(min-width: 1024px)";
const ROUTE_PREFETCH_DELAY = 150;
const DATA_PREFETCH_DELAY_AFTER_ROUTE = 200;

function canPrefetchNavigation() {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return !connection?.saveData && !connection?.effectiveType?.endsWith("2g");
}

function warmNavigationData(href: string) {
  const preload = preloadNavData[href];
  if (!preload || pendingNavigationData.has(href)) return;

  pendingNavigationData.add(href);
  void preload()
    .catch(() => undefined)
    .finally(() => { pendingNavigationData.delete(href); });
}

const iconMap = {
  博客: <Globe size={16} />,
  掘金: <MapPin size={16} />,
  Github: <Github size={16} />,
  Codesandbox: <FileEdit size={16} />,
  灵感笔记: <FileEdit size={16} />,
  Follow: <Eye size={16} />,
} as const;

interface SidebarContentProps {
  navigationActive: boolean;
  socialLinks: ISocialLink[];
  loading: boolean;
  error: string | null;
  isAdmin: boolean;
  onNavClick: () => void;
}

const SidebarContent = memo(function SidebarContent({ navigationActive, socialLinks, loading, error, isAdmin, onNavClick }: SidebarContentProps) {
  const currentPathname = usePathname();
  const router = useRouter();
  const avatar = useSiteStore((state) => state.site?.author?.avatar);
  const siteReady = useSiteStore((state) => Boolean(state.site || state.error));
  const authorName = useSiteStore((state) => state.site?.author?.name);
  const authorBio = useSiteStore((state) => state.site?.author?.bio);
  const [failedIcons, setFailedIcons] = useState(() => new Set<string>());
  const preloadTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const canWarmPublicData = !/^\/admin(?:\/|$)/.test(currentPathname);

  useEffect(() => () => clearTimeout(preloadTimer.current), [currentPathname]);

  const scheduleNavigationPrefetch = (href: string) => {
    clearTimeout(preloadTimer.current);
    if (!canPrefetchNavigation()) return;
    preloadTimer.current = setTimeout(() => {
      router.prefetch(href);
      if (canWarmPublicData && preloadNavData[href]) {
        preloadTimer.current = setTimeout(() => warmNavigationData(href), DATA_PREFETCH_DELAY_AFTER_ROUTE);
      }
    }, ROUTE_PREFETCH_DELAY);
  };

  const visibleNavGroups = navGroups.map(({ title, items, compact }) => ({
    title,
    compact,
    items: items.filter((item) => isAdmin || !item.adminOnly),
  }));
  const navItems = [homeNavItem, ...visibleNavGroups.flatMap(({ items }) => items)];

  const socialList = socialLinks.map((link) => ({
    title: link.name,
    href: link.url,
    icon: link.icon || "",
  }));

  const renderIcon = (icon: string, title: string) => {
    if (!icon || failedIcons.has(icon)) {
      return iconMap[title as keyof typeof iconMap] || <Globe size={16} />;
    }

    return (
      <div className="relative w-4 h-4 rounded overflow-hidden bg-gray-100 flex items-center justify-center">
        <Image
          src={icon}
          alt=""
          width={16}
          height={16}
          className="object-contain"
          onError={() => {
            setFailedIcons((previous) => new Set(previous).add(icon));
          }}
        />
      </div>
    );
  };

  const renderNavItem = (navItem: NavItem, compact = false) => {
    const isSelected = currentPathname === navItem.href || currentPathname.startsWith(`${navItem.href}/`);
    const commonClasses =
      `blog-nav-item group flex items-center justify-between rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500 ${compact ? "min-h-9 px-2 py-1.5 text-sm" : "p-2"}`;
    const selectedClasses = isSelected
      ? compact ? "bg-zinc-900 text-white" : "bg-black text-white"
      : compact ? "hover:bg-gray-100" : "hover:bg-gray-200";
    const borderClasses = isSelected
      ? "border-gray-600 bg-gray-700 text-gray-200 group-hover:border-gray-600"
      : "border-gray-200 bg-gray-100 text-gray-500 group-hover:border-gray-300";
    return (
      <Link
        key={`nav-${navItem.href}`}
        href={navItem.href}
        aria-current={isSelected ? "page" : undefined}
        prefetch={false}
        onMouseEnter={() => {
          if (!isSelected) scheduleNavigationPrefetch(navItem.href);
        }}
        onMouseLeave={() => clearTimeout(preloadTimer.current)}
        onFocus={() => {
          if (!isSelected) scheduleNavigationPrefetch(navItem.href);
        }}
        onBlur={() => clearTimeout(preloadTimer.current)}
        onClick={(event) => {
          clearTimeout(preloadTimer.current);
          if (canWarmPublicData && !isSelected && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && canPrefetchNavigation()) {
            warmNavigationData(navItem.href);
          }
          onNavClick();
        }}
        className={`${commonClasses} ${selectedClasses}${navItem.spaceBefore ? " mt-1.5" : ""}`}
      >
        <span className="flex items-center">
          {navItem.prefix}
          <span className="ml-2 font-medium">{navItem.title}</span>
        </span>
        <span
          aria-hidden="true"
          className={`hidden h-5 w-5 place-content-center rounded border text-xs font-medium tabular-nums transition-colors duration-200 lg:grid ${borderClasses}`}
        >
          {navItems.indexOf(navItem) + 1}
        </span>
      </Link>
    );
  };

  return (
    <div className="flex h-full w-full flex-col p-3">
      <div className="mb-4 p-2 flex flex-row flex-nowrap gap-2">
        <Avatar>
          {navigationActive && siteReady && (
            <AvatarImage src={!avatar || avatar === "/avatar.png" ? defaultAvatar.src : avatar} alt={authorName || "ObjectX"} />
          )}
          <AvatarFallback>ObjectX</AvatarFallback>
        </Avatar>
        <div className="min-w-0 [overflow-wrap:anywhere]">
          <h1 className="font-semibold tracking-tight">
            {authorName ?? "ObjectX-不知名程序员"}
          </h1>
          <p className="text-gray-600">
            {authorBio ?? "👨🏻‍💻 前端工程师"}
          </p>
        </div>
      </div>
      <nav className="flex flex-col gap-3">
        {renderNavItem(homeNavItem)}
        {visibleNavGroups.map(({ title, items, compact }) => (
          <details key={title} open className="group/nav">
            <summary className="flex min-h-9 cursor-pointer list-none items-center justify-between rounded-md px-2 text-xs font-semibold text-gray-600 hover:bg-gray-200/60 hover:text-gray-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500 [&::-webkit-details-marker]:hidden">
              {title}
              <ChevronRight
                aria-hidden="true"
                size={14}
                className="shrink-0 motion-safe:transition-transform group-open/nav:rotate-90"
              />
            </summary>
            <div className="mt-1 flex flex-col gap-0.5">
              {items.map((item) => renderNavItem(item, compact))}
            </div>
          </details>
        ))}
      </nav>
      <Separator className="my-5" />
      <span className="px-2 text-xs mb-2 font-medium leading-relaxed text-gray-600">
        Online
      </span>
      <nav className="flex flex-col gap-1">
        {loading ? (
          <div className="space-y-1 px-3 py-2">
            <SkeletonStatus>正在加载社交链接</SkeletonStatus>
            {[0, 1, 2].map((index) => (
              <div key={index} className="flex min-h-7 items-center gap-2">
                <Skeleton className="size-4 shrink-0" />
                <Skeleton className={index % 2 ? "h-3 w-20" : "h-3 w-16"} />
              </div>
            ))}
          </div>
        ) : error ? (
          // Error state
          <div className="px-3 py-2 text-sm text-red-500">
            Failed to load social links
          </div>
        ) : (
          // Social links
          socialList.map((socialItem, index) => (
            <Link
              key={`social-${index}`}
              href={socialItem.href}
              target="_blank"
              className="group flex items-center justify-between rounded-lg p-2 hover:bg-gray-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500"
            >
              <span className="flex items-center">
                {renderIcon(socialItem.icon, socialItem.title)}
                <span className="ml-2 font-medium">{socialItem.title}</span>
              </span>
              <Forward size={16} />
            </Link>
          ))
        )}
      </nav>
    </div>
  );
});

export default function SidePanel() {
  const [isOpen, setIsOpen] = useState(false);
  const [navigationActive, setNavigationActive] = useState(false);
  const [socialLinks, setSocialLinks] = useState<ISocialLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const drawerRef = useRef<HTMLElement>(null);
  const navigationButtonRef = useRef<HTMLButtonElement>(null);
  const drawerContentRef = useRef<HTMLDivElement>(null);
  const startY = useRef<number | null>(null);

  useEffect(() => {
    if (navigationActive) return;

    const desktop = window.matchMedia(DESKTOP_NAVIGATION);
    const activateOnDesktop = () => {
      if (desktop.matches) setNavigationActive(true);
    };
    activateOnDesktop();
    desktop.addEventListener("change", activateOnDesktop);
    return () => desktop.removeEventListener("change", activateOnDesktop);
  }, [navigationActive]);

  useEffect(() => {
    if (!navigationActive) return;

    const controller = new AbortController();
    const { signal } = controller;

    queueMicrotask(() => {
      if (signal.aborted) return;

      fetch("/api/auth", { signal })
        .then((response) => response.json())
        .then((data) => {
          if (!signal.aborted) setIsAdmin(data.isAuthenticated || false);
        })
        .catch((error) => {
          if (!signal.aborted) console.error("Auth check failed:", error);
        });

      socialLinkBusiness.getSharedSocialLinks()
        .then((links) => {
          if (!signal.aborted) setSocialLinks(links);
        })
        .catch((error) => {
          if (!signal.aborted) setError(error instanceof Error ? error.message : "Failed to fetch social links");
        })
        .finally(() => {
          if (!signal.aborted) setLoading(false);
        });
    });
    return () => controller.abort();
  }, [navigationActive]);

  const resetDrag = () => {
    startY.current = null;
    if (drawerRef.current) drawerRef.current.style.transform = "";
  };

  const handleTouchStart = (event: React.TouchEvent) => {
    const content = drawerContentRef.current;
    const scrolling = content?.contains(event.target as Node) && content.scrollTop > 0;
    startY.current = !isOpen || scrolling || window.matchMedia(DESKTOP_NAVIGATION).matches
      || event.touches.length !== 1 ? null : event.touches[0].clientY;
  };

  const handleTouchMove = (event: React.TouchEvent) => {
    if (startY.current === null || !drawerRef.current || event.touches.length !== 1) return;
    const delta = Math.max(0, event.touches[0].clientY - startY.current);
    drawerRef.current.style.transform = `translateY(${delta}px)`;
  };

  const handleTouchEnd = (event: React.TouchEvent) => {
    if (startY.current !== null && event.changedTouches[0].clientY - startY.current > 50) {
      setIsOpen(false);
    }
    resetDrag();
  };

  const handleClose = useCallback(() => setIsOpen(false), []);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || window.matchMedia(DESKTOP_NAVIGATION).matches) return;
      event.preventDefault();
      handleClose();
      navigationButtonRef.current?.focus({ preventScroll: true });
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, handleClose]);

  return (
    <>
      <div className="fixed bottom-6 right-6 z-40 lg:hidden [body:has([data-mobile-skill-purchase])_&]:bottom-[calc(6rem+env(safe-area-inset-bottom))]">
        <button
          ref={navigationButtonRef}
          type="button"
          aria-label="打开网站导航"
          aria-controls="site-navigation"
          aria-expanded={isOpen}
          onClick={() => {
            setNavigationActive(true);
            setIsOpen(true);
          }}
          className="flex h-12 w-12 items-center justify-center rounded-full bg-black text-white shadow-lg transition-colors hover:bg-gray-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-700 motion-reduce:transition-none"
        >
          <Menu className="h-6 w-6" aria-hidden="true" />
        </button>
      </div>

      <div
        aria-hidden="true"
        className={`fixed inset-0 z-50 bg-black/30 backdrop-blur-sm transition-opacity duration-300 motion-reduce:transition-none lg:hidden ${isOpen ? "opacity-100" : "pointer-events-none opacity-0"}`}
        onClick={handleClose}
      />

      <aside
        id="site-navigation"
        aria-label="网站导航"
        ref={drawerRef}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={resetDrag}
        className={`blog-site-sidebar fixed inset-x-0 bottom-0 z-50 flex h-[65vh] flex-col rounded-t-[20px] bg-white shadow-xl transition-[transform,visibility] duration-300 ease-in-out motion-reduce:transition-none lg:visible lg:relative lg:inset-auto lg:z-auto lg:h-dvh lg:w-[var(--blog-sidebar-width)] lg:shrink-0 lg:translate-y-0 lg:rounded-none lg:border-r lg:bg-zinc-50 lg:shadow-none lg:transition-none ${isOpen ? "visible translate-y-0" : "invisible translate-y-full"}`}
      >
        <div
          aria-hidden="true"
          className="relative h-5 shrink-0 touch-none border-b lg:hidden"
        >
          <div className="absolute left-1/2 top-1/2 h-1 w-12 -translate-x-1/2 -translate-y-1/2 rounded-full bg-gray-300" />
        </div>

        <div ref={drawerContentRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain lg:scrollbar-hidden lg:p-3">
          <SidebarContent navigationActive={navigationActive} socialLinks={socialLinks} loading={loading} error={error} isAdmin={isAdmin} onNavClick={handleClose} />
        </div>
      </aside>
    </>
  );
}
