/**
 * Authentic data for 404_@林达 (Linda) & her live websites.
 */

export const PROFILE = {
  handle: '404_@林达',
  realName: '林仕逵',
  alias: 'Linda',
  role: 'Web 开发 / AI 应用开发（2026 届）',
  motto: '先做能验证的东西，再谈它是否聪明。',
  github: 'https://github.com/linsk27',
  blog: 'https://gblog.kuilab.cn/',
  skillsHub: 'https://linsk27.github.io/skills/',
  bilibili: 'https://space.bilibili.com/674582664',
  wechat: 'linsk27',
  email: '1809578063@qq.com',
};

export const RESUME = {
  name: '林仕逵 · 404_@林达',
  title: 'Web 开发 / AI 应用开发（2026 届本科）',
  location: '广州 / 深圳',
  email: '1809578063@qq.com',
  summary:
    '惠州学院 2026 届软件工程本科，具备广东华南虎、美的集团与厦门品牌方舟三段全栈 / AI 应用开发实习经历；专注 AI Agent 工作流编排、RAG 混合检索、Vue3 / React 复杂表单架构与 Three.js 三维可视化。',
  education: {
    school: '惠州学院',
    major: '软件工程（本科 · 2026 届）',
    period: '2022.09 – 2026.06',
    honors: [
      '全国大学生计算机设计大赛全国三等奖',
      '蓝桥杯 C++ B 组广东省二等奖、三等奖',
      '中国国际大学生创新大赛院赛特等奖',
      '校数学竞赛三等奖',
      '团支部十佳部长',
    ],
  },
  focusAreas: [
    {
      group: '前端开发',
      items: ['Vue2 / Vue3', 'React', 'Nuxt3', 'TypeScript', 'Pinia', 'UniApp', 'H5', 'Element UI/Plus'],
    },
    {
      group: 'AI 应用',
      items: ['AI Agent', 'RAG', 'Embedding', '向量检索', 'SSE'],
    },
    {
      group: '后端与工程化',
      items: ['Flask', 'MySQL', 'SQLAlchemy', 'RESTful API', 'Vite', 'SSR/SSG', 'Nginx'],
    },
    {
      group: '可视化',
      items: ['Three.js', 'ECharts', 'Canvas / 3D'],
    },
  ],
  internships: [
    {
      company: '广东华南虎科技有限公司',
      role: 'AI 应用开发实习生',
      period: '2026.02 – 2026.08',
      projects: [
        {
          name: '竞见｜AI 品牌竞品调研智能体',
          url: 'https://linsk27.github.io/projects/jingjian/',
          summary:
            '独立开发工作流型调研智能体，串联品牌核验、公开资料检索、淘宝商品采集、内容校验与 PPT/HTML 报告生成。',
          bullets: [
            '接入 OpenAI 兼容模型与 Tavily 搜索，以结构化输出、Pydantic 校验与有界重试提升稳定性。',
            '基于 FastAPI/asyncio 编排 8 阶段可恢复流水线，结合 Playwright CDP、幂等检查点与 WebSocket 登录人工接管。',
            '构建 SQLite FTS5 + Embedding + RRF 混合检索 RAG 知识库，结合 React/SSE 与分层会话记忆实现可溯源流式问答。',
          ],
        },
        {
          name: 'STEMM 智能设备微信小程序',
          url: '',
          summary:
            '面向家庭陪伴与安全看护，打通智能公仔语音交互及小车遥控、建图导航与异常告警闭环。',
          bullets: [
            '基于 UniApp/Vue 3、Spring Boot 与 MQTT 打通声纹、唤醒词、音色克隆及陌生人/跌倒/火灾识别告警。',
            '设计 HKDF/HMAC-SHA256 双向认证、AES-GCM 加密与 20-byte 分帧的 BLE 安全配网链路。',
            '构建小车「云端发现、局域网直连」架构，实现 Cartographer 建图导航、双路监控与状态版本校验。',
          ],
        },
      ],
    },
    {
      company: '美的集团',
      role: '前端开发实习生',
      period: '2025.09 – 2026.01',
      projects: [
        {
          name: 'SRM 供应商关系管理系统',
          url: '',
          summary:
            '面向供应商准入、资质维护、银行账户、合同与授信/账期配置的多角色全生命周期协同平台。',
          bullets: [
            '通过字典缓存、请求复用、局部监听与按区块挂载缩小更新范围，优化复杂表单联动性能。',
            '将字段组件、显隐/禁用、校验与联动抽象为表单 Schema，维护依赖映射与状态转移规则。',
            '结合角色 RBAC 与流程状态控制按钮入口，完善多角色页面权限管控。',
          ],
        },
      ],
    },
    {
      company: '厦门品牌方舟科技有限公司',
      role: '前端开发实习生',
      period: '2024.04 – 2025.07',
      projects: [
        {
          name: 'AMZ123 亚马逊账号模拟注册平台（已上线）',
          url: '',
          summary:
            '面向跨境电商卖家的仿真开户模拟系统，帮助卖家提前熟悉注册流程并减少正式开户返工。',
          bullets: [
            '基于 Vue3、TypeScript 与 Pinia 统一建模步骤进度、表单数据、材料状态与异常反馈。',
            '使用 sessionStorage 快照配合路由守卫和步骤前置校验，实现刷新/误关断点续填与防非法跳步。',
            '设计虚拟资料面板与一键填充交互，降低身份、地址、店铺等模拟资料重复录入成本。',
          ],
        },
      ],
    },
  ],
  highlights: [
    {
      name: '知境 ContextForge AI 知识工作台',
      role: '毕设 · Vue3 + TS + Flask + MySQL + SSE',
      detail:
        '打通资料入库、上下文包、900/120 重叠分块、SHA-256 指纹与 Embedding 混合排序，支持 [S1] 来源追溯问答。',
      url: 'https://github.com/linsk27',
    },
    {
      name: 'AI + CMS 自动建站系统',
      role: '计算机设计大赛国三 · Nuxt3 + Element Plus',
      detail:
        'Schema 驱动低代码渲染与 AI 受控结构化生成，结合 SSR/SSG、懒加载与 Promise.allSettled 批量素材容错。',
      url: 'https://github.com/linsk27',
    },
    {
      name: '三维数字孪生可视化平台',
      role: '项目实践 · Three.js + ECharts',
      detail:
        '覆盖智慧园区/工厂/水库场景，基于 Raycaster 拾取、世界坐标投影与视口边界检测解决弹窗遮挡越界问题。',
      url: 'https://linsk27.dpdns.org/',
    },
    {
      name: '竞见 · AI 品牌竞品调研智能体',
      role: 'AI Agent · 核心作者',
      detail: '8 阶段可恢复调研流水线、Playwright CDP 采集、混合检索 RAG 与可溯源 PPT/HTML 报告。',
      url: 'https://linsk27.github.io/projects/jingjian/',
    },
  ],
  pdfUrl: '/resume.pdf',
};

