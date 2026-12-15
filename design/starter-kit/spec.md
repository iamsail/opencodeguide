# $29 OpenCode Starter Kit · 中英落地页设计规格

- Issue：DEE-153 · 设计 owner：design-og
- 版本：v1.0（2026-12-14）
- 上游：DEE-146 `course-commercialization-prd` §14（board 2026-12-14 拍板）
- 下游：DEE-154（eng-og 实施）→ DEE-155（qa-og 验收）
- 设计文件：本目录 `zh.html` / `en.html` / `styles.css`，截图在 `screenshots/`

## 1. 设计目标

1. 让英文排障流量在 **一屏内** 看懂「$29 能得到什么，值不值得买」，并完成购买。
2. 中文流量有对应的入门包，且与 $399 全站通形成清晰的 **先小后大** 路径，不互相打架。
3. 只用现有课程组件的视觉语言与数据层，不新增设计系统；工程可直接按类名与文案实施。
4. 英文页只承诺英文可交付内容：**English quickstart + 模板包**，不承诺 5 节英文正文。

## 2. 预览与文件

| 文件 | 用途 |
| :--- | :--- |
| `design/starter-kit/zh.html` | 中文版高保真稿（桌面 + 375px 响应式） |
| `design/starter-kit/en.html` | 英文版高保真稿（桌面 + 375px 响应式） |
| `design/starter-kit/styles.css` | 稿件样式；token 与 `tailwind.config.ts` 对齐 |
| `design/starter-kit/screenshots/` | 1440 / 375 / 促销态 / 标注态 / 固定购买条截图 |

预览参数：

```bash
# 本地直接打开；参数仅设计稿用
open design/starter-kit/zh.html
open "design/starter-kit/zh.html?promo=1"            # $19 促销态
open "design/starter-kit/zh.html?promo=1&annotate=1" # 显示埋点/结构标注
open "design/starter-kit/en.html?promo=1&annotate=1"
open "design/starter-kit/en.html?theme=dark"         # 深色预览
```

## 3. 路由与语言边界

| 页面 | 目标路由 | 说明 |
| :--- | :--- | :--- |
| 中文 | `/zh/courses/starter-kit` | 与现有 `app/(zh)/zh/courses/[slug]` 的 IA 一致；**建议 canonical** |
| 中文别名 | `/courses/starter-kit` | DEE-153 描述中的写法；静态导出下建议用 Pages `_redirects` 301 到 `/zh/courses/starter-kit`，避免重复内容 |
| 英文 | `/en/courses/starter-kit` | canonical，hreflang 与中文互指 |

- 中英**同一 Stripe price**（PRD §14）；英文页只是文案与交付描述不同。
- 英文页正文与卡片**不得出现指向 `/zh/*` 正文的链接**；允许：
  - 顶部语言切换指向中文落地页（locale switch，不是正文链接）；
  - 退款政策 / 隐私 / 联系等公共页（若这些页是英文版则用英文页）。
- 建议 `metadata.alternates.languages`：`zh-CN` ↔ `en`，与现有课程详情页一致。
- 增加 `Product` + `Offer` JSON-LD（价格、币种、可售状态），不要复用 `Course` 类型。

> **待确认（不阻塞设计）**：`/courses/starter-kit` 是否必须作为独立可访问路由，还是 301 即可。若 board/PM 要求两者都 200，需要额外处理 canonical，否则会形成重复页。

## 4. 页面结构（两版共用骨架）

```
S1 Hero（首屏）
  ├─ 面包屑：全部课程 / OpenCode 上手包
  ├─ eyebrow + 状态 pill + 促销 pill
  ├─ H1 + 一句话价值 + 3 条收益
  └─ 价格卡（价格 / CTA / 信任 / 3 项交付摘要）
S2 交付清单（4 张卡：5 节 / 模板包 / 退款 / $399 抵扣）
S3 内容大纲（中：5 节；英：4 章 quickstart）+「不包含」边界卡
S4 适合谁 / 先别买
S5 退款说明（高亮条 + 可展开细则）
S6 FAQ（4 条）
S7 $399 全站通 upsell（含 $29 抵扣）
S8 底部最终购买 CTA
移动端：滚动过 Hero CTA 后出现固定购买条
```

### S1 Hero

