import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight, Briefcase, Check, Copy, Download, Eye, FileText, Globe, GraduationCap, Mail, Printer } from 'lucide-react';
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

    const openPdfPreview = () => {
      if (RESUME.pdfUrl) {
        if (onPreviewUrl) {
          onPreviewUrl(`${RESUME.name} · PDF`, RESUME.pdfUrl);
        } else {
          window.open(RESUME.pdfUrl, '_blank', 'noopener,noreferrer');
        }
      }
    };

    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28 }}
        className="kui-panel mt-4 overflow-hidden rounded-2xl border border-[var(--border-strong)]"
      >
        {/* Resume Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--border)] bg-[var(--surface-solid)] px-3.5 py-3.5 sm:gap-3 sm:px-5 sm:py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--invert-bg)] text-[var(--invert-text)]">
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
            {RESUME.pdfUrl && (
              <>
                <button
                  type="button"
                  onClick={openPdfPreview}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--invert-bg)] px-3 py-1.5 text-xs font-medium text-[var(--invert-text)] transition hover:opacity-90"
                >
                  <Eye className="h-3.5 w-3.5" />
                  {t.resume.viewPdf}
                </button>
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

        <div className="space-y-4 p-3.5 sm:space-y-5 sm:p-5">
          {/* Summary */}
          <p className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-[12.5px] leading-[1.68] text-[var(--text-2)] sm:px-4 sm:py-3 sm:text-xs sm:leading-relaxed">
            {t.resume.summary}
          </p>

          {/* Education & Honors */}
          <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <GraduationCap className="h-3.5 w-3.5 text-[var(--text)]" />
                <span className="text-xs font-semibold text-[var(--text)]">
                  {RESUME.education.school}
                </span>
                <span className="text-xs text-[var(--text-2)]">{RESUME.education.major}</span>
              </div>
              <span className="font-mono-ui text-[10.5px] text-[var(--text-3)]">
                {RESUME.education.period}
              </span>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {RESUME.education.honors.map((honor) => (
                <span
                  key={honor}
                  className="rounded-md border border-[var(--border)] bg-[var(--surface-solid)] px-2 py-0.5 text-[10.5px] text-[var(--text-2)]"
                >
                  {honor}
                </span>
              ))}
            </div>
          </div>

          {/* Skills Matrix */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {RESUME.focusAreas.map((area) => (
              <div
                key={area.group}
                className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5"
              >
                <div className="font-mono-ui text-[10.5px] font-semibold text-[var(--text)]">
                  {area.group}
                </div>
                <div className="mt-2 flex flex-wrap gap-1">
                  {area.items.map((item) => (
                    <span
                      key={item}
                      className="rounded border border-[var(--border)] bg-[var(--surface-solid)] px-1.5 py-0.5 text-[10.5px] text-[var(--text-2)]"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* 3-Company Internship Timeline */}
          <div>
            <div className="font-mono-ui mb-2.5 flex items-center gap-1.5 text-[10.5px] tracking-wider text-[var(--text-3)]">
              <Briefcase className="h-3 w-3" />
              <span>{t.resume.internshipsTitle}</span>
            </div>
            <div className="space-y-2.5">
              {RESUME.internships.map((intern) => (
                <div
                  key={`${intern.company}-${intern.period}`}
                  className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 sm:p-4"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--border)] pb-2.5">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="text-xs font-semibold text-[var(--text)]">
                        {intern.company}
                      </span>
                      <span className="text-[11px] text-[var(--text-2)]">{intern.role}</span>
                    </div>
                    <span className="font-mono-ui text-[10.5px] text-[var(--text-3)]">
                      {intern.period}
                    </span>
                  </div>

                  <div className="mt-3 space-y-3">
                    {intern.projects.map((proj) => (
                      <div key={proj.name}>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-[var(--text)]">
                            {proj.name}
                          </span>
                          {proj.url && (
                            <button
                              type="button"
                              onClick={() => onPreviewUrl?.(proj.name, proj.url)}
                              className="font-mono-ui inline-flex cursor-pointer items-center gap-0.5 text-[10.5px] text-[var(--text-3)] hover:text-[var(--text)]"
                            >
                              {t.resume.preview}
                              <ArrowUpRight className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                        <ul className="mt-1.5 space-y-1">
                          {proj.bullets.map((b) => (
                            <li
                              key={b}
                              className="flex items-start gap-2 text-[12.5px] leading-[1.65] text-[var(--text-2)] sm:text-[11.5px] sm:leading-relaxed"
                            >
                              <span className="mt-[8px] h-1 w-1 shrink-0 rounded-full bg-[var(--text-3)] sm:mt-[6px]" />
                              <span>{b}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Flagship Projects */}
          <div>
            <div className="font-mono-ui mb-2.5 text-[10.5px] tracking-wider text-[var(--text-3)]">
              {t.resume.selectedProjects}
            </div>
            <div className="divide-y divide-[var(--border)] overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--bg)]">
              {RESUME.highlights.map((h) => (
                <button
                  key={h.name}
                  type="button"
                  onClick={() => onPreviewUrl?.(h.name, h.url)}
                  className="group flex w-full cursor-pointer items-start justify-between gap-3 px-4 py-3 text-left transition hover:bg-[var(--surface-hover)]"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-[var(--text)]">{h.name}</span>
                      <span className="font-mono-ui text-[10px] text-[var(--text-3)]">
                        {h.role}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--text-2)]">
                      {h.detail}
                    </p>
                  </div>
                  <ArrowUpRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--text-3)] transition group-hover:text-[var(--text)]" />
                </button>
              ))}
            </div>
          </div>

          {/* Contact Strip */}
          <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3">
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
