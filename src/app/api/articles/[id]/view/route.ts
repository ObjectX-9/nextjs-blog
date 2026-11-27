import { ObjectId } from "mongodb";
import {
  ApiErrors,
  successResponse,
  withErrorHandler
} from "@/app/api/data";
import { articleDb } from "@/utils/db-instances";

export const POST = withErrorHandler<[Request, { params: { id: string } }], { views: number }>(async (
  request: Request,
  { params }: { params: { id: string } }
) => {
  const collection = await articleDb.getRawCollection();
  const article = await collection.findOneAndUpdate(
    { _id: new ObjectId(params.id) },
    { $inc: { views: 1 } },
    { returnDocument: "after", projection: { _id: 0, views: 1 } }
  );

  if (!article) {
    throw ApiErrors.ARTICLE_NOT_FOUND();
  }

  return successResponse<{ views: number }>({
    views: article.views
  }, '更新浏览量成功');
});
