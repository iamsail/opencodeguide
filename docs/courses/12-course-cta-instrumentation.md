# 12 · 文档 → 课程 CTA 与「教程」搜索实验（2026-12）

> 执行日：2026-12-10 · 数据基线：`reports/gsc/2026-12-05.json`（2026-11-08 → 12-05）
> 目标：把 997 次站内点击里最有购买意图的文档流量，接到课程试听；同时用一篇真正的教程去争 `opencode 教程` 的前 5。

## 为什么做这件事

`docs/courses/11-search-visibility-2026-12.md` 的核心结论是：

- 课程页 28 天只有 **87 曝光 / 2 点击**，不是页面没做好，而是还没有人搜「OpenCode 课程」；
- 全站 `course` / `课程` 查询是 **0 条**，`教程` 相关只有 4 条、13 次曝光；
- 真正有流量的是文档：`/en/how-to-update-opencode/` 一个页面就拿了 **540 点击 / 19,147 曝光**；
- `opencode 教程` 有 10 次曝光，我们排 **11.5**，差一点进首页。

所以这一轮不碰课程目录的 SEO，做两件更现实的事：

1. **在文档末尾加「相关课程 / 免费试听」上下文入口**，用 GA4 记录点击；
2. **把中文教程页重写成能承接 `opencode 教程` 的落地页**，并把旧的 thin 页面 canonical 合并过来。

## 一、文档 CTA 位点

所有位点都渲染同一个 `<CourseCTA>` 组件（`components/courses/course-cta.tsx`），课程名、节数、试听节从 `content/courses/*.json` 与 `content/courses/manifest.json` 构建期读取，不在 MDX 里重复写课程文案。

| 页面 | GSC 点击 / 曝光（28 天） | placement | 语言 |
| :--- | ---: | :--- | :--- |
| `/en/how-to-update-opencode/` | 540 / 19,147 | `update-guide` | en |
| `/en/cli-commands/` | 30 / 5,601 | `cli-commands` | en |
| `/en/mcp/` | 35 / 5,317 | `mcp-hub` | en |
| `/en/neovim-integration/` | 48 / 1,979 | `neovim` | en |
| `/en/installation/` | 20 / 1,899 | `installation` | en |
| `/en/docs/configure/agents/` | 13 / 1,743 | `agents-config` | en |
| `/en/opencode-claude/` | 9 / 1,073 | `claude-integration` | en |
| `/en/opencode-skills/` | 15 / 977 | `skills` | en |
| `/en/oh-my-opencode-best-practices/` | 18 / 939 | `oh-my-opencode` | en |
| `/en/opencode-with-ollama/` | 5 / 818 | `ollama` | en |
| `/en/use-cases/` | 23 / 710 | `use-cases` | en |
| `/en/opencode-mcp/` | 15 / 1,492 | `opencode-mcp` | en |
| `/en/what-is-opencode/` | 2 / 560 | `what-is-opencode` | en |
| `/en/opencode-mcp-playwright/` | 53 / 1,661 | `playwright-mcp` | en |
| `/en/oh-my-opencode/quick-start/` | 15 / 466 | `oh-my-opencode-quickstart` | en |
| `/en/oh-my-opencode/` | 3 / 651 | `oh-my-opencode-hub` | en |
| `/en/opencode-anthropic-auth/` | 6 / 421 | `anthropic-auth` | en |
| `/en/skills/` | 16 / 872 | `skills-index` | en |
| `/zh/how-to-update-opencode/` | 14 / 200 | `update-guide-zh` | zh |
| `/zh/docs/troubleshooting/` | 1 / 183 | `troubleshooting-zh` | zh |
| `/zh/docs/intro/` | 8 / 224 | `intro-zh` | zh |
| `/zh/docs/config/` | 4 / 236 | `config-zh` | zh |
| `/zh/install/` | 2 / 167 | `install-zh` | zh |
| `/zh/opencode-claude/` | — | `claude-integration-zh` | zh |
| `/zh/opencode-shi-yong/`（教程） | — | `tutorial-zh` | zh |
| `/zh/docs/`（文档首页） | — | `docs-home-zh` | zh |
| 免费试听课时页（2 节） | — | `free-lesson` | zh |

