/**
 * Structured Intent & Slot Extraction + Smart Route Guidance Engine (Full 4-Language Support: zh / en / ja / fr).
 * Maps visitor queries to explicit slots, Generative UI components, localized route pills, and localized follow-up prompts.
 */
import { PROFILE, LIVE_SITES, PROJECTS } from './knowledge.js';

const PROJECT_MATCHERS = [
  { id: 'jingjian', re: /(竞见|競見|jingjian|淘宝竞品|ppt智能体)/ },
  { id: 'interview-margin', re: /(面试边注|面接辺注|interview\s*margin|面试官|八股)/ },
  { id: 'codex-home-migrate', re: /(codex\s*home|迁移|codex-home-migrate|skill)/ },
  { id: 'proofpr', re: /(proofpr|proof\s*pr|pr证据|pr检查)/ },
  { id: 'local-ai-ops', re: /(local\s*ai\s*ops|阿里云运维|运维工作台)/ },
  { id: 'dev-cockpit', re: /(dev\s*cockpit|本地工作台|资源雷达)/ },
  { id: 'signal-atlas', re: /(signal\s*atlas|3d工作站|css3d)/ },
  { id: 'dsmoney', re: /(大肥鱼|大肥魚|账本|dsmoney)/ },
];

const SITE_MATCHERS = [
  { id: 'interview', re: /(面试边注|面接辺注|面试|interview)/ },
  { id: 'dsmoney', re: /(大肥鱼|大肥魚|账本|dsmoney)/ },
  { id: 'signal-atlas', re: /(signal|atlas|3d工作站)/ },
  { id: 'gblog', re: /(gblog|技术博客|看博客|blog)/ },
];

