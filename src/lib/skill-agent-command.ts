const blogOrigin = "https://object-x.com.cn";

export function skillAgentCommand(id: string, title: string, paid = false) {
  const archive = new URL(`/api/work-skills/${encodeURIComponent(id)}/download`, blogOrigin);

  return [
    `请使用 Skill「${title.replace(/\s+/g, " ").trim()}」执行当前对话中的任务。`,
    paid ? "1. 使用我在当前对话附上的 Skill ZIP。若没有附件，先请我上传。"
      : `1. 下载 Skill ZIP：${archive.href}`,
    "2. 解压到临时目录，阅读包内的 SKILL.md 和 README.md（以实际包含的文件为准）。",
    "3. 按 Skill 的使用说明执行任务，完成后汇报结果。若缺少任务目标或必要输入，先向我确认。",
  ].join("\n");
}
