/**
 * Structured Intent & Slot Extraction + Smart Route Guidance Engine.
 * Maps visitor queries to explicit slots, Generative UI components, in-site route pills, and follow-up prompts.
 */
import { PROFILE, LIVE_SITES, PROJECTS } from './knowledge.js';

const PROJECT_MATCHERS = [
  { id: 'jingjian', re: /(竞见|淘宝竞品|ppt智能体)/ },
  { id: 'interview-margin', re: /(面试边注|面试官|八股)/ },
  { id: 'codex-home-migrate', re: /(codex\s*home|迁移|codex-home-migrate|skill)/ },
  { id: 'proofpr', re: /(proofpr|proof\s*pr|pr证据|pr检查)/ },
  { id: 'local-ai-ops', re: /(local\s*ai\s*ops|阿里云运维|运维工作台)/ },
  { id: 'dev-cockpit', re: /(dev\s*cockpit|本地工作台|资源雷达)/ },
  { id: 'signal-atlas', re: /(signal\s*atlas|3d工作站|css3d)/ },
  { id: 'dsmoney', re: /(大肥鱼|账本|dsmoney)/ },
];

const SITE_MATCHERS = [
  { id: 'interview', re: /(面试边注|面试|interview)/ },
  { id: 'dsmoney', re: /(大肥鱼|账本|dsmoney)/ },
  { id: 'signal-atlas', re: /(signal|atlas|3d工作站)/ },
  { id: 'gblog', re: /(gblog|技术博客|看博客)/ },
];

/**
 * Extracts structured intent, entity slots, UI component mount, route guides, and follow-up suggestions.
 */
