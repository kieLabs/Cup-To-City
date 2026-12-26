'use client';

import { useEffect, useRef } from 'react';
import { CITY_ROADS } from '@/data/cities/city1-brew-city';
import { MiniMapActor } from '@/engine/ai/AISystem';

export interface MiniMapEntity {
  x: number;
  z: number;
  w: number;
  d: number;
  unlocked: boolean;
}

export interface MiniMapSnapshot {
  playerX: number;
  playerZ: number;
  playerRotY: number;
  entities: MiniMapEntity[];
  actors: MiniMapActor[];
  nextGoal: { x: number; z: number } | null;
}

interface MiniMapProps {
  getSnapshot: () => MiniMapSnapshot | null;
  onExpandMap: () => void;
}

export default function MiniMap({ getSnapshot, onExpandMap }: MiniMapProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let rafId = 0;
    let lastDraw = 0;

    const draw = (now: number) => {
      rafId = requestAnimationFrame(draw);
      if (now - lastDraw < 65) return; // ~15 FPS for crisp map with zero CPU overhead
      lastDraw = now;

      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const snap = getSnapshot();
      if (!snap) return;

      const size = canvas.width;
      const half = size / 2;
      const scale = 1.65; // Pixels per meter around player

      const toScreenX = (wx: number) => half + (wx - snap.playerX) * scale;
      const toScreenY = (wz: number) => half + (wz - snap.playerZ) * scale;

      // Background grass
      ctx.fillStyle = '#14532D';
      ctx.fillRect(0, 0, size, size);

      // Waterfront ocean north of Z = -175
      const oceanBottomY = toScreenY(-175);
      if (oceanBottomY > 0) {
        ctx.fillStyle = '#0284C7';
        ctx.fillRect(0, 0, size, Math.min(size, oceanBottomY));
      }

      // Roads
      ctx.fillStyle = '#334155';
      CITY_ROADS.forEach((r) => {
        const rx = toScreenX(r.x - r.width / 2);
        const ry = toScreenY(r.z - r.depth / 2);
        ctx.fillRect(rx, ry, r.width * scale, r.depth * scale);
      });

      // Buildings (Unlocked = Emerald, Locked = Slate)
      snap.entities.forEach((e) => {
        const bx = toScreenX(e.x - e.w / 2);
        const by = toScreenY(e.z - e.d / 2);
        const bw = Math.max(4, e.w * scale);
        const bd = Math.max(4, e.d * scale);
        if (bx + bw < 0 || bx > size || by + bd < 0 || by > size) return;

        ctx.fillStyle = e.unlocked ? '#22C55E' : 'rgba(148, 163, 184, 0.72)';
        ctx.fillRect(bx, by, bw, bd);
        ctx.strokeStyle = e.unlocked ? '#DCFCE7' : '#475569';
        ctx.lineWidth = 1;
        ctx.strokeRect(bx, by, bw, bd);
      });

      // Customers & AI Staff
      snap.actors.forEach((a) => {
        const ax = toScreenX(a.x);
        const ay = toScreenY(a.z);
        if (ax < -4 || ax > size + 4 || ay < -4 || ay > size + 4) return;

        ctx.beginPath();
        ctx.arc(ax, ay, a.kind === 'vip' ? 3.2 : 2.3, 0, Math.PI * 2);
        ctx.fillStyle =
          a.kind === 'server'
            ? '#38BDF8'
            : a.kind === 'cleaner'
              ? '#F59E0B'
              : a.kind === 'vip'
                ? '#FEF08A'
                : '#FB7185';
        ctx.fill();
      });

      // Next Goal Pulsing Marker (clamped to radar edge if far away)
      if (snap.nextGoal) {
        const rawX = toScreenX(snap.nextGoal.x);
        const rawY = toScreenY(snap.nextGoal.z);
        const gx = Math.max(10, Math.min(size - 10, rawX));
        const gy = Math.max(10, Math.min(size - 10, rawY));
        const pulse = 4.5 + Math.sin(now * 0.008) * 1.8;

        ctx.beginPath();
        ctx.arc(gx, gy, pulse, 0, Math.PI * 2);
        ctx.strokeStyle = '#FBBF24';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(gx, gy, 3.2, 0, Math.PI * 2);
        ctx.fillStyle = '#EF4444';
        ctx.fill();
      }

      // Player Marker at Center
      ctx.save();
      ctx.translate(half, half);
      ctx.rotate(-snap.playerRotY + Math.PI);
      ctx.beginPath();
      ctx.moveTo(0, -6.5);
      ctx.lineTo(4.8, 5);
      ctx.lineTo(0, 2.5);
      ctx.lineTo(-4.8, 5);
      ctx.closePath();
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [getSnapshot]);

  return (
    <button
      onClick={onExpandMap}
      title="Tap to open full City Map"
      className="fixed right-3 bottom-3 z-20 overflow-hidden rounded-2xl border-2 border-white/65 bg-slate-950/90 shadow-2xl transition hover:scale-105 active:scale-95"
    >
      <canvas ref={canvasRef} width={132} height={132} className="block h-[120px] w-[120px] sm:h-[132px] sm:w-[132px]" />
      <div className="absolute top-1 left-1 rounded bg-slate-900/80 px-1.5 py-0.5 text-[9px] font-extrabold tracking-wider text-emerald-300">
        LIVE MAP
      </div>
      <div className="absolute right-1 bottom-1 rounded bg-slate-900/80 px-1.5 py-0.5 text-[9px] font-bold text-amber-300">
        TAP
      </div>
    </button>
  );
}
