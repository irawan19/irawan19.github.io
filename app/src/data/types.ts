/** Shared shapes for every piece of professional content shown in the portfolio. */

export type ProjectCategory =
  | 'Enterprise'
  | 'Government'
  | 'Web Application'
  | 'Mobile Application'
  | 'Dashboard'
  | 'API and Backend'
  | 'Cloud and Infrastructure'
  | 'Other';

export interface Project {
  id: string;
  title: string;
  /** One-line type of product, as written in the original portfolio. */
  kind: string;
  client: string;
  /** Period exactly as documented. */
  date: string;
  role: string;
  /** Public URL, or an empty string when none is documented. */
  url: string;
  /** A project can sit in more than one category. */
  categories: ProjectCategory[];
  stack: string[];
  overview: string[];
  features: string[];
  /**
   * Real screenshots, relative to the site root (e.g. "assets/img/projects/x.webp").
   * When empty, the UI draws a clearly labelled illustration instead.
   */
  screenshots: string[];
}

export interface Experience {
  id: string;
  company: string;
  title: string;
  period: string;
  duration?: string;
  startYear: number;
  location: string;
  summary?: string;
  highlights: string[];
}

export interface SkillGroup {
  id: string;
  name: { en: string; id: string };
  skills: Skill[];
}

export interface Skill {
  name: string;
  /** Terms looked up in project tech stacks to count documented use. Omit for soft skills. */
  match?: string[];
}

export interface Education {
  id: string;
  title: string;
  institution: string;
  period: string;
  details: string[];
}

export interface Certification {
  id: string;
  title: string;
  issuer: string;
  period: string;
  field?: string;
}

export interface ContactLink {
  id: 'email' | 'linkedin' | 'github' | 'gitlab' | 'twitter' | 'facebook' | 'instagram';
  label: string;
  value: string;
  href: string;
  primary: boolean;
}

export interface Service {
  id: string;
  title: string;
  description: string;
}

export interface Profile {
  brand: string;
  fullName: string;
  title: string;
  employer: string;
  location: string;
  languages: string[];
  summary: string;
  yearsOfExperience: string;
  specializations: string[];
  strengths: string[];
  portrait: string;
  cv: string;
  siteUrl: string;
}
