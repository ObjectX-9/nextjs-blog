import { Bot, FileText, Image, Images, Video } from "lucide-react";

export const aiPracticeSections = [
  { id: "vertical-agents", name: "垂类 Agent 开发", icon: Bot },
  { id: "agent-notes", name: "Agent 开发笔记", icon: FileText },
  { id: "full-stack-notes", name: "全栈开发笔记", icon: FileText },
  { id: "image", name: "AI 生图", icon: Image },
  { id: "video", name: "AI 生视频", icon: Video },
  { id: "materials", name: "AI 物料", icon: Images },
] as const;