- 桌面（≥1024）：左文案、右 360px 价格卡；价格卡 `sticky top-80px`。
- 平板 / 手机（<1024）：顺序为 **文案 → 价格卡 → 3 条收益**，保证 375px 首屏先看到价格与 CTA。
- 375px 首屏实测（设计稿）：
  - 中文常规价：价格卡 `334–705`，CTA `470–519`，均在 812 内；
  - 中文促销态：促销条 +82px，CTA `553–601`，仍在 812 内；
  - 英文常规价：CTA `567–615`；促销态 CTA `681–729`，均可见。
- 价格卡高度控制在 370–410px；不放大段 FAQ。
- H1 中文 30/40/48px，英文同字号但更短；最多 3 行（375）。

### S2 交付清单

4 张卡（2×2），每张含编号、标题、一句解释、绿色价值标签。顺序固定：

1. 5 节核心课（中文版）/ English quickstart（英文版）
2. AGENTS.md + MCP 模板包
3. 7 天无理由退款
4. $399 全站通抵扣 $29

### S3 大纲与边界

- 中文 5 节（**按真实课表**，`content/courses/manifest.json`）：

| # | lesson slug | 标题 | 备注 |
| :-- | :--- | :--- | :--- |
| 01 | `local-first-vs-cloud` | 本地优先 vs 云端助手：安全边界、成本结构与适用场景 | 可试听 |
| 02 | `setup-first-session` | 安装 OpenCode 并跑通第一个会话 | |
| 03 | `model-provider-strategy` | 模型提供商配置：Anthropic、OpenAI、DeepSeek、Ollama | |
| 04 | `token-cost-switches` | 把 token 成本压下来的 6 个开关 | |
| 05 | `agents-md-layers` | AGENTS.md 的分层写法：项目级 / 目录级 / 任务级 | 实际属第 2 模块第 1 节 |

> **与 PRD 的偏差需 PM 确认**：PRD §14 写「`ai-coding-workflow` 第 1 模块前 5 节」，但第 1 模块只有 4 节；第 5 节实际是第 2 模块 `agents-md-layers`。设计按「4 + AGENTS.md 分层」呈现，价值更完整。若必须严格 5 节同模块，需要新增/调整课表内容，属于内容范围变更。

- 英文 4 章：Install / First session / AGENTS.md / MCP config。
- 边界卡必须显式写「不包含」：模板仓库全量、社群、1:1、未上线课程承诺；英文版额外写「不包含中文课程正文的翻译（后续版本提供）」。

### S4 适合 / 先别买

- 两列对照，降低误购与退款；英文版措辞直接：「Get it if / Skip it if」。
- 「先别买」里给替代路径：全站通、单课 Pro、免费文档/试听。

### S5 退款

- 顶部绿色高亮条：7 天、邮件、原路退回、5–10 工作日、退款后权限关闭。
- 下面 `<details>` 展开「退款规则与常见例外」；展开触发埋点。
- 退款政策链接：中文 `/zh/refund-policy`，英文 `/refund-policy`（若英文政策页不存在，用英文文案的内联说明，不链中文页）。

### S6 FAQ

固定 4 条，回答必须与 PRD 口径一致：

1. 与 $399 全站通的区别；
2. $29 抵扣怎么用；
3. 英文版是否包含中文正文（**不包含**）；
4. 购买后如何阅读 / 是否需要登录。

### S7 $399 Upsell

- 深色卡（`bg-gray-900`），左侧价值说明，右侧 `$399` + CTA。
- 必须显示「你的 $29 可全额抵扣，升级实付 $370」。
- 与 S2 的抵扣卡形成呼应；不再出现第二个价格体系。
- 若用户已购买 Starter Kit：文案改为「已抵扣 $29」并直接给 `/learn/buy/all-access`；未购买：给全站通详情页。
  - 设计稿展示未购买态；已购态只换文案，不改变布局。

### S8 底部最终 CTA

- 灰底条，左标题 + 风险逆转，右价格 + 购买按钮。
- 375px 下单列，价格与按钮并排/上下均可，必须完整可见。

### 移动固定购买条

- 默认隐藏；Hero 价格卡 CTA 滚出视口后滑入；回到 Hero 时隐藏。
- 内容：`$29 / $19` + 一句「7 天无理由退款」+「立即购买」。
- 不遮挡内容：出现时 `body` 增加 68px 底部 padding。
- 点击上报 `placement=mobile-bar`。

## 5. 价格与促销态规则

