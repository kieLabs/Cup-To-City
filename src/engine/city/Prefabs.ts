import * as THREE from 'three';
import { CityEntityConfig, CITY_PALETTE } from '@/data/cities/city1-brew-city';
import { MaterialLibrary } from './Materials';

export interface BuiltEntity {
  id: string;
  config: CityEntityConfig;
  root: THREE.Group;
  lockedGroup: THREE.Group;
  unlockedGroup: THREE.Group;
  padGroup?: THREE.Group;
  unlocked: boolean;
  popProgress: number; // 0 -> 1 spring scale animation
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

export function buildLockedSilhouette(cfg: CityEntityConfig, mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const [w, h, d] = cfg.size;

  // Low-poly grey silhouette showing future footprint
  const bodyH = Math.max(0.6, Math.min(h, 14));
  addBox(g, w * 0.94, bodyH, d * 0.94, 0, bodyH / 2 + 0.14, 0, mats.lockedSlate);

  // Subtle dashed-style top trim
  addBox(g, w * 0.96, 0.25, d * 0.96, 0, bodyH + 0.25, 0, mats.steel);

  // Floating FOR SALE board for major buildings
  if (cfg.zone >= 3 && w >= 8) {
    const price = cfg.cost >= 1_000_000 ? `$${(cfg.cost / 1_000_000).toFixed(1)}M` : `$${(cfg.cost / 1000).toFixed(0)}K`;
    const board = mats.createSignMesh('FOR SALE', Math.min(w * 0.65, 11), 3.4, '#EF4444', '#FFFFFF', `${cfg.label} • ${price}`);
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
      // 2 cart wheels
      const wheelGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.2, 12);
      [-1.1, 1.1].forEach((wx) => {
        const wheel = new THREE.Mesh(wheelGeo, mats.darkRoof);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(wx, 0.45, 0.95);
        g.add(wheel);
      });
      // Awning poles & striped canopy
      [-1.4, 1.4].forEach((px) => {
        addCyl(g, 0.07, 0.07, 1.3, px, 2.1, -0.75, mats.steel, 6);
        addCyl(g, 0.07, 0.07, 1.3, px, 2.1, 0.75, mats.steel, 6);
      });
      for (let i = 0; i < 6; i++) {
        addBox(g, 0.6, 0.18, 2.3, -1.5 + i * 0.6, 2.75, 0, i % 2 === 0 ? mats.brewGreen : mats.warmCream);
      }
      // Copper Tea Kettle
      addCyl(g, 0.35, 0.42, 0.65, -0.6, 1.85, 0, mats.amberGold, 10);
      addCyl(g, 0.18, 0.2, 0.15, -0.6, 2.25, 0, mats.darkRoof, 8);
      // Stacked starter cups
      addCyl(g, 0.12, 0.09, 0.26, 0.7, 1.65, 0.2, mats.warmCream, 8);
      addCyl(g, 0.12, 0.09, 0.26, 1.05, 1.65, 0.2, mats.warmCream, 8);
      // Front Sign
      const sign = mats.createSignMesh(cfg.signText ?? 'BREW CART', 2.6, 0.75);
      sign.position.set(0, 0.95, 0.92);
      g.add(sign);
      break;
    }

    case 'serve_counter': {
      addBox(g, w, 1.0, d, 0, 0.64, 0, mats.warmCream);
      addBox(g, w + 0.15, 0.14, d + 0.15, 0, 1.18, 0, mats.brewGreen);
      addBox(g, 0.7, 0.45, 0.5, 1.2, 1.45, 0, mats.darkRoof); // POS register
      break;
    }

    case 'cash_zone': {
      addBox(g, w, 0.08, d, 0, 0.18, 0, mats.cashGreen);
      // Sample cash stack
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
      // Unlocked state = sleek open entrance arch into Corner Tea House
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
      // Warm tiled indoor floor
      addBox(g, w, 0.16, d, 0, 0.16, 0, mats.warmCream);
      // Open-Roof Cutaway Walls: High back wall, mid side walls, low glass front curb
      addBox(g, w, 4.5, 0.6, 0, 2.4, -d / 2 + 0.3, mats.warmCream);
      addBox(g, w + 0.2, 0.5, 0.8, 0, 4.8, -d / 2 + 0.3, mats.brewGreen);
      addBox(g, 0.6, 2.6, d, -w / 2 + 0.3, 1.45, 0, mats.warmCream);
      addBox(g, 0.6, 2.6, d, w / 2 - 0.3, 1.45, 0, mats.warmCream);
      // Front glass partition (with center entrance gap)
      addBox(g, 12.5, 1.2, 0.3, -9.7, 0.75, d / 2 - 0.15, mats.glass);
      addBox(g, 12.5, 1.2, 0.3, 9.7, 0.75, d / 2 - 0.15, mats.glass);
      // Indoor Main Counter
      addBox(g, 7.2, 1.1, 1.5, -5.5, 0.75, 8, mats.wood);
      addBox(g, 7.4, 0.14, 1.7, -5.5, 1.35, 8, mats.amberGold);
      // Back wall brand sign
      const sign = mats.createSignMesh(cfg.signText ?? 'CORNER TEA HOUSE', 11, 2.4);
      sign.position.set(0, 3.3, -d / 2 + 0.65);
      g.add(sign);
      break;
    }

