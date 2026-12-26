'use client';

import { formatMoney } from '@/engine/save/SaveManager';
import { DAILY_MISSIONS, MissionDef, MissionStats } from '@/engine/save/EmpireExpansionStore';

interface MissionsModalProps {
  open: boolean;
  stats: MissionStats;
  claimedIds: string[];
  stars: number;
  onClaim: (mission: MissionDef) => void;
  onClose: () => void;
}

export default function MissionsModal({
  open,
  stats,
  claimedIds,
  stars,
  onClaim,
  onClose,
}: MissionsModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm">
      <div className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-2xl border border-amber-400/50 bg-slate-900/95 p-4 text-white shadow-2xl">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-base font-extrabold tracking-wide text-amber-300">
              DAILY MISSIONS &amp; STARS
            </h2>
            <p className="text-xs text-slate-400">
              Achievement Stars: <span className="font-black text-amber-300">★ {stars}</span>
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-700"
          >
            Close
          </button>
        </div>

        <div className="space-y-2.5">
          {DAILY_MISSIONS.map((m) => {
            const current = Math.min(m.target, Math.floor(stats[m.statKey] ?? 0));
            const pct = Math.round((current / m.target) * 100);
            const claimed = claimedIds.includes(m.id);
            const ready = !claimed && current >= m.target;

            return (
              <div
                key={m.id}
                className="rounded-xl border border-slate-800 bg-slate-800/85 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-extrabold text-white">{m.title}</div>
                    <div className="mt-0.5 text-[11px] font-semibold text-slate-300">
                      Progress: {current.toLocaleString()} / {m.target.toLocaleString()} &bull;{' '}
                      <span className="text-emerald-300">+{formatMoney(m.cashReward)}</span> &bull;{' '}
                      <span className="text-amber-300">+{m.starReward}★</span>
                    </div>
                  </div>
                  <button
                    onClick={() => onClaim(m)}
                    disabled={!ready}
                    className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-extrabold ${
                      claimed
                        ? 'bg-slate-700 text-emerald-400'
                        : ready
                          ? 'animate-pulse bg-amber-400 text-slate-950 shadow hover:bg-amber-300'
                          : 'bg-slate-700 text-slate-400'
                    }`}
                  >
                    {claimed ? 'CLAIMED' : ready ? 'CLAIM' : `${pct}%`}
                  </button>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-700">
                  <div
                    style={{ width: `${pct}%` }}
                    className={`h-full rounded-full transition-all ${
                      claimed ? 'bg-emerald-500' : ready ? 'bg-amber-400' : 'bg-sky-400'
                    }`}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
