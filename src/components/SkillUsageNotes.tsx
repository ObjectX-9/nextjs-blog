export default function SkillUsageNotes({ paid }: { paid: boolean }) {
  return (
    <div className="space-y-3 text-sm leading-6 text-zinc-700">
      <p>你下载的是一份给 AI Agent 使用的 Skill ZIP，里面包含完成特定任务的步骤和用法，可在 Codex 等能读取本地文件的 Agent 中使用。</p>
      <ol className="list-decimal space-y-1.5 pl-5 marker:font-semibold marker:text-amber-800">
        <li>下载并解压 ZIP，阅读包内的 <code className="text-xs font-medium text-zinc-950">SKILL.md</code> 或 <code className="text-xs font-medium text-zinc-950">README.md</code>。</li>
        <li>把解压后的文件夹放进 Codex 能读取的工作区，在对话中让 Codex 按这个 Skill 的说明执行任务。</li>
        <li>提供说明要求的素材和目标，确认输出符合你的需求。</li>
      </ol>
      <p className="rounded-xl border border-amber-200 bg-amber-100/80 px-3.5 py-2.5 font-semibold text-amber-950">
        {paid
          ? "如果你还不熟悉 Codex、解压 ZIP 或让 Agent 读取本地文件，请先熟悉这些操作再购买。"
          : "如果你还不熟悉 Codex 或 Agent 的文件操作，请先熟悉这些操作再使用。"}
      </p>
    </div>
  );
}
