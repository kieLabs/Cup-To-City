'use client';

import {
  formatMoney,
  getUpgradeCost,
  UPGRADE_LIST,
  UpgradeId,
  UpgradeLevels,
} from '@/engine/save/SaveManager';

interface UpgradeModalProps {
  open: boolean;
  cash: number;
  levels: UpgradeLevels;
  lastSavedText: string;
  onBuyUpgrade: (id: UpgradeId) => void;
  onSaveNow: () => void;
  onClose: () => void;
}

export default function UpgradeModal({
  open,
  cash,
  levels,
  lastSavedText,
  onBuyUpgrade,
  onSaveNow,
  onClose,
}: UpgradeModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900/95 p-5 text-white shadow-2xl">
        {/* Header */}
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-extrabold tracking-wide text-emerald-400">
              PLAYER UPGRADES
            </h2>
            <p className="text-xs text-slate-400">
              Balance: <span className="font-bold text-emerald-300">{formatMoney(cash)}</span>
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-700"
          >
            Close
          </button>
        </div>

        {/* Upgrade Cards */}
        <div className="space-y-3">
          {UPGRADE_LIST.map((cfg) => {
            const lv = levels[cfg.id];
            const isMax = lv >= cfg.maxLevel;
            const cost = getUpgradeCost(cfg.id, lv);
            const canAfford = !isMax && cash >= cost;
            const pct = Math.round((lv / cfg.maxLevel) * 100);

            return (
              <div
                key={cfg.id}
                className="rounded-xl border border-slate-800 bg-slate-800/80 p-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-white">{cfg.name}</span>
                      <span className="rounded-md bg-slate-700 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                        Lv.{lv}/{cfg.maxLevel}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400">{cfg.description}</p>
                    <div className="mt-1 text-xs font-semibold text-emerald-300">
                      {cfg.formatValue(lv)}
                      {!isMax && (
                        <span className="text-slate-400">
                          {' '}
                          &rarr; <span className="text-amber-300">{cfg.formatValue(lv + 1)}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    onClick={() => onBuyUpgrade(cfg.id)}
                    disabled={!canAfford}
                    className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-extrabold transition ${
                      isMax
                        ? 'bg-slate-700 text-emerald-400'
                        : canAfford
                          ? 'bg-emerald-500 text-slate-950 shadow hover:bg-emerald-400'
                          : 'bg-slate-700 text-slate-400'
                    }`}
                  >
                    {isMax ? 'MAXED' : formatMoney(cost)}
                  </button>
                </div>

                {/* Progress Bar */}
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-700">
                  <div
                    style={{ width: `${pct}%` }}
                    className="h-full rounded-full bg-emerald-400 transition-all duration-300"
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Save Status Footer */}
        <div className="mt-4 flex items-center justify-between border-t border-slate-800 pt-3 text-[11px] text-slate-400">
          <span>Auto-Save v1 &bull; {lastSavedText}</span>
          <button
            onClick={onSaveNow}
            className="rounded-lg bg-slate-800 px-2.5 py-1 font-bold text-emerald-300 hover:bg-slate-700"
          >
            Save Now
          </button>
        </div>
      </div>
    </div>
  );
}
