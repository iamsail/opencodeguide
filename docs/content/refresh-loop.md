# 内容更新循环：官网漂移 × 我们自己的点击数据

> 更新时间：2026-12-01 · 脚本 `scripts/content/audit.mjs` · 报告 `reports/content-audit/<GSC结束日>.md`

## 解决什么问题

官网（opencode.ai）的文档在持续变，我们的中文文档是 2026-10-24/26 从上游英文翻译来的，之后没有系统性地再对过。
GSC 周报只回答「哪页有流量」，不回答「哪页已经过时」。这个审计把两件事拼在一起：

**上游已经变了、而且有人看的页面 → 先同步；上游没变但有流量问题的页面 → 先改标题/内链。**

## 每周自动跑什么

`.github/workflows/gsc-weekly.yml`（Weekly SEO & Content Sync）每周一（北京时间 09:17）依次执行：

1. 离线测试（`seo:test` + `content:test`，不需要凭据）；
2. `npm run seo:gsc`：拉 Search Console，产 `reports/gsc/<结束日>.md|json`（**没有 GSC secret 时跳过，进入纯内容同步模式**）；
3. `node scripts/docs-sync/fetch.mjs --lenient` + `import-zh.mjs --all`：拉上游快照，用官方 zh 译文更新中文页
   （`--lenient` 让「上游新增/缺失 slug」只警告不中断周更，新页会出现在审计的「上游新增」里；`auto_sync=false` 可只出报告不改内容）；
4. `npm run build`：内链 / MDX / 付费墙校验——**构建失败就不提交**；
5. `npm run content:audit:refresh -- --with-queries`：上游漂移 × 流量 × canonical/断链/争抢；
6. 报告与内容一起提交回默认分支，写进 Job Summary。

所以「定期更新」现在是自动的：上游变了、官方中文也变了，周一就会落到仓库里；上游出现 page-map 未声明的新 slug 时
fetch 会失败，工作流会红，提醒先补映射——这是刻意的，不让未知内容悄悄流进来。

## 本地怎么跑

```bash
npm run content:audit                     # 用 .upstream 快照（离线，看历史基线）
npm run content:audit:refresh             # 查上游当前 sha（推荐；国内需代理）
npm run content:audit:refresh -- --with-queries   # 再拉每页主查询，检测多页争抢

# 用官方 zh 译文更新中文页（不调翻译模型，适合 P1 这类低流量过期页）
node scripts/docs-sync/import-zh.mjs --only permissions,mcp-servers
node scripts/docs-sync/import-zh.mjs --all --dry-run
npm run content:test             # 13 个离线用例
```

`--refresh` 只调 GitHub `git/tree` API，不下载文档正文；匿名 60 次/小时，CI 里用 `GITHUB_TOKEN`。
上游目录搬了也能自愈：配置的 `contentPath` 一枚 mdx 都找不到时，会在 tree 里自动找 `*/docs/content/` 候选，
并在报告顶部标注「自动探测」。

## 审计怎么判定

审计现在覆盖**全站有曝光的页面**（2026-12-01 实测 107 个：docs 映射 66 + 站点页 64，全部找到源文件）：

- docs 页：有上游 sha 可对比，能判断「内容是否过时」；
- 文章 / skills / 课程页：没有上游源，用 **点击趋势** 和 **本地最后修改** 排序；
- 源文件索引由 `buildSourceIndex()` 生成：`app/**/page.mdx|tsx` 还原路由，skills 映射到 `content/skills/*`，课程映射到 `content/courses/*.json`。

每条记录四样东西：

| 信号 | 来源 | 含义 |
| :--- | :--- | :--- |
| 上游 sha ≠ 已同步 sha | `.upstream/processed.json` + 实时 tree | 上游内容变了，译文可能过时 |
| 曝光 / 点击 / CTR / 均位 | 最新 `reports/gsc/*.json` | 这页值不值得先修 |
| 点击/曝光环比 | 同一份周报的上一窗口 | 下滑是内容问题还是峰值回落 |
| 本地最后修改 | `git log -1 --format=%cs` | 内容多久没动过 |

