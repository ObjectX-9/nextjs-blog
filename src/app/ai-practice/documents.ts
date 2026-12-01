export function getPromptText(markdown: string) {
  return markdown.match(/^```text[ \t]*\r?\n([\s\S]*?)\r?\n```[ \t]*\r?$/m)?.[1].trim();
}
