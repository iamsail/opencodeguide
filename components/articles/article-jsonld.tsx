import { SITE_URL } from "@/lib/courses";

/**
 * 教程/长文的结构化数据。
 *
 * 与课时页保持一致用 TechArticle：页面本身是一篇技术教程，
 * 不是 Course（课程详情页已经有 Course JSON-LD）。
 * 只输出页面可见的事实，不编造评分或作者身份。
 */
export function ArticleJsonLd({
  title,
  description,
  url,
  locale = "zh",
  datePublished,
  dateModified,
  keywords,
}: {
  title: string;
  description: string;
  /** 站内路径（/zh/...）或绝对 URL */
  url: string;
  locale?: "zh" | "en";
  datePublished?: string;
  dateModified?: string;
  /** 逗号分隔的关键词，避免 MDX 解析数组字面量 */
  keywords?: string;
}) {
  const absoluteUrl = url.startsWith("http") ? url : `${SITE_URL}${url}`;
  const data = {
    "@context": "https://schema.org",
    "@type": "TechArticle",
    headline: title,
    description,
    url: absoluteUrl,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": absoluteUrl,
    },
    inLanguage: locale === "zh" ? "zh-CN" : "en",
    ...(datePublished ? { datePublished } : {}),
    ...(dateModified ? { dateModified } : {}),
    ...(keywords ? { keywords } : {}),
    author: {
      "@type": "Organization",
      name: "OpenCode Guide",
      url: SITE_URL,
    },
    publisher: {
      "@type": "Organization",
      name: "OpenCode Guide",
      url: SITE_URL,
    },
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
