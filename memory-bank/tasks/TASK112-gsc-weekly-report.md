# TASK112 · GSC 周报自动化

- 状态：本地已跑通（`siteFullUser`），首份真实报表已生成；待配 GitHub secret 并把 workflow 提交到 `main`
- 日期：2026-12-01
- 分支：`dev`

## 背景

用户问「接入 GSC 了吗、能自动分析数据吗」。排查结论：

- `opencodeguide.com` 的 DNS TXT 里有 `google-site-verification=oOt0pakjIMUzCDNA5hflpwYhYl-_f_YoL4EKGAH6Mxk`，说明 **GSC 域名属性已验证**（`sc-domain:opencodeguide.com`），后台应该在收数据；
- 但仓库里没有任何 GSC 接入：没有 service account、没有 API 调用、没有拉数脚本、没有定时任务；
- 线上只有 GA4（`G-BS82TPTV8B`，CI secret 注入），`@vercel/analytics` 已不在依赖里（站点现在部署在 GitHub Pages，TASK015 的记录已过期）；
- 结论：验证层有了，**分析层没有**，数据只能人肉看后台。

## 目标

把 Search Console 数据拉进仓库，每周产出一张「能直接照着做」的清单，不建数据库、不接 BI。

## 实现

| 文件 | 作用 |
| :--- | :--- |
| `scripts/seo/gsc-client.mjs` | 零依赖客户端：SA JWT（RS256）换 token、`searchAnalytics/query`、翻页、429/5xx 重试、403/404/invalid_grant 诊断、`sites` 列表 |
| `scripts/seo/gsc-collect.mjs` | 窗口计算（默认 28 天、滞后 3 天）+ 9 次维度查询（总量×2、每日、query、page、country、device、上窗口 query/page） |
| `scripts/seo/gsc-report.mjs` | 口径与渲染：机会页、查询机会、可推页、页面涨跌（含掉零）、零曝光对账、sitemap 外曝光页、品牌词拆分、建议动作、口径脚注 |
| `scripts/seo/gsc-report.test.mjs` | 10 个离线用例：JWT 验签、SA 解析、属性写法、窗口、URL 归一化、口径、空数据、Markdown、CLI |
| `scripts/seo/fixtures/gsc-sample.json` | 手工数据，`npm run seo:gsc:demo` 不联网也能看产物 |
| `.github/workflows/gsc-weekly.yml` | 每周一 01:17 UTC（09:17 北京）跑 `seo:test` → `seo:gsc` → 提交 `reports/gsc`，写 Job Summary、留 artifact |
| `docs/seo/gsc-weekly-report.md` | 接入步骤、命令、口径与误读、错误对照表 |

顺带改的：

- `.github/workflows/deploy.yml` 的 `push` 加 `paths-ignore: reports/**`，周报提交不再触发整站重建；
- `package.json` 加 `seo:gsc` / `seo:gsc:check` / `seo:gsc:demo` / `seo:test`；
- `.env.example` 补 `GOOGLE_APPLICATION_CREDENTIALS`、`GSC_SERVICE_ACCOUNT_JSON`、`GSC_SITE`、`GSC_BASE_URL`、`GSC_BRAND_TERMS`。

## 关键决策

1. **不引 `googleapis`**：整个客户端只发两个 HTTP 请求，JWT 用 `node:crypto` 签，和仓库「纯 Node + fetch」的风格一致，CI 不用 `npm ci`。
2. **query 与 page 分开拉**：`query×page` 的笛卡尔积会先撞 25k 行上限，分开拉后页级 CTR 和词级排名都完整，环比还能按 URL 对齐。
3. **零曝光的口径写死是「差集」**：页面维度只返回有曝光的 URL，所以 sitemap − 页面 ≠ 未收录；报表里明确写了要先做网址检查，避免制造「赶紧批量重提 sitemap」的错误动作。
4. **掉到零的页从上一窗口补齐**：只对比当前窗口会漏掉「原来有 30 次点击、现在消失」这种最该查的信号。
5. **报表提交回仓库**：周报是历史资产，需要 diff；用 `paths-ignore` 避免把 Pages 部署当副作用。