分层（优先级只看曝光，不做加权评分）：

| 层 | 条件 | 动作 |
| :--- | :--- | :--- |
| P0 | 上游已变 + 曝光 ≥ 100 | 立刻 `npm run docs:sync -- --only <slug>` |
| P1 | 上游已变 + 曝光 < 100 | 排队 |
| P5 | 点击 ≤ 上窗口 70%（上窗口 ≥ 50 次）或曝光腰斩 | 先对照 90 天基线，再查内容/排名 |
| P2 | 曝光 ≥ 100 且 CTR < 该位置期望的 50% | 改 title/description，别重写正文 |
| P3 | 均位 8–20 + 曝光 ≥ 50 | 补内链/可引用结论 |
| P4 | 本地 ≥ 120 天没改 + 曝光 ≥ 50 | 人工复核 |

## CTR 要看位置，不要用统一阈值

同样 1% 的 CTR，均位 3 和均位 8 是两种问题。审计内置了一条粗略的期望曲线：

| 均位 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11–20 | >20 |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 期望 CTR | 28% | 15% | 10% | 7% | 5% | 4% | 3% | 2.5% | 2% | 1.5% | 1% | 0.5% |

只有「CTR 低于该位置期望的一半」才进 P2。换成这个口径后，P2 从 19 页收敛到 12 页，
`/zh/docs/config`（均位 8.1、CTR 1.91%）这类本来就正常的页被移出，避免瞎改标题。

## 竞品格局变了：官方文档在抢通用词

2026-12-01 搜 `opencode cli`，首页被官方 opencode.ai 的多语言文档（ru / ja / uk / ar / no…）和第三方速查站占满。
我们那页排在第 8 位、8,484 次曝光只有 0.47% CTR（该位置期望 2.5%），摘要还自称「Official documentation」——
既不是官方，也没有差异化理由让人点。

处理：把 `/en/cli-commands/` 的 title/description 改成「带示例的命令参考」（`OpenCode CLI Commands with Examples (v2)`），
去掉 Official 说法，强调 copy-paste 示例。这是 P2 的第一个实测改动，下周报告看 CTR 是否回升；
如果不回升，说明位置 8 的流量本来就拿不到，应该转去做官方文档不覆盖的内容（中文教程、排错、对比、MCP 实战）。

## 2026-12-01 首次运行的关键发现

1. **上游搬了目录**：文档从 `services/www/src/docs/content` 搬到 `services/site/src/docs/content`。
   `page-map.json` 的 `upstream.contentPath` 已更新，`fetch.mjs` 改为走共享的 `tree.mjs` 枚举，否则 docs:sync 会以为 66 页全被删除。
2. **上游已经有官方中文**：`zh/` 目录 73 页，其中 66 页与我们的 page-map 重合（另有 `zht` 繁体）。
   这意味着「翻译」不再是唯一路径，而是要先判断官方中文和我们的译文哪个更好。
3. **过时范围**：66 个映射页里 64 个的上游 sha 已变，43 个有曝光（合计 2,554 次曝光）。
   P0 的 7 页按曝光排序：`/zh/docs/intro`、`/zh/docs/configure/keybinds`、`/zh/docs/config`、
   `/zh/docs/develop/plugins`、`/zh/docs/troubleshooting`、`/zh/docs/migrating-to-v2`、`/zh/docs/cli`。
4. **上游新增 7 个 slug**：`build/plugins/gui`、`build/plugins/server`、`claude-agent`、`console/api/models`、
   `console/api/usage-export`、`console/harnesses/openclaw`、`enterprise`。已在 page-map 里标 `defer`，报告里会列出来。

## 2026-12-01 第一轮执行结果

按报告顺序同步了 P0 的 7 个页面（`index`、`cli/keybinds`、`config`、`build/plugins`、`troubleshooting`、`migrate-v1`、`cli`）：

