'use client';

import { MutableRefObject, useCallback, useEffect, useRef, useState } from 'react';

interface VirtualJoystickProps {
  inputRef: MutableRefObject<{ x: number; z: number }>;
  visible?: boolean;
}

const MAX_RADIUS = 52;
const DEADZONE = 8;

export default function VirtualJoystick({ inputRef, visible = true }: VirtualJoystickProps) {
  const [origin, setOrigin] = useState<{ x: number; y: number } | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const originRef = useRef<{ x: number; y: number } | null>(null);
  const pointerIdRef = useRef<number | null>(null);

  const forceReset = useCallback(() => {
    pointerIdRef.current = null;
    originRef.current = null;
    setOrigin(null);
    setKnob({ x: 0, y: 0 });
    inputRef.current.x = 0;
    inputRef.current.z = 0;
  }, [inputRef]);

  // Immediately stop hero if modal opens, map switches, or tab loses focus
  useEffect(() => {
    if (!visible) {
      forceReset();
    }
  }, [visible, forceReset]);

  useEffect(() => {
    const onGlobalRelease = () => {
      if (pointerIdRef.current !== null) forceReset();
    };
    window.addEventListener('pointerup', onGlobalRelease);
    window.addEventListener('pointercancel', onGlobalRelease);
    window.addEventListener('blur', onGlobalRelease);
    document.addEventListener('visibilitychange', onGlobalRelease);
    return () => {
      window.removeEventListener('pointerup', onGlobalRelease);
      window.removeEventListener('pointercancel', onGlobalRelease);
      window.removeEventListener('blur', onGlobalRelease);
      document.removeEventListener('visibilitychange', onGlobalRelease);
      forceReset();
    };
  }, [forceReset]);

  if (!visible) return null;

  const updateVector = (clientX: number, clientY: number) => {
    if (!originRef.current) return;
    const dx = clientX - originRef.current.x;
    const dy = clientY - originRef.current.y;
    const dist = Math.hypot(dx, dy);

    if (dist < DEADZONE) {
      setKnob({ x: dx, y: dy });
      inputRef.current.x = 0;
      inputRef.current.z = 0;
      return;
    }

    const clampedDist = Math.min(dist, MAX_RADIUS);
    const angle = Math.atan2(dy, dx);
    const kx = Math.cos(angle) * clampedDist;
    const ky = Math.sin(angle) * clampedDist;

    setKnob({ x: kx, y: ky });
    inputRef.current.x = kx / MAX_RADIUS;
    inputRef.current.z = ky / MAX_RADIUS;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== null) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors on synthetic events
    }
    pointerIdRef.current = e.pointerId;

    const pos = { x: e.clientX, y: e.clientY };
    originRef.current = pos;
    setOrigin(pos);
    setKnob({ x: 0, y: 0 });
    inputRef.current.x = 0;
    inputRef.current.z = 0;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    // If mouse button was released outside viewport, stop immediately
    if (e.pointerType === 'mouse' && e.buttons === 0) {
      forceReset();
      return;
    }
    updateVector(e.clientX, e.clientY);
  };

  const handleRelease = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    forceReset();
  };

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handleRelease}
      onPointerCancel={handleRelease}
      onLostPointerCapture={forceReset}
      className="fixed inset-0 z-10 touch-none"
      aria-label="Drag anywhere to move"
    >
      {origin && (
        <div
          style={{ left: origin.x - 52, top: origin.y - 52 }}
          className="pointer-events-none fixed flex h-26 w-26 items-center justify-center rounded-full border-2 border-white/55 bg-slate-900/30 shadow-xl backdrop-blur-[2px]"
        >
          <div className="h-14 w-14 rounded-full border border-dashed border-white/30" />
          <div
            style={{ transform: `translate3d(${knob.x}px, ${knob.y}px, 0)` }}
            className="absolute h-11 w-11 rounded-full border-2 border-white bg-emerald-400/90 shadow-lg"
          />
        </div>
      )}
    </div>
  );
}
