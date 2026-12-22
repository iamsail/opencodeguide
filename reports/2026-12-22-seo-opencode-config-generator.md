# 2026-12-22 · SEO B 线 · OpenCode 配置生成器工具页（SAI-23）

## 声明（数据源与口径）

- 任务：Paperclip SAI-23（新 SEO 资产，新工具页，不改现有页 title/H1/正文）。
- 字段来源：仓库内配置文档镜像（`app/(zh)/zh/docs/config/page.mdx`、`app/(main)/en/(docs)/mcp-configuration/page.mdx`、`app/(zh)/zh/docs/providers/page.mdx`、`app/(zh)/zh/docs/configure/{permissions,agents,models}/page.mdx`、`app/(zh)/zh/docs/console/models/page.mdx`、`app/(main)/en/(docs)/opencode-with-ollama/page.mdx`、`app/(zh)/zh/docs/migrating-to-v2/page.mdx`）。未调用任何外部 skill/付费 API；无 Semrush、无真实付费调用。
- 意图证据：`reports/gsc/2026-12-10.json`（窗口见该文件 meta；口径：GSC 全量导出的报告产物）。其中真实出现的配置类查询示例：`best opencode config`、`opencode config`、`opencode config file`、`opencode config location`、`opencode config mcp`、`opencode config agents`、`opencode.json`、`~/.config/opencode/opencode.json`、`macos opencode config` 等；相关落地页含 `/en/mcp-configuration/`、`/en/docs/configure/agents/`、`/zh/docs/config/`。
- 口径说明：本报告只覆盖本次工作树改动（未 commit/push）。

## 交付物

- 新路由：`/en/tools/opencode-config-generator/`（英文优先；暂无中文版，见未覆盖项）。
- 新文件：
  - `app/(main)/en/tools/opencode-config-generator/page.tsx`（metadata/canonical/SoftwareApplication+FAQPage JSON-LD、首屏直答、工具、字段表、FAQ、相关指南、课程 CTA）
  - `components/tools/opencode-config-generator.tsx`（纯客户端表单 + JSON 输出：复制/下载/分享链接/重置、校验错误与 warning 展示）
  - `lib/tools/opencode-config.ts`（纯逻辑：providers/MCP/权限预设/agent 生成、校验、字段来源表、FAQ 文案）
  - `scripts/tools/opencode-config.test.mjs`（15 个单元测试）
- 内链改动（仅加一行自然上下文链接，未改任何 title/H1/正文/CTA）：
  - `app/(main)/en/(docs)/mcp-configuration/page.mdx` → Related guides 增加工具页链接
  - `app/(main)/en/(docs)/docs/configure/agents/page.mdx` → 同上
  - `app/(main)/en/(docs)/opencode-with-ollama/page.mdx` → 同上
  - `app/(zh)/zh/docs/config/page.mdx` → 正文末尾增加一句链接（4 行 diff）
- 未触碰：`/en/how-to-update-opencode/`、`/en/cli-commands/`、`/en/mcp/`、`/en/installation/` 等 A 线页面（`git status` 可核对）。

## 配置字段来源（生成器实际发出的键）

| 生成键 | 来源页 |
| --- | --- |
| `$schema` | `/zh/docs/config`（Schema 段） |
| `model` | `/zh/docs/config`（模型段，`provider/model` 形式） |
| `providers.<id>.env`、`providers.<id>.settings.baseURL` | `/zh/docs/providers` |
| `mcp.servers.<name>`（v2 形状 `type` + `command`/`url`） | `/en/mcp-configuration`、`/en/mcp` |
| `permissions[]`（`action/resource/effect`，后匹配生效） | `/zh/docs/configure/permissions` |
| `agents.<id>`（`description/mode/system/permissions`） | `/en/docs/configure/agents` |
| `agents.title.model`（v1 `small_model` 的 v2 替代） | `/zh/docs/migrating-to-v2` |
| `experimental.image_generate.model` | `/zh/docs/config`（实验性设置） |

**刻意不放进生成器的字段（不可核实/已废弃）**：`small_model`、`temperature`（v2 已移除，FAQ 中说明）；MCP 只给仓库文档中逐字出现过的示例（playwright / everything / context7），**没有** filesystem/github（仓库文档未逐字给出其命令行）。不自创任何配置键；未核实字段一律不发。

MCP/权限/agent 均为典型示例并标注「需自备命令/环境变量」；页面与 FAQ 明确不收集密钥、全部本地计算。

