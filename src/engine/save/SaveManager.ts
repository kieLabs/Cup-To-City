export type UpgradeId = 'moveSpeed' | 'stackLimit' | 'brewSpeed' | 'cashMultiplier';

export type UpgradeLevels = Record<UpgradeId, number>;

export interface UpgradeConfig {
  id: UpgradeId;
  name: string;
  description: string;
  maxLevel: number;
  baseCost: number;
  costMultiplier: number;
  formatValue: (level: number) => string;
}

export interface SaveDataV1 {
  saveVersion: number;
  savedAt: number;
  cash: number;
  unlockedIds: string[];
  padPaid: Record<string, number>;
  servers: number;
  cleaners: number;
  upgrades: UpgradeLevels;
}

export const SAVE_STORAGE_KEY = 'brew_empire_save_v1';
export const CURRENT_SAVE_VERSION = 1;

export const DEFAULT_UPGRADES: UpgradeLevels = {
  moveSpeed: 0,
  stackLimit: 0,
  brewSpeed: 0,
  cashMultiplier: 0,
};

export const UPGRADE_LIST: UpgradeConfig[] = [
  {
    id: 'moveSpeed',
    name: 'Move Speed',
    description: 'Walk faster across shops and city avenues',
    maxLevel: 10,
    baseCost: 80,
    costMultiplier: 1.65,
    formatValue: (lv) => `${(9.5 + lv * 1.1).toFixed(1)} m/s`,
  },
  {
    id: 'stackLimit',
    name: 'Stack Limit',
    description: 'Carry taller stacks of tea cups at once',
    maxLevel: 10,
    baseCost: 100,
    costMultiplier: 1.75,
    formatValue: (lv) => `${6 + lv * 2} Cups`,
  },
  {
    id: 'brewSpeed',
    name: 'Brew Speed',
    description: 'Fill your tray faster at every brew station',
    maxLevel: 10,
    baseCost: 120,
    costMultiplier: 1.7,
    formatValue: (lv) => `${(1 + lv * 0.25).toFixed(2)}x`,
  },
  {
    id: 'cashMultiplier',
    name: 'Cash Multiplier',
    description: 'Boost earnings from serving, tips, and city rent',
    maxLevel: 10,
    baseCost: 200,
    costMultiplier: 1.85,
    formatValue: (lv) => `${(1 + lv * 0.25).toFixed(2)}x`,
  },
];

export function getUpgradeCost(id: UpgradeId, currentLevel: number): number {
  const cfg = UPGRADE_LIST.find((u) => u.id === id)!;
  return Math.round(cfg.baseCost * Math.pow(cfg.costMultiplier, currentLevel));
}

export function computePlayerStats(levels: UpgradeLevels) {
  return {
    moveSpeed: 9.5 + levels.moveSpeed * 1.1,
    maxStack: 6 + levels.stackLimit * 2,
    brewInterval: Math.max(0.08, 0.36 / (1 + levels.brewSpeed * 0.25)),
    cashMultiplier: 1 + levels.cashMultiplier * 0.25,
  };
}

export function formatMoney(amount: number): string {
  if (amount >= 1_000_000) return `$${(amount / 1_000_000).toFixed(2)}M`;
  if (amount >= 10_000) return `$${(amount / 1_000).toFixed(1)}K`;
  return `$${Math.floor(amount).toLocaleString()}`;
}

function clampLevel(val: unknown): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? Math.floor(val) : 0;
  return Math.max(0, Math.min(10, n));
}

// Safely migrates any older or partial save object into the current schema
export function migrateSave(raw: unknown): SaveDataV1 | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  const rawUpgrades = (obj.upgrades && typeof obj.upgrades === 'object'
    ? obj.upgrades
    : {}) as Record<string, unknown>;

  const padPaid: Record<string, number> = {};
  if (obj.padPaid && typeof obj.padPaid === 'object') {
    for (const [k, v] of Object.entries(obj.padPaid as Record<string, unknown>)) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
        padPaid[k] = Math.floor(v);
      }
    }
  }

  const unlockedIds = Array.isArray(obj.unlockedIds)
    ? obj.unlockedIds.filter((id): id is string => typeof id === 'string')
    : [];

  return {
    saveVersion: CURRENT_SAVE_VERSION,
    savedAt: typeof obj.savedAt === 'number' ? obj.savedAt : Date.now(),
    cash: typeof obj.cash === 'number' && Number.isFinite(obj.cash) ? Math.max(0, Math.floor(obj.cash)) : 50,
    unlockedIds,
    padPaid,
    servers: typeof obj.servers === 'number' ? Math.max(0, Math.min(4, Math.floor(obj.servers))) : 0,
    cleaners: typeof obj.cleaners === 'number' ? Math.max(0, Math.min(3, Math.floor(obj.cleaners))) : 0,
    upgrades: {
      moveSpeed: clampLevel(rawUpgrades.moveSpeed),
      stackLimit: clampLevel(rawUpgrades.stackLimit),
      brewSpeed: clampLevel(rawUpgrades.brewSpeed),
      cashMultiplier: clampLevel(rawUpgrades.cashMultiplier),
    },
  };
}

export function loadSave(): SaveDataV1 | null {
  if (typeof window === 'undefined') return null;
  try {
    const rawText = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!rawText) return null;
    const parsed: unknown = JSON.parse(rawText);
    return migrateSave(parsed);
  } catch {
    return null;
  }
}

export function writeSave(data: SaveDataV1): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function clearSave(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(SAVE_STORAGE_KEY);
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}