- `docs:sync` 逐页「英文 → 中文」重译，`metadata`（title/canonical）保留，只换正文；
- 页面里只属于本站的内容（课程 CTA、教程内链等）用
  `{/* opencodeguide:local:start */}` 与 `{/* opencodeguide:local:end */}` 包起来，
  同步时会被提取并追加回新正文末尾；标记不成对会直接报错，不会静默丢内容；
- `npm run build` 通过：148 条 sitemap、付费墙闸门 0 泄露、148 页全部可生成；
- 审计复跑：上游已变从 **64 → 57**，P0 **0**，新增 P2 4 页、P3 1 页；
- `processed.json` 已更新到这 7 页的最新 sha，下次不会重复翻译。

**一个需要知道的坑**：页面维度和查询维度的覆盖率差异极大。`/zh/docs/config/` 28 天有 262 次曝光，但带 `page` 过滤的查询维度只返回 6 个查询、合计 8 次曝光（约 3%）——
这些中文文档页的曝光几乎全部来自被匿名化的长尾查询。所以 P2 的「改标题对齐主查询」对这些页杠杆有限，
优先看页面级 CTR 与 SERP 语言错配，不要拿 Top 10 查询当全貌。

## 流量驱动的文章更新（2026-12-01）

审计只覆盖映射到上游的 docs；但站点最大的流量页是一篇英文文章 `/en/how-to-update-opencode/`
（28 天 652 次点击）。它不在 docs 映射里，靠 GSC 周报才看见，正好补上「内容是否过时」的另一半：

1. **先排除误读**：该页点击 1,343 → 652、曝光 43,207 → 21,740，但均位 4.1 → 4.5 基本没动；
   90 天基线显示上一窗口日均是基线的 1.9×，当前 1.08×——是峰值回落，不是排名出事。
2. **再查内容**：文章还在写 v1 的 `autoupdate` 配置和 1.1.5 版本号，而 v2 已经改成
   `update: "auto" | "notify" | "disable"`（默认 `notify`），全局配置路径也是 `~/.config/opencode/opencode.json`。
3. **更新**：英文与中文两版都重写为 v2 语义，删掉不存在的 `updateChannel`、`"proxy"` 配置项和
   `mcp update` / `tui update` 命令，补上 `--method`、降级、GitHub 限流、代理环境变量。
4. **验证**：`npm run build` 通过；渲染产物里只剩「v1 兼容说明」中的 `autoupdate` 一词。

这类页面不在 `page-map` 里——2026-12-01 起审计已把它们纳入（`buildSourceIndex` + 趋势分层），
这次的 P5 就抓到了 `/en/opencode-mcp-playwright/`（239 → 70 次点击）和 `/en/mcp/`（60 → 37）。

## 第二轮内容更新：Playwright MCP 页从 41 行重写

`/en/opencode-mcp-playwright/` 是 P5 里最该处理的一页：点击 239 → 70、曝光 1,803、均位 5.2（没掉），
但正文只有 41 行、没有配置示例，而且还是 v1 的语义。对照上游 v2 文档后确认：

- v2 要求服务器放在 **`mcp.servers`** 下，v1 的 `mcp.playwright` 不再生效；
- `enabled: true` 的反面是 `disabled: false`，超时也从单值变成 `{ catalog, execution }`；
- v2 支持 `opencode mcp add <name> -- <command>` 直接写进配置。

重写内容：CLI 与手写配置两种接入、`opencode mcp list` / `/mcps` 验证、可验证的浏览器提示词、
超时与 `disabled` 说明、Chromium 安装与四类排错。`npm run build` 通过，渲染产物里 `mcp.servers`
出现 5 次、标题与摘要已更新。下周看 CTR 是否随内容深度回升。

另外 P4 浮出一个更高价值的候选：`/en/neovim-integration/`（2,167 曝光、本地已 320 天没改），
下一轮可以按同样的方式对照上游重写。

## 第三轮内容更新：Neovim 页的「事实纠错」

`/en/neovim-integration/` 有 2,167 次曝光、排第 6.8 位，但本地已 320 天没改。打开后发现不是「旧」，而是「错」：

