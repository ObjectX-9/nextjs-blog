import { ObjectId } from "mongodb";
import { ApiErrors, successResponse, withErrorHandler } from "@/app/api/data";
import { parseRequestBody } from "@/utils/api-helpers";
import { inspirationDb } from "@/utils/db-instances";

// 更新点赞数和浏览量
export const POST = withErrorHandler<[Request, { params: { id: string } }], { likes?: number; views?: number }>(async (
  request: Request,
  { params }: { params: { id: string } }
) => {
  const inspirationId = params.id;

  // 从请求体获取 action
  const { action } = await parseRequestBody(request);

  if (!["like", "view"].includes(action)) {
    throw ApiErrors.BAD_REQUEST("Invalid action. Use 'like' or 'view'");
  }

  const updateField = action === "like" ? "likes" : "views";
  const collection = await inspirationDb.getRawCollection();
  const inspiration = await collection.findOneAndUpdate(
    { _id: new ObjectId(inspirationId) },
    { $inc: { [updateField]: 1 } },
    { returnDocument: "after", projection: { _id: 0, [updateField]: 1 } }
  );

  if (!inspiration) {
    throw ApiErrors.NOT_FOUND("灵感笔记不存在");
  }

  return successResponse({
    [updateField]: inspiration[updateField],
  }, `更新${action === "like" ? "点赞" : "浏览"}数成功`);
});
