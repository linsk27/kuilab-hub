/**
 * Syncs authentic personal knowledge chunks from local Hugo GBlog + KuiLab specs
 * into shared/kb-index.json for zero-dependency runtime RAG inside /api/agent.
 *
 * Usage: npm run sync-kb
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PROFILE, RESUME, LIVE_SITES, PROJECTS } from '../shared/knowledge.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const HUGO_CONTENT =
  process.env.GBLOG_CONTENT_DIR ||
  'D:\\codex-workspace\\projects\\gblog的博客编写\\hugo-main\\content';
const OUT_FILE = path.join(ROOT, 'shared', 'kb-index.json');

function walkMd(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkMd(full, out);
    else if (entry.isFile() && entry.name.endsWith('.md')) out.push(full);
  }
  return out;
}

function parseFrontmatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return { meta: {}, body: raw };
  const fm = match[1];
  const body = match[2];
  const meta = {};

  const getField = (name) => {
    const m = fm.match(new RegExp(`^${name}:\\s*(.+)$`, 'm'));
    return m ? m[1].trim().replace(/^['"]|['"]$/g, '') : '';
  };

  meta.title = getField('title');
  meta.description = getField('description');
  meta.date = getField('date').slice(0, 10);
  meta.slug = getField('slug');
  meta.url = getField('url');

  // Extract keywords / tags / categories YAML lists
  const listMatch = fm.match(/^(?:keywords|tags|categories):\s*\r?\n((?:\s+-\s+.+\r?\n?)+)/gm);
  const tags = [];
  if (listMatch) {
    for (const block of listMatch) {
      for (const line of block.split(/\r?\n/)) {
        const item = line.match(/^\s+-\s+(.+)$/);
        if (item) tags.push(item[1].trim().replace(/^['"]|['"]$/g, ''));
      }
    }
  }
  meta.tags = Array.from(new Set(tags));
  return { meta, body };
}

function cleanMarkdown(md) {
  return String(md || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^[#>*\-\s]+/gm, '')
    .replace(/\|/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const chunks = [];

// 1. Authoritative KuiLab Architecture & Interactive Features (prevents hallucination about WebGL/stack)
chunks.push({
  id: 'kuilab-architecture',
  kind: 'site',
  title: 'KuiLab 个人主站实现原理与核心交互架构',
  tags: ['KuiLab', 'kui-core', '架构', '原理', '点阵', '生命演化', '键盘', '2048', '弹球', '落沙', '热敏小票', '物理标签'],
  url: 'https://www.kuilab.cn/',
  content:
    'KuiLab (kui-core) 基于 React 19 + TypeScript + Vite 6 + Tailwind CSS v4 + Framer Motion 构建，坚持纯白与深炭灰极简双主题。' +
    '首页右侧的 3D 形态点阵头像并非 WebGL，而是使用 2D Canvas 预渲染 6 档透明度的 32×32 离屏圆点贴图（Sprite Blitting）高速绘制，支持点击在动漫头像、斐波那契球体、环形与张量波浪 4 种形态间流畅切换，且鼠标悬浮有平滑磁力斥力。' +
    '全站底层运行低功耗动态背景，右上角可在 LIFE（康威生命演化，鼠标滑过会播撒活细胞）、WAVE（跟随光标形变的极简波形地平线）和 DOTS（静态建筑点阵）间切换。' +
    '左下角常驻 3D 迷你机械键盘全局监听真实按键并呈现微震回弹、邻键涟漪、上浮键值气泡和节奏柱；右上角或 ⌘K 打开全局命令面板并内置真实 UNIX 终端（neofetch/github/open/ask/theme）。' +
    'Play 游戏区含 Expectimax 算法 AI 2048、带物理反射弹道预测射线的 AI 弹球与细胞自动机落沙物理沙盘；About 页含可导出 PNG 的复古热敏小票名片与 2D 刚体碰撞重力标签墙。' +
    '后端 /api/agent 采用 SSE 流式接入智谱 BigModel 免费模型链（glm-4-flash-250414 主用，自动降级 glm-4.5-flash / glm-4.7-flash / 本地兜底），结合个人知识库检索（RAG）与 Generative UI 按意图动态挂载简历卡片、线上站点嵌入或项目卡片。',
});

// 2. Profile & Resume Canonical Fact Sheet
chunks.push({
  id: 'profile-resume',
  kind: 'profile',
  title: '林仕逵（404_@林达 / Linda）教育背景、荣誉与简历总览',
  tags: ['林仕逵', '404_@林达', 'Linda', 'linsk27', '简历', '惠州学院', '软件工程', '关于我', '联系方式', '微信', '邮箱', '技术栈', '荣誉', '蓝桥杯'],
  url: PROFILE.blog,
  content:
    `姓名：${PROFILE.realName}（网名 ${PROFILE.handle} / ${PROFILE.alias}），求职方向：${PROFILE.role}，意向城市：${RESUME.location}。` +
    `教育背景：${RESUME.education.school} ${RESUME.education.major}（${RESUME.education.period}）。` +
    `所获荣誉：${RESUME.education.honors.join('、')}。` +
    `核心技能：${RESUME.focusAreas.map((a) => `${a.group}(${a.items.join('/')})`).join('；')}。` +
    `独立上线站点：${LIVE_SITES.map((s) => `${s.name}(${s.subtitle}, ${s.url})`).join('；')}。` +
    `联系方式：邮箱 ${PROFILE.email}，微信 ${PROFILE.wechat}，GitHub ${PROFILE.github}，博客 ${PROFILE.blog}，Bilibili ${PROFILE.bilibili}。原版简历 PDF：/resume.pdf。`,
});

// 2b. Authentic Internship & Resume Project Chunks
for (const intern of RESUME.internships || []) {
  const details = intern.projects
    .map((p) => `${p.name}：${p.summary} 要点：${p.bullets.join(' ')}`)
    .join(' ');
  chunks.push({
    id: `intern-${intern.company.replace(/[^a-zA-Z0-9\u4e00-\u9fff]+/g, '')}`,
    kind: 'profile',
    title: `实习经历：${intern.company} · ${intern.role}（${intern.period}）`,
    tags: ['实习', '经历', '简历', intern.company, intern.role, ...intern.projects.map((p) => p.name)],
    url: PROFILE.github,
    content: `${intern.period} 在 ${intern.company} 担任 ${intern.role}。${details}`,
  });
}

for (const h of RESUME.highlights || []) {
  chunks.push({
    id: `resume-proj-${h.name.replace(/[^a-zA-Z0-9\u4e00-\u9fff]+/g, '').toLowerCase()}`,
    kind: 'project',
    title: `简历项目：${h.name}（${h.role}）`,
    tags: ['简历', '项目', h.name, h.role],
    url: h.url,
    content: `${h.name}（${h.role}）：${h.detail}`,
  });
}

// 3. Structured Project Facts
for (const p of PROJECTS) {
  chunks.push({
    id: `project-${p.id}`,
    kind: 'project',
    title: `项目：${p.name}（${p.category}）`,
    tags: [p.name, p.id, p.category, ...p.stack],
    url: p.url,
    content: `${p.name} 属于 ${p.category} 类作品，技术栈：${p.stack.join('、')}。简介：${p.summary} 在线地址：${p.url}。`,
  });
}

// 4. Ingest Authentic Hugo GBlog Pages & Posts
const mdFiles = walkMd(HUGO_CONTENT);
const skippedRel = new Set([
  'page\\about\\index.md', // older draft; prefer index.zh-cn.md
  'page\\archives\\index.md',
  'page\\search\\index.md',
  '_index.md',
  '_index.zh-cn.md',
]);

for (const file of mdFiles) {
  const rel = path.relative(HUGO_CONTENT, file);
  if (skippedRel.has(rel)) continue;

  const raw = fs.readFileSync(file, 'utf8');
  const { meta, body } = parseFrontmatter(raw);
  const plain = cleanMarkdown(body);
  if (!meta.title && plain.length < 40) continue;

  const isCorePage = rel.startsWith('page\\');
  const maxLen = isCorePage ? 1600 : 620;
  const excerpt = plain.slice(0, maxLen);

  let url = PROFILE.blog;
  if (meta.url) {
    url = `https://linsk27.github.io${meta.url.startsWith('/') ? '' : '/'}${meta.url}`;
  } else if (meta.slug) {
    url = `https://linsk27.github.io/p/${meta.slug}/`;
  }

  const combined = [meta.description, excerpt].filter(Boolean).join(' ');
  chunks.push({
    id: `gblog-${rel.replace(/[^a-zA-Z0-9\u4e00-\u9fff]+/g, '-').toLowerCase()}`,
    kind: isCorePage ? 'page' : 'post',
    title: meta.title || path.basename(path.dirname(file)),
    date: meta.date || '',
    tags: meta.tags || [],
    url,
    content: combined.slice(0, maxLen + 160),
  });
}

fs.writeFileSync(
  OUT_FILE,
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      count: chunks.length,
      chunks,
    },
    null,
    2
  ),
  'utf8'
);

console.log(`Synced ${chunks.length} personal KB chunks -> ${OUT_FILE}`);
