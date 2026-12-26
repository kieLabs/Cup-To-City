export type ZoneId = 1 | 2 | 3 | 4 | 5 | 6;
export type CityThemeId = 'brew-city' | 'neon-harbor';

export type PrefabType =
  | 'tea_cart'
  | 'serve_counter'
  | 'cash_zone'
  | 'standing_table'
  | 'trash_bin'
  | 'lease_gate'
  | 'cafe_shell'
  | 'iced_tea_bar'
  | 'pastry_oven'
  | 'hr_desk'
  | 'dining_set'
  | 'zone_gate'
  | 'packaging_unit'
  | 'drivethru_window'
  | 'rider_dock'
  | 'hq_office'
  | 'factory_shell'
  | 'bottling_line'
  | 'truck_bay'
  | 'merger_shop'
  | 'metro_kiosk'
  | 'cinema_lounge'
  | 'central_park'
  | 'tech_tower'
  | 'shopping_mall'
  | 'vault_plaza'
  | 'yacht_club'
  | 'city_stadium'
  | 'brew_tower_hq'
  | 'golden_cup'
  | 'airport'
  | 'world_portal';

export interface CityEntityConfig {
  id: string;
  zone: ZoneId;
  label: string;
  prefab: PrefabType;
  cost: number;
  position: [number, number, number];
  size: [number, number, number];
  padOffset?: [number, number];
  rotationY?: number;
  startUnlocked?: boolean;
  passiveIncomePerSec?: number;
  signText?: string;
}

export interface RoadSegment {
  id: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  dashesAxis?: 'x' | 'z';
}

export interface AreaStaffConfig {
  id: string;
  entityId: string;
  areaName: string;
  roleTitle: string;
  tag: string;
  cost: number;
  incomeBonusPct: number;
  pointA: [number, number];
  pointB: [number, number];
  boxColor: number;
  stationary?: boolean;
}

export const CITY_PALETTE = {
  brewGreen: 0x16a34a,
  brewDark: 0x14532d,
  amberGold: 0xf59e0b,
  goldBright: 0xfbbf24,
  warmCream: 0xfffbeb,
  woodBrown: 0x92400e,
  woodLight: 0xb45309,
  cashGreen: 0x22c55e,
  lockedSlate: 0x94a3b8,
  saleCoral: 0xef4444,
  asphalt: 0x334155,
  sidewalk: 0xcbd5e1,
  parkGrass: 0x4ade80,
  grassDeep: 0x22c55e,
  coastalBlue: 0x38bdf8,
  glassBlue: 0x7dd3fc,
  skyClear: 0xbae6fd,
  steelGrey: 0x64748b,
  darkRoof: 0x1e293b,
  white: 0xffffff,
};

export const CITY_THEMES: Record<
  CityThemeId,
  { name: string; subtitle: string; daySky: number; sunsetSky: number; nightSky: number; grass: number; ocean: number }
> = {
  'brew-city': {
    name: 'Brew City',
    subtitle: 'Original Sunlit Metropolis',
    daySky: 0xbae6fd,
    sunsetSky: 0xfdba74,
    nightSky: 0x0f172a,
    grass: 0x4ade80,
    ocean: 0x38bdf8,
  },
  'neon-harbor': {
    name: 'Neon Harbor',
    subtitle: 'City 2 • Coastal Prestige Edition',
    daySky: 0x7dd3fc,
    sunsetSky: 0xf472b6,
    nightSky: 0x090d1f,
    grass: 0x2dd4bf,
    ocean: 0x0284c7,
  },
};

export const ZONE_CAMERAS: Record<ZoneId, { name: string; target: [number, number, number]; zoom: number }> = {
  1: { name: 'Act 1: Street Tea Cart', target: [0, 0, 4], zoom: 1.0 },
  2: { name: 'Act 2: Corner Tea House', target: [0, 0, -18], zoom: 1.25 },
  3: { name: 'Act 3: Drive-Thru & Brew HQ', target: [-36, 0, -12], zoom: 1.45 },
  4: { name: 'Act 4: Grand Tea Factory', target: [40, 0, -14], zoom: 1.5 },
  5: { name: 'Act 5: Downtown Avenue', target: [0, 0, -82], zoom: 2.3 },
  6: { name: 'Act 6: Waterfront Skyline', target: [0, 0, -155], zoom: 2.7 },
};

