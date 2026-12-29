# KuiLab · KUI AI 知识库、槽位与路由运维手册

> 本文档说明 `kui-core` 内置 AI 助手 **KUI** 的三层知识库同步机制、角色防幻觉规范、槽位与路由引导矩阵，以及日常维护与阿里云轻量服务器部署方法。

---

## 一、三层个人知识库架构（静态底库 + 实时 RSS + 实时 GitHub）

KUI 每次收到提问后，由 [shared/kb-retriever.js](shared/kb-retriever.js) 在三层来源中做混合召回（中文二元词 + 英文标识符 + 标签精确加权 + 时效加权），取 Top-5 片段注入模型上下文：

| 层级 | 来源 | 刷新机制 | 用途 |
| :--- | :--- | :--- | :--- |
| **L1 静态底库** | `shared/kb-index.json`（由 `npm run sync-kb` 从本地 Hugo `gblog` 与 `shared/knowledge.js` 生成，当前 62 条） | 博客大改后手动执行 `npm run sync-kb` | 个人档案、简历、项目深度架构复盘、KuiLab 实现原理、历史博文全文摘要 |
| **L2 实时 RSS** | `https://linsk27.github.io/index.xml` | 内存 15 分钟 TTL 自动刷新（超时 3.2s 静默降级） | 新发 GBlog 文章自动进入记忆并按标题去重覆盖旧切片 |
| **L3 实时 GitHub** | `https://api.github.com/users/linsk27` 与近期活跃仓库 | 内存 15 分钟 TTL 自动刷新（超时 3.2s 静默降级） | 最新公开仓库数、Stars、语言分布与最近推送记录 |

> **容错保障**：外网超时或 GitHub 匿名限流时，单次冷启动最多等待 `2.2s` 即无缝降级为 L1 静态底库，绝不拖慢或卡死对话。

---

## 二、角色定义与防幻觉规则（`shared/persona.js`）

- **角色定位**：`KUI` —— `404_@林达（Linda）` 个人实验主站 KuiLab 的专属 AI 分身与工程向导。
- **回复语气**：克制、直接、重证据（呼应「先做能验证的东西，再谈它是否聪明」），默认中文 2~4 句直达重点，拒绝客套话。
- **防幻觉铁律**：
  1. 涉及个人经历、项目细节、最新博文/仓库与网站架构时，严格依据本次召回的 `[KB-1..5]` 片段回答；
  2. 禁止虚构未提及的公司、学校、薪资或错误技术栈（例如明确区分 KuiLab 点阵为 2D Canvas 离屏贴图而非 WebGL，ProofPR 运行时不调用大模型）；
  3. 知识库未收录的私人信息直接诚实告知，并引导通过微信 `linsk27` 或 GitHub Issue 联系。

---

## 三、智能槽位（Slots）与路由引导矩阵（`shared/slots.js`）

每轮提问先经过 `resolveSlotsAndRoute(prompt)` 抽取意图与槽位，并按 SSE 顺序返回：`tool` → `token`（流式正文）→ `action`（可选站内动作）→ `ui`（可选生成式组件）→ `guide`（路由引导按钮 + 追问建议）→ `done`。

| 意图 (`intent`) | 关键槽位 (`slots`) | 自动挂载组件 / 动作 | 推荐站内路由引导 (`routeGuides`) |
| :--- | :--- | :--- | :--- |
| `resume` | `{ entity: "404_@林达" }` | `ResumeCard`（附 PDF/MD 导出） | `About`（热敏名片） / `Work`（项目详情） |
| `project` | `{ projectId, projectIds }` | `ProjectGrid`（精准过滤该项目） | `Work` / `Sites`（若是线上站点项目） |
| `projects` | `{ category: "all" }` | `ProjectGrid`（全部项目） | `Work` / `Sites` |
| `sites` | `{ siteId }` | `LiveSiteEmbed`（iframe 站群） | `Sites`（全屏体验） / `Work` |
| `writing` | `{ source: "gblog-rss" }` | `ArticleList`（实时 RSS 文章） | `Work · Writing` / `Sites` |
| `github` | `{ user: "linsk27" }` | `GithubTelemetry`（热力图+语言） | `Work` / `About` |
| `skills` | `{ topic: "stack" }` | `SkillsList` | `About`（物理标签墙） / `Work` |
| `contact` | `{ channel: "wechat" }` | `ContactStrip` | `About`（导出 PNG 名片） |
| `play` | `{ topic: "arcade" }` | 无额外卡片，直接引导 | `Play`（AI 2048 / 弹球 / 落沙） / `About` |
| `architecture` | `{ topic: "kuilab" }` | 无额外卡片 | `Play` / `About` |
| `theme` | `{ theme: "light" \| "dark" }` | `action: set_theme`（真实切主题） | `Play` / `Sites` / `About` |
| `general` | `{}` | 无额外卡片 | `Work` / `Play` |

---

## 四、模型配置与容灾链（`api/agent.js`）

默认对接智谱 BigModel 免费模型链（可在 `.env.local` 或服务器环境变量中随时覆盖）：

```env
ZHIPU_API_KEY=你的智谱API_Key
LLM_BASE_URL=https://open.bigmodel.cn/api/paas/v4
LLM_MODEL=glm-4-flash-250414
LLM_FALLBACK_MODELS=glm-4.5-flash,glm-4.7-flash
```

- 主用 `glm-4-flash-250414`（高可用、首字快），遇到 429/超时（8s）自动降级到 `glm-4.5-flash` → `glm-4.7-flash`（自动附带 `thinking: { type: "disabled" }` 消除思考延迟）→ 本地确定性兜底。
- 内置单 IP 每分钟 25 次轻量限流（`127.0.0.1` 不限流），保护免费额度不被刷爆。

---

## 五、日常维护与上云操作清单

1. **更新个人简历或挂接原版 PDF**
   - 编辑 `shared/knowledge.js` 中的 `RESUME` 对象；
   - 如需提供原版 PDF 下载，将文件放入 `public/resume.pdf` 并将 `RESUME.pdfUrl` 改为 `'/resume.pdf'`。
2. **新增博客文章后同步深度全文底库**
   - 新文章发布到 GBlog 后 **15 分钟内会被 RSS 自动捕获**；
   - 若希望离线底库也包含新文章的完整摘要，在 `kui-core` 目录执行：
     ```bash
     npm run sync-kb
     ```
3. **新增一个项目或槽位**
   - 在 `shared/knowledge.js` 的 `PROJECTS` 追加项目；
   - 在 `shared/slots.js` 的 `PROJECT_MATCHERS` 补一行正则即可同时支持精准卡片挂载与路由引导。
4. **阿里云轻量服务器部署**
   ```bash
   # 1. 服务器上填写 .env（填入 ZHIPU_API_KEY 与 PORT=3000）
   # 2. 构建并启动零依赖生产服务（同时托管 dist/ 与 /api/*，内存 < 50MB）
   npm install
   npm run build
   npm run start
   ```
   - 建议使用 `pm2 start server.mjs --name kui-core` 守护进程，并用 Nginx 反向代理到 `127.0.0.1:3000`（记得对 `/api/agent` 关闭 `proxy_buffering off;` 以保障 SSE 逐字流式推送）。
