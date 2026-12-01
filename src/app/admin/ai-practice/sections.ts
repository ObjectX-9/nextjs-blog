import { Bot, FileText, Image, Video } from "lucide-react";

export const aiPracticeSections = [
  { id: "vertical-agents", name: "垂类 Agent 开发", icon: Bot },
  { id: "agent-notes", name: "Agent 开发笔记示例", icon: FileText },
  { id: "image", name: "AI 生图", icon: Image },
  { id: "video", name: "AI 生视频", icon: Video },
] as const;
