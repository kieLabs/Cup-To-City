import * as THREE from 'three';
import { CityEntityConfig } from '@/data/cities/city1-brew-city';
import { MaterialLibrary } from './Materials';

export interface BuiltEntity {
  id: string;
  config: CityEntityConfig;
  root: THREE.Group;
  lockedGroup: THREE.Group;
  unlockedGroup: THREE.Group;
  padGroup?: THREE.Group;
  unlocked: boolean;
  popProgress: number;
}

export interface AnimatedRefs {
  conveyorItems: THREE.Mesh[];
  goldenCup?: THREE.Group;
  yachts: THREE.Group[];
  airplane?: THREE.Group;
  portalRing?: THREE.Mesh;
}

function addBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material
) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

function addCyl(
  parent: THREE.Object3D,
  rt: number,
  rb: number,
  h: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  seg = 10
) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

// Reusable Open-Roof Cutaway Room (high back wall, low side walls, open front entry)
function addCutawayShell(
  g: THREE.Group,
  w: number,
  d: number,
  wallH: number,
  floorMat: THREE.Material,
  wallMat: THREE.Material,
  trimMat: THREE.Material,
  glassMat: THREE.Material
) {
  addBox(g, w, 0.18, d, 0, 0.16, 0, floorMat);
  // High Back Wall
  addBox(g, w, wallH, 0.55, 0, wallH / 2 + 0.16, -d / 2 + 0.28, wallMat);
  addBox(g, w + 0.25, 0.45, 0.75, 0, wallH + 0.35, -d / 2 + 0.28, trimMat);
  // Cutaway Side Walls (low enough so camera sees full interior!)
  const sideH = Math.min(2.3, wallH * 0.58);
  addBox(g, 0.5, sideH, d, -w / 2 + 0.25, sideH / 2 + 0.16, 0, wallMat);
  addBox(g, 0.5, sideH, d, w / 2 - 0.25, sideH / 2 + 0.16, 0, wallMat);
  // Low Front Glass Railings with Wide Center Entrance
  const railW = Math.max(1.5, w * 0.34);
  addBox(g, railW, 0.95, 0.24, -w / 2 + railW / 2 + 0.3, 0.65, d / 2 - 0.15, glassMat);
  addBox(g, railW, 0.95, 0.24, w / 2 - railW / 2 - 0.3, 0.65, d / 2 - 0.15, glassMat);
}

function addCashCounter(g: THREE.Group, x: number, z: number, len: number, mats: MaterialLibrary, rotateY = 0) {
  const c = new THREE.Group();
  c.position.set(x, 0, z);
  c.rotation.y = rotateY;
  addBox(c, len, 1.05, 1.35, 0, 0.7, 0, mats.wood);
  addBox(c, len + 0.14, 0.14, 1.5, 0, 1.28, 0, mats.amberGold);
  addBox(c, 0.75, 0.45, 0.45, len * 0.25, 1.55, 0, mats.darkRoof); // POS Cash Register
  addBox(c, 0.55, 0.14, 0.32, -len * 0.22, 1.42, 0, mats.cashGreen); // Cash Stack
  g.add(c);
}

function addCafeTable(g: THREE.Group, x: number, z: number, mats: MaterialLibrary) {
  addBox(g, 2.0, 0.14, 2.0, x, 1.05, z, mats.woodLight);
  addCyl(g, 0.14, 0.32, 0.88, x, 0.55, z, mats.darkRoof, 8);
  [[-1.2, 0], [1.2, 0], [0, -1.2], [0, 1.2]].forEach(([cx, cz]) => {
    addBox(g, 0.5, 0.5, 0.5, x + cx, 0.44, z + cz, mats.brewGreen);
  });
}

function addOfficeDesk(g: THREE.Group, x: number, z: number, mats: MaterialLibrary) {
  addBox(g, 2.5, 0.95, 1.3, x, 0.64, z, mats.woodLight);
  addBox(g, 0.9, 0.6, 0.1, x, 1.45, z - 0.15, mats.darkRoof); // Monitor
  addBox(g, 0.76, 0.44, 0.12, x, 1.45, z - 0.12, mats.glass); // Screen glow
  addBox(g, 0.55, 0.55, 0.55, x, 0.46, z + 0.95, mats.darkRoof); // Swivel chair
}

