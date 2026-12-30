import type { LangCode } from '../types/kui';

export interface ProjectLocaleOverride {
  name?: string;
  summary: string;
}

export interface TranslationPack {
  code: LangCode;
  nativeName: string;
  countryCode: string;
  countryLabel: string;
  city: string;
  timezone: string;
  tzLabel: string;
  islandSwitched: string;
  heroRole: string;
  askPlaceholder: string;
  meLabel: string;
  meSub: string;
  mePrompt: string;
  projectsLabel: string;
  projectsPrompt: string;
  sitesLabel: string;
  sitesPrompt: string;
  meGuide: string;
  header: {
    bgTitle: string;
    cmdTitle: string;
    toLightTitle: string;
    toDarkTitle: string;
    themeDarkToast: string;
    themeLightToast: string;
    bgToastPrefix: string;
    openOriginal: string;
    sfxOnTitle: string;
    sfxOffTitle: string;
    sfxOnToast: string;
    sfxOffToast: string;
  };
  dock: { home: string; sites: string; work: string; play: string; about: string };
  sites: {
    refresh: string;
    fullscreen: string;
    exitFullscreen: string;
    openNewTab: string;
  };
  workTabs: {
    projects: string;
    writing: string;
    github: string;
    grid: string;
    stack: string;
    editorial: string;
    list: string;
    all: string;
    previewHere: string;
    openOriginal: string;
    dragHint: string;
    readHereHint: string;
    syncingGithub: string;
    recentRepos: string;
    liveSync: string;
    snapshot: string;
  };
  playTabs: { title: string; ai2048: string; pong: string; sand: string; ascii: string };
  games: {
    g2048: {
      aiRunning: string;
      aiStart: string;
      hint: string;
    };
    pong: {
      aiRay: string;
      aiRayTitle: string;
      leftHint: string;
      rightHint: string;
    };
    sand: {
      sand: string;
      water: string;
      wall: string;
      erase: string;
      gravity: string;
      gravityTitle: string;
      resetTitle: string;
      clearTitle: string;
      hint: string;
    };
    ascii: {
      ascii: string;
      braille: string;
      blocks: string;
      invert: string;
      density: string;
      upload: string;
      camOn: string;
      camOff: string;
      copy: string;
      copied: string;
      camErr: string;
      hint: string;
    };
  };
  aboutRuler: [string, string, string];
  aboutProfile: {
    badge: string;
    motto: string;
    bio: string;
    pillarsTitle: string;
    nowTitle: string;
    nowItems: string[];
    askMeBtn: string;
    openSitesBtn: string;
  };
  pass: {
    wechatBtn: string;
    wechatCopied: string;
    exportPng: string;
    exported: string;
    bilibili: string;
    copiedToast: string;
    exportedToast: string;
    valid: string;
  };
  guestbook: {
    header: string;
    countSuffix: string;
    drawHint: string;
    undo: string;
    clear: string;
    namePlaceholder: string;
    msgPlaceholder: string;
    footerHint: string;
    submit: string;
    submitting: string;
    emptyErr: string;
    defaultName: string;
    submitFail: string;
    signed: string;
    signedToast: string;
    networkErr: string;
  };
  physics: {
    title: string;
    zeroGOn: string;
    zeroGOff: string;
    resetTitle: string;
    hint: string;
  };
  globe: {
    header: string;
    unroll: string;
    sphere: string;
    hint: string;
    activeTag: string;
    collapseTitle: string;
    expandTitle: string;
  };
  keyboard: {
    expandTitle: string;
    collapseTitle: string;
  };
  palette: {
    placeholder: string;
    askPrefix: string;
    shellPlaceholder: string;
    commands: {
      sites: string;
      work: string;
      play: string;
      about: string;
      github: string;
      githubPrompt: string;
      ambient: string;
      theme: string;
    };
  };
  resume: {
    viewPdf: string;
    downloadPdf: string;
    printPdf: string;
    educationTitle: string;
    internshipsTitle: string;
    selectedProjects: string;
    preview: string;
    summary: string;
    location: string;
  };
  chat: { back: string; thinking: string; placeholder: string };
  island: {
    bg: string;
    toLight: string;
    toDark: string;
    shell: string;
    play: string;
    aiThinking: string;
    aiStreaming: string;
    aiListening: string;
    aiSpeaking: string;
  };
  voice: {
    micStart: string;
    micStop: string;
    micListening: string;
    micUnsupported: string;
    micDenied: string;
    readAloud: string;
    stopReading: string;
    routeToastPrefix: string;
  };
  context: {
    me: string;
    shell: string;
    bg: string;
    toLight: string;
    toDark: string;
    play: string;
    copy: string;
    copied: string;
  };
  projectsMeta: Record<string, ProjectLocaleOverride>;
}

