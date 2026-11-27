import { request } from "@/utils/request";
import { ITodo, TodoStatus } from "../model/types/todo";
import type { ProjectTodoStats } from "../model/types/todo";

interface GetTodosParams {
  projectId?: string;
  status?: TodoStatus;
  includeSubTasks?: boolean;
  priority?: number;
  dueDateRange?: {
    start?: Date;
    end?: Date;
  };
}

interface TodoStats {
  total: number;
  byStatus: Record<TodoStatus, number>;
  byPriority: Record<number, number>;
  overdue: number;
  dueToday: number;
  dueSoon: number; // 7天内到期
  completed: number;
  completionRate: number;
}

class TodosBusiness {
  /**
   * 获取 Todo 列表
   */
  async getTodos(params?: GetTodosParams, signal?: AbortSignal): Promise<ITodo[]> {
    const queryParams: Record<string, string> = {};

    if (params?.projectId) {
      queryParams.projectId = params.projectId;
    }

    if (params?.status) {
      queryParams.status = params.status;
    }

    if (params?.includeSubTasks) {
      queryParams.includeSubTasks = 'true';
    }

    const response = await request.get<{ todos: ITodo[] }>('todos', queryParams, { signal });

    let todos = response.data.todos;

    // 客户端过滤（API 不支持的复杂筛选）
    if (params?.priority) {
      todos = todos.filter(todo => todo.priority === params.priority);
    }

    if (params?.dueDateRange) {
      todos = todos.filter(todo => {
        if (!todo.dueDate) return false;
        const dueDate = new Date(todo.dueDate);
        const { start, end } = params.dueDateRange!;

        if (start && dueDate < start) return false;
        if (end && dueDate > end) return false;
        return true;
      });
    }

    return todos;
  }

  /**
   * 获取单个 Todo
   */
  async getTodo(id: string): Promise<ITodo> {
    const response = await request.get<{ todo: ITodo }>(`todos/${id}`);
    return response.data.todo;
  }

  /**
   * 创建新 Todo
   */
  async createTodo(todo: Omit<ITodo, '_id' | 'createdAt' | 'updatedAt'>): Promise<ITodo> {
    const response = await request.post<{ todo: ITodo }>('todos', todo);
    return response.data.todo;
  }

  /**
   * 更新 Todo
   */
  async updateTodo(id: string, todo: Partial<ITodo>): Promise<ITodo> {
    const response = await request.put<{ todo: ITodo }>(`todos/${id}`, { _id: id, ...todo });
    return response.data.todo;
  }

  /**
   * 删除 Todo
   */
  async deleteTodo(id: string): Promise<void> {
    await request.delete<{ message: string }>(`todos/${id}`);
  }

  /**
   * 获取子任务列表
   */
  async getSubTasks(parentId: string): Promise<ITodo[]> {
    const response = await request.get<{ subTasks: ITodo[] }>(`todos/${parentId}/subtasks`);
    return response.data.subTasks;
  }

  /**
   * 为任务添加子任务
   */
  async addSubTask(parentId: string, subTask: Omit<ITodo, '_id' | 'createdAt' | 'updatedAt' | 'projectId'>): Promise<ITodo> {
    const response = await request.post<{ subTask: ITodo }>(`todos/${parentId}/subtasks`, subTask);
    return response.data.subTask;
  }

  /**
   * 删除子任务
   */
  async removeSubTask(parentId: string, subTaskId: string): Promise<void> {
    await request.delete<{ message: string }>(`todos/${parentId}/subtasks?subTaskId=${subTaskId}`);
  }

  /**
   * 批量更新 Todo 状态
   */
  async batchUpdateStatus(todoIds: string[], status: TodoStatus): Promise<ITodo[]> {
    const updatedTodos: ITodo[] = [];

    for (const id of todoIds) {
      try {
        const updatedTodo = await this.updateTodo(id, { status });
        updatedTodos.push(updatedTodo);
      } catch (error) {
        console.error(`Failed to update todo ${id}:`, error);
      }
    }

    return updatedTodos;
  }

  /**
   * 批量删除 Todo
   */
  async batchDeleteTodos(todoIds: string[]): Promise<{ success: string[]; failed: string[] }> {
    const success: string[] = [];
    const failed: string[] = [];

    for (const id of todoIds) {
      try {
        await this.deleteTodo(id);
        success.push(id);
      } catch (error) {
        console.error(`Failed to delete todo ${id}:`, error);
        failed.push(id);
      }
    }

    return { success, failed };
  }

  /**
   * 搜索 Todo
   */
  async searchTodos(keyword: string, projectId?: string): Promise<ITodo[]> {
    const params: GetTodosParams = { includeSubTasks: true };
    if (projectId) {
      params.projectId = projectId;
    }

    const allTodos = await this.getTodos(params);

    if (!keyword.trim()) {
      return allTodos;
    }

    const lowerKeyword = keyword.toLowerCase();
    return allTodos.filter(todo =>
      todo.title.toLowerCase().includes(lowerKeyword) ||
      todo.description.toLowerCase().includes(lowerKeyword)
    );
  }

  /**
   * 获取项目的 Todo 列表
   */
  async getProjectTodos(projectId: string, includeSubTasks = false): Promise<ITodo[]> {
    return this.getTodos({ projectId, includeSubTasks });
  }

  /**
   * 获取今日待办所需的分组。
   */
  async getDailyTodos(signal: AbortSignal) {
    const now = new Date();
    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);
    const tomorrow = new Date(todayStart);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const weekLater = new Date(now);
    weekLater.setDate(weekLater.getDate() + 7);

