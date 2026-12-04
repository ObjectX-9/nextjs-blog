"use client";

import { App as AntApp, ConfigProvider, Grid } from "antd";
import zhCN from "antd/locale/zh_CN";
import {
  Activity, ArrowUpRight, BarChart3, Bookmark, BriefcaseBusiness, Camera, CheckSquare,
  ChevronRight, Clapperboard, Dumbbell, FileText, FolderKanban, Images,
  Layers3, LayoutDashboard, Lightbulb, Link2, LogOut, MapPin, Package,
  PanelLeft, Settings2, Smartphone, Sparkles, Globe, SquareTerminal, Target, Wrench, X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { materialCategories, materialsAdminPath } from "@/app/ai-practice/generation";

import { aiPracticeSections } from "./ai-practice/sections";
import { getAdminFirstPageRequests, preloadAdminLink } from "./first-page-data";
import { adminTheme, adminWideTheme } from "./theme";
import "./admin.css";

const materialIcons = { "mobile-app": Smartphone, "web-design": Globe, motion: Sparkles };

const navigation = [
  {
    label: "站点管理",
    items: [
      { name: "网站信息", href: "/admin/site", icon: Settings2 },
      { name: "工作经历", href: "/admin/work-experience", icon: BriefcaseBusiness },
      { name: "数据分析", href: "/admin/analytics", icon: BarChart3 },
    ],
  },
  {
    label: "技术积累",
    items: [
      { name: "技术栈", href: "/admin/stacks", icon: Layers3 },
      { name: "技术文章", href: "/admin/articles", icon: FileText },
      { name: "收录文章", href: "/admin/external-articles", icon: ArrowUpRight },
    ],
  },
  {
    label: "AI 实践",
    items: [
      ...aiPracticeSections.filter(({ id }) => id !== "materials").map(({ id, name, icon }) => ({ name, href: `/admin/ai-practice/${id}`, icon })),
      { name: "Skills 管理", href: "/admin/work-skills", icon: Wrench },
    ],
  },
  {
    label: "AI 物料",
    items: [
      { name: "全部物料", href: materialsAdminPath(), icon: Images },
      ...materialCategories.map(({ id, name }) => ({ name, href: materialsAdminPath(id), icon: materialIcons[id] })),
    ],
  },
  {
    label: "自研产品",
    items: [
      { name: "我的产品", href: "/admin/products", icon: Package },
    ],
  },
  {
    label: "项目与工作",
    items: [
      { name: "项目", href: "/admin/projects", icon: FolderKanban },
      { name: "待办事项", href: "/admin/todos", icon: CheckSquare },
      { name: "项目需求", href: "/admin/project-requirements", icon: Target },
      { name: "Demo", href: "/admin/demos", icon: Clapperboard },
      { name: "工作空间", href: "/admin/workspaces", icon: SquareTerminal },
      { name: "导航站", href: "/admin/bookmarks", icon: Bookmark },
    ],
  },
  {
    label: "生活记录",
    items: [
      { name: "灵感笔记", href: "/admin/inspirations", icon: Lightbulb },
      { name: "时间笔记", href: "/admin/timelines", icon: Activity },
      { name: "生活相册", href: "/admin/photos", icon: Images },
      { name: "健身打卡", href: "/admin/fitness", icon: Dumbbell },
      { name: "旅行记录", href: "/admin/travel", icon: MapPin },
    ],
  },
  {
    label: "交流互动",
    items: [
      { name: "友链", href: "/admin/friends", icon: Link2 },
      { name: "社交链接", href: "/admin/social-links", icon: Link2 },
    ],
  },
  {
    label: "后台工具",
    items: [
      { name: "图像影调分析", href: "/admin/image-analysis", icon: Camera },
      { name: "抖音视频解析", href: "/admin/douyin", icon: Clapperboard },
    ],
  },
];

const isCurrent = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`);

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { xxl } = Grid.useBreakpoint();
  const menu = useRef<HTMLDialogElement>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const prefetchTimer = useRef<ReturnType<typeof setTimeout>>();
  const activeGroup = navigation.find(({ items }) =>
    items.some(({ href }) => isCurrent(pathname, href)),
  );
  const activeItem = activeGroup?.items.find(({ href }) => pathname === href)
    ?? activeGroup?.items.find(({ href }) => isCurrent(pathname, href));

  useEffect(() => {
    menu.current?.close();
    setIsMenuOpen(false);
    return () => clearTimeout(prefetchTimer.current);
  }, [pathname]);

  useEffect(() => {
    const dialog = menu.current;
    if (isMenuOpen && dialog && !dialog.open) dialog.showModal();
  }, [isMenuOpen]);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = (event: MediaQueryListEvent) => {
      if (event.matches) menu.current?.close();
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  const schedulePrefetch = (href: string) => {
    clearTimeout(prefetchTimer.current);
    if (href === pathname || href === "/admin/articles" || href === "/admin/site") return;
    prefetchTimer.current = setTimeout(() => router.prefetch(href), 150);
  };

  const isFullScreenEditPage =
    pathname === "/admin/articles/new" ||
    pathname.includes("/admin/articles/edit/") ||
    pathname === "/admin/timelines/new" ||
    pathname.includes("/admin/timelines/edit/") ||
    pathname.includes("/admin/project-requirements/edit/");

  const handleLogout = async () => {
    try {
      const response = await fetch("/api/auth", { method: "DELETE" });
      if (response.ok) {
        router.push("/");
        router.refresh();
      }
    } catch (error) {
      console.error("Logout error:", error);
    }
  };

  function renderNavigation(mobile = false) {
    return (
      <div className="admin-sidebar-inner">
        <div className="admin-sidebar-header">
          <Link href="/admin" prefetch={false} className="admin-brand" onClick={() => menu.current?.close()}>
            <span className="admin-brand-icon"><LayoutDashboard size={18} aria-hidden /></span>
            <span>
              <span className="block font-semibold">ObjectX</span>
              <span className="block text-xs text-muted-foreground">管理后台</span>
            </span>
          </Link>
          {mobile && (
            <Button variant="ghost" size="icon" className="admin-action" onClick={() => menu.current?.close()} aria-label="关闭后台导航">
              <X size={18} aria-hidden />
            </Button>
          )}
        </div>

        <nav className="admin-nav" aria-label="后台导航">
          {navigation.map(({ label, items }) => (
            <div key={label}>
              <p className="admin-nav-label">{label}</p>
              <ul className="space-y-0.5">
                {items.map(({ href, name, icon: Icon }) => (
                  <li key={href}>
                    <Link
                      href={href}
                      prefetch={false}
                      aria-current={activeItem?.href === href ? "page" : undefined}
                      onMouseEnter={() => schedulePrefetch(href)}
                      onMouseLeave={() => clearTimeout(prefetchTimer.current)}
                      onFocus={() => schedulePrefetch(href)}
                      onBlur={() => clearTimeout(prefetchTimer.current)}
                      onClick={(event) => {
                        clearTimeout(prefetchTimer.current);
                        if (href !== pathname) preloadAdminLink(event);
                        menu.current?.close();
                      }}
                      className="admin-nav-link"
                    >
                      <Icon size={16} strokeWidth={1.75} aria-hidden />
                      {name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <div className="admin-sidebar-footer">
          <Link href="/" prefetch={false} className="admin-nav-link flex-1">
            <ArrowUpRight size={16} aria-hidden /> 查看博客
          </Link>
          <Button variant="ghost" size="icon" className="admin-action" onClick={handleLogout} aria-label="退出登录" title="退出登录">
            <LogOut size={17} aria-hidden />
          </Button>
        </div>
      </div>
    );
  }

  return (
    <ConfigProvider theme={xxl ? adminWideTheme : adminTheme} locale={zhCN} button={{ autoInsertSpace: false }}>
      <AntApp component={false}>
        {getAdminFirstPageRequests(pathname).map(({ href, crossOrigin }) => (
          <link key={href} rel="preload" as="fetch" href={href} crossOrigin={crossOrigin} />
        ))}
        <div className="admin-theme flex h-dvh w-full min-w-0 overflow-hidden bg-background text-foreground">
          {!isFullScreenEditPage && (
            <>
              <aside className="admin-sidebar hidden shrink-0 lg:flex">{renderNavigation()}</aside>
              <dialog
                ref={menu}
                id="admin-mobile-navigation"
                className="admin-sidebar admin-drawer"
                aria-label="后台导航"
                onClose={() => setIsMenuOpen(false)}
                onClick={(event) => { if (event.target === event.currentTarget) menu.current?.close(); }}
              >
                {isMenuOpen && renderNavigation(true)}
              </dialog>
            </>
          )}
          <div className="flex min-w-0 flex-1 flex-col">
            {!isFullScreenEditPage && (
              <header className="admin-topbar">
                <Button
                  variant="ghost"
                  size="icon"
                  className="admin-action -ml-2 lg:hidden"
                  aria-label="打开后台导航"
                  aria-controls="admin-mobile-navigation"
                  aria-haspopup="dialog"
                  aria-expanded={isMenuOpen}
                  onClick={() => setIsMenuOpen(true)}
                >
                  <PanelLeft size={19} aria-hidden />
                </Button>
                <nav aria-label="当前位置" className="flex min-w-0 items-center gap-2 text-sm">
                  <Link href="/admin" prefetch={false} className="shrink-0 text-muted-foreground hover:text-foreground">后台</Link>
                  {activeGroup && activeItem && (
                    <>
                      <ChevronRight size={14} className="shrink-0 text-muted-foreground" aria-hidden />
                      <span className="hidden text-muted-foreground sm:inline">{activeGroup.label}</span>
                      <ChevronRight size={14} className="hidden shrink-0 text-muted-foreground sm:block" aria-hidden />
                      <span className="truncate font-medium" aria-current="page">{activeItem.name}</span>
                    </>
                  )}
                </nav>
              </header>
            )}
            <main className="min-h-0 min-w-0 flex-1 overflow-auto">
              <div className={cn(!isFullScreenEditPage && "admin-content")}>{children}</div>
            </main>
          </div>
        </div>
      </AntApp>
    </ConfigProvider>
  );
}
