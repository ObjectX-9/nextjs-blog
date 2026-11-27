import { ObjectId } from "mongodb";
import {
  ApiErrors,
  successResponse,
  withErrorHandler
} from "@/app/api/data";
import { articleDb } from "@/utils/db-instances";

export const POST = withErrorHandler<[Request, { params: { id: string } }], { likes: number }>(async (
  request: Request,
  { params }: { params: { id: string } }
) => {
  const collection = await articleDb.getRawCollection();
  const article = await collection.findOneAndUpdate(
    { _id: new ObjectId(params.id) },
    { $inc: { likes: 1 } },
    { returnDocument: "after", projection: { _id: 0, likes: 1 } }
  );

  if (!article) {
    throw ApiErrors.ARTICLE_NOT_FOUND();
  }

  return successResponse<{ likes: number }>({
    likes: article.likes
  }, '点赞成功');
});
