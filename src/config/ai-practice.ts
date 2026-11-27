interface GenerationEntry {
  id: string;
  title: string;
  summary: string;
  kind: "prompt" | "skill";
  href?: string;
  imageUrl?: string;
  downloadUrl?: string;
}

interface GenerationTopic {
  id: string;
  title: string;
  description: string;
  entries: GenerationEntry[];
}

export const generationTopics: GenerationTopic[] = [
  {
    id: "image",
    title: "AI 生图",
    description: "收录用于图像生成的 Prompt 和可复用 Skills。",
    entries: [
      {
        id: "product-hero-prompt",
        title: "极简产品主视觉 Prompt",
        summary: "一份可替换产品、主色和构图的展示封面提示词。",
        kind: "prompt",
        imageUrl: "/ai-practice/image/product-hero-prompt.png",
      },
      {
        id: "consistent-image-series",
        title: "同系列图片一致性 Skill",
        summary: "先定基准图，再批量生成构图、色调和主体一致的图片。",
        kind: "skill",
        imageUrl: "/ai-practice/image/consistent-image-series.png",
        downloadUrl: "/ai-practice/image/consistent-image-series.zip",
      },
    ],
  },
  {
    id: "video",
    title: "AI 生视频",
    description: "收录用于视频生成的 Prompt 和可复用 Skills。",
    entries: [
      {
        id: "product-reveal-prompt",
        title: "六秒产品揭晓 Prompt",
        summary: "将场景、镜头移动和结尾停留拆成三个可控阶段。",
        kind: "prompt",
        imageUrl: "/ai-practice/video/product-reveal-prompt.png",
      },
      {
        id: "video-shot-breakdown",
        title: "短视频分镜拆解 Skill",
        summary: "把几句创意整理成逐镜头的画面、时长和生成提示词。",
        kind: "skill",
        imageUrl: "/ai-practice/video/video-shot-breakdown.png",
        downloadUrl: "/ai-practice/video/video-shot-breakdown.zip",
      },
    ],
  },
];
