export declare const PROFILE: {
  handle: string;
  realName: string;
  alias: string;
  role: string;
  motto: string;
  github: string;
  blog: string;
  skillsHub: string;
  bilibili: string;
  wechat: string;
  email: string;
};

export interface ResumeInternshipProject {
  name: string;
  url: string;
  summary: string;
  bullets: string[];
}

export interface ResumeInternship {
  company: string;
  role: string;
  period: string;
  projects: ResumeInternshipProject[];
}

export declare const RESUME: {
  name: string;
  title: string;
  location: string;
  email: string;
  summary: string;
  education: {
    school: string;
    major: string;
    period: string;
    honors: string[];
  };
  focusAreas: { group: string; items: string[] }[];
  internships: ResumeInternship[];
  highlights: { name: string; role: string; detail: string; url: string }[];
  pdfUrl: string;
};
export declare const LIVE_SITES: unknown[];
export declare const PROJECTS: unknown[];
export declare const FALLBACK_ARTICLES: unknown[];
