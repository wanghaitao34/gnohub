@AGENTS.md

# GnoHub 项目说明（给 Claude 会话）

开始任何工作前先读这份文件和 README.md。这里只记基础设施和约定；**不写任何密钥、令牌、私钥、密码或数据库连接串**，只写它们放在哪里、叫什么名字。核实日期：2026-12-08。

## 和 HT 协作

- HT 是项目负责人，不懂技术。回复用中文大白话，先说结果；需要他点的操作拆成简单步骤。
- PR 在 CI 全部通过后可以合并到 main；自动权限检查常会拦下合并，这时用决定卡片请 HT 确认。
- 往 Vercel 写环境变量、改线上配置前先问 HT。
- 密钥、令牌、私钥只能由 HT 本人粘贴到网页表单里，Claude 不读取、不生成、不打印。
- 播放器用 Cloudflare Stream 默认 iframe 播放器。自制播放器试过并被否决（PR #16/#17 已撤回），不要再提。

## 项目是什么

- 在线课程网站。一套代码按区域分开部署：
  - `global` → **gnohub.com**（国际站，现在做的）
  - `cn` → gnohub.cn（大陆站，以后做，现在只有配置占位）
- 区域（`REGION` 环境变量）、市场（价格和币种）、界面语言三者相互独立。见 `src/config/regions/`。
- 默认界面语言 zh-CN（课程是中文），也支持 en。语言切换只用页眉角落的地球图标。

## 开发原则（HT 的开发指南摘要）

- 只做 MVP，KISS / YAGNI，一次做一个模块，避免过度设计。
- 认证、支付、视频、存储、邮件、AI 都通过 Provider 抽象（`src/core/providers/`），只实现当前用到的。
- i18n 从第一天：文案放 `messages/`，组件里不硬编码（ESLint 会查）。
- 内容、商品、价格、权限分开建模；个人数据按区域隔离存储。
- 数据库改动一律走 migration（改 `src/db/schema.ts` → `npm run db:generate`，两者一起提交）。
- 核心逻辑写测试（Vitest），关键流程有 Playwright e2e。
- 支付回调必须验签且幂等；视频用短期签名令牌；密钥只放环境变量。
- 设计简约、有编辑感、视觉原创。

## 技术栈

Next.js 16（`src/proxy.ts`，原 middleware）+ TypeScript + Tailwind 4 + next-intl 4 + Drizzle ORM（PostgreSQL）+ Supabase Auth（`@supabase/auth-js`）+ Stripe + Vitest + Playwright。本地开发和 CI 的依赖服务见 `compose.yaml`（PostgreSQL、GoTrue、Mailpit、stripe-mock），说明见 README.md。

提 PR 前：`npm run lint`、`npm run typecheck`、`npm test`、`npm run build && npm run test:e2e`。

## 部署（gnohub.com）

- **Vercel** 项目 `gnohub`（函数区域 iad1）。连着 GitHub，main 合并后自动部署 Production。构建命令 `npm run vercel-build`：先跑 migration 再 build，所以合并含 migration 的 PR 会直接改线上库。
- 预览部署会失败：`DATABASE_URL` 只配了 Production（有意不让预览连生产库）。
- **域名**：gnohub.com 是主域名，www.gnohub.com 308 跳转到它。DNS 在 Cloudflare：`A @ 216.198.79.1`，`CNAME www → Vercel 给的 vercel-dns 地址`，都是灰云（DNS only）。gnohub.cn 还没动。
- **访问保护**：只保护 `*.vercel.app` 地址（需要 Vercel 登录），gnohub.com 公开。
- **改了 Vercel 环境变量后必须重新部署才生效。**

### Vercel Production 环境变量（只列名字）

| 名字 | 用途 | 现状 |
| --- | --- | --- |
| `REGION` | `global` | 已配 |
| `DATABASE_URL` | Postgres 连接串（敏感，Session pooler） | 已配，指向 gnohub-global |
| `SUPABASE_URL` / `SUPABASE_PUBLISHABLE_KEY` | Supabase Auth | 已配，指向 gnohub-global |
| `SUPABASE_SECRET_KEY` | 服务端管理调用（如注销账号） | **未配** |
| `CLOUDFLARE_STREAM_CUSTOMER_CODE` / `_KEY_ID` / `_KEY_PEM` | 视频签名播放 | 已配（PEM 为敏感值） |
| `ADMIN_EMAILS` | 能进后台 `/admin` 的邮箱 | 已配，目前只有 HT 本人 |
| `ALL_ACCESS_EMAILS` | 不订阅也能看全部课程 | 已配，含 `@jbzy.ai` 整个域名和 HT 本人 |
| `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` | 订阅收费 | **未配**（等 Stripe 账号） |