> 26 个文档位点的主按钮统一指向 `all-access`（$399 全站通）详情页，原单课 `ai-coding-workflow` 作为次入口；bundle 没有试听页，不渲染试听按钮。免费试听课时页的二级 CTA 仍指向单课，不受影响。

### 正文意图位（2026-12 · DEE-93）

除页尾 `<CourseCTA>` 外，4 个高意图页在「导语之后、首个 H2 之前」新增紧凑课程卡 `<CourseIntentCard>`。它只渲染一个按钮（免费试听；无试听时退回课程详情），与页尾 placement 分开，便于对比「正文意图位」和「页尾」：

| 页面 | 新增 placement | 页尾 placement（保留） |
| :--- | :--- | :--- |
| `/en/installation/` | `install-intent` | `installation` |
| `/en/how-to-update-opencode/` | `update-intent` | `update-guide` |
| `/en/what-is-opencode/` | `intro-intent` | `what-is-opencode` |
| `/zh/how-to-update-opencode/` | `update-intent-zh` | `update-guide-zh` |

> 备选 `/zh/install/` 的 `install-intent-zh` 已在设计稿预留；切换时同步改 MDX 与本表。

### 组件行为

- 服务端部分：解析课程、取 `getReadableLessons()` 的第一节作为试听；没有可读正文时退回课程详情页。
- 客户端部分：只有链接是客户端组件（`components/courses/course-cta-link.tsx`），点击时上报 GA4。
- 样式：`not-prose` 卡片，放在正文最后，不打断阅读；不弹窗、不遮挡内容。
- 课程 accent 色只从 `course-visuals.tsx` 的白名单里取，避免 Tailwind 动态类名失效。

## 二、GA4 事件

事件名：`course_cta_click`

| 参数 | 示例 | 说明 |
| :--- | :--- | :--- |
| `course` | `all-access` | 课程 slug（主入口为 bundle，次入口为单课 slug） |
| `placement` | `update-guide` | 文档位点；与上面表格一一对应 |
| `locale` | `en` / `zh` | 页面语言 |
| `cta` | `trial` / `course` / `secondary` | 免费试听 / 全站通主入口 / 单课次入口 |
| `destination` | `/zh/courses/ai-coding-workflow/local-first-vs-cloud` | 链接目标 |
| `page_path` | `/en/how-to-update-opencode/` | 触发页 |
| `page_location` | 完整 URL | 触发页完整地址 |

实现：`lib/analytics.ts` 的 `trackCourseCtaClick()`。没有 `gtag` 时先推 `dataLayer`；未配置 `NEXT_PUBLIC_GA_ID`、广告拦截、SSR 都静默失败，不影响跳转。

点击后的站内链接还会带上 UTM，用于把后续的课程页访问 / `begin_checkout` 也归到具体文档位点：

```text
utm_source=opencodeguide
utm_medium=course_cta
utm_campaign=<placement>
utm_content=<locale>
```

> `course_cta_click` 只回答「哪个文档位点被点了」；UTM 回答「点进来的人后来有没有看课程页/发起结账」。两者一起看，才知道哪个位点值得保留。
> 免费试听页的二级课程 CTA 故意不加 UTM（`utm={false}`），避免把用户从文档进来时的 `utm_campaign` 覆盖成 `free-lesson`；这次点击仍由 `course_cta_click` 的 `placement=free-lesson` 记录。

### 在 GA4 里怎么用

1. 管理 → 自定义定义 → 创建自定义维度（事件范围）：`placement`、`course`、`cta`、`locale`。
2. 探索 → 自由格式：
   - 行：`placement`
   - 列：`cta`
   - 值：事件数 / 用户数
3. 对比 4 周后的 `course_cta_click` 与课程页 `view_item` / `begin_checkout`，判断哪类文档真的带来购买意图。

> 当前 `BuyButton` 已有 `begin_checkout`；这一轮不重复造结账事件。

### 本地怎么验

