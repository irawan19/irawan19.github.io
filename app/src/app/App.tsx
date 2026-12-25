import { Component, Suspense, lazy, useEffect, useRef, useState, type ReactNode } from 'react';
import { setSound, sfx, watchSound } from '../game/audio/audio';
import { clearInput, input, isMoveKey } from '../game/controls/input';
import { useT } from '../i18n/strings';
import { store, useGame } from '../stores/useGame';
import { ClassicView } from '../ui/ClassicView';
import { Loading } from '../ui/main-menu/Loading';
import { MainMenu } from '../ui/main-menu/MainMenu';
import { Panel } from '../ui/panels/Panel';
import { Hud } from '../ui/hud/Hud';
import { Settings } from '../ui/hud/Settings';
import { Onboarding } from '../ui/onboarding/Onboarding';

const World = lazy(() => import('../game/World'));

function hasWebGL(): boolean {
  if (new URLSearchParams(location.search).has('nowebgl')) return false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch { return false; }
}

/** Any failure in the 3D scene falls back to the text version instead of a blank page. */
class WorldBoundary extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(e: Error) { console.error(e); useGame.getState().set({ worldError: 'error' }); }
  render() { return this.state.failed ? null : this.props.children; }
}

/** Mouse and touch steering on the canvas area, plus the keyboard. */
function useControls(area: React.RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const el = area.current;
    if (!el) return;
    const touches = new Map<number, { x: number; y: number }>();
    let pinch = 0;
    const down = (e: PointerEvent) => { touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); pinch = 0; };
    const move = (e: PointerEvent) => {
      const p = touches.get(e.pointerId);
      if (!p) return;
      if (touches.size === 1) { input.look.x += e.clientX - p.x; input.look.y += e.clientY - p.y; }
      p.x = e.clientX;
      p.y = e.clientY;
      if (touches.size === 2) {
        const [a, b] = [...touches.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch) input.zoom += (pinch - d) * 4;
        pinch = d;
      }
    };
    const up = (e: PointerEvent) => { touches.delete(e.pointerId); pinch = 0; };
    const wheel = (e: WheelEvent) => { e.preventDefault(); input.zoom += Math.max(-240, Math.min(240, e.deltaY * (e.deltaMode ? 30 : 1))); };
    const typing = (t: EventTarget | null) => t instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName);
    const keydown = (e: KeyboardEvent) => {
      const s = useGame.getState();
      if (s.classic) return;
      if (e.code === 'Escape') {
        if (s.panel) { if (s.projectId) s.openProject(null); else { sfx.close(); s.closePanel(); } }
        else if (s.settingsOpen) s.set({ settingsOpen: false });
        else if (s.onboarding) s.finishOnboarding();
        else if (s.walkTarget) s.cancelWalk();
        else if (s.phase === 'play') s.set({ settingsOpen: true });
        return;
      }
      if (typing(e.target) || s.phase !== 'play' || s.panel || s.settingsOpen || e.ctrlKey || e.metaKey || e.altKey) return;
      if (isMoveKey(e.code) || e.code.startsWith('Shift')) {
        if (e.code.startsWith('Arrow')) e.preventDefault();
        if (s.onboarding && isMoveKey(e.code)) s.finishOnboarding();
        input.keys.add(e.code);
      } else if (e.code === 'KeyE' && s.nearby && !e.repeat) { e.preventDefault(); sfx.open(); s.openPanel(s.nearby); }
    };
    const keyup = (e: KeyboardEvent) => input.keys.delete(e.code);
    el.addEventListener('pointerdown', down);
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
    el.addEventListener('wheel', wheel, { passive: false });
    addEventListener('keydown', keydown);
    addEventListener('keyup', keyup);
    addEventListener('blur', clearInput);
    const unsub = useGame.subscribe((s, p) => {
      if ((s.panel && !p.panel) || s.settingsOpen !== p.settingsOpen || s.phase !== p.phase) clearInput();
      if (s.nearby && s.nearby !== p.nearby) sfx.near();
      if (s.sound !== p.sound) { store.set('sound', s.sound ? '1' : '0'); setSound(s.sound); }
    });
    const unwatch = watchSound(useGame.getState().sound);
    return () => {
      unwatch();
      el.removeEventListener('pointerdown', down);
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', up);
      el.removeEventListener('wheel', wheel);
      removeEventListener('keydown', keydown);
      removeEventListener('keyup', keyup);
      removeEventListener('blur', clearInput);
      unsub();
    };
  }, [area]);
}

function useTouch() {
  const [touch, setTouch] = useState(() => matchMedia('(pointer: coarse)').matches);
  useEffect(() => { const m = matchMedia('(pointer: coarse)'); const f = () => setTouch(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  return touch;
}

function Experience() {
  const t = useT();
  const area = useRef<HTMLDivElement>(null);
  const touch = useTouch();
  const { phase, panel, settingsOpen, onboarding, worldReady, set } = useGame();
  useControls(area);
  return (
    <div className={`app ${phase}${panel ? ' has-panel' : ''}${touch ? ' touch' : ''}`}>
      <button type="button" className="skip-link" onClick={() => set({ classic: true })}>{t.skipToContent}</button>
      <div className="stage" ref={area}><WorldBoundary><Suspense fallback={null}><World /></Suspense></WorldBoundary></div>
      <div className="shade" aria-hidden="true" />
      {phase === 'menu' && worldReady && <MainMenu />}
      {phase === 'play' && worldReady && <div className="hud-wrap" inert={!!panel || settingsOpen}><Hud touch={touch} /></div>}
      {phase === 'play' && onboarding && !panel && worldReady && <Onboarding touch={touch} />}
      <Loading />
      {phase === 'play' && <Panel />}
      {settingsOpen && <Settings touch={touch} />}
    </div>
  );
}

export function App() {
  const [webgl] = useState(hasWebGL);
  const classic = useGame((s) => s.classic);
  const error = useGame((s) => s.worldError);
  if (!webgl) return <ClassicView reason="no-webgl" />;
  if (error) return <ClassicView reason={error === 'context-lost' ? 'lost' : 'error'} />;
  if (classic) return <ClassicView reason="choice" />;
  return <Experience />;
}
