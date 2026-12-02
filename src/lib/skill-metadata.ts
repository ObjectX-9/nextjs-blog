import { FAILSAFE_SCHEMA, load } from "js-yaml";
import remarkParse from "remark-parse";
import { unified } from "unified";

const parser = unified().use(remarkParse);
type MarkdownNode = ReturnType<typeof parser.parse>["children"][number];
type InlineNode = Extract<MarkdownNode, { type: "paragraph" }>["children"][number];

function inlineText(node: InlineNode): string {
  if (node.type === "text" || node.type === "inlineCode") return node.value;
  if (node.type === "break") return " ";
  return "children" in node ? node.children.map(inlineText).join("") : "";
}

function normalize(value: unknown, maxLength: number) {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, maxLength).trim() : "";
}

function readDocument(source: string) {
  const text = source.replace(/^\uFEFF/, "");
  const frontmatter = text.match(/^---[ \t]*\r?\n([\s\S]*?)\r?\n(?:---|\.\.\.)[ \t]*(?:\r?\n|$)/);
  let fields: { name?: unknown; title?: unknown; description?: unknown } = {};
  if (frontmatter) {
    try {
      const parsed = load(frontmatter[1], { schema: FAILSAFE_SCHEMA });
      if (parsed && typeof parsed === "object") fields = parsed;
    } catch {
      // The Markdown body can still provide suggestions.
    }
  }

  const nodes = parser.parse(frontmatter ? text.slice(frontmatter[0].length) : text).children;
  const heading = nodes.find((node) => node.type === "heading" && node.depth === 1);
  const summary = nodes.flatMap((node) => node.type === "paragraph" ? [node.children.map(inlineText).join("").trim()] : [])
    .find(Boolean);
  return {
    name: normalize(fields.name, 80) || normalize(fields.title, 80),
    description: normalize(fields.description, 300),
    heading: heading?.type === "heading" ? normalize(heading.children.map(inlineText).join(""), 80) : "",
    summary: normalize(summary, 300),
  };
}

export function suggestSkillMetadata(readme: string, skillMarkdown: string | undefined, filename: string) {
  const documentation = readDocument(readme);
  const skill = skillMarkdown === readme ? documentation : skillMarkdown ? readDocument(skillMarkdown) : undefined;
  return {
    title: skill?.name || documentation.name || documentation.heading || skill?.heading || normalize(filename.replace(/\.zip$/i, ""), 80),
    description: skill?.description || documentation.description || documentation.summary || skill?.summary || "",
  };
}
