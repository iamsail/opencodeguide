# TASK113 · 内容更新循环（官网漂移 × 点击数据）

- 状态：循环已跑通；2026-12-01 已同步 P0 的 7 个页面并通过构建，剩 57 个 P1 待办；官方中文策略待定
- 日期：2026-12-01
- 分支：`dev`

## 背景

用户目标：定期根据 opencode.ai 官网内容更新我们的内容（尤其是过时内容），并结合自己的点击数据做针对性优化。

已有基础：

- `scripts/docs-sync`：从 `anomalyco/opencode` 拉英文 MDX → `claude -p` 翻译 → 写回 `/zh/docs/*`；
  用 `.upstream/manifest.json`（上游 blob sha 快照）+ `.upstream/processed.json`（我们最后同步的 sha）做 diff。
- `reports/gsc/*`：每周 GSC 周报（页面/查询/曝光/点击）。

缺口：两者没有连起来——知道哪页过时，但不知道哪页值得先修；知道哪页有流量，但不知道内容是否陈旧。

## 实现

| 文件 | 作用 |
| :--- | :--- |
| `scripts/content/audit.mjs` | 审计主体：上游 sha 对比 + GSC 页面指标 join + 分层（P0–P4）+ Markdown/JSON |
| `scripts/content/audit.test.mjs` | 13 个离线用例（含结构漂移、官方中文、路径自动探测、CLI） |
| `scripts/docs-sync/tree.mjs` | 上游 docs 枚举：根目录英文 slug + 语言目录统计（fetch 与审计共用） |
| `scripts/docs-sync/fetch.mjs` | 改用 `tree.mjs`，只取根目录英文源，语言目录不再被当成未知 slug |
| `scripts/docs-sync/page-map.json` | `upstream.contentPath` 改到 `services/site`；新增 7 个上游 slug（`defer`） |
| `.github/workflows/gsc-weekly.yml` | 周一 GSC 周报后跑审计，提交 `reports/`（gsc + content-audit） |
| `docs/content/refresh-loop.md` | 循环说明、分层口径、决策点与限制 |

`npm run content:audit` / `content:audit:refresh` / `content:test`。

## 2026-12-01 的关键发现

1. **上游搬目录**：`services/www/src/docs/content` → `services/site/src/docs/content`。
   旧配置下审计会把 66 页全部误判为「上游已删除」；已修 page-map，并给审计加了自动探测。
2. **上游已有官方中文**：`zh/` 73 页、`zht/` 73 页，另有 14 种语言；其中 66 页与我们的 page-map 重合。
   `docs-sync` 仍走「英文 → 中文」重译，是否切换官方中文需要决策（见 `docs/content/refresh-loop.md`）。
3. **真实漂移**：66 个映射页中 **64 个** 上游 sha 已变；43 个有曝光（合计 2,554 次曝光）。
   P0（曝光 ≥ 100）7 页：`/zh/docs/intro`、`/zh/docs/configure/keybinds`、`/zh/docs/config`、
   `/zh/docs/develop/plugins`、`/zh/docs/troubleshooting`、`/zh/docs/migrating-to-v2`、`/zh/docs/cli`。
4. **上游新增 7 个 slug**：`build/plugins/gui`、`build/plugins/server`、`claude-agent`、`console/api/models`、
   `console/api/usage-export`、`console/harnesses/openclaw`、`enterprise`（已 `defer`）。

## 第一轮内容更新（2026-12-01）

- `docs:sync --only cli/keybinds,config,build/plugins,troubleshooting,migrate-v1,cli --no-build` + 单独先跑 `index`，7 页全部 update-in-place（`migrate-v1` 走 create 但保留了 metadata）。
- `metadata` 的 title/canonical 未被改动；`build/plugins` 从 1,723 行降到 109 行是因为上游把这页缩成了概览（上游 121 行）。
- `npm run build` 通过（148 页、sitemap 148 条、付费墙 0 泄露）。
- 审计复跑：changed 64 → 57，P0 0，P2 4，P3 1。
- 发现：文档页的查询维度覆盖率极低（`/zh/docs/config/` 262 曝光只对应 8 次可见查询曝光，约 3%），
  P2 的标题优化不能依赖 Top 查询，需另找依据（SERP 语言错配 / 页面级 CTR）。

## 2026-12-01 追加：流量驱动的高流量文章更新

