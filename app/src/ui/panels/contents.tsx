import { useEffect, useMemo, useRef, useState } from 'react';
import { certifications, professionalTraining } from '../../data/certifications';
import { contacts, getContact } from '../../data/contacts';
import type { DestinationId } from '../../data/destinations';
import { education } from '../../data/education';
import { experience } from '../../data/experience';
import { profile } from '../../data/profile';
import { PROJECT_CATEGORIES, getProject, projects } from '../../data/projects';
import { services } from '../../data/services';
import { findSkill, projectsUsing, skillGroups } from '../../data/skills';
import type { Certification, Project, ProjectCategory } from '../../data/types';
import { useT } from '../../i18n/strings';
import { useGame } from '../../stores/useGame';
import { CvButton, asset } from '../common';
import { Icon } from '../icons';
import { ProjectArt, SLIDES } from './ProjectArt';

function ProfileContent() {
  const t = useT();
  const stats: [string, string][] = [
    [profile.yearsOfExperience, t.stats.years],
    [String(projects.length), t.stats.projects],
    [String(experience.length), t.stats.roles],
    [String(profile.languages.length), t.stats.langs],
  ];
  return (
    <div className="stack">
      <section className="profile-head">
        <div className="portrait"><img src={asset(profile.portrait)} width={320} height={400} alt={profile.fullName} /></div>
        <div>
          <h3 className="name">{profile.fullName}</h3>
          <p className="role">{profile.title}</p>
          <p>{profile.summary}</p>
          <p className="muted">{t.currentRole}: {experience[0].title}, {profile.employer}. {profile.location}.</p>
        </div>
      </section>
      <dl className="stats">{stats.map(([v, l]) => <div key={l}><dd>{v}</dd><dt>{l}</dt></div>)}</dl>
      <div className="cols">
        <section>
          <h4>{t.specializations}</h4>
          <ul className="ticks">{profile.specializations.map((s) => <li key={s}>{s}</li>)}</ul>
        </section>
        <section>
          <h4>{t.strengths}</h4>
          <ul className="tags">{profile.strengths.map((s) => <li key={s}>{s}</li>)}</ul>
          <h4 className="gap">{t.spokenLanguages}</h4>
          <ul className="tags">{profile.languages.map((s) => <li key={s}>{s}</li>)}</ul>
        </section>
      </div>
      <section>
        <h4>{t.services}</h4>
        <div className="grid2">{services.map((s) => <div key={s.id} className="tile"><strong>{s.title}</strong><p>{s.description}</p></div>)}</div>
      </section>
    </div>
  );
}

function CareerContent() {
  const t = useT();
  return (
    <div className="stack">
      <p className="lead">{t.careerIntro}</p>
      <ol className="timeline">
        {experience.map((e, i) => (
          <li key={e.id}>
            <span className="year" aria-hidden="true">{e.startYear}</span>
            <article>
              <header>
                <h3>{e.title}</h3>
                <p className="company">{e.company}</p>
                <p className="muted">{[e.period, e.duration, e.location].filter(Boolean).join(' · ')}</p>
              </header>
              {e.summary && <p>{e.summary}</p>}
              <details open={i < 2}>
                <summary>{t.responsibilities}</summary>
                <ul className="ticks">{e.highlights.map((h) => <li key={h}>{h}</li>)}</ul>
              </details>
            </article>
          </li>
        ))}
      </ol>
    </div>
  );
}

