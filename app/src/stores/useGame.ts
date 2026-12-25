import { create } from 'zustand';
import type { DestinationId } from '../data/destinations';

export type Phase = 'menu' | 'play';
export type Quality = 'low' | 'medium' | 'high';
export type Lang = 'en' | 'id';
/** What to do when an automatic walk ends. */
export interface WalkTarget { x: number; z: number; id?: DestinationId; open: boolean; key: number }

export const store = {
  get: (k: string) => { try { return localStorage.getItem(`irawan.${k}`); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(`irawan.${k}`, v); } catch { /* storage unavailable */ } },
};

export function detectQuality(): Quality {
  const nav = navigator as Navigator & { deviceMemory?: number };
  const touch = matchMedia('(pointer: coarse)').matches;
  const memory = nav.deviceMemory ?? 8;
  const cores = nav.hardwareConcurrency ?? 4;
  if (memory <= 3 || cores <= 3) return 'low';
  if (touch || memory <= 4 || cores <= 4) return 'medium';
  return 'high';
}

const savedQuality = store.get('quality') as Quality | null;
const savedLang = store.get('lang') as Lang | null;

interface GameState {
  phase: Phase;
  panel: DestinationId | null;
  projectId: string | null;
  /** Tech name preselected in the project search, set from the Skill Lab. */
  projectQuery: string;
  nearby: DestinationId | null;
  location: string;
  walkTarget: WalkTarget | null;
  onboarding: boolean;
  settingsOpen: boolean;
  classic: boolean;
  worldReady: boolean;
  worldError: string | null;
  progress: number;
  progressLabel: 'engine' | 'character' | 'city' | 'ready';
  quality: Quality;
  autoQuality: boolean;
  sound: boolean;
  lang: Lang;
  reducedMotion: boolean;
  interactKey: number;

  start: () => void;
  toMenu: () => void;
  openPanel: (id: DestinationId, projectId?: string | null) => void;
  closePanel: () => void;
  openProject: (id: string | null) => void;
  setProjectQuery: (q: string) => void;
  walkTo: (id: DestinationId, open: boolean) => void;
  walkToPoint: (x: number, z: number) => void;
  cancelWalk: () => void;
  finishOnboarding: () => void;
  setQuality: (q: Quality, auto?: boolean) => void;
  setLang: (l: Lang) => void;
  set: (s: Partial<GameState>) => void;
}

let walkKey = 0;
export const useGame = create<GameState>()((set, get) => ({
  phase: 'menu',
  panel: null,
  projectId: null,
  projectQuery: '',
  nearby: null,
  location: 'overlook',
  walkTarget: null,
  onboarding: false,
  settingsOpen: false,
  classic: false,
  worldReady: false,
  worldError: null,
  progress: 0,
  progressLabel: 'engine',
  quality: savedQuality ?? detectQuality(),
  autoQuality: !savedQuality,
  sound: store.get('sound') !== '0',
  lang: savedLang ?? (navigator.language?.toLowerCase().startsWith('id') ? 'id' : 'en'),
  reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
  interactKey: 0,

  start: () => set({ phase: 'play', panel: null, onboarding: !store.get('onboarded') }),
  toMenu: () => set({ phase: 'menu', panel: null, settingsOpen: false, walkTarget: null, onboarding: false }),
  openPanel: (id, projectId = null) => set((s) => ({ panel: id, projectId, settingsOpen: false, onboarding: false, walkTarget: null, interactKey: s.interactKey + 1 })),
  closePanel: () => set({ panel: null, projectId: null, projectQuery: '' }),
  openProject: (projectId) => set({ projectId }),
  setProjectQuery: (projectQuery) => set({ projectQuery }),
  walkTo: (id, open) => {
    if (get().phase === 'menu') get().start();
    store.set('onboarded', '1');
    set({ panel: null, projectId: null, onboarding: false, settingsOpen: false, walkTarget: { x: NaN, z: NaN, id, open, key: ++walkKey } });
  },
  walkToPoint: (x, z) => set({ walkTarget: { x, z, open: false, key: ++walkKey }, panel: null }),
  cancelWalk: () => { if (get().walkTarget) set({ walkTarget: null }); },
  finishOnboarding: () => { store.set('onboarded', '1'); set({ onboarding: false }); },
  setQuality: (quality, auto = false) => { if (!auto) store.set('quality', quality); set({ quality, autoQuality: auto }); },
  setLang: (lang) => { store.set('lang', lang); document.documentElement.lang = lang; set({ lang }); },
  set: (s) => set(s),
}));

/** Per-frame values that must not trigger React renders. */
export const live = {
  x: 0, y: 0, z: 0, heading: Math.PI, speed: 0,
  camYaw: 0,
  time: 0,
  /** Automatic-walk route, drawn on the minimap. */
  route: [] as (readonly [number, number])[],
};