```bash
npm run dev
# 打开任意带 CTA 的页面，点「免费试听第 1 节」
# DevTools Console:
#   dataLayer.filter(e => e.event === 'course_cta_click')
```

生产环境用 GA4 Realtime 或 Tag Assistant 看 `course_cta_click` 是否带 `placement` 参数。

## 三、「教程」搜索实验

### 改了什么

原来的 `/zh/opencode-shi-yong/` 只有约 100 行通用说明：

- 安装命令写的是 `npm install -g opencode`，不是 v2 的 `@opencode/cli`；
- 没有 `/connect`、`opencode.jsonc`、`AGENTS.md`、MCP；
- canonical 指向 `/zh/docs/usage`，而那是上游 v1 遗留页，正文只有 TODO；
- 侧栏标题是「基础使用」，和目标查询 `opencode 教程` 对不上。

现在：

- 重写为 2026 v2 教程：安装方式对照表 → 连接模型 → 第一个只读会话 → `AGENTS.md` → 权限 → MCP → 报错对照表；
- title 改为 `OpenCode 教程（2026）：安装、连接模型与第一个任务`，description 覆盖「安装 / 连接模型 / 第一个任务 / 常见报错」；
- canonical 改为自指 `/zh/opencode-shi-yong`；
- `/zh/docs/usage` 的 canonical 指向本教程，并在页首说明「v1 遗留页，2026 教程在那边」，把原来可能排 11.5 的 thin 页信号合并过来；
- 从 `/zh/opencode`、`/zh/opencode-shi-shen-me`、`/zh/docs/intro`、`/zh/install`、`/zh/docs/usage`、`/zh/docs/troubleshooting` 加内链，锚文本统一带「OpenCode 教程」；
- 侧栏标题改为「OpenCode 教程 (2026)」。

### 第二轮补充（2026-12-10）

- **修掉全站表格渲染问题**：`next.config.mjs` 的 `mdxRs` 原来只按 CommonMark 解析，Markdown 表格会被渲染成一整段 `| ... |` 文本（`/zh/docs/config`、教程页都受影响）。已显式改为 `mdxType: 'gfm'`，教程 4 张表与文档表格现在输出真正的 `<table>`。
- **教程增强**：新增「5 分钟快速路径」、v2/v1 版本对照表、4 条 FAQ、最后更新日期，并补 `TechArticle` JSON-LD（`components/articles/article-jsonld.tsx`）。
- **内链补强**：从 `/zh/docs/cli`、`/zh/docs/mcp`、`/zh/docs/configure/agents`、`/zh/what-is-opencode`、`/zh/opencode-zhong-wen`、`/zh/how-to-update-opencode`、`/zh/docs/troubleshooting` 加指向教程的上下文链接，锚文本统一含「OpenCode 教程」。
- **CTA 扩到 26 个位点**：补上 `/en/opencode-mcp-playwright/`（53 点击）、`/en/skills/`、`/en/oh-my-opencode/`、`/en/oh-my-opencode/quick-start/`、`/en/opencode-anthropic-auth/`，以及 `/zh/docs/` 文档首页；按 GSC 页面点击相加覆盖约 **90%** 的 997 次点击。

### 第三轮补充（2026-12-10）