    const response = await request.get<{ todos: ITodo[] }>(
      'todos', { view: 'daily', dueBefore: weekLater.toISOString() }, { signal },
    );
    const today: ITodo[] = [];
    const overdue: ITodo[] = [];
    const upcoming: ITodo[] = [];
    for (const todo of response.data.todos) {
      if (!todo.dueDate) continue;
      const due = new Date(todo.dueDate);
      if (due >= todayStart && due < tomorrow) today.push(todo);
      if (todo.status === TodoStatus.COMPLETED || todo.status === TodoStatus.CANCELLED) continue;
      if (due < now) overdue.push(todo);
      if (due >= now && due <= weekLater) upcoming.push(todo);
    }
    return { today, overdue, upcoming };
  }

  /**
   * 获取逾期的 Todo
   */
  async getOverdueTodos(projectId?: string): Promise<ITodo[]> {
    const params: GetTodosParams = { includeSubTasks: false };
    if (projectId) {
      params.projectId = projectId;
    }

    const todos = await this.getTodos(params);
    const now = new Date();

    return todos.filter(todo =>
      todo.dueDate &&
      new Date(todo.dueDate) < now &&
      todo.status !== TodoStatus.COMPLETED &&
      todo.status !== TodoStatus.CANCELLED
    );
  }

  /**
   * 获取今天到期的 Todo
   */
  async getTodayDueTodos(projectId?: string): Promise<ITodo[]> {
    const params: GetTodosParams = { includeSubTasks: false };
    if (projectId) {
      params.projectId = projectId;
    }

    const todos = await this.getTodos(params);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    return todos.filter(todo => {
      if (!todo.dueDate) return false;
      const dueDate = new Date(todo.dueDate);
      return dueDate >= today && dueDate < tomorrow;
    });
  }

  /**
   * 获取即将到期的 Todo（7天内）
   */
  async getUpcomingTodos(projectId?: string, days = 7): Promise<ITodo[]> {
    const params: GetTodosParams = { includeSubTasks: false };
    if (projectId) {
      params.projectId = projectId;
    }

    const todos = await this.getTodos(params);
    const now = new Date();
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + days);

    return todos.filter(todo => {
      if (!todo.dueDate) return false;
      const dueDate = new Date(todo.dueDate);
      return dueDate >= now && dueDate <= futureDate &&
        todo.status !== TodoStatus.COMPLETED &&
        todo.status !== TodoStatus.CANCELLED;
    });
  }

  /**
   * 获取 Todo 统计信息
   */
  async getTodoStats(projectId?: string): Promise<TodoStats> {
    const response = await request.get<{ todos: Pick<ITodo, 'status' | 'priority' | 'dueDate'>[] }>(
      'todos', { projectId, view: 'stats' },
    );
    const { todos } = response.data;

    const stats: TodoStats = {
      total: todos.length,
      byStatus: {
        [TodoStatus.TODO]: 0,
        [TodoStatus.IN_PROGRESS]: 0,
        [TodoStatus.COMPLETED]: 0,
        [TodoStatus.DELAYED]: 0,
        [TodoStatus.CANCELLED]: 0,
        [TodoStatus.DELETED]: 0,
        [TodoStatus.ARCHIVED]: 0,
      },
      byPriority: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
      overdue: 0,
      dueToday: 0,
      dueSoon: 0,
      completed: 0,
      completionRate: 0,
    };

    const now = new Date();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const weekLater = new Date();
    weekLater.setDate(weekLater.getDate() + 7);

    todos.forEach(todo => {
      // 状态统计
      stats.byStatus[todo.status]++;

      // 优先级统计
      const priority = todo.priority || 3;
      stats.byPriority[priority]++;

      // 日期相关统计
      if (todo.dueDate) {
        const dueDate = new Date(todo.dueDate);

        // 逾期
        if (dueDate < now && todo.status !== TodoStatus.COMPLETED && todo.status !== TodoStatus.CANCELLED) {
          stats.overdue++;
        }

        // 今天到期
        if (dueDate >= today && dueDate < tomorrow) {
          stats.dueToday++;
        }

        // 即将到期（7天内）
        if (dueDate >= now && dueDate <= weekLater &&
          todo.status !== TodoStatus.COMPLETED && todo.status !== TodoStatus.CANCELLED) {
          stats.dueSoon++;
        }
      }
    });

    stats.completed = stats.byStatus[TodoStatus.COMPLETED];
    stats.completionRate = stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0;

    return stats;
  }

  /**
   * 获取所有项目的 Todo 统计
   */
  async getProjectsStats(): Promise<ProjectTodoStats[]> {
    const response = await request.get<{ projects: ProjectTodoStats[] }>('todos', { view: 'project-stats' });
    return response.data.projects;
  }

  /**
   * 快速创建 Todo（使用默认值）
   */
  async quickCreateTodo(title: string, projectId: string, description = '', priority = 3): Promise<ITodo> {
    return this.createTodo({
      title,
      description,
      status: TodoStatus.TODO,
      projectId,
      priority,
      color: '#3B82F6',
    });
  }

  /**
   * 标记 Todo 为完成
   */
  async completeTodo(id: string): Promise<ITodo> {
    return this.updateTodo(id, { status: TodoStatus.COMPLETED });
  }

  /**
   * 重新开始 Todo
   */
  async restartTodo(id: string): Promise<ITodo> {
    return this.updateTodo(id, { status: TodoStatus.TODO });
  }

  /**
   * 暂停 Todo（设为延期）
   */
  async pauseTodo(id: string): Promise<ITodo> {
    return this.updateTodo(id, { status: TodoStatus.DELAYED });
  }
}

export const todosBusiness = new TodosBusiness(); 
