export const noteCollections = {
  "agent-notes": { title: "Agent 开发笔记", categoryPrefix: "Agent", adminPath: "/admin/ai-practice/agent-notes" },
  "full-stack-notes": { title: "全栈开发笔记", categoryPrefix: "全栈", adminPath: "/admin/ai-practice/full-stack-notes" },
} as const;

export type NoteCollectionId = keyof typeof noteCollections;

export function isNoteCollection(id: string | undefined): id is NoteCollectionId {
  return id === "agent-notes" || id === "full-stack-notes";
}
