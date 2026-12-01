import { request } from "@/utils/request";
import { IProjectRequirements, ProjectRequirementsStatus, ProjectRequirementsType, type ProjectRequirementsStats } from "../model/types/project-requirements";
import type { ProjectRequirementEditorMetadata, ProjectRequirementOption } from "../model/types/project-requirements";

interface GetProjectRequirementsParams {
  type?: ProjectRequirementsType;
  status?: ProjectRequirementsStatus;
  difficultyLevel?: number;
  dateRange?: {
    start?: Date;
    end?: Date;
  };
}

class ProjectRequirementsBusiness {
  async getProjectRequirementOptions(signal: AbortSignal): Promise<ProjectRequirementOption[]> {
    const { data } = await request.get<{ projectRequirements: ProjectRequirementOption[] }>(
      'project-requirements', { view: 'options' }, { signal },
    );
    return data.projectRequirements;
  }

  /**
   * 获取项目需求列表
   */
  async getProjectRequirements(params?: GetProjectRequirementsParams, signal?: AbortSignal): Promise<IProjectRequirements[]> {
    const queryParams: Record<string, string> = {};

    if (params?.type) {
      queryParams.type = params.type;
    }

    if (params?.status) {
      queryParams.status = params.status;
    }

    if (params?.difficultyLevel) {
      queryParams.difficultyLevel = params.difficultyLevel.toString();
    }

    const response = await request.get<{ projectRequirements: IProjectRequirements[] }>('project-requirements', queryParams, { signal });

    let projectRequirements = response.data.projectRequirements;

    // 客户端过滤（API 不支持的复杂筛选）
    if (params?.dateRange) {
      projectRequirements = projectRequirements.filter(req => {
        if (!req.startDate) return false;
        const startDate = new Date(req.startDate);
        const { start, end } = params.dateRange!;

        if (start && startDate < start) return false;
        if (end && startDate > end) return false;
        return true;
      });
    }

    return projectRequirements;
  }

  /**
   * 获取单个项目需求
   */
  async getProjectRequirement(id: string): Promise<IProjectRequirements> {
    const response = await request.get<{ projectRequirement: IProjectRequirements }>(`project-requirements/${id}`);
    return response.data.projectRequirement;
  }

  async getEditorMetadata(id: string, signal: AbortSignal): Promise<ProjectRequirementEditorMetadata> {
    const { data } = await request.get<{ projectRequirement: ProjectRequirementEditorMetadata }>(
      `project-requirements/${id}`, { view: 'editor' }, { signal },
    );
    return data.projectRequirement;
  }

  /**
   * 创建新项目需求
   */
  async createProjectRequirement(projectRequirement: Omit<IProjectRequirements, '_id' | 'createdAt' | 'updatedAt'>): Promise<IProjectRequirements> {
    const response = await request.post<{ projectRequirement: IProjectRequirements }>('project-requirements', projectRequirement);
    return response.data.projectRequirement;
  }

  /**
   * 更新项目需求
   */
  async updateProjectRequirement(id: string, projectRequirement: Partial<IProjectRequirements>): Promise<IProjectRequirements> {
    const response = await request.put<{ projectRequirement: IProjectRequirements }>(`project-requirements/${id}`, { _id: id, ...projectRequirement });
    return response.data.projectRequirement;
  }

  /**
   * 删除项目需求
   */
  async deleteProjectRequirement(id: string): Promise<void> {
    await request.delete<{ message: string }>(`project-requirements/${id}`);
  }

  /**
   * 搜索项目需求
   */
  async searchProjectRequirements(keyword: string, type?: ProjectRequirementsType): Promise<IProjectRequirements[]> {
    const params: GetProjectRequirementsParams = {};
    if (type) {
      params.type = type;
    }

    const allRequirements = await this.getProjectRequirements(params);

    if (!keyword.trim()) {
      return allRequirements;
    }

    const lowerKeyword = keyword.toLowerCase();
    return allRequirements.filter(req =>
      req.title.toLowerCase().includes(lowerKeyword) ||
      req.description.toLowerCase().includes(lowerKeyword) ||
      (req.difficulty && req.difficulty.toLowerCase().includes(lowerKeyword))
    );
  }

  /**
   * 获取项目需求统计信息
   */
  async getProjectRequirementsStats(type?: ProjectRequirementsType): Promise<ProjectRequirementsStats> {
    const response = await request.get<{ stats: ProjectRequirementsStats }>('project-requirements', { type, view: 'stats' });
    return response.data.stats;
  }

  /**
   * 快速创建项目需求
   */
  async quickCreateProjectRequirement(title: string, description: string, type: ProjectRequirementsType): Promise<IProjectRequirements> {
    return this.createProjectRequirement({
      title,
      description,
      status: ProjectRequirementsStatus.TODO,
      type,
      difficultyLevel: 2,
      color: '#3B82F6',
    });
  }

  /**
   * 标记项目需求为完成
   */
  async completeProjectRequirement(id: string): Promise<IProjectRequirements> {
    return this.updateProjectRequirement(id, { status: ProjectRequirementsStatus.COMPLETED });
  }

  /**
   * 开始项目需求
   */
  async startProjectRequirement(id: string): Promise<IProjectRequirements> {
    return this.updateProjectRequirement(id, { status: ProjectRequirementsStatus.IN_PROGRESS });
  }
}

export const projectRequirementsBusiness = new ProjectRequirementsBusiness(); 