## 内链与回链

- 进（4 个已存在页 → 新工具页，构建产物 HTML 已核对含 `href="/en/tools/opencode-config-generator/"`）：`/en/mcp-configuration/`、`/en/docs/configure/agents/`、`/en/opencode-with-ollama/`、`/zh/docs/config/`。
- 出（新页 → 已存在页，构建产物核对存在）：`/en/installation/`、`/en/cli-commands/`、`/en/mcp/`、`/en/mcp-configuration/`、`/en/docs/configure/agents/`、`/zh/docs/config/`；课程 CTA：`/en/courses/ai-coding-workflow/`、`/zh/courses/ai-coding-workflow/local-first-vs-cloud/`（免费试听第 1 节）。
- sitemap：`app/sitemap.ts` 自动扫描 `app/**/page.*`，新页自动进 sitemap；构建产物 `out/sitemap.xml` 含 1 条 `/en/tools/opencode-config-generator/`。

## 验证命令与结果（实跑）

| 命令 | 结果 |
| --- | --- |
| `node --test scripts/tools/opencode-config.test.mjs` | ✅ 15/15 pass（生成形状、v1 键禁用、校验、预设、FAQ/字段表同步） |
| `node_modules/.bin/tsc --noEmit` | ✅ 0 error |
| `node scripts/assert-mdx-tables.mjs` | ✅ pass |
| `node scripts/assert-sitemap.mjs`（对已导出的 `out/`） | ✅ pass：161 条 URL 全带尾斜杠、无重复、页面都存在，含新页 |
| `npm run build` | ⚠️ 编译成功（`Compiled successfully`），新页成功导出 `out/en/tools/opencode-config-generator/index.html`（H1/canonical/JSON-LD 已核对）；但 export 阶段在 7 个**与本次改动无关**的页面（`/_global-error`、`/zh`、`/zh/docs`、`/zh/docs/develop`、`/zh/docs/cli`、`/en/opencode-mcp-use-cases` 等）报 prerender `useContext` 错误并退出 1 |
| 基线对照：`git stash -u` 后在干净 HEAD 重跑 `npm run build` | ❌ 同样失败（8 个 prerender 错误，含 `/_global-error`、`/zh/docs/develop`、`/en/opencode-mcp-use-cases` 等）→ **预存问题，非本次改动引入**；已 `git stash pop` 恢复改动 |
| `npm run lint` | ⚠️ 不可用（预存）：Next 16 已移除 `next lint`（报 `Invalid project directory .../lint`），且仓库无 `eslint.config.*`；与本次改动无关 |

注：`assert-sitemap` 是 `npm run build` 的最后一步，因预存 export 失败不会自动跑到，故对手工保留的导出产物单独执行并通过。

## 未覆盖 / 风险

1. **仓库预存 build 失败**（干净 HEAD 同样失败，7–8 个无关页 prerender 错误，疑似 `react: latest` 依赖漂移）——需单独任务排查，不在本任务范围内；本次不 commit/push。
2. lint 全仓不可用（Next 16 移除 `next lint`、无 eslint 配置），未做静态 lint；以 `tsc --noEmit` + 单测覆盖。
3. 无中文版工具页（英文优先，按 brief）；`/zh/docs/config` 用一句中文链接承接中文流量。
4. 分享链接（hash 状态往返 `snippetToInput`）仅有逻辑代码，无单测；桌面/移动真实交互待 DSH 验收。
5. 未做真实浏览器付费/外部调用（页面纯本地，无网络请求）。

## 14/28 天观察指标（等待期只监控，不叠加同指标改动）

- GSC：`opencode config*`、`opencode.json`、`opencode config file/location/mcp/agents` 等查询的曝光/点击/CTR/排名；新页 URL 的曝光与点击（基线窗口见 `reports/gsc/2026-12-10.json`）。
- 索引：新页是否被收录（Search Console URL 检查）、sitemap 161→URL 数变化。
- 站内：工具页 → 课程大纲/试听 CTA 点击（GA4，若可用）；工具页停留/交互（复制/下载事件，若已埋点；当前未埋点则记为缺失）。
- 商业化：试听 → 购买转化不因本页短期波动下结论（市场反馈慢指标，28 天内只做监控）。
- 停止/回滚条件：若 28 天内新页零曝光且索引失败，回滚为 4 条内链 + 删除新页（单 commit revert 即可，当前未 commit）。
