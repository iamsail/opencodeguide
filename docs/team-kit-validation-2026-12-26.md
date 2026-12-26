# OpenCode 团队安全落地包 · 最小需求验证记录（2026-12-26）

> 对应 Paperclip 决策：`decision-20261226-06` 中 Sail 仅勾选 **05. OpenCode 团队安全落地包**，批准最小验证。
> 最新状态（2026-12-26 16:53 Asia/Shanghai）：上线确认卡 `decision-20261226-11` Sail 选 **D（其他/需调整）**，原话要求「**不做访谈这种我需要自己参与的功能**」。已按此撤销访谈/招募内容，并从页面、隐私说明与样例 PDF 移除相关文案；**这不是批准上线**。目前保持本地分支、未部署、未收款、未外联，等待 Sail 对无访谈版本下一步的指示。

## 1. 这轮到底验证什么

- **目标客群**：5–30 人工程团队的业务负责人、技术负责人或工程经理，正在引入或规范 OpenCode 使用。
- **付费假设**：官方开放了预算/模型/工具/MCP/权限能力，但团队负责人仍可能愿意为“把官方能力落地成可执行、可审批、可验收、可培训的一套流程和模板”付费。
- **价格试验**：早鸟意向价 **¥399/团队**（一次性、拟 5–30 人授权），常规价拟 **¥699/团队**；尚未开售，**不设划线原价**，不收款。
- **退款承诺（若正式开售）**：完整包首次交付后 7 天内无理由全额退款；若最终未制作完整包，已收预付款全额退还。当前不收款，因此没有付款/退款发生。
- **建议制作门槛**：只有真实达到 **≥3 个不同团队**明确愿按早鸟价预购或付订金，并说清具体价格与下一步，才建议进入完整包制作。口头“有意思”不计入；页面点击/非约束性预购意向不能替代核实。
- **本轮不先写完整包**：只做 1 个中文预售/候补页 + 2 份可读样例 + 最小候补后端。最初准备的访谈计划/招募资产已按 Sail 16:53 的 D 反馈撤销；不再做需要 Sail 亲自参与的访谈功能。完整包 6 个模块仍只是计划目录。

## 2. 官方事实核对（截至 2026-12-26 公开 HTTP 200）

| 官方页面 | 核对到的事实 |
| --- | --- |
| <https://opencode.ai/docs/permissions/> | v2 用 `permissions` / `shell` / `subagent`；规则含 `action`、`resource`、`effect`（allow/ask/deny），最后命中优先；配置中的 deny 不会被“总是允许”覆盖；无规则默认 ask。 |
| <https://opencode.ai/docs/policies/> | v2 另有硬拒绝 `policies`（只能收紧、不能授权、不提示），支持 `provider.use`、`tool.use`、`integration.*`、`mcp.use`、`skill.use`、`plugin.use`、`websearch.use` 等；官方明确 policies **不能沙箱化插件代码**。 |
| <https://dev.opencode.ai/console/changelog/budgets-in-policies> | Console Policies 覆盖工作区/成员/分组/服务账号预算、模型/提供商、工具、集成（MCP/插件/Skills）；模型/预算由工作区执行；提供商/工具/集成规则需使用支持并连接工作区的 OpenCode 2 客户端。 |
| <https://opencode.ai/docs/console/budgets/> | 支持工作区总预算、成员每人/共享、分组、服务账号；默认覆盖全部支出（含托管搜索），免费模型与套餐内 Go 用量不计；到达预算后新请求失败（429），在途请求可能让实际略超。 |
| <https://opencode.ai/docs/console/billing/> | Console 对任意团队规模不收入座费，按使用量预付 credits 或 Go 订阅收费；自带的提供商由提供商计费。 |

**判断**：不能把“预算/模型/工具/MCP/权限”包装为官方没有的付费独占功能。真正可能收费的仅是第三方独立的工作流编排、中文落地模板、审批/采购沟通、CI 检查、新人内训与持续维护方法。该价值**尚未被真实团队付费验证**；若团队能自行读官方文档配置，或已有平台/安全团队负责，本包就不适合卖。

完整核对笔记、风险与反证见 Paperclip 证据目录：
`docs/sail/evidence/2026-12-26-opencode-team-kit-validation/official-research.md`。

## 3. 页面与样例（本轮交付物）

