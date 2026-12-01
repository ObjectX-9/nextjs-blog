import type { ITimelineEvent, TimelineEditorSettings } from "@/app/model/timeline";
import { ApiErrors, errorResponse, successResponse, withErrorHandler } from "../../data";
import { timelineDb } from "@/utils/db-instances";
import { parseRequestBody, RequestValidator } from "@/utils/api-helpers";
import { verifyAdmin } from "@/utils/auth";

export const GET = withErrorHandler<[Request, { params: { id: string } }], { event: ITimelineEvent }>(
    async (request: Request, { params }: { params: { id: string } }) => {
        const { id } = params;
        RequestValidator.validateRequired({ id }, ['id']);

        const event = await timelineDb.findOne({ _id: id });

        if (!event) {
            return errorResponse(ApiErrors.NOT_FOUND('时间轴事件未找到'));
        }

        // 检查权限：如果事件仅管理员可见，需要验证管理员身份
        if (event.isAdminOnly) {
            const isAdmin = await verifyAdmin();
            if (!isAdmin) {
                return errorResponse(ApiErrors.NOT_FOUND('时间轴事件未找到'));
            }
        }

        return successResponse({ event });
    }
);

export const PATCH = withErrorHandler<[Request, { params: { id: string } }], null>(
    async (request, { params: { id } }) => {
        if (!await verifyAdmin()) return errorResponse(ApiErrors.UNAUTHORIZED('需要管理员权限'));

        RequestValidator.validateObjectIds({ id }, ['id']);
        const { title, description, isAdminOnly, ossPath } = await parseRequestBody<TimelineEditorSettings & { ossPath: string }>(request);
        if (typeof title !== 'string' || !title.trim() || typeof description !== 'string' || !description.trim()
            || typeof ossPath !== 'string' || !ossPath || typeof isAdminOnly !== 'boolean') {
            return errorResponse(ApiErrors.VALIDATION_ERROR('时间轴正文设置无效'));
        }

        const result = await timelineDb.updateById(id, {
            $set: { title, description, isAdminOnly, ossPath, updatedAt: new Date().toISOString() },
        });
        if (!result.matchedCount) return errorResponse(ApiErrors.NOT_FOUND('时间轴事件未找到'));

        return successResponse(null, '时间轴正文保存成功');
    }
);
