import type { Metadata } from 'next';
import { articleDb } from '@/utils/db-instances';
import { IdHelper } from '@/utils/db-helpers';

interface Props {
    params: Promise<{ id: string }>;
    children: React.ReactNode;
}

// 动态生成 metadata
export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const { id } = await params;

    try {
        const [article] = await articleDb.aggregate<{ title: string; excerpt: string }>([
            { $match: { _id: IdHelper.toObjectId(id) } },
            { $project: { _id: 0, title: 1, excerpt: { $substrCP: [{ $ifNull: ['$content', ''] }, 0, 160] } } },
        ]);

        if (!article) {
            return {
                title: '文章不存在',
            };
        }

        const title = article.title;
        const description = article.excerpt.replace(/[#*`\n]/g, '');
        const url = `https://object-x.com.cn/articles/${id}`;

        return {
            title,
            description,
            openGraph: {
                title,
                description,
                url,
                type: 'article',
                siteName: 'ObjectX 博客',
            },
            twitter: {
                card: 'summary_large_image',
                title,
                description,
            },
        };
    } catch (error) {
        console.error('生成 metadata 失败:', error);
        return {
            title: '文章详情',
        };
    }
}

export default function ArticleLayout({ children }: Props) {
    return <>{children}</>;
}
