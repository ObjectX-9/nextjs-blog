import type { Project, ProjectCategory } from "@/app/model/project";

export const PRODUCTS_CATEGORY_NAME = "自研产品";

export type PublicProject = Omit<Project, "categoryId"> & { _id: string; categoryId: string };
export type PublicProjectCategory = Pick<ProjectCategory, "name" | "description"> & { _id: string };

export interface ProjectOverview {
  projects: PublicProject[];
  categories: PublicProjectCategory[];
}

export function findFeaturedProduct(projects: PublicProject[], matchTitle: string, fallbackTitle: string) {
  return projects.find(({ title }) => title.trim() === matchTitle)
    ?? projects.find(({ title }) => title.trim() === fallbackTitle);
}

const PROJECTS_KEY = "projects_data";
const CATEGORIES_KEY = "project_categories";
let pendingOverview: Promise<ProjectOverview> | undefined;
let cachedOverview: { data: ProjectOverview; expiresAt: number } | undefined;

const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

function getCacheEntry<T>(
  key: string,
  duration: number
): { data: T; timestamp: number } | null {
  if (typeof window === "undefined") return null;

  try {
    const cached = localStorage.getItem(key);
    if (!cached) return null;
    const entry: { data: T; timestamp: number } = JSON.parse(cached);
    if (Date.now() - entry.timestamp > duration) {
      localStorage.removeItem(key);
      return null;
    }
    return entry;
  } catch {
    return null;
  }
}

export function getFromCache<T>(key: string, duration = CACHE_DURATION): T | null {
  return getCacheEntry<T>(key, duration)?.data ?? null;
}

export function setCache(key: string, data: unknown): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(key, JSON.stringify({ data, timestamp: Date.now() }));
  } catch {
    // The current view can keep using the fetched result.
  }
}

export function invalidateProjectOverview(): void {
  cachedOverview = undefined;
  pendingOverview = undefined;
  try {
    localStorage.removeItem(PROJECTS_KEY);
    localStorage.removeItem(CATEGORIES_KEY);
  } catch {
    // The in-memory cache has already been cleared.
  }
}

export function peekProjectOverview(): ProjectOverview | undefined {
  if (cachedOverview && Date.now() < cachedOverview.expiresAt) {
    return cachedOverview.data;
  }
}

export function loadProjectOverview(): Promise<ProjectOverview> {
  const cached = peekProjectOverview();
  if (cached) return Promise.resolve(cached);
  if (pendingOverview) return pendingOverview;

  const projects = getCacheEntry<PublicProject[]>(PROJECTS_KEY, CACHE_DURATION);
  const categories = getCacheEntry<PublicProjectCategory[]>(CATEGORIES_KEY, CACHE_DURATION);
  if (projects?.data && categories?.data) {
    cachedOverview = {
      data: { projects: projects.data, categories: categories.data },
      expiresAt: Math.min(projects.timestamp, categories.timestamp) + CACHE_DURATION,
    };
    return Promise.resolve(cachedOverview.data);
  }

  const request: Promise<ProjectOverview> = fetch("/api/projects?view=overview")
    .then(async (response) => {
      if (!response.ok) throw new Error(`Failed to load project data: ${response.status}`);
      const data: ProjectOverview = await response.json();
      if (pendingOverview === request) {
        cachedOverview = { data, expiresAt: Date.now() + CACHE_DURATION };
        setCache(PROJECTS_KEY, data.projects);
        setCache(CATEGORIES_KEY, data.categories);
      }
      return data;
    })
    .finally(() => {
      if (pendingOverview === request) pendingOverview = undefined;
    });

  pendingOverview = request;
  return request;
}