    case 'iced_tea_bar': {
      addBox(g, w, 1.1, d, 0, 0.7, 0, mats.steel);
      addBox(g, 1.8, 1.1, 1.4, 0, 1.75, 0, mats.glass);
      addBox(g, 1.4, 0.75, 1.0, 0, 1.65, 0, mats.coastalBlue); // Chilled tea tank
      const sign = mats.createSignMesh('ICED TEA', 2.2, 0.6, '#0284C7', '#FFFFFF');
      sign.position.set(0, 2.55, 0.75);
      g.add(sign);
      break;
    }

    case 'pastry_oven': {
      addBox(g, w, 2.0, d, 0, 1.15, 0, mats.woodLight);
      addBox(g, 1.7, 0.9, 0.2, 0, 1.35, d / 2 + 0.02, mats.amberGold); // Warm oven glow
      const sign = mats.createSignMesh('PASTRY OVEN', 2.4, 0.6, '#D97706', '#FFFFFF');
      sign.position.set(0, 2.5, 0.75);
      g.add(sign);
      break;
    }

    case 'hr_desk': {
      addBox(g, w, 1.0, d, 0, 0.65, 0, mats.darkRoof);
      addBox(g, w + 0.1, 0.12, d + 0.1, 0, 1.2, 0, mats.brewGreen);
      addBox(g, 0.8, 0.55, 0.12, 0, 1.55, 0, mats.glass); // Monitor
      const sign = mats.createSignMesh('HIRE STAFF', 2.8, 0.75);
      sign.position.set(0, 2.35, 0);
      g.add(sign);
      break;
    }

    case 'dining_set': {
      [-3.6, 0, 3.6].forEach((tx) => {
        addBox(g, 2.1, 0.14, 2.1, tx, 1.05, 0, mats.woodLight);
        addCyl(g, 0.15, 0.35, 0.9, tx, 0.55, 0, mats.darkRoof, 8);
        // 4 chairs around each table
        [[-1.3, 0], [1.3, 0], [0, -1.3], [0, 1.3]].forEach(([cx, cz]) => {
          addBox(g, 0.55, 0.55, 0.55, tx + cx, 0.45, cz, mats.brewGreen);
        });
      });
      break;
    }

    // ================= ZONE 3: DRIVE-THRU & DELIVERY =================
    case 'packaging_unit': {
      addBox(g, w, 1.4, d, 0, 0.85, 0, mats.steel);
      addBox(g, w - 0.6, 0.8, 1.6, 0, 1.9, 0, mats.amberGold);
      const sign = mats.createSignMesh('BOX PACKER', 2.8, 0.7, '#F59E0B', '#1E293B');
      sign.position.set(0, 2.75, 0);
      g.add(sign);
      break;
    }

    case 'drivethru_window': {
      addBox(g, w, 3.0, d, 0, 1.65, 0, mats.warmCream);
      addBox(g, 0.4, 1.3, 2.8, -w / 2 - 0.05, 1.65, 0, mats.glass);
      // Overhang canopy over Drive-Thru lane
      addBox(g, 5.2, 0.35, d + 0.6, -2.5, 3.2, 0, mats.brewGreen);
      const sign = mats.createSignMesh('DRIVE-THRU', 4.2, 1.0);
      sign.position.set(-2.5, 3.9, d / 2 + 0.2);
      g.add(sign);
      break;
    }