export const TRANSLATIONS: Record<LangCode, TranslationPack> = {
  zh: {
    code: 'zh',
    nativeName: '简体中文',
    countryCode: 'CN',
    countryLabel: 'CN · 中文',
    city: 'Guangdong / Beijing',
    timezone: 'Asia/Shanghai',
    tzLabel: 'CST · UTC+8',
    islandSwitched: '已切换为简体中文',
    heroRole: 'AI · FULL-STACK',
    askPlaceholder: '向小葵提问，或输入指令…',
    meLabel: 'Me',
    meSub: '简历',
    mePrompt: '介绍一下 404_@林达',
    projectsLabel: 'Projects',
    projectsPrompt: '展示代表性 AI 项目',
    sitesLabel: 'Sites',
    sitesPrompt: '展示聚合的线上站点合集',
    meGuide: '首次进站 · 查看简介与简历',
    header: {
      bgTitle: '切换底层交互背景（生命演化 / 脉冲网格 / 点阵）',
      cmdTitle: '⌘K 命令面板 / 终端',
      toLightTitle: '切换纯白模式',
      toDarkTitle: '切换深灰模式',
      themeDarkToast: '深炭灰模式',
      themeLightToast: '纯白模式',
      bgToastPrefix: '背景',
      openOriginal: '原站',
      sfxOnTitle: '关闭交互音效',
      sfxOffTitle: '开启交互音效（键盘 / 点阵 / 游戏）',
      sfxOnToast: '交互音效已开启',
      sfxOffToast: '交互音效已静音',
    },
    dock: { home: 'Core', sites: 'Sites', work: 'Work', play: 'Play', about: 'About' },
    sites: {
      refresh: '刷新当前站点',
      fullscreen: '全屏',
      exitFullscreen: '退出全屏',
      openNewTab: '新标签页打开',
    },
    workTabs: {
      projects: 'Projects',
      writing: 'Writing',
      github: 'GitHub',
      grid: '网格',
      stack: '牌堆',
      editorial: '画报',
      list: '列表',
      all: '全部',
      previewHere: '本页预览',
      openOriginal: '访问原站',
      dragHint: '左右拖拽切牌',
      readHereHint: '点击本页阅读 ↗',
      syncingGithub: '正在同步 GitHub…',
      recentRepos: '近期活跃仓库',
      liveSync: '实时同步',
      snapshot: '本地快照',
    },
    playTabs: { title: 'Play', ai2048: 'AI 2048', pong: 'AI 弹球', sand: '落沙沙盘', ascii: 'ASCII 工坊' },
    games: {
      g2048: {
        aiRunning: 'AI 托管运行中…',
        aiStart: '开启 Expectimax AI 托管',
        hint: '方向键 / WASD 手动操作，或开启 AI 自动搜寻最优解',
      },
      pong: {
        aiRay: 'AI 射线',
        aiRayTitle: 'AI 弹道预测射线',
        leftHint: '鼠标 / W·S / ↑·↓ 控制左侧球拍',
        rightHint: '虚线为 AI 实时反弹落点预测',
      },
      sand: {
        sand: '细沙',
        water: '流液',
        wall: '石墙',
        erase: '橡皮',
        gravity: '重力',
        gravityTitle: '反转重力',
        resetTitle: '重置漏斗场景',
        clearTitle: '清空画布',
        hint: '按住拖动倾倒细沙 / 水流或绘制石墙漏斗',
      },
      ascii: {
        ascii: 'ASCII 字符',
        braille: '盲文点阵',
        blocks: '像素密块',
        invert: '反色',
        density: '密度',
        upload: '上传图片',
        camOn: '关闭摄像头',
        camOff: '摄像头',
        copy: '复制',
        copied: '已复制',
        camErr: '未检测到摄像头权限，可继续拖入本地图片转换',
        hint: '拖入任意图片或启用本地摄像头（100% 本地实时转换）',
      },
    },
    aboutRuler: ['01 名片与档案', '02 手绘签名墙', '03 物理标签墙'],
    aboutProfile: {
      badge: 'PROFILE · 个人档案',
      motto: '先做能验证的东西，再谈它是否聪明。',
      bio: '专注 AI Agent 工作流、Generative UI、确定性开发者工具与交互式 Web/3D 实验。把想法做成能直接上手验证的线上作品。',
      pillarsTitle: '核心方向',
      nowTitle: '当前在做什么',
      nowItems: [
        '打磨 KuiLab AI-Native 个人实验主站与多源 RAG 知识库',
        '持续迭代「面试边注」与「竞见」多阶段证据链 Agent',
        '在 GBlog 记录 Agent Skills、本地模型运维与工程复盘',
      ],
      askMeBtn: '向小葵问我简历',
      openSitesBtn: '浏览线上站点',
    },
    pass: {
      wechatBtn: '微信',
      wechatCopied: '已复制微信',
      exportPng: '存为 PNG',
      exported: '已导出',
      bilibili: 'B站',
      copiedToast: '已复制微信',
      exportedToast: '已导出名片',
      valid: 'VALID',
    },
    guestbook: {
      header: 'GUESTBOOK · 手绘签名墙',
      countSuffix: '条印记',
      drawHint: '在此手绘你的签名',
      undo: '撤销一笔',
      clear: '清空画板',
      namePlaceholder: '署名（可选）',
      msgPlaceholder: '留一句话给 Linda...',
      footerHint: '手写矢量签名自动适配纯白 / 深灰主题',
      submit: '签下印记',
      submitting: '提交中',
      emptyErr: '画一笔签名或写句话吧',
      defaultName: '路过访客',
      submitFail: '提交失败',
      signed: '已签收',
      signedToast: '新访客印记已签收',
      networkErr: '网络异常',
    },
    physics: {
      title: 'PHYSICS TAGS · 重力标签墙',
      zeroGOn: '失重中',
      zeroGOff: '反重力',
      resetTitle: '重新抛落',
      hint: '按住任意标签拖拽抛掷 · 2D 刚体重力碰撞',
    },
    globe: {
      header: '语言与时区',
      unroll: '展开地图',
      sphere: '3D 球体',
      hint: '悬停预览国家，点击切换全站与 AI 语言',
      activeTag: '当前',
      collapseTitle: '收起地球仪',
      expandTitle: '展开 3D 地球仪切换语言',
    },
    keyboard: {
      expandTitle: '展开常驻机械键盘',
      collapseTitle: '收起键盘',
    },
    palette: {
      placeholder: '向小葵提问或执行命令…',
      askPrefix: '问小葵',
      shellPlaceholder: '输入命令，如 neofetch / github / ask 你好 ...',
      commands: {
        sites: '前往 Sites 线上站群',
        work: '前往 Work（项目 / 文章 / GitHub）',
        play: '前往 Play 互动游戏（2048 / 弹球 / 落沙 / ASCII）',
        about: '前往 About（名片 / 签名墙 / 物理墙）',
        github: 'GitHub 热力图与代码遥测',
        githubPrompt: '查看我的 GitHub 热力图与统计',
        ambient: '切换底层背景（网格 / 生命演化 / 点阵）',
        theme: '切换纯白 / 深灰主题',
      },
    },
    resume: {
      viewPdf: '预览 PDF',
      downloadPdf: '下载 PDF',
      printPdf: '打印 / 存 PDF',
      educationTitle: '教育背景与荣誉',
      internshipsTitle: '实习经历',
      selectedProjects: '项目经历',
      preview: '预览',
      summary:
        '惠州学院 2026 届软件工程本科，具备广东华南虎、美的集团与厦门品牌方舟三段全栈 / AI 应用开发实习经历；专注 AI Agent 工作流编排、RAG 混合检索、Vue3 / React 复杂表单架构与 Three.js 三维可视化。',
      location: '广州 / 深圳',
    },
    chat: { back: '返回', thinking: '小葵思考中…', placeholder: '继续向小葵提问…' },
    island: {
      bg: '背景',
      toLight: '切纯白',
      toDark: '切深灰',
      shell: 'UNIX 终端',
      play: 'Play 游戏',
      aiThinking: '小葵 · 检索知识库…',
      aiStreaming: '小葵 · 流式生成中',
      aiListening: '小葵 · 聆听中…',
      aiSpeaking: '小葵 · 语音回复中',
    },
    voice: {
      micStart: '语音对话（支持语音跳转与聊天）',
      micStop: '停止聆听',
      micListening: '正在聆听，请说话…',
      micUnsupported: '当前浏览器暂不支持语音输入',
      micDenied: '请允许麦克风权限',
      readAloud: '朗读',
      stopReading: '停止',
      routeToastPrefix: '即将前往',
    },
    context: {
      me: '认识 Linda · 附简历',
      shell: '打开 UNIX 终端',
      bg: '切换背景',
      toLight: '切换纯白浅色',
      toDark: '切换深灰黑夜',
      play: '前往 Play 互动游戏',
      copy: '复制当前页面链接',
      copied: '已复制链接',
    },
    projectsMeta: {},
  },

  en: {
    code: 'en',
    nativeName: 'English',
    countryCode: 'US',
    countryLabel: 'US · English',
    city: 'San Francisco',
    timezone: 'America/Los_Angeles',
    tzLabel: 'PST · UTC-8',
    islandSwitched: 'Switched to English',
    heroRole: 'AI · FULL-STACK',
    askPlaceholder: 'Ask Kui-chan anything, or type a command…',
    meLabel: 'Me',
    meSub: 'Resume',
    mePrompt: 'Introduce 404_@Linda (Shikui Lin) with his resume',
    projectsLabel: 'Projects',
    projectsPrompt: 'Show flagship AI projects',
    sitesLabel: 'Sites',
    sitesPrompt: 'Show live deployed sites',
    meGuide: 'Start here · bio & resume',
    header: {
      bgTitle: 'Switch ambient canvas (Life / Grid / Dots)',
      cmdTitle: '⌘K Command Palette / Shell',
      toLightTitle: 'Switch to Light Mode',
      toDarkTitle: 'Switch to Dark Mode',
      themeDarkToast: 'Deep Charcoal Mode',
      themeLightToast: 'Pure White Mode',
      bgToastPrefix: 'BG',
      openOriginal: 'Open Site',
      sfxOnTitle: 'Mute interaction SFX',
      sfxOffTitle: 'Enable tactile SFX (keyboard / cloud / games)',
      sfxOnToast: 'Tactile SFX On',
      sfxOffToast: 'SFX Muted',
    },
    dock: { home: 'Core', sites: 'Sites', work: 'Work', play: 'Play', about: 'About' },
    sites: {
      refresh: 'Reload current site',
      fullscreen: 'Fullscreen',
      exitFullscreen: 'Exit fullscreen',
      openNewTab: 'Open in new tab',
    },
    workTabs: {
      projects: 'Projects',
      writing: 'Writing',
      github: 'GitHub',
      grid: 'Grid',
      stack: 'Deck',
      editorial: 'Editorial',
      list: 'List',
      all: 'All',
      previewHere: 'Preview',
      openOriginal: 'Visit Site',
      dragHint: 'DRAG LEFT / RIGHT',
      readHereHint: 'Click to read inline ↗',
      syncingGithub: 'SYNCING GITHUB...',
      recentRepos: 'RECENT REPOSITORIES',
      liveSync: 'LIVE SYNC',
      snapshot: 'SNAPSHOT',
    },
    playTabs: { title: 'Play', ai2048: 'AI 2048', pong: 'AI Pong', sand: 'Falling Sand', ascii: 'ASCII Studio' },
    games: {
      g2048: {
        aiRunning: 'Expectimax AI Running…',
        aiStart: 'Run Expectimax AI Solver',
        hint: 'Use Arrow / WASD keys or let Expectimax AI search optimal moves',
      },
      pong: {
        aiRay: 'AI Ray',
        aiRayTitle: 'Toggle AI bounce prediction laser',
        leftHint: 'MOUSE / W·S / ↑·↓ CONTROL LEFT PADDLE',
        rightHint: 'DASHED LINE = REAL-TIME AI BOUNCE PREDICTION',
      },
      sand: {
        sand: 'SAND',
        water: 'WATER',
        wall: 'WALL',
        erase: 'ERASE',
        gravity: 'Gravity',
        gravityTitle: 'Flip gravity',
        resetTitle: 'Reset hourglass',
        clearTitle: 'Clear canvas',
        hint: 'Drag to pour sand / water or draw monochrome stone funnels',
      },
      ascii: {
        ascii: 'ASCII',
        braille: 'Braille',
        blocks: 'Blocks',
        invert: 'Invert',
        density: 'Density',
        upload: 'Upload',
        camOn: 'Stop Cam',
        camOff: 'Webcam',
        copy: 'Copy',
        copied: 'Copied',
        camErr: 'Camera permission unavailable — drop any local image instead',
        hint: 'Drop any image here or enable local webcam (100% on-device)',
      },
    },
    aboutRuler: ['01 Profile & Pass', '02 Guestbook', '03 Physics Wall'],
    aboutProfile: {
      badge: 'PROFILE · OVERVIEW',
      motto: 'Build something verifiable first, then judge how smart it is.',
      bio: 'Focused on AI Agent workflows, Generative UI, deterministic developer tools, and tactile Web/3D experiences — turning ideas into live verifiable products.',
      pillarsTitle: 'Core Pillars',
      nowTitle: 'Currently Building',
      nowItems: [
        'Refining KuiLab AI-Native personal hub & multi-source RAG knowledge base',
        'Iterating Interview Margin & JingJian multi-stage evidence Agent workflows',
        'Documenting Agent Skills, local LLM ops, and engineering postmortems on GBlog',
      ],
      askMeBtn: 'Ask Kui-chan for Resume',
      openSitesBtn: 'Explore Live Sites',
    },
    pass: {
      wechatBtn: 'WeChat',
      wechatCopied: 'WeChat Copied',
      exportPng: 'Save PNG',
      exported: 'Saved',
      bilibili: 'Bilibili',
      copiedToast: 'Copied WeChat',
      exportedToast: 'Exported Pass',
      valid: 'VALID',
    },
    guestbook: {
      header: 'GUESTBOOK · HANDWRITTEN WALL',
      countSuffix: 'SIGNATURES',
      drawHint: 'DRAW SIGNATURE HERE',
      undo: 'Undo stroke',
      clear: 'Clear pad',
      namePlaceholder: 'Name (optional)',
      msgPlaceholder: 'Leave a note for Linda...',
      footerHint: 'Vector ink strokes adapt seamlessly to Light / Dark themes',
      submit: 'Sign Wall',
      submitting: 'Saving…',
      emptyErr: 'Draw a stroke or write a short note first',
      defaultName: 'Visitor',
      submitFail: 'Failed to save',
      signed: 'Signed!',
      signedToast: 'New visitor signature saved',
      networkErr: 'Network error',
    },
    physics: {
      title: 'PHYSICS TAGS · RIGID BODY WALL',
      zeroGOn: 'Zero-G On',
      zeroGOff: 'Zero-G',
      resetTitle: 'Respawn tags',
      hint: 'Grab & fling any badge · 2D rigid-body gravity simulation',
    },
    globe: {
      header: 'LANGUAGE & TIME',
      unroll: 'Flat Map',
      sphere: '3D Globe',
      hint: 'Hover to preview · Click to switch site & AI language',
      activeTag: 'ACTIVE',
      collapseTitle: 'Minimize globe',
      expandTitle: 'Open 3D globe language switcher',
    },
    keyboard: {
      expandTitle: 'Expand mechanical keyboard',
      collapseTitle: 'Minimize keyboard',
    },
    palette: {
      placeholder: 'Ask Kui-chan or run a command…',
      askPrefix: 'Ask Kui-chan',
      shellPlaceholder: 'Type a command: neofetch / github / ask hello ...',
      commands: {
        sites: 'Go to Sites (Live Deployments)',
        work: 'Go to Work (Projects / Writing / GitHub)',
        play: 'Go to Play Arcade (2048 / Pong / Sand / ASCII)',
        about: 'Go to About (Pass / Guestbook / Physics)',
        github: 'GitHub Activity Heatmap & Telemetry',
        githubPrompt: 'Show my GitHub activity heatmap and stats',
        ambient: 'Cycle Background (Grid / Life / Dots)',
        theme: 'Toggle Pure White / Deep Charcoal Theme',
      },
    },
    resume: {
      viewPdf: 'Preview PDF',
      downloadPdf: 'Download PDF',
      printPdf: 'Print / Save PDF',
      educationTitle: 'EDUCATION & HONORS',
      internshipsTitle: 'INTERNSHIPS',
      selectedProjects: 'SELECTED PROJECTS',
      preview: 'Preview',
      summary:
        'B.Eng. Software Engineering (2026, Huizhou University) with 3 internships at South China Tiger Tech, Midea Group, and BrandArk (AMZ123). Focused on AI Agent workflows, hybrid RAG, Vue3/React schema architectures, and Three.js digital twins.',
      location: 'Guangzhou / Shenzhen',
    },
    chat: { back: 'Back', thinking: 'Kui-chan is thinking…', placeholder: 'Follow up with Kui-chan…' },
    island: {
      bg: 'BG',
      toLight: 'Light Mode',
      toDark: 'Dark Mode',
      shell: 'UNIX Shell',
      play: 'Play Arcade',
      aiThinking: 'Kui-chan · Searching KB…',
      aiStreaming: 'Kui-chan · Streaming',
      aiListening: 'Kui-chan · Listening…',
      aiSpeaking: 'Kui-chan · Speaking',
    },
    voice: {
      micStart: 'Voice Assistant (speak to chat or navigate)',
      micStop: 'Stop listening',
      micListening: 'Listening — speak now…',
      micUnsupported: 'Voice input unavailable in this browser',
      micDenied: 'Microphone permission needed',
      readAloud: 'Listen',
      stopReading: 'Stop',
      routeToastPrefix: 'Jumping to',
    },
    context: {
      me: 'About Linda · Resume',
      shell: 'Open UNIX Shell',
      bg: 'Switch Background',
      toLight: 'Switch to Light',
      toDark: 'Switch to Dark',
      play: 'Open Play Arcade',
      copy: 'Copy Page URL',
      copied: 'URL Copied',
    },
    projectsMeta: {
      jingjian: {
        name: 'JingJian (竞见)',
        summary: 'Multi-stage evidence gathering, cross-verification, and traceable report generation pipeline.',
      },
      'interview-margin': {
        name: 'Interview Margin',
        summary: 'Plain-language solutions, visual diagrams, active drills, and point-by-point AI interviewer grading.',
      },
      'codex-home-migrate': {
        summary: 'Read-only inspection, safe migration, and fail-closed rollback Agent Skill for Windows.',
      },
      proofpr: {
        summary: 'Deterministic PR reviewer built with diff parsing, rule engines, and Evidence Contracts.',
      },
      'local-ai-ops': {
        summary: 'Observability dashboard for local LLM runtimes, ports, and health diagnostics.',
      },
      'dev-cockpit': {
        summary: 'Local multi-stack workspace detecting start commands, ports, and Git status automatically.',
      },
      'signal-atlas': {
        summary: 'Three.js + CSS3D spatial 3D workstation embedding live interactive web apps.',
      },
      dsmoney: {
        name: 'DSMoney Ledger',
        summary: 'Lightweight personal ledger with real-time per-second rolling income tracking.',
      },
    },
  },

  ja: {
    code: 'ja',
    nativeName: '日本語',
    countryCode: 'JP',
    countryLabel: 'JP · 日本語',
    city: 'Tokyo',
    timezone: 'Asia/Tokyo',
    tzLabel: 'JST · UTC+9',
    islandSwitched: '日本語に切り替えました',
    heroRole: 'AI · フルスタック',
    askPlaceholder: '小葵に質問、またはコマンドを入力…',
    meLabel: 'Me',
    meSub: '履歴書',
    mePrompt: '404_@林達（Linda）のプロフィールと履歴書を見せて',
    projectsLabel: 'Projects',
    projectsPrompt: '代表的な AI プロジェクトを見せて',
    sitesLabel: 'Sites',
    sitesPrompt: '公開中のサイト一覧を見せて',
    meGuide: 'はじめての方 · 自己紹介と履歴書',
    header: {
      bgTitle: '背景モード切替（ライフゲーム / グリッド / ドット）',
      cmdTitle: '⌘K コマンドパレット / 端末',
      toLightTitle: 'ライトモードに切替',
      toDarkTitle: 'ダークモードに切替',
      themeDarkToast: 'ダークグレーモード',
      themeLightToast: 'ホワイトモード',
      bgToastPrefix: '背景',
      openOriginal: '元サイト',
      sfxOnTitle: '効果音をミュート',
      sfxOffTitle: 'インタラクション効果音をオン',
      sfxOnToast: '効果音オン',
      sfxOffToast: '効果音ミュート',
    },
    dock: { home: 'ホーム', sites: 'サイト', work: '作品', play: '遊ぶ', about: '紹介' },
    sites: {
      refresh: 'サイトを再読み込み',
      fullscreen: '全画面表示',
      exitFullscreen: '全画面を終了',
      openNewTab: '新しいタブで開く',
    },
    workTabs: {
      projects: '作品',
      writing: '記事',
      github: 'GitHub',
      grid: 'グリッド',
      stack: 'カード',
      editorial: 'マガジン',
      list: 'リスト',
      all: 'すべて',
      previewHere: 'ここでプレビュー',
      openOriginal: '元サイトへ',
      dragHint: '左右にドラッグして切替',
      readHereHint: 'クリックでページ内表示 ↗',
      syncingGithub: 'GitHub を同期中…',
      recentRepos: '最近のリポジトリ',
      liveSync: 'ライブ同期',
      snapshot: 'スナップショット',
    },
    playTabs: { title: 'Play', ai2048: 'AI 2048', pong: 'AI ピンポン', sand: '落ち砂物理', ascii: 'ASCII 工房' },
    games: {
      g2048: {
        aiRunning: 'AI 自動プレイ実行中…',
        aiStart: 'Expectimax AI 自動プレイ開始',
        hint: '矢印キー / WASD で操作、または AI に最適手を探索させる',
      },
      pong: {
        aiRay: 'AI 予測線',
        aiRayTitle: 'AI 弾道予測レーザー表示切替',
        leftHint: 'マウス / W・S / ↑・↓ で左パドルを操作',
        rightHint: '破線は AI のリアルタイム反射予測軌道',
      },
      sand: {
        sand: '砂',
        water: '水',
        wall: '石壁',
        erase: '消去',
        gravity: '重力反転',
        gravityTitle: '重力を反転',
        resetTitle: '砂時計をリセット',
        clearTitle: 'キャンバスを消去',
        hint: 'ドラッグで砂や水を注ぎ、石壁の漏斗を描けます',
      },
      ascii: {
        ascii: 'ASCII 文字',
        braille: '点字ドット',
        blocks: 'ブロック',
        invert: '反転',
        density: '密度',
        upload: '画像読込',
        camOn: 'カメラ停止',
        camOff: 'カメラ',
        copy: 'コピー',
        copied: 'コピー済',
        camErr: 'カメラ権限がありません。ローカル画像をドラッグ＆ドロップしてください',
        hint: '画像をドロップするかローカルカメラを有効化（完全ローカル処理）',
      },
    },
    aboutRuler: ['01 名刺と紹介', '02 サイン壁', '03 物理タグ壁'],
    aboutProfile: {
      badge: 'PROFILE · プロフィール',
      motto: 'まず検証できるものを作り、賢さはその後に語る。',
      bio: 'AI Agent ワークフロー、Generative UI、決定論的な開発者ツール、そして触覚的な Web/3D 体験に注力しています。',
      pillarsTitle: '専門領域',
      nowTitle: '現在の取り組み',
      nowItems: [
        'AI-Native 実験サイト KuiLab とマルチソース RAG 知識ベースの構築',
        '「面接辺注」と多段階証拠検証 Agent「競見」の継続開発',
        'GBlog にて Agent Skills やローカル LLM 運用の知見を発信',
      ],
      askMeBtn: '小葵に履歴書を聞く',
      openSitesBtn: '公開サイトを見る',
    },
    pass: {
      wechatBtn: 'WeChat',
      wechatCopied: 'コピー済み',
      exportPng: 'PNG 保存',
      exported: '保存完了',
      bilibili: 'Bilibili',
      copiedToast: 'WeChat をコピー',
      exportedToast: '名刺を書き出し',
      valid: 'VALID',
    },
    guestbook: {
      header: 'GUESTBOOK · 手書きサイン壁',
      countSuffix: '件のサイン',
      drawHint: 'ここにサインを描く',
      undo: '一画戻す',
      clear: 'クリア',
      namePlaceholder: 'お名前（任意）',
      msgPlaceholder: 'Linda へ一言メッセージ…',
      footerHint: 'ベクター手書きサインはライト・ダーク両テーマに自動対応',
      submit: 'サインを残す',
      submitting: '送信中…',
      emptyErr: 'サインを描くかメッセージを入力してください',
      defaultName: '通りすがり',
      submitFail: '送信に失敗しました',
      signed: '保存しました',
      signedToast: '新しいサインを保存しました',
      networkErr: '通信エラー',
    },
    physics: {
      title: 'PHYSICS TAGS · 物理タグ壁',
      zeroGOn: '無重力中',
      zeroGOff: '無重力',
      resetTitle: '再配置',
      hint: 'タグを掴んで投げて遊べます · 2D 剛体重力シミュレーション',
    },
    globe: {
      header: '言語とタイムゾーン',
      unroll: '平面地図',
      sphere: '3D 地球',
      hint: 'ホバーで国をプレビュー · クリックでサイトと AI の言語を切替',
      activeTag: '使用中',
      collapseTitle: '地球儀を最小化',
      expandTitle: '3D 地球儀で言語を切替',
    },
    keyboard: {
      expandTitle: 'メカニカルキーボードを展開',
      collapseTitle: 'キーボードを折りたたむ',
    },
    palette: {
      placeholder: '小葵に質問、またはコマンドを実行…',
      askPrefix: '小葵に質問',
      shellPlaceholder: 'コマンド入力: neofetch / github / ask こんにちは ...',
      commands: {
        sites: 'Sites 公開サイト集へ',
        work: 'Work（作品 / 記事 / GitHub）へ',
        play: 'Play ミニゲーム（2048 / ピンポン / 落ち砂 / ASCII）へ',
        about: 'About（名刺 / サイン壁 / 物理壁）へ',
        github: 'GitHub 活動ヒートマップと統計',
        githubPrompt: 'GitHub のヒートマップと統計を見せて',
        ambient: '背景モード切替（グリッド / ライフ / ドット）',
        theme: 'ライト / ダークテーマ切替',
      },
    },
    resume: {
      viewPdf: 'PDF プレビュー',
      downloadPdf: 'PDF 保存',
      printPdf: '印刷 / PDF 保存',
      educationTitle: '学歴・受賞歴',
      internshipsTitle: 'インターンシップ経験',
      selectedProjects: '主なプロジェクト',
      preview: 'プレビュー',
      summary:
        '恵州学院 ソフトウェア工学（2026年卒）。広東華南虎科技・美的集団・廈門品牌方舟での 3 社のインターン経験を持ち、AI Agent パイプライン、ハイブリッド RAG、Vue3/React 設計、Three.js 可視化を専門としています。',
      location: '広州 / 深圳',
    },
    chat: { back: '戻る', thinking: '小葵が考え中…', placeholder: '続けて小葵に質問…' },
    island: {
      bg: '背景',
      toLight: 'ライト',
      toDark: 'ダーク',
      shell: 'UNIX 端末',
      play: 'ミニゲーム',
      aiThinking: '小葵 · 知識ベース検索中…',
      aiStreaming: '小葵 · 生成中',
      aiListening: '小葵 · 聞き取り中…',
      aiSpeaking: '小葵 · 音声応答中',
    },
    voice: {
      micStart: '音声アシスタント（話してチャットや移動）',
      micStop: '聞き取り停止',
      micListening: 'どうぞ話してください…',
      micUnsupported: 'このブラウザは音声入力に未対応です',
      micDenied: 'マイクの権限を許可してください',
      readAloud: '読み上げ',
      stopReading: '停止',
      routeToastPrefix: '移動中',
    },
    context: {
      me: 'Linda について · 履歴書',
      shell: 'UNIX 端末を開く',
      bg: '背景を切替',
      toLight: 'ライトモードへ',
      toDark: 'ダークモードへ',
      play: 'Play ゲームへ',
      copy: 'URL をコピー',
      copied: 'コピー済み',
    },
    projectsMeta: {
      jingjian: {
        name: '競見 (JingJian)',
        summary: '多段階の証拠収集・交差検証・出典付きレポート生成を行う AI Agent パイプライン。',
      },
      'interview-margin': {
        name: '面接辺注',
        summary: '分かりやすい解説、図解、能動練習、AI 面接官による項目別採点システム。',
      },
      'codex-home-migrate': {
        summary: 'Windows 向けの読み取り専用診断・安全移行・Fail-Closed ロールバック Agent Skill。',
      },
      proofpr: {
        summary: 'Diff 解析・ルールエンジン・Evidence Contract による決定論的 PR レビュアー。',
      },
      'local-ai-ops': {
        summary: 'ローカル LLM 実行環境・ポート・異常検知を可視化する運用ダッシュボード。',
      },
      'dev-cockpit': {
        summary: '複数技術スタックの起動コマンドやポート、Git 状態を自動検出するローカル作業台。',
      },
      'signal-atlas': {
        summary: 'Three.js + CSS3D で実際の Web サイトを空間配置する 3D ワークステーション実験。',
      },
      dsmoney: {
        name: '大肥魚家計簿',
        summary: '毎秒リアルタイムでカウントが動く軽量パーソナル収支ツール。',
      },
    },
  },

  fr: {
    code: 'fr',
    nativeName: 'Français',
    countryCode: 'FR',
    countryLabel: 'FR · Français',
    city: 'Paris',
    timezone: 'Europe/Paris',
    tzLabel: 'CET · UTC+1',
    islandSwitched: 'Langue : Français',
    heroRole: 'IA · FULL-STACK',
    askPlaceholder: 'Demandez à Kui-chan, ou tapez une commande…',
    meLabel: 'Me',
    meSub: 'CV',
    mePrompt: 'Présente 404_@Linda avec son CV',
    projectsLabel: 'Projets',
    projectsPrompt: 'Montre les projets IA principaux',
    sitesLabel: 'Sites',
    sitesPrompt: 'Montre les sites en ligne',
    meGuide: 'Commencer ici · profil et CV',
    header: {
      bgTitle: 'Changer le fond interactif (Vie / Grille / Points)',
      cmdTitle: '⌘K Palette de commandes / Terminal',
      toLightTitle: 'Passer en mode clair',
      toDarkTitle: 'Passer en mode sombre',
      themeDarkToast: 'Mode Gris Anthracite',
      themeLightToast: 'Mode Blanc Pur',
      bgToastPrefix: 'Fond',
      openOriginal: 'Site original',
      sfxOnTitle: 'Couper les sons d’interface',
      sfxOffTitle: 'Activer les effets sonores',
      sfxOnToast: 'Sons activés',
      sfxOffToast: 'Sons coupés',
    },
    dock: { home: 'Accueil', sites: 'Sites', work: 'Projets', play: 'Jeux', about: 'À propos' },
    sites: {
      refresh: 'Actualiser le site',
      fullscreen: 'Plein écran',
      exitFullscreen: 'Quitter le plein écran',
      openNewTab: 'Ouvrir dans un nouvel onglet',
    },
    workTabs: {
      projects: 'Projets',
      writing: 'Articles',
      github: 'GitHub',
      grid: 'Grille',
      stack: 'Cartes',
      editorial: 'Éditorial',
      list: 'Liste',
      all: 'Tous',
      previewHere: 'Aperçu',
      openOriginal: 'Visiter',
      dragHint: 'GLISSER GAUCHE / DROITE',
      readHereHint: 'Cliquer pour lire ici ↗',
      syncingGithub: 'SYNCHRONISATION GITHUB…',
      recentRepos: 'DÉPÔTS RÉCENTS',
      liveSync: 'SYNC LIVE',
      snapshot: 'INSTANTANÉ',
    },
    playTabs: { title: 'Play', ai2048: 'AI 2048', pong: 'AI Pong', sand: 'Sable', ascii: 'Studio ASCII' },
    games: {
      g2048: {
        aiRunning: 'IA Expectimax en cours…',
        aiStart: 'Lancer l’IA Expectimax',
        hint: 'Flèches / WASD pour jouer, ou laissez l’IA calculer le coup optimal',
      },
      pong: {
        aiRay: 'Rayon IA',
        aiRayTitle: 'Afficher la prédiction de trajectoire IA',
        leftHint: 'SOURIS / W·S / ↑·↓ CONTRÔLENT LA RAQUETTE',
        rightHint: 'POINTILLÉS = PRÉDICTION DE REBOND IA EN TEMPS RÉEL',
      },
      sand: {
        sand: 'SABLE',
        water: 'EAU',
        wall: 'MUR',
        erase: 'GOMME',
        gravity: 'Gravité',
        gravityTitle: 'Inverser la gravité',
        resetTitle: 'Réinitialiser le sablier',
        clearTitle: 'Effacer le canvas',
        hint: 'Glissez pour verser du sable/eau ou dessiner des murs en pierre',
      },
      ascii: {
        ascii: 'ASCII',
        braille: 'Braille',
        blocks: 'Blocs',
        invert: 'Inverser',
        density: 'Densité',
        upload: 'Importer',
        camOn: 'Arrêter Cam',
        camOff: 'Caméra',
        copy: 'Copier',
        copied: 'Copié',
        camErr: 'Caméra indisponible — glissez-déposez une image locale à la place',
        hint: 'Déposez une image ou activez la webcam locale (100% sur l’appareil)',
      },
    },
    aboutRuler: ['01 Profil & Pass', '02 Signatures', '03 Mur Physique'],
    aboutProfile: {
      badge: 'PROFIL · APERÇU',
      motto: 'Construire d’abord ce qui est vérifiable, juger son intelligence ensuite.',
      bio: 'Dédiée aux workflows AI Agent, à la Generative UI, aux outils développeurs déterministes et aux expériences Web/3D tactiles.',
      pillarsTitle: 'Axes Clés',
      nowTitle: 'En cours',
      nowItems: [
        'Développement de KuiLab (hub AI-Native) et de son RAG multi-sources',
        'Itération sur Interview Margin et les workflows multi-preuves JingJian',
        'Partage de notes sur Agent Skills et l’ops LLM local sur GBlog',
      ],
      askMeBtn: 'Demander mon CV à Kui-chan',
      openSitesBtn: 'Explorer les sites',
    },
    pass: {
      wechatBtn: 'WeChat',
      wechatCopied: 'WeChat copié',
      exportPng: 'Exporter PNG',
      exported: 'Exporté',
      bilibili: 'Bilibili',
      copiedToast: 'WeChat copié',
      exportedToast: 'Pass exporté',
      valid: 'VALIDE',
    },
    guestbook: {
      header: 'LIVRE D’OR · SIGNATURES',
      countSuffix: 'SIGNATURES',
      drawHint: 'DESSINEZ VOTRE SIGNATURE ICI',
      undo: 'Annuler le trait',
      clear: 'Effacer',
      namePlaceholder: 'Nom (optionnel)',
      msgPlaceholder: 'Laissez un mot à Linda…',
      footerHint: 'Les tracés vectoriels s’adaptent aux thèmes clair et sombre',
      submit: 'Signer',
      submitting: 'Envoi…',
      emptyErr: 'Tracez une signature ou écrivez un court message',
      defaultName: 'Visiteur',
      submitFail: 'Échec de l’envoi',
      signed: 'Enregistré',
      signedToast: 'Nouvelle signature enregistrée',
      networkErr: 'Erreur réseau',
    },
    physics: {
      title: 'PHYSICS TAGS · MUR GRAVITAIRE',
      zeroGOn: 'Zéro-G actif',
      zeroGOff: 'Zéro-G',
      resetTitle: 'Relancer les badges',
      hint: 'Attrapez et lancez les badges · Simulation de gravité 2D',
    },
    globe: {
      header: 'LANGUE & FUSEAU',
      unroll: 'Carte 2D',
      sphere: 'Globe 3D',
      hint: 'Survolez pour prévisualiser · Cliquez pour changer de langue',
      activeTag: 'ACTIF',
      collapseTitle: 'Réduire le globe',
      expandTitle: 'Ouvrir le globe 3D pour changer de langue',
    },
    keyboard: {
      expandTitle: 'Déplier le clavier mécanique',
      collapseTitle: 'Réduire le clavier',
    },
    palette: {
      placeholder: 'Demandez à Kui-chan ou lancez une commande…',
      askPrefix: 'Demander à Kui-chan',
      shellPlaceholder: 'Commande : neofetch / github / ask bonjour ...',
      commands: {
        sites: 'Aller aux Sites en ligne',
        work: 'Aller aux Projets / Articles / GitHub',
        play: 'Aller aux Jeux (2048 / Pong / Sable / ASCII)',
        about: 'Aller à À propos (Pass / Signatures / Physique)',
        github: 'Activité GitHub et télémétrie',
        githubPrompt: 'Montre mon activité GitHub et mes statistiques',
        ambient: 'Changer le fond (Grille / Vie / Points)',
        theme: 'Basculer thème Clair / Sombre',
      },
    },
    resume: {
      viewPdf: 'Aperçu PDF',
      downloadPdf: 'Télécharger PDF',
      printPdf: 'Imprimer / PDF',
      educationTitle: 'FORMATION & DISTINCTIONS',
      internshipsTitle: 'STAGES',
      selectedProjects: 'PROJETS SÉLECTIONNÉS',
      preview: 'Aperçu',
      summary:
        'Diplômé en Génie Logiciel (2026, Université de Huizhou) avec 3 stages chez South China Tiger Tech, Midea Group et BrandArk (AMZ123) — spécialisé en AI Agent, RAG hybride, Vue3/React et Three.js.',
      location: 'Guangzhou / Shenzhen',
    },
    chat: { back: 'Retour', thinking: 'Kui-chan réfléchit…', placeholder: 'Poursuivre avec Kui-chan…' },
    island: {
      bg: 'Fond',
      toLight: 'Mode Clair',
      toDark: 'Mode Sombre',
      shell: 'Terminal UNIX',
      play: 'Espace Jeux',
      aiThinking: 'Kui-chan · Recherche KB…',
      aiStreaming: 'Kui-chan · Génération',
      aiListening: 'Kui-chan · Écoute…',
      aiSpeaking: 'Kui-chan · Réponse vocale',
    },
    voice: {
      micStart: 'Assistant vocal (parler ou naviguer)',
      micStop: 'Arrêter l’écoute',
      micListening: 'J’écoute, parlez…',
      micUnsupported: 'Reconnaissance vocale indisponible ici',
      micDenied: 'Autorisation micro requise',
      readAloud: 'Écouter',
      stopReading: 'Arrêter',
      routeToastPrefix: 'Direction',
    },
    context: {
      me: 'À propos de Linda · CV',
      shell: 'Ouvrir le terminal UNIX',
      bg: 'Changer le fond',
      toLight: 'Passer en clair',
      toDark: 'Passer en sombre',
      play: 'Ouvrir les jeux',
      copy: 'Copier le lien',
      copied: 'Lien copié',
    },
    projectsMeta: {
      jingjian: {
        name: 'JingJian (竞见)',
        summary: 'Pipeline AI Agent de collecte de preuves, recoupement et génération de rapports traçables.',
      },
      'interview-margin': {
        name: 'Interview Margin',
        summary: 'Explications claires, schémas interactifs et évaluation point par point par un entretien IA.',
      },
      'codex-home-migrate': {
        summary: 'Agent Skill Windows d’inspection en lecture seule, migration sûre et rollback fail-closed.',
      },
      proofpr: {
        summary: 'Vérificateur de PR déterministe fondé sur l’analyse de diff, moteur de règles et Evidence Contract.',
      },
      'local-ai-ops': {
        summary: 'Tableau de bord d’observabilité pour services LLM locaux, ports et diagnostics runtime.',
      },
      'dev-cockpit': {
        summary: 'Poste local multi-stacks détectant commandes de démarrage, ports et état Git.',
      },
      'signal-atlas': {
        summary: 'Station 3D spatiale Three.js + CSS3D intégrant des applications Web réelles.',
      },
      dsmoney: {
        name: 'DSMoney Ledger',
        summary: 'Carnet financier personnel léger avec suivi en temps réel à la seconde.',
      },
    },
  },
};
