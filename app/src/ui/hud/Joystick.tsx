import { useRef } from 'react';
import { input } from '../../game/controls/input';
import { useT } from '../../i18n/strings';

const R = 48;

export function Joystick() {
  const t = useT();
  const knob = useRef<HTMLDivElement>(null);
  const id = useRef<number | null>(null);
  const origin = useRef({ x: 0, y: 0 });
  const set = (x: number, y: number) => {
    const l = Math.hypot(x, y);
    if (l > R) { x *= R / l; y *= R / l; }
    if (knob.current) knob.current.style.transform = `translate(${x}px, ${y}px)`;
    input.stick.x = x / R;
    input.stick.y = -y / R;
  };
  const end = () => { id.current = null; set(0, 0); };
  return (
    <div className="stick" role="group" aria-label={t.joystick}
      onPointerDown={(e) => {
        id.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        const r = e.currentTarget.getBoundingClientRect();
        origin.current = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
        set(e.clientX - origin.current.x, e.clientY - origin.current.y);
      }}
      onPointerMove={(e) => { if (e.pointerId === id.current) set(e.clientX - origin.current.x, e.clientY - origin.current.y); }}
      onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}>
      <div ref={knob} className="knob" />
    </div>
  );
}