| 状态 | 展示 | 规则 |
| :--- | :--- | :--- |
| 常规 | `$29` + `≈ ¥209`；无删除线；CTA「立即购买」 | 默认 |
| 促销 | 顶部促销条 + Hero pill「首发 $19」+ `$19` + 删除线 `$29` + `≈ ¥139` | 由服务端按 `promo` 配置决定，不在客户端用本地时间判断 |
| 促销结束 | 自动回常规 | 页面构建时读取配置；静态站需重新构建或由边缘逻辑切换 |

- **不显示倒计时**，不使用「仅剩 N 份」等无法验证的稀缺文案；促销条只写「首发价 / 原价 / 结束后恢复」。
- 促销开始/结束时间必须由 PM 给出；未确认前只上线常规价，设计稿保留促销态。
- 促销价与常规价需要**两个可结账的 Stripe Price**（或一个 coupon 方案）；不能用前端改数字。见 §9 待确认。
- 价格数字使用 `tabular-nums`，避免中英切换时跳动。

## 6. 组件复用点（工程直接对照）

| 设计元素 | 复用 / 新建 | 现有文件与位置 | 说明 |
| :--- | :--- | :--- | :--- |
| 购买按钮 + `begin_checkout` | **复用** `BuyButton` | `components/courses/buy-button.tsx:35` | 传入 `starter-kit` / `starter`；保留登录提示、Stripe 回退、`items` 结构 |
| 结账地址与登录判断 | **复用** | `lib/courses.ts:240`、`lib/courses.ts:179` | `getCheckoutUrl()` / `CHECKOUT_REQUIRES_LOGIN` |
| 价格卡视觉 | **复用结构** | `components/courses/course-detail.tsx:371`（aside）与 `:443`（BuyButton） | 新建 `StarterKitPricingCard`，沿用 `rounded-2xl`、渐变 cap、`shadow-sm`、sticky |
| 状态 pill | **复用** | `components/courses/course-visuals.tsx:46` | 「已上线」用 `tone="live"`；促销 pill 新增 amber 变体或局部样式 |
| 课程图标 / 渐变 | **复用** | `components/courses/course-visuals.tsx:19` / `:35` | 复用 `from-indigo-500 via-violet-500 to-fuchsia-500`，**不新增 accent token** |
| 大纲折叠 / FAQ / 退款 | **复用模式** | `components/courses/course-detail.tsx:334`（FAQs）与 `:200`（大纲） | `<details>` + `ChevronRight` 旋转；退款卡为新样式 |
| 全站通 upsell | **复用数据 + 新建卡** | `lib/courses.ts:128` `getBundle()`；参考 `course-detail.tsx:484` bundle 入口 | 深色变体，不直接复用浅色 bundle 卡 |
| 文案 | **扩展** | `lib/course-copy.ts` | 新增 `starterKit` 命名空间；不要在组件里硬编码长文案 |
| 埋点 | **扩展** | `lib/analytics.ts:17`、`components/courses/course-cta-link.tsx:43` | 新增 `starter_kit_*` 事件与 placement 类型；复用 gtag/dataLayer 容错 |
| JSON-LD | **新建** | 参考 `components/courses/course-jsonld.tsx:7` | `Product` + `Offer`（`price`、`priceCurrency: USD`、`availability`） |
| 页面 metadata | **复用模式** | `app/(main)/en/courses/[slug]/page.tsx:20` | canonical + languages + OG |
| 目录入口（可选） | **复用** `CourseCard` | `components/courses/course-card.tsx` | 在 `/courses` 顶部加一张 Starter Kit 高亮卡；不属于本页验收，建议 DEE-154 一并做 |
| 路由 | **新建** | `app/(zh)/zh/courses/starter-kit/page.tsx`、`app/(main)/en/courses/starter-kit/page.tsx` | 静态导出需 `generateStaticParams` 之外的独立路由 |

### 建议新增文件

```text
components/courses/starter-kit-landing.tsx      # 服务端页面骨架，接收 course + locale
components/courses/starter-kit-pricing.tsx      # 价格卡（含促销态）
components/courses/starter-kit-outline.tsx      # 5 节 / 4 章大纲
components/courses/starter-kit-upsell.tsx       # $399 深色卡
components/courses/starter-kit-jsonld.tsx       # Product/Offer
components/courses/starter-kit-track.tsx        # 客户端埋点包装（view / price / refund / upsell）
content/courses/starter-kit.json                # 商品与文案数据
```

## 7. 数据模型建议（`content/courses/starter-kit.json`）