| 路径 | 内容 | 状态 |
| --- | --- | --- |
| `/zh/team-kit/` | 中文预售/候补页：目标客群、官方事实与边界、计划目录、价格与退款承诺、验证门槛、隐私说明、真实候补/意向登记表单 | 本地构建通过、Chrome 159 headless + CDP 实测；**未上线** |
| `/zh/team-kit/samples/budget-policy-baseline/` | 样例 1：5–30 人团队预算与访问策略基线（Console 五类规则、8 人/1 CI 预算算例、规则执行位置、月度复核、6 条检查项） | 本地 200、可读、网页与 PDF；**未上线** |
| `/zh/team-kit/samples/permission-deny-baseline/` | 样例 2：OpenCode v2 权限拒绝基线与试点验收单（permissions + policies 分组、JSON 可解析、6 条验收用例、例外审批字段、边界） | 本地 200、可读、网页与 PDF；**未上线** |
| `/privacy/#team-kit-interest` | 更新隐私政策，新增 Team Kit interest list 收集字段、用途、D1 存储、不存原始 IP/UA、删除方式 | 本地构建通过；**未上线** |

公网发布后拟为：
- `https://opencodeguide.com/zh/team-kit/`
- `https://opencodeguide.com/zh/team-kit/samples/budget-policy-baseline/`
- `https://opencodeguide.com/zh/team-kit/samples/permission-deny-baseline/`

> 说明：页面与样例不是 OpenCode 官方文档或合作产品；页脚沿用站点非官方声明，样例带“免费样例 · 非完整版 / 水印样例”标识。样例 2 的配置片段是候选基线，采用前需按官方最新文档在非生产仓演练；本包不提供官方 SLA、法律/合规审计或生产安全保证。

## 4. 候补/意向后端（复用现有项目后端）

- 复用现有 `workers/course-delivery`（Cloudflare Worker + D1，`learn.opencodeguide.com`），新增 `POST /team-kit/interest`、`OPTIONS` 预检处理与 D1 迁移 `migrations/0004_team_kit_interest.sql`。
- 页面通过 `NEXT_PUBLIC_TEAM_KIT_WAITLIST_ENDPOINT` 注入；未设置时默认 `https://learn.opencodeguide.com/team-kit/interest`。本地预览可指向本地 Miniflare。**生产默认地址在 Worker 部署前不会工作**——页面与 Worker 必须同批获批准后部署。
- 字段：`email`（必填、小写唯一）、`teamSize`（5–10/11–20/21–30）、`role`、`intent`（`waitlist` / `preorder`）、选填 `teamName`、`pain`、`consentVersion`；`consent=true` 必填。完整版 `preorder` 只是非约束性意向，不触发支付。
- 防护：同源白名单 CORS、`application/json`、8KB 请求体限制、字段长度/枚举校验、蜜罐 `website`、D1 邮箱唯一（重复响应不泄露是否已登记）、每 IP 10 分钟最多 8 次（内存窗口；Worker 重启清零）。服务端不落原始 IP/UA、不发邮件、不创建 Stripe 会话、不收款。
- 风险：`/team-kit/interest` 为公开写入端点，无邮箱验证码/ Cloudflare Turnstile；已用 CORS + 蜜罐 + 限流 + 唯一邮箱降低滥用，正式上线前可按需评估 Turnstile（本轮未新增外部服务/密钥）。登记邮箱只能在现有运营后台/`wrangler d1 execute` 人工查看，尚无自动通知或删除后台；删除需人工处理，符合最小验证阶段。
- 11 个新增 Worker 单元测试通过；全仓 `npm run workers:test` 186/186 通过；本地 Miniflare + D1 实测写入/重复/清理成功。

## 5. 本地真实验证（Chrome 159 headless + CDP）

- 环境：Windows Chrome 159 headless（自有临时 profile），页面 `http://localhost:3012`，候补后端 `http://localhost:8787`（Miniflare + 真实 D1 执行迁移）；桌面 1440×1000、移动 390×844。
- 结果（16:09 初验 35/35；按 Sail 反馈移除访谈文案后 17:11 复验 **36/36**，新增“页面无访谈/招募 CTA 或文案”检查）：`npx tsc --noEmit` 通过；`npm run build` 退出 0（sitemap 164 条，含 3 个新页；付费墙闸门通过）。
- 交互实测：
  - 空提交被客户端校验拦截并显示提示；
  - 非法邮箱由后端拒绝（400），D1 不写入；
  - 桌面填写完整预购意向（`preorder`）→ 成功回执明确“当前没有付款，也不会自动扣款”，D1 写入 1 条；同邮箱重复/改意向不新增第二行、不覆盖首次有效记录；
  - 移动端填写候补意向（`waitlist`）→ 成功回执，D1 共 2 条测试记录；
  - 测试结束清空本地 QA 数据，本地 D1 为 0 条；**没有真实线索、不计入业务指标**；
  - 隐私政策页面 `/privacy/#team-kit-interest` 锚点存在且说明字段/Cloudflare D1；页面隐私链接可用；
  - 两个样例页桌面/移动均无页面级横向溢出，样例 2 代码块 `JSON.parse` 通过（1879 字符），两个 PDF 均 HTTP 200 `application/pdf`（约 503KB / 520KB）；
  - 控制台无页面 JS 异常；本地发现的 `/favicon.ico` 404 是全站既有现象（非本次新增），期望的非法邮箱 400 已从异常中区分。