- GSC 周报 + 90 天基线确认 `/en/how-to-update-opencode/` 的 -691 点击是峰值回落（当前 1.08× 基线）。
- 但文章内容确实停留在 v1：`autoupdate`、`updateChannel`、`"proxy"` 配置、`mcp update` 等 v2 已不适用。
- 英文 + 中文两版重写为 v2 `update` 语义（默认 `notify`、全局配置才生效、自动安装不重启服务），
  补 `--method`、降级、GitHub 限流与 `HTTP(S)_PROXY`；`npm run build` 通过。
- 结论：审计要覆盖「有流量但无上游映射」的文章（下一步）。

## 2026-12-01 追加：审计扩到全站

- 新增 `buildSourceIndex()`：app 页面路由还原（去 route group）、skills → `content/skills/*`、课程 → `content/courses/*.json`；
  `collectLocalInfo` 统一补 git 日期。实测 107 个有曝光页全部找到源文件（0 缺失）。
- 新的 P5「流量明显下滑」：点击 ≤ 上窗口 70%（上窗口 ≥ 50）或曝光腰斩（上窗口 ≥ 500）。
  实测 4 页：`/en/opencode-mcp-playwright/`（239→70）、`/en/mcp/`（60→37）、
  `/en/oh-my-opencode/quick-start/`（24→16）、`/en/what-is-opencode/`（曝光 2,443→1,283）。
- P2 从 4 页扩到 19 页（`/en/cli-commands/` 8,484 曝光 / 0.47% CTR 居首），P4 8 页。
- `content:test` 13 → 17（路由还原、源文件索引、P5 触发与边界）。

## 2026-12-01 追加：CTR 改为位置感知 + 第一个 P2 实测改动

- P2 从「CTR ≤ 2%」改成「CTR < 该位置期望的 50%」（期望曲线 1→28% … 8→2.5% … 11–20→1%）。
  P2 由 19 页收敛到 12 页；`/zh/docs/config`（均位 8.1、1.91%）被移出，避免误改。
- 新 P2 首位是 `/en/how-to-update-opencode/`（21,740 曝光、3.00% CTR、位置期望 7%）和
  `/en/cli-commands/`（8,484 曝光、0.47%、期望 2.5%）。
- 查 SERP：`opencode cli` 已被官方多语言文档与第三方速查站占满，我们排第 8 且摘要自称 Official。
  已把 `/en/cli-commands/` 的 title/description 改为 `OpenCode CLI Commands with Examples (v2)`，
  去掉 Official，强调 copy-paste 示例；`npm run build` 通过。下周看 CTR 是否回升。
- `content:test` 17 → 19（期望曲线、P2 边界）。

## 2026-12-01 追加：Playwright MCP 页重写 + 修改日期口径

- `/en/opencode-mcp-playwright/` 从 41 行重写为完整指南：`mcp.servers` 配置（v1 的 `mcp.playwright` 已失效）、
  `opencode mcp add`、`opencode mcp list`/`/mcps`、示例提示词、超时/`disabled`、Chromium 安装与排错。
  原因：P5、239→70 点击、均位 5.2 没掉，但内容只有 41 行且是 v1 语义。`npm run build` 通过。
- 审计的「本地最后修改」改为：工作区有未提交改动的文件按 mtime 算（新增 `gitDirtyFiles`），
  否则刚改完的页会继续显示旧 commit 日期，误导 P4。`content:test` 19 → 20。
- 新的 P4 候选：`/en/neovim-integration/`（2,167 曝光、320 天未改）。

## 2026-12-01 追加：Neovim 页事实纠错

- `/en/neovim-integration/`（2,167 曝光、320 天未改）不是过时而是错误：插件名 `opencode-ai/opencode.nvim` 不存在
  （真实为 `nickjvandyke/opencode.nvim`，main 支持 v2、稳定版支持 v1）、`backend = "ollama"`/Ghost Text 属编造、
  `opencode start` 子命令不存在、`:%w !opencode run` 与 CLI 行为不符。
- 重写为三条真实路径：opencode.nvim（lazy.nvim 配置 + 上下文占位符）、`opencode acp`（ACP 客户端，官方 Zed 示例）、
  toggleterm 终端；补 `opencode run` 一次性调用与排错。build 通过；P4 7 → 6。
- 教训：只对「有上游映射」的页能自动判过时；无映射页必须人工核对事实，不能只看日期。

## 2026-12-01 追加：cannibalization 检测 + MCP hub 改写

