"use client";

import { Skeleton, SkeletonStatus } from "@/components/ui/skeleton";
import { memo, useState, useEffect, useLayoutEffect, useMemo, useRef, useCallback } from "react";
import Image from "next/image";
import Link from "next/link";
import { Github, Star } from "lucide-react";
import SiteScreenshot from "@/components/SiteScreenshot";
import { useNearViewport } from "@/hooks/useNearViewport";
import { getFromCache, loadProjectOverview, peekProjectOverview, setCache, type ProjectOverview, type PublicProject, type PublicProjectCategory } from "./public-data";

interface GithubStats {
  stars: number;
  isStarred: boolean;
}

const gradientColors = [
  ["#FF6B6B", "#4ECDC4"],
  ["#A8E6CF", "#DCEDC1"],
  ["#FFD93D", "#FF6B6B"],
  ["#95E1D3", "#EAFFD0"],
  ["#6C5CE7", "#A8E6CF"],
  ["#FF8C94", "#FFD93D"],
  ["#A8E6CF", "#FF8C94"],
  ["#4ECDC4", "#95E1D3"],
];

const GITHUB_STATS_KEY = "project_github_stats";
const GITHUB_STATS_CACHE_DURATION = 30 * 60 * 1000;
const EMPTY_PROJECTS: PublicProject[] = [];

const ProjectStarButton = memo(function ProjectStarButton({ url, stats, onLoad, onToggle }: {
  url: string;
  stats?: GithubStats;
  onLoad: (url: string) => Promise<GithubStats | null>;
  onToggle: (url: string, stats?: GithubStats) => Promise<void>;
}) {
  const { ref, nearViewport } = useNearViewport<HTMLButtonElement>();
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (nearViewport) void onLoad(url);
  }, [nearViewport, onLoad, url]);

  const handleClick = async () => {
    setPending(true);
    try {
      await onToggle(url, stats);
    } finally {
      setPending(false);
    }
  };

  return (
    <button
      ref={ref}
      type="button"
      onClick={handleClick}
      disabled={pending}
      className="flex min-h-11 items-center gap-1 rounded-full bg-gray-100 px-2 py-1 text-sm tabular-nums hover:bg-gray-200 disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500 sm:px-3"
      aria-pressed={stats?.isStarred ?? false}
      aria-label={stats?.isStarred ? '取消 GitHub Star' : 'GitHub Star'}
    >
      <Star size={14} className={`sm:h-4 sm:w-4 ${stats?.isStarred ? "fill-current" : ""}`} />
      {stats?.stars ?? 0}
    </button>
  );
});

