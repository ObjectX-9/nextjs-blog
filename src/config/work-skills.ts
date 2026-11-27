export interface WorkSkill {
  id: string;
  title: string;
  description: string;
  imageUrl?: string;
  downloadUrl?: string;
}

interface WorkSkillCategory {
  id: string;
  name: string;
  skills: WorkSkill[];
}

export interface SkillCollectionConfig {
  href: string;
  title: string;
  description: string;
  categories: WorkSkillCategory[];
  defaultExampleAssets?: boolean;
}

export const workSkillCategories: WorkSkillCategory[] = [
  {
    id: "development",
    name: "开发协作",
    skills: [
      { id: "review-a-pr", title: "代码审查", description: "检查 PR 的直接调用链，找出行为回归、边界遗漏和有风险的变更。" },
      { id: "evaluate-agent", title: "Agent 评测复盘", description: "归类失败样本，定位工具调用或上下文问题，整理下一轮回归用例。" },
      { id: "prepare-pr-summary", title: "PR 变更说明", description: "把代码变更整理成可审阅的变更摘要、影响范围和验收清单。" },
    ],
  },
  {
    id: "content",
    name: "内容制作",
    skills: [
      { id: "write-a-tutorial", title: "功能教程脚本", description: "把功能录屏整理成分步脚本，标出操作、画面提示和口播。" },
      { id: "write-release-notes", title: "版本更新说明", description: "从提交记录提取用户可感知的变化，生成简洁的发布说明。" },
      { id: "build-content-outline", title: "内容提纲整理", description: "把零散素材整理成开场、核心段落和发布前待补内容。" },
    ],
  },
  {
    id: "automation",
    name: "日常自动化",
    skills: [
      { id: "prepare-weekly-summary", title: "工作周报整理", description: "把任务记录汇总成本周进展、当前阻塞和下周安排。" },
      { id: "extract-meeting-actions", title: "会议行动项提取", description: "从会议纪要提取决策和待办，标注负责人、截止时间与待确认事项。" },
      { id: "organize-task-intake", title: "收件箱任务归档", description: "按下一步动作整理临时记录，标出依赖、截止时间和待澄清事项。" },
    ],
  },
];

export const allWorkSkills = workSkillCategories.flatMap(({ skills }) => skills);

export const workSkillsConfig: SkillCollectionConfig = {
  href: "/work-skills",
  title: "工作 Skills",
  description: "日常工作中常用的 AI Skills 和可复用流程。",
  categories: workSkillCategories,
  defaultExampleAssets: true,
};

export const verticalSkillsConfig: SkillCollectionConfig = {
  href: "/vertical-skills",
  title: "垂类 Skills",
  description: "面向特定行业和场景自研的 Skills，收录适用场景、输入输出示例和使用方式。",
  categories: [
    { id: "vertical-fitness", name: "健身训练", skills: [] },
    { id: "vertical-sports-content", name: "运动内容制作", skills: [] },
  ],
};