```jsonc
{
  "slug": "starter-kit",
  "kind": "course",
  "track": "ai-coding",
  "level": "beginner",
  "status": "live",
  "icon": "Bot",
  "accent": "from-indigo-500 via-violet-500 to-fuchsia-500",
  "lessonCount": 5,
  "durationHours": 1,
  "lastUpdated": "2026-12",
  "plans": [
    {
      "id": "starter",
      "priceUSD": 29,
      "priceCNYRef": 209,
      "features": { "zh": ["..."], "en": ["..."] }
    }
  ],
  "promo": {
    "priceUSD": 19,
    "priceCNYRef": 139,
    "startsAt": null,
    "endsAt": null,
    "label": { "zh": "首发价", "en": "Launch price" }
  },
  "starterKit": {
    "lessonSlugs": [
      "local-first-vs-cloud",
      "setup-first-session",
      "model-provider-strategy",
      "token-cost-switches",
      "agents-md-layers"
    ],
    "trialSlug": "local-first-vs-cloud",
    "upgradeCreditUSD": 29,
    "enChapters": ["install", "first-session", "agents-md", "mcp-config"]
  }
}
```

- `lessonSlugs` 复用 `ai-coding-workflow` 的正文；权益层需要支持「`starter-kit` 权益 → 放行指定 lesson slug」，否则会出现买了却打不开的问题。**这是本设计最大的实施风险，需 eng 在 DEE-154 首日确认。**
- 价格单一来源：`plans[0].priceUSD` 与 `promo.priceUSD`；页面不写死。
- 英文文案可放 `content/courses/starter-kit.json` 的 `locales.en`，或 `lib/course-copy.ts` 的 `starterKit` 命名空间；二者选一，避免双份真相。

## 8. 埋点规格

### 8.1 事件表

| 事件 | 触发 | 参数（除全局 page 参数） |
| :--- | :--- | :--- |
| `starter_kit_view` | 页面加载完成一次 | `locale`（zh/en）、`price_state`（regular/promo）、`promo_id`（无则 null）、`entry_placement`（来源位点）、`currency` |
| `starter_kit_price_view` | 价格卡 50% 可见且停留 ≥1s，仅一次 | `locale`、`price_state`、`placement="price-block"` |
| `starter_kit_buy_click` | 任一购买 CTA 点击 | `locale`、`price_state`、`placement`（见下）、`value`、`currency="USD"` |
| `starter_kit_refund_expand` | 退款细则 `<details>` 首次展开 | `locale`、`placement="refund-section"` |
| `starter_kit_upsell_click` | $399 upsell 卡 CTA 点击 | `locale`、`placement="upsell-card"`、`credit_applied`（true/false） |

- 购买按钮同时保留现有 `begin_checkout`（由 `BuyButton` 发出），**不要用新事件替代**；两事件用 `placement` 关联。
- `entry_placement`：从文档 CTA 进入时读 `?placement=`；无参数则记 `direct`。
- 所有事件必须沿用 `trackCourseCtaClick` 的容错：无 `gtag` 推 `dataLayer`，异常不阻断点击。
- 禁止上报邮箱、订单号、卡信息。

### 8.2 placement 命名

页面内（本页 CTA）：

| 位置 | `placement` |
| :--- | :--- |
| 首屏价格卡购买 | `price-block` |
| 底部最终购买 | `bottom` |
| 移动固定条 | `mobile-bar` |
| $399 upsell | `upsell-card` |
| 退款展开 | `refund-section` |
| 价格卡曝光 | `price-block` |

上游文档入口（DEE-121 / DEE-156 分发用）：

| 来源页 | `placement` |
| :--- | :--- |
| `/en/how-to-update-opencode` | `starter-kit-update` |
| `/en/installation` | `starter-kit-installation` |
| `/en/cli-commands` | `starter-kit-cli` |
| `/en/mcp` / `/en/opencode-mcp` | `starter-kit-mcp` |
| `/en/use-cases` | `starter-kit-use-cases` |
| 中文安装 / 教程 / 配置页 | `starter-kit-install-zh`、`starter-kit-tutorial-zh`、`starter-kit-config-zh` |

- 入口链接统一带 `?placement=<上表>&utm_source=docs&utm_medium=cta&utm_campaign=starter-kit`。
- 现有的 `course_cta_click` 若继续用于文档卡片，`course` 参数填 `starter-kit`，`cta="course"`。

## 9. 待确认项（PM / eng）

