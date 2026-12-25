import { projects } from './projects';
import type { Project, Skill, SkillGroup } from './types';

/** No proficiency scores on purpose: the UI shows how many catalogued projects used each skill. */
export const skillGroups: SkillGroup[] = [
  {
    id: 'languages',
    name: { en: 'Programming Languages', id: 'Bahasa Pemrograman' },
    skills: [
      { name: 'Go (Golang)', match: ['go', 'golang'] },
      { name: 'PHP', match: ['php', 'laravel', 'codeigniter', 'wordpress', 'joomla'] },
      { name: 'JavaScript', match: ['javascript', 'typescript', 'react', 'reactjs', 'next.js', 'nextjs', 'vue', 'node.js'] },
      { name: 'TypeScript', match: ['typescript'] },
      { name: 'Java', match: ['java'] },
      { name: 'Visual Basic' },
    ],
  },
  {
    id: 'backend',
    name: { en: 'Backend', id: 'Backend' },
    skills: [
      { name: 'Laravel', match: ['laravel'] },
      { name: 'CodeIgniter', match: ['codeigniter'] },
      { name: 'Gin', match: ['gin'] },
      { name: 'REST API', match: ['rest'] },
      { name: 'Backend architecture' },
    ],
  },
  {
    id: 'frontend',
    name: { en: 'Frontend & Mobile', id: 'Frontend & Mobile' },
    skills: [
      { name: 'React', match: ['react', 'reactjs', 'next.js', 'nextjs'] },
      { name: 'Next.js', match: ['next.js', 'nextjs'] },
      { name: 'HTML / CSS' },
      { name: 'Bootstrap', match: ['bootstrap'] },
      { name: 'Responsive UI' },
      { name: 'React Native', match: ['native'] },
      { name: 'Android Native' },
    ],
  },
  {
    id: 'database',
    name: { en: 'Database', id: 'Basis Data' },
    skills: [
      { name: 'MySQL', match: ['mysql'] },
      { name: 'PostgreSQL', match: ['postgresql'] },
      { name: 'MongoDB', match: ['mongodb'] },
      { name: 'SQL Server' },
    ],
  },
  {
    id: 'cloud',
    name: { en: 'Cloud & DevOps', id: 'Cloud & DevOps' },
    skills: [
      { name: 'AWS' },
      { name: 'Docker', match: ['docker'] },
      { name: 'Kubernetes' },
      { name: 'CI/CD', match: ['ci/cd'] },
      { name: 'Linux', match: ['linux'] },
      { name: 'Nginx', match: ['nginx'] },
      { name: 'Cloud-native architecture' },
    ],
  },
  {
    id: 'leadership',
    name: { en: 'Architecture & Leadership', id: 'Arsitektur & Kepemimpinan' },
    skills: [
      { name: 'Software architecture' },
      { name: 'Technical leadership' },
      { name: 'Project management' },
      { name: 'System integration' },
    ],
  },
];

const stackWords = (p: Project) =>
  p.stack
    .join(' ')
    .toLowerCase()
    .split(/[\s(),]+/)
    .filter(Boolean);

const wordIndex = new Map(projects.map((p) => [p.id, new Set(stackWords(p))]));

/** Projects whose documented tech stack mentions the skill. */
export const projectsUsing = (skill: Skill): Project[] =>
  skill.match ? projects.filter((p) => skill.match!.some((m) => wordIndex.get(p.id)!.has(m))) : [];

export const findSkill = (name: string): Skill | undefined =>
  skillGroups.flatMap((g) => g.skills).find((s) => s.name === name);