export function resolveSlotsAndRoute(prompt) {
  const q = String(prompt || '').toLowerCase().trim();

  // 1. Direct UI Control Slot: Theme Switch
  if (/(浅色|白底|白天|light mode|切白)/.test(q)) {
    return {
      intent: 'theme',
      slots: { theme: 'light' },
      tool: 'ui.set_theme("light")',
      component: null,
      payload: null,
      action: { type: 'set_theme', value: 'light' },
      text: '已切换为纯白浅色模式。',
      routeGuides: [
        { label: '去 Play 体验小游戏', route: 'lab' },
        { label: '去 Sites 逛线上站群', route: 'sites' },
      ],
      followUps: ['切回深灰黑夜模式', '介绍一下 404_@林达', '看看代表性 AI 项目'],
    };
  }
  if (/(深色|深灰|黑夜|暗色|dark mode|切黑)/.test(q)) {
    return {
      intent: 'theme',
      slots: { theme: 'dark' },
      tool: 'ui.set_theme("dark")',
      component: null,
      payload: null,
      action: { type: 'set_theme', value: 'dark' },
      text: '已切换为深炭灰黑夜模式。',
      routeGuides: [
        { label: '去 About 看热敏名片', route: 'about' },
        { label: '去 Play 玩 AI 2048', route: 'lab' },
      ],
      followUps: ['切回纯白浅色模式', '查看我的 GitHub 热力图', '这个网站的原理是什么'],
    };
  }

  // 2. Slot: Play / Interactive Games
  if (/(小游戏|游戏|2048|弹球|落沙|沙盘|玩点什么|play|arcade)/.test(q)) {
    return {
      intent: 'play',
      slots: { topic: 'arcade' },
      tool: 'guide.route("play")',
      component: null,
      payload: null,
      action: null,
      text: '站内 Play 区内置了 3 个纯前端实时互动玩具：Expectimax AI 托管 2048、带弹道预测射线的 AI 弹球，以及落沙/流液物理沙盘。',
      routeGuides: [
        { label: '前往 Play 开玩', route: 'lab' },
        { label: '去 About 甩物理标签墙', route: 'about' },
      ],
      followUps: ['AI 2048 是怎么搜最优解的', 'KuiLab 的点阵头像怎么实现的', '看看你的代表项目'],
    };
  }

  // 3. Slot: GitHub Live Telemetry
  if (/(github|热力图|提交|贡献|代码统计|telemetry|heatmap|开源仓库|最近更新.*仓库)/.test(q)) {
    return {
      intent: 'github',
      slots: { user: 'linsk27' },
      tool: 'github.fetch_telemetry("linsk27")',
      component: 'GithubTelemetry',
      payload: null,
      action: null,
      text: '已同步 `linsk27` 的 GitHub 公开仓库、语言占比与近半年活跃热力图。',
      routeGuides: [
        { label: '去 Work 浏览全部项目', route: 'projects' },
        { label: '去 About 获取名片与联系', route: 'about' },
      ],
      followUps: ['竞见项目的技术架构是什么', 'ProofPR 运行时调大模型吗', '最近在 GBlog 写了什么'],
    };
  }

  // 4. Slot: Open Specific Live Site
  for (const m of SITE_MATCHERS) {
    if (m.re.test(q) && /(打开|预览|进入|体验|逛|访问|看看站点)/.test(q)) {
      const site = LIVE_SITES.find((s) => s.id === m.id);
      if (site) {
        return {
          intent: 'sites',
          slots: { siteId: site.id },
          tool: `open_site("${site.id}")`,
          component: 'LiveSiteEmbed',
          payload: { siteId: site.id },
          action: null,
          text: `已在当前工作区嵌入 **${site.name}**（${site.host}），可直接浏览交互，或点右上角全屏查看。`,
          routeGuides: [
            { label: '前往 Sites 独立全屏页', route: 'sites' },
            { label: '去 Work 看完整作品集', route: 'projects' },
          ],
          followUps: ['看看其他几个线上站点', '介绍一下 404_@林达', '展示技术栈'],
        };
      }
    }
  }

  // 5. Slot: Sites Hub Overview
  if (/(站点|站群|合集|矩阵|组合|嵌入|sites|hub|所有网站|线上网站)/.test(q)) {
    return {
      intent: 'sites',
      slots: { siteId: 'gblog' },
      tool: 'mount_site_hub()',
      component: 'LiveSiteEmbed',
      payload: { siteId: 'gblog' },
      action: null,
      text: '聚合了 4 个独立上线站点：GBlog、面试边注、大肥鱼账本与 Signal Atlas，切标签即可直接预览。',
      routeGuides: [
        { label: '前往 Sites 全屏体验', route: 'sites' },
        { label: '去 Work 查看项目复盘', route: 'projects' },
      ],
      followUps: ['介绍一下面试边注', 'Signal Atlas 是怎么做的', '查看林达的简历'],
    };
  }

  // 6. Slot: Profile & Resume
  if (/(me|林达|linda|简历|resume|cv|履历|关于你|你是谁|介绍.*自己|个人介绍)/.test(q)) {
    return {
      intent: 'resume',
      slots: { entity: '404_@林达' },
      tool: 'load_resume("404_@林达")',
      component: 'ResumeCard',
      payload: null,
      action: null,
      text: `**${PROFILE.handle}（Linda）**，${PROFILE.role}。${PROFILE.motto} 下方已附上个人简历，可预览代表项目或一键导出。`,
      routeGuides: [
        { label: '去 About 领热敏名片', route: 'about' },
        { label: '去 Work 看项目详情', route: 'projects' },
      ],
      followUps: ['竞见项目的技术架构', '查看 GitHub 实时数据', '打开线上站群体验'],
    };
  }

  // 7. Slot: Contact & Social
  if (/(联系|微信|wechat|合作|找你|contact|b站|名片)/.test(q)) {
    return {
      intent: 'contact',
      slots: { channel: 'wechat' },
      tool: 'load_contact()',
      component: 'ContactStrip',
      payload: null,
      action: null,
      text: '可以直接复制微信号 `linsk27`，或在 GitHub 提 Issue 交流合作。',
      routeGuides: [
        { label: '去 About 导出 PNG 名片', route: 'about' },
      ],
      followUps: ['查看林达的个人简历', '看看代表性 AI 项目'],
    };
  }

  // 8. Slot: Tech Stack & Skills
  if (/(技术栈|技能|skills|stack|会什么|擅长)/.test(q)) {
    return {
      intent: 'skills',
      slots: { topic: 'stack' },
      tool: 'load_skills()',
      component: 'SkillsList',
      payload: null,
      action: null,
      text: '技术栈按问题域划分为 AI Agent 工作流、前端与 3D 交互、以及确定性工程工具链。',
      routeGuides: [
        { label: '去 About 玩物理标签墙', route: 'about' },
        { label: '去 Work 看落地项目', route: 'projects' },
      ],
      followUps: ['查看完整个人简历', 'ProofPR 为什么不调大模型', '查看 GitHub 活跃语言'],
    };
  }

  // 9. Slot: Writing / GBlog RSS Posts
  if (/(博客|文章|写作|最新.*文|article|writing|rss|laya|jev|obsidian|oc ferry)/.test(q)) {
    return {
      intent: 'writing',
      slots: { source: 'gblog-rss' },
      tool: 'fetch_gblog_rss()',
      component: 'ArticleList',
      payload: null,
      action: null,
      text: '已关联 GBlog 最新 RSS 文章列表，涵盖 Agent Skill、模型选型与 AI 知识库实践。',
      routeGuides: [
        { label: '前往 Work · Writing 列表', route: 'writing' },
        { label: '去 Sites 直接逛 GBlog', route: 'sites' },
      ],
      followUps: ['总结一下 Codex Home 迁移文章', 'Laya 判别式决策引擎讲了什么', '查看代表项目'],
    };
  }

  // 10. Slot: Specific Project or Projects Grid
  const matchedIds = PROJECT_MATCHERS.filter((m) => m.re.test(q)).map((m) => m.id);
  if (matchedIds.length > 0) {
    const matched = PROJECTS.filter((p) => matchedIds.includes(p.id));
    return {
      intent: 'project',
      slots: { projectId: matchedIds[0], projectIds: matchedIds },
      tool: `query_project("${matchedIds[0]}")`,
      component: 'ProjectGrid',
      payload: { ids: matchedIds },
      action: null,
      text: `已定位 **${matched.map((p) => p.name).join('、')}**，下方卡片可直接展开在线预览。`,
      routeGuides: [
        { label: '前往 Work 浏览全部作品', route: 'projects' },
        ...(matchedIds.some((id) => ['interview-margin', 'dsmoney', 'signal-atlas'].includes(id))
          ? [{ label: '前往 Sites 全屏体验', route: 'sites' }]
          : []),
      ],
      followUps: ['这个项目的核心取舍是什么', '看看其他 AI 项目', '查看林达的简历'],
    };
  }

  if (/(项目|作品|案例|project)/.test(q)) {
    return {
      intent: 'projects',
      slots: { category: 'all' },
      tool: `query_projects(${PROJECTS.length})`,
      component: 'ProjectGrid',
      payload: { ids: null },
      action: null,
      text: '重点项目覆盖 AI Agent、确定性工程工具、本地运维台与 3D 交互，点卡片可本页预览。',
      routeGuides: [
        { label: '前往 Work 分类筛选', route: 'projects' },
        { label: '前往 Sites 站群直达', route: 'sites' },
      ],
      followUps: ['详细介绍竞见的架构', 'Local AI Ops 有什么安全边界', '查看个人简历'],
    };
  }

  // 11. Slot: KuiLab Architecture / Implementation
  if (/(原理|怎么做的|架构|怎么实现|怎么工作|设计|点阵|背景|键盘)/.test(q)) {
    return {
      intent: 'architecture',
      slots: { topic: 'kuilab' },
      tool: 'inspect_architecture("kui-core")',
      component: null,
      payload: null,
      action: null,
      text: 'KuiLab 采用 2D Canvas 离屏圆点贴图实现 3D 点阵头像，底层运行生命演化/波形动态背景，后端通过实时 RSS + GitHub 知识库检索接入智谱流式模型。',
      routeGuides: [
        { label: '去 Play 体验 AI 游戏', route: 'lab' },
        { label: '去 About 看名片与物理墙', route: 'about' },
      ],
      followUps: ['点阵头像为什么不用 WebGL', '介绍一下 404_@林达', '查看 GitHub 实时更新'],
    };
  }

  // 12. General Open Question
  return {
    intent: 'general',
    slots: {},
    tool: 'kui_agent.reply()',
    component: null,
    payload: null,
    action: null,
    text: `${PROFILE.handle}，${PROFILE.role}。${PROFILE.motto} 可以直接问我项目架构、博客文章，或点下方入口逛逛站内模块。`,
    routeGuides: [
      { label: '去 Work 看作品与文章', route: 'projects' },
      { label: '去 Play 玩 AI 小游戏', route: 'lab' },
    ],
    followUps: ['介绍一下 404_@林达并附简历', '最近在 GBlog 更新了什么', '查看 GitHub 实时状态'],
  };
}
