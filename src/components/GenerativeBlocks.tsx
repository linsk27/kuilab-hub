import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight, Check, Copy, Download, FileText, Globe, Printer } from 'lucide-react';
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
        <LiveSiteViewer initialSiteId={siteId} heightClass="h-[460px]" compactTabs lang={lang} />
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

    const downloadMarkdown = () => {
      const lines = [
        `# ${RESUME.name}`,
        `> ${RESUME.title} · ${RESUME.location}`,
        '',
        RESUME.summary,
        '',
        '## 核心技术方向',
        ...RESUME.focusAreas.map((g) => `- **${g.group}**：${g.items.join(' / ')}`),
        '',
        '## 代表项目',
        ...RESUME.highlights.map((h) => `- **${h.name}**（${h.role}）：${h.detail}  \n  ${h.url}`),
        '',
        '## 联系方式',
        `- 微信：${PROFILE.wechat}`,
        `- GitHub：${PROFILE.github}`,
        `- GBlog：${PROFILE.blog}`,
        `- Bilibili：${PROFILE.bilibili}`,
      ];
      const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = '404_Linda_Resume.md';
      a.click();
      URL.revokeObjectURL(url);
    };

    const printResume = () => {
      if (RESUME.pdfUrl) {
        window.open(RESUME.pdfUrl, '_blank', 'noopener,noreferrer');
        return;
      }
      const win = window.open('', '_blank', 'width=840,height=960');
      if (!win) return;
      win.document.write(`<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><title>${RESUME.name} - 简历</title>
<style>
  body{font-family:-apple-system,BlinkMacSystemFont,"Noto Sans SC",sans-serif;color:#111;max-width:740px;margin:36px auto;padding:0 24px;line-height:1.6;}
  h1{margin:0;font-size:26px;} .sub{color:#555;font-size:13px;margin-top:4px;font-family:monospace;}
  .summary{margin:16px 0;padding:12px 14px;background:#f5f5f6;border-left:3px solid #111;font-size:13.5px;}
  h2{font-size:14px;letter-spacing:.12em;text-transform:uppercase;border-bottom:1px solid #ddd;padding-bottom:6px;margin-top:24px;}
  .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:10px;}
  .box{border:1px solid #e4e4e7;border-radius:8px;padding:10px;font-size:12px;}
  .box b{display:block;margin-bottom:6px;font-family:monospace;}
  .proj{margin:12px 0;} .proj-head{display:flex;justify-content:space-between;font-weight:600;font-size:14px;}
  .proj-role{color:#666;font-weight:400;font-size:12px;font-family:monospace;}
  .proj-desc{font-size:13px;color:#333;margin:4px 0 0;}
  .foot{margin-top:26px;padding-top:12px;border-top:1px dashed #ccc;font-size:12px;color:#555;display:flex;gap:18px;flex-wrap:wrap;font-family:monospace;}
</style></head><body>
  <h1>${RESUME.name}</h1>
  <div class="sub">${RESUME.title} · ${RESUME.location}</div>
  <div class="summary">${RESUME.summary}</div>
  <h2>Skills</h2>
  <div class="grid">${RESUME.focusAreas
    .map((g) => `<div class="box"><b>${g.group}</b>${g.items.join(' · ')}</div>`)
    .join('')}</div>
  <h2>Selected Projects</h2>
  ${RESUME.highlights
    .map(
      (h) =>
        `<div class="proj"><div class="proj-head"><span>${h.name}</span><span class="proj-role">${h.role}</span></div><p class="proj-desc">${h.detail}</p></div>`
    )
    .join('')}
  <div class="foot"><span>WeChat: ${PROFILE.wechat}</span><span>GitHub: ${PROFILE.github}</span><span>Blog: ${PROFILE.blog}</span></div>
</body></html>`);
      win.document.close();
      win.focus();
      setTimeout(() => win.print(), 180);
    };

    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28 }}
        className="kui-panel mt-4 overflow-hidden rounded-2xl border border-[var(--border-strong)]"
      >
        {/* Resume Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface-solid)] px-5 py-4">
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
            <button
              type="button"
              onClick={printResume}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--invert-bg)] px-3 py-1.5 text-xs font-medium text-[var(--invert-text)] transition hover:opacity-90"
            >
              <Printer className="h-3.5 w-3.5" />
              {RESUME.pdfUrl ? t.resume.viewPdf : t.resume.printPdf}
            </button>
            <button
              type="button"
              onClick={downloadMarkdown}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-strong)] px-2.5 py-1.5 text-xs text-[var(--text)] transition hover:bg-[var(--surface-hover)]"
            >
              <Download className="h-3.5 w-3.5" />
              MD
            </button>
          </div>
        </div>

        <div className="space-y-5 p-5">
          {/* Summary */}
          <p className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-xs leading-relaxed text-[var(--text-2)]">
            {t.resume.summary}
          </p>

          {/* 3 Skill Pillars */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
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
              onClick={copyWeChat}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-solid)] px-3 py-1.5 text-xs font-medium text-[var(--text)] transition hover:bg-[var(--surface-hover)]"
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
          {copied ? '已复制 linsk27' : `微信 ${PROFILE.wechat}`}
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