    case 'rider_dock': {
      addBox(g, w, 0.16, d, 0, 0.16, 0, mats.sidewalk);
      // Canopy roof on 4 poles
      [-w / 2 + 0.5, w / 2 - 0.5].forEach((px) => {
        addCyl(g, 0.14, 0.14, 2.7, px, 1.45, -d / 2 + 0.4, mats.steel, 6);
        addCyl(g, 0.14, 0.14, 2.7, px, 1.45, d / 2 - 0.4, mats.steel, 6);
      });
      addBox(g, w + 0.4, 0.3, d + 0.4, 0, 2.9, 0, mats.brewGreen);
      // 4 Electric Delivery Scooters
      [-5.4, -1.8, 1.8, 5.4].forEach((sx) => {
        addBox(g, 0.7, 0.55, 1.7, sx, 0.65, 0, mats.amberGold);
        addBox(g, 0.65, 0.65, 0.65, sx, 1.2, -0.5, mats.brewGreen); // Delivery box
        addCyl(g, 0.28, 0.28, 0.2, sx, 0.32, 0.65, mats.darkRoof, 8);
        addCyl(g, 0.28, 0.28, 0.2, sx, 0.32, -0.65, mats.darkRoof, 8);
      });
      const sign = mats.createSignMesh('EXPRESS RIDERS', 6.5, 1.1);
      sign.position.set(0, 3.5, d / 2 + 0.25);
      g.add(sign);
      break;
    }

    case 'hq_office': {
      addBox(g, w, h, d, 0, h / 2 + 0.15, 0, mats.warmCream);
      addBox(g, w + 0.5, 0.5, d + 0.5, 0, h + 0.35, 0, mats.darkRoof);
      addBox(g, w * 0.8, 1.5, 0.25, 0, h * 0.55, d / 2 + 0.05, mats.glass);
      addBox(g, 3.2, 2.2, 0.3, 0, 1.25, d / 2 + 0.08, mats.brewGreen);
      const sign = mats.createSignMesh(cfg.signText ?? 'HQ OFFICE', 8, 1.6);
      sign.position.set(0, h + 1.3, d / 2 + 0.2);
      g.add(sign);
      break;
    }

    // ================= ZONE 4: GRAND TEA FACTORY =================
    case 'factory_shell': {
      addBox(g, w, 0.2, d, 0, 0.18, 0, mats.steel);
      // Open-roof industrial walls
      addBox(g, w, 5.5, 0.7, 0, 2.9, -d / 2 + 0.35, mats.warmCream);
      addBox(g, 0.7, 3.2, d, -w / 2 + 0.35, 1.75, 0, mats.warmCream);
      // Industrial sawtooth stripe
      addBox(g, w + 0.4, 0.7, 1.0, 0, 5.8, -d / 2 + 0.35, mats.brewGreen);
      // Tea Leaf Silo Hopper on West end
      addCyl(g, 2.2, 2.2, 5.5, -13, 3.0, -3, mats.amberGold, 12);
      addCyl(g, 0.6, 2.2, 1.5, -13, 6.5, -3, mats.brewGreen, 12);
      const sign = mats.createSignMesh(cfg.signText ?? 'BREW TEA FACTORY', 14, 2.6);
      sign.position.set(2, 4.4, -d / 2 + 0.8);
      g.add(sign);
      break;
    }