- 审计加 `--with-queries`：对 Top 20 页面逐页拉主查询（GSC page filter），聚合出「一个查询命中多个自家页面」。
  实测 17 个：`opencode cli` 2,124（cli-commands 2,080）、`opencode mcp` 1,795（/en/mcp 1,757、/en/opencode-mcp 38）、
  `how to update opencode` 1,173、`opencode cli update` 274。
- 发现 `/en/opencode-mcp/` 已 canonical 到 `/en/mcp`，所以改 canonical 目标页：标题改为
  `OpenCode MCP: Setup, Servers & Examples`，顶部补 `opencode mcp add` + `mcp.servers` quick start，补三条内链。
- `gsc-weekly` 工作流现在带 `--with-queries` 并注入 `GSC_SERVICE_ACCOUNT_JSON`。
- `content:test` 20 → 22（cannibalization 聚合与阈值）。

## 2026-12-01 追加：MCP 配置页 / 客户端页纠错

- `/en/mcp-configuration/`：原内容是编造的 `mcp.context.persistence`、`mcp.tools.filesystem`，而 hub 刚把它链成
  配置指南。按官方 v2 重写为字段参考（`mcp.servers`、local/remote 字段表、`{env:NAME}`、OAuth/SSH 回调、
  `mcp.timeout`、CLI 管理、6 个常见错误）。
- `/en/mcp-client/`：原内容是「context serialization / state reconciliation」等不存在的机制，改为真实客户端职责
  （stdio/HTTP、工具发现、OAuth、权限、Code Mode、pool、上下文成本）。
- `npm run build` 通过；P4 6 → 5。

## 2026-12-01 追加：canonical 自检

- 新增 `checkCanonical()` / `auditMetadata()`：扫描 `app/**/page.mdx`，报「外部域名 / 缺失 / 指向他页」三类。
  缺失会继承 layout 的站点级 canonical（`/ko`、`/zh`），等于让文章不被单独收录。
- 首扫 132 页 9 个问题，修 4 个：`oh-my-opencode-best-practices` 的 `opencode.com` 外部域名、
  `ko/opencode` 与 `zh/opencode-vs-cursor-claude` 缺失、`zh/opencode-zhong-wen` 错指配置页。
- 保留 5 个有意合并（`/en/opencode-mcp → /en/mcp` 等），报告单列供人工确认。
- `content:test` 22 → 24；build 通过；P4 5 → 3。

## 2026-12-01 追加：内部链接自检 + Claude 页重写

- 新增 `auditLinks()`：扫 `app/**/page.mdx` 的 markdown/JSX 站内链接，按 `buildSourceIndex()` 路由判 404；
  课程课时按前缀放行。首扫 6 条断链，已修：EN agents 三连链（EN 无 configure 子树，改指中文并标注）、
  zh what-is-mcp 的 `/cli-commands`、zh config/plugins 指向上游新增未建页的 `/build/plugins/{server,gui}`
  （指回 hub 并补 `linkRewrites`）。
- 重写 EN/ZH `opencode-claude`：原文称「不能用 Claude Code 凭证」（错误页其实存在，但只讲 API Key）；
  v2 实际有 Claude Agent（Claude 订阅 / Claude Code 登录，`claude auth login` → `/connect`）。
  新文区分 API Key 与 Claude Agent、模型 ID、不加载的 Claude Code 配置、常见报错。
- `content:test` 24 → 25；build 通过；P4 3 → 2；断链 6 → 0。

## 2026-12-01 追加：use-cases 重写 + 非内容页排除

- `/en/opencode-mcp-use-cases/`（P4 最后一页）：347 行抽象描述 → 四个可执行 workflow（Playwright / Context7 / Sentry /
  Everything），含命令、带断言的提示词、反模式；去掉英文页里的中文提示块与 self-hreflang。
- `isNonContentRoute()`：`/contact`、`/privacy`、`/refund-policy` 不参与 P2/P4 分层。
- P4 2 → 0，P2 12 → 11，断链 0，canonical 错误 0；`content:test` 25 → 26；build 通过。

## 2026-12-01 追加：metadata 质量门禁

- `extractMetadataField()` 改为手工扫引号（含反引号的值不再被正则截断；之前 4 个「缺 description」是误报）。
- 新增质量检查：缺 description、title 重复、title > 65、description > 165；报告单列「标题/摘要」。
- 修正上一轮误判：Claude 凭证错误页**存在**（`app/(main)/en/(docs)/opencode/errors/...`），只是没提 Claude Agent；
  已补分支说明并把标题从 74 字符缩到 46。