const PACKS = {
  zh: {
    themeLight: {
      text: '已切换为纯白浅色模式。',
      routeGuides: [
        { label: '去 Play 体验小游戏', route: 'lab' },
        { label: '去 Sites 逛线上站群', route: 'sites' },
      ],
      followUps: ['切回深灰黑夜模式', '介绍一下 404_@林达', '看看代表性 AI 项目'],
    },
    themeDark: {
      text: '已切换为深炭灰黑夜模式。',
      routeGuides: [
        { label: '去 About 看热敏名片', route: 'about' },
        { label: '去 Play 玩 AI 2048', route: 'lab' },
      ],
      followUps: ['切回纯白浅色模式', '查看我的 GitHub 热力图', '这个网站的原理是什么'],
    },
    play: {
      text: '站内 Play 区内置了 4 个纯前端实时互动实验：AI 2048、AI 弹球、落沙物理沙盘与 ASCII 视觉工坊。',
      routeGuides: [
        { label: '前往 Play 开玩', route: 'lab' },
        { label: '去 About 甩物理标签墙', route: 'about' },
      ],
      followUps: ['AI 2048 是怎么搜最优解的', 'KuiLab 的点阵头像怎么实现的', '看看代表性 AI 项目'],
    },
    github: {
      text: '已同步 `linsk27` 的 GitHub 公开仓库、语言占比与近半年活跃热力图。',
      routeGuides: [
        { label: '去 Work 浏览全部项目', route: 'projects' },
        { label: '去 About 获取名片与联系', route: 'about' },
      ],
      followUps: ['竞见项目的技术架构是什么', 'ProofPR 运行时调大模型吗', '最近在 GBlog 写了什么'],
    },
    openSite: (name, host) => ({
      text: `已在当前工作区嵌入 **${name}**（${host}），可直接浏览交互，或点右上角全屏查看。`,
      routeGuides: [
        { label: '前往 Sites 独立全屏页', route: 'sites' },
        { label: '去 Work 看完整作品集', route: 'projects' },
      ],
      followUps: ['看看其他几个线上站点', '介绍一下 404_@林达', '展示技术栈'],
    }),
    sites: {
      text: '聚合了 4 个独立上线站点：GBlog、面试边注、大肥鱼账本与 Signal Atlas，切标签即可直接预览。',
      routeGuides: [
        { label: '前往 Sites 全屏体验', route: 'sites' },
        { label: '去 Work 查看项目复盘', route: 'projects' },
      ],
      followUps: ['介绍一下面试边注', 'Signal Atlas 是怎么做的', '查看林达的简历'],
    },
    resume: {
      text: `**${PROFILE.handle}（Linda）**，${PROFILE.role}。${PROFILE.motto} 下方已附上个人简历，可在线预览 PDF 或导出。`,
      routeGuides: [
        { label: '去 About 领热敏名片', route: 'about' },
        { label: '去 Work 看项目详情', route: 'projects' },
      ],
      followUps: ['竞见项目的技术架构', '查看 GitHub 实时数据', '打开线上站群体验'],
    },
    contact: {
      text: '可以直接复制微信号 `linsk27`，或在 GitHub 提 Issue 交流合作。',
      routeGuides: [{ label: '去 About 导出 PNG 名片', route: 'about' }],
      followUps: ['查看林达的个人简历', '看看代表性 AI 项目'],
    },
    skills: {
      text: '技术栈按问题域划分为 AI Agent 工作流、前端与 3D 交互、以及确定性工程工具链。',
      routeGuides: [
        { label: '去 About 玩物理标签墙', route: 'about' },
        { label: '去 Work 看落地项目', route: 'projects' },
      ],
      followUps: ['查看完整个人简历', 'ProofPR 为什么不调大模型', '查看 GitHub 活跃语言'],
    },
    writing: {
      text: '已关联 GBlog 最新 RSS 文章列表，涵盖 Agent Skill、模型选型与 AI 知识库实践。',
      routeGuides: [
        { label: '前往 Work · Writing 列表', route: 'writing' },
        { label: '去 Sites 直接逛 GBlog', route: 'sites' },
      ],
      followUps: ['总结一下 Codex Home 迁移文章', 'Laya 判别式决策引擎讲了什么', '查看代表项目'],
    },
    project: (names, hasLive) => ({
      text: `已定位 **${names}**，下方卡片可直接展开在线预览。`,
      routeGuides: [
        { label: '前往 Work 浏览全部作品', route: 'projects' },
        ...(hasLive ? [{ label: '前往 Sites 全屏体验', route: 'sites' }] : []),
      ],
      followUps: ['这个项目的核心取舍是什么', '看看其他 AI 项目', '查看林达的简历'],
    }),
    projects: {
      text: '重点项目覆盖 AI Agent、确定性工程工具、本地运维台与 3D 交互，点卡片可本页预览。',
      routeGuides: [
        { label: '前往 Work 分类筛选', route: 'projects' },
        { label: '前往 Sites 站群直达', route: 'sites' },
      ],
      followUps: ['详细介绍竞见的架构', 'Local AI Ops 有什么安全边界', '查看个人简历'],
    },
    architecture: {
      text: 'KuiLab 采用 2D Canvas 离屏圆点贴图实现 3D 点阵头像，底层运行生命演化动态背景，后端通过实时 RSS + GitHub 知识库检索接入智谱流式模型。',
      routeGuides: [
        { label: '去 Play 体验 AI 游戏', route: 'lab' },
        { label: '去 About 看名片与物理墙', route: 'about' },
      ],
      followUps: ['点阵头像为什么不用 WebGL', '介绍一下 404_@林达', '查看 GitHub 实时更新'],
    },
    general: {
      text: `${PROFILE.handle}，${PROFILE.role}。${PROFILE.motto} 可以直接问我项目架构、博客文章，或点下方入口逛逛站内模块。`,
      routeGuides: [
        { label: '去 Work 看作品与文章', route: 'projects' },
        { label: '去 Play 玩 AI 小游戏', route: 'lab' },
      ],
      followUps: ['介绍一下 404_@林达并附简历', '最近在 GBlog 更新了什么', '查看 GitHub 实时状态'],
    },
    identity: {
      text: `哼哼，本精灵是驻守在 KuiLab 的数字小管家 **小葵** 哒～平时帮站主 **${PROFILE.handle}** 看守这片实验室，顺便陪你聊他的项目、文章，或者带你去逛站群和玩小游戏。如果想看阿逵的完整简历，直接跟我说一声就行啦！`,
      routeGuides: [
        { label: '去 About 领热敏名片', route: 'about' },
        { label: '去 Play 玩 AI 小游戏', route: 'lab' },
      ],
      followUps: ['介绍一下 404_@林达并附简历', '看看代表性 AI 项目', '带我去 Play 玩一局 2048'],
    },
    emotion: {
      text: '抱抱你，辛苦啦！不管是在赶进度还是刷题找方向，都先深呼吸歇两分钟，我随时陪你聊，或者带你去 Play 玩一局轻松的小游戏换换脑子～',
      routeGuides: [
        { label: '去 Play 玩一局放松一下', route: 'lab' },
        { label: '去 Sites 看看面试边注', route: 'sites' },
      ],
      followUps: ['带我去玩 2048 放松一下', '夸夸我给我加加油', '介绍一下 404_@林达'],
    },
    ambient: {
      text: '好呀，已经帮你切换了一套新的动态背景，看看这次的氛围喜不喜欢～',
      routeGuides: [
        { label: '去 Play 体验互动玩具', route: 'lab' },
        { label: '去 About 甩物理标签墙', route: 'about' },
      ],
      followUps: ['再换一个背景', '切回纯白浅色模式', '带我去玩游戏'],
    },
    navConfirm: {
      lab: '好呀，这就带你去 Play 游戏区放松一下，2048、弹球和落沙都给你备好啦！',
      sites: '没问题，马上带你去 Sites 线上站群，4 个站点可以直接切换体验～',
      writing: '好嘞，这就带你去 Writing 博客区看看林达最近的技术复盘。',
      projects: '走起，带你去 GitHub 与作品页逛逛他的核心项目！',
      about: '好呀，这就带你去 About 页领一张热敏名片，顺便可以画个签名留念～',
      home: '好呀，已经带你回到 KUI LAB 首页，随时可以继续和我聊。',
    },
  },

  en: {
    themeLight: {
      text: 'Switched to Pure White Light Mode.',
      routeGuides: [
        { label: 'Open Play Arcade', route: 'lab' },
        { label: 'Explore Live Sites', route: 'sites' },
      ],
      followUps: ['Switch back to Deep Charcoal mode', 'Introduce 404_@Linda with resume', 'Show flagship AI projects'],
    },
    themeDark: {
      text: 'Switched to Deep Charcoal Dark Mode.',
      routeGuides: [
        { label: 'View About & Pass', route: 'about' },
        { label: 'Play AI 2048', route: 'lab' },
      ],
      followUps: ['Switch to Light mode', 'Show GitHub activity heatmap', 'How is KuiLab built?'],
    },
    play: {
      text: 'The Play arcade includes 4 real-time client-side experiments: Expectimax AI 2048, Neural Pong, Falling Sand physics, and ASCII Camera Studio.',
      routeGuides: [
        { label: 'Open Play Arcade', route: 'lab' },
        { label: 'Try Physics Wall on About', route: 'about' },
      ],
      followUps: ['How does AI 2048 search optimal moves?', 'How is the 3D point cloud built?', 'Show flagship AI projects'],
    },
    github: {
      text: 'Synced `linsk27` public repositories, language breakdown, and 6-month contribution heatmap.',
      routeGuides: [
        { label: 'Browse All Projects', route: 'projects' },
        { label: 'Get Contact & Pass', route: 'about' },
      ],
      followUps: ['Explain JingJian architecture', 'Does ProofPR call LLMs at runtime?', 'Recent posts on GBlog'],
    },
    openSite: (name, host) => ({
      text: `Embedded **${name}** (${host}) directly below — interact inline or click fullscreen.`,
      routeGuides: [
        { label: 'Open Fullscreen in Sites', route: 'sites' },
        { label: 'View All Work', route: 'projects' },
      ],
      followUps: ['Show other live sites', 'Introduce 404_@Linda with resume', 'Show tech stack'],
    }),
    sites: {
      text: 'Four live deployed sites are aggregated here: GBlog, Interview Margin, DSMoney Ledger, and Signal Atlas.',
      routeGuides: [
        { label: 'Open Sites Hub', route: 'sites' },
        { label: 'Read Project Notes', route: 'projects' },
      ],
      followUps: ['Tell me about Interview Margin', 'How was Signal Atlas built?', 'Show Linda’s resume'],
    },
    resume: {
      text: '**404_@Linda (Shikui Lin)** — Web & AI Application Engineer (Class of 2026). Attached below is his full resume with PDF preview and export.',
      routeGuides: [
        { label: 'Thermal Pass on About', route: 'about' },
        { label: 'Explore Projects', route: 'projects' },
      ],
      followUps: ['Explain JingJian Agent workflow', 'Show GitHub live stats', 'Explore live deployed sites'],
    },
    contact: {
      text: 'Copy WeChat `linsk27` below, email him directly, or connect on GitHub.',
      routeGuides: [{ label: 'Export PNG Pass on About', route: 'about' }],
      followUps: ['Show Linda’s full resume', 'Show flagship AI projects'],
    },
    skills: {
      text: 'Core stack spans AI Agent workflows, Frontend & 3D Graphics, and deterministic developer tooling.',
      routeGuides: [
        { label: 'Play Physics Wall on About', route: 'about' },
        { label: 'See Shipped Projects', route: 'projects' },
      ],
      followUps: ['Show full resume', 'Why is ProofPR deterministic?', 'Show GitHub language stats'],
    },
    writing: {
      text: 'Synced latest GBlog RSS articles covering Agent Skills, model routing, and AI knowledge workflows.',
      routeGuides: [
        { label: 'Open Writing List', route: 'writing' },
        { label: 'Browse GBlog in Sites', route: 'sites' },
      ],
      followUps: ['Summarize Codex Home Migrate', 'What is Laya about?', 'Show flagship projects'],
    },
    project: (names, hasLive) => ({
      text: `Located **${names}** — click any card below to preview inline.`,
      routeGuides: [
        { label: 'Browse All Projects', route: 'projects' },
        ...(hasLive ? [{ label: 'Open Fullscreen in Sites', route: 'sites' }] : []),
      ],
      followUps: ['What are the key engineering trade-offs?', 'Show other AI projects', 'Show Linda’s resume'],
    }),
    projects: {
      text: 'Featured work spans AI Agents, deterministic DevTools, local LLM ops, and 3D WebGL experiments.',
      routeGuides: [
        { label: 'Filter Projects in Work', route: 'projects' },
        { label: 'Open Live Sites', route: 'sites' },
      ],
      followUps: ['Explain JingJian architecture', 'What safety rails does Local AI Ops have?', 'Show resume'],
    },
    architecture: {
      text: 'KuiLab renders its 3D avatar with sprite-blitted 2D Canvas, runs Conway’s Game of Life in the background, and streams answers via live RSS + GitHub RAG.',
      routeGuides: [
        { label: 'Try AI Games in Play', route: 'lab' },
        { label: 'Explore About Page', route: 'about' },
      ],
      followUps: ['Why 2D Canvas instead of WebGL for the avatar?', 'Introduce 404_@Linda', 'Show GitHub telemetry'],
    },
    general: {
      text: '404_@Linda (Shikui Lin) builds verifiable AI Agents, Generative UI, and developer tools. Ask about any project, blog post, or explore the pages below.',
      routeGuides: [
        { label: 'Explore Work & Writing', route: 'projects' },
        { label: 'Play AI Mini-Games', route: 'lab' },
      ],
      followUps: ['Introduce 404_@Linda with his resume', 'Latest posts on GBlog', 'Show live GitHub stats'],
    },
    identity: {
      text: 'Heh, I’m **Kui-chan**, the slightly chuunibyou digital sprite guarding KuiLab for its creator **404_@Linda (Shikui Lin)**! Ask me about his AI projects, blog posts, or let me guide you to the live sites and mini-games — just say the word if you want to pull up his resume.',
      routeGuides: [
        { label: 'Visit About & Pass', route: 'about' },
        { label: 'Open Play Arcade', route: 'lab' },
      ],
      followUps: ['Introduce 404_@Linda with his resume', 'Show flagship AI projects', 'Take me to Play 2048'],
    },
    emotion: {
      text: 'Hey, take a quick breather — you are doing better than you think! I am right here if you want to chat, unwind with a quick game, or explore something inspiring.',
      routeGuides: [
        { label: 'Take a Break in Play', route: 'lab' },
        { label: 'Explore Live Sites', route: 'sites' },
      ],
      followUps: ['Take me to Play 2048', 'Switch to Light mode', 'Introduce 404_@Linda'],
    },
    ambient: {
      text: 'Done! Switched the ambient canvas to a fresh vibe for you.',
      routeGuides: [
        { label: 'Open Play Arcade', route: 'lab' },
        { label: 'Visit About Page', route: 'about' },
      ],
      followUps: ['Cycle background again', 'Take me to Play', 'Show live sites'],
    },
    navConfirm: {
      lab: 'You got it! Taking you over to the Play arcade for a fun break right now.',
      sites: 'On it! Jumping straight to the Sites hub so you can explore all four live apps.',
      writing: 'Sure thing! Heading over to the Writing feed to check out recent posts.',
      projects: 'Let’s go! Opening the GitHub & Projects showcase for you now.',
      about: 'Heading to the About page — grab a thermal pass or leave a hand-drawn signature!',
      home: 'Welcome back home! I am right here whenever you want to chat.',
    },
  },

  ja: {
    themeLight: {
      text: 'ライトモード（純白）に切り替えました。',
      routeGuides: [
        { label: 'Play でミニゲームを遊ぶ', route: 'lab' },
        { label: 'Sites で公開サイトを見る', route: 'sites' },
      ],
      followUps: ['ダークグレーに戻す', '404_@林達の履歴書を見せて', '代表的な AI 作品を見せて'],
    },
    themeDark: {
      text: 'ダークグレーモードに切り替えました。',
      routeGuides: [
        { label: 'About で名刺を見る', route: 'about' },
        { label: 'AI 2048 を遊ぶ', route: 'lab' },
      ],
      followUps: ['ライトモードに切替', 'GitHub の活動統計を見る', 'このサイトの仕組みは？'],
    },
    play: {
      text: 'Play ページには AI 2048、AI ピンポン、落ち砂物理、ASCII 工房の 4 つのリアルタイム実験を搭載しています。',
      routeGuides: [
        { label: 'Play ページを開く', route: 'lab' },
        { label: 'About の物理タグ壁へ', route: 'about' },
      ],
      followUps: ['AI 2048 の探索アルゴリズムは？', '3D 点群アバターの仕組みは？', '代表的な AI 作品を見せて'],
    },
    github: {
      text: '`linsk27` の公開リポジトリ、言語比率、直近半年のコントリビューションを同期しました。',
      routeGuides: [
        { label: 'Work で全作品を見る', route: 'projects' },
        { label: 'About で連絡先を見る', route: 'about' },
      ],
      followUps: ['競見のアーキテクチャを教えて', 'ProofPR は実行時に LLM を使う？', 'GBlog の最新記事は？'],
    },
    openSite: (name, host) => ({
      text: `**${name}**（${host}）をここに埋め込みました。直接操作や全画面表示ができます。`,
      routeGuides: [
        { label: 'Sites で全画面表示', route: 'sites' },
        { label: 'Work で作品一覧を見る', route: 'projects' },
      ],
      followUps: ['他の公開サイトを見る', '404_@林達の履歴書を見る', '技術スタックを見せて'],
    }),
    sites: {
      text: 'GBlog・面接辺注・大肥魚家計簿・Signal Atlas の 4 つの公開サイトをタブ切り替えで体験できます。',
      routeGuides: [
        { label: 'Sites を全画面で開く', route: 'sites' },
        { label: 'Work で解説記事を読む', route: 'projects' },
      ],
      followUps: ['面接辺注について教えて', 'Signal Atlas の作り方は？', '林達の履歴書を見せて'],
    },
    resume: {
      text: '**404_@林達（林仕逵 / Linda）**、Web・AI アプリケーション開発者（2026年卒）。下に履歴書カードと PDF プレビューを添付しました。',
      routeGuides: [
        { label: 'About で名刺を受け取る', route: 'about' },
        { label: 'Work で作品詳細を見る', route: 'projects' },
      ],
      followUps: ['競見 Agent の仕組みを教えて', 'GitHub のライブ統計を見る', '公開サイト集を開く'],
    },
    contact: {
      text: 'WeChat `linsk27` のコピー、メール、または GitHub からお気軽にご連絡ください。',
      routeGuides: [{ label: 'About で PNG 名刺を保存', route: 'about' }],
      followUps: ['履歴書を見る', '代表的な AI プロジェクトを見る'],
    },
    skills: {
      text: 'AI Agent ワークフロー、フロントエンド・3D 表現、決定論的な開発者ツールの 3 領域に注力しています。',
      routeGuides: [
        { label: 'About の物理タグ壁へ', route: 'about' },
        { label: 'Work で実績を見る', route: 'projects' },
      ],
      followUps: ['履歴書を見る', 'ProofPR が LLM を使わない理由は？', 'GitHub の使用言語を見る'],
    },
    writing: {
      text: 'GBlog の最新 RSS 記事を同期しました。Agent Skill やモデル選定、AI 知識ベース実践をまとめています。',
      routeGuides: [
        { label: 'Work · 記事一覧を開く', route: 'writing' },
        { label: 'Sites で GBlog を読む', route: 'sites' },
      ],
      followUps: ['Codex Home 移行記事を要約して', 'Laya の記事内容を教えて', '代表プロジェクトを見る'],
    },
    project: (names, hasLive) => ({
      text: `**${names}** を見つけました。下のカードからそのままプレビューできます。`,
      routeGuides: [
        { label: 'Work で全作品を見る', route: 'projects' },
        ...(hasLive ? [{ label: 'Sites で全画面体験', route: 'sites' }] : []),
      ],
      followUps: ['設計上の工夫点は？', '他の AI プロジェクトを見る', '履歴書を見る'],
    }),
    projects: {
      text: 'AI Agent、決定論的 DevTools、ローカル LLM 運用、3D WebGL 実験などの主要作品を一覧できます。',
      routeGuides: [
        { label: 'Work でカテゴリ別に探す', route: 'projects' },
        { label: 'Sites で公開アプリを試す', route: 'sites' },
      ],
      followUps: ['競見の設計を詳しく', 'Local AI Ops の安全設計は？', '履歴書を見る'],
    },
    architecture: {
      text: 'KuiLab は 2D Canvas スプライト描画の 3D 点群、ライフゲーム背景、RSS＋GitHub リアルタイム RAG で構築しています。',
      routeGuides: [
        { label: 'Play で AI ゲームを試す', route: 'lab' },
        { label: 'About ページを見る', route: 'about' },
      ],
      followUps: ['点群に WebGL を使わない理由は？', '404_@林達の履歴書を見る', 'GitHub 統計を見る'],
    },
    general: {
      text: '404_@林達（林仕逵）は検証可能な AI Agent と開発者ツールを作っています。作品や記事、履歴書について何でも聞いてください。',
      routeGuides: [
        { label: 'Work で作品と記事を見る', route: 'projects' },
        { label: 'Play でミニゲームを遊ぶ', route: 'lab' },
      ],
      followUps: ['404_@林達のプロフィールと履歴書', 'GBlog の最新記事は？', 'GitHub の活動を見る'],
    },
    emotion: {
      text: 'お疲れさまです！少しひと息つきませんか？おしゃべりでも、Play のミニゲームで気分転換でも、いつでも付き合いますよ。',
      routeGuides: [
        { label: 'Play で気分転換する', route: 'lab' },
        { label: 'Sites を覗いてみる', route: 'sites' },
      ],
      followUps: ['Play ページを開いて', '404_@林達の履歴書を見せて', '背景を切り替えて'],
    },
    identity: {
      text: 'ふふっ、私は KuiLab を守るデジタル精霊「小葵（Kui-chan）」だよ！サイト主の **404_@林達（Linda）** に代わって作品や記事を案内したり、ミニゲームへ連れて行ったりしてるんだ。彼の履歴書が見たくなったら、いつでも声をかけてね！',
      routeGuides: [
        { label: 'About で名刺を見る', route: 'about' },
        { label: 'Play でミニゲームを遊ぶ', route: 'lab' },
      ],
      followUps: ['404_@林達の履歴書を見せて', '代表的な AI 作品を見せて', 'Play ページへ移動して'],
    },
    ambient: {
      text: '背景モードを切り替えました！新しい雰囲気を楽しんでくださいね。',
      routeGuides: [
        { label: 'Play ページを開く', route: 'lab' },
        { label: 'About ページへ', route: 'about' },
      ],
      followUps: ['もう一度背景を変える', 'Play ページへ移動して', '公開サイトを見る'],
    },
    navConfirm: {
      lab: '了解です！さっそく Play のミニゲームコーナーへご案内しますね。',
      sites: 'はい！4 つの公開アプリを体験できる Sites ページへ移動します。',
      writing: '了解です！最新記事が並ぶ Writing ページを開きますね。',
      projects: 'はい！GitHub と作品一覧ページへ移動します。',
      about: 'About ページへご案内します！名刺や手書きサイン壁もぜひ楽しんでください。',
      home: 'ホーム画面に戻りました！いつでも気軽に話しかけてくださいね。',
    },
  },

  fr: {
    themeLight: {
      text: 'Mode clair blanc pur activé.',
      routeGuides: [
        { label: 'Ouvrir Play (Jeux)', route: 'lab' },
        { label: 'Explorer Sites', route: 'sites' },
      ],
      followUps: ['Revenir en gris anthracite', 'Présente 404_@Linda avec son CV', 'Montre les projets IA'],
    },
    themeDark: {
      text: 'Mode sombre gris anthracite activé.',
      routeGuides: [
        { label: 'Voir le pass sur À propos', route: 'about' },
        { label: 'Jouer à AI 2048', route: 'lab' },
      ],
      followUps: ['Passer en mode clair', 'Voir les stats GitHub', 'Comment fonctionne KuiLab ?'],
    },
    play: {
      text: 'L’espace Play propose 4 expériences temps réel : AI 2048, AI Pong, bac à sable physique et Studio ASCII.',
      routeGuides: [
        { label: 'Ouvrir l’arcade Play', route: 'lab' },
        { label: 'Mur physique sur À propos', route: 'about' },
      ],
      followUps: ['Comment fonctionne l’IA de 2048 ?', 'Comment est fait le nuage de points 3D ?', 'Montre les projets IA'],
    },
    github: {
      text: 'Dépôts publics, langages et carte d’activité GitHub de `linsk27` synchronisés.',
      routeGuides: [
        { label: 'Voir tous les projets', route: 'projects' },
        { label: 'Contact & Pass sur À propos', route: 'about' },
      ],
      followUps: ['Architecture de JingJian', 'ProofPR appelle-t-il un LLM ?', 'Derniers articles sur GBlog'],
    },
    openSite: (name, host) => ({
      text: `**${name}** (${host}) est intégré ci-dessous — vous pouvez interagir ou passer en plein écran.`,
      routeGuides: [
        { label: 'Ouvrir en plein écran', route: 'sites' },
        { label: 'Voir tous les projets', route: 'projects' },
      ],
      followUps: ['Voir les autres sites en ligne', 'Présente 404_@Linda avec son CV', 'Voir la stack technique'],
    }),
    sites: {
      text: 'Quatre sites déployés sont regroupés ici : GBlog, Interview Margin, DSMoney et Signal Atlas.',
      routeGuides: [
        { label: 'Ouvrir le hub Sites', route: 'sites' },
        { label: 'Lire les retours de projets', route: 'projects' },
      ],
      followUps: ['Parle-moi d’Interview Margin', 'Comment Signal Atlas est-il conçu ?', 'Voir le CV de Linda'],
    },
    resume: {
      text: '**404_@Linda (Shikui Lin)** — Développeur Web & IA (promo 2026). Voici son CV complet avec aperçu PDF ci-dessous.',
      routeGuides: [
        { label: 'Pass thermique sur À propos', route: 'about' },
        { label: 'Voir les projets', route: 'projects' },
      ],
      followUps: ['Architecture de l’agent JingJian', 'Voir les stats GitHub en direct', 'Explorer les sites en ligne'],
    },
    contact: {
      text: 'Copiez son WeChat `linsk27`, envoyez un e-mail ou échangez via GitHub.',
      routeGuides: [{ label: 'Exporter le pass PNG', route: 'about' }],
      followUps: ['Voir le CV complet', 'Montre les projets IA principaux'],
    },
    skills: {
      text: 'Stack articulée autour des workflows AI Agent, du Frontend/3D et des outils développeurs déterministes.',
      routeGuides: [
        { label: 'Mur physique sur À propos', route: 'about' },
        { label: 'Voir les projets', route: 'projects' },
      ],
      followUps: ['Voir le CV complet', 'Pourquoi ProofPR est déterministe ?', 'Langages actifs sur GitHub'],
    },
    writing: {
      text: 'Flux RSS GBlog synchronisé : Agent Skills, choix de modèles et bases de connaissances IA.',
      routeGuides: [
        { label: 'Ouvrir la liste d’articles', route: 'writing' },
        { label: 'Lire GBlog dans Sites', route: 'sites' },
      ],
      followUps: ['Résume l’article Codex Home', 'Que présente l’article Laya ?', 'Voir les projets'],
    },
    project: (names, hasLive) => ({
      text: `Projet trouvé : **${names}** — cliquez sur la carte ci-dessous pour l’aperçu en ligne.`,
      routeGuides: [
        { label: 'Voir tous les projets', route: 'projects' },
        ...(hasLive ? [{ label: 'Ouvrir dans Sites', route: 'sites' }] : []),
      ],
      followUps: ['Quels sont les choix d’architecture ?', 'Voir d’autres projets IA', 'Voir le CV'],
    }),
    projects: {
      text: 'Projets phares couvrant les Agents IA, DevTools déterministes, ops LLM local et expériences 3D.',
      routeGuides: [
        { label: 'Filtrer dans Projets', route: 'projects' },
        { label: 'Ouvrir les sites en ligne', route: 'sites' },
      ],
      followUps: ['Détails sur JingJian', 'Sécurité de Local AI Ops', 'Voir le CV'],
    },
    architecture: {
      text: 'KuiLab utilise un Canvas 2D pour l’avatar en nuage de points 3D, un fond Jeu de la Vie et un RAG temps réel RSS + GitHub.',
      routeGuides: [
        { label: 'Essayer les jeux IA', route: 'lab' },
        { label: 'Découvrir À propos', route: 'about' },
      ],
      followUps: ['Pourquoi Canvas 2D au lieu de WebGL ?', 'Présente 404_@Linda', 'Voir les stats GitHub'],
    },
    general: {
      text: '404_@Linda (Shikui Lin) conçoit des Agents IA vérifiables, de la Generative UI et des outils dev. Posez vos questions ou explorez ci-dessous.',
      routeGuides: [
        { label: 'Explorer Projets & Articles', route: 'projects' },
        { label: 'Jouer aux mini-jeux IA', route: 'lab' },
      ],
      followUps: ['Présente 404_@Linda avec son CV', 'Derniers articles sur GBlog', 'Voir les stats GitHub'],
    },
    identity: {
      text: 'Héhé, je suis **Kui-chan**, l’esprit numérique qui veille sur KuiLab pour son créateur **404_@Linda (Shikui Lin)** ! Je peux te présenter ses projets IA, ses articles ou t’emmener jouer — dis-moi simplement si tu veux afficher son CV.',
      routeGuides: [
        { label: 'Voir À propos & Pass', route: 'about' },
        { label: 'Ouvrir l’arcade Play', route: 'lab' },
      ],
      followUps: ['Présente 404_@Linda avec son CV', 'Montre les projets IA principaux', 'Emmène-moi dans Play'],
    },
    emotion: {
      text: 'Prends une petite pause, tu fais déjà du super boulot ! Je suis là si tu veux discuter, te détendre avec un mini-jeu ou explorer le labo.',
      routeGuides: [
        { label: 'Pause détente dans Play', route: 'lab' },
        { label: 'Explorer Sites', route: 'sites' },
      ],
      followUps: ['Emmène-moi dans Play', 'Change le fond', 'Présente 404_@Linda'],
    },
    ambient: {
      text: 'C’est fait ! J’ai changé l’ambiance du fond interactif pour toi.',
      routeGuides: [
        { label: 'Ouvrir Play', route: 'lab' },
        { label: 'Voir À propos', route: 'about' },
      ],
      followUps: ['Changer encore le fond', 'Ouvrir les jeux', 'Voir les sites en ligne'],
    },
    navConfirm: {
      lab: 'Avec plaisir ! Je t’emmène tout de suite dans l’espace Play pour te détendre.',
      sites: 'C’est parti ! Direction la page Sites pour tester les 4 applications en ligne.',
      writing: 'Tout de suite ! J’ouvre la section Articles pour parcourir les derniers billets.',
      projects: 'En route vers GitHub et les projets phares !',
      about: 'Direction À propos — tu peux y récupérer un pass thermique ou laisser ta signature !',
      home: 'Te voilà de retour à l’accueil ! Parle-moi quand tu veux.',
    },
  },
};