export const CITY_ROADS: RoadSegment[] = [
  { id: 'brew_street', x: 0, z: 15, width: 164, depth: 10, dashesAxis: 'x' },
  { id: 'midtown_crossroad', x: 0, z: -36, width: 140, depth: 8, dashesAxis: 'x' },
  { id: 'grand_ave_west', x: -5.5, z: -82.5, width: 5, depth: 85, dashesAxis: 'z' },
  { id: 'grand_ave_east', x: 5.5, z: -82.5, width: 5, depth: 85, dashesAxis: 'z' },
  { id: 'skyline_drive', x: 0, z: -130, width: 164, depth: 10, dashesAxis: 'x' },
  { id: 'dt_entry_west', x: -53, z: -9, width: 4.5, depth: 36 },
  { id: 'dt_turn_north', x: -38.5, z: -26, width: 33.5, depth: 4.5 },
  { id: 'dt_pickup_east', x: -24, z: -9, width: 4.5, depth: 36 },
  { id: 'freight_lane', x: 61, z: -11, width: 6, depth: 44, dashesAxis: 'z' },
];

// Dedicated hireable staff for every unlocked building across the city
export const AREA_STAFF_ROLES: AreaStaffConfig[] = [
  {
    id: 'staff_drivethru',
    entityId: 'z3_drivethru_window',
    areaName: 'Drive-Thru Window',
    roleTitle: 'Drive-Thru Attendant',
    tag: 'DRIVE STAFF',
    cost: 1200,
    incomeBonusPct: 12,
    pointA: [-19.5, -14.0],
    pointB: [-19.5, -7.2],
    boxColor: CITY_PALETTE.amberGold,
  },
  {
    id: 'staff_delivery',
    entityId: 'z3_rider_dock',
    areaName: 'Express Delivery Dock',
    roleTitle: 'Box Loader Staff',
    tag: 'BOX STAFF',
    cost: 1800,
    incomeBonusPct: 15,
    pointA: [-31.0, 3.0],
    pointB: [-44.0, 3.0],
    boxColor: CITY_PALETTE.brewGreen,
  },
  {
    id: 'staff_hq_hr',
    entityId: 'z3_hq_office',
    areaName: 'Brew Headquarters',
    roleTitle: 'HQ HR Director',
    tag: 'HR MANAGER',
    cost: 2800,
    incomeBonusPct: 20,
    pointA: [-34.5, -13.5],
    pointB: [-34.5, -10.5],
    boxColor: CITY_PALETTE.warmCream,
    stationary: true,
  },
  {
    id: 'staff_factory',
    entityId: 'z4_truck_bay_1',
    areaName: 'Grand Tea Factory',
    roleTitle: 'Factory Crate Staff',
    tag: 'CRATE STAFF',
    cost: 6500,
    incomeBonusPct: 20,
    pointA: [47.5, -20.5],
    pointB: [53.2, -15.5],
    boxColor: CITY_PALETTE.goldBright,
  },
  {
    id: 'staff_bakery',
    entityId: 'z4_bakery_merger',
    areaName: 'Artisan Bakery',
    roleTitle: 'Bakery Counter Staff',
    tag: 'BAKERY STAFF',
    cost: 8500,
    incomeBonusPct: 15,
    pointA: [22.5, -4.0],
    pointB: [27.5, -4.0],
    boxColor: CITY_PALETTE.amberGold,
  },
  {
    id: 'staff_metro',
    entityId: 'z5_metro_kiosk',
    areaName: 'Bus & Metro Stand',
    roleTitle: 'Bus Stand Cashier',
    tag: 'BUS STAFF',
    cost: 22000,
    incomeBonusPct: 20,
    pointA: [-20.5, -52.0],
    pointB: [-16.0, -52.0],
    boxColor: CITY_PALETTE.warmCream,
  },
  {
    id: 'staff_cinema',
    entityId: 'z5_cinema_lounge',
    areaName: 'Grand Cinema Lounge',
    roleTitle: 'Cinema Snack Staff',
    tag: 'CINEMA STAFF',
    cost: 35000,
    incomeBonusPct: 22,
    pointA: [19.0, -56.0],
    pointB: [19.0, -50.0],
    boxColor: CITY_PALETTE.amberGold,
  },
  {
    id: 'staff_mall',
    entityId: 'z5_shopping_mall',
    areaName: 'Shopping Mall Flagship',
    roleTitle: 'Mall Flagship Manager',
    tag: 'MALL STAFF',
    cost: 85000,
    incomeBonusPct: 28,
    pointA: [-26.0, -112.0],
    pointB: [-19.0, -108.0],
    boxColor: CITY_PALETTE.brewGreen,
  },
  {
    id: 'staff_vault',
    entityId: 'z5_vault_plaza',
    areaName: 'Central Vault Plaza',
    roleTitle: 'Vault Chief Auditor',
    tag: 'VAULT STAFF',
    cost: 120000,
    incomeBonusPct: 30,
    pointA: [22.0, -110.0],
    pointB: [30.0, -110.0],
    boxColor: CITY_PALETTE.goldBright,
  },
  {
    id: 'staff_airport',
    entityId: 'z6_airport',
    areaName: 'International Airport',
    roleTitle: 'Airport Lounge Staff',
    tag: 'AIRPORT STAFF',
    cost: 350000,
    incomeBonusPct: 35,
    pointA: [28.0, -154.0],
    pointB: [36.0, -154.0],
    boxColor: CITY_PALETTE.warmCream,
  },
];