export default function ProjectBrowser() {
  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const [githubStats, setGithubStats] = useState<Record<string, GithubStats>>(
    {}
  );
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewFailed, setOverviewFailed] = useState(false);
  const [projects, setProjects] = useState<PublicProject[]>([]);
  const [failedCovers, setFailedCovers] = useState(() => new Set<string>());
  const [categories, setCategories] = useState<PublicProjectCategory[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const pendingGithubStats = useRef(new Map<string, {
    controller: AbortController;
    request: Promise<GithubStats | null>;
  }>());

  useEffect(() => {
    const pending = pendingGithubStats.current;
    return () => {
      for (const { controller } of pending.values()) controller.abort();
      pending.clear();
    };
  }, []);

  useLayoutEffect(() => {
    const applyOverview = ({ projects, categories }: ProjectOverview) => {
      setProjects(projects);
      setCategories(categories);
      setOverviewLoading(false);
      setSelectedCategory((previous) => previous || projects[0]?.categoryId || categories[0]?._id || "");
    };
    const cached = peekProjectOverview();
    if (cached) {
      applyOverview(cached);
      return;
    }

    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      void loadProjectOverview()
        .then((overview) => { if (active) applyOverview(overview); })
        .catch((error) => {
          if (active) {
            console.error("Error fetching project data:", error);
            setOverviewFailed(true);
            setOverviewLoading(false);
          }
        });
    });
    return () => { active = false; };
  }, []);

  const projectGradients = useMemo(() => {
    const gradients: Record<string, string> = {};
    projects.forEach((project) => {
      const colors =
        gradientColors[Math.floor(Math.random() * gradientColors.length)];
      gradients[
        project.title
      ] = `linear-gradient(135deg, ${colors[0]} 0%, ${colors[1]} 100%)`;
    });
    return gradients;
  }, [projects]);

  const loadGithubStats = useCallback((githubUrl: string): Promise<GithubStats | null> => {
    const existing = pendingGithubStats.current.get(githubUrl);
    if (existing) return existing.request;

    const cached = getFromCache<GithubStats>(`${GITHUB_STATS_KEY}_${githubUrl}`, GITHUB_STATS_CACHE_DURATION);
    if (cached) {
      setGithubStats((previous) => previous[githubUrl] ? previous : { ...previous, [githubUrl]: cached });
      return Promise.resolve(cached);
    }

    const repo = githubUrl.match(/github\.com\/([^/]+)\/([^/]+)/);
    if (!repo) return Promise.resolve(null);
    const [, owner, name] = repo;
    const token = process.env.NEXT_PUBLIC_GITHUB_TOKEN;
    const controller = new AbortController();

    const request = Promise.all([
      fetch(`https://api.github.com/repos/${owner}/${name}`, { signal: controller.signal }).then(async (response) => {
        if (!response.ok) throw new Error(`GitHub repo request failed: ${response.status}`);
        const data: { stargazers_count: number } = await response.json();
        return data.stargazers_count;
      }),
      token ? fetch(`https://api.github.com/user/starred/${owner}/${name}`, {
        signal: controller.signal,
        headers: {
          Accept: "application/vnd.github.v3+json",
          Authorization: `Bearer ${token}`,
        },
      }).then((response) => response.status === 204).catch(() => false) : false,
    ]).then(([stars, isStarred]) => {
      if (controller.signal.aborted) return null;
      const stats = { stars, isStarred };
      setCache(`${GITHUB_STATS_KEY}_${githubUrl}`, stats);
      setGithubStats((previous) => ({ ...previous, [githubUrl]: stats }));
      return stats;
    }).catch((error) => {
      if (!controller.signal.aborted) console.error("Failed to fetch GitHub stats:", error);
      return null;
    }).finally(() => {
      if (pendingGithubStats.current.get(githubUrl)?.controller === controller) {
        pendingGithubStats.current.delete(githubUrl);
      }
    });

    pendingGithubStats.current.set(githubUrl, { controller, request });
    return request;
  }, []);

  const handleStar = useCallback(async (githubUrl: string, stats?: GithubStats) => {
    const token = process.env.NEXT_PUBLIC_GITHUB_TOKEN;
    if (!token) {
      console.error(
        "GitHub token not found. Please set NEXT_PUBLIC_GITHUB_TOKEN in your .env.local file"
      );
      return;
    }

    const match = githubUrl.match(/github\.com\/([^/]+)\/([^/]+)/);
    if (!match) return;

    const [, owner, repo] = match;
    const currentStats = stats ?? await loadGithubStats(githubUrl);

    try {
      const method = currentStats?.isStarred ? "DELETE" : "PUT";
      const response = await fetch(
        `https://api.github.com/user/starred/${owner}/${repo}`,
        {
          method,
          headers: {
            Accept: "application/vnd.github.v3+json",
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (response.ok) {
        const stats = {
          stars: Math.max(0, (currentStats?.stars ?? 0) + (currentStats?.isStarred ? -1 : 1)),
          isStarred: !currentStats?.isStarred,
        };
        setGithubStats((previous) => ({ ...previous, [githubUrl]: stats }));
        setCache(`${GITHUB_STATS_KEY}_${githubUrl}`, stats);
      } else {
        console.error("Failed to toggle star. Status:", response.status);
      }
    } catch (error) {
      console.error("Failed to toggle star:", error);
    }
  }, [loadGithubStats]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case "completed":
        return "bg-green-100 text-green-800";
      case "in-progress":
        return "bg-blue-100 text-blue-800";
      case "planned":
        return "bg-yellow-100 text-yellow-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const projectsByCategory = useMemo(() => {
    const grouped = new Map<string, PublicProject[]>();
    for (const project of projects) {
      const categoryProjects = grouped.get(project.categoryId);
      if (categoryProjects) categoryProjects.push(project);
      else grouped.set(project.categoryId, [project]);
    }
    return grouped;
  }, [projects]);
  const filteredProjects = projectsByCategory.get(selectedCategory) ?? EMPTY_PROJECTS;

  return (
    <main className="flex flex-col sm:flex-row h-dvh w-full box-border">
      <div className="blog-section-sidebar sm:w-64 flex-none sm:p-8 border-b sm:border-b-0 sm:border-r border-gray-200 overflow-y-auto">
        <div className="p-4 sm:p-0 sm:mb-8">
          <h1 className="text-2xl font-bold mb-2">项目</h1>
          <p className="text-gray-600 text-sm">个人和专业项目的集合</p>
        </div>

        <nav
          className="flex sm:block relative overflow-x-auto sm:overflow-visible whitespace-nowrap sm:whitespace-normal px-4 sm:px-0 pb-4 sm:pb-0 no-scrollbar scroll-smooth motion-reduce:scroll-auto"
          ref={scrollRef}
        >
          {overviewLoading && [0, 1, 2].map((index) => (
            <div key={index} className="flex min-w-24 flex-1 items-center justify-center px-2 py-3 sm:mb-2 sm:block sm:space-y-2">
              <Skeleton className="h-4 w-16" />
              <Skeleton className="hidden h-3 w-4/5 sm:block" />
            </div>
          ))}
          {categories.map((category, index) => (
            <button
              key={category._id}
              aria-pressed={selectedCategory === category._id}
              onClick={() => {
                setSelectedCategory(category._id);
                // Scroll to center the selected tab on mobile
                if (scrollRef.current && window.innerWidth < 640) {
                  const button = scrollRef.current.children[
                    index
                  ] as HTMLElement;
                  const container = scrollRef.current;
                  const scrollLeft =
                    button.offsetLeft -
                    container.offsetWidth / 2 +
                    button.offsetWidth / 2;
                  container.scrollTo({
                    left: scrollLeft,
                    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
                  });
                }
              }}
              className={`flex-1 sm:w-full text-left py-2 px-4 rounded-lg sm:mb-2 relative transition-[background-color,color,transform] duration-200 ease-in-out focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gray-500 motion-reduce:transition-none
                flex items-center min-h-11 justify-center
                sm:block sm:h-auto sm:justify-start ${
                  selectedCategory === category._id
                    ? "bg-black text-white scale-[0.98] sm:scale-100"
                    : "text-black hover:bg-gray-100"
                }`}
              style={{
                minWidth: `${100 / Math.min(categories.length, 3)}%`,
              }}
            >
              <div className="font-medium relative z-10 max-w-[120px] sm:max-w-none truncate">
                {category.name}
              </div>
              <div className="hidden sm:block text-sm opacity-70 relative z-10">
                {category.description}
              </div>
            </button>
          ))}
        </nav>
      </div>

      <div className="min-w-0 flex-1 flex flex-col overflow-hidden">
        <div className="flex-1 overflow-y-auto">
          <div className="blog-content-gutter p-4 sm:p-6">
            {overviewLoading ? (
              <>
                <SkeletonStatus>正在加载项目</SkeletonStatus>
                <Skeleton className="mb-6 h-7 w-40 sm:h-9" />
              </>
            ) : (
              <h2 className="mb-6 text-2xl font-bold sm:text-3xl">
                {categories.find((c) => c._id === selectedCategory)?.name || "项目"}
              </h2>
            )}
            <div className="blog-card-grid grid grid-cols-1 gap-4 sm:gap-6">
              {!overviewLoading && overviewFailed && (
                <p role="alert" className="col-span-full rounded-lg border border-gray-200 p-4 text-sm text-gray-600">
                  项目暂时无法加载，请稍后刷新重试。
                </p>
              )}
              {!overviewLoading && !overviewFailed && filteredProjects.length === 0 && (
                <p role="status" className="col-span-full py-10 text-center text-sm text-gray-500">
                  {selectedCategory ? "此分类暂无项目" : "暂无项目"}
                </p>
              )}
              {overviewLoading && [0, 1, 2].map((index) => (
                <div key={index} className="space-y-3 rounded-xl border border-zinc-200 bg-white p-4 sm:p-6">
                  <Skeleton className="h-6 w-2/3" />
                  <Skeleton className="h-5 w-16 rounded-full" />
                  <Skeleton className="h-36 w-full rounded-lg sm:h-48" />
                  <Skeleton className="h-3 w-4/5" />
                </div>
              ))}
              {filteredProjects.map((project) => (
                <div
                  key={project._id}
                  className="blog-glass-card min-w-0 p-4 sm:p-6 border border-gray-200 rounded-xl hover:border-gray-300 transition-colors flex flex-col"
                >
                  <div className="flex justify-between items-start gap-2 mb-4">
                    <div className="min-w-0">
                      <h3 className="break-words text-xl sm:text-2xl font-semibold mb-2 [overflow-wrap:anywhere]">
                        {project.title}
                      </h3>
                      <span
                        className={`inline-block px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(
                          project.status
                        )}`}
                      >
                        {project.status.replace("-", " ")}
                      </span>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      {project.github && (
                        <>
                          <Link
                            href={project.github}
                            aria-label={`查看 ${project.title} 的 GitHub 仓库`}
                            className="min-h-11 min-w-11 p-2 hover:bg-gray-100 rounded-full inline-flex items-center justify-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500"
                            target="_blank"
                          >
                            <Github size={18} className="sm:w-5 sm:h-5" />
                          </Link>
                          <ProjectStarButton
                            url={project.github}
                            stats={githubStats[project.github]}
                            onLoad={loadGithubStats}
                            onToggle={handleStar}
                          />
                        </>
                      )}
                      {project.url && (
                        <Link
                          href={project.url}
                          className="min-h-11 min-w-11 p-2 hover:bg-gray-100 rounded-full inline-flex items-center justify-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500"
                          target="_blank"
                        >
                          <span className="sr-only">Visit project</span>
                          🔗
                        </Link>
                      )}
                    </div>
                  </div>

                  <div
                    className="relative w-full h-36 sm:h-48 mb-4 rounded-lg overflow-hidden flex items-center justify-center"
                    style={{
                      background: projectGradients[project.title],
                    }}
                  >
                    {project.imageUrl && !failedCovers.has(project.imageUrl) ? (
                      <Image
                        src={project.imageUrl}
                        alt={project.title}
                        fill
                        className="object-contain"
                        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                        onError={() => setFailedCovers((previous) => new Set(previous).add(project.imageUrl!))}
                      />
                    ) : project.url && (
                      <SiteScreenshot
                        url={project.url}
                        title={project.title}
                        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                        className="absolute inset-0"
                      />
                    )}
                  </div>

                  <p className="text-gray-700 mb-4 text-sm sm:text-base [overflow-wrap:anywhere]">
                    {project.description}
                  </p>

                  <div className="flex flex-wrap gap-2">
                    {project.tags.map((tag, tagIndex) => (
                      <span
                        key={tagIndex}
                        className="max-w-full px-2 sm:px-3 py-1 bg-gray-100 text-gray-700 rounded-full text-xs sm:text-sm [overflow-wrap:anywhere]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
