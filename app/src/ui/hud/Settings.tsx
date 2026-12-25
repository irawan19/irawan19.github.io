import { useEffect, useRef } from 'react';
import { useT } from '../../i18n/strings';
import { useGame, type Quality } from '../../stores/useGame';
import { CvButton, SocialLinks } from '../common';
import { Icon } from '../icons';
import { ControlRows } from '../onboarding/Onboarding';
import { trapFocus } from '../panels/Panel';

function Segments<T extends string | boolean>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map(([v, l]) => <button key={String(v)} type="button" aria-pressed={value === v} onClick={() => onChange(v)}>{l}</button>)}
    </div>
  );
}

export function LangSwitch() {
  const t = useT();
  const lang = useGame((s) => s.lang);
  const setLang = useGame((s) => s.setLang);
  return <Segments label={t.language} value={lang} options={[['en', 'EN'], ['id', 'ID']]} onChange={setLang} />;
}

export function Settings({ touch }: { touch: boolean }) {
  const t = useT();
  const s = useGame();
  const ref = useRef<HTMLDivElement>(null);
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => { first.current?.focus(); }, []);
  const close = () => s.set({ settingsOpen: false });
  const onOff: [boolean, string][] = [[true, t.on], [false, t.off]];
  return (
    <div className="modal-back" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div ref={ref} className="settings glass" role="dialog" aria-modal="true" aria-labelledby="settings-title" onKeyDown={(e) => trapFocus(e, ref.current)}>
        <header><h2 id="settings-title">{t.settings}</h2><button type="button" className="icon-btn" aria-label={t.close} onClick={close}><Icon name="close" /></button></header>
        <button ref={first} type="button" className="btn primary" onClick={close}><Icon name="play" size={16} />{t.resume}</button>
        <div className="set-row"><span>{t.graphics}</span><Segments<Quality> label={t.graphics} value={s.quality} options={[['low', t.q.low], ['medium', t.q.medium], ['high', t.q.high]]} onChange={(q) => s.setQuality(q)} /></div>
        <div className="set-row"><span>{t.sound}</span><Segments label={t.sound} value={s.sound} options={onOff} onChange={(sound) => s.set({ sound })} /></div>
        <div className="set-row"><span>{t.motion}</span><Segments label={t.motion} value={s.reducedMotion} options={onOff} onChange={(reducedMotion) => s.set({ reducedMotion })} /></div>
        <div className="set-row"><span>{t.language}</span><LangSwitch /></div>
        <details><summary>{t.controls}</summary><ControlRows touch={touch} /></details>
        <div className="actions">
          <CvButton className="btn sm" />
          <button type="button" className="btn ghost sm" onClick={() => s.set({ classic: true, settingsOpen: false })}><Icon name="text" size={16} />{t.textVersion}</button>
          <button type="button" className="btn ghost sm" onClick={s.toMenu}>{t.toMenu}</button>
        </div>
        <div className="actions"><SocialLinks ids={['github', 'gitlab', 'linkedin', 'email']} /></div>
      </div>
    </div>
  );
}
