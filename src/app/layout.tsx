import { cn } from "@/lib/utils";
import type { Metadata } from "next";
import { unstable_cache } from "next/cache";
import { Inter } from "next/font/google";
import "./globals.css";
import "@/styles/notion-scrollbar.css";
import SiteProvider from "@/components/providers/SiteProvider";
import { getDb } from "@/lib/mongodb";
import LayoutWrapper from "@/components/LayoutWrapper";
import GoogleTagManagerHead from "@/components/GoogleTagManagerHead";
import GoogleTagManagerBody from "@/components/GoogleTagManagerBody";
import { Suspense } from "react";
import { AnalyticsProvider } from "@/components/AnalyticsProvider";

const inter = Inter({ subsets: ["latin"] });

const getSiteMetadata = unstable_cache(async () => {
  const db = await getDb();
  return db.collection("sites").findOne({}, {
    projection: { _id: 0, title: 1, logo: 1, 'social.github': 1, seo: 1, isOpenAdsense: 1, googleAdsenseId: 1 },
  });
}, ["site-metadata"], { revalidate: 300, tags: ["site-metadata"] });

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSiteMetadata();
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'ObjectX 博客-一个专注前端 & Ai的网站',
    url: 'https://object-x.net.cn',
    logo: site?.logo || 'https://object-x.net.cn/logo.png',
    sameAs: [
      site?.social?.github || 'https://github.com/objectx',
      // 其他社交媒体链接
    ]
  };
  return {
    title: site?.title || "ObjectX's blog",
    description:
      site?.seo?.description || "ObjectX's articles about programming and life",
    keywords: site?.seo?.keywords || [],
    openGraph: {
      title: 'ObjectX 博客’ 一个专注前端 & Ai的网站,',
      siteName: "ObjectX 博客",
      description: site?.seo?.description || "ObjectX's articles about programming and life",
      type: "website",
    },
    other: {
      ...site?.isOpenAdsense && site?.googleAdsenseId
        ? {
          "google-adsense-account": `ca-pub-${site.googleAdsenseId}`,
        }
        : {},
      'script:ld+json': JSON.stringify(jsonLd),
    },
  };
}

const jsonLdData = {
  "@context": "https://schema.org",
  "@type": "Article",
  "headline": "如何优化 Next.js 网站的 SEO",
  "author": {
    "@type": "Person",
    "name": "ObjectX"
  },
  "datePublished": "2025-03-18",
  "publisher": {
    "@type": "Organization",
    "name": "ObjectX 博客",
    "logo": {
      "@type": "ImageObject",
      "url": "https://example.com/logo.png"
    }
  }
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <GoogleTagManagerHead />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdData) }}
        />
      </head>
      <body className={`${cn(inter.className)} h-dvh w-dvw`}>
        <SiteProvider>
          <GoogleTagManagerBody />
          <Suspense fallback={null}>
            <AnalyticsProvider />
          </Suspense>
          <LayoutWrapper>{children}</LayoutWrapper>
        </SiteProvider>
      </body>
    </html>
  );
}
