export const agentNoteTopics = [
  { id: "tools", name: "工具调用", description: "调用协议、重试和副作用控制。" },
  { id: "context", name: "上下文管理", description: "任务状态、工作记忆和信息检索。" },
  { id: "evals", name: "评测与回归", description: "评测用例、通过条件和回归分析。" },
  { id: "observability", name: "运行监控", description: "执行轨迹、结构化日志和故障排查。" },
];

export const agentNoteExamples = [
  {
    id: "tool-call-idempotency",
    topicId: "tools",
    title: "工具调用超时后，怎么避免重复创建日程？",
    summary: "用业务操作 ID、结果回查和明确的未知状态控制有副作用的重试。",
  },
  {
    id: "task-context",
    topicId: "context",
    title: "长任务里，Agent 应该记住什么？",
    summary: "用结构化任务状态保存用户约束，按需检索原始材料。",
  },
  {
    id: "regression-evals",
    topicId: "evals",
    title: "从失败样本做一套 Agent 回归评测",
    summary: "拆开工具轨迹、外部状态和最终回复，给每种失败写清验收条件。",
  },
  {
    id: "tracing-tool-failures",
    topicId: "observability",
    title: "工具调用失败时，日志应该记录什么？",
    summary: "用运行 ID 串起模型决策、工具响应和用户看到的结果。",
  },
  {
    id: "tool-confirmation",
    topicId: "tools",
    title: "Agent 什么时候该停下来确认？",
    summary: "把预览和执行分开，让确认绑定用户实际看到的操作。",
  },
  {
    id: "conflicting-sources",
    topicId: "context",
    title: "检索到两份相互矛盾的文档怎么办？",
    summary: "按适用范围和生效状态选来源，在答案里保留无法消解的分歧。",
  },
  {
    id: "repeated-evals",
    topicId: "evals",
    title: "为什么同一条评测用例要跑多次？",
    summary: "用固定环境和多次运行发现偶发回归，并单独记录高影响失败。",
  },
  {
    id: "latency-breakdown",
    topicId: "observability",
    title: "把 Agent 的响应时间拆到每一步",
    summary: "区分模型生成、工具调用和排队等待，找出最值得优化的耗时。",
  },
];
