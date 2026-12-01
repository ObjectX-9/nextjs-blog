import type { IPhoto, PhotoGridPage, PhotoTablePage } from "@/app/model/photo";
import { ObjectId } from "mongodb";
import { revalidateTag, unstable_cache } from "next/cache";
import { ApiErrors, errorResponse, successResponse, withErrorHandler } from "../data";
import { photoDb } from "@/utils/db-instances";
import { createApiParams, parseRequestBody, RequestValidator } from "@/utils/api-helpers";

const albumCountTag = "album-photo-count";
const albumFirstPageTag = "album-first-page";
const defaultGridLimit = 30;
const getAlbumCount = unstable_cache(async () => {
  const collection = await photoDb.getRawCollection();
  return collection.countDocuments({}, { hint: "_id_" });
}, [albumCountTag], { revalidate: 30, tags: [albumCountTag] });

// 相册网格和预览实际读取的字段，完整 EXIF 仍由原有列表接口提供。
const albumGridProjection = {
  src: 1,
  width: 1,
  height: 1,
  title: 1,
  location: 1,
  date: 1,
  updatedAt: 1,
  'exif.FileName': 1,
  'exif.DateTimeOriginal': 1,
  'exif.ColorSpace': 1,
  'exif.Make': 1,
  'exif.Model': 1,
  'exif.CanonFirmwareVersion': 1,
  'exif.CameraType': 1,
  'exif.LensModel': 1,
  'exif.Flash': 1,
  'exif.FocalLength': 1,
  'exif.Aperture': 1,
  'exif.ShutterSpeed': 1,
  'exif.ISO': 1,
  'exif.Software': 1,
  'exif.PictureStyle': 1,
  'exif.Clarity': 1,
  'exif.Sharpness': 1,
  'exif.UnsharpMaskFineness': 1,
  'exif.UnsharpMaskThreshold': 1,
  'exif.Contrast': 1,
  'exif.Saturation': 1,
  'exif.ColorTone': 1,
  'exif.ExposureProgram': 1,
  'exif.MeteringMode': 1,
  'exif.ExposureCompensation': 1,
  'exif.WhiteBalance': 1,
  'exif.ColorTemperature': 1,
};

const getAlbumFirstPage = unstable_cache(() => photoDb.find({}, {
  limit: defaultGridLimit + 1,
  sort: { date: -1, _id: -1 },
  projection: albumGridProjection,
}), [albumFirstPageTag], { revalidate: 30, tags: [albumFirstPageTag] });

