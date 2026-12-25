export type ZoneId = 1 | 2 | 3 | 4 | 5 | 6;

export interface UnlockPadConfig {
  id: string;
  zone: ZoneId;
  label: string; // 100% Global English
  type: 'machine' | 'table' | 'gate' | 'building' | 'landmark';
  cost: number;
  position: [number, number, number]; // [x, y, z]
  size: [number, number, number];     // [width, height, depth]
  requires?: string[];                // Dependency chain
  passiveIncomePerSec?: number;
}

export const CITY_1_BREW_CITY = {
  id: 'brew-city',
  name: 'Brew City',
  bounds: { minX: -80, maxX: 80, minZ: -185, maxZ: 25 },
  spawnPoint: [0, 0, 4] as [number, number, number],
  palette: {
    brewGreen: 0x16a34a,
    amberGold: 0xf59e0b,
    warmCream: 0xfffbeb,
    asphalt: 0x334155,
    lockedSlate: 0x94a3b8,
  },
  pads: [
    {
      id: 'z1_table_1',
      zone: 1,
      label: 'Standing Table',
      type: 'table',
      cost: 50,
      position: [-7.5, 0, 6],
      size: [1.6, 1.1, 1.6],
    },
    {
      id: 'z1_lease_pad',
      zone: 1,
      label: 'Open Corner Cafe',
      type: 'gate',
      cost: 1500,
      position: [0, 0, -3],
      size: [3, 0.2, 2],
      requires: ['z1_table_1'],
    },
    {
      id: 'z5_metro_kiosk',
      zone: 5,
      label: 'Metro Station Kiosk',
      type: 'building',
      cost: 25000,
      position: [-11, 0, -52],
      size: [20, 6, 16],
      passiveIncomePerSec: 180,
    },
    {
      id: 'z6_city_hall',
      zone: 6,
      label: 'City Hall & Brew Tower HQ',
      type: 'landmark',
      cost: 1000000,
      position: [0, 0, -142],
      size: [26, 38, 26],
      passiveIncomePerSec: 12000,
    },
  ] satisfies UnlockPadConfig[],
};