- 缩掉 Neovim / use-cases 两条超长 description；标题摘要问题 2 → 0。
- `content:test` 26 → 27；build 通过。

## 2026-12-01 追加：skills 对齐官方 + Anthropic 认证页

- `/en/opencode-skills/`：补 `.agents/skills`、根目录 `.md` 技能、`skills: []` 扩展源、向上查到文件系统根 + 6 层限制；
  修正 `name`（展示名）与目录 ID 的关系；补 `metadata.opencode/autoinvoke`。
- `/en/opencode-anthropic-auth/`：38 行「必须用 API Key」重写为 API Key / Claude Agent 两条路径 + `opencode auth list`
  + 四类常见错误。
- build 通过；审计各项仍为 0（canonical/断链/标题摘要）；P4 0。

## 2026-12-01 追加：安装页纠错

- `/en/installation/`（2,297 曝光）：`@opencode-ai/cli` → `@opencode/cli`；npm 不再是「推荐」；删除不存在的
  `opencode init`；补安装脚本、8 种包管理器、独立二进制、首次运行 `/connect`、升级与 4 类排错。
- 新发现：`/en/docs/configure/agents/`（1,884 曝光）是 v1 形状（`agent` 单数 + `permission` 映射），
  v2 为 `agents` + `permissions` 列表，待整体重写。

## 2026-12-01 追加：agents 配置页重写

- `/en/docs/configure/agents/`（1,884 曝光）：`agent` → `agents`，`permission` 映射 → `permissions` 有序列表，
  删除 `tools` 段；补 Markdown/JSONC 两种定义、mode 与 default_agent、四个内置 agent、steps/hidden/color/disabled/request、
  合并与优先级、v1 弃用字段清单。
- build 通过；审计 canonical/断链/标题摘要均 0。

## 2026-12-01 追加：what-is-opencode 事实重写

- `/en/what-is-opencode/`（1,283 曝光）删除「离线优先 / 代码不出机器」、`opencode start --task`、
  Swarm Mode、SuperMemory、Node.js kernel 等编造内容；改为本地编排 + provider 推理的准确口径，
  补 TUI/桌面/Web、agents/tools/MCP/skills、快速开始与「不是什么」。
- build 通过；审计 canonical/断链/标题摘要均 0。

## 2026-12-01 追加：Ollama 指南重写

- `/en/opencode-with-ollama/`（970 曝光）：删除 `~/.opencode/config.json`、`OPENCODE_MODEL_PROVIDER` 等环境变量、
  `opencode health --check-model`（v2 均不存在）；改为自动发现 `ollama/<model>`、`/models` 选择、
  `providers.ollama.settings.baseURL` 换地址、`plugins` 关闭发现、能力上报与四类排错。
- build 通过；审计各项 0。

## 2026-12-03 追加：官方中文导入，P1 归零

- 新增 `scripts/docs-sync/import-zh.mjs`：直接导入上游 `zh/` 官方译文（不调翻译模型），
  复用 transform/generate，保留本地 metadata；支持 `--only` / `--all` / `--dry-run` 与 `zh/<slug>/index.mdx` 回退。
- 先导入 3 页验证质量，再批量导入全部 P1；期间上游 dev 从 4893de4 前进到 88e5f30，重新 fetch 后全量重导 66 页。
- 断链 12 → 0：`/enterprise`、`/claude-agent`、`/console/api/models|usage-export`、`/console/harnesses/openclaw`
  写入 `linkRewrites`；`/assets/*` 导入时保留文字去掉链接。
- 结果：P1 57 → 0，上游已变 0；canonical 0、断链 0、标题摘要 0；build 通过。

## 2026-12-03 追加：skills 详情页进 sitemap

- `app/sitemap.ts` 补 `getAllSkills('en'/'zh')` 的动态条目（en / zh-CN hreflang），修掉第 1 轮就发现的
  「skills 有曝光但不在 sitemap」；sitemap 148 → 160 条、hreflang 36 → 60 条，assert-sitemap 通过。
- 审计不受影响：P1 0、断链 0、canonical 0、标题摘要 0。

## 2026-12-03 追加：工作流改为自动同步

- `gsc-weekly.yml` 改名 **Weekly SEO & Content Sync**，步骤：离线测试 → GSC 周报 → fetch + import-zh --all →
  `npm run build` 校验（失败不提交）→ 审计 → 提交内容与报告。
