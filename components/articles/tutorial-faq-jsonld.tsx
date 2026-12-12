/**
 * 教程 FAQ 的结构化数据。
 *
 * 只输出 FAQPage JSON-LD，不重复渲染可见内容；问题与答案对应教程末尾的
 * 「OpenCode 教程常见问题」小节。修改可见 FAQ 时请同步这里，保持答案一致。
 */
export function TutorialFaqJsonLd() {
  const data = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: "OpenCode 教程应该从哪一步开始？",
        acceptedAnswer: {
          "@type": "Answer",
          text: "如果你还没装，从第 1 步开始；已经装好但没接模型，直接看第 2 步。不要跳过只读会话直接让它改代码，先确认它能正确理解仓库，再扩大权限。",
        },
      },
      {
        "@type": "Question",
        name: "OpenCode 安装失败怎么办？",
        acceptedAnswer: {
          "@type": "Answer",
          text: "先看 opencode --version 和 which opencode 两个输出。常见原因是安装目录不在 PATH、Bun 或 pnpm 的 postinstall 被拦截、Windows 上用了不支持的包管理器。",
        },
      },
      {
        "@type": "Question",
        name: "OpenCode 支持中文吗？",
        acceptedAnswer: {
          "@type": "Answer",
          text: "可以。OpenCode 本身不限制提示词语言，中文体验主要取决于模型选择和规则写法；中文提示、中文注释、中文文件名都能正常处理。",
        },
      },
      {
        "@type": "Question",
        name: "学完这一页，下一步做什么？",
        acceptedAnswer: {
          "@type": "Answer",
          text: "先在真实项目里跑一周「只读分析 → Plan → Build → 测试」的循环，再决定要不要接 MCP 或子智能体。",
        },
      },
    ],
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
