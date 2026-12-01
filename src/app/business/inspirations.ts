import { request } from "@/utils/request";
import { IInspiration, IInspirationCreate, PaginatedInspirations } from "../model/inspiration";
import type { InspirationAdminPage, InspirationFeedPage } from "../model/inspiration";

const INSPIRATION_FEED_PAGE_SIZE = 10;
const feedPageParams = (page: number) => ({ page, limit: INSPIRATION_FEED_PAGE_SIZE, view: 'feed' });

class Inspirations {
    peekFirstFeedPage(): InspirationFeedPage | undefined {
        return request.peekCached<InspirationFeedPage>('inspirations', feedPageParams(1))?.data;
    }

    async getFeedPage(page: number, signal?: AbortSignal): Promise<InspirationFeedPage> {
        const params = feedPageParams(page);
        // 首批可复用导航预取，页面发起的请求可在离开时取消。
        const response = page === 1
            ? await request.getCached<InspirationFeedPage>('inspirations', params, { signal })
            : await request.get<InspirationFeedPage>('inspirations', params, { signal });
        return response.data;
    }

    async getInspirations(page: number = 1, limit: number = 10, signal?: AbortSignal): Promise<PaginatedInspirations> {
        const response = await request.get<PaginatedInspirations>('inspirations', { page, limit }, { signal });
        return response.data;
    }

    async getAdminCards(page: number, limit: number, signal: AbortSignal): Promise<InspirationAdminPage> {
        const response = await request.get<InspirationAdminPage>('inspirations', { view: 'admin-card', page, limit }, { signal });
        return response.data;
    }

    async getInspiration(id: string): Promise<IInspiration> {
        const response = await request.get<{ inspiration: IInspiration }>(`inspirations/${id}`);
        return response.data.inspiration;
    }

    async createInspiration(inspiration: IInspirationCreate): Promise<IInspiration> {
        const response = await request.post<IInspiration>('inspirations', inspiration);
        return response.data;
    }

    async updateInspiration(id: string, inspiration: IInspiration): Promise<IInspiration> {
        const response = await request.put<IInspiration>(`inspirations?id=${id}`, inspiration);
        return response.data;
    }

    async deleteInspiration(id: string): Promise<IInspiration> {
        const response = await request.delete<IInspiration>(`inspirations?id=${id}`);
        return response.data;
    }

    async getInspirationCount(): Promise<number> {
        const response = await request.get<{ count: number }>('inspirations/count');
        return response.data.count;
    }

    async updateInspirationStats(id: string, action: "like" | "view"): Promise<IInspiration> {
        const response = await request.post<IInspiration>(`inspirations/${id}/stats`, { action });
        return response.data;
    }
}

export const inspirationsBusiness = new Inspirations();
