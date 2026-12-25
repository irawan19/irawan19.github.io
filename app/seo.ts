import type { Plugin } from 'vite';
import { certifications } from './src/data/certifications';
import { contacts, getContact } from './src/data/contacts';
import { education } from './src/data/education';
import { experience } from './src/data/experience';
import { profile } from './src/data/profile';
import { projects } from './src/data/projects';
import { skillGroups } from './src/data/skills';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const li = (items: string[]) => `<ul>${items.map((i) => `<li>${i}</li>`).join('')}</ul>`;

/** Plain HTML summary for search engines and visitors without JavaScript, built from the same data as the app. */
export function staticSummary(): string {
  return `<main class="static"><h1>${esc(profile.fullName)}</h1><p><strong>${esc(profile.title)}</strong>, ${esc(profile.employer)}. ${esc(profile.location)}.</p><p>${esc(profile.summary)}</p>
<p><a href="/${profile.cv}">Download CV (PDF)</a></p>
<h2>Career</h2>${li(experience.map((e) => `<strong>${esc(e.title)}</strong>, ${esc(e.company)} (${esc(e.period)})`))}
<h2>Skills</h2>${li(skillGroups.map((g) => `<strong>${esc(g.name.en)}:</strong> ${esc(g.skills.map((s) => s.name).join(', '))}`))}
<h2>Projects</h2>${li(projects.map((p) => `<strong>${esc(p.title)}</strong> (${esc(p.date)}), ${esc(p.kind)}. ${esc(p.stack.join(', '))}`))}
<h2>Education and certification</h2>${li([...education.map((e) => `<strong>${esc(e.title)}</strong>, ${esc(e.institution)} (${esc(e.period)})`), ...certifications.map((c) => `<strong>${esc(c.title)}</strong>, ${esc(c.issuer)} (${esc(c.period)})`)])}
<h2>Contact</h2>${li(contacts.map((c) => `${esc(c.label)}: <a href="${esc(c.href)}">${esc(c.value)}</a>`))}</main>`;
}

const structuredData = () => ({
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'WebSite', '@id': `${profile.siteUrl}#website`, url: profile.siteUrl, name: profile.fullName, inLanguage: ['en', 'id'] },
    {
      '@type': 'Person',
      '@id': `${profile.siteUrl}#person`,
      name: profile.fullName,
      jobTitle: 'Senior Engineer',
      description: profile.summary,
      url: profile.siteUrl,
      image: profile.siteUrl + profile.portrait,
      email: getContact('email').value,
      address: { '@type': 'PostalAddress', addressLocality: 'Magelang', addressCountry: 'ID' },
      worksFor: { '@type': 'Organization', name: profile.employer },
      alumniOf: { '@type': 'CollegeOrUniversity', name: education[0].institution },
      knowsLanguage: profile.languages,
      knowsAbout: skillGroups.flatMap((g) => g.skills.map((s) => s.name)),
      sameAs: contacts.filter((c) => c.id !== 'email').map((c) => c.href),
    },
  ],
});

export const seo = (): Plugin => ({
  name: 'portfolio-seo',
  transformIndexHtml: (html) =>
    html
      .replace('<!--structured-data-->', `<script type="application/ld+json">${JSON.stringify(structuredData()).replace(/</g, '\\u003c')}</script>`)
      .replace('<!--static-summary-->', staticSummary()),
});
