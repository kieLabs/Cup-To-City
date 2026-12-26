export type AreaStaffKey =
  | 'z3_drivethru_staff'
  | 'z3_hr_manager'
  | 'z4_factory_staff'
  | 'z4_hr_manager'
  | 'z5_stand_staff'
  | 'z5_hr_manager'
  | 'z6_waterfront_staff'
  | 'z6_hq_accountant';

export interface AreaStaffDef {
  key: AreaStaffKey;
  zone: 3 | 4 | 5 | 6;
  areaName: string;
  roleTitle: string;
  description: string;
  requiresEntityId: string;
  maxCount: number;
  baseCost: number;
  costMultiplier: number;
  incomePerSec: number;
  isManager?: boolean;
}

export interface MissionDef {
  id: string;
  title: string;
  statKey: keyof MissionStats;
  target: number;
  cashReward: number;
  starReward: number;
}

export interface MissionStats {
  cupsServed: number;
  tablesCleaned: number;
  buildingsUnlocked: number;
  staffHired: number;
  cashEarned: number;
}

export type CityThemeId = 'brew-city' | 'neon-harbor';

export interface ExpansionDataV1 {
  version: number;
  tableSpaceLevel: number; // 0..10 (8 -> 28 items per counter lane)
  scooterOwned: boolean;
  areaStaff: Record<AreaStaffKey, number>;
  missionStats: MissionStats;
  claimedMissions: string[];
  stars: number;
  prestigeLevel: number;
  activeCity: CityThemeId;
}

export const EXPANSION_STORAGE_KEY = 'brew_empire_expansion_v1';
export const SCOOTER_COST = 600;

export const AREA_STAFF_CATALOG: AreaStaffDef[] = [
  {
    key: 'z3_drivethru_staff',
    zone: 3,
    areaName: 'Zone 3 • Drive-Thru & Delivery',
    roleTitle: 'Drive-Thru & Box Staff',
    description: 'Packs Brew Boxes & serves drive-thru car lane',
    requiresEntityId: 'z3_drivethru_window',
    maxCount: 3,
    baseCost: 850,
    costMultiplier: 1.75,
    incomePerSec: 45,
  },
  {
    key: 'z3_hr_manager',
    zone: 3,
    areaName: 'Zone 3 • Drive-Thru & Delivery',
    roleTitle: 'West Wing HR Manager',
    description: 'Supervises Drive-Thru & boosts West Wing cash',
    requiresEntityId: 'z3_hq_office',
    maxCount: 1,
    baseCost: 2400,
    costMultiplier: 2.0,
    incomePerSec: 140,
    isManager: true,
  },
  {
    key: 'z4_factory_staff',
    zone: 4,
    areaName: 'Zone 4 • Grand Tea Factory',
    roleTitle: 'Factory Crate Loader',
    description: 'Moves bottled tea crates from belt to cargo trucks',
    requiresEntityId: 'z4_factory_shell',
    maxCount: 3,
    baseCost: 3500,
    costMultiplier: 1.8,
    incomePerSec: 210,
  },
  {
    key: 'z4_hr_manager',
    zone: 4,
    areaName: 'Zone 4 • Grand Tea Factory',
    roleTitle: 'Factory HR Manager',
    description: 'Automates factory shifts & shipping ledger',
    requiresEntityId: 'z4_truck_bay_1',
    maxCount: 1,
    baseCost: 9000,
    costMultiplier: 2.0,
    incomePerSec: 520,
    isManager: true,
  },
  {
    key: 'z5_stand_staff',
    zone: 5,
    areaName: 'Zone 5 • Bus Stand & Downtown',
    roleTitle: 'Bus Stand & Mall Staff',
    description: 'Serves commuter bus waves, Cinema & Mall guests',
    requiresEntityId: 'z5_metro_kiosk',
    maxCount: 4,
    baseCost: 12000,
    costMultiplier: 1.8,
    incomePerSec: 650,
  },
  {
    key: 'z5_hr_manager',
    zone: 5,
    areaName: 'Zone 5 • Bus Stand & Downtown',
    roleTitle: 'Downtown HR Manager',
    description: 'Oversees all Downtown retail branches',
    requiresEntityId: 'z5_shopping_mall',
    maxCount: 1,
    baseCost: 35000,
    costMultiplier: 2.0,
    incomePerSec: 1850,
    isManager: true,
  },
  {
    key: 'z6_waterfront_staff',
    zone: 6,
    areaName: 'Zone 6 • Waterfront & Airport',
    roleTitle: 'Landmark Operations Staff',
    description: 'Runs Yacht Club, Stadium & Airport lounges',
    requiresEntityId: 'z6_yacht_club',
    maxCount: 4,
    baseCost: 65000,
    costMultiplier: 1.85,
    incomePerSec: 3600,
  },
  {
    key: 'z6_hq_accountant',
    zone: 6,
    areaName: 'Brew Headquarters (HQ)',
    roleTitle: 'HQ Finance Accountant',
    description: 'Works openly inside Brew HQ managing city accounts (+15% global staff cash each)',
    requiresEntityId: 'z3_hq_office',
    maxCount: 4,
    baseCost: 4500,
    costMultiplier: 2.2,
    incomePerSec: 320,
    isManager: true,
  },
];

