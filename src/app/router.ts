import { destinations, type DestinationId } from '../data/destinations';
import { getProject } from '../data/projects';
import { useGame } from '../stores/useGame';

/** Hash links, so any panel or project can be shared: /#/career, /#/projects/smartkantin */
const LEGACY: Record<string, DestinationId> = { about: 'profile', resume: 'career', portfolio: 'projects', services: 'profile', contact: 'contact' };

function parse(hash: string): { id: DestinationId; project: string | null } | null {
  const h = hash.replace(/^#\/?/, '');
  if (LEGACY[h]) return { id: LEGACY[h], project: null };
  const [id, project] = h.split('/');
  const d = destinations.find((x) => x.id === id);
  return d ? { id: d.id, project: project && getProject(project) ? project : null } : null;
}

export function startRouter() {
  const apply = () => {
    const r = parse(location.hash);
    const s = useGame.getState();
    if (!r) { if (s.panel) s.closePanel(); return; }
    if (s.panel === r.id && s.projectId === r.project) return;
    if (s.phase === 'menu') s.set({ phase: 'play' });
    s.openPanel(r.id, r.project);
  };
  apply();
  addEventListener('hashchange', apply);
  useGame.subscribe((s, prev) => {
    if (s.panel === prev.panel && s.projectId === prev.projectId) return;
    if (s.classic) return;
    const h = s.panel ? `#/${s.panel}${s.projectId ? `/${s.projectId}` : ''}` : '';
    if (h !== location.hash) history[prev.panel && s.panel ? 'replaceState' : 'pushState'](null, '', h || location.pathname + location.search);
  });
}
