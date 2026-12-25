import { destinations } from '../../data/destinations';
import { sfx } from '../../game/audio/audio';
import { useT } from '../../i18n/strings';
import { useGame } from '../../stores/useGame';
import { Brand, CvButton, SocialLinks } from '../common';
import { LangSwitch } from '../hud/Settings';
import { Icon } from '../icons';

export function MainMenu() {
  const t = useT();
  const s = useGame();
  return (
    <div className="menu">
      <header className="menu-top"><LangSwitch /><CvButton className="btn" /><SocialLinks /></header>
      <main className="menu-hero">
        <Brand />
        <p className="welcome"><strong>{t.welcome}</strong> {t.intro}</p>
        <div className="actions">
          <button type="button" className="btn primary big" onClick={() => { sfx.open(); s.start(); }}><Icon name="play" size={18} />{t.start}</button>
          <button type="button" className="btn big" onClick={() => { sfx.open(); s.start(); s.finishOnboarding(); }}><Icon name="compass" size={20} />{t.explore}</button>
        </div>
        <button type="button" className="link" onClick={() => s.set({ classic: true })}><Icon name="text" size={16} />{t.textVersion}</button>
      </main>
      <nav className="menu-dock" aria-label={t.orOpen}>
        {destinations.map((d) => (
          <button key={d.id} type="button" className="dest glass" style={{ '--accent': d.color } as React.CSSProperties} onClick={() => { sfx.open(); s.set({ phase: 'play' }); s.openPanel(d.id); }}>
            <span className="num">{d.number}</span><span><strong>{d.name}</strong><small>{d.subtitle[s.lang]}</small></span>
          </button>
        ))}
      </nav>
    </div>
  );
}
