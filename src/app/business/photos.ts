import { request } from "@/utils/request";
import type { IPhoto, PhotoGridPage, PhotoTablePage } from "../model/photo";

export const ALBUM_PAGE_SIZE = 30;

function photoGridParams(page: number, limit: number, query: string, cursor?: Pick<IPhoto, '_id' | 'date'>) {
    const afterId = cursor?._id;
    const afterDate = cursor?.date;
    return {
        view: 'grid',
        fields: 'album',
        page,
        limit,
        q: query || undefined,
        includeTotal: page > 1 ? 'false' : undefined,
        ...(afterDate && afterId && /^[\da-f]{24}$/i.test(afterId) ? { afterDate, afterId } : {}),
    };
}

class PhotosBusiness {
    peekPhotoGrid(limit: number, query: string): PhotoGridPage | undefined {
        return request.peekCached<PhotoGridPage>('photos', photoGridParams(1, limit, query))?.data;
    }

    async getPhotoGrid(page: number, limit: number, query: string, signal?: AbortSignal, cursor?: Pick<IPhoto, '_id' | 'date'>): Promise<PhotoGridPage> {
        const params = photoGridParams(page, limit, query, cursor);
        const response = await request.getCached<PhotoGridPage>('photos', params, { signal });
        return response.data;
    }

    async getPhotoAnalysis(id: string, updatedAt: string | undefined, signal: AbortSignal): Promise<IPhoto['imageAnalysis'] | null> {
        const response = await request.getCached<{ imageAnalysis: IPhoto['imageAnalysis'] | null }>(
            'photos', { id, updatedAt }, { signal },
        );
        return response.data.imageAnalysis;
    }

    async getPhotoTable(page: number, limit: number, signal: AbortSignal): Promise<PhotoTablePage> {
        const response = await request.get<PhotoTablePage>('photos', { view: 'table', page, limit }, { signal });
        return response.data;
    }

    async getPhotoDetails(id: string, signal: AbortSignal): Promise<IPhoto> {
        const response = await request.get<{ photo: IPhoto }>('photos', { id, view: 'detail' }, { signal });
        return response.data.photo;
    }

    async createPhoto(photo: Omit<IPhoto, '_id' | 'createdAt' | 'updatedAt'>): Promise<IPhoto> {
        const response = await request.post<{ photo: IPhoto }>('photos', photo);
        return response.data.photo;
    }

    async updatePhoto(photo: IPhoto): Promise<IPhoto> {
        const response = await request.put<{ photo: IPhoto }>('photos', photo);
        return response.data.photo;
    }

    async deletePhoto(id: string): Promise<IPhoto> {
        const response = await request.delete<{ photo: IPhoto }>(`photos?id=${id}`);
        return response.data.photo;
    }
}

export const photosBusiness = new PhotosBusiness(); 