    case 'bottling_line': {
      // Conveyor belt frame
      addBox(g, w, 0.8, 2.2, 0, 0.8, 0, mats.darkRoof);
      addBox(g, w - 0.6, 0.15, 1.7, 0, 1.28, 0, mats.steel);
      // Bottling Arch Machine
      addBox(g, 4.5, 3.2, 3.4, -4, 1.8, 0, mats.brewGreen);
      addBox(g, 3.5, 2.6, 3.4, 5, 1.5, 0, mats.amberGold);
      // Animated Crates moving along belt
      for (let i = 0; i < 8; i++) {
        const crate = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.75, 1.1), i % 2 === 0 ? mats.brewGreen : mats.goldBright);
        crate.position.set(-12 + i * 3.4, 1.75, 0);
        g.add(crate);
        animRefs.conveyorItems.push(crate);
      }
      break;
    }

    case 'truck_bay': {
      addBox(g, w, 0.25, d, 0, 0.2, 0, mats.amberGold);
      // Low-Poly Cargo Truck docked at bay
      const truck = new THREE.Group();
      addBox(truck, 2.6, 2.5, 5.5, 1.6, 1.9, -0.8, mats.warmCream); // Trailer
      addBox(truck, 2.7, 0.5, 5.6, 1.6, 2.8, -0.8, mats.brewGreen); // Brand stripe
      addBox(truck, 2.4, 2.0, 2.2, 1.6, 1.65, 3.1, mats.amberGold); // Cab
      addBox(truck, 2.1, 0.8, 0.2, 1.6, 2.1, 4.2, mats.glass); // Windshield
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
      addBox(g, w, h, d, 0, h / 2 + 0.15, 0, mats.warmCream);
      addBox(g, w + 0.6, 0.6, d + 0.6, 0, h + 0.35, 0, mats.brewGreen);
      addBox(g, w * 0.75, 1.8, 0.25, 0, 1.5, d / 2 + 0.06, mats.glass);
      const sign = mats.createSignMesh(cfg.signText ?? 'PARTNER SHOP', 7.5, 1.5);
      sign.position.set(0, h + 1.2, d / 2 + 0.2);
      g.add(sign);
      break;
    }

    // ================= ZONE 5: DOWNTOWN DISTRICT =================
    case 'metro_kiosk': {
      addBox(g, w, 0.3, d, 0, 0.2, 0, mats.sidewalk);
      // Curved metro canopy (tiered low-poly arch)
      addBox(g, w - 1, 0.5, d - 2, 0, 4.8, 0, mats.brewGreen);
      addBox(g, w - 4, 0.6, d - 4, 0, 5.3, 0, mats.amberGold);
      // Support pillars
      [[-8, -6], [8, -6], [-8, 6], [8, 6]].forEach(([px, pz]) => {
        addCyl(g, 0.45, 0.45, 4.6, px, 2.4, pz, mats.steel, 8);
      });
      // Central Brew Kiosk booth
      addBox(g, 7, 3.0, 5, 0, 1.7, 0, mats.warmCream);
      addBox(g, 7.4, 0.4, 5.4, 0, 3.3, 0, mats.brewGreen);
      const sign = mats.createSignMesh(cfg.signText ?? 'BREW METRO', 9, 1.8);
      sign.position.set(w / 2 - 0.1, 4.5, 0);
      sign.rotation.y = Math.PI / 2;
      g.add(sign);
      break;
    }

    case 'cinema_lounge': {
      addBox(g, w, h, d, 0, h / 2 + 0.15, 0, mats.darkRoof);
      addBox(g, w + 0.6, 0.8, d + 0.6, 0, h + 0.4, 0, mats.amberGold);
      // Red carpet & glowing marquee facing Grand Avenue (-X)
      addBox(g, 4.5, 0.12, 5, -w / 2 - 1.5, 0.2, 0, mats.saleCoral);
      addBox(g, 2.4, 1.2, 10, -w / 2 - 1.0, 4.2, 0, mats.goldBright);
      const sign = mats.createSignMesh(cfg.signText ?? 'GRAND CINEMA', 10, 2.2, '#F59E0B', '#1E293B');
      sign.position.set(-w / 2 - 0.2, 7.6, 0);
      sign.rotation.y = -Math.PI / 2;
      g.add(sign);
      break;
    }

    case 'central_park': {
      addBox(g, w, 0.22, d, 0, 0.18, 0, mats.parkGrass);
      // Cross walkways
      addBox(g, w, 0.25, 3.5, 0, 0.2, 0, mats.sidewalk);
      addBox(g, 3.5, 0.25, d, 0, 0.2, 0, mats.sidewalk);
      // Decorative Pond
      addCyl(g, 4.2, 4.2, 0.26, -8, 0.2, -5, mats.coastalBlue, 14);
      // Garden Tea Pavilion in center
      addCyl(g, 4.8, 5.2, 0.4, 0, 0.4, 0, mats.warmCream, 8);
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        addCyl(g, 0.2, 0.2, 3.4, Math.cos(ang) * 4, 2.1, Math.sin(ang) * 4, mats.wood, 6);
      }
      addCyl(g, 0.4, 5.6, 2.0, 0, 4.7, 0, mats.brewGreen, 8);
      const sign = mats.createSignMesh(cfg.signText ?? 'BREW PARK', 8, 1.6);
      sign.position.set(w / 2 - 0.5, 3.2, 0);
      sign.rotation.y = Math.PI / 2;
      g.add(sign);
      break;
    }

    case 'tech_tower': {
      // Base lobby + tall glass tower
      addBox(g, w, 4.5, d, 0, 2.4, 0, mats.warmCream);
      addBox(g, w - 4, h - 4.5, d - 4, 0, 4.5 + (h - 4.5) / 2, 0, mats.glass);
      // Floor band rings
      for (let y = 7; y < h; y += 3.5) {
        addBox(g, w - 3.4, 0.55, d - 3.4, 0, y, 0, mats.steel);
      }
      // Rooftop Sky-Cafe crown
      addBox(g, w - 3, 1.2, d - 3, 0, h + 0.6, 0, mats.brewGreen);
      const sign = mats.createSignMesh(cfg.signText ?? 'TECH TOWER', 11, 2.2);
      sign.position.set(-w / 2 + 1.8, h + 2.2, 0);
      sign.rotation.y = -Math.PI / 2;
      g.add(sign);
      break;
    }

    case 'shopping_mall': {
      addBox(g, w, h, d, 0, h / 2 + 0.15, 0, mats.warmCream);
      // Skylight dome + green atrium facade
      addBox(g, w - 6, 1.6, 8, 0, h + 0.8, 0, mats.glass);
      addBox(g, 2.2, 6.5, 11, w / 2 + 0.1, 3.4, 0, mats.glass);
      addBox(g, w + 0.6, 1.0, d + 0.6, 0, h + 0.2, 0, mats.brewGreen);
      const sign = mats.createSignMesh(cfg.signText ?? 'BREW MALL', 12, 2.4);
      sign.position.set(w / 2 + 0.3, 9.2, 0);
      sign.rotation.y = Math.PI / 2;
      g.add(sign);
      break;
    }

    case 'vault_plaza': {
      addBox(g, w, h, d, 0, h / 2 + 0.15, 0, mats.warmCream);
      // Classical pillars facing Grand Avenue (-X)
      for (let z = -6; z <= 6; z += 3) {
        addCyl(g, 0.55, 0.6, h - 1, -w / 2 - 0.6, (h - 1) / 2 + 0.2, z, mats.warmCream, 8);
      }
      // Golden Vault Dome
      addCyl(g, 5.5, 6.5, 2.2, 0, h + 1.1, 0, mats.goldBright, 12);
      const sign = mats.createSignMesh(cfg.signText ?? 'CENTRAL VAULT', 11, 2.2, '#F59E0B', '#1E293B');
      sign.position.set(-w / 2 - 0.8, h + 1.2, 0);
      sign.rotation.y = -Math.PI / 2;
      g.add(sign);
      break;
    }

    // ================= ZONE 6: WATERFRONT MEGA LANDMARKS =================
    case 'yacht_club': {
      // Clubhouse building
      addBox(g, w, 6.5, 14, 0, 3.4, 4, mats.warmCream);
      addBox(g, w + 0.8, 0.8, 14.8, 0, 7.0, 4, mats.brewGreen);
      addBox(g, w - 4, 2.6, 0.3, 0, 3.2, 11.1, mats.glass);
      // Wooden Pier extending North into ocean
      addBox(g, 5, 0.5, 24, 0, 0.45, -14, mats.wood);
      // 3 Floating Low-Poly Yachts
      [-9, 9, 0].forEach((yx, idx) => {
        const yacht = new THREE.Group();
        addBox(yacht, 3.6, 1.0, 8.5, 0, 0.5, 0, mats.white);
        addBox(yacht, 2.6, 1.1, 4.2, 0, 1.4, 0.5, mats.glass);
        addBox(yacht, 3.7, 0.22, 8.6, 0, 0.85, 0, mats.brewGreen);
        yacht.position.set(yx, 0.1, idx === 2 ? -29 : -18);
        g.add(yacht);
        animRefs.yachts.push(yacht);
      });
      const sign = mats.createSignMesh(cfg.signText ?? 'YACHT CLUB', 10, 2.0);
      sign.position.set(0, 8.6, 11.2);
      g.add(sign);
      break;
    }

    case 'city_stadium': {
      // Green pitch
      addBox(g, 16, 0.25, 14, 0, 0.25, 0, mats.parkGrass);
      // Tiered oval-style stadium walls
      addBox(g, 24, 9, 4, 0, 4.6, -10, mats.warmCream);
      addBox(g, 24, 9, 4, 0, 4.6, 10, mats.warmCream);
      addBox(g, 4, 9, 16, -10, 4.6, 0, mats.warmCream);
      addBox(g, 4, 9, 16, 10, 4.6, 0, mats.warmCream);
      // Brand rim
      addBox(g, 25, 1.2, 25, 0, 9.6, 0, mats.brewGreen);
      addBox(g, 16, 1.4, 15, 0, 9.7, 0, mats.darkRoof);
      // 4 Corner Floodlight Towers
      [[-11, -11], [11, -11], [-11, 11], [11, 11]].forEach(([fx, fz]) => {
        addCyl(g, 0.35, 0.5, 15, fx, 7.5, fz, mats.steel, 6);
        addBox(g, 2.4, 1.2, 0.6, fx, 15.2, fz, mats.goldBright);
      });
      const sign = mats.createSignMesh(cfg.signText ?? 'BREW ARENA', 11, 2.2);
      sign.position.set(0, 11.5, 12.6);
      g.add(sign);
      break;
    }

    case 'brew_tower_hq': {
      // Grand Podium
      addBox(g, 26, 6, 26, 0, 3.1, 0, mats.warmCream);
      // Tier 1 Skyscraper
      addBox(g, 19, 16, 19, 0, 14, 0, mats.glass);
      // Tier 2 Skyscraper
      addBox(g, 13, 11, 13, 0, 27.5, 0, mats.brewGreen);
      // Golden Crown + Spire
      addBox(g, 9, 3, 9, 0, 34.5, 0, mats.goldBright);
      addCyl(g, 0.2, 1.4, 9, 0, 40.5, 0, mats.goldBright, 8);
      // Golden trim bands
      [10, 16, 22].forEach((y) => addBox(g, 19.6, 0.65, 19.6, 0, y, 0, mats.amberGold));
      const sign = mats.createSignMesh(cfg.signText ?? 'BREW CITY HQ', 14, 2.8, '#F59E0B', '#1E293B');
      sign.position.set(0, 8.2, 13.2);
      g.add(sign);
      break;
    }

    case 'golden_cup': {
      // Marble Pedestal
      addCyl(g, 3.2, 3.8, 1.2, 0, 0.7, 0, mats.warmCream, 12);
      addCyl(g, 2.4, 2.8, 1.2, 0, 1.8, 0, mats.brewGreen, 12);
      // Rotating Giant Golden Teacup
      const cupGroup = new THREE.Group();
      cupGroup.position.set(0, 4.4, 0);
      addCyl(cupGroup, 2.0, 1.35, 3.2, 0, 0, 0, mats.goldBright, 14);
      // Cup handle (torus)
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.25, 8, 14), mats.goldBright);
      handle.position.set(1.85, 0, 0);
      cupGroup.add(handle);
      // Tea surface inside
      addCyl(cupGroup, 1.8, 1.8, 0.2, 0, 1.45, 0, mats.brewGreen, 12);
      g.add(cupGroup);
      animRefs.goldenCup = cupGroup;

      const sign = mats.createSignMesh('WELCOME TO BREW CITY', 8.5, 1.6, '#16A34A', '#FEF08A');
      sign.position.set(0, 1.8, 3.2);
      g.add(sign);
      break;
    }

    case 'airport': {
      // Main Terminal
      addBox(g, 24, 6.5, 12, -8, 3.4, 4, mats.warmCream);
      addBox(g, 25, 0.9, 13, -8, 7.0, 4, mats.brewGreen);
      addBox(g, 20, 3.0, 0.3, -8, 3.2, 10.1, mats.glass);
      // ATC Control Tower
      addCyl(g, 1.8, 2.3, 12, 12, 6.1, 4, mats.warmCream, 8);
      addCyl(g, 3.2, 2.2, 2.4, 12, 13.0, 4, mats.glass, 8);
      addCyl(g, 3.4, 3.4, 0.5, 12, 14.4, 4, mats.brewGreen, 8);
      // Runway Strip along waterfront
      addBox(g, 42, 0.2, 8.5, 0, 0.2, -10, mats.asphalt);
      for (let rx = -18; rx <= 18; rx += 5) {
        addBox(g, 2.6, 0.24, 0.45, rx, 0.22, -10, mats.white);
      }
      // Animated Jet Plane
      const plane = new THREE.Group();
      addCyl(plane, 0.7, 0.7, 7.5, 0, 1.2, 0, mats.white, 10).rotation.z = Math.PI / 2;
      addBox(plane, 1.6, 0.18, 7.2, 0, 1.1, 0, mats.brewGreen); // Wings
      addBox(plane, 1.1, 1.8, 0.22, -3.2, 2.0, 0, mats.amberGold); // Tail fin
      plane.position.set(-14, 0.2, -10);
      g.add(plane);
      animRefs.airplane = plane;

      const sign = mats.createSignMesh(cfg.signText ?? 'BREW AIRPORT', 12, 2.2);
      sign.position.set(-8, 8.6, 10.4);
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

      const sign = mats.createSignMesh(cfg.signText ?? 'CITY 2: NEON HARBOR', 7.5, 1.6, '#0F172A', '#38BDF8', 'FUTURE UPDATE');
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