/**
 * Extracts structured intent, entity slots, UI component mount, and localized route guides / follow-ups.
 */
export function resolveSlotsAndRoute(prompt, lang = 'zh') {
  const q = String(prompt || '').toLowerCase().trim();
  const L = PACKS[lang] || PACKS.zh;
  const wantsNav =
    /(带我去|带我到|跳转|切到|切换.*页|打开|去玩|去逛|去看看|回到首页|返回首页|回首页|take me|go to|navigate|open |jump to|開いて|行って|移動|連れて|ouvre|emmène|va sur|direction)/.test(
      q
    );

  // 0. Direct Voice/Text Smart Navigation & Ambient Controls
  if (/(换.*背景|切换.*背景|背景.*换|cycle background|switch background|背景.*切替|背景.*変|change.*fond)/.test(q)) {
    return {
      intent: 'ambient',
      slots: { action: 'cycle_ambient' },
      tool: 'ui.cycle_ambient()',
      component: null,
      payload: null,
      action: { type: 'cycle_ambient' },
      ...L.ambient,
    };
  }

  if (wantsNav) {
    let targetRoute = null;
    if (/(首页|主页|home|ホーム|accueil)/.test(q)) targetRoute = 'home';
    else if (/(游戏|play|2048|弹球|落沙|沙盘|ascii|放松|ゲーム|jeux|arcade)/.test(q))
      targetRoute = 'lab';
    else if (/(站点|站群|sites|面试边注|大肥鱼|signal|サイト|sites en ligne)/.test(q))
      targetRoute = 'sites';
    else if (/(关于|about|名片|签名墙|留言|物理墙|プロフィール|à propos|signature)/.test(q))
      targetRoute = 'about';
    else if (/(文章|博客|writing|gblog|記事|articles)/.test(q)) targetRoute = 'writing';
    else if (/(项目|作品|github|work|プロジェクト|projets)/.test(q)) targetRoute = 'projects';

    if (targetRoute) {
      return {
        intent: 'navigate',
        slots: { route: targetRoute },
        tool: `router.navigate("${targetRoute}")`,
        component: null,
        payload: null,
        action: { type: 'navigate', value: targetRoute, delayMs: 1100 },
        text: L.navConfirm[targetRoute],
        routeGuides:
          targetRoute === 'lab'
            ? L.play.routeGuides
            : targetRoute === 'sites'
              ? L.sites.routeGuides
              : L.general.routeGuides,
        followUps:
          targetRoute === 'lab'
            ? L.play.followUps
            : targetRoute === 'sites'
              ? L.sites.followUps
              : L.general.followUps,
      };
    }
  }

  // 1. Direct UI Control Slot: Theme Switch
  if (/(浅色|白底|白天|light mode|切白|ライト|mode clair)/.test(q)) {
    return {
      intent: 'theme',
      slots: { theme: 'light' },
      tool: 'ui.set_theme("light")',
      component: null,
      payload: null,
      action: { type: 'set_theme', value: 'light' },
      ...L.themeLight,
    };
  }
  if (/(深色|深灰|黑夜|暗色|dark mode|切黑|ダーク|mode sombre|anthracite)/.test(q)) {
    return {
      intent: 'theme',
      slots: { theme: 'dark' },
      tool: 'ui.set_theme("dark")',
      component: null,
      payload: null,
      action: { type: 'set_theme', value: 'dark' },
      ...L.themeDark,
    };
  }

  // 2. Slot: Play / Interactive Games
  if (/(小游戏|游戏|2048|弹球|落沙|沙盘|玩点什么|play|arcade|ゲーム|ピンポン|jeux|jouer)/.test(q)) {
    return {
      intent: 'play',
      slots: { topic: 'arcade' },
      tool: 'guide.route("play")',
      component: null,
      payload: null,
      action: null,
      ...L.play,
    };
  }

  // 3. Slot: GitHub Live Telemetry
  if (/(github|热力图|提交|贡献|代码统计|telemetry|heatmap|开源仓库|最近更新.*仓库|ヒートマップ|統計|dépôts)/.test(q)) {
    return {
      intent: 'github',
      slots: { user: 'linsk27' },
      tool: 'github.fetch_telemetry("linsk27")',
      component: 'GithubTelemetry',
      payload: null,
      action: null,
      ...L.github,
    };
  }

  // 4. Slot: Open Specific Live Site
  for (const m of SITE_MATCHERS) {
    if (m.re.test(q) && /(打开|预览|进入|体验|逛|访问|看看站点|open|launch|開く|ouvrir)/.test(q)) {
      const site = LIVE_SITES.find((s) => s.id === m.id);
      if (site) {
        return {
          intent: 'sites',
          slots: { siteId: site.id },
          tool: `open_site("${site.id}")`,
          component: 'LiveSiteEmbed',
          payload: { siteId: site.id },
          action: null,
          ...L.openSite(site.name, site.host),
        };
      }
    }
  }

  // 5. Slot: Sites Hub Overview
  if (/(站点|站群|合集|矩阵|组合|嵌入|sites|hub|所有网站|线上网站|公開サイト|サイト一覧|sites en ligne)/.test(q)) {
    return {
      intent: 'sites',
      slots: { siteId: 'gblog' },
      tool: 'mount_site_hub()',
      component: 'LiveSiteEmbed',
      payload: { siteId: 'gblog' },
      action: null,
      ...L.sites,
    };
  }

  // 6. Slot: Assistant Self-Identity ("你是谁" / "who are you") — natural intro WITHOUT dropping ResumeCard
  if (/(你是谁|你叫什么|你是干嘛|你是什么|小葵|kui[\s-]?chan|关于你|介绍.*自己|who are you|what are you|about you|あなたは何者|あなたは誰|君は誰|qui es-tu|tu es qui|présente-toi)/.test(q)) {
    return {
      intent: 'identity',
      slots: { entity: 'Kui-chan' },
      tool: 'kui_persona.introduce()',
      component: null,
      payload: null,
      action: null,
      ...L.identity,
    };
  }

  // 6.5. Slot: Profile & Resume — ONLY trigger ResumeCard on explicit resume/bio/intro requests,
  // NOT on casual banter or specific Q&A that merely mentions "林达" (e.g. "你愿意背叛林达吗").
  const explicitResumeReq =
    /(^me$|简历|履历|个人介绍|自我介绍|教育背景|实习经历|工作经历|个人简介|\bresume\b|\bcv\b|履歴書|プロフィール|mon cv|son cv)/.test(
      q
    ) ||
    /((介绍|聊聊|说说|认识|了解|看看|查看|附上|展示|给我|who is|introduce|tell me about|about|教えて|présente).{0,10}(林达|林達|林仕逵|linda|站主|博主|作者|404_@))/.test(
      q
    ) ||
    /((林达|林達|林仕逵|linda|站主|博主|作者).{0,6}(是谁|简介|简历|背景|介绍|履历|bio|profile))/.test(
      q
    );

  if (explicitResumeReq) {
    return {
      intent: 'resume',
      slots: { entity: '404_@林达' },
      tool: 'load_resume("404_@林达")',
      component: 'ResumeCard',
      payload: null,
      action: null,
      ...L.resume,
    };
  }

  // 7. Slot: Contact & Social
  if (/(联系|微信|wechat|合作|找你|contact|b站|名片|連絡)/.test(q)) {
    return {
      intent: 'contact',
      slots: { channel: 'wechat' },
      tool: 'load_contact()',
      component: 'ContactStrip',
      payload: null,
      action: null,
      ...L.contact,
    };
  }

  // 8. Slot: Tech Stack & Skills
  if (/(技术栈|技能|skills|stack|会什么|擅长|スキル|技術スタック|compétences)/.test(q)) {
    return {
      intent: 'skills',
      slots: { topic: 'stack' },
      tool: 'load_skills()',
      component: 'SkillsList',
      payload: null,
      action: null,
      ...L.skills,
    };
  }

  // 9. Slot: Writing / GBlog RSS Posts
  if (/(博客|文章|写作|最新.*文|article|writing|rss|laya|jev|obsidian|oc ferry|記事|ブログ)/.test(q)) {
    return {
      intent: 'writing',
      slots: { source: 'gblog-rss' },
      tool: 'fetch_gblog_rss()',
      component: 'ArticleList',
      payload: null,
      action: null,
      ...L.writing,
    };
  }

  // 10. Slot: Specific Project or Projects Grid
  const matchedIds = PROJECT_MATCHERS.filter((m) => m.re.test(q)).map((m) => m.id);
  if (matchedIds.length > 0) {
    const matched = PROJECTS.filter((p) => matchedIds.includes(p.id));
    const names = matched.map((p) => p.name).join(lang === 'zh' || lang === 'ja' ? '、' : ', ');
    const hasLive = matchedIds.some((id) => ['interview-margin', 'dsmoney', 'signal-atlas'].includes(id));
    return {
      intent: 'project',
      slots: { projectId: matchedIds[0], projectIds: matchedIds },
      tool: `query_project("${matchedIds[0]}")`,
      component: 'ProjectGrid',
      payload: { ids: matchedIds },
      action: null,
      ...L.project(names, hasLive),
    };
  }

  if (/(项目|作品|案例|project|プロジェクト|projets)/.test(q)) {
    return {
      intent: 'projects',
      slots: { category: 'all' },
      tool: `query_projects(${PROJECTS.length})`,
      component: 'ProjectGrid',
      payload: { ids: null },
      action: null,
      ...L.projects,
    };
  }

  // 11. Slot: KuiLab Architecture / Implementation
  if (/(原理|怎么做的|架构|怎么实现|怎么工作|设计|点阵|背景|键盘|how is.*built|仕組み|fonctionne)/.test(q)) {
    return {
      intent: 'architecture',
      slots: { topic: 'kuilab' },
      tool: 'inspect_architecture("kui-core")',
      component: null,
      payload: null,
      action: null,
      ...L.architecture,
    };
  }

  // 11.5. Slot: Emotional Care / Greetings / Warm Companion Banter
  if (
    /(你好|嗨|哈喽|在吗|好累|累了|压力|焦虑|迷茫|紧张|无聊|开心|难过|夸夸|加油|真好看|好酷|厉害|谢谢|辛苦|hello|hi\b|hey\b|tired|stressed|bored|anxious|thanks|awesome|こんにちは|疲れ|ありがとう|bonjour|fatigué|merci)/.test(
      q
    ) &&
    q.length <= 42
  ) {
    return {
      intent: 'emotion',
      slots: { mood: 'warm' },
      tool: 'kui_voice.empathy()',
      component: null,
      payload: null,
      action: null,
      ...L.emotion,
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
    ...L.general,
  };
}
