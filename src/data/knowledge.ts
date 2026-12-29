import {
  PROFILE as RAW_PROFILE,
  RESUME as RAW_RESUME,
  LIVE_SITES as RAW_SITES,
  PROJECTS as RAW_PROJECTS,
  FALLBACK_ARTICLES as RAW_ARTICLES,
} from '../../shared/knowledge.js';
import type { ArticleItem, LiveSite, ProjectItem } from '../types/kui';

export const PROFILE = RAW_PROFILE;
export const RESUME = RAW_RESUME;
export const LIVE_SITES = RAW_SITES as LiveSite[];
export const PROJECTS = RAW_PROJECTS as ProjectItem[];
export const FALLBACK_ARTICLES = RAW_ARTICLES as ArticleItem[];

export const QUICK_PROMPTS = [
  { label: '作品', prompt: '看看你的 AI 和工程项目' },
  { label: '打开站点', prompt: '展示你聚合的线上网站合集' },
  { label: '文章', prompt: '最近写了什么技术文章' },
  { label: '联系', prompt: '怎么联系你' },
] as const;
