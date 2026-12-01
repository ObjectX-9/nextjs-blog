"use client";

import { Sun, List, BarChart } from "lucide-react";

interface TodoSidebarProps {
    embedded?: boolean;
    activeTab: string;
    onTabChange: (tab: string) => void;
    stats: any;
}

export function TodoSidebar({
    embedded = false,
    activeTab,
    onTabChange,
    stats
}: TodoSidebarProps) {
    return (
        <div className={`shrink-0 overflow-y-auto border-gray-200 ${embedded ? "w-full border-b sm:h-full sm:w-64 sm:border-b-0 sm:border-r" : "h-full w-64 border-r"}`}>
            <div className={`border-b border-gray-200 p-4 ${embedded ? "hidden sm:block" : ""}`}>
                <h1 className="text-xl font-medium text-gray-800">待办事项</h1>
                <p className="text-sm text-gray-500 mt-1">管理您的任务和项目</p>
            </div>

            {/* 分类列表 - 美化版 */}
            <div className="py-4 px-3">
                <h3 className={`mb-3 px-2 text-xs font-medium uppercase tracking-wider text-gray-500 ${embedded ? "hidden sm:block" : ""}`}>视图</h3>
                <div className={embedded ? "flex flex-wrap gap-2 sm:block sm:space-y-2" : "space-y-2"}>
                    <div
                        className={`group relative flex items-center gap-3 cursor-pointer p-3 rounded-xl transition-all duration-200 ${activeTab === 'daily'
                            ? 'bg-white shadow-md border border-gray-300 text-gray-800'
                            : 'hover:bg-gray-50 text-gray-600 hover:text-gray-800'
                            }`}
                        onClick={() => onTabChange('daily')}
                    >
                        <div className={`relative p-2 rounded-lg transition-all duration-200 ${activeTab === 'daily'
                            ? 'bg-gray-800 shadow-sm'
                            : 'bg-gray-100 group-hover:bg-gray-200'}`}>
                            <Sun size={16} className={activeTab === 'daily' ? 'text-white' : 'text-gray-600'} />
                        </div>
                        <span className="text-sm font-medium">今日待办</span>
                        {activeTab === 'daily' && (
                            <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-gray-800 rounded-r"></div>
                        )}
                    </div>

                    <div
                        className={`group relative flex items-center gap-3 cursor-pointer p-3 rounded-xl transition-all duration-200 ${activeTab === 'all'
                            ? 'bg-white shadow-md border border-gray-300 text-gray-800'
                            : 'hover:bg-gray-50 text-gray-600 hover:text-gray-800'
                            }`}
                        onClick={() => onTabChange('all')}
                    >
                        <div className={`relative p-2 rounded-lg transition-all duration-200 ${activeTab === 'all'
                            ? 'bg-gray-700 shadow-sm'
                            : 'bg-gray-100 group-hover:bg-gray-200'}`}>
                            <List size={16} className={activeTab === 'all' ? 'text-white' : 'text-gray-600'} />
                        </div>
                        <span className="text-sm font-medium">全部任务</span>
                        {activeTab === 'all' && (
                            <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-gray-700 rounded-r"></div>
                        )}
                    </div>

                    <div
                        className={`group relative flex items-center gap-3 cursor-pointer p-3 rounded-xl transition-all duration-200 ${activeTab === 'timeline'
                            ? 'bg-white shadow-md border border-gray-300 text-gray-800'
                            : 'hover:bg-gray-50 text-gray-600 hover:text-gray-800'
                            }`}
                        onClick={() => onTabChange('timeline')}
                    >
                        <div className={`relative p-2 rounded-lg transition-all duration-200 ${activeTab === 'timeline'
                            ? 'bg-gray-600 shadow-sm'
                            : 'bg-gray-100 group-hover:bg-gray-200'}`}>
                            <BarChart size={16} className={activeTab === 'timeline' ? 'text-white' : 'text-gray-600'} />
                        </div>
                        <span className="text-sm font-medium">时间线</span>
                        {activeTab === 'timeline' && (
                            <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-gray-600 rounded-r"></div>
                        )}
                    </div>
                </div>
            </div>

            {/* 统计信息 - 美化版 */}
            {stats && (
                <div className={`mt-2 border-t border-gray-200 p-4 ${embedded ? "hidden sm:block" : ""}`}>
                    <h3 className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-3">统计信息</h3>
                    <div className="space-y-3">
                        <div className="flex justify-between items-center">
                            <div className="flex items-center gap-2">
                                <div className="w-2 h-2 rounded-full bg-gray-400"></div>
                                <span className="text-sm text-gray-600">总任务</span>
                            </div>
                            <span className="text-sm font-medium">{stats.total}</span>
                        </div>
                        <div className="flex justify-between items-center">
                            <div className="flex items-center gap-2">
                                <div className="w-2 h-2 rounded-full bg-gray-600"></div>
                                <span className="text-sm text-gray-600">已完成</span>
                            </div>
                            <span className="text-sm font-medium text-gray-700">{stats.completed}</span>
                        </div>
                        <div className="flex justify-between items-center">
                            <div className="flex items-center gap-2">
                                <div className="w-2 h-2 rounded-full bg-gray-700"></div>
                                <span className="text-sm text-gray-600">逾期</span>
                            </div>
                            <span className="text-sm font-medium text-gray-700">{stats.overdue}</span>
                        </div>
                        <div className="flex justify-between items-center">
                            <div className="flex items-center gap-2">
                                <div className="w-2 h-2 rounded-full bg-gray-500"></div>
                                <span className="text-sm text-gray-600">完成率</span>
                            </div>
                            <span className="text-sm font-medium text-gray-700">{stats.completionRate}%</span>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
} 
