export function getCollectionCategoryName(categoryName: string, prefix: string): string | undefined {
  const [group, ...parts] = categoryName.trim().split(/\s*[/／]\s*/);
  if (group.toLowerCase() !== prefix.toLowerCase()) return undefined;
  return parts.join(" / ") || `${prefix} 通用`;
}
