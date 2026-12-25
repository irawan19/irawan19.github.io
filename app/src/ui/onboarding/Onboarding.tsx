import { useEffect, useRef } from 'react';
import { useT } from '../../i18n/strings';
import { useGame } from '../../stores/useGame';

export function ControlRows({ touch }: { touch: boolean }) {
  const t = useT();
  const rows: [string[], string][] = touch
    ? [[[t.joystick], t.move], [[t.swipe], t.look], [[t.pinch], t.zoom], [[t.tap], t.interact]]
    : [[['W', 'A', 'S', 'D'], t.move], [['Shift'], t.run], [[t.mouseDrag], t.look], [[t.scroll], t.zoom], [['E'], t.interact], [['Esc'], t.menu]];
  return <dl className="keys">{rows.map(([k, l]) => <div key={l}><dt>{k.map((x) => <kbd key={x}>{x}</kbd>)}</dt><dd>{l}</dd></div>)}</dl>;
}

export function Onboarding({ touch }: { touch: boolean }) {
  const t = useT();
  const done = useGame((s) => s.finishOnboarding);
  const go = useRef<HTMLButtonElement>(null);
  useEffect(() => { go.current?.focus({ preventScroll: true }); }, []);
  return (
    <div className="onboard glass" role="dialog" aria-labelledby="onboard-title">
      <h2 id="onboard-title">{t.onboardTitle}</h2>
      <p>{t.onboardText}</p>
      <ControlRows touch={touch} />
      <p className="muted">{t.onboardTip}</p>
      <div className="actions">
        <button ref={go} type="button" className="btn primary" onClick={done}>{t.go}</button>
        <button type="button" className="btn ghost" onClick={done}>{t.skip}</button>
      </div>
    </div>
  );
}
