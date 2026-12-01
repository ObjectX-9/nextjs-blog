import { request } from "@/utils/request";
import type { ITimelineEvent, TimelineEditorSettings } from "../model/timeline";

interface TimelineResponse {
    events: ITimelineEvent[];
    pagination?: {
        total: number;
        page: number;
        limit: number;
        totalPages: number;
    };
}

class TimelinesBusiness {
    async getTimelineEvents(params?: { page?: number; limit?: number }, signal?: AbortSignal): Promise<ITimelineEvent[]> {
        const response = await request.getCached<TimelineResponse>('timelines', { ...params, view: 'list', fields: 'timeline' }, { signal });
        return response.data.events;
    }

    async getTimelineEventsWithPagination(params?: { page?: number; limit?: number }, signal?: AbortSignal): Promise<TimelineResponse> {
        const response = await request.get<TimelineResponse>('timelines', params, { signal });
        return response.data;
    }

    async getTimelineEvent(id: string, signal?: AbortSignal): Promise<ITimelineEvent> {
        const response = await request.get<{ event: ITimelineEvent }>(`timelines/${id}`, undefined, { signal });
        return response.data.event;
    }

    async createTimelineEvent(event: Omit<ITimelineEvent, '_id' | 'createdAt' | 'updatedAt'>): Promise<ITimelineEvent> {
        const response = await request.post<{ event: ITimelineEvent }>('timelines', event);
        return response.data.event;
    }

    async createTimelineEvents(events: Omit<ITimelineEvent, '_id' | 'createdAt' | 'updatedAt'>[]): Promise<{ insertedCount: number }> {
        const response = await request.post<{ insertedCount: number }>('timelines', { events });
        return response.data;
    }

    async updateTimelineEvent(event: ITimelineEvent): Promise<ITimelineEvent> {
        const response = await request.put<{ event: ITimelineEvent }>('timelines', event);
        return response.data.event;
    }

    async updateTimelineContent(id: string, settings: TimelineEditorSettings & { ossPath: string }): Promise<void> {
        await request.patch(`timelines/${id}`, settings);
    }

    async deleteTimelineEvent(id: string): Promise<ITimelineEvent> {
        const response = await request.delete<{ event: ITimelineEvent }>(`timelines?id=${id}`);
        return response.data.event;
    }
}

export const timelinesBusiness = new TimelinesBusiness(); 