- **站内教程入口**：中文 Header 的「指南」改为「教程」并指向 `/zh/opencode-shi-yong`（导航项数量不变，避免挤压搜索框）；Footer 增加「教程」；`docsConfigZh` 顶部新增「教程 (Tutorial)」分组，所有中文文档页侧栏都能点到；`/zh/docs` 首页顶部加教程提示与目录链接。
- **入口回归**：`scripts/courses/assert-course-ctas.mjs` 现在同时检查 Header、Footer、文档侧栏、文档首页四处教程入口，任意一处被 docs-sync 或改版删掉都会让 build 失败。
- **结果**：一个中文文档页现在有 7 处指向教程的站内链接（Header / 桌面侧栏 / 移动侧栏 / Footer / 正文相关链接等），教程不再只依赖正文里的单条内链。
- **免费试听页补最后一跳**：`LessonView` 在公开构建的免费课时末尾渲染课程 CTA（`placement=free-lesson`、`showTrial=false`，避免链回当前页）；members 构建不显示，避免向已购买用户卖课。这样「文档 CTA → 免费试听 → 课程详情」才形成闭环。
- **补 `/zh/` 中文首页**：此前 `/zh/` 是 404。新增 `app/(zh)/zh/page.tsx`，首屏直接给「教程 / 文档 / 课程」三个入口，下面接四门课程卡与全站通；这也是教程最强的一条站内链接。`docs/courses/06-todo.md` §7.5 的「中文站首页 404」已关闭。
- **内容准确性**：修正 `/zh/docs` 与英文首页的「离线运行 / 数据不离本地」表述，统一为「本地编排 + 推理可接本地或云端」；同时给 `/zh/docs` 加第 26 个课程 CTA（`placement=docs-home-zh`）。
- **教程标题与安装小节**：H2 改为 `OpenCode 安装教程（v2）` / `OpenCode 怎么用？跑通第一个只读会话` / `OpenCode 教程常见问题`，并补 macOS/Linux 与 Windows(WSL) 安装小节，承接 `opencode 安装教程`、`opencode 怎么用` 等相邻查询。
- **v1 遗留页退出索引入口**：`/zh/docs/usage` 的 canonical 仍指向教程，但已从 sitemap、站内搜索索引和中文文档侧栏移除（页面本身保留，旧外链仍可落地）；文档首页的「使用指南」也改指 `/zh/docs/cli`，避免继续把用户和抓取预算导向 thin 页。
- **安装页改为 v2 最短路径**：`/zh/install` 原来仍写 `@opencode-ai/cli`、`opencode init`、`sudo npm` 等 v1 命令；已重写为 v2 安装短指南，canonical 合并到教程，保留 `install-zh` CTA。这样「opencode 安装教程」的落地页不会再和教程互相矛盾。
- **教程静态目录与锚点**：教程新增「本文目录」和 7 个静态锚点（`#quick-start` / `#install` / `#connect` / `#first-session` / `#agents` / `#mcp` / `#faq`），8 处文档内链改为带锚点；不依赖客户端 TableOfContents，移动端和无 JS 也能直接跳到对应小节。`assert-course-ctas` 会检查锚点是否还在。

### 为什么不是优化课程页

`opencode 教程` 的搜索意图是「先学会用」，不是「买课」。用课程目录去接这个词，标题和正文都对不上；用教程承接，才有机会进前 5，再在文末用 CTA 承接购买意图。

### 4 周后看什么

| 指标 | 基线（2026-12-05） | 目标 |
| :--- | ---: | :--- |
| `opencode 教程` 均位 | 11.5 | ≤ 5 |
| `opencode 教程` 曝光 | 10 | ≥ 30 |
| 教程页 `/zh/opencode-shi-yong/` 曝光 | 15 | ≥ 50 |
| 教程页 `/zh/opencode-shi-yong/` 点击 | 1 | ≥ 5 / 28 天 |
| 旧页 `/zh/docs/usage/` 曝光 | 21（均位 7.7） | 合并后归零，信号转到教程页 |
| `course_cta_click` | 0（新事件） | ≥ 20 / 28 天 |
| `course_cta_click`（`free-lesson`） | 0（新事件） | ≥ 5 / 28 天 |
| 课程页 `begin_checkout` | 现有量级 | 不下降 |

> 样本很小，4 周只够看方向，不要用单日数据下结论。GSC 有 2–3 天延迟。
> 每次生成新的 `reports/gsc/<date>.json` 后跑 `npm run seo:tutorial`，会直接打印上面这些关键词/页面与「距前 5」的差距。

## 四、维护与回归

