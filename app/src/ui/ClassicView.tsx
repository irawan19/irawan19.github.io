import { useEffect } from 'react';
import { destinations } from '../data/destinations';
import { profile } from '../data/profile';
import { useT } from '../i18n/strings';
import { useGame } from '../stores/useGame';
import { Brand, CvButton, SocialLinks } from './common';
import { LangSwitch } from './hud/Settings';
import { DestinationContent } from './panels/contents';
import { Icon } from './icons';

/** The whole portfolio as an ordinary page. Used without WebGL, after a crash, or by choice. */
export function ClassicView({ reason }: { reason: 'choice' | 'no-webgl' | 'lost' | 'error' }) {
  const t = useT();
  const lang = useGame((s) => s.lang);
  const set = useGame((s) => s.set);
  useEffect(() => { document.documentElement.classList.add('scroll'); scrollTo(0, 0); return () => document.documentElement.classList.remove('scroll'); }, []);
  const notice = reason === 'no-webgl' ? [t.webglTitle, t.webglText] : reason === 'lost' || reason === 'error' ? [t.lostTitle, t.lostText] : null;
  return (
    <div className="classic">
      <header className="classic-head">
        <Brand />
        <div className="hud-actions"><LangSwitch /><CvButton className="btn" /><SocialLinks />
          {reason === 'choice' && <button type="button" className="btn primary" onClick={() => set({ classic: false })}>{t.open3d}</button>}
          {(reason === 'lost' || reason === 'error') && <button type="button" className="btn primary" onClick={() => location.reload()}>{t.reload}</button>}
        </div>
      </header>
      {notice && <p className="notice glass" role="status"><strong>{notice[0]}.</strong> {notice[1]}</p>}
      <nav className="chips" aria-label={t.destinations}>{destinations.map((d) => <a key={d.id} href={`#classic-${d.id}`} onClick={(e) => { e.preventDefault(); document.getElementById(`classic-${d.id}`)?.scrollIntoView({ behavior: 'smooth' }); }}>{d.name}</a>)}</nav>
      <main>
        {destinations.map((d) => (
          <section key={d.id} id={`classic-${d.id}`} className="classic-section glass" style={{ '--accent': d.color } as React.CSSProperties}>
            <header className="panel-head"><span className="num">{d.number}</span><div><h2>{d.name}</h2><p>{d.subtitle[lang]}</p></div></header>
            <DestinationContent id={d.id} interactive={false} />
          </section>
        ))}
      </main>
      <footer className="muted"><button type="button" className="link" onClick={() => scrollTo({ top: 0, behavior: 'smooth' })}><Icon name="left" size={14} style={{ rotate: '90deg' }} />{profile.fullName}</button></footer>
    </div>
  );
}
