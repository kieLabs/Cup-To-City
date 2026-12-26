import { CityThemeId } from '@/data/cities/city1-brew-city';

export type UpgradeId = 'moveSpeed' | 'stackLimit' | 'brewSpeed' | 'cashMultiplier' | 'tableSpace';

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

export interface MissionProgress {
  cupsServed: number;
  tablesCleaned: number;
  buildingsBought: number;
  staffHired: number;
  claimedIds: string[];
  stars: number;
}

export interface MissionDef {
  id: string;
  title: string;
  metric: 'cupsServed' | 'tablesCleaned' | 'buildingsBought' | 'staffHired';
  target: number;
  cashReward: number;
  starReward: number;
}

export interface SaveDataV2 {
  saveVersion: number;
  savedAt: number;
  cash: number;
  unlockedIds: string[];
  padPaid: Record<string, number>;
  servers: number;
  cleaners: number;
  hqAccountants: number;
  areaStaffIds: string[];
  scooterUnlocked: boolean;
  prestigeLevel: number;
  activeCity: CityThemeId;
  upgrades: UpgradeLevels;
  missions: MissionProgress;
}

export const SAVE_STORAGE_KEY = 'brew_empire_save_v1';
export const CURRENT_SAVE_VERSION = 2;
export const SCOOTER_COST = 800;

export const DEFAULT_UPGRADES: UpgradeLevels = {
  moveSpeed: 0,
  stackLimit: 0,
  brewSpeed: 0,
  cashMultiplier: 0,
  tableSpace: 0,
};

export const DEFAULT_MISSIONS: MissionProgress = {
  cupsServed: 0,
  tablesCleaned: 0,
  buildingsBought: 0,
  staffHired: 0,
  claimedIds: [],
  stars: 0,
};

export const UPGRADE_LIST: UpgradeConfig[] = [
  {
    id: 'tableSpace',
    name: 'Table Space',
    description: 'Expand counter lanes to stack more Tea, Iced Tea & Burgers',
    maxLevel: 10,
    baseCost: 90,
    costMultiplier: 1.75,
    formatValue: (lv) => `${6 + lv * 2} / Lane`,
  },
  {
    id: 'moveSpeed',
    name: 'Move Speed',
    description: 'Walk faster across shops and city avenues',
    maxLevel: 10,
    baseCost: 80,
    costMultiplier: 1.68,
    formatValue: (lv) => `${(9.5 + lv * 1.1).toFixed(1)} m/s`,
  },
  {
    id: 'stackLimit',
    name: 'Tray Stack Limit',
    description: 'Carry taller stacks in your hands at once',
    maxLevel: 10,
    baseCost: 110,
    costMultiplier: 1.78,
    formatValue: (lv) => `${6 + lv * 2} Items`,
  },
  {
    id: 'brewSpeed',
    name: 'Brew Speed',
    description: 'Fill your tray faster at every drink & burger machine',
    maxLevel: 10,
    baseCost: 130,
    costMultiplier: 1.72,
    formatValue: (lv) => `${(1 + lv * 0.25).toFixed(2)}x`,
  },
  {
    id: 'cashMultiplier',
    name: 'Cash Multiplier',
    description: 'Boost earnings from serving, tips, and city rent',
    maxLevel: 10,
    baseCost: 220,
    costMultiplier: 1.9,
    formatValue: (lv) => `${(1 + lv * 0.3).toFixed(2)}x`,
  },
];

export const MISSION_LIST: MissionDef[] = [
  { id: 'm_serve_15', title: 'Serve 15 Orders', metric: 'cupsServed', target: 15, cashReward: 250, starReward: 1 },
  { id: 'm_clean_5', title: 'Clean 5 Messy Tables', metric: 'tablesCleaned', target: 5, cashReward: 350, starReward: 1 },
  { id: 'm_build_4', title: 'Unlock 4 Upgrades/Areas', metric: 'buildingsBought', target: 4, cashReward: 1200, starReward: 2 },
  { id: 'm_hire_3', title: 'Hire 3 AI Staff', metric: 'staffHired', target: 3, cashReward: 1500, starReward: 2 },
  { id: 'm_serve_80', title: 'Serve 80 Total Orders', metric: 'cupsServed', target: 80, cashReward: 6000, starReward: 3 },
  { id: 'm_build_12', title: 'Own 12 City Properties', metric: 'buildingsBought', target: 12, cashReward: 45000, starReward: 4 },
  { id: 'm_hire_8', title: 'Build Team of 8 Staff', metric: 'staffHired', target: 8, cashReward: 35000, starReward: 4 },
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
    cashMultiplier: 1 + levels.cashMultiplier * 0.3,
    maxTableStack: 6 + levels.tableSpace * 2,
  };
}

