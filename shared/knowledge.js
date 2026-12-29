/**
 * Authentic data for 404_@林达 (Linda) & her live websites.
 */

export const PROFILE = {
  handle: '404_@林达',
  alias: 'Linda',
  role: 'AI & Full-Stack Engineer',
  motto: '先做能验证的东西，再谈它是否聪明。',
  github: 'https://github.com/linsk27',
  blog: 'https://gblog.kuilab.cn/',
  skillsHub: 'https://linsk27.github.io/skills/',
  bilibili: 'https://space.bilibili.com/674582664',
  wechat: 'linsk27',
};

export const RESUME = {
  name: '404_@林达 (Linda)',
  title: 'AI & Full-Stack Engineer',
  location: 'UTC+8 · China',
  summary:
    '专注 AI Agent 工作流、Generative UI、确定性开发者工具与交互式 Web/3D 体验。坚持工程可验证、可观测、可回退。',
  focusAreas: [
    {
      group: 'AI & Agent',
      items: ['Multi-Agent Workflow', 'Tool Calling / MCP', 'Agent Skills', 'RAG & LLM Eval', 'Generative UI'],
    },
    {
      group: 'Frontend & 3D',
      items: ['React 19 / Vue 3', 'TypeScript', 'Tailwind CSS v4', 'Canvas / Three.js', 'Motion UI'],
    },
    {
      group: 'Engineering',
      items: ['Node.js / Serverless', 'Electron / CLI', 'GitHub Actions CI/CD', 'Hugo / Content Ops', 'Local LLM Ops'],
    },
  ],
  highlights: [
    {
      name: '竞见',
      role: 'AI Agent · 核心作者',
      detail: '设计多阶段证据采集、交叉核验与可溯源报告生成任务链。',
      url: 'https://linsk27.github.io/projects/jingjian/',
    },
    {
      name: '面试边注',
      role: 'AI Product · 独立开发',
      detail: '打造白话题解、图解主动练习与 AI 面试官逐点评分系统并上线运行。',
      url: 'https://linsk27.github.io/projects/interview-margin/',
    },
    {
      name: 'ProofPR',
      role: 'DevTools · 核心作者',
      detail: '基于 Diff 解析、规则引擎与 Evidence Contract 构建确定性 PR 检查器。',
      url: 'https://linsk27.github.io/projects/proofpr/',
    },
    {
      name: 'Codex Home Migrate',
      role: 'Agent Skill · 核心作者',
      detail: '面向 Windows 环境的只读检测、安全迁移与 Fail-Closed 回滚 Skill。',
      url: 'https://linsk27.github.io/skills/',
    },
    {
      name: 'Signal Atlas & KuiLab',
      role: '3D / Web · 独立开发',
      detail: '探索 Three.js CSS3D 空间工作站与 AI-Native 生成式个人实验主站。',
      url: 'https://linsk27.dpdns.org/',
    },
  ],
  pdfUrl: '', // 后续将真实 PDF 放到 public/resume.pdf 后填入 '/resume.pdf' 即可启用直下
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
    url: 'https://interview.linsk27.dpdns.org/',
    embedUrl: 'https://linsk27.github.io/projects/interview-margin/',
    host: 'interview.linsk27.dpdns.org',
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
    url: 'https://interview.linsk27.dpdns.org/',
    embedUrl: 'https://interview.linsk27.dpdns.org/',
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
    id: 'codex-home-migration',
    date: '2026-11-27',
    category: 'Agent Skill',
    title: 'C 盘又红了？别急着搬 Codex，先让 Agent 替你看一眼',
    url: 'https://linsk27.github.io/p/1127-codex-home-migration/',
  },
  {
    id: 'oc-ferry',
    date: '2026-10-13',
    category: 'AI 工具',
    title: 'WorkBuddy + OC Ferry：把免费模型接进本地 Agent 工作流',
    url: 'https://linsk27.github.io/p/1013-oc-ferry/',
  },
  {
    id: 'llm-wiki',
    date: '2026-10-09',
    category: 'AI 知识库',
    title: 'WorkBuddy + Obsidian：用 AI 维护一个会自己长大的知识库',
    url: 'https://linsk27.github.io/p/1009-workbuddy-obsidian/',
  },
  {
    id: 'jev-laya',
    date: '2026-09-21',
    category: '模型选型',
    title: '别再把大模型当聊天框：Jev 和 Laya 该怎么选',
    url: 'https://linsk27.github.io/projects/laya/',
  },
  {
    id: 'interview-margin-post',
    date: '2026-08-31',
    category: 'AI 产品',
    title: '面试边注：别急着背答案，先把这道题讲明白',
    url: 'https://linsk27.github.io/projects/interview-margin/',
  },
  {
    id: 'proofpr-post',
    date: '2026-05-09',
    category: '工程规范',
    title: 'ProofPR：AI 让写 PR 变快，但 review 没变便宜',
    url: 'https://linsk27.github.io/projects/proofpr/',
  },
];
