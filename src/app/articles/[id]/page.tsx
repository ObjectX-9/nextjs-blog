import ArticleReader from "../components/ArticleReader";

export default function ArticleDetailPage({ params }: { params: { id: string } }) {
  return <ArticleReader id={params.id} />;
}
