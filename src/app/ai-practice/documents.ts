import { readFile } from "node:fs/promises";
import { join } from "node:path";

export function readGenerationDocument(topicId: string, entryId: string) {
  return readFile(join(process.cwd(), "public", "ai-practice", topicId, `${entryId}.md`), "utf8");
}

export function getPromptText(markdown: string) {
  return markdown.match(/^```text[ \t]*\r?\n([\s\S]*?)\r?\n```[ \t]*\r?$/m)?.[1].trim();
}
