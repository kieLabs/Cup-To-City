'use client';

import { formatMoney } from '@/engine/save/SaveManager';
import {
  AREA_STAFF_CATALOG,
  AreaStaffDef,
  AreaStaffKey,
  getAreaStaffCost,
  getTotalAreaStaffIncome,
} from '@/engine/save/EmpireExpansionStore';
import { StaffHudSnapshot } from '@/engine/ai/AISystem';

interface HQStaffModalProps {
  open: boolean;
  cash: number;
  staff: StaffHudSnapshot;
  areaStaff: Record<AreaStaffKey, number>;
  unlockedIds: Set<string>;
  cityPassivePerSec: number;
  effectiveMultiplier: number;
  onHireShopServer: () => void;
  onHireCleaner: () => void;
  onHireAreaStaff: (def: AreaStaffDef) => void;
  onClose: () => void;
}

export default function HQStaffModal({
  open,
  cash,
  staff,
  areaStaff,
  unlockedIds,
  cityPassivePerSec,
  effectiveMultiplier,
  onHireShopServer,
  onHireCleaner,
  onHireAreaStaff,
  onClose,
}: HQStaffModalProps) {
  if (!open) return null;

  const staffBaseIncome = getTotalAreaStaffIncome(areaStaff);
  const totalLedgerPerSec = Math.round((cityPassivePerSec + staffBaseIncome) * effectiveMultiplier);
  const hqAccountants = areaStaff.z6_hq_accountant ?? 0;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm">
      <div className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-emerald-500/50 bg-slate-900/95 p-4 text-white shadow-2xl">
        {/* Header + HQ Accounting Summary */}
        <div className="mb-3 flex items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold tracking-wide text-emerald-400">
              BREW HEADQUARTERS — GLOBAL HR &amp; ACCOUNTS
            </h2>
            <p className="text-[11px] text-slate-400">
              Hire staff &amp; HR Managers for every city district from one place
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-700"
          >
            Close
          </button>
        </div>

        {/* Live HQ Accounting Ledger */}
        <div className="mb-4 grid grid-cols-3 gap-2 rounded-xl border border-slate-700 bg-slate-800/90 p-2.5 text-center">
          <div>
            <div className="text-[10px] font-bold text-slate-400">TOTAL LEDGER</div>
            <div className="text-sm font-black text-emerald-400">+{formatMoney(totalLedgerPerSec)}/s</div>
          </div>
          <div>
            <div className="text-[10px] font-bold text-slate-400">HQ ACCOUNTANTS</div>
            <div className="text-sm font-black text-amber-300">
              {hqAccountants}/4 (+{hqAccountants * 15}%)
            </div>
          </div>
          <div>
            <div className="text-[10px] font-bold text-slate-400">CASH BALANCE</div>
            <div className="text-sm font-black text-white">{formatMoney(cash)}</div>
          </div>
        </div>

        {/* Section 1: Core Shop Staff (Zone 1 & 2) */}
        <div className="mb-3">
          <div className="mb-1.5 text-[11px] font-extrabold tracking-wider text-sky-300">
            ZONE 1 &amp; 2 • TEA CART &amp; CORNER CAFE STAFF
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-800/85 p-3">
              <div>
                <div className="text-xs font-bold text-white">
                  Shop AI Server ({staff.servers}/4) &bull; White &amp; Red Uniform
                </div>
                <div className="text-[11px] text-emerald-300">Next Role: {staff.nextServerRoleLabel}</div>
              </div>
              <button
                onClick={onHireShopServer}
                disabled={staff.servers >= 4 || cash < staff.serverCost}
                className="shrink-0 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-extrabold text-slate-950 disabled:bg-slate-700 disabled:text-slate-400"
              >
                {staff.servers >= 4 ? 'MAX' : formatMoney(staff.serverCost)}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-800/85 p-3">
              <div>
                <div className="text-xs font-bold text-white">Table Cleaner ({staff.cleaners}/3)</div>
                <div className="text-[11px] text-slate-400">Clears dirty cups automatically to trash bin</div>
              </div>
              <button
                onClick={onHireCleaner}
                disabled={staff.cleaners >= 3 || cash < staff.cleanerCost}
                className="shrink-0 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-extrabold text-slate-950 disabled:bg-slate-700 disabled:text-slate-400"
              >
                {staff.cleaners >= 3 ? 'MAX' : formatMoney(staff.cleanerCost)}
              </button>
            </div>
          </div>
        </div>

        {/* Section 2: All City Districts + HR Managers + Brew HQ Accountants */}
        <div>
          <div className="mb-1.5 text-[11px] font-extrabold tracking-wider text-amber-300">
            CITY AREAS, HR MANAGERS &amp; BREW HQ STAFF
          </div>
          <div className="space-y-2">
            {AREA_STAFF_CATALOG.map((def) => {
              const count = areaStaff[def.key] ?? 0;
              const isMax = count >= def.maxCount;
              const areaReady = unlockedIds.has(def.requiresEntityId);
              const cost = getAreaStaffCost(def, count);
              const canHire = areaReady && !isMax && cash >= cost;

              return (
                <div
                  key={def.key}
                  className={`flex items-center justify-between gap-2 rounded-xl border p-3 ${
                    def.isManager
                      ? 'border-amber-500/40 bg-slate-800/95'
                      : 'border-slate-800 bg-slate-800/75'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {def.areaName}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-extrabold text-white">{def.roleTitle}</span>
                      <span className="rounded bg-slate-700 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                        {count}/{def.maxCount}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400">{def.description}</div>
                    <div className="mt-0.5 text-[11px] font-bold text-emerald-400">
                      +{formatMoney(def.incomePerSec)}/s per staff
                      {!areaReady && <span className="ml-2 text-rose-400">(Unlock area first)</span>}
                    </div>
                  </div>
                  <button
                    onClick={() => onHireAreaStaff(def)}
                    disabled={!canHire}
                    className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-extrabold ${
                      isMax
                        ? 'bg-slate-700 text-emerald-400'
                        : !areaReady
                          ? 'bg-slate-800 text-slate-500'
                          : canHire
                            ? def.isManager
                              ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                              : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                            : 'bg-slate-700 text-slate-400'
                    }`}
                  >
                    {isMax ? 'MAX' : !areaReady ? 'LOCKED' : formatMoney(cost)}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