- 推荐的插件写成 `opencode-ai/opencode.nvim`——GitHub 上不存在；真实插件是
  [`nickjvandyke/opencode.nvim`](https://github.com/nickjvandyke/opencode.nvim)；
- 配置里的 `backend = "ollama"`、Ghost Text、`:OpenCode Refactor` 都不是该插件的能力；
- 终端方案写的是 `opencode start`——v2 没有这个子命令（用 `opencode` 直接开 TUI）；
- `:%w !opencode run "..."` 把 buffer 管进 stdin，但 `opencode run` 只读参数，不读 stdin。

上游 v2 文档已经删掉 Neovim 页，但官方新增了 `opencode acp`（Agent Client Protocol）。重写为三条真实路径：
`opencode.nvim` 插件（`main` 支持 v2，稳定版只支持 v1）、ACP 客户端、toggleterm 终端，
加上 `opencode run` 一次性调用与排错。`npm run build` 通过；P4 从 7 页降到 6 页。

## 第 8 轮：多页争同一查询（cannibalization）

审计新增 `--with-queries`：对曝光最高的 20 个页面逐页拉主查询（每页一次 GSC 请求），
再聚合成「一个查询同时命中几个自己的页面」。2026-12-01 实测 17 个查询被多页争抢：

| 查询 | 总曝光 | 主要争抢页 |
| :--- | ---: | :--- |
| `opencode cli` | 2,124 | `/en/cli-commands/` 2,080（均位 8.7） |
| `opencode mcp` | 1,795 | `/en/mcp/` 1,757（8.0）、`/en/opencode-mcp/` 38（21.8） |
| `how to update opencode` | 1,173 | `/en/how-to-update-opencode/` 1,172（1.4） |
| `opencode cli update` | 274 | `/en/how-to-update-opencode/` 273（4.4） |

处理顺序写在报告里：先加内链把意图导到一个页，再合并正文，最后才考虑 canonical/重定向。
`/en/opencode-mcp/` 本身已经 `canonical: /en/mcp`，所以这次改的是 canonical 目标页 `/en/mcp`：
标题从关键词堆砌改成 `OpenCode MCP: Setup, Servers & Examples`，正文顶部补了 v2 的
`opencode mcp add` + `mcp.servers` 配置 quick start，并链到 `/en/mcp-configuration`、Playwright 页和工具目录。

## 第 9 轮：MCP 配置页与客户端页的事实纠错

上一轮把 `/en/mcp/` hub 改好之后，顺着它的内链检查了子页，发现两页也是编的：

- `/en/mcp-configuration/` 写的是 `mcp.context.persistence`、`mcp.tools.filesystem`——OpenCode 里没有这些字段；
  它却被 hub 链成「配置指南」。已按官方 v2 `mcp-servers` 文档重写为字段参考：`mcp.servers`、
  `type`/`command`/`cwd`/`environment`/`headers`/`oauth`/`disabled`/`codemode`/`timeout`/`protocol`/`pool`、
  `{env:NAME}` 替换、OAuth 与 SSH 回调、`mcp.timeout`、CLI 管理与常见错误。
- `/en/mcp-client/` 写的是「context serialization / state reconciliation」这类不存在的机制。已改为真实客户端行为：
  OpenCode 负责启动 stdio 子进程、连远程 HTTP、发现工具、处理 OAuth、按权限执行，
  以及 Code Mode（`tools.<server>.<tool>()`）、`pool`、`codemode` 与上下文成本。

`npm run build` 通过；P4 从 6 页降到 5 页。

## 第 10 轮：canonical 自检（会直接影响收录）

写了一个离线自检，扫 `app/**/page.mdx` 的 `alternates.canonical`，判三类问题：外部域名、缺失（会继承 layout 的站点级 canonical）、
指向本站其他路由（区分「错误」与「有意的合并」）。首扫 132 页出 9 个问题，修掉 4 个：

| 页面 | 原 canonical | 问题 |
| :--- | :--- | :--- |
| `/en/oh-my-opencode-best-practices/` | `https://opencode.com/docs/usage` | 外部错误域名，权重直接送走 |
| `/ko/opencode/` | 未写 | 继承 `/ko` 首页的 canonical |
| `/zh/opencode-vs-cursor-claude/` | 未写 | 继承 `/zh` 首页的 canonical |
| `/zh/opencode-zhong-wen/` | `/zh/docs/config` | 文不对题，把「中文支持」页并到配置页 |

剩下 5 个是**有意的合并**（`/en/opencode-mcp → /en/mcp`、`/zh/install → /zh/docs/intro` 等），报告里单列「需人工确认」，不自动改。
自检已接入每次审计，之后新页写错 canonical 会当场出现在报告里。

## 第 11 轮：内部链接自检 + Claude 页纠错

`npm run build` 只校验 zh docs 的内链，文章页不在覆盖范围内。审计新增 `auditLinks()`，扫 `app/**/page.mdx`
里的 markdown 与 JSX 站内链接，按路由索引判 404（课程课时等动态路由按前缀放行）。首扫出 6 条断链：

| 来源页 | 断链 | 处理 |
| :--- | :--- | :--- |
| `/en/docs/configure/agents` | `/en/docs/configure/{agent-skills,mcp-servers,permissions}` | 这三页只有中文版，改指 `/zh/docs/configure/*` 并标注 (Chinese) |
| `/zh/what-is-mcp` | `/cli-commands` | 改为 `/zh/docs/cli` |
| `/zh/docs/config`、`/zh/docs/develop/plugins` | `/build/plugins/{server,gui}` | 上游新增但未建页，指回 `/zh/docs/develop/plugins`，并写进 `linkRewrites` 防止下次同步再犯 |

同时重写了两版 Claude 页：它们都说「不能用 Claude Code 凭证」，链接的错误页其实存在但没提新方案，而 v2 已经有 **Claude Agent**
（复用 Claude 订阅 / Claude Code 登录，`claude auth login` → `/connect`）。
新内容区分「Anthropic API Key」与「Claude Agent」两条路径、模型 ID（`claude-agent/opus#high`）、
Claude Agent 不加载 Claude Code 的 settings/CLAUDE.md/hooks/MCP，以及常见报错。

## 第 12 轮：最后一页 P4 + 非内容页排除

`/en/opencode-mcp-use-cases/` 原来 347 行全是「用某个 MCP 服务器做代码分析」这类不可执行的描述，顶部还塞了中文提示块。
已重写为四个可复制的 workflow：Playwright 浏览器、Context7 查库文档、Sentry OAuth 排错、Everything 测通路，
每条带 `opencode mcp add` 命令和带断言的提示词，并注明「什么时候不该用 MCP」。

另外把 `/contact/`、`/privacy/`、`/refund-policy/` 从内容分层里排除——法务页即使有曝光也不是可优化内容。
结果：P4 归零，P2 12 → 11。

## 第 13 轮：metadata 质量门禁 + 纠正一个误判

上一轮说 Claude 页「链到不存在的错误页」是**判断错了**：`/en/opencode/errors/claude-credential-only-authorized/`
实际存在（在 `(docs)` 路由组下，我按错误路径 find 才没找到），审计的断链检查也没报它。那页真正的问题是只讲了
「必须用 API Key」，没提 v2 的 Claude Agent。已补上「有 Claude 订阅 / Claude Code 登录就走 Claude Agent」的分支，
并把 74 字符的标题缩到 46。

同时把 metadata 检查扩成质量门禁：解析器改成手工扫引号（字段值里含反引号时正则会被截断，之前误报了 4 个「缺 description」），
新增四类检查：缺 description、title 重复、title > 65 字符、description > 165 字符。结果：

- 缺 description 0（之前 4 个是解析器误报）
- title 重复 0
- 过长 2 → 0（Neovim、use-cases 的摘要各缩了十几字）
- canonical 错误 0、断链 0、标题摘要问题 0

## 第 14 轮：skills 文档对齐官方 + Anthropic 认证页重写

`/en/opencode-skills/`（1,109 曝光）整体不差，但对照上游 v2 有 4 处硬差异，已逐段修正：

| 项 | 原页面 | 官方 v2 |
| :--- | :--- | :--- |
| 兼容目录 | 只写 `.claude/skills` | 还有 `.agents/skills`（项目与全局） |
| 技能形态 | 必须在独立目录里的 `SKILL.md` | 也支持源根目录下的 `review.md` |
| 向上查找 | 到 git worktree 根为止 | 到文件系统根，且每个源最多向下 6 层 |
| 扩展来源 | 没有 | `skills: []` 可加本地目录与 HTTP 目录 |
| `name` 字段 | 必须等于目录名 | 只是展示名；真正的 ID 是目录名（kebab-case） |

另补了 `metadata.opencode/autoinvoke: false`（隐藏 skill 但不注销）与 `license`/`compatibility`「接受但不解释」的说明。

`/en/opencode-anthropic-auth/`（424 曝光）原文只有 38 行、只说「必须用 API Key」。已重写为两条路径：
Anthropic API Key（`/connect`、`auth list`、`{env:...}` 配置）与 Claude Agent（`claude auth login` →
`opencode auth login claude-agent`），并列出四类常见错误（凭据混用、shell 不一致、workspace 不对、key 过期）。

## 第 15 轮：安装页纠错（2,297 曝光）

`/en/installation/` 是 P2 里曝光最高的页，但内容错了三处：包名写成 `@opencode-ai/cli`（实际 `@opencode/cli`）、
把 npm 说成推荐方式（官方首推 `curl -fsSL https://opencode.ai/v2/install | bash`）、还教 `opencode init`
（v2 没有这个命令，首次运行就是 `opencode` 直接开 TUI）。整页已按官方 v2 重写：

- 安装脚本 + 包管理器（brew / npm / bun / pnpm / yarn / Vite+ / AUR / mise）对照表，含 postinstall 权限说明；
- 独立二进制下载（macOS / Windows / Linux glibc / musl）；
- 首次运行 `/connect` + `/models`，明确没有 init 步骤；
- 升级走 `opencode upgrade`；排错覆盖 PATH、npm `EACCES`、bun/pnpm 的 postinstall、Windows 仅脚本或 WSL2。

## 下一轮的高价值候选

`/en/docs/configure/agents/`（1,884 曝光）还是 v1 形状：配置键用 `agent`（单数）、权限用 `permission` 映射，
而 v2 是 `agents`（复数）+ `permissions` 列表（`- action: edit, resource: "*", effect: deny`）。这页需要按
上游 `agents.mdx`（350 行）整体重写。

## 第 16 轮：agents 配置页 v1 → v2

`/en/docs/configure/agents/`（1,884 曝光）整页还是 v1 形状：`"agent"` 单数、`permission` 映射、`tools` 段。v2 的实际写法：

- 配置键是 **`agents`**（复数），Markdown 文件放在 `~/.config/opencode/agents/` 或 `.opencode/agents/`；
- 权限是**有序列表** `{ action, resource, effect }`，**最后一条匹配生效**，所以先宽后严；
- `mode` 三值（primary / subagent / all），`default_agent` 选默认主智能体；
- 内置 build / plan / general / explore，用同 ID 覆盖；
- 新字段：`steps`、`hidden`、`color`、`disabled`、`request`（V2 只保留不发送）；
- 明确列出停止使用的 v1 字段：`temperature`、`top_p`、`prompt`、`permission`、`tools`、`disable`、`maxSteps`。

已按上游 `agents.mdx` 整体重写（含 Markdown 与 JSONC 两种示例、合并/优先级、权限动作表）。

## 第 17 轮：what-is-opencode 的事实重写

`/en/what-is-opencode/`（1,283 曝光）是本站最误导的一页：它说 OpenCode「完全本地、离线优先、代码不出机器」，
还编了 `opencode start --task`、**Swarm Mode**、**SuperMemory**、Node.js kernel、50+ 插件这些不存在的能力。

重写后的准确口径：

- OpenCode 是开源编码智能体，终端 TUI / 桌面 / Web 三个前端共用本地引擎与后台服务；
- **「本地」指工具与会话在本地，推理默认走云端 provider**；要离线得把 provider 指向 Ollama 之类的本地运行时；
- 组成：providers、agents（含 subagent）、tools/permissions、MCP、skills、`opencode.jsonc`；
- 快速开始：安装脚本 → `opencode` → `/connect` → `/models`；
- 明确「不是什么」：不是模型、不是 VS Code 插件、不是沙箱、默认不离线。

这也顺带修正了 P5 里「曝光腰斩」那一页的内容质量——流量下滑未必是排名，但内容至少不能再是编的。

## 第 18 轮：Ollama 指南的事实重写

`/en/opencode-with-ollama/`（970 曝光）原来教的是：`~/.opencode/config.json`、`OPENCODE_MODEL_PROVIDER` /
`OPENCODE_BASE_URL` / `OPENCODE_MODEL_NAME` 环境变量、`opencode health --check-model`——这些在 v2 里全都不存在。

实际机制（官方 `models.mdx`）：

- OpenCode 自动发现 `127.0.0.1:11434` 上的 Ollama 模型，模型 ID 是 `ollama/<model>`（如 `ollama/gemma3:4b`）；
- `/models` 选择或配置 `"model": "ollama/gemma3:4b"` 设为默认；
- 换 host/port 用 `providers.ollama.settings.baseURL`（OpenAI 兼容 URL），发现仍走同前缀的原生 API；
- 用 `"plugins": ["-opencode.provider.ollama"]` 可关闭自动发现；
- 能力（上下文、视觉、工具调用）由 Ollama 上报，embedding-only 模型会被排除。

重写后还加了「本地 agent 的真实限制」与四类排错，不再承诺「免费且更快」。

## 第 19–20 轮：批量导入官方中文，P1 归零

上游 `zh/` 已有 73 页官方中文。对「上游已变、曝光 <100」的 P1 页面，重新翻译的性价比很低，于是新增
`scripts/docs-sync/import-zh.mjs`：拉取官方 `zh/<slug>.mdx`，走同一套 transform（剥 frontmatter、重写内链、
CodeTabs 转 JSON 属性），再用 generate 更新正文——已有页面的 metadata（title/canonical/hreflang）原样保留；
带 `opencodeguide:local:*` 标记的本地区块也会保留，避免官方译文覆盖课程 CTA 和教程入口。

- 支持目录型页面：`zh/build.mdx` 不存在时回退 `zh/build/index.mdx`；
- 导入前先 `--dry-run` 看标题与正文规模；
- 顺手处理两类上游特有链接：`/assets/*` 我们不托管，保留文字去掉链接；未建页面的 slug
  （`/enterprise`、`/claude-agent`、`/console/api/models` 等）写进 `linkRewrites` 指向现有页面。

结果：两次导入 66 页（含重新 fetch 到最新 commit `88e5f30` 后全量重导），**P1 从 57 降到 0**，
上游已变 0 页；过程中暴露的 12 条断链全部修掉，断链 0、canonical 0、标题摘要 0。build 通过。

## 第 21 轮：skills 详情页进 sitemap

第 1 轮审计就发现 `/en/skills/[slug]` 有曝光却不在 sitemap：`app/sitemap.ts` 遍历的是静态 `page.mdx`，
动态 `[slug]` 一律跳过，课程有补充逻辑、skills 没有。这轮补上：

- 读 `content/skills/{en,zh}` 的 id 集合，为每个存在的语言生成 `/{locale}/skills/<id>/`；
- 带 en / zh-CN hreflang（两种语言都有对应文件才生成 alternates）；
- 结果：sitemap 148 → **160 条**，hreflang 36 → **60 条**，`assert-sitemap` 全部有对应页面。

## 第 23 轮：给导入脚本补测试

`import-zh` 是「定期同步」的写入口，之前没有测试。把三个纯函数抽到 `scripts/docs-sync/zh-import.mjs` 并覆盖：

- `zhSourceCandidates()`：先 `<slug>.mdx`、再 `<slug>/index.mdx`（目录型页面）；
- `stripUnhostedAssetLinks()`：去掉 `/assets/*` 链接但保留文字，不误伤普通内链；
- `cleanZhTitle()`：压缩空白、去首尾。

`npm run docs:test` 已加进周更工作流的离线测试步骤，现在 CI 跑的是 seo / content / docs 三套（15 + 27 + 3）。

## 第 24 轮：导入完整性校验 + 仓库瘦身

批量导入 66 页之后，做了一次完整性校验：逐页对比本地正文行数与官方 `zh/` 源文件行数（允许 0.8–1.25 的比例，
因为 transform 会合并/拆分行）。结果 **66/66 全部在区间内，0 个异常、0 个缺失**——导入没有截断。

提交前检查还发现一个仓库问题：`.upstream/tree.json` 是 4.5 MB 的上游目录枚举缓存，每次 fetch 都会变，
周更提交会每周塞进一个 4.5 MB 的 diff。它本来就能重新生成，已从 git 移除并写进 `.gitignore`；
工作流提交时也改成显式列出 `manifest.json` / `processed.json` / `content/`。

## 需要拍板的决策：官方中文怎么用

短期的推荐做法（不需要改代码）：

1. 先跑 `npm run docs:sync -- --only <P0 slugs>`，仍然是「英文 → 中文」重译，保证流程不断；
2. 对 P0 页额外看一眼官方 `zh/` 对应文件，如果官方译文更准（尤其术语），把它的措辞吸收进来；
3. 观察 2–3 周后，如果官方中文更新更及时、质量稳定，再考虑把 `translate.mjs` 换成「以官方 zh 为源 + 人工校对」，
   这属于流水线结构改动，需要单独评估（会改变翻译缓存键和 `processed.json` 语义）。

不建议现在就整体切换到官方中文：我们的译文有术语表和既有 SEO 文案，直接替换会带来一批不可控的 diff。

## 限制与口径

- **sha 变了不等于内容重要**：上游可能只改了一个词；`docs:sync` 会真的 diff 正文，审计只负责排优先级。
- **GSC 查询维度有匿名化长尾**：品牌/非品牌词覆盖率约 54%，页面维度完整；本审计只用页面维度。
- **defer 页面不参与 P0/P1**：它们只出现在「上游新增页面」清单里，避免把未规划的内容算成待办。
- **外部映射（如 `api` → opencode.ai）跳过**：没有本地文件，也没有曝光可 join。
- **本地修改时间取 git 日期**：未入库文件回退到 mtime。
- **GSC 的 `#anchor` 行要合并**：同一页面的站内锚点会被 GSC 当成独立 URL 返回，审计按归一化 URL 把点击/曝光相加；
  否则主页面会被某条锚点记录覆盖（实测把 19,147 曝光的页误判成 25 曝光）。
- **官方中文按「与英文同版本」处理**：`import-zh` 会把 processed sha 记成英文 sha。如果某页官方中文明显滞后于英文，
  用 `npm run docs:sync -- --only <slug>` 重译覆盖；`auto_sync` 只保证「跟到最新 zh」，不判断 zh 的时效。

## 相关文件

- `scripts/content/audit.mjs`：审计主体（判定 + Markdown + CLI）
- `scripts/content/audit.test.mjs`：13 个离线用例（含结构漂移、官方中文、路径自动探测）
- `scripts/docs-sync/tree.mjs`：上游 docs 枚举（根目录英文 + 语言目录统计），docs-sync 与审计共用
- `scripts/docs-sync/page-map.json`：slug → 本地 URL 映射；`upstream.contentPath` 已指向 `services/site`
- `.github/workflows/gsc-weekly.yml`：每周跑 GSC + 审计并提交 `reports/`