export function formatMoney(amount: number): string {
  if (amount >= 1_000_000_000) return `$${(amount / 1_000_000_000).toFixed(2)}B`;
  if (amount >= 1_000_000) return `$${(amount / 1_000_000).toFixed(2)}M`;
  if (amount >= 10_000) return `$${(amount / 1_000).toFixed(1)}K`;
  return `$${Math.floor(amount).toLocaleString()}`;
}

export function calculateOfflineEarnings(
  savedAt: number,
  passivePerSec: number,
  effectiveMultiplier: number,
  hqAccountants: number
): { secondsAway: number; earned: number } {
  const secondsAway = Math.floor((Date.now() - savedAt) / 1000);
  if (secondsAway < 15 || passivePerSec <= 0) return { secondsAway: 0, earned: 0 };

  const cappedSeconds = Math.min(secondsAway, 12 * 3600); // Up to 12 hours offline
  const accountantRate = 0.45 + Math.min(4, hqAccountants) * 0.12; // 45% -> 93% efficiency
  const earned = Math.round(cappedSeconds * passivePerSec * effectiveMultiplier * accountantRate);
  return { secondsAway: cappedSeconds, earned };
}

function clampInt(val: unknown, max: number): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? Math.floor(val) : 0;
  return Math.max(0, Math.min(max, n));
}

export function migrateSave(raw: unknown): SaveDataV2 | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  const rawUpgrades = (obj.upgrades && typeof obj.upgrades === 'object' ? obj.upgrades : {}) as Record<
    string,
    unknown
  >;
  const rawMissions = (obj.missions && typeof obj.missions === 'object' ? obj.missions : {}) as Record<
    string,
    unknown
  >;

  const padPaid: Record<string, number> = {};
  if (obj.padPaid && typeof obj.padPaid === 'object') {
    for (const [k, v] of Object.entries(obj.padPaid as Record<string, unknown>)) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) padPaid[k] = Math.floor(v);
    }
  }

  const unlockedIds = Array.isArray(obj.unlockedIds)
    ? obj.unlockedIds.filter((id): id is string => typeof id === 'string')
    : [];

  const areaStaffIds = Array.isArray(obj.areaStaffIds)
    ? obj.areaStaffIds.filter((id): id is string => typeof id === 'string')
    : [];

  const claimedIds = Array.isArray(rawMissions.claimedIds)
    ? rawMissions.claimedIds.filter((id): id is string => typeof id === 'string')
    : [];

  const activeCity: CityThemeId = obj.activeCity === 'neon-harbor' ? 'neon-harbor' : 'brew-city';

  return {
    saveVersion: CURRENT_SAVE_VERSION,
    savedAt: typeof obj.savedAt === 'number' ? obj.savedAt : Date.now(),
    cash: typeof obj.cash === 'number' && Number.isFinite(obj.cash) ? Math.max(0, Math.floor(obj.cash)) : 50,
    unlockedIds,
    padPaid,
    servers: clampInt(obj.servers, 4),
    cleaners: clampInt(obj.cleaners, 3),
    hqAccountants: clampInt(obj.hqAccountants, 4),
    areaStaffIds,
    scooterUnlocked: Boolean(obj.scooterUnlocked),
    prestigeLevel: clampInt(obj.prestigeLevel, 20),
    activeCity,
    upgrades: {
      moveSpeed: clampInt(rawUpgrades.moveSpeed, 10),
      stackLimit: clampInt(rawUpgrades.stackLimit, 10),
      brewSpeed: clampInt(rawUpgrades.brewSpeed, 10),
      cashMultiplier: clampInt(rawUpgrades.cashMultiplier, 10),
      tableSpace: clampInt(rawUpgrades.tableSpace, 10),
    },
    missions: {
      cupsServed: clampInt(rawMissions.cupsServed, 1000000),
      tablesCleaned: clampInt(rawMissions.tablesCleaned, 1000000),
      buildingsBought: clampInt(rawMissions.buildingsBought, 1000),
      staffHired: clampInt(rawMissions.staffHired, 1000),
      claimedIds,
      stars: clampInt(rawMissions.stars, 10000),
    },
  };
}

export function loadSave(): SaveDataV2 | null {
  if (typeof window === 'undefined') return null;
  try {
    const rawText = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!rawText) return null;
    return migrateSave(JSON.parse(rawText));
  } catch {
    return null;
  }
}

export function writeSave(data: SaveDataV2): boolean {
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
    // Ignore
  }
}