## 验证

- `npm run seo:test` → 15/15 通过（离线，无需凭据）；
- `npm run seo:gsc:demo` → 生成 `.tmp/gsc-demo/2026-11-30.md|json`；
- fixture + 真实 `out/sitemap.xml`（148 条）→ 零曝光对账 143 条，格式与截断正常；
- `node --check` 三个 mjs 全过；两个 workflow 用 `yaml` 包解析通过；
- 本机 `oauth2.googleapis.com` 直连超时，但系统代理 `127.0.0.1:7890` 可用：`NODE_USE_ENV_PROXY=1 HTTPS_PROXY=...` 实测可拉数。
- **2026-12-01 真实数据跑通**：`sc-domain:opencodeguide.com` → `siteFullUser`；28 天窗口 9.1s，1,593 条查询 / 107 个页面（合并尾斜杠后），产出 `reports/gsc/2026-11-28.md|json`。

## 真实数据暴露并修掉的两个 bug（2026-12-01）

1. **尾斜杠变体没合并**：GSC 把 `/en/how-to-update-opencode/` 与 `/en/how-to-update-opencode` 当两行返回，
   逐行对齐后把「1,343 → 652 次点击」算成了「新增 +652」。改为先按归一化 URL 合并（点击数相加、CTR 重算、
   均位按曝光加权）再算环比；页面数 125 → 107，最大跌幅正确显示为 -691。
2. **品牌占比分母错误**：GSC 不返回匿名化长尾查询，首窗口查询维度只覆盖 639/1,174 次点击（54%），
   原先用站点总量做分母得出「非品牌占 52%」。改为以可见查询为分母，并在报表里写出覆盖率。

## 首份真实报表的发现（2026-12-01）

- 总点击 1,174（环比 -42.3%），曝光 61,481（-33.2%），均位 7.0（+0.7）。
- 跌幅主要来自 `/en/how-to-update-opencode/`：1,343 → 652 次点击、43,207 → 21,740 次曝光，均位 4.1 → 4.5
  （排名没怎么动，是「能被触发的查询变少了」）；其次 `/en/opencode-mcp-playwright/` 239 → 70。
- CTR 机会页：`/en/cli-commands/`（8,484 曝光 / 0.47%）、`/en/mcp/`（6,967 / 0.53%）、`/en/installation/`（2,297 / 1.13%）。
- 51/148 个 sitemap URL 窗口内零曝光，含 11-18 才上线的全部课程页。
- `/en/skills/[slug]` 有曝光但不在 sitemap：`app/sitemap.ts` 只遍历 `page.tsx|page.mdx` 并跳过动态路由，
  课程有补充逻辑、skills 没有（待修）。

## 2026-12-01 追加：90 天基线

环比窗口撞上峰值时，`-42%` 会被误读成崩盘。新增第 10 次查询（每日 90 天）算出中位数基线：
上一窗口日均 73（基线 1.9×）、当前日均 42（1.08×），报表直接给出「峰值回落」结论。
`seo:test` 12 → 15（基线中位数、峰值判定、null 基线）。查询过滤器 `dimensionFilterGroups` 也已补上透传。

## 待用户完成

1. GCP 建服务账号、启用 **Search Console API**、下载 JSON 密钥；
2. Search Console → 设置 → 用户和权限，加 SA 邮箱（完整权限）；
3. 仓库 secret `GSC_SERVICE_ACCOUNT_JSON`（JSON 全文）、variable `GSC_SITE`（可选，默认 `sc-domain:opencodeguide.com`）；
4. 手动跑一次 `GSC Weekly Report` 验证，之后每周一自动。

## 后续（未做）

- GA4 Data API：把落地页/转化与搜索落地页对齐，回答「有流量没转化」；
- 把「零曝光」清单接到 GSC URL Inspection API 自动判收录状态（配额低，需限速）；
- 报表趋势图 / 季度汇总（当前只有单窗口）。
