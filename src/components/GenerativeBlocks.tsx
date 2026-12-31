import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight, Check, Columns2, Copy, Download, ExternalLink, FileText, Globe, Mail, Maximize2, Printer, Rows2 } from 'lucide-react';
import { FALLBACK_ARTICLES, PROFILE, PROJECTS, RESUME } from '../data/knowledge';
import { TRANSLATIONS } from '../i18n/translations';
import type { ArticleItem, GenerativeComponentType, LangCode } from '../types/kui';
import { LiveSiteViewer } from './LiveSiteViewer';
import { BookshelfWidget, GithubTelemetryWidget, VinylShelfWidget } from './LabWidgets';

interface GenerativeBlocksProps {
  component: GenerativeComponentType;
  payload: Record<string, unknown> | null;
  articles?: ArticleItem[];
  lang?: LangCode;
  onPreviewUrl?: (title: string, url: string) => void;
}

export const GenerativeBlocks: React.FC<GenerativeBlocksProps> = ({
  component,
  payload,
  articles,
  lang = 'zh',
  onPreviewUrl,
}) => {
  const [copied, setCopied] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [resumeLayout, setResumeLayout] = useState<'spread' | 'single'>('spread');
  const t = TRANSLATIONS[lang];

  if (component === 'LiveSiteEmbed') {
    const siteId = typeof payload?.siteId === 'string' ? payload.siteId : 'gblog';
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28 }}
        className="mt-4"
      >
        <LiveSiteViewer
          initialSiteId={siteId}
          heightClass="h-[360px] sm:h-[460px]"
          compactTabs
          lang={lang}
        />
      </motion.div>
    );
  }

  if (component === 'ProjectGrid') {
    const ids = Array.isArray(payload?.ids) ? (payload.ids as string[]) : null;
    const rawList = ids ? PROJECTS.filter((p) => ids.includes(p.id)) : PROJECTS;
    const list = rawList.map((p) => {
      const meta = t.projectsMeta[p.id];
      return meta ? { ...p, name: meta.name || p.name, summary: meta.summary } : p;
    });
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28 }}
        className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2"
      >
        {list.map((p) => (
          <div
            key={p.id}
            onClick={() => onPreviewUrl?.(p.name, p.embedUrl)}
            className="kui-panel kui-panel-interactive group flex cursor-pointer flex-col justify-between rounded-xl p-4"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-[var(--text)]">{p.name}</h4>
                <span className="font-mono-ui text-[10.5px] text-[var(--text-3)]">
                  {p.category}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-2)]">
                {p.summary}
              </p>
            </div>
            <div className="mt-3 flex items-center justify-between pt-2">
              <div className="flex flex-wrap gap-1.5">
                {p.stack.slice(0, 2).map((s) => (
                  <span
                    key={s}
                    className="font-mono-ui rounded border border-[var(--border)] px-1.5 py-0.5 text-[10px] text-[var(--text-3)]"
                  >
                    {s}
                  </span>
                ))}
              </div>
              <span className="font-mono-ui inline-flex items-center gap-1 text-[11px] text-[var(--text-2)] group-hover:text-[var(--text)]">
                <Globe className="h-3 w-3" />
                {t.resume.preview}
              </span>
            </div>
          </div>
        ))}
      </motion.div>
    );
  }

  if (component === 'ArticleList') {
    const list = articles && articles.length > 0 ? articles.slice(0, 5) : FALLBACK_ARTICLES;
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28 }}
        className="mt-4 divide-y divide-[var(--border)] overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]"
      >
        {list.map((a) => (
          <button
            key={a.id}
            type="button"
            onClick={() => onPreviewUrl?.(a.title, a.url)}
            className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-[var(--surface-hover)]"
          >
            <div className="min-w-0">
              <div className="truncate text-sm font-medium text-[var(--text)]">
                {a.title}
              </div>
              <div className="font-mono-ui mt-0.5 text-[11px] text-[var(--text-3)]">
                {a.date} · {a.category}
              </div>
            </div>
            <ArrowUpRight className="h-4 w-4 shrink-0 text-[var(--text-3)]" />
          </button>
        ))}
      </motion.div>
    );
  }

  if (component === 'SkillsList') {
    const groups = [
      {
        title: 'AI & Agent',
        items: ['Agent Workflow', 'Tool Calling', 'Agent Skills', 'Generative UI', 'LLM Eval'],
      },
      {
        title: 'Frontend & Graphics',
        items: ['React 19', 'Vue 3', 'TypeScript', 'Tailwind CSS', 'Three.js / Canvas'],
      },
      {
        title: 'Full-Stack & Tooling',
        items: ['Node.js', 'Vercel Serverless', 'Electron', 'Tauri', 'GitHub Actions'],
      },
    ];
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24 }}
        className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3"
      >
        {groups.map((g) => (
          <div key={g.title} className="kui-panel rounded-xl p-4">
            <div className="font-mono-ui text-[11px] text-[var(--text-3)]">{g.title}</div>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {g.items.map((item) => (
                <span
                  key={item}
                  className="rounded-md border border-[var(--border)] bg-[var(--surface-solid)] px-2 py-1 text-xs text-[var(--text-2)]"
                >
                  {item}
                </span>
              ))}
            </div>
          </div>
        ))}
      </motion.div>
    );
  }

  if (component === 'GithubTelemetry') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24 }}
        className="mt-4"
      >
        <GithubTelemetryWidget lang={lang} />
      </motion.div>
    );
  }

  if (component === 'VinylWidget') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24 }}
        className="mt-4"
      >
        <VinylShelfWidget />
      </motion.div>
    );
  }

  if (component === 'BookshelfWidget') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24 }}
        className="mt-4"
      >
        <BookshelfWidget />
      </motion.div>
    );
  }

  if (component === 'ResumeCard') {
    const copyWeChat = async () => {
      try {
        await navigator.clipboard.writeText(PROFILE.wechat);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      } catch {
        setCopied(false);
      }
    };

    const copyEmail = async () => {
      try {
        await navigator.clipboard.writeText(PROFILE.email);
        setCopiedEmail(true);
        window.setTimeout(() => setCopiedEmail(false), 1800);
      } catch {
        setCopiedEmail(false);
      }
    };

    const downloadMarkdown = () => {
      const lines = [
        `# ${RESUME.name}`,
        `> ${RESUME.title} · ${RESUME.location}`,
        '',
        RESUME.summary,
        '',
        '## 教育背景',
        `- **${RESUME.education.school}** · ${RESUME.education.major}（${RESUME.education.period}）`,
        `- 荣誉：${RESUME.education.honors.join('、')}`,
        '',
        '## 技能概览',
        ...RESUME.focusAreas.map((g) => `- **${g.group}**：${g.items.join(' / ')}`),
        '',
        '## 实习经历',
        ...RESUME.internships.flatMap((intern) => [
          `### ${intern.company} · ${intern.role}（${intern.period}）`,
          ...intern.projects.flatMap((p) => [
            `- **${p.name}**：${p.summary}`,
            ...p.bullets.map((b) => `  - ${b}`),
          ]),
          '',
        ]),
        '## 项目经历',
        ...RESUME.highlights.map((h) => `- **${h.name}**（${h.role}）：${h.detail}`),
        '',
        '## 联系方式',
        `- 邮箱：${PROFILE.email}`,
        `- 微信：${PROFILE.wechat}`,
        `- GitHub：${PROFILE.github}`,
        `- GBlog：${PROFILE.blog}`,
      ];
      const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = '林仕逵_Web_AI应用开发_简历.md';
      a.click();
      URL.revokeObjectURL(url);
    };

    const pdfPages = ['/resume-page-1.webp', '/resume-page-2.webp'];

    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28 }}
        className="kui-panel mt-4 overflow-hidden rounded-2xl border border-[var(--border-strong)]"
      >
        {/* Clean Minimal Resume PDF Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--border)] bg-[var(--surface-solid)] px-3.5 py-3 sm:gap-3 sm:px-5 sm:py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--invert-bg)] text-[var(--invert-text)]">
              <FileText className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-semibold text-[var(--text)]">{RESUME.name}</div>
              <div className="font-mono-ui text-[11px] text-[var(--text-3)]">
                {RESUME.title} · {t.resume.location}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Desktop Spread (Full 2-Page Overview) vs Single-Column Full-Width HD */}
            <div className="hidden items-center rounded-lg border border-[var(--border)] bg-[var(--bg)]/80 p-0.5 sm:inline-flex">
              <button
                type="button"
                onClick={() => setResumeLayout('spread')}
                title={
                  lang === 'zh'
                    ? '双页全览'
                    : lang === 'ja'
                      ? '見開き表示'
                      : lang === 'fr'
                        ? 'Vue 2 pages'
                        : '2-Page Spread'
                }
                className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[11px] transition ${
                  resumeLayout === 'spread'
                    ? 'bg-[var(--invert-bg)] text-[var(--invert-text)]'
                    : 'text-[var(--text-3)] hover:text-[var(--text)]'
                }`}
              >
                <Columns2 className="h-3 w-3" />
                <span>
                  {lang === 'zh'
                    ? '全览'
                    : lang === 'ja'
                      ? '見開き'
                      : lang === 'fr'
                        ? 'Double'
                        : 'Spread'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setResumeLayout('single')}
                title={
                  lang === 'zh'
                    ? '单页放大'
                    : lang === 'ja'
                      ? '拡大表示'
                      : lang === 'fr'
                        ? 'Pleine largeur'
                        : 'Full Width'
                }
                className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[11px] transition ${
                  resumeLayout === 'single'
                    ? 'bg-[var(--invert-bg)] text-[var(--invert-text)]'
                    : 'text-[var(--text-3)] hover:text-[var(--text)]'
                }`}
              >
                <Rows2 className="h-3 w-3" />
                <span>
                  {lang === 'zh'
                    ? '大图'
                    : lang === 'ja'
                      ? '拡大'
                      : lang === 'fr'
                        ? 'Large'
                        : 'Large'}
                </span>
              </button>
            </div>

            {RESUME.pdfUrl && (
              <>
                <a
                  href={RESUME.pdfUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--invert-bg)] px-3 py-1.5 text-xs font-medium text-[var(--invert-text)] transition hover:opacity-90"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  {t.resume.viewPdf}
                </a>
                <a
                  href={RESUME.pdfUrl}
                  download="林仕逵_Web_AI应用开发_简历.pdf"
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-strong)] px-2.5 py-1.5 text-xs text-[var(--text)] transition hover:bg-[var(--surface-hover)]"
                >
                  <Download className="h-3.5 w-3.5" />
                  PDF
                </a>
              </>
            )}
            <button
              type="button"
              onClick={downloadMarkdown}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-xs text-[var(--text-2)] transition hover:border-[var(--border-strong)] hover:text-[var(--text)]"
            >
              <Printer className="h-3.5 w-3.5" />
              MD
            </button>
          </div>
        </div>

        {/* Scrollbar-Free Full Real PDF A4 Paper Sheets (Crisp Retina Render, 100% Mobile & Desktop Compatible) */}
        <div className="bg-[var(--bg)]/65 p-3 sm:p-4">
          <div
            className={`grid gap-3 ${
              resumeLayout === 'spread' ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
            }`}
          >
            {pdfPages.map((src, idx) => (
              <div
                key={src}
                onClick={() =>
                  setResumeLayout((prev) => (prev === 'spread' ? 'single' : 'spread'))
                }
                title={
                  resumeLayout === 'spread'
                    ? lang === 'zh'
                      ? '点击放大阅读'
                      : lang === 'ja'
                        ? 'クリックで拡大'
                        : lang === 'fr'
                          ? 'Cliquer pour agrandir'
                          : 'Click to enlarge'
                    : lang === 'zh'
                      ? '点击切回双页全览'
                      : lang === 'ja'
                        ? 'クリックで見開きに戻す'
                        : lang === 'fr'
                          ? 'Revenir à la vue 2 pages'
                          : 'Click for 2-page overview'
                }
                className="group relative cursor-zoom-in overflow-hidden rounded-xl border border-[var(--border)] bg-white shadow-[0_10px_30px_-14px_rgba(0,0,0,0.22)] transition-transform duration-200 hover:border-[var(--border-strong)]"
              >
                <img
                  src={src}
                  alt={`${RESUME.name} - Page ${idx + 1}`}
                  loading="eager"
                  className="block h-auto w-full select-none"
                />
                <span className="font-mono-ui pointer-events-none absolute bottom-2 right-2.5 inline-flex items-center gap-1 rounded-full bg-black/65 px-2 py-0.5 text-[9.5px] text-white opacity-75 backdrop-blur-xs transition-opacity group-hover:opacity-100">
                  <span>0{idx + 1} / 0{pdfPages.length}</span>
                  <Maximize2 className="h-2.5 w-2.5" />
                </span>
              </div>
            ))}
          </div>

          {/* Contact Strip */}
          <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3">
            <button
              type="button"
              onClick={copyEmail}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-solid)] px-3 py-1.5 text-xs font-medium text-[var(--text)] transition hover:bg-[var(--surface-hover)]"
            >
              {copiedEmail ? <Check className="h-3.5 w-3.5" /> : <Mail className="h-3.5 w-3.5" />}
              {copiedEmail
                ? lang === 'en'
                  ? 'Email Copied'
                  : lang === 'ja'
                    ? 'メールをコピー済'
                    : lang === 'fr'
                      ? 'E-mail copié'
                      : '已复制邮箱'
                : PROFILE.email}
            </button>
            <button
              type="button"
              onClick={copyWeChat}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-solid)] px-3 py-1.5 text-xs text-[var(--text-2)] transition hover:border-[var(--border-strong)] hover:text-[var(--text)]"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? t.pass.wechatCopied : `${t.pass.wechatBtn} ${PROFILE.wechat}`}
            </button>
            {[
              { label: 'GitHub', href: PROFILE.github },
              { label: 'GBlog', href: PROFILE.blog },
              { label: 'Bilibili', href: PROFILE.bilibili },
            ].map((item) => (
              <a
                key={item.label}
                href={item.href}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs text-[var(--text-2)] transition hover:border-[var(--border-strong)] hover:text-[var(--text)]"
              >
                {item.label}
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            ))}
          </div>
        </div>
      </motion.div>
    );
  }

  if (component === 'ContactStrip') {
    const copy = async () => {
      try {
        await navigator.clipboard.writeText(PROFILE.wechat);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      } catch {
        setCopied(false);
      }
    };
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28 }}
        className="mt-4 flex flex-wrap items-center gap-2"
      >
        <button
          type="button"
          onClick={copy}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--invert-bg)] px-3.5 py-2 text-xs font-medium text-[var(--invert-text)] transition hover:opacity-90"
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? t.pass.wechatCopied : `${t.pass.wechatBtn} ${PROFILE.wechat}`}
        </button>
        {[
          { label: 'GitHub', href: PROFILE.github },
          { label: 'GBlog', href: PROFILE.blog },
          { label: 'Bilibili', href: PROFILE.bilibili },
        ].map((item) => (
          <a
            key={item.label}
            href={item.href}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs text-[var(--text-2)] transition hover:border-[var(--border-strong)] hover:text-[var(--text)]"
          >
            {item.label}
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        ))}
      </motion.div>
    );
  }

  return null;
};