export const LIVE_SITES = [
  {
    id: 'gblog',
    name: 'GBlog',
    subtitle: '技术博客',
    url: 'https://gblog.kuilab.cn/',
    host: 'gblog.kuilab.cn',
    tag: 'Writing',
    embeddable: true,
  },
  {
    id: 'interview',
    name: '面试边注',
    subtitle: 'AI 面试官与图解题库',
    url: 'https://interview.kuilab.cn/',
    host: 'interview.kuilab.cn',
    tag: 'AI Product',
    embeddable: true,
  },
  {
    id: 'dsmoney',
    name: '大肥鱼账本',
    subtitle: '实时入账交互账本',
    url: 'https://dsmoney.kuilab.cn/',
    host: 'dsmoney.kuilab.cn',
    tag: 'App',
    embeddable: true,
  },
  {
    id: 'signal-atlas',
    name: 'Signal Atlas',
    subtitle: 'Three.js 3D 工作站',
    url: 'https://linsk27.dpdns.org/',
    host: 'linsk27.dpdns.org',
    tag: '3D / WebGL',
    embeddable: true,
  },
];

export const PROJECTS = [
  {
    id: 'jingjian',
    name: '竞见',
    category: 'AI Agent',
    summary: '多阶段证据采集、交叉核验与可溯源报告生成任务链。',
    stack: ['AI Agent', 'Evidence Chain', 'TypeScript'],
    url: 'https://linsk27.github.io/projects/jingjian/',
    embedUrl: 'https://linsk27.github.io/projects/jingjian/',
  },
  {
    id: 'interview-margin',
    name: '面试边注',
    category: 'AI Product',
    summary: '白话题解、图解、主动练习与 AI 面试官逐点评分。',
    stack: ['LLM Eval', 'React', 'Diagrams'],
    url: 'https://interview.kuilab.cn/',
    embedUrl: 'https://interview.kuilab.cn/',
  },
  {
    id: 'codex-home-migrate',
    name: 'Codex Home Migrate',
    category: 'Agent Skill',
    summary: '给 Agent 使用的 Windows 只读检测、安全迁移与回滚 Skill。',
    stack: ['Agent Skill', 'PowerShell', 'Fail-Closed'],
    url: 'https://linsk27.github.io/skills/',
    embedUrl: 'https://linsk27.github.io/skills/',
  },
  {
    id: 'proofpr',
    name: 'ProofPR',
    category: 'DevTools',
    summary: '基于 Diff 解析、规则引擎与 Evidence Contract 的确定性 PR 检查器。',
    stack: ['GitHub Actions', 'CLI', 'Rules'],
    url: 'https://linsk27.github.io/projects/proofpr/',
    embedUrl: 'https://linsk27.github.io/projects/proofpr/',
  },
  {
    id: 'local-ai-ops',
    name: 'Local AI Ops',
    category: 'AI Infra',
    summary: '本地模型服务、端口与运行时异常观测面板。',
    stack: ['Local LLM', 'Observability', 'TypeScript'],
    url: 'https://linsk27.github.io/projects/local-ai-ops/',
    embedUrl: 'https://linsk27.github.io/projects/local-ai-ops/',
  },
  {
    id: 'dev-cockpit',
    name: 'Dev Cockpit',
    category: 'DevTools',
    summary: '自动识别多栈项目、启动命令、端口与 Git 状态的本地工作台。',
    stack: ['Electron', 'Vue 3', 'TypeScript'],
    url: 'https://linsk27.github.io/projects/dev-cockpit/',
    embedUrl: 'https://linsk27.github.io/projects/dev-cockpit/',
  },
  {
    id: 'signal-atlas',
    name: 'Signal Atlas',
    category: '3D / WebGL',
    summary: 'Three.js + CSS3D 沉浸式 3D 工作站与真实网页内嵌实验。',
    stack: ['Three.js', 'CSS3D', 'WebGL'],
    url: 'https://linsk27.dpdns.org/',
    embedUrl: 'https://linsk27.dpdns.org/',
  },
  {
    id: 'dsmoney',
    name: '大肥鱼账本',
    category: 'App',
    summary: '每秒实时滚动的轻量个人入账工具。',
    stack: ['Web App', 'Interactive'],
    url: 'https://dsmoney.kuilab.cn/',
    embedUrl: 'https://dsmoney.kuilab.cn/',
  },
];