- 证据目录（Paperclip 本地）：`docs/sail/evidence/2026-12-26-opencode-team-kit-validation/`（截图 15 张、`verification-results.json`、构建/测试日志、官方核对、卡片回读与取消访谈记录）。

## 6. 上线确认卡结果：Sail 要求不做访谈（2026-12-26 16:53）

- 已通过正规队列/派送器发出并可点选：`decision-20261226-11`，消息 `om_x100b7dcc4b2378bcdfee873d56ae668`，发送于 16:52:15 Asia/Shanghai（`2026-12-26T08:52:15.987Z`），回读 `interactive / deleted=false / sender=AI 助手`、标题与 A/B/C/D 四个按钮齐全；派送 ledger `verified`。当前队列无本事项 pending，活动卡轮转由官方派送器处理。
- Sail 于 **16:53:36 Asia/Shanghai** 点选 **D · 其他 / 需调整（请直接填写）**，并提交原文：**「不做访谈这种我需要自己参与的功能」**。记录 `option=D`、`inputMode=required`、`inputSource=card-other-input`，16:54:50 已注入主会话；未把 D 误写成批准上线。
- 立即按指示调整：停止并撤销访谈计划/招募材料，不联系任何人；从公开页面、表单同意文案、隐私政策与两份样例 PDF 中移除/取消访谈 CTA、访谈邀约与招募承诺，改为纯异步候补/意向登记。复验 **36/36**，新增无访谈/招募文案检查通过。
- 本轮全程未做访谈、未招募外联、未收集/伪造受访者或证言；截至完成时：已联系 0、完成访谈 0、强付费意向 0、真实页面登记 0、真实付款/订金 0。**不达 ≥3 门槛，不进入完整包制作。**

## 7. 变更文件与分支

- 仓库：`/home/sail/repo/opencodeguide`
- 分支：`feat/team-kit-validation-2026-12-26`（从 `dev` 的 `4a8af00` 切出；初始交付 `f3542cb`，随后按 Sail 16:53 D 反馈追加无访谈调整提交，见 `git log`）
- 新增：
  - `app/(zh)/zh/team-kit/page.tsx`
  - `app/(zh)/zh/team-kit/samples/budget-policy-baseline/page.tsx`
  - `app/(zh)/zh/team-kit/samples/permission-deny-baseline/page.tsx`
  - `components/team-kit/team-kit-interest-form.tsx`
  - `components/team-kit/sample-shell.tsx`
  - `lib/team-kit.ts`
  - `public/team-kit/samples/team-kit-budget-policy-baseline.pdf`
  - `public/team-kit/samples/team-kit-permission-deny-baseline.pdf`
  - `workers/course-delivery/migrations/0004_team_kit_interest.sql`
  - `workers/course-delivery/src/team-kit.js`
  - `workers/course-delivery/test/team-kit.test.js`
  - 本文件
- 修改：
  - `app/(main)/privacy/page.tsx`
  - `workers/course-delivery/src/index.js`
  - `workers/course-delivery/test/fakes.js`
  - `workers/course-delivery/wrangler.toml`
- `public/search.json` 为构建生成的未提交产物，已还原，不进入提交；未触碰 `out/` 跟踪状态或其它项目文件。

## 8. 下一步与未执行清单（等待 Sail 新指示）

1. **未获上线批准**：Sail 选 D 而非 A/B。在收到新指示前不合并 `main`、不部署静态页或 Worker、不迁移生产 D1、不收款。
2. **访谈/招募已取消**：不再使用原访谈计划或招募文案，不安排任何需要 Sail 亲自参与的一对一访谈/通话；S3 也改为纯异步表单/邮件路径。不得以新账号、群发、投放等绕过。
3. 若 Sail 之后批准“无访谈版”上线：仍需按正常流程合并/发布 `main`、执行 `course-delivery` 的 D1 迁移与 Worker 部署，并做公网冒烟（CORS、表单成功/失败、D1 真实记录查看与人工删除、样例 PDF、隐私锚点）。当前均未执行。
4. **真实收款/订金仍为 0 且未接支付**：原 ≥3 个团队明确预购/付订金的制作门槛未变，但验证不再通过访谈；应基于 Sail 认可的非访谈信号（如可核实的异步登记/预购确认）再报请决定。现在未达门槛且刚被要求调整，不建议制作完整包。

**回滚**：若 Sail 选择暂不上线，本分支保留即可，不部署、不影响 `main` 或生产；若已上线后回滚，静态站 revert 对应提交/重新部署上一版本，Worker 路由与迁移可保留（不写数据、不影响原有接口）或按安全流程移除；D1 新表只新增，不影响原有 `orders/entitlements` 等表。
