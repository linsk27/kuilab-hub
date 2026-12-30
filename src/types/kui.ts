export type ThemeMode = 'dark' | 'light';

export type LangCode = 'zh' | 'en' | 'ja' | 'fr';

export type VoiceMood = 'cheerful' | 'excited' | 'cozy' | 'playful' | 'shy';

export type CoreState = 'idle' | 'thinking' | 'streaming' | 'listening' | 'speaking';

export type PageRoute = 'home' | 'sites' | 'projects' | 'writing' | 'lab' | 'about';

export type CloudForm = 'avatar' | 'sphere' | 'torus' | 'tensor';

export type GenerativeComponentType =
  | 'LiveSiteEmbed'
  | 'ProjectGrid'
  | 'ArticleList'
  | 'SkillsList'
  | 'GithubTelemetry'
  | 'VinylWidget'
  | 'BookshelfWidget'
  | 'ResumeCard'
  | 'ContactStrip';

export interface LiveSite {
  id: string;
  name: string;
  subtitle: string;
  url: string;
  embedUrl?: string;
  host: string;
  tag: string;
  embeddable: boolean;
}

export interface ProjectItem {
  id: string;
  name: string;
  category: string;
  summary: string;
  stack: string[];
  url: string;
  embedUrl: string;
}

export interface ArticleItem {
  id: string;
  date: string;
  category: string;
  title: string;
  url: string;
  cover?: string;
  summary?: string;
}

export type AgentAction =
  | { type: 'set_theme'; value: ThemeMode }
  | { type: 'navigate'; value: PageRoute; delayMs?: number }
  | { type: 'cycle_ambient' };

export interface RouteGuide {
  label: string;
  route: PageRoute;
}

export type AgentPipelineStepId = 'intent' | 'retrieve' | 'route' | 'generate';

export interface AgentPipelineStage {
  step: AgentPipelineStepId;
  status: 'pending' | 'running' | 'done';
  detail?: string;
  ms?: number;
  docCount?: number;
  sources?: string[];
  model?: string;
}

export interface ChatTurn {
  id: string;
  prompt: string;
  toolName?: string;
  toolStatus?: 'running' | 'done';
  toolMs?: number;
  stages?: AgentPipelineStage[];
  totalMs?: number;
  mood?: VoiceMood;
  tokens: string[];
  component: GenerativeComponentType | null;
  payload: Record<string, unknown> | null;
  routeGuides?: RouteGuide[];
  followUps?: string[];
  isStreaming: boolean;
}