// Scaled Tycoon Economy: Starter zones stay fun; Downtown & Landmarks are true millionaire goals
export const CITY_1_ENTITIES: CityEntityConfig[] = [
  // ================= ZONE 1: STREET TEA CART =================
  {
    id: 'z1_tea_cart',
    zone: 1,
    label: 'Street Tea Cart',
    prefab: 'tea_cart',
    cost: 0,
    position: [-4, 0, 2],
    size: [3.6, 2.7, 2.2],
    startUnlocked: true,
    signText: 'BREW CART',
  },
  {
    id: 'z1_serve_counter',
    zone: 1,
    label: 'Front Counter',
    prefab: 'serve_counter',
    cost: 0,
    position: [0, 0, 6],
    size: [4.2, 1.1, 1.2],
    startUnlocked: true,
  },
  {
    id: 'z1_cash_zone',
    zone: 1,
    label: 'Cash Pad',
    prefab: 'cash_zone',
    cost: 0,
    position: [3.8, 0, 5.5],
    size: [2, 0.2, 2],
    startUnlocked: true,
  },
  {
    id: 'z1_trash_bin',
    zone: 1,
    label: 'Trash Bin',
    prefab: 'trash_bin',
    cost: 0,
    position: [-7, 0, 2],
    size: [1, 1.2, 1],
    startUnlocked: true,
  },
  {
    id: 'z1_table_1',
    zone: 1,
    label: 'Standing Table #1',
    prefab: 'standing_table',
    cost: 60,
    position: [-7.5, 0, 6],
    size: [1.6, 1.1, 1.6],
  },
  {
    id: 'z1_table_2',
    zone: 1,
    label: 'Standing Table #2',
    prefab: 'standing_table',
    cost: 180,
    position: [7.5, 0, 6],
    size: [1.6, 1.1, 1.6],
  },
  {
    id: 'z1_lease_gate',
    zone: 1,
    label: 'Lease Corner Cafe',
    prefab: 'lease_gate',
    cost: 2000,
    position: [0, 0, -3.5],
    size: [5, 2.5, 1.5],
    signText: 'OPEN CAFE',
  },

  // ================= ZONE 2: CORNER TEA HOUSE =================
  {
    id: 'z2_cafe_shell',
    zone: 2,
    label: 'Corner Tea House',
    prefab: 'cafe_shell',
    cost: 2500,
    position: [0, 0, -18],
    size: [32, 4.5, 28],
    padOffset: [0, 14.5],
    signText: 'CORNER TEA HOUSE',
  },
  {
    id: 'z2_iced_tea_bar',
    zone: 2,
    label: 'Iced Tea Station',
    prefab: 'iced_tea_bar',
    cost: 1200,
    position: [-12, 0, -14],
    size: [2.6, 2.1, 2.6],
    signText: 'ICED TEA',
  },
  {
    id: 'z2_pastry_oven',
    zone: 2,
    label: 'Burger & Snack Grill',
    prefab: 'pastry_oven',
    cost: 2600,
    position: [-12, 0, -22],
    size: [2.6, 2.2, 2.6],
    signText: 'BURGER GRILL',
  },
  {
    id: 'z2_hr_desk',
    zone: 2,
    label: 'Cafe HR Manager Desk',
    prefab: 'hr_desk',
    cost: 3200,
    position: [11, 0, -10],
    size: [3.2, 1.3, 2],
    signText: 'HR MANAGER',
  },
  {
    id: 'z2_dining_1',
    zone: 2,
    label: 'Indoor Dining Wing A',
    prefab: 'dining_set',
    cost: 1800,
    position: [1, 0, -16],
    size: [11, 1.1, 5],
  },
  {
    id: 'z2_dining_2',
    zone: 2,
    label: 'Indoor Dining Wing B',
    prefab: 'dining_set',
    cost: 3400,
    position: [1, 0, -24],
    size: [11, 1.1, 5],
  },

  // ================= ZONE 3: DRIVE-THRU & BREW HQ =================
  {
    id: 'z3_packaging_unit',
    zone: 3,
    label: 'Brew Box Packer',
    prefab: 'packaging_unit',
    cost: 12000,
    position: [-19.5, 0, -16],
    size: [3.2, 2.2, 4.5],
    signText: 'BREW BOX',
  },
  {
    id: 'z3_drivethru_window',
    zone: 3,
    label: 'Drive-Thru Window',
    prefab: 'drivethru_window',
    cost: 18000,
    position: [-19.5, 0, -8],
    size: [3.2, 3.2, 4.5],
    passiveIncomePerSec: 120,
    signText: 'DRIVE-THRU',
  },
  {
    id: 'z3_rider_dock',
    zone: 3,
    label: 'Express Delivery Dock',
    prefab: 'rider_dock',
    cost: 24000,
    position: [-38.5, 0, 3],
    size: [16, 2.8, 5],
    passiveIncomePerSec: 210,
    signText: 'DELIVERY DOCK',
  },
  {
    id: 'z3_hq_office',
    zone: 3,
    label: 'Brew Headquarters (Accounts & HR)',
    prefab: 'hq_office',
    cost: 35000,
    position: [-38.5, 0, -12],
    size: [14, 4.2, 12],
    padOffset: [0, 8],
    passiveIncomePerSec: 360,
    signText: 'BREW HEADQUARTERS',
  },

  // ================= ZONE 4: GRAND TEA FACTORY =================
  {
    id: 'z4_factory_shell',
    zone: 4,
    label: 'Grand Tea Factory',
    prefab: 'factory_shell',
    cost: 75000,
    position: [36, 0, -21],
    size: [36, 5.5, 18],
    padOffset: [-19, 4],
    passiveIncomePerSec: 650,
    signText: 'BREW TEA FACTORY',
  },
  {
    id: 'z4_bottling_line',
    zone: 4,
    label: 'Automated Bottling Line',
    prefab: 'bottling_line',
    cost: 110000,
    position: [36, 0, -22],
    size: [28, 3.8, 4.5],
    passiveIncomePerSec: 950,
  },
  {
    id: 'z4_truck_bay_1',
    zone: 4,
    label: 'Cargo Truck Bay #1',
    prefab: 'truck_bay',
    cost: 145000,
    position: [56, 0, -17],
    size: [4.5, 4, 9],
    padOffset: [-4, 0],
    passiveIncomePerSec: 1200,
  },
  {
    id: 'z4_truck_bay_2',
    zone: 4,
    label: 'Cargo Truck Bay #2',
    prefab: 'truck_bay',
    cost: 195000,
    position: [56, 0, -4],
    size: [4.5, 4, 9],
    padOffset: [-4, 0],
    passiveIncomePerSec: 1650,
  },
  {
    id: 'z4_bakery_merger',
    zone: 4,
    label: 'Artisan Bakery Takeover',
    prefab: 'merger_shop',
    cost: 165000,
    position: [25, 0, -4],
    size: [10, 4.2, 8],
    padOffset: [0, 6],
    passiveIncomePerSec: 1400,
    signText: 'BREW BAKERY',
  },
  {
    id: 'z4_roastery_merger',
    zone: 4,
    label: 'Roastery Takeover',
    prefab: 'merger_shop',
    cost: 220000,
    position: [39, 0, -4],
    size: [10, 4.2, 8],
    padOffset: [0, 6],
    passiveIncomePerSec: 1900,
    signText: 'BREW ROASTERY',
  },

  // ================= ZONE 5: DOWNTOWN BUSINESS DISTRICT =================
  {
    id: 'z5_metro_kiosk',
    zone: 5,
    label: 'Bus & Metro Stand',
    prefab: 'metro_kiosk',
    cost: 500000,
    position: [-24, 0, -52],
    size: [20, 6, 16],
    padOffset: [12.5, 0],
    passiveIncomePerSec: 3800,
    signText: 'BREW BUS STAND',
  },
  {
    id: 'z5_cinema_lounge',
    zone: 5,
    label: 'Grand Cinema Lounge',
    prefab: 'cinema_lounge',
    cost: 850000,
    position: [26, 0, -53],
    size: [24, 10, 18],
    padOffset: [-14.5, 0],
    passiveIncomePerSec: 6500,
    signText: 'GRAND CINEMA',
  },
  {
    id: 'z5_central_park',
    zone: 5,
    label: 'Central Park Pavilion',
    prefab: 'central_park',
    cost: 1250000,
    position: [-30, 0, -80],
    size: [32, 5, 24],
    padOffset: [18.5, 0],
    passiveIncomePerSec: 9800,
    signText: 'BREW PARK',
  },
  {
    id: 'z5_tech_tower',
    zone: 5,
    label: 'Tech Tower Sky-Cafe',
    prefab: 'tech_tower',
    cost: 1850000,
    position: [28, 0, -81],
    size: [26, 22, 22],
    padOffset: [-15.5, 0],
    passiveIncomePerSec: 15000,
    signText: 'TECH TOWER',
  },
  {
    id: 'z5_shopping_mall',
    zone: 5,
    label: 'Shopping Mall Flagship',
    prefab: 'shopping_mall',
    cost: 2600000,
    position: [-32, 0, -110],
    size: [36, 12, 20],
    padOffset: [20.5, 0],
    passiveIncomePerSec: 23000,
    signText: 'BREW MALL',
  },
  {
    id: 'z5_vault_plaza',
    zone: 5,
    label: 'Central Vault Plaza',
    prefab: 'vault_plaza',
    cost: 3500000,
    position: [28, 0, -110],
    size: [24, 9, 18],
    padOffset: [-14.5, 0],
    passiveIncomePerSec: 34000,
    signText: 'CENTRAL VAULT',
  },

  // ================= ZONE 6: WATERFRONT & CITY HALL =================
  {
    id: 'z6_yacht_club',
    zone: 6,
    label: 'Harbor Yacht Club',
    prefab: 'yacht_club',
    cost: 8000000,
    position: [-58, 0, -158],
    size: [28, 8, 24],
    padOffset: [6, 17],
    passiveIncomePerSec: 65000,
    signText: 'YACHT CLUB',
  },
  {
    id: 'z6_city_stadium',
    zone: 6,
    label: 'Grand City Stadium',
    prefab: 'city_stadium',
    cost: 14000000,
    position: [-28, 0, -158],
    size: [24, 12, 24],
    padOffset: [0, 17],
    passiveIncomePerSec: 120000,
    signText: 'BREW ARENA',
  },
  {
    id: 'z6_airport',
    zone: 6,
    label: 'International Airport',
    prefab: 'airport',
    cost: 25000000,
    position: [40, 0, -158],
    size: [42, 11, 24],
    padOffset: [-10, 17],
    passiveIncomePerSec: 220000,
    signText: 'BREW AIRPORT',
  },
  {
    id: 'z6_brew_tower_hq',
    zone: 6,
    label: 'City Hall & Brew Tower HQ',
    prefab: 'brew_tower_hq',
    cost: 50000000,
    position: [0, 0, -160],
    size: [26, 38, 26],
    padOffset: [0, 19],
    passiveIncomePerSec: 500000,
    signText: 'BREW CITY HQ',
  },
  {
    id: 'z6_golden_cup',
    zone: 6,
    label: 'Golden Cup Monument',
    prefab: 'golden_cup',
    cost: 0,
    position: [0, 0, -139],
    size: [6, 9, 6],
    signText: 'WELCOME TO BREW CITY',
  },
  {
    id: 'z6_world_portal',
    zone: 6,
    label: 'World Map Terminal',
    prefab: 'world_portal',
    cost: 0,
    position: [68, 0, -142],
    size: [8, 6, 4],
    signText: 'CITY 2: NEON HARBOR',
  },
];
