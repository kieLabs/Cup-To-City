'use client';

import {
  formatMoney,
  getUpgradeCost,
  UPGRADE_LIST,
  UpgradeId,
  UpgradeLevels,
} from '@/engine/save/SaveManager';
import {
  getTableLaneCapacity,
  getTableSpaceCost,
  SCOOTER_COST,
} from '@/engine/save/EmpireExpansionStore';

interface UpgradeModalProps {
  open: boolean;
  cash: number;
  levels: UpgradeLevels;
  tableSpaceLevel: number;
  scooterOwned: boolean;
  scooterActive: boolean;
  lastSavedText: string;
  onBuyUpgrade: (id: UpgradeId) => void;
  onBuyTableSpace: () => void;
  onBuyOrToggleScooter: () => void;
  onSaveNow: () => void;
  onClose: () => void;
}

export default function UpgradeModal({
  open,
  cash,
  levels,
  tableSpaceLevel,
  scooterOwned,
  scooterActive,
  lastSavedText,
  onBuyUpgrade,
  onBuyTableSpace,
  onBuyOrToggleScooter,
  onSaveNow,
  onClose,
}: UpgradeModalProps) {
  if (!open) return null;

  const tableMax = tableSpaceLevel >= 10;
  const tableCost = getTableSpaceCost(tableSpaceLevel);
  const canAffordTable = !tableMax && cash >= tableCost;
  const canBuyScooter = scooterOwned || cash >= SCOOTER_COST;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm">
      <div className="max-h-[88vh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900/95 p-4 text-white shadow-2xl">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-base font-extrabold tracking-wide text-emerald-400">
              PLAYER &amp; TABLE UPGRADES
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

        <div className="space-y-2.5">
          {/* Counter Table Space Expansion */}
          <div className="rounded-xl border border-teal-500/40 bg-slate-800/90 p-3">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-teal-300">Counter Table Space</span>
                  <span className="rounded-md bg-slate-700 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                    Lv.{tableSpaceLevel}/10
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">
                  Stack more Tea, Iced Tea &amp; Burgers per lane on counter tables
                </p>
                <div className="mt-1 text-xs font-semibold text-emerald-300">
                  {getTableLaneCapacity(tableSpaceLevel)} / lane
                  {!tableMax && (
                    <span className="text-slate-400">
                      {' '}
                      &rarr; <span className="text-amber-300">{getTableLaneCapacity(tableSpaceLevel + 1)} / lane</span>
                    </span>
                  )}
                </div>
              </div>
              <button
                onClick={onBuyTableSpace}
                disabled={!canAffordTable}
                className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-extrabold transition ${
                  tableMax
                    ? 'bg-slate-700 text-emerald-400'
                    : canAffordTable
                      ? 'bg-teal-400 text-slate-950 shadow hover:bg-teal-300'
                      : 'bg-slate-700 text-slate-400'
                }`}
              >
                {tableMax ? 'MAXED' : formatMoney(tableCost)}
              </button>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-700">
              <div
                style={{ width: `${tableSpaceLevel * 10}%` }}
                className="h-full rounded-full bg-teal-400 transition-all duration-300"
              />
            </div>
          </div>

          {/* Electric Brew Scooter */}
          <div className="rounded-xl border border-amber-500/40 bg-slate-800/90 p-3">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-amber-300">Electric Brew Scooter</div>
                <p className="text-[11px] text-slate-400">
                  2.1x speed + wider cash magnet across Downtown &amp; Waterfront
                </p>
              </div>
              <button
                onClick={onBuyOrToggleScooter}
                disabled={!canBuyScooter}
                className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-extrabold transition ${
                  scooterOwned
                    ? scooterActive
                      ? 'bg-rose-500 text-white hover:bg-rose-400'
                      : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                    : canBuyScooter
                      ? 'bg-amber-400 text-slate-950 shadow hover:bg-amber-300'
                      : 'bg-slate-700 text-slate-400'
                }`}
              >
                {scooterOwned ? (scooterActive ? 'Park Scooter' : 'Ride Scooter') : formatMoney(SCOOTER_COST)}
              </button>
            </div>
          </div>

          {/* Core 4 Player Upgrades */}
          {UPGRADE_LIST.map((cfg) => {
            const lv = levels[cfg.id];
            const isMax = lv >= cfg.maxLevel;
            const cost = getUpgradeCost(cfg.id, lv);
            const canAfford = !isMax && cash >= cost;
            const pct = Math.round((lv / cfg.maxLevel) * 100);

            return (
              <div key={cfg.id} className="rounded-xl border border-slate-800 bg-slate-800/80 p-3">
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
