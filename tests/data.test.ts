import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import legacyIds from './legacy-project-ids.json';
import { certifications } from '../app/src/data/certifications';
import { contacts } from '../app/src/data/contacts';
import { education } from '../app/src/data/education';
import { experience } from '../app/src/data/experience';
import { profile } from '../app/src/data/profile';
import { PROJECT_CATEGORIES, featuredProjectIds, getProject, projects } from '../app/src/data/projects';
import { projectsUsing, skillGroups } from '../app/src/data/skills';

describe('portfolio content', () => {
  it('keeps every project of the original portfolio', () => {
    expect(projects.map((p) => p.id).sort()).toEqual([...legacyIds].sort());
    expect(new Set(projects.map((p) => p.id)).size).toBe(projects.length);
  });
  it('gives every project the fields the museum shows', () => {
    for (const p of projects) {
      expect(p.title && p.kind && p.client && p.date && p.role, p.id).toBeTruthy();
      expect(p.stack.length && p.overview.length && p.features.length, p.id).toBeTruthy();
      expect(p.categories.length, p.id).toBeGreaterThan(0);
      for (const c of p.categories) expect(PROJECT_CATEGORIES).toContain(c);
      if (p.url) expect(() => new URL(p.url)).not.toThrow();
      for (const s of p.screenshots) expect(existsSync(`app/public/${s}`), s).toBe(true);
    }
  });
  it('points featured stations at real projects', () => {
    for (const id of featuredProjectIds) expect(getProject(id)).toBeDefined();
  });
  it('counts skill use from documented stacks only', () => {
    const skill = (n: string) => skillGroups.flatMap((g) => g.skills).find((s) => s.name === n)!;
    for (const p of projectsUsing(skill('Go (Golang)'))) expect(p.stack.join(' ')).toMatch(/\bGo(lang)?\b/);
    // "JavaScript" must not count as "Java"
    for (const p of projectsUsing(skill('Java'))) expect(p.stack).toContain('Java');
    expect(projectsUsing(skill('AWS'))).toHaveLength(0);
  });
  it('lists employment newest first', () => {
    const years = experience.map((e) => e.startYear);
    expect(years).toEqual([...years].sort((a, b) => b - a));
    expect(education.length && certifications.length).toBeTruthy();
  });
  it('ships the CV, portrait and character', () => {
    for (const f of [profile.cv, profile.portrait, 'assets/models/irawan.glb', 'assets/img/og.jpg']) expect(existsSync(`app/public/${f}`), f).toBe(true);
    expect(contacts.every((c) => /^(https:|mailto:)/.test(c.href))).toBe(true);
  });
});