`ADMIN_EMAILS`、`ALL_ACCESS_EMAILS` 是逗号分隔，支持 `@域名` 表示整个域名；在服务端判断。

## 登录和发信

- Supabase 项目 **gnohub-global**（ref `hxnpyejpvmstiehkadrk`，us-east-1，免费档）。登录只有邮箱验证码，没有密码。会话存在自己的 httpOnly cookie（`gh-at` / `gh-rt`），`proxy.ts` 负责续期。
- **发信已配好：Resend 自定义 SMTP**（在 Supabase 控制台 Authentication → SMTP 设置，不在代码里）。发件人 `no-reply@auth.gnohub.com`，发信域名 auth.gnohub.com 的 DNS 记录在 Cloudflare。邮件模板（Magic Link、Confirm signup）里有 `{{ .Token }}` 显示验证码。HT 已确认能收到。
- 发信额度：Resend 免费档 100 封/天；Supabase 自定义 SMTP 默认限速 30 封/小时（可在 Supabase Rate Limits 调）。同一邮箱 60 秒内只能再发一次验证码。
- Supabase Site URL 应为 `https://gnohub.com`（HT 在控制台设置）。

## 数据库

- 代码通过 `DATABASE_URL` 连 Postgres，所有表开了 RLS 且不配策略，只从服务端读写。
- 业务数据和登录都在 **gnohub-global** 一个项目里（2026-12-08 从旧项目 `zeyetfbsrhzldohmgqfx` 搬来，用户 id 与 auth.users 一一对应）。搬迁前 gnohub-global 里的示例表留在 `backup_sample_20261208`、`backup_drizzle_20261208` 两个 schema，可删。旧项目在 HT 另一个 Supabase 账号下、密码未知，作为备份保留；删不删单独问 HT。
- 仓库是公开的，GitHub Actions 日志和 artifact 别人能看，不要在里面输出数据或上传备份。
- GitHub Actions 的 **Database** 工作流（手动触发）用仓库 secret `DATABASE_URL`（目前未配）跑 migration，可选导入示例课程（只用于开发/预览库）。

## 视频

- **Cloudflare Stream**（Starter 套餐，5 美元/月）。播放用签名令牌：服务端用签名密钥本地签发短期令牌（`src/server/video/`），前端嵌 Cloudflare 默认 iframe 播放器。课时通过 `video_assets` 表关联 Stream 视频 uid。
- 上传视频/字幕靠 HT Mac 上的 Cloudflare API 令牌（只有 Stream 权限），文件在 iCloud「ChatGPT Work/cloudflare-token.txt」；签名密钥备份在 iCloud「ChatGPT Work/gnohub-stream/」。云端容器连不上 Cloudflare API，上传要在 HT 的 Mac 上跑。
- **新课上线流程**：在 Mac 上传视频和中文字幕到 Stream → 写一个数据 migration 写入课程、章节、课时和视频 uid → 提 PR → CI 通过后合并（合并即上线）。
- 已上线：「AI 素养课」（17 节）、「Microsoft Copilot 办公实战」（16 节）、「用 AI 高效制作 PPT」（14 节）、「Codex 基础知识」（24 节）、「WorkBuddy 基础知识」（22 节）。Stream 上的中文字幕每条 cue 都带 `line:78%`（上移，不挡进度条），新课照做；Mac 上的上传脚本是 iCloud「ChatGPT Work/gnohub-stream/upload-courses.mjs」。

## 收费

- **订阅制**（PR #21）：订阅后可看全部已发布课程，不单独卖课；试看课时免费。默认 19.9 美元/月、99 美元/年（migration 0007 写入）。
- 后台 `/admin/billing` 可改价（只影响新订阅）、建 Stripe 优惠码、生成兑换码；`/admin/subscriptions` 看订阅。
- 订阅状态只靠验签后的 `customer.subscription.*` webhook 同步，不信任结账跳转。
- **Stripe 尚未接通**：等 HT 注册美国公司和 Stripe 账号。接通时：HT 把 `STRIPE_SECRET_KEY`、`STRIPE_WEBHOOK_SECRET` 粘到 Vercel；Stripe 后台登记 webhook `https://gnohub.com/api/webhooks/stripe`（事件 customer.subscription.created/updated/deleted/paused/resumed）；Customer portal 保存一次设置；开启支付宝/微信支付。详见 README.md。

## 管理后台

`/zh-CN/admin`：课程、章节课时、视频 uid、价格、发布状态、订阅；用户和旧订单只读。权限由 `ADMIN_EMAILS` 决定。