function SkillsContent({ interactive }: { interactive: boolean }) {
  const t = useT();
  const lang = useGame((s) => s.lang);
  const open = (name: string) => {
    const s = useGame.getState();
    s.setProjectQuery(name);
    if (interactive) s.openPanel('projects');
    else document.getElementById('classic-projects')?.scrollIntoView();
  };
  return (
    <div className="stack">
      <p className="lead">{t.skillsIntro}</p>
      <div className="grid2 skills">
        {skillGroups.map((g) => (
          <section key={g.id} className="tile">
            <h4>{g.name[lang]}</h4>
            <ul className="skill-list">
              {g.skills.map((s) => {
                const n = projectsUsing(s).length;
                return (
                  <li key={s.name}>
                    {n > 0 ? <button type="button" onClick={() => open(s.name)}><span>{s.name}</span><em>{t.inProjects(n)}</em></button> : <span className="plain">{s.name}</span>}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

function ProjectDetail({ project: p, list, onBack, onOpen }: { project: Project; list: Project[]; onBack: () => void; onOpen: (id: string) => void }) {
  const t = useT();
  const [slide, setSlide] = useState(0);
  const top = useRef<HTMLButtonElement>(null);
  useEffect(() => { setSlide(0); top.current?.focus({ preventScroll: true }); }, [p.id]);
  const real = p.screenshots.length > 0;
  const at = Math.max(0, list.findIndex((x) => x.id === p.id));
  const step = (d: number) => onOpen(list[(at + d + list.length) % list.length].id);
  const host = p.url ? new URL(p.url).hostname.replace(/^www\./, '') : '';
  return (
    <article className="detail">
      <nav className="detail-nav">
        <button ref={top} type="button" className="btn ghost sm" onClick={onBack}><Icon name="left" size={16} />{t.back}</button>
        <span className="muted">{at + 1} / {list.length}</span>
        <button type="button" className="icon-btn sm" aria-label={t.prev} title={t.prev} onClick={() => step(-1)}><Icon name="left" size={16} /></button>
        <button type="button" className="icon-btn sm" aria-label={t.next} title={t.next} onClick={() => step(1)}><Icon name="right" size={16} /></button>
      </nav>
      <figure className="gallery">
        {real ? <img src={asset(p.screenshots[slide] ?? p.screenshots[0])} alt={`${p.title} ${slide + 1}`} loading="lazy" /> : <ProjectArt project={p} slide={SLIDES[slide]} />}
        <figcaption>
          <div className="thumbs" role="group">
            {(real ? p.screenshots : SLIDES).map((s, i) => <button key={s} type="button" aria-pressed={i === slide} onClick={() => setSlide(i)}>{real ? i + 1 : t.slide[SLIDES[i]]}</button>)}
          </div>
          {!real && <span className="muted">{t.illustration}</span>}
        </figcaption>
      </figure>
      <h3 className="name">{p.title}</h3>
      <ul className="tags">{p.categories.map((c) => <li key={c}>{c}</li>)}</ul>
      <dl className="facts">
        <div><dt>{t.type}</dt><dd>{p.kind}</dd></div>
        <div><dt>{t.client}</dt><dd>{p.client}</dd></div>
        <div><dt>{t.role}</dt><dd>{p.role}</dd></div>
        <div><dt>{t.period}</dt><dd>{p.date}</dd></div>
      </dl>
      {p.url ? <a className="btn primary" href={p.url} target="_blank" rel="noopener noreferrer"><Icon name="external" size={17} />{t.visit}: {host}</a> : <p className="muted">{t.noUrl}</p>}
      {p.overview.map((o) => <p key={o}>{o}</p>)}
      <h4>{t.stack}</h4>
      <ul className="tags tech">{p.stack.map((s) => <li key={s}>{s}</li>)}</ul>
      <h4>{t.features}</h4>
      <ul className="ticks two">{p.features.map((f) => <li key={f}>{f}</li>)}</ul>
    </article>
  );
}

const searchText = (p: Project) => [p.title, p.client, p.kind, p.role, p.date, ...p.stack, ...p.categories, ...p.overview, ...p.features].join(' ').toLowerCase();

function ProjectsContent() {
  const t = useT();
  const query = useGame((s) => s.projectQuery);
  const setQuery = useGame((s) => s.setProjectQuery);
  const projectId = useGame((s) => s.projectId);
  const openProject = useGame((s) => s.openProject);
  const [cat, setCat] = useState<ProjectCategory | null>(null);
  const q = query.trim();
  const matches = useMemo(() => {
    // a skill name searches the documented stack, anything else searches all text
    const skill = findSkill(q);
    if (skill?.match) return projectsUsing(skill);
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return words.length ? projects.filter((p) => { const hay = searchText(p); return words.every((w) => hay.includes(w)); }) : projects;
  }, [q]);
  const list = cat ? matches.filter((p) => p.categories.includes(cat)) : matches;
  const project = projectId ? getProject(projectId) : undefined;
  if (project) return <ProjectDetail project={project} list={list.some((p) => p.id === project.id) ? list : projects} onBack={() => openProject(null)} onOpen={openProject} />;
  return (
    <div className="stack">
      <div className="search"><Icon name="search" size={18} /><input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t.search} aria-label={t.search} /></div>
      <div className="chips" role="group" aria-label={t.type}>
        <button type="button" aria-pressed={!cat} onClick={() => setCat(null)}>{t.all}<em>{matches.length}</em></button>
        {PROJECT_CATEGORIES.map((c) => {
          const n = matches.filter((p) => p.categories.includes(c)).length;
          return <button key={c} type="button" aria-pressed={cat === c} disabled={!n && cat !== c} onClick={() => setCat(cat === c ? null : c)}>{c}<em>{n}</em></button>;
        })}
      </div>
      <p className="muted" role="status">{t.results(list.length, projects.length)}</p>
      {list.length ? (
        <ul className="cards">
          {list.map((p) => (
            <li key={p.id}>
              <button type="button" className="card" onClick={() => openProject(p.id)}>
                {p.screenshots[0] ? <img src={asset(p.screenshots[0])} alt="" loading="lazy" /> : <ProjectArt project={p} />}
                <span className="card-body"><strong>{p.title}</strong><span className="muted">{p.client} · {p.date}</span><span className="card-tech">{p.stack.slice(0, 4).join(' · ')}</span></span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="empty"><p>{t.noResults}</p><button type="button" className="btn sm" onClick={() => { setQuery(''); setCat(null); }}>{t.clear}</button></div>
      )}
    </div>
  );
}

function Credential({ c }: { c: Certification }) {
  return (
    <div className="credential">
      <span className="medal"><Icon name="check" size={20} /></span>
      <div><strong>{c.title}</strong><p>{[c.issuer, c.field].filter(Boolean).join(' · ')}</p><p className="muted">{c.period}</p></div>
    </div>
  );
}

function EducationContent() {
  const t = useT();
  return (
    <div className="stack">
      <section>
        <h4>{t.formal}</h4>
        {education.map((e) => (
          <div key={e.id} className="credential big">
            <span className="medal"><Icon name="grad" size={26} /></span>
            <div><strong>{e.title}</strong><p>{e.institution}</p><p className="muted">{e.period}</p><ul className="ticks">{e.details.map((d) => <li key={d}>{d}</li>)}</ul></div>
          </div>
        ))}
      </section>
      <section><h4>{t.certifications}</h4>{certifications.map((c) => <Credential key={c.id} c={c} />)}</section>
      {professionalTraining.length > 0 && <section><h4>{t.training}</h4>{professionalTraining.map((c) => <Credential key={c.id} c={c} />)}</section>}
    </div>
  );
}

function ContactContent() {
  const t = useT();
  const [copied, setCopied] = useState(false);
  const email = getContact('email');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(email.value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch { /* the address is still visible and selectable */ }
  };
  return (
    <div className="stack">
      <p className="lead">{t.contactIntro}</p>
      <ul className="contact-list">
        {contacts.filter((c) => c.primary).map((c) => (
          <li key={c.id}>
            <a href={c.href} {...(c.id === 'email' ? {} : { target: '_blank', rel: 'me noopener noreferrer' })}>
              <span className="medal"><Icon name={c.id} size={22} /></span><span><strong>{c.label}</strong><span>{c.value}</span></span>
            </a>
            {c.id === 'email' && <button type="button" className="btn ghost sm" onClick={copy}><Icon name={copied ? 'check' : 'copy'} size={16} />{copied ? t.copied : t.copy}</button>}
          </li>
        ))}
        <li><div className="row"><span className="medal"><Icon name="pin" size={22} /></span><span><strong>{t.location}</strong><span>{profile.location}</span></span></div></li>
      </ul>
      <div className="actions"><a className="btn primary" href={email.href}><Icon name="email" size={18} />{t.sendEmail}</a><CvButton className="btn violet" /></div>
      <section>
        <h4>{t.more}</h4>
        <div className="actions">{contacts.filter((c) => !c.primary).map((c) => <a key={c.id} className="btn ghost sm" href={c.href} target="_blank" rel="me noopener noreferrer"><Icon name={c.id} size={16} />{c.label}</a>)}</div>
      </section>
    </div>
  );
}

export function DestinationContent({ id, interactive = true }: { id: DestinationId; interactive?: boolean }) {
  switch (id) {
    case 'profile': return <ProfileContent />;
    case 'career': return <CareerContent />;
    case 'skills': return <SkillsContent interactive={interactive} />;
    case 'projects': return <ProjectsContent />;
    case 'education': return <EducationContent />;
    case 'contact': return <ContactContent />;
  }
}
