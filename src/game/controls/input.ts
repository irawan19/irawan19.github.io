/** Raw input state, read once per frame by the player and the camera. */
export const input = {
  keys: new Set<string>(),
  /** Virtual joystick, each axis -1..1, y positive is forward. */
  stick: { x: 0, y: 0 },
  /** Accumulated camera drag, in pixels, since the last frame. */
  look: { x: 0, y: 0 },
  zoom: 0,
  lastLook: 0,
};

const MOVE: Record<string, [number, number]> = {
  KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
};
export const isMoveKey = (code: string) => code in MOVE;

/** Movement request relative to the camera: x right, y forward, length 0..1. */
export function readMove(): { x: number; y: number; run: boolean } {
  let x = input.stick.x;
  let y = input.stick.y;
  let run = Math.hypot(x, y) > 0.86;
  for (const k of input.keys) {
    const m = MOVE[k];
    if (m) { x += m[0]; y += m[1]; }
  }
  if (input.keys.has('ShiftLeft') || input.keys.has('ShiftRight')) run = true;
  const l = Math.hypot(x, y);
  if (l > 1) { x /= l; y /= l; }
  return { x, y, run };
}

export function clearInput() {
  input.keys.clear();
  input.stick.x = input.stick.y = 0;
}