- `npm run courses:cta`：检查 26 个位点是否还在、`course` / `locale` / `placement` 是否与清单一致、全站 `placement` 是否重复。
- 已接入 `npm run build`：docs-sync 覆盖 MDX 时如果冲掉 CTA，构建会直接失败，而不是静默丢流量入口。
- 新增位点：改 MDX → 在 `scripts/courses/assert-course-ctas.mjs` 的 `REQUIRED` 里加一行 → 在本文件表格里登记 → 跑 `npm run courses:cta`。
- 课程正文仍在私有仓；公开仓只保留免费试听节。CTA 不改变付费墙，`npm run build` 末尾的 `assert-no-gated-content` 仍然是最后一道闸门。

## 五、购买链路三段事件（DEE-52 / L1-c）

购买从公开站跨到成员站（`learn.opencodeguide.com`），因此需要三段事件才能定位流失点：

| 顺序 | 事件 | 触发位置 | 关键参数 |
| :--- | :--- | :--- | :--- |
| 1 | `begin_checkout` | 公开站详情页 / 移动底栏 Buy 点击 | `course`、`plan`、`value`、`locale` |
| 2 | `login_view` | 成员站登录页渲染 | `course`、`step=login` |
| 3 | `begin_stripe_checkout` | 确认订单页提交 /checkout | `course`、`plan`、`step=stripe` |

- L3 的 `purchase` 埋点就绪前，2/3 段先以 `console.info("[track] …")` + `window.gtag`（若成员站已加载 GA4）占位，事件名固定，后续接 L3 不改页面语义。
- 公开站购买链接带 `return_to=<课程详情页>`，成员站登录页与确认订单页都渲染「返回课程页」，避免跨域后无路可退。
- `safeReturnUrl` 只接受 `opencodeguide.com` / `*.opencodeguide.com` / 本地开发地址，防止开放重定向。

## 六、下一步（不在本轮）

1. **英文免费试听**：英文文档 CTA 目前只能落到英文课程目录。要提升英文转化，需要给 `ai-coding-workflow` 的第一节做英文版，并补 `/en/courses/[slug]/[lesson]` 路由。
2. **课程页 → 文档**：本轮只做了文档 → 课程；课程详情页仍可补「相关文档」。
3. **4 周复盘**：把 `course_cta_click` 按 `placement` 排序，优先保留 `update-guide` / `cli-commands` / `mcp-hub` 这类高流量位点，删掉长期 0 点击的尾部位点。


## 七、`view_item`（2026-12-25 补）

- 事件封装：`lib/analytics.ts` 的 `trackCourseViewItem()`；无 `gtag` 时退回 `dataLayer.push`，未配置 GA ID、被拦截、SSR 都静默跳过，不阻塞页面。
- 触发点（`components/courses/course-view-tracker.tsx`，仅浏览器 effect 上报一次，不渲染任何视觉元素）：
  - 课程详情页 `CourseDetail`（`/en/courses/[slug]`、`/zh/courses/[slug]`，含 `all-access`）：`context=course`。
  - 公开构建的免费试听课时页 `LessonView`（`!locked && isPublicBuild()`）：`context=trial`、`lesson=<课时 slug>`；锁定页与非公开构建不报。
- 参数：`items=[{ item_id: course, item_name: 课程标题, item_category: "course" }]`，扁平 `course` / `locale` / `context` / `lesson`（仅试听页）、`page_path`、`page_location`；不传 `value`（浏览不等于收入）。
- GA4：`view_item` 是标准事件，无需新建；`course` / `locale` 复用已有事件级自定义维度，页面路径用于区分课程详情与试听页。
- 结账核对：`begin_checkout` 由 `BuyButton` 在点击购买（详情页价格卡 / 移动端购买栏）时上报，带 `currency`、`value`、`items`、`course`、`plan`、`locale`；无购买链接的等待名单分支不上报。成员站 `begin_stripe_checkout` 的代码在 `workers/course-delivery/src/pages.js`（确认订单页表单提交时调用 `window.gtag`），但成员站 HTML 当前没有加载 gtag.js，因此线上不会实际发出；接入 GA4 并重新部署成员站需单独批准，本轮未改成员站、未部署。
- 回归：`npm run analytics:test`（离线 Node 测试，覆盖 `view_item` 参数、试听上下文、`dataLayer` 兜底、无 window / gtag 抛错、`course_cta_click` 旧行为）。
