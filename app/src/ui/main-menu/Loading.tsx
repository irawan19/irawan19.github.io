import { useEffect, useState } from 'react';
import { useT } from '../../i18n/strings';
import { useGame } from '../../stores/useGame';
import { Brand, CvButton } from '../common';
import { Icon } from '../icons';

export function Loading() {
  const t = useT();
  const { progress, progressLabel, worldReady, set } = useGame();
  const [shown, setShown] = useState(0.04);
  const [slow, setSlow] = useState(false);
  const [gone, setGone] = useState(false);
  useEffect(() => {
    // follow the real milestones, creeping slightly in between
    const i = setInterval(() => setShown((v) => Math.min(0.98, v + Math.max(0.0012, (Math.max(progress, 0.3) - v) * 0.12))), 60);
    return () => clearInterval(i);
  }, [progress]);
  useEffect(() => { const i = setTimeout(() => setSlow(true), 12000); return () => clearTimeout(i); }, []);
  useEffect(() => { if (!worldReady) return; const i = setTimeout(() => setGone(true), 750); return () => clearTimeout(i); }, [worldReady]);
  if (gone) return null;
  const pct = worldReady ? 100 : Math.round(shown * 100);
  return (
    <div className={worldReady ? 'loading done' : 'loading'} inert={worldReady}>
      <Brand />
      <div className="bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={t.loading[progressLabel]}><i style={{ transform: `scaleX(${pct / 100})` }} /></div>
      <p className="load-label"><span>{t.loading[progressLabel]}</span><span>{pct}%</span></p>
      {slow && !worldReady && <p className="muted">{t.slow}</p>}
      <div className="actions">
        <button type="button" className="btn ghost sm" onClick={() => set({ classic: true })}><Icon name="text" size={16} />{t.textVersion}</button>
        <CvButton className="btn ghost sm" />
      </div>
    </div>
  );
}