export const FALLBACK_ARTICLES = [
  {
    id: 'p-1127-codex-home-migration',
    date: '2026-11-27',
    category: '工具',
    title: 'C 盘又红了？别急着搬 Codex，先让 Agent 替你看一眼',
    summary: '把检查、迁移、验收和回滚整理成一个 Agent Skill，先从只读检测开始，确认安全后再动手。',
    cover: 'https://gblog.kuilab.cn/img/projects/codex-home-migration-cover.svg',
    url: 'https://gblog.kuilab.cn/p/1127-codex-home-migration/',
  },
  {
    id: 'p-1013-oc-ferry',
    date: '2026-10-13',
    category: '工具',
    title: '【workbuddy】+OC Ferry 免费模型使用！！！',
    summary: 'OC Ferry 是个开源小工具，把 OpenCode 的免费模型接进 WorkBuddy 用。',
    cover: 'https://gblog.kuilab.cn/p/1013-oc-ferry/oc-ferry-dark_hu_7c2d25efa36d09e4.png',
    url: 'https://gblog.kuilab.cn/p/1013-oc-ferry/',
  },
  {
    id: 'p-1009-workbuddy-obsidian',
    date: '2026-10-09',
    category: '工具',
    title: 'WorkBuddy + Obsidian：用 AI 维护一个会自己长大的知识库',
    summary: '不用手动整理，也不用折腾 RAG —— 靠 WorkBuddy 里的「Karpathy LLM Wiki」持续沉淀。',
    cover: 'https://gblog.kuilab.cn/p/1009-workbuddy-obsidian/obsidian-vault_hu_e3cabf5b780d5078.png',
    url: 'https://gblog.kuilab.cn/p/1009-workbuddy-obsidian/',
  },
  {
    id: 'projects-laya',
    date: '2026-09-21',
    category: '开源项目',
    title: '别再把大模型当聊天框：Jev 和 Laya 该怎么选',
    summary: 'Jev 和 Laya 都在做“让模型直接输出可执行判断”，从实际工作流、公开测试和部署代价拆解选型。',
    cover: 'https://gblog.kuilab.cn/img/projects/laya-devto-cover.png',
    url: 'https://gblog.kuilab.cn/projects/laya/',
  },
  {
    id: 'projects-interview-margin',
    date: '2026-08-31',
    category: '开源项目',
    title: '面试边注：别急着背答案，先把这道题讲明白',
    summary: '把前端、Java 后端和 AI 应用题库做成支持白话题解、图解、主动练习与 AI 面试官评分的网站。',
    cover: 'https://gblog.kuilab.cn/img/projects/interview-margin-home.png',
    url: 'https://gblog.kuilab.cn/projects/interview-margin/',
  },
  {
    id: 'projects-jingjian',
    date: '2026-08-26',
    category: '开源项目',
    title: '竞见：从淘宝采集到可追溯的竞品报告',
    summary: '输入品类和样本范围，采集淘宝商品证据，生成竞品研究 PPTX，再用可追溯的 RAG 继续查询历史报告。',
    cover: 'https://gblog.kuilab.cn/img/projects/jingjian-research-center-latest.png',
    url: 'https://gblog.kuilab.cn/projects/jingjian/',
  },
];