export const DAILY_MISSIONS: MissionDef[] = [
  { id: 'm_serve_15', title: 'Serve 15 Fresh Orders', statKey: 'cupsServed', target: 15, cashReward: 150, starReward: 1 },
  { id: 'm_clean_5', title: 'Clean 5 Messy Tables', statKey: 'tablesCleaned', target: 5, cashReward: 220, starReward: 1 },
  { id: 'm_hire_2', title: 'Hire 2 Staff Members', statKey: 'staffHired', target: 2, cashReward: 400, starReward: 2 },
  { id: 'm_unlock_6', title: 'Unlock 6 City Properties', statKey: 'buildingsUnlocked', target: 6, cashReward: 1200, starReward: 2 },
  { id: 'm_serve_75', title: 'Serve 75 Total Orders', statKey: 'cupsServed', target: 75, cashReward: 2500, starReward: 3 },
  { id: 'm_cash_10k', title: 'Earn $10,000 Total Cash', statKey: 'cashEarned', target: 10000, cashReward: 3500, starReward: 3 },
  { id: 'm_unlock_18', title: 'Own 18 City Landmarks', statKey: 'buildingsUnlocked', target: 18, cashReward: 25000, starReward: 5 },
];

export function createDefaultExpansion(): ExpansionDataV1 {
  return {
    version: 1,
    tableSpaceLevel: 0,
    scooterOwned: false,
    areaStaff: {
      z3_drivethru_staff: 0,
      z3_hr_manager: 0,
      z4_factory_staff: 0,
      z4_hr_manager: 0,
      z5_stand_staff: 0,
      z5_hr_manager: 0,
      z6_waterfront_staff: 0,
      z6_hq_accountant: 0,
    },
    missionStats: {
      cupsServed: 0,
      tablesCleaned: 0,
      buildingsUnlocked: 4,
      staffHired: 0,
      cashEarned: 0,
    },
    claimedMissions: [],
    stars: 0,
    prestigeLevel: 0,
    activeCity: 'brew-city',
  };
}

export function getTableSpaceCost(level: number): number {
  return Math.round(140 * Math.pow(1.75, level));
}

export function getTableLaneCapacity(level: number): number {
  return 8 + level * 2;
}

export function getAreaStaffCost(def: AreaStaffDef, currentCount: number): number {
  return Math.round(def.baseCost * Math.pow(def.costMultiplier, currentCount));
}

export function getFameMultiplier(prestigeLevel: number): number {
  return Math.pow(2, Math.max(0, prestigeLevel));
}

export function getTotalAreaStaffIncome(areaStaff: Record<AreaStaffKey, number>): number {
  let base = 0;
  for (const def of AREA_STAFF_CATALOG) {
    base += (areaStaff[def.key] ?? 0) * def.incomePerSec;
  }
  const hqBoost = 1 + (areaStaff.z6_hq_accountant ?? 0) * 0.15;
  return Math.round(base * hqBoost);
}

export function getTotalAreaStaffCount(areaStaff: Record<AreaStaffKey, number>): number {
  return Object.values(areaStaff).reduce((sum, n) => sum + n, 0);
}

export function calculateOfflineEarnings(
  savedAtMs: number,
  incomePerSec: number
): { secondsAway: number; earned: number } | null {
  const secondsAway = Math.floor((Date.now() - savedAtMs) / 1000);
  if (secondsAway < 30 || incomePerSec <= 0) return null;
  const cappedSeconds = Math.min(secondsAway, 8 * 3600); // Cap at 8 hours
  const earned = Math.max(10, Math.round(cappedSeconds * incomePerSec * 0.5));
  return { secondsAway: cappedSeconds, earned };
}

export function loadExpansion(): ExpansionDataV1 {
  const fallback = createDefaultExpansion();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(EXPANSION_STORAGE_KEY);
    if (!raw) return fallback;
    const obj = JSON.parse(raw) as Partial<ExpansionDataV1>;
    return {
      ...fallback,
      ...obj,
      areaStaff: { ...fallback.areaStaff, ...(obj.areaStaff ?? {}) },
      missionStats: { ...fallback.missionStats, ...(obj.missionStats ?? {}) },
      claimedMissions: Array.isArray(obj.claimedMissions) ? obj.claimedMissions : [],
      activeCity: obj.activeCity === 'neon-harbor' ? 'neon-harbor' : 'brew-city',
    };
  } catch {
    return fallback;
  }
}

export function saveExpansion(data: ExpansionDataV1): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(EXPANSION_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota issues
  }
}

export function clearExpansion(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(EXPANSION_STORAGE_KEY);
  } catch {
    // Ignore
  }
}
