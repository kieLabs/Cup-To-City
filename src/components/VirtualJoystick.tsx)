'use client';

import { MutableRefObject, useRef, useState } from 'react';

interface VirtualJoystickProps {
  inputRef: MutableRefObject<{ x: number; z: number }>;
  visible?: boolean;
}

const MAX_RADIUS = 44;

export default function VirtualJoystick({ inputRef, visible = true }: VirtualJoystickProps) {
  const [active, setActive] = useState(false);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const centerRef = useRef({ x: 0, y: 0 });
  const pointerIdRef = useRef<number | null>(null);

  if (!visible) return null;

  const updateVector = (clientX: number, clientY: number) => {
    const dx = clientX - centerRef.current.x;
    const dy = clientY - centerRef.current.y;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(dist, MAX_RADIUS);
    const angle = Math.atan2(dy, dx);

    const kx = Math.cos(angle) * clampedDist;
    const ky = Math.sin(angle) * clampedDist;

    setKnob({ x: kx, y: ky });
    inputRef.current.x = kx / MAX_RADIUS;
    inputRef.current.z = ky / MAX_RADIUS;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    pointerIdRef.current = e.pointerId;

    const rect = e.currentTarget.getBoundingClientRect();
    centerRef.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };

    setActive(true);
    updateVector(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateVector(e.clientX, e.clientY);
  };

  const resetJoystick = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    pointerIdRef.current = null;
    setActive(false);
    setKnob({ x: 0, y: 0 });
    inputRef.current.x = 0;
    inputRef.current.z = 0;
  };

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={resetJoystick}
      onPointerCancel={resetJoystick}
      className="fixed bottom-16 left-6 z-20 flex h-32 w-32 touch-none items-center justify-center rounded-full border-2 border-white/40 bg-slate-900/35 shadow-xl backdrop-blur-sm md:bottom-20 md:left-8"
      aria-label="Movement Joystick"
    >
      {/* Subtle direction guides */}
      <div className="pointer-events-none h-16 w-16 rounded-full border border-dashed border-white/25" />

      {/* Movable thumb knob */}
      <div
        style={{ transform: `translate3d(${knob.x}px, ${knob.y}px, 0)` }}
        className={`pointer-events-none absolute h-14 w-14 rounded-full border-2 border-white shadow-lg transition-colors ${
          active ? 'bg-emerald-400' : 'bg-emerald-500/85'
        }`}
      />
    </div>
  );
}
