import ArticleBrowser from "@/app/articles/components/ArticleBrowser";
import { noteCollections } from "@/app/articles/note-collections";

export default function FullStackNotesPage() {
  const { title, categoryPrefix } = noteCollections["full-stack-notes"];
  return <ArticleBrowser collection={{ title, categoryPrefix }} />;
}