export function buildLockedSilhouette(cfg: CityEntityConfig, mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const [w, h, d] = cfg.size;

  const bodyH = Math.max(0.6, Math.min(h, 12));
  addBox(g, w * 0.94, bodyH, d * 0.94, 0, bodyH / 2 + 0.14, 0, mats.lockedSlate);
  addBox(g, w * 0.96, 0.25, d * 0.96, 0, bodyH + 0.25, 0, mats.steel);

  if (cfg.zone >= 3 && w >= 8) {
    const price =
      cfg.cost >= 1_000_000 ? `$${(cfg.cost / 1_000_000).toFixed(1)}M` : `$${(cfg.cost / 1000).toFixed(0)}K`;
    const board = mats.createSignMesh(
      'FOR SALE',
      Math.min(w * 0.65, 11),
      3.4,
      '#EF4444',
      '#FFFFFF',
      `${cfg.label} • ${price}`
    );
    board.position.set(0, bodyH + 2.4, d * 0.48 + 0.2);
    g.add(board);
  }

  return g;
}

export function buildUnlockedPrefab(
  cfg: CityEntityConfig,
  mats: MaterialLibrary,
  animRefs: AnimatedRefs
): THREE.Group {
  const g = new THREE.Group();
  const [w, h, d] = cfg.size;

  switch (cfg.prefab) {
    // ================= ZONE 1 =================
    case 'tea_cart': {
      addBox(g, 3.2, 1.0, 1.8, 0, 0.9, 0, mats.wood);
      addBox(g, 3.4, 0.14, 2.0, 0, 1.45, 0, mats.warmCream);
      const wheelGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.2, 12);
      [-1.1, 1.1].forEach((wx) => {
        const wheel = new THREE.Mesh(wheelGeo, mats.darkRoof);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(wx, 0.45, 0.95);
        g.add(wheel);
      });
      [-1.4, 1.4].forEach((px) => {
        addCyl(g, 0.07, 0.07, 1.3, px, 2.1, -0.75, mats.steel, 6);
        addCyl(g, 0.07, 0.07, 1.3, px, 2.1, 0.75, mats.steel, 6);
      });
      for (let i = 0; i < 6; i++) {
        addBox(g, 0.6, 0.18, 2.3, -1.5 + i * 0.6, 2.75, 0, i % 2 === 0 ? mats.brewGreen : mats.warmCream);
      }
      addCyl(g, 0.35, 0.42, 0.65, -0.6, 1.85, 0, mats.amberGold, 10);
      addCyl(g, 0.18, 0.2, 0.15, -0.6, 2.25, 0, mats.darkRoof, 8);
      const sign = mats.createSignMesh(cfg.signText ?? 'BREW CART', 2.6, 0.75);
      sign.position.set(0, 0.95, 0.92);
      g.add(sign);
      break;
    }

    case 'serve_counter': {
      addBox(g, w, 1.0, d, 0, 0.64, 0, mats.warmCream);
      addBox(g, w + 0.15, 0.14, d + 0.15, 0, 1.18, 0, mats.brewGreen);
      addBox(g, 0.7, 0.45, 0.5, 1.55, 1.45, 0, mats.darkRoof);
      break;
    }

    case 'cash_zone': {
      addBox(g, w, 0.08, d, 0, 0.18, 0, mats.cashGreen);
      for (let i = 0; i < 3; i++) {
        addBox(g, 0.55, 0.14, 0.32, -0.35 + i * 0.35, 0.3, 0, mats.cashGreen);
      }
      break;
    }

    case 'trash_bin': {
      addCyl(g, 0.45, 0.38, 1.0, 0, 0.64, 0, mats.steel, 8);
      addCyl(g, 0.5, 0.5, 0.14, 0, 1.18, 0, mats.brewGreen, 8);
      break;
    }

    case 'standing_table': {
      addCyl(g, 0.12, 0.38, 0.95, 0, 0.62, 0, mats.darkRoof, 8);
      addCyl(g, 0.78, 0.78, 0.12, 0, 1.12, 0, mats.woodLight, 12);
      break;
    }

    case 'lease_gate': {
      addBox(g, 0.4, 3.2, 0.4, -2.3, 1.7, 0, mats.brewGreen);
      addBox(g, 0.4, 3.2, 0.4, 2.3, 1.7, 0, mats.brewGreen);
      addBox(g, 5.2, 0.5, 0.6, 0, 3.3, 0, mats.brewGreen);
      const sign = mats.createSignMesh('BREW CAFE', 4.2, 0.95, '#16A34A', '#FFFFFF');
      sign.position.set(0, 3.3, 0.32);
      g.add(sign);
      break;
    }

    // ================= ZONE 2: CORNER TEA HOUSE =================
    case 'cafe_shell': {
      addCutawayShell(g, w, d, 4.5, mats.warmCream, mats.warmCream, mats.brewGreen, mats.glass);
      addCashCounter(g, -5.5, 8, 7.2, mats);
      const sign = mats.createSignMesh(cfg.signText ?? 'CORNER TEA HOUSE', 11, 2.4);
      sign.position.set(0, 3.3, -d / 2 + 0.65);
      g.add(sign);
      break;
    }

    case 'iced_tea_bar': {
      addBox(g, w, 1.1, d, 0, 0.7, 0, mats.steel);
      addBox(g, 1.8, 1.1, 1.4, 0, 1.75, 0, mats.glass);
      addBox(g, 1.4, 0.75, 1.0, 0, 1.65, 0, mats.coastalBlue);
      const sign = mats.createSignMesh('ICED TEA', 2.2, 0.6, '#0284C7', '#FFFFFF');
      sign.position.set(0, 2.55, 0.75);
      g.add(sign);
      break;
    }

    case 'pastry_oven': {
      addBox(g, w, 2.0, d, 0, 1.15, 0, mats.woodLight);
      addBox(g, 1.7, 0.9, 0.2, 0, 1.35, d / 2 + 0.02, mats.amberGold);
      const sign = mats.createSignMesh('BURGER GRILL', 2.4, 0.6, '#D97706', '#FFFFFF');
      sign.position.set(0, 2.5, 0.75);
      g.add(sign);
      break;
    }

    case 'hr_desk': {
      addBox(g, w, 1.0, d, 0, 0.65, 0, mats.darkRoof);
      addBox(g, w + 0.1, 0.12, d + 0.1, 0, 1.2, 0, mats.brewGreen);
      addBox(g, 0.8, 0.55, 0.12, 0, 1.55, 0, mats.glass);
      const sign = mats.createSignMesh('HR MANAGER', 2.8, 0.75);
      sign.position.set(0, 2.35, 0);
      g.add(sign);
      break;
    }

    case 'dining_set': {
      [-3.6, 0, 3.6].forEach((tx) => addCafeTable(g, tx, 0, mats));
      break;
    }

    // ================= ZONE 3: DRIVE-THRU & OPEN-ROOF BREW HQ =================
    case 'packaging_unit': {
      addBox(g, w, 1.4, d, 0, 0.85, 0, mats.steel);
      addBox(g, w - 0.6, 0.8, 1.6, 0, 1.9, 0, mats.amberGold);
      const sign = mats.createSignMesh('BOX PACKER', 2.8, 0.7, '#F59E0B', '#1E293B');
      sign.position.set(0, 2.75, 0);
      g.add(sign);
      break;
    }

    case 'drivethru_window': {
      addCutawayShell(g, w, d, 3.2, mats.warmCream, mats.warmCream, mats.brewGreen, mats.glass);
      addCashCounter(g, 0, 0, 2.2, mats, Math.PI / 2);
      addBox(g, 5.2, 0.3, d + 0.6, -2.5, 3.2, 0, mats.brewGreen);
      const sign = mats.createSignMesh('DRIVE-THRU', 4.2, 1.0);
      sign.position.set(-2.5, 3.9, d / 2 + 0.2);
      g.add(sign);
      break;
    }

    case 'rider_dock': {
      addBox(g, w, 0.16, d, 0, 0.16, 0, mats.sidewalk);
      [-w / 2 + 0.5, w / 2 - 0.5].forEach((px) => {
        addCyl(g, 0.14, 0.14, 2.7, px, 1.45, -d / 2 + 0.4, mats.steel, 6);
        addCyl(g, 0.14, 0.14, 2.7, px, 1.45, d / 2 - 0.4, mats.steel, 6);
      });
      addBox(g, w + 0.4, 0.25, 1.6, 0, 2.9, -d / 2 + 0.8, mats.brewGreen); // Open rear awning
      [-5.4, -1.8, 1.8, 5.4].forEach((sx) => {
        addBox(g, 0.7, 0.55, 1.7, sx, 0.65, 0.5, mats.amberGold);
        addBox(g, 0.65, 0.65, 0.65, sx, 1.2, 0, mats.brewGreen);
      });
      const sign = mats.createSignMesh('EXPRESS RIDERS', 6.5, 1.1);
      sign.position.set(0, 3.5, -d / 2 + 0.9);
      g.add(sign);
      break;
    }

    case 'hq_office': {
      // OPEN-ROOF BREW HEADQUARTERS: Visible Accounting Desks, Finance Computers, HR Desk & Cash Vault
      addCutawayShell(g, w, d, 4.4, mats.sidewalk, mats.warmCream, mats.brewGreen, mats.glass);
      // 4 Accounting & Finance Workstations (visible from above!)
      addOfficeDesk(g, -4.0, -3.2, mats);
      addOfficeDesk(g, -0.5, -3.2, mats);
      addOfficeDesk(g, -4.0, 1.4, mats);
      addOfficeDesk(g, -0.5, 1.4, mats);
      // HR Director Command Desk on right wing
      addCashCounter(g, 4.2, -0.8, 4.2, mats, Math.PI / 2);
      const hrSign = mats.createSignMesh('HR & ACCOUNTS', 3.4, 0.85, '#7C3AED', '#FFFFFF');
      hrSign.position.set(4.2, 2.5, -3.4);
      g.add(hrSign);
      // Finance Server Rack against back wall
      addBox(g, 1.6, 2.6, 0.9, 5.2, 1.45, -d / 2 + 1.1, mats.darkRoof);
      addBox(g, 1.2, 0.2, 0.95, 5.2, 2.2, -d / 2 + 1.1, mats.cashGreen);
      const sign = mats.createSignMesh(cfg.signText ?? 'BREW HEADQUARTERS', 10.5, 2.0, '#16A34A', '#FEF08A');
      sign.position.set(0, 3.4, -d / 2 + 0.68);
      g.add(sign);
      break;
    }

    // ================= ZONE 4: OPEN-ROOF FACTORY & MERGER SHOPS =================
    case 'factory_shell': {
      addCutawayShell(g, w, d, 5.4, mats.steel, mats.warmCream, mats.brewGreen, mats.glass);
      addCyl(g, 2.2, 2.2, 5.5, -13, 3.0, -3, mats.amberGold, 12);
      addCyl(g, 0.6, 2.2, 1.5, -13, 6.5, -3, mats.brewGreen, 12);
      addCashCounter(g, -11, 5.5, 4.5, mats);
      const sign = mats.createSignMesh(cfg.signText ?? 'BREW TEA FACTORY', 14, 2.6);
      sign.position.set(2, 4.3, -d / 2 + 0.72);
      g.add(sign);
      break;
    }

    case 'bottling_line': {
      addBox(g, w, 0.8, 2.2, 0, 0.8, 0, mats.darkRoof);
      addBox(g, w - 0.6, 0.15, 1.7, 0, 1.28, 0, mats.steel);
      addBox(g, 4.5, 3.2, 3.4, -4, 1.8, 0, mats.brewGreen);
      addBox(g, 3.5, 2.6, 3.4, 5, 1.5, 0, mats.amberGold);
      for (let i = 0; i < 8; i++) {
        const crate = new THREE.Mesh(
          new THREE.BoxGeometry(1.1, 0.75, 1.1),
          i % 2 === 0 ? mats.brewGreen : mats.goldBright
        );
        crate.position.set(-12 + i * 3.4, 1.75, 0);
        g.add(crate);
        animRefs.conveyorItems.push(crate);
      }
      break;
    }

    case 'truck_bay': {
      addBox(g, w, 0.25, d, 0, 0.2, 0, mats.amberGold);
      const truck = new THREE.Group();
      addBox(truck, 2.6, 2.5, 5.5, 1.6, 1.9, -0.8, mats.warmCream);
      addBox(truck, 2.7, 0.5, 5.6, 1.6, 2.8, -0.8, mats.brewGreen);
      addBox(truck, 2.4, 2.0, 2.2, 1.6, 1.65, 3.1, mats.amberGold);
      addBox(truck, 2.1, 0.8, 0.2, 1.6, 2.1, 4.2, mats.glass);
      [-1.8, 0.8, 3.1].forEach((wz) => {
        const w1 = addCyl(truck, 0.55, 0.55, 0.35, 0.3, 0.55, wz, mats.darkRoof, 10);
        const w2 = addCyl(truck, 0.55, 0.55, 0.35, 2.9, 0.55, wz, mats.darkRoof, 10);
        w1.rotation.z = Math.PI / 2;
        w2.rotation.z = Math.PI / 2;
      });
      g.add(truck);
      break;
    }

    case 'merger_shop': {
      // Open-roof Bakery / Roastery with visible counter, oven, and 2 indoor tables
      addCutawayShell(g, w, d, 4.0, mats.warmCream, mats.warmCream, mats.brewGreen, mats.glass);
      addCashCounter(g, -1.8, -1.6, 4.5, mats);
      addBox(g, 2.0, 1.9, 1.8, 3.0, 1.1, -2.2, mats.amberGold); // Oven / Roaster
      addCafeTable(g, -2.2, 1.6, mats);
      addCafeTable(g, 2.2, 1.6, mats);
      const sign = mats.createSignMesh(cfg.signText ?? 'PARTNER SHOP', 7.5, 1.5);
      sign.position.set(0, 3.1, -d / 2 + 0.65);
      g.add(sign);
      break;
    }

    // ================= ZONE 5: OPEN-ROOF DOWNTOWN BUILDINGS =================
    case 'metro_kiosk': {
      // Open-Air Bus & Metro Stand with visible ticket counter, waiting benches & tables
      addCutawayShell(g, w, d, 4.8, mats.sidewalk, mats.warmCream, mats.brewGreen, mats.glass);
      addCashCounter(g, -3.5, 0, 5.5, mats, Math.PI / 2);
      addCafeTable(g, 3.5, -3.5, mats);
      addCafeTable(g, 3.5, 3.5, mats);
      // Bus Shelter Sign Pillar facing Grand Avenue (+X)
      addBox(g, 0.5, 4.5, 0.5, w / 2 - 0.6, 2.4, 5.5, mats.amberGold);
      const sign = mats.createSignMesh(cfg.signText ?? 'BREW BUS STAND', 10, 2.0);
      sign.position.set(0, 3.6, -d / 2 + 0.7);
      g.add(sign);
      break;
    }

    case 'cinema_lounge': {
      // Open-roof Cinema Lobby + Mini Theater Seating + Snack Cash Counter
      addCutawayShell(g, w, d, 5.5, mats.darkRoof, mats.warmCream, mats.amberGold, mats.glass);
      addBox(g, 11, 4.2, 0.35, 4.5, 2.6, -d / 2 + 0.9, mats.glass); // Cinema Screen
      // 2 Rows of Red Cinema Seats
      for (let rx = 0; rx < 4; rx++) {
        addBox(g, 1.8, 0.9, 1.2, 0.5 + rx * 2.5, 0.6, -1.5, mats.saleCoral);
        addBox(g, 1.8, 0.9, 1.2, 0.5 + rx * 2.5, 0.6, 2.5, mats.saleCoral);
      }
      addCashCounter(g, -6.5, -1, 6.2, mats, Math.PI / 2);
      addCafeTable(g, -6.5, 5.5, mats);
      const sign = mats.createSignMesh(cfg.signText ?? 'GRAND CINEMA', 11, 2.2, '#F59E0B', '#1E293B');
      sign.position.set(0, 4.2, -d / 2 + 0.7);
      g.add(sign);
      break;
    }

    case 'central_park': {
      addBox(g, w, 0.22, d, 0, 0.18, 0, mats.parkGrass);
      addBox(g, w, 0.25, 3.5, 0, 0.2, 0, mats.sidewalk);
      addBox(g, 3.5, 0.25, d, 0, 0.2, 0, mats.sidewalk);
      addCyl(g, 4.2, 4.2, 0.26, -8, 0.2, -5, mats.coastalBlue, 14);
      // Open Garden Tea Counter + Outdoor Tables
      addCashCounter(g, 0, -2.5, 5.0, mats);
      addCafeTable(g, 8, -5, mats);
      addCafeTable(g, 8, 5, mats);
      addCafeTable(g, -8, 6, mats);
      const sign = mats.createSignMesh(cfg.signText ?? 'BREW PARK', 8, 1.6);
      sign.position.set(w / 2 - 0.5, 3.0, 0);
      sign.rotation.y = Math.PI / 2;
      g.add(sign);
      break;
    }

    case 'tech_tower': {
      // Open-roof Sky-Cafe Ground Floor + Tall Glass Spire set at the back so interior stays open
      addCutawayShell(g, w, d, 5.0, mats.sidewalk, mats.warmCream, mats.brewGreen, mats.glass);
      addCashCounter(g, -4, 3, 6.5, mats);
      addCafeTable(g, 5, 3, mats);
      addOfficeDesk(g, 5, -3.5, mats);
      addOfficeDesk(g, -5, -3.5, mats);
      // Offset rear skyscraper core so player sees the full open floor in front
      addBox(g, 14, h - 4, 7, 0, (h + 4) / 2, -d / 2 + 4.2, mats.glass);
      for (let y = 8; y < h; y += 3.8) addBox(g, 14.5, 0.5, 7.5, 0, y, -d / 2 + 4.2, mats.steel);
      addBox(g, 15, 1.2, 8, 0, h + 2.4, -d / 2 + 4.2, mats.brewGreen);
      const sign = mats.createSignMesh(cfg.signText ?? 'TECH TOWER', 11, 2.2);
      sign.position.set(0, h + 4.0, -d / 2 + 8.1);
      g.add(sign);
      break;
    }

    case 'shopping_mall': {
      // Open-Roof Flagship Food Court Atrium with Dual Cash Counters + 6 Tables + HR Desk
      addCutawayShell(g, w, d, 5.6, mats.warmCream, mats.warmCream, mats.brewGreen, mats.glass);
      addCashCounter(g, -8, -4.5, 7.5, mats);
      addCashCounter(g, 6, -4.5, 7.5, mats);
      [-10, -2, 6, 12].forEach((tx) => addCafeTable(g, tx, 3.2, mats));
      addOfficeDesk(g, 13.5, -4.5, mats); // Mall Manager Desk
      const sign = mats.createSignMesh(cfg.signText ?? 'BREW MALL', 13, 2.4);
      sign.position.set(0, 4.3, -d / 2 + 0.72);
      g.add(sign);
      break;
    }

    case 'vault_plaza': {
      // Open-Roof Central Bank Hall with Golden Cash Pallets, Teller Counter & Vault Door
      addCutawayShell(g, w, d, 5.5, mats.sidewalk, mats.warmCream, mats.goldBright, mats.glass);
      addCashCounter(g, -4.5, 0, 7.5, mats, Math.PI / 2);
      // Giant Golden Cash Stack Pallets inside vault hall
      [2, 6.5].forEach((gx) => {
        addBox(g, 3.2, 1.8, 3.2, gx, 1.1, -3.5, mats.cashGreen);
        addBox(g, 3.2, 1.8, 3.2, gx, 1.1, 3.0, mats.goldBright);
      });
      const sign = mats.createSignMesh(cfg.signText ?? 'CENTRAL VAULT', 11, 2.2, '#F59E0B', '#1E293B');
      sign.position.set(0, 4.3, -d / 2 + 0.72);
      g.add(sign);
      break;
    }

    // ================= ZONE 6: OPEN-ROOF WATERFRONT LANDMARKS =================
    case 'yacht_club': {
      addCutawayShell(g, w, 14, 4.8, mats.warmCream, mats.warmCream, mats.brewGreen, mats.glass);
      addCashCounter(g, -6, 0, 6.5, mats);
      addCafeTable(g, 4, 2, mats);
      addCafeTable(g, 9.5, 2, mats);
      addBox(g, 5, 0.5, 24, 0, 0.45, -18, mats.wood);
      [-9, 9, 0].forEach((yx, idx) => {
        const yacht = new THREE.Group();
        addBox(yacht, 3.6, 1.0, 8.5, 0, 0.5, 0, mats.white);
        addBox(yacht, 2.6, 1.1, 4.2, 0, 1.4, 0.5, mats.glass);
        addBox(yacht, 3.7, 0.22, 8.6, 0, 0.85, 0, mats.brewGreen);
        yacht.position.set(yx, 0.1, idx === 2 ? -33 : -22);
        g.add(yacht);
        animRefs.yachts.push(yacht);
      });
      const sign = mats.createSignMesh(cfg.signText ?? 'YACHT CLUB', 10, 2.0);
      sign.position.set(0, 3.8, -6.4);
      g.add(sign);
      break;
    }

    case 'city_stadium': {
      addBox(g, 16, 0.25, 14, 0, 0.25, 0, mats.parkGrass);
      addBox(g, 24, 6.5, 3.5, 0, 3.4, -10, mats.warmCream);
      addBox(g, 24, 2.2, 3.5, 0, 1.2, 10, mats.warmCream); // Low front cutaway wall
      addBox(g, 3.5, 5.0, 16, -10, 2.6, 0, mats.warmCream);
      addBox(g, 3.5, 5.0, 16, 10, 2.6, 0, mats.warmCream);
      addCashCounter(g, 0, 6.5, 6, mats);
      [[-11, -11], [11, -11], [-11, 11], [11, 11]].forEach(([fx, fz]) => {
        addCyl(g, 0.35, 0.5, 14, fx, 7.0, fz, mats.steel, 6);
        addBox(g, 2.4, 1.2, 0.6, fx, 14.2, fz, mats.goldBright);
      });
      const sign = mats.createSignMesh(cfg.signText ?? 'BREW ARENA', 11, 2.2);
      sign.position.set(0, 7.8, -9.8);
      g.add(sign);
      break;
    }

    case 'brew_tower_hq': {
      // Open-Roof Grand Ground Hall (Reception, Tables, HQ Desks) + Iconic Golden Spire at Back
      addCutawayShell(g, w, d, 5.5, mats.warmCream, mats.warmCream, mats.goldBright, mats.glass);
      addCashCounter(g, 0, 5.5, 9.0, mats);
      addOfficeDesk(g, -7, 0, mats);
      addOfficeDesk(g, 7, 0, mats);
      addCafeTable(g, -7, 7, mats);
      addCafeTable(g, 7, 7, mats);
      // Rear Golden-Glass Tower rising behind the open lobby
      addBox(g, 15, 18, 8, 0, 14, -d / 2 + 4.5, mats.glass);
      addBox(g, 11, 11, 7, 0, 28, -d / 2 + 4.5, mats.brewGreen);
      addBox(g, 8, 3, 6, 0, 35, -d / 2 + 4.5, mats.goldBright);
      addCyl(g, 0.2, 1.3, 9, 0, 40.5, -d / 2 + 4.5, mats.goldBright, 8);
      const sign = mats.createSignMesh(cfg.signText ?? 'BREW CITY HQ', 14, 2.8, '#F59E0B', '#1E293B');
      sign.position.set(0, 8.2, -d / 2 + 8.7);
      g.add(sign);
      break;
    }

    case 'golden_cup': {
      addCyl(g, 3.2, 3.8, 1.2, 0, 0.7, 0, mats.warmCream, 12);
      addCyl(g, 2.4, 2.8, 1.2, 0, 1.8, 0, mats.brewGreen, 12);
      const cupGroup = new THREE.Group();
      cupGroup.position.set(0, 4.4, 0);
      addCyl(cupGroup, 2.0, 1.35, 3.2, 0, 0, 0, mats.goldBright, 14);
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.25, 8, 14), mats.goldBright);
      handle.position.set(1.85, 0, 0);
      cupGroup.add(handle);
      addCyl(cupGroup, 1.8, 1.8, 0.2, 0, 1.45, 0, mats.brewGreen, 12);
      g.add(cupGroup);
      animRefs.goldenCup = cupGroup;

      const sign = mats.createSignMesh('WELCOME TO BREW CITY', 8.5, 1.6, '#16A34A', '#FEF08A');
      sign.position.set(0, 1.8, 3.2);
      g.add(sign);
      break;
    }

    case 'airport': {
      // Open-Roof Airport Terminal with Check-in Counters & Lounge Tables + Runway
      const term = new THREE.Group();
      term.position.set(-8, 0, 4);
      addCutawayShell(term, 24, 12, 4.8, mats.sidewalk, mats.warmCream, mats.brewGreen, mats.glass);
      addCashCounter(term, -4, -2.5, 7.5, mats);
      addCafeTable(term, 5, 1.5, mats);
      addCafeTable(term, -5, 2.5, mats);
      g.add(term);

      addCyl(g, 1.8, 2.3, 12, 12, 6.1, 4, mats.warmCream, 8);
      addCyl(g, 3.2, 2.2, 2.4, 12, 13.0, 4, mats.glass, 8);
      addCyl(g, 3.4, 3.4, 0.5, 12, 14.4, 4, mats.brewGreen, 8);

      addBox(g, 42, 0.2, 8.5, 0, 0.2, -10, mats.asphalt);
      for (let rx = -18; rx <= 18; rx += 5) addBox(g, 2.6, 0.24, 0.45, rx, 0.22, -10, mats.white);

      const plane = new THREE.Group();
      addCyl(plane, 0.7, 0.7, 7.5, 0, 1.2, 0, mats.white, 10).rotation.z = Math.PI / 2;
      addBox(plane, 1.6, 0.18, 7.2, 0, 1.1, 0, mats.brewGreen);
      addBox(plane, 1.1, 1.8, 0.22, -3.2, 2.0, 0, mats.amberGold);
      plane.position.set(-14, 0.2, -10);
      g.add(plane);
      animRefs.airplane = plane;

      const sign = mats.createSignMesh(cfg.signText ?? 'BREW AIRPORT', 12, 2.2);
      sign.position.set(-8, 4.2, -1.4);
      g.add(sign);
      break;
    }

    case 'world_portal': {
      addBox(g, 8, 0.4, 4, 0, 0.3, 0, mats.darkRoof);
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(2.8, 0.38, 10, 24),
        mats.get('portalGlow', 0x38bdf8, { emissive: 0x0284c7 })
      );
      ring.position.set(0, 3.4, 0);
      g.add(ring);
      animRefs.portalRing = ring;

      const sign = mats.createSignMesh(
        cfg.signText ?? 'CITY 2: NEON HARBOR',
        7.5,
        1.6,
        '#0F172A',
        '#38BDF8',
        'PRESTIGE 2X'
      );
      sign.position.set(0, 7.2, 0);
      g.add(sign);
      break;
    }

    default: {
      addBox(g, w, h, d, 0, h / 2, 0, mats.brewGreen);
      break;
    }
  }

  return g;
}
