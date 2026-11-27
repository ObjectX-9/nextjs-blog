import { create } from 'zustand'
import type { ISite } from '@/app/model/site'
import { request } from '@/utils/request'

type SiteResponse = { success: boolean; site: (ISite & { _id?: string }) | null; error?: string }
type SiteCountResponse = { success: boolean; site: ISite | Partial<Pick<ISite, 'visitCount' | 'likeCount'>> | null }
let pendingSite: Promise<SiteResponse> | undefined

export function fetchSiteData(): Promise<SiteResponse> {
  pendingSite ??= request.get<SiteResponse>('site', {}, { headers: { 'Cache-Control': 'no-cache' } })
    .then(response => response.data)
    .finally(() => { pendingSite = undefined })
  return pendingSite
}

interface SiteStore {
  site: ISite | null
  loading: boolean
  error: string | null
  fetchSite: () => Promise<void>
  updateVisitCount: () => Promise<void>
  updateLikeCount: () => Promise<void>
}

export const useSiteStore = create<SiteStore>((set, get) => {
  const updateCount = async (type: 'visit' | 'like') => {
    const countsOnly = get().site !== null
    const field = type === 'visit' ? 'visitCount' : 'likeCount'
    try {
      const response = await request.patch<SiteCountResponse>('site', {
        type,
        ...(countsOnly && { view: 'counts' }),
      })
      const { success, site: updated } = response.data
      if (!success || !updated) return

      if (!get().site && 'author' in updated) {
        set({ site: updated })
      } else {
        const count = updated[field]
        if (typeof count === 'number') {
          set((state) => state.site ? { site: { ...state.site, [field]: count } } : state)
        }
      }
    } catch (error) {
      console.error(type === 'visit' ? '更新访问量失败:' : '更新点赞数失败:', error)
    }
  }

  return {
    site: null,
    loading: false,
    error: null,

    fetchSite: async () => {
      try {
        set({ loading: true, error: null })
        const data = await fetchSiteData()
        if (data.success) {
          set({ site: data.site })
        } else {
          set({ error: data.error || '获取站点信息失败' })
        }
      } catch (error) {
        set({ error: '获取站点信息失败' })
      } finally {
        set({ loading: false })
      }
    },

    updateVisitCount: () => updateCount('visit'),
    updateLikeCount: () => updateCount('like'),
  }
})
