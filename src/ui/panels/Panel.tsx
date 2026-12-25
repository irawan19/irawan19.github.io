import { useEffect, useRef } from 'react';
import { destinations, getDestination } from '../../data/destinations';
import { useT } from '../../i18n/strings';
import { useGame } from '../../stores/useGame';
import { CvButton } from '../common';
import { Icon } from '../icons';
import { DestinationContent } from './contents';

/** Keep Tab inside a dialog. */
export function trapFocus(e: React.KeyboardEvent, root: HTMLElement | null) {
  if (e.key !== 'Tab' || !root) return;
  const f = [...root.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input,summary')].filter((x) => x.offsetParent !== null);
  if (!f.length) return;
  const [first, last] = [f[0], f[f.length - 1]];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
}

export function Panel() {
  const t = useT();
  const id = useGame((s) => s.panel);
  const lang = useGame((s) => s.lang);
  const projectId = useGame((s) => s.projectId);
  const close = useGame((s) => s.closePanel);
  const open = useGame((s) => s.openPanel);
  const ref = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (id && !useGame.getState().projectId) closeBtn.current?.focus({ preventScroll: true }); }, [id]);
  useEffect(() => { body.current?.scrollTo(0, 0); }, [id, projectId]);
  if (!id) return null;
  const d = getDestination(id);
  const i = destinations.indexOf(d);
  const prev = destinations[(i + destinations.length - 1) % destinations.length];
  const next = destinations[(i + 1) % destinations.length];
  return (
    <div className="panel-wrap" style={{ '--accent': d.color } as React.CSSProperties}>
      <div ref={ref} className="panel glass" role="dialog" aria-modal="true" aria-labelledby="panel-title" onKeyDown={(e) => trapFocus(e, ref.current)}>
        <header className="panel-head">
          <span className="num" aria-hidden="true">{d.number}</span>
          <div><h2 id="panel-title">{d.name}</h2><p>{d.subtitle[lang]}</p></div>
          <CvButton className="icon-btn" compact />
          <button ref={closeBtn} type="button" className="icon-btn" onClick={close} aria-label={t.close} title={`${t.close} (Esc)`}><Icon name="close" /></button>
        </header>
        <div className="panel-body" ref={body} key={id}><DestinationContent id={id} /></div>
        <footer className="panel-foot">
          <button type="button" className="btn ghost sm" onClick={() => open(prev.id)}><Icon name="left" size={16} /><span>{prev.name}</span></button>
          <button type="button" className="btn sm" onClick={close}>{t.resume}</button>
          <button type="button" className="btn ghost sm" onClick={() => open(next.id)}><span>{next.name}</span><Icon name="right" size={16} /></button>
        </footer>
      </div>
    </div>
  );
}
