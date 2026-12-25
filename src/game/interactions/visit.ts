import type { DestinationId } from '../../data/destinations';
import { useGame } from '../../stores/useGame';

/** DOM nodes of the floating building labels. The HUD registers them, the 3D scene moves them. */
export const labelNodes = new Map<string, HTMLElement>();

/** Walk to the entrance and open, or open straight away when already there. */
export function visit(id: DestinationId) {
  const s = useGame.getState();
  if (s.phase !== 'play' || s.panel) return;
  if (s.nearby === id) s.openPanel(id);
  else s.walkTo(id, true);
}
