export type ZoneId = 1 | 2 | 3 | 4 | 5 | 6;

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
  padOffset?: [number, number]; // Unlock pad offset relative to building center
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

export const ZONE_CAMERAS: Record<ZoneId, { name: string; target: [number, number, number]; zoom: number }> = {
  1: { name: 'Act 1: Street Tea Cart', target: [0, 0, 4], zoom: 1.0 },
  2: { name: 'Act 2: Corner Tea House', target: [0, 0, -18], zoom: 1.25 },
  3: { name: 'Act 3: Drive-Thru Wing', target: [-36, 0, -12], zoom: 1.45 },
  4: { name: 'Act 4: Grand Tea Factory', target: [40, 0, -14], zoom: 1.5 },
  5: { name: 'Act 5: Downtown Avenue', target: [0, 0, -82], zoom: 2.3 },
  6: { name: 'Act 6: Waterfront Skyline', target: [0, 0, -155], zoom: 2.7 },
};

export const CITY_ROADS: RoadSegment[] = [
  // Primary 4 Boulevards
  { id: 'brew_street', x: 0, z: 15, width: 164, depth: 10, dashesAxis: 'x' },
  { id: 'midtown_crossroad', x: 0, z: -36, width: 140, depth: 8, dashesAxis: 'x' },
  { id: 'grand_ave_west', x: -5.5, z: -82.5, width: 5, depth: 85, dashesAxis: 'z' },
  { id: 'grand_ave_east', x: 5.5, z: -82.5, width: 5, depth: 85, dashesAxis: 'z' },
  { id: 'skyline_drive', x: 0, z: -130, width: 164, depth: 10, dashesAxis: 'x' },

  // Zone 3 Drive-Thru U-Loop (West Wing)
  { id: 'dt_entry_west', x: -53, z: -9, width: 4.5, depth: 36 },
  { id: 'dt_turn_north', x: -38.5, z: -26, width: 33.5, depth: 4.5 },
  { id: 'dt_pickup_east', x: -24, z: -9, width: 4.5, depth: 36 },

  // Zone 4 Freight Truck Loop (East Wing)
  { id: 'freight_lane', x: 61, z: -11, width: 6, depth: 44, dashesAxis: 'z' },
];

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
    cost: 50,
    position: [-7.5, 0, 6],
    size: [1.6, 1.1, 1.6],
  },
  {
    id: 'z1_table_2',
    zone: 1,
    label: 'Standing Table #2',
    prefab: 'standing_table',
    cost: 120,
    position: [7.5, 0, 6],
    size: [1.6, 1.1, 1.6],
  },
  {
    id: 'z1_lease_gate',
    zone: 1,
    label: 'Lease Corner Cafe',
    prefab: 'lease_gate',
    cost: 1500,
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
    cost: 1500,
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
    cost: 450,
    position: [-12, 0, -14],
    size: [2.6, 2.1, 2.6],
    signText: 'ICED TEA',
  },
  {
    id: 'z2_pastry_oven',
    zone: 2,
    label: 'Pastry & Matcha Oven',
    prefab: 'pastry_oven',
    cost: 900,
    position: [-12, 0, -22],
    size: [2.6, 2.2, 2.6],
    signText: 'BAKERY',
  },
  {
    id: 'z2_hr_desk',
    zone: 2,
    label: 'Staff HR Desk',
    prefab: 'hr_desk',
    cost: 1200,
    position: [11, 0, -10],
    size: [3.2, 1.3, 2],
    signText: 'HIRE STAFF',
  },
  {
    id: 'z2_dining_1',
    zone: 2,
    label: 'Indoor Dining Wing A',
    prefab: 'dining_set',
    cost: 650,
    position: [1, 0, -16],
    size: [11, 1.1, 5],
  },
  {
    id: 'z2_dining_2',
    zone: 2,
    label: 'Indoor Dining Wing B',
    prefab: 'dining_set',
    cost: 1100,
    position: [1, 0, -24],
    size: [11, 1.1, 5],
  },

  // ================= ZONE 3: DRIVE-THRU & DELIVERY =================
  {
    id: 'z3_packaging_unit',
    zone: 3,
    label: 'Packaging Line',
    prefab: 'packaging_unit',
    cost: 3500,
    position: [-19.5, 0, -16],
    size: [3.2, 2.2, 4.5],
    signText: 'BREW BOX',
  },
  {
    id: 'z3_drivethru_window',
    zone: 3,
    label: 'Drive-Thru Window',
    prefab: 'drivethru_window',
    cost: 5000,
    position: [-19.5, 0, -8],
    size: [3.2, 3.2, 4.5],
    signText: 'DRIVE-THRU',
  },
  {
    id: 'z3_rider_dock',
    zone: 3,
    label: 'Express Rider Dock',
    prefab: 'rider_dock',
    cost: 6500,
    position: [-38.5, 0, 3],
    size: [16, 2.8, 5],
    signText: 'DELIVERY DOCK',
  },
  {
    id: 'z3_hq_office',
    zone: 3,
    label: 'Manager HQ Office',
    prefab: 'hq_office',
    cost: 8500,
    position: [-38.5, 0, -12],
    size: [14, 4.2, 12],
    padOffset: [0, 8],
    signText: 'BREW HQ OFFICE',
  },

  // ================= ZONE 4: GRAND TEA FACTORY =================
  {
    id: 'z4_factory_shell',
    zone: 4,
    label: 'Grand Tea Factory',
    prefab: 'factory_shell',
    cost: 14000,
    position: [36, 0, -21],
    size: [36, 5.5, 18],
    padOffset: [-19, 4],
    signText: 'BREW TEA FACTORY',
  },
  {
    id: 'z4_bottling_line',
    zone: 4,
    label: 'Automated Bottling Line',
    prefab: 'bottling_line',
    cost: 18000,
    position: [36, 0, -22],
    size: [28, 3.8, 4.5],
  },
  {
    id: 'z4_truck_bay_1',
    zone: 4,
    label: 'Cargo Truck Bay #1',
    prefab: 'truck_bay',
    cost: 22000,
    position: [56, 0, -17],
    size: [4.5, 4, 9],
    padOffset: [-4, 0],
  },
  {
    id: 'z4_truck_bay_2',
    zone: 4,
    label: 'Cargo Truck Bay #2',
    prefab: 'truck_bay',
    cost: 30000,
    position: [56, 0, -4],
    size: [4.5, 4, 9],
    padOffset: [-4, 0],
  },
  {
    id: 'z4_bakery_merger',
    zone: 4,
    label: 'Artisan Bakery Takeover',
    prefab: 'merger_shop',
    cost: 26000,
    position: [25, 0, -4],
    size: [10, 4.2, 8],
    padOffset: [0, 6],
    passiveIncomePerSec: 120,
    signText: 'BREW BAKERY',
  },
  {
    id: 'z4_roastery_merger',
    zone: 4,
    label: 'Roastery Takeover',
    prefab: 'merger_shop',
    cost: 34000,
    position: [39, 0, -4],
    size: [10, 4.2, 8],
    padOffset: [0, 6],
    passiveIncomePerSec: 180,
    signText: 'BREW ROASTERY',
  },

  // ================= ZONE 5: DOWNTOWN BUSINESS DISTRICT =================
  {
    id: 'z5_metro_kiosk',
    zone: 5,
    label: 'Metro Station Kiosk',
    prefab: 'metro_kiosk',
    cost: 45000,
    position: [-24, 0, -52],
    size: [20, 6, 16],
    padOffset: [12.5, 0],
    passiveIncomePerSec: 320,
    signText: 'BREW METRO',
  },
  {
    id: 'z5_cinema_lounge',
    zone: 5,
    label: 'Grand Cinema Lounge',
    prefab: 'cinema_lounge',
    cost: 68000,
    position: [26, 0, -53],
    size: [24, 10, 18],
    padOffset: [-14.5, 0],
    passiveIncomePerSec: 520,
    signText: 'GRAND CINEMA',
  },
  {
    id: 'z5_central_park',
    zone: 5,
    label: 'Central Park Pavilion',
    prefab: 'central_park',
    cost: 95000,
    position: [-30, 0, -80],
    size: [32, 5, 24],
    padOffset: [18.5, 0],
    passiveIncomePerSec: 800,
    signText: 'BREW PARK',
  },
  {
    id: 'z5_tech_tower',
    zone: 5,
    label: 'Tech Tower Sky-Cafe',
    prefab: 'tech_tower',
    cost: 140000,
    position: [28, 0, -81],
    size: [26, 22, 22],
    padOffset: [-15.5, 0],
    passiveIncomePerSec: 1250,
    signText: 'TECH TOWER',
  },
  {
    id: 'z5_shopping_mall',
    zone: 5,
    label: 'Shopping Mall Flagship',
    prefab: 'shopping_mall',
    cost: 210000,
    position: [-32, 0, -110],
    size: [36, 12, 20],
    padOffset: [20.5, 0],
    passiveIncomePerSec: 2100,
    signText: 'BREW MALL',
  },
  {
    id: 'z5_vault_plaza',
    zone: 5,
    label: 'Central Vault Plaza',
    prefab: 'vault_plaza',
    cost: 280000,
    position: [28, 0, -110],
    size: [24, 9, 18],
    padOffset: [-14.5, 0],
    passiveIncomePerSec: 3000,
    signText: 'CENTRAL VAULT',
  },

  // ================= ZONE 6: WATERFRONT & CITY HALL =================
  {
    id: 'z6_yacht_club',
    zone: 6,
    label: 'Harbor Yacht Club',
    prefab: 'yacht_club',
    cost: 420000,
    position: [-58, 0, -158],
    size: [28, 8, 24],
    padOffset: [6, 17],
    passiveIncomePerSec: 4800,
    signText: 'YACHT CLUB',
  },
  {
    id: 'z6_city_stadium',
    zone: 6,
    label: 'Grand City Stadium',
    prefab: 'city_stadium',
    cost: 650000,
    position: [-28, 0, -158],
    size: [24, 12, 24],
    padOffset: [0, 17],
    passiveIncomePerSec: 7500,
    signText: 'BREW ARENA',
  },
  {
    id: 'z6_airport',
    zone: 6,
    label: 'International Airport',
    prefab: 'airport',
    cost: 900000,
    position: [40, 0, -158],
    size: [42, 11, 24],
    padOffset: [-10, 17],
    passiveIncomePerSec: 11000,
    signText: 'BREW AIRPORT',
  },
  {
    id: 'z6_brew_tower_hq',
    zone: 6,
    label: 'City Hall & Brew Tower HQ',
    prefab: 'brew_tower_hq',
    cost: 1500000,
    position: [0, 0, -160],
    size: [26, 38, 26],
    padOffset: [0, 19],
    passiveIncomePerSec: 25000,
    signText: 'BREW CITY HQ',
  },
  {
    id: 'z6_golden_cup',
    zone: 6,
    label: 'Golden Cup Monument',
    prefab: 'golden_cup',
    cost: 0, // Auto-unlocks with City Hall
    position: [0, 0, -139],
    size: [6, 9, 6],
    signText: 'WELCOME TO BREW CITY',
  },
  {
    id: 'z6_world_portal',
    zone: 6,
    label: 'World Map Terminal',
    prefab: 'world_portal',
    cost: 0, // Auto-unlocks with City Hall
    position: [68, 0, -142],
    size: [8, 6, 4],
    signText: 'CITY 2: NEON HARBOR',
  },
];
