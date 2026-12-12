# GSC 周报：把 Search Console 变成可执行的清单

> 更新时间：2026-12-01 · 脚本 `scripts/seo/gsc-report.mjs` · 产物 `reports/gsc/<结束日>.md|json`

## 为什么要有这个

站点原本只做到**验证**：`opencodeguide.com` 的 DNS TXT 里有 `google-site-verification=...`，
Search Console 域名属性（`sc-domain:opencodeguide.com`）能收数据。但数据只在 Google 后台，
每次都要人肉点开、自己对窗口、自己判断——「有曝光没点击」的页不会自己冒出来。

这个脚本把 Search Console 的 **Search Analytics API** 拉下来，按固定口径算好四类判断：

1. 曝光多但 CTR 低 → 改 title/description；
2. 均位 8–20 → 补内链、补可引用结论，推进首页；
3. sitemap 里零曝光的 URL → 先分「没收录」还是「排太深」；
4. 品牌词占比 → 别把品牌流量当 SEO 成绩。

它不是「数据分析平台」，产出是一张能直接照着做的清单，不接 BI、不建库。

## 一次接入（约 10 分钟，只需要做一次）

### 1. 建服务账号

1. 打开 [Google Cloud Console](https://console.cloud.google.com/)，选一个项目（没有就新建，例如 `opencodeguide-seo`）。
2. 「API 和服务 → 库」里搜索 **Search Console API**，启用。
3. 「IAM 和管理 → 服务账号 → 创建服务账号」：
   - 名字随意，例如 `gsc-report`；
   - **不需要**给它任何项目角色（它只读 Search Console，项目权限用不上）；
   - 建好后进入该服务账号 →「密钥 → 添加密钥 → 创建新密钥 → JSON」，下载。
4. 记下服务账号邮箱，形如 `gsc-report@<project>.iam.gserviceaccount.com`。

### 密钥放哪（重要）

**不要把 JSON 提交进仓库。** `iamsail/opencodeguide` 是**公开**仓库，提交等于公开发布一个能读
Search Console 全部查询数据的凭据；GitHub 的 secret scanning 也会识别服务账号密钥并通知 Google 撤销。

| 场景 | 放哪 | 怎么用 |
| :--- | :--- | :--- |
| 本地 | `~/.config/gsc/service-account.json`（仓库外，`chmod 600`） | `export GOOGLE_APPLICATION_CREDENTIALS=...` |
| CI | Actions secret `GSC_SERVICE_ACCOUNT_JSON` | 工作流直接注入，配一次长期用 |
| 绝不 | 仓库、`.env`、聊天、截图、工单 | — |

`.gitignore` 已兜底 `**/*service-account*.json`、`**/opencodeguide-learn-*.json`、`**/client_secret*.json`
等下载文件名。脚本本身也会拒绝加载**仓库目录内**的密钥文件，并在权限不是 `600` 时告警；
`--check` 只打印 `client_email` 和项目 ID，从不打印私钥。**如果密钥已经进过 git 历史**，删文件再提交是不够的：去 GCP 删掉该密钥并新建一份，
历史清理（`git filter-repo` / BFG）只能算补救，因为 fork、缓存和已克隆的副本都收不回来。

### 2. 把它加进 Search Console

Search Console → 选中 `opencodeguide.com` → 「设置 → 用户和权限 → 添加用户」，
粘贴上面的服务账号邮箱，权限选 **完整**（先跑通；只读性能数据用「受限」通常也够，确认能出数后可降级，见下）。

> 不加这一步的典型报错是 HTTP 403；加完立刻生效，不用等。

**「受限」够不够？** 本脚本只调 `sites.list` + `searchanalytics.query`，不碰 URL Inspection，
所以「受限」一般就能读性能数据；但 GSC 的权限传播和第三方工具表现偶有不一致。
最省事的顺序是：先加「完整」跑通 → 再把权限改成「受限」→ 重跑 `seo:gsc -- --days 7`，
仍然出数就保持最小权限；任何一步 403 就改回「完整」。

### 3. 配置仓库

GitHub → Settings → Secrets and variables → Actions：

| 类型 | 名称 | 值 |
| :--- | :--- | :--- |
| Secret | `GSC_SERVICE_ACCOUNT_JSON` | 下载的 JSON **全文**（含 `{` 和 `}`） |
| Variable | `GSC_SITE` | `sc-domain:opencodeguide.com`（可选，默认就是这个） |

推送后到 Actions 页手动跑一次 **Weekly SEO & Content Sync**（`workflow_dispatch`）验证；
`auto_sync=false` 可只出报告、不改内容。
之后每周一 09:17（北京时间）自动跑，GSC 周报和内容更新审计一起提交回**默认分支**（`main`），都在 `reports/` 下（`reports/gsc`、`reports/content-audit`）。

两点约定：

- 没配 secret 时工作流不报错，只打一条 warning 跳过——不会每周一给你发红色通知。
- 提交用的是 `GITHUB_TOKEN`。如果 `main` 开了分支保护（要求 PR）或组织把 workflow 权限设成只读，
  push 会 403：把 `github-actions[bot]` 加进允许直推的白名单，或把「提交报表」改成开 PR。

### 4. 本地跑（可选）

```bash
export GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account.json
npm run seo:gsc:check     # 先确认凭据和属性写法，会列出能看到的 siteUrl
npm run seo:gsc           # 最近 28 天
npm run seo:gsc -- --days 7 --end 2026-11-30
```

国内网络直连 `oauth2.googleapis.com` 会挂到超时。Node 24 可以让 `fetch` 走代理：

```bash
NODE_USE_ENV_PROXY=1 HTTPS_PROXY=http://127.0.0.1:7890 npm run seo:gsc
```

没有凭据也能看产物长什么样：

```bash
npm run seo:gsc:demo      # 用 scripts/seo/fixtures/gsc-sample.json 渲染到 .tmp/gsc-demo/
```

## 不配 secret 的模式：纯内容同步

`GSC_SERVICE_ACCOUNT_JSON` 是可选的。不配时工作流仍会每周同步官网内容并跑构建/审计，只是：

- 不拉 Search Console 数据，没有 `reports/gsc/*`；
- 内容审计没有曝光/点击，P0–P5 分层与「多页争抢」不生效，只剩 canonical / 断链 / 上游过时检测；
- Job Summary 会注明「本次为纯内容同步模式」。

需要点击数据时在本地手动跑一次：

```bash
export GOOGLE_APPLICATION_CREDENTIALS="$HOME/.config/gsc/opencodeguide-learn.json"
NODE_USE_ENV_PROXY=1 HTTPS_PROXY=http://127.0.0.1:7890 npm run seo:gsc
NODE_USE_ENV_PROXY=1 HTTPS_PROXY=http://127.0.0.1:7890 npm run content:audit:refresh -- --with-queries
```

## 教程关键词复查（不需要 API）

`opencode 教程` 的 4 周复查不用重新拉 API，直接读最新的 `reports/gsc/<date>.json`：

```bash
npm run seo:tutorial
# 或指定报告
npm run seo:tutorial -- --report reports/gsc/2026-12-05.json
# 机器可读
npm run seo:tutorial -- --json
```

输出 `opencode 教程` / `opencode教程` / `opencode 安装教程` / `opencode使用教程` / `opencode tutorial` 五个查询，以及教程页、旧 canonical 页、Troubleshooting 的曝光/点击/均位，并直接算「距前 5 还差几位」。关键词清单在 `scripts/seo/tutorial-watch.mjs` 的 `TRACKED_QUERIES`。

## 报表怎么读

产物两份，同名不同后缀：

- `reports/gsc/<结束日>.md`：人读的周报，提交回仓库；
- `reports/gsc/<结束日>.json`：同样的聚合结果 + 按曝光排序的前 1000 行原始数据，换阈值重算时不用重新拉 API。

章节与口径：

| 章节 | 判定 | 动作 |
| :--- | :--- | :--- |
| 一句话判断 | 环比 + 规则触发 | 先看这 3 行，不要一上来翻明细 |
| 总览 | 点击/曝光/CTR/均位，同长度上一窗口 | CTR 变化是百分点（pp），不是百分比 |
| 90 天基线 | 当前日均 vs 90 天每日中位数 | 环比被上一窗口高点放大时，以这一节为准 |
| 机会页 | 曝光 ≥ 100、CTR ≤ 2%、均位 ≤ 20 | 改标题与描述，别加内容 |
| 查询机会 | 非品牌词、曝光 ≥ 50、CTR ≤ 2% | 查承接页是否匹配意图 |
| 差一点进首页 | 均位 8–20、曝光 ≥ 50 | 内链 + 可引用结论 |
| 页面涨跌 | 与上一窗口按 URL 对齐，含掉到零的页 | 掉 30 次点击比涨 3 次更值得查 |
| 零曝光对账 | 本地 `out/sitemap.xml`（没有就拉线上） | 先网址检查，再决定修收录还是改选题 |
| sitemap 之外的曝光页 | 参数页、重复页 | 加 canonical / 收敛链接 |
| 品牌 vs 非品牌 | `GSC_BRAND_TERMS` 默认 `opencodeguide,open code guide,opencode guide` | 品牌占比 > 60% 时，增长看非品牌词 |

阈值都在 `scripts/seo/gsc-report.mjs` 的 `THRESHOLDS` 里，改完 `npm run seo:test` 会告诉你口径有没有被改坏。

## 口径与限制

- **数据延迟**：GSC 有 2–3 天延迟，脚本默认结束日 = 今天 (UTC) − 3 天，避免最后几天假跌。
- **90 天基线**：用每日点击的中位数，而不是均值；环比遇到「上一窗口刚好是峰值」时会额外提示「回到基线」。
  首次实测：上一窗口日均 73（基线 1.9×）、当前日均 42（1.08×），-42% 是峰值回落而不是流量崩盘。
- **`final` 数据**：请求带 `dataState: "final"`，不含尚未稳定的当天数据。
- **均位是平均值**：GSC 的 position 是按曝光加权的平均排名，一个页命中多个词时只是粗略信号。
- **页面维度只返回有曝光的 URL**：所以「零曝光」来自 sitemap 与页面维度的差集，不代表未收录。
- **尾斜杠变体先合并**：GSC 会把 `/path` 与 `/path/` 当两行返回，脚本按归一化 URL 合并后再算环比，
  否则「42,000 曝光掉到 21,000」会被误算成新增页。
- **查询维度不含匿名化长尾**：品牌/非品牌占比以「可见查询」为分母，覆盖率（可见点击/总点击）写在
  「品牌词」一节里；首次实测覆盖率 54%，剩下 46% 无法按词归因。
- **行数上限**：单次响应最多 25,000 行，脚本自动翻页最多 4 页；触发上限会在报表头部标注。
- **页面维度不含零点击页**：掉到零的页从上一窗口数据补齐，这是有意的。
- **不覆盖 Discover / News / 图片**：只查 `type: web`。

## 常见错误

| 现象 | 原因 | 处理 |
| :--- | :--- | :--- |
| `invalid_grant` | 密钥被删/轮换、时钟偏差 > 5 分钟、项目未启用 API | 重新下载密钥；校准时间；确认 Search Console API 已启用 |
| HTTP 403 | 服务账号没被加进该属性 | 按上面第 2 步加用户 |
| HTTP 404 | `GSC_SITE` 与账号可见属性不一致 | `npm run seo:gsc:check` 看真实 `siteUrl`，域名属性必须写 `sc-domain:` |
| 连接超时 | 国内网络 | 用代理（见上）或交给 Actions |
| 报表里零曝光很多 | 新页未收录 / 长尾太深 | 抽 3 条做网址检查，别一次性批量改 |

## 相关文件

- `scripts/seo/gsc-client.mjs`：JWT 签名 + token + searchAnalytics 查询（零依赖）
- `scripts/seo/gsc-collect.mjs`：窗口计算与 9 次维度查询
- `scripts/seo/gsc-report.mjs`：口径、Markdown 渲染、CLI
- `scripts/seo/gsc-report.test.mjs`：离线测试（JWT、窗口、口径、渲染、CLI）
- `.github/workflows/gsc-weekly.yml`：每周一跑并提交报表