- `auto_sync=false` 时保持「只出报告」；上游出现未声明 slug 时 fetch 失败、工作流变红，提醒补 page-map。
- 本地按同样顺序验证过：fetch 到 `88e5f30`、import 66 页、build 通过、审计 P1 0/断链 0/canonical 0。

## 2026-12-03 追加：import-zh 测试

- 抽出 `scripts/docs-sync/zh-import.mjs`（候选路径、`/assets` 链接剥离、标题清洗），新增 3 个离线用例；
  `npm run docs:test` 接入周更工作流的测试步骤。
- 三套测试：seo 15 / content 27 / docs 3。

## 2026-12-03 追加：导入完整性校验 + tree.json 瘦身

- 逐页对比本地正文行数与官方 zh 源（比例阈值 0.8–1.25）：66/66 通过，0 异常、0 缺失，确认批量导入无截断。
- `.upstream/tree.json`（4.5 MB）移出 git 并加入 `.gitignore`；工作流提交改为显式路径
  （`manifest.json` / `processed.json` / `content/`），避免每周 4.5 MB diff。

## 2026-12-08 追加：周更第一次跑挂了，修复容错

- 2026-12-07 首次定时运行在「同步上游文档」失败：上游新增 `console/api/batches` 未在 page-map 声明，fetch 按设计退出 1。
- 修复：`fetch.mjs` 新增 `--lenient`（未知/缺失 slug 只警告），工作流改用；`console/api/batches` 标 `defer`
  （官方 zh 尚未提供该页）。
- 重新 fetch 到 `4802b22` 并全量导入后，上游把 API 链接改成 `/build/api`，造成 38 条断链；
  `linkRewrites` 增加 `/build/api → https://opencode.ai/v2/docs/api` 并修正现有文件，断链归零。
- 另：仓库仍缺 `GSC_SERVICE_ACCOUNT_JSON` secret，周报与逐页查询会被跳过，需要用户在 GitHub 配置。

## 2026-12-08 追加：确定「纯内容同步」为默认模式

- 用户决定不配 `GSC_SERVICE_ACCOUNT_JSON`：周更只同步官网内容 + 构建 + 审计（无曝光分层）；
- 工作流把无 secret 的提示改为 notice，并在 Job Summary 注明「纯内容同步模式」；
- 点击数据改为本地按需跑（`seo:gsc` + `content:audit --with-queries`），命令写进 `docs/seo/gsc-weekly-report.md`。

## 2026-12-08 追加：修复 GSC 锚点变体覆盖 bug

- `indexGscPages` / `lookupGscPage` 之前对同一 canonical URL 是「后写覆盖」，而 GSC 会把 `#section` 当独立 URL 返回。
  结果 `/en/how-to-update-opencode/` 被最后一条锚点行（25 曝光）覆盖，误报成「0 点击」。
- 改为合并（点击/曝光相加、CTR 重算、均位按曝光加权），补回归用例；`content:test` 28/28。
- 修复后该页真实数据为 540 点击 / 19,719 曝光（仍比上一窗口 1,265 / 41,782 低，属峰值回落）。

## 验证

- `npm run content:test` → 27/27；`npm run seo:test` → 15/15（过滤器透传 + 90 天基线用例）。
- `npm run docs:sync -- --dry-run` 用新路径跑通：fetch 73 个文件、diff 出 64 个待处理页，未写译文。
- `npm run content:audit:refresh` 实测：live commit `4893de4`，64 页漂移，P0 7 页，产出
  `reports/content-audit/2026-11-28.md|json`。
- 结构变化用例：所有页判为删除时给出 `structureWarning`，不再静默输出「66 页被删」。

## 待办 / 决策点

1. 是否按 P0 顺序跑 `docs:sync`（会调用 `claude -p` 翻译，产生正文改动）。
2. 官方中文策略：继续重译 / 以官方 zh 为源 + 校对 / 混合。建议先观察 2 周再定。
3. 7 个 `defer` 页面是否纳入站点（需要 localUrl、侧边栏、导航）。
4. GSC 页面维度目前覆盖 54% 点击；若要更细的「页 × 查询」归因，需要给采集脚本加一组 `query×page` 请求。
5. 审计目前只覆盖 docs 映射页；skills/articles 的陈旧度还没有数据源（可考虑用 git 日期 + GSC 曝光粗排）。
