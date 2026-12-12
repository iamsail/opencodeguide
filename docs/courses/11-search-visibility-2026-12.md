# 11 · 课程页面搜索可见性（2026-12 基线）

> 数据窗口：2026-11-08 → 2026-12-05（Search Console `final`，28 天）· 记录于 2026-12-08
> 数据源：`reports/gsc/2026-12-05.json`、`reports/content-audit/2026-12-05.json`、URL Inspection API

## 结论先说

**课程页已经正常收录，但几乎没有搜索需求，位置也太深。** 28 天里课程相关页面合计 **87 次曝光 / 2 次点击**（全站 997 次点击的 0.2%），sitemap 里的 20 条课程 URL 只有 9 条拿到曝光。

同期全站包含 `course` 或 `课程` 的查询是 **0 条**；包含 `教程` 的只有 4 条、合计 13 次曝光。也就是说，现在不是「页面没做好」，而是**还没有人搜「OpenCode 课程」**。

## 总量

| 指标 | 课程页面 | 全站 | 占比 |
| :--- | ---: | ---: | ---: |
| 有曝光页面 | 9 / 20 | 117 | — |
| 曝光 | 87 | 52,209 | 0.17% |
| 点击 | 2 | 997 | 0.20% |
| 首次出现曝光 | 2026-11-29 之后 | — | — |

2026-11-08 至 11-28 的四周课程曝光为 0；曝光从 11-29 开始出现，与 Google 在 11-30 至 12-01 的首次抓取吻合。

## 页面明细（2026-11-08 → 12-05）

| 页面 | 曝光 | 点击 | 均位 |
| :--- | ---: | ---: | ---: |
| `/en/courses/indie-saas-launch/` | 28 | 0 | 50.1 |
| `/en/courses/ai-coding-workflow/` | 25 | 0 | 36.2 |
| `/en/courses/`（目录） | 11 | 1 | 16.3 |
| `/en/courses/cross-border-store/` | 9 | 0 | 37.6 |
| `/en/courses/global-site-seo/` | 6 | 0 | 36.2 |
| `/en/courses/all-access/` | 3 | 1 | 17.3 |
| `/zh/courses/` | 2 | 0 | 21.0 |
| `/zh/courses/ai-coding-workflow/setup-first-session/` | 2 | 0 | 6.5 |
| `/zh/courses/indie-saas-launch/` | 1 | 0 | 10.0 |

英文页拿到了几乎全部曝光，中文课程页基本为零。

## 零曝光的课程 URL（11 条）

```text
/zh/courses/ai-coding-workflow/
/zh/courses/ai-coding-workflow/local-first-vs-cloud/
/zh/courses/all-access/
/zh/courses/cross-border-store/
/zh/courses/cross-border-store/platform-vs-dtc/
/zh/courses/cross-border-store/target-market-selection/
/zh/courses/global-site-seo/
/zh/courses/global-site-seo/new-site-six-month-expectations/
/zh/courses/global-site-seo/search-intent-quadrants/
/zh/courses/indie-saas-launch/pain-point-inventory/
/zh/courses/indie-saas-launch/product-shapes-for-indies/
```

零曝光不等于未收录：URL Inspection 对 `/en/courses/`、`/zh/courses/`、`/zh/courses/ai-coding-workflow/`、`/en/courses/indie-saas-launch/` 的检查结果全部是：

```text
verdict: PASS | 已提交，且已编入索引 | INDEXING_ALLOWED | robots ALLOWED
lastCrawl: 2026-11-30 ~ 12-01 | pageFetch: SUCCESSFUL
```

即页面可抓取、已收录，只是没有查询命中或排名太深。

## 查询需求

全站 28 天内：

| 查询方向 | 命中查询数 | 曝光 |
| :--- | ---: | ---: |
| 含 `course` | 0 | 0 |
| 含 `课程` | 0 | 0 |
| 含 `教程` | 4 | 13 |

`教程` 相关明细：

| 查询 | 曝光 | 点击 | 均位 |
| :--- | ---: | ---: | ---: |
| `opencode 教程` | 10 | 0 | 11.5 |
| `opencode教程` | 1 | 1 | 31.0 |
| `opencode 安装教程` | 1 | 0 | 5.0 |
| `opencode使用教程` | 1 | 0 | 13.0 |

课程页自己命中的查询是 `how to onboard cross-border merchants`（均位 44）、`opencode academy`（1 次曝光，均位 5）等，与购买意图无关。

## 结构性限制

- 付费课时是 `noindex, follow`（防止正文泄露），sitemap 只收每门前 2 节免费试听，共 20 条课程 URL 可参与排名。
- 课程详情页有 `Course` JSON-LD；目录/详情有 hreflang；技术侧没有阻塞项。
- 站内入口只有 header / footer / 首页课程区，内容页里的上下文链接很少。

## 建议

1. **暂不在课程页 SEO 上投入。** 没有可竞争的词，改标题/描述不会有可测收益。
2. **用文档流量做转化入口。** 从高流量页（更新指南、CLI、MCP、安装、Troubleshooting）加「相关课程 / 免费试听」上下文链接，并用 GA4 事件（如 `course_cta_click`）记录点击，评估哪类文档带来购买意图。
3. **优先做「教程」而不是「课程」。** `opencode 教程` 有真实需求，我们只排第 11.5；把免费试听页或一篇教程做到前 5，比优化课程目录现实。
4. **3–4 周后复查。** 目前样本只有 87 次曝光、1 周数据；下次看：课程页曝光是否随收录增长、是否出现 `opencode 课程` 类查询、免费试听页位置是否进前 10。
5. 中文课程页若持续零曝光，检查中文用户是否根本不搜「课程」，而是搜「教程 / 入门 / 怎么用」——那对应的承接页应该是试听或教程，而不是课程目录。

## 复现

```bash
export GOOGLE_APPLICATION_CREDENTIALS="$HOME/.config/gsc/opencodeguide-learn.json"
NODE_USE_ENV_PROXY=1 HTTPS_PROXY=http://127.0.0.1:7890 npm run seo:gsc
NODE_USE_ENV_PROXY=1 HTTPS_PROXY=http://127.0.0.1:7890 npm run content:audit:refresh -- --with-queries
```

页面级数据来自 GSC `page` 维度按 `/courses/` 过滤；索引状态来自 URL Inspection API；查询需求来自 `query` 维度按 `course` / `课程` / `教程` 过滤。