export const GET = withErrorHandler<[Request], { photos: IPhoto[] } | { photo: IPhoto } | { imageAnalysis: IPhoto['imageAnalysis'] | null } | PhotoTablePage | PhotoGridPage>(async (request) => {
  const params = createApiParams(request);
  const view = params.getString('view');
  const id = params.getObjectId('id');
  if (id) {
    if (view === 'detail') {
      const photo = await photoDb.findOne({ _id: id }, { projection: { imageAnalysis: 0 } });
      if (!photo) throw ApiErrors.NOT_FOUND('Photo not found');
      return successResponse({ photo });
    }
    const photo = await photoDb.findOne({ _id: id }, { projection: { imageAnalysis: 1 } });
    if (!photo) throw ApiErrors.NOT_FOUND('Photo not found');
    return successResponse({ imageAnalysis: photo.imageAnalysis ?? null });
  }

  const pagedGrid = view === 'grid' && Boolean(params.getString('page') || params.getString('limit') || params.getString('q'));
  if (view === 'table' || pagedGrid) {
    const { page, limit } = params.getPagination(1, pagedGrid ? defaultGridLimit : 20);
    if (!Number.isSafeInteger((page - 1) * limit) || page < 1 || limit < 1 || limit > 100) {
      throw ApiErrors.BAD_REQUEST('分页参数无效');
    }

    if (pagedGrid) {
      const keyword = params.getString('q')?.trim() || '';
      if (keyword.length > 200) throw ApiErrors.BAD_REQUEST('搜索关键词过长');

      const match = { $regex: keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
      const filter = keyword ? { $or: [{ title: match }, { location: match }] } : {};
      const albumFields = params.getString('fields') === 'album';
      const projection = albumFields ? albumGridProjection : { imageAnalysis: 0 };
      const includeTotal = page === 1 || params.getString('includeTotal') !== 'false';
      let cursorFilter = null;
      if (!includeTotal) {
        const afterDate = params.getString('afterDate');
        const afterId = params.getString('afterId');
        if ((afterDate || afterId) && (!afterDate || !afterId || !ObjectId.isValid(afterId))) {
          throw ApiErrors.BAD_REQUEST('相册分页游标无效');
        }
        cursorFilter = afterDate && afterId ? {
          $or: [
            { date: { $lt: afterDate } },
            { date: afterDate, _id: { $lt: new ObjectId(afterId) } },
          ],
        } : null;
      }

      const countPhotos = () => keyword
        ? photoDb.getRawCollection().then((collection) => collection.countDocuments(filter))
        : getAlbumCount();
      const [items, total] = keyword && page === 1 && albumFields
        ? await photoDb.aggregate<{ items: IPhoto[]; totals: { count: number }[] }>([
          { $match: filter },
          { $project: albumGridProjection },
          { $facet: {
            items: [{ $sort: { date: -1, _id: -1 } }, { $limit: limit + 1 }],
            totals: [{ $count: 'count' }],
          } },
        ]).then(([result]) => [result?.items ?? [], result?.totals[0]?.count ?? 0] as const)
        : await Promise.all([
          !keyword && page === 1 && albumFields && limit === defaultGridLimit
            ? getAlbumFirstPage()
            : photoDb.find(cursorFilter ? { $and: [filter, cursorFilter] } : filter, {
              skip: cursorFilter ? 0 : (page - 1) * limit,
              limit: limit + 1,
              sort: { date: -1, _id: -1 },
              projection,
            }),
          includeTotal ? countPhotos() : undefined,
        ]);
      const hasMore = items.length > limit;
      const pagination = total === undefined
        ? { hasMore }
        : { page, limit, total, totalPages: Math.ceil(total / limit), hasMore };
      return successResponse<PhotoGridPage>({
        items: items.slice(0, limit),
        pagination,
      });
    }

    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      photoDb.find({}, {
        skip,
        limit,
        sort: { date: -1, _id: -1 },
        projection: {
          src: 1, width: 1, height: 1, title: 1, location: 1, date: 1, updatedAt: 1,
          'exif.Make': 1, 'exif.Model': 1, 'exif.FocalLength': 1,
          'exif.Aperture': 1, 'exif.ShutterSpeed': 1, 'exif.ISO': 1,
          'imageAnalysis.toneAnalysis.type': 1,
          'imageAnalysis.toneAnalysis.confidence': 1,
          'imageAnalysis.toneAnalysis.notation': 1,
        },
      }),
      getAlbumCount(),
    ]);
    const pagination = { page, limit, total, totalPages: Math.ceil(total / limit), hasMore: skip + items.length < total };
    return successResponse<PhotoTablePage>({
      items: items.map(({ imageAnalysis, ...photo }) => ({ ...photo, toneSummary: imageAnalysis?.toneAnalysis })),
      pagination,
    });
  }

  const photos = await photoDb.find({}, {
    sort: { date: -1 },
    projection: view === 'grid' ? { imageAnalysis: 0 } : undefined,
  });
  return successResponse({ photos });
});

export const POST = withErrorHandler<[Request], { photo: IPhoto }>(async (request: Request) => {
  const data = await parseRequestBody<IPhoto>(request);
  RequestValidator.validateRequired(data, ['src', 'width', 'height', 'title', 'location', 'date']);

  const photo = {
    src: data.src,
    width: data.width,
    height: data.height,
    title: data.title,
    location: data.location,
    date: data.date,
    ...(data.exif && { exif: data.exif }),
    ...(data.imageAnalysis && { imageAnalysis: data.imageAnalysis }),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const result = await photoDb.insertOne(photo);
  revalidateTag(albumCountTag);
  revalidateTag(albumFirstPageTag);

  return successResponse({ photo: result });
});

export const PUT = withErrorHandler<[Request], { photo: IPhoto }>(async (request: Request) => {
  const data = await parseRequestBody<IPhoto>(request);
  RequestValidator.validateRequired(data, ['_id', 'src', 'width', 'height', 'title', 'location', 'date']);

  const updateData = {
    ...(data.src && { src: data.src }),
    ...(data.width && { width: data.width }),
    ...(data.height && { height: data.height }),
    ...(data.title && { title: data.title }),
    ...(data.location && { location: data.location }),
    ...(data.date && { date: data.date }),
    ...(data.exif && { exif: data.exif }),
    ...(data.imageAnalysis && { imageAnalysis: data.imageAnalysis }),
    updatedAt: new Date().toISOString(),
  };

  const result = await photoDb.updateOne({ _id: data._id }, { $set: updateData });

  if (result.matchedCount > 0) {
    revalidateTag(albumFirstPageTag);
    return successResponse({ photo: result });
  }

  return errorResponse(ApiErrors.NOT_FOUND('Photo not found'));
});

export const DELETE = withErrorHandler<[Request], { photo: IPhoto }>(async (request: Request) => {
  const apiParams = createApiParams(request);
  const id = apiParams.getString("id");

  RequestValidator.validateRequired({ id }, ['id']);

  const result = await photoDb.deleteOne({ _id: id });

  if (result.deletedCount > 0) {
    revalidateTag(albumCountTag);
    revalidateTag(albumFirstPageTag);
    return successResponse({ photo: result });
  }

  return errorResponse(ApiErrors.NOT_FOUND('Photo not found'));
});