| # | 问题 | 影响 | 建议 |
| :-- | :--- | :--- | :--- |
| 1 | 促销 $19 的时间窗与结束日期 | 促销条文案、是否上线促销态 | PM 给日期；未给前只上 $29 |
| 2 | $19 的收款方式：独立 Stripe Price 还是 coupon | 结账金额、对账、退款 | 建议独立 `starter-promo` price，促销结束停用；coupon 易被复用 |
| 3 | `/courses/starter-kit` 是否必须 200 | 路由与 SEO | 建议 301 到 `/zh/courses/starter-kit` |
| 4 | 第 5 节取 `agents-md-layers` 是否接受 | 交付清单与权益 | 建议接受；若要严格同模块需补内容 |
| 5 | 退款邮箱 / 政策英文页是否存在 | 退款文案与链接 | 统一 `hello@opencodeguide.com`；英文政策页缺失则内联说明 |
| 6 | 升级抵扣的自动识别链路 | upsell 文案 | 首期可人工发放抵扣码，页面文案不变 |

## 10. 状态覆盖清单

| 状态 | 设计处理 |
| :--- | :--- |
| 常规价 $29 | 默认态，已出稿 |
| 促销价 $19 | 促销条 + pill + 删除线 + 参考价 ¥139，已出稿 |
| 促销结束 | 回到常规态，无需额外 UI |
| 未登录 | 价格卡保留「购买需 Google 登录」提示；点击走 `return_to` 回跳 |
| 结账不可用 | 复用 `BuyButton` 的 fallback：等待名单 / 联系页；文案需改为「购买通道维护中」 |
| 支付失败 | Stripe 收银台内处理；回站后停留在本页，不显示成功态 |
| 退款申请 | 不设站内表单，邮件说明；FAQ 与退款段覆盖 |
| 已购买 | upsell 文案改为「已抵扣 $29」；不重复展示购买按钮（建议订单页提示） |
| 深色模式 | 使用现有 `dark:` 语义；价格卡、边界卡、upsell 均有深色稿（`?theme=dark`） |
| 375px | 价格与 CTA 首屏可见；固定条滚动后出现；无横向滚动 |
| 键盘 / 焦点 | CTA、summary 可 Tab；`details` 用原生行为；建议 `focus-visible` 保留默认 ring |

## 11. 文案定稿（工程直接使用）

### 中文

- H1：`一个下午，把 OpenCode 真正用起来。`
- Lede：`不用读完 123 节。5 节核心课加一套模板，把安装、首个会话、模型配置、AGENTS.md 与 MCP 一次配好，直接进入日常开发。`
- 价格说明（常规）：`一次购买，永久阅读；中英双版同一价格。`
- 价格说明（促销）：`首发价 $19，原价 $29；结束后自动恢复。`
- CTA：`立即购买`
- 信任：`7 天无理由退款` / `购买需 Google 登录，权限绑定邮箱` / `Visa / Mastercard / 支付宝 / 微信支付（以结账页为准）`
- Upsell：`你的 $29 可全额抵扣，升级实付 $370`

### 英文

- H1：`Set up OpenCode properly — in one afternoon.`
- Lede：`Skip the 123-lesson course. A focused English quickstart and a copy-paste template pack take you from install to a working AGENTS.md and MCP setup.`
- Price note (regular)：`One-time purchase. Lifetime access. Same price in every region.`
- Price note (promo)：`Launch price $19 (regular $29). Returns to $29 after the launch window.`
- CTA：`Get the Starter Kit`
- Trust：`7-day no-questions refund` / `Google sign-in required; access is tied to your email` / `Visa / Mastercard / Amex / Apple Pay / Google Pay`
- Upsell：`Apply your $29 in full — upgrade for $370`
- 边界：`This is the English starter path, not the full Chinese course translated.`

完整逐段文案见 `zh.html` / `en.html`，工程可直接复制。

## 12. 验收对照（DEE-153）

| 验收标准 | 设计交付 |
| :--- | :--- |
| 中英两版 | `zh.html` / `en.html`，各自完整区块与文案 |
| 全部结构区块 | S1–S8 + 移动固定条，见 §4 |
| 含 $19 促销态 | `?promo=1` 与 `screenshots/*promo*`，规则见 §5 |
| 375 首屏见价格与 CTA | 实测：中文 CTA `470–519` / 促销 `553–601`；英文 `567–615` / 促销 `681–729`，均 < 812 |
| 英文页无中文正文链接 | 英文稿正文无 `/zh/*` 链接；语言切换仅指向中文落地页 |
| 设计文件 / 规格链接 + 组件复用点 | 本文件 §2 / §6 / §7；截图同目录 |
