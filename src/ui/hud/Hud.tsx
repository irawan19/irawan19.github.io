import { useState } from 'react';
import { destinations, getDestination } from '../../data/destinations';
import { sfx } from '../../game/audio/audio';
import { labelNodes, visit } from '../../game/interactions/visit';
import { useT } from '../../i18n/strings';
import { useGame } from '../../stores/useGame';
import { Brand, CvButton, SocialLinks } from '../common';
import { Icon } from '../icons';
import { Minimap } from '../minimap/Minimap';
import { ControlRows } from '../onboarding/Onboarding';
import { Joystick } from './Joystick';

const accent = (color: string) => ({ '--accent': color }) as React.CSSProperties;

function BuildingLabels() {
  const lang = useGame((s) => s.lang);
  return (
    <div className="labels">
      {destinations.map((d) => (
        <button key={d.id} type="button" tabIndex={-1} className="label glass" style={accent(d.color)} onClick={() => visit(d.id)}
          ref={(el) => { if (el) labelNodes.set(d.id, el); else labelNodes.delete(d.id); }}>
          <span className="num">{d.number}</span><span><strong>{d.name}</strong><small>{d.subtitle[lang]}</small></span>
        </button>
      ))}
    </div>
  );
}

export function Hud({ touch }: { touch: boolean }) {
  const t = useT();
  const s = useGame();
  const [help, setHelp] = useState(false);
  const [mapOpen, setMapOpen] = useState(!touch);
  const [nav, setNav] = useState(!touch);
  const here = destinations.find((d) => d.id === s.location)?.name ?? t.loc[s.location];
  const near = s.nearby ? getDestination(s.nearby) : null;
  const target = s.walkTarget;
  return (
    <div className="hud">
      <BuildingLabels />
      <header className="hud-top">
        <button type="button" className="brand-btn" onClick={s.toMenu} title={t.toMenu}><Brand small /></button>
        <p className="where glass" role="status"><Icon name="pin" size={15} />{here}</p>
        <div className="hud-actions">
          <CvButton className="btn cv" />
          <span className="wide"><SocialLinks /></span>
          <button type="button" className="icon-btn" aria-label={s.sound ? t.mute : t.unmute} title={s.sound ? t.mute : t.unmute} aria-pressed={s.sound} onClick={() => s.set({ sound: !s.sound })}><Icon name={s.sound ? 'soundOn' : 'soundOff'} /></button>
          <button type="button" className="icon-btn" aria-label={t.settings} title={`${t.settings} (Esc)`} onClick={() => s.set({ settingsOpen: true })}><Icon name="menu" /></button>
        </div>
      </header>

      {!touch && (
        <aside className="help glass">
          <button type="button" onClick={() => setHelp(!help)} aria-expanded={help}>{t.controls}<Icon name={help ? 'minus' : 'plus'} size={15} /></button>
          {help && <ControlRows touch={false} />}
        </aside>
      )}

      {target?.id && (
        <div className="toast glass" role="status"><Icon name="walk" size={18} />{t.walkingTo} <strong>{getDestination(target.id).name}</strong><button type="button" className="link" onClick={s.cancelWalk}>{t.cancel}</button></div>
      )}
      {near && !target && !s.onboarding && (
        <button type="button" className="prompt glass" style={accent(near.color)} onClick={() => { sfx.open(); s.openPanel(near.id); }}>
          {touch ? <Icon name="hand" size={20} /> : <kbd>E</kbd>}<span>{t.exploreX} {near.name}</span>
        </button>
      )}

      <div className="corner">
        {mapOpen && <Minimap />}
        {touch && <button type="button" className="icon-btn" aria-pressed={mapOpen} aria-label={t.map} onClick={() => setMapOpen(!mapOpen)}><Icon name="compass" /></button>}
      </div>

      {touch && !nav && <Joystick />}
      {touch && !nav && <button type="button" className="act" disabled={!near} aria-label={near ? `${t.exploreX} ${near.name}` : t.interact} onClick={() => near && s.openPanel(near.id)}><Icon name="hand" size={28} /></button>}

      <nav className={nav ? 'dock glass' : 'dock glass shut'} aria-label={t.destinations}>
        {touch && <button type="button" className="dock-toggle" aria-expanded={nav} onClick={() => setNav(!nav)}>{t.destinations}<Icon name={nav ? 'close' : 'plus'} size={15} /></button>}
        {nav && (
          <ul>
            {destinations.map((d) => (
              <li key={d.id} style={accent(d.color)} className={s.nearby === d.id ? 'here' : ''}>
                <button type="button" className="dock-open" title={`${t.openInfo} ${d.name}`} onClick={() => { sfx.open(); s.openPanel(d.id); }}><span className="num">{d.number}</span>{d.name}</button>
                <button type="button" className="dock-walk" aria-label={`${t.walk}: ${d.name}`} title={t.walk} onClick={() => { sfx.click(); s.walkTo(d.id, false); if (touch) setNav(false); }}><Icon name="walk" size={17} /></button>
              </li>
            ))}
          </ul>
        )}
      </nav>
    </div>
  );
}
