import * as THREE from 'three';
import {
  CITY_1_ENTITIES,
  CITY_PALETTE,
  CITY_ROADS,
  ZoneId,
} from '@/data/cities/city1-brew-city';
import { MaterialLibrary } from './Materials';
import {
  AnimatedRefs,
  buildLockedSilhouette,
  buildUnlockedPrefab,
  BuiltEntity,
} from './Prefabs';

interface TrafficCar {
  mesh: THREE.Group;
  axis: 'x' | 'z';
  speed: number;
  min: number;
  max: number;
}

interface ConfettiPiece {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
}

export class CityBuilder {
  public readonly scene: THREE.Scene;
  public readonly mats = new MaterialLibrary();
  public readonly entities = new Map<string, BuiltEntity>();
  public readonly clickablePads: THREE.Object3D[] = [];

  private readonly animRefs: AnimatedRefs = { conveyorItems: [], yachts: [] };
  private readonly traffic: TrafficCar[] = [];
  private readonly confetti: ConfettiPiece[] = [];
  private oceanMesh!: THREE.Mesh;
  private elapsed = 0;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.setupAtmosphere();
    this.buildTerrainAndOcean();
    this.buildRoadNetwork();
    this.buildInstancedProps();
    this.buildAmbientTraffic();
    this.buildAllZones();
  }

  private setupAtmosphere() {
    this.scene.background = new THREE.Color(CITY_PALETTE.skyClear);
    this.scene.fog = new THREE.FogExp2(CITY_PALETTE.skyClear, 0.0032);

    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0xfef3c7, 1.0);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff7ed, 1.15);
    sun.position.set(60, 95, 50);
    this.scene.add(sun);
  }

  private buildTerrainAndOcean() {
    // Main City Grass Base (X: -120..+120, Z: -175..+70)
    const land = new THREE.Mesh(new THREE.BoxGeometry(240, 1, 245), this.mats.parkGrass);
    land.position.set(0, -0.5, -52.5);
    this.scene.add(land);

    // Waterfront Promenade Concrete Slab (Zone 6 base)
    const promenade = new THREE.Mesh(new THREE.BoxGeometry(164, 0.24, 40), this.mats.sidewalk);
    promenade.position.set(0, 0.02, -155);
    this.scene.add(promenade);

    // Stylized Ocean extending North past Z = -175
    this.oceanMesh = new THREE.Mesh(new THREE.PlaneGeometry(360, 180), this.mats.coastalBlue);
    this.oceanMesh.rotation.x = -Math.PI / 2;
    this.oceanMesh.position.set(0, -0.15, -264);
    this.scene.add(this.oceanMesh);

    // Harbor Water Cutout for Yacht Club Pier
    const harborBay = new THREE.Mesh(new THREE.PlaneGeometry(34, 24), this.mats.coastalBlue);
    harborBay.rotation.x = -Math.PI / 2;
    harborBay.position.set(-58, 0.16, -172);
    this.scene.add(harborBay);

    // Starting Sidewalk Pad (Zone 1)
    const z1Pad = new THREE.Mesh(new THREE.BoxGeometry(26, 0.2, 14), this.mats.sidewalk);
    z1Pad.position.set(0, 0.04, 3);
    this.scene.add(z1Pad);

    // Downtown Sidewalk Strips along Grand Avenue
    [-11, 11].forEach((sx) => {
      const walk = new THREE.Mesh(new THREE.BoxGeometry(4, 0.2, 85), this.mats.sidewalk);
      walk.position.set(sx, 0.04, -82.5);
      this.scene.add(walk);
    });

    // Grand Avenue Central Green Median
    const median = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.26, 82), this.mats.grassDeep);
    median.position.set(0, 0.08, -82.5);
    this.scene.add(median);
  }

  private buildRoadNetwork() {
    const dashGeoX = new THREE.BoxGeometry(2.6, 0.04, 0.28);
    const dashGeoZ = new THREE.BoxGeometry(0.28, 0.04, 2.6);

    CITY_ROADS.forEach((r) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(r.width, 0.08, r.depth), this.mats.asphalt);
      mesh.position.set(r.x, 0.04, r.z);
      this.scene.add(mesh);

      if (r.dashesAxis === 'x') {
        for (let dx = -r.width / 2 + 4; dx < r.width / 2 - 4; dx += 6) {
          const dash = new THREE.Mesh(dashGeoX, this.mats.warmCream);
          dash.position.set(r.x + dx, 0.09, r.z);
          this.scene.add(dash);
        }
      } else if (r.dashesAxis === 'z') {
        for (let dz = -r.depth / 2 + 4; dz < r.depth / 2 - 4; dz += 6) {
          const dash = new THREE.Mesh(dashGeoZ, this.mats.warmCream);
          dash.position.set(r.x, 0.09, r.z + dz);
          this.scene.add(dash);
        }
      }
    });

    // Zebra Crosswalks at Key Intersections
    const stripeGeo = new THREE.BoxGeometry(0.65, 0.05, 3.2);
    const crosswalks: [number, number][] = [
      [0, 15],      // Zone 1 front
      [-5.5, -36],  // Midtown West
      [5.5, -36],   // Midtown East
      [0, -130],    // Skyline Plaza
    ];
    crosswalks.forEach(([cx, cz]) => {
      for (let i = -2; i <= 2; i++) {
        const s = new THREE.Mesh(stripeGeo, this.mats.white);
        s.position.set(cx + i * 1.2, 0.09, cz);
        this.scene.add(s);
      }
    });
  }

  private buildInstancedProps() {
    // Tree Coordinates (Median + Outer Perimeter + Parks)
    const treePositions: [number, number][] = [];
    for (let z = -120; z <= -46; z += 11) treePositions.push([0, z]); // Grand Ave median
    for (let x = -74; x <= 74; x += 12) {
      treePositions.push([x, 24]);  // South border
      treePositions.push([x, -30.5]); // North side of Zone 2-4
    }
    for (let z = -124; z <= 6; z += 13) {
      treePositions.push([-72, z]); // West skyline border
      treePositions.push([72, z]);  // East skyline border
    }

    const count = treePositions.length;
    const trunkMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.28, 0.36, 1.6, 6), this.mats.wood, count);
    const crown1 = new THREE.InstancedMesh(new THREE.ConeGeometry(1.5, 2.8, 7), this.mats.brewGreen, count);
    const crown2 = new THREE.InstancedMesh(new THREE.ConeGeometry(1.1, 2.2, 7), this.mats.grassDeep, count);

    const dummy = new THREE.Object3D();
    treePositions.forEach(([tx, tz], i) => {
      const scale = 0.85 + ((i * 37) % 10) * 0.04;
      dummy.position.set(tx, 0.8 * scale, tz);
      dummy.scale.set(scale, scale, scale);
      dummy.updateMatrix();
      trunkMesh.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, 2.5 * scale, tz);
      dummy.updateMatrix();
      crown1.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, 3.8 * scale, tz);
      dummy.updateMatrix();
      crown2.setMatrixAt(i, dummy.matrix);
    });
    this.scene.add(trunkMesh, crown1, crown2);

    // Streetlights along Main Roads
    const lampPositions: [number, number][] = [];
    for (let x = -66; x <= 66; x += 16) {
      lampPositions.push([x, 9.4]);
      lampPositions.push([x, -124.5]);
    }
    for (let z = -118; z <= -46; z += 18) {
      lampPositions.push([-10.2, z]);
      lampPositions.push([10.2, z]);
    }

    const poleMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.14, 4.4, 6), this.mats.darkRoof, lampPositions.length);
    const bulbMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.32, 8, 8), this.mats.goldBright, lampPositions.length);

    lampPositions.forEach(([lx, lz], i) => {
      dummy.scale.set(1, 1, 1);
      dummy.position.set(lx, 2.2, lz);
      dummy.updateMatrix();
      poleMesh.setMatrixAt(i, dummy.matrix);

      dummy.position.set(lx, 4.5, lz);
      dummy.updateMatrix();
      bulbMesh.setMatrixAt(i, dummy.matrix);
    });
    this.scene.add(poleMesh, bulbMesh);
  }

  private buildAmbientTraffic() {
    const carColors = [0xef4444, 0x3b82f6, 0xf59e0b, 0x10b981, 0x8b5cf6, 0xec4899];

    const createCar = (color: number) => {
      const g = new THREE.Group();
      const bodyMat = this.mats.get(`car_${color}`, color);
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.75, 4.0), bodyMat);
      chassis.position.y = 0.6;
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.65, 2.1), this.mats.glass);
      cabin.position.set(0, 1.25, -0.2);
      g.add(chassis, cabin);
      return g;
    };

    const routes: Array<{ x: number; z: number; axis: 'x' | 'z'; speed: number; min: number; max: number }> = [
      { x: -60, z: 12.6, axis: 'x', speed: 12, min: -78, max: 78 },
      { x: 15, z: 12.6, axis: 'x', speed: 10, min: -78, max: 78 },
      { x: 45, z: 17.4, axis: 'x', speed: -11, min: -78, max: 78 },
      { x: -30, z: -34.2, axis: 'x', speed: 11, min: -66, max: 66 },
      { x: 30, z: -37.8, axis: 'x', speed: -10, min: -66, max: 66 },
      { x: 5.5, z: -55, axis: 'z', speed: -12, min: -124, max: -41 },
      { x: -5.5, z: -105, axis: 'z', speed: 12, min: -124, max: -41 },
      { x: -20, z: -127.6, axis: 'x', speed: 13, min: -78, max: 78 },
    ];

    routes.forEach((rt, idx) => {
      const mesh = createCar(carColors[idx % carColors.length]);
      mesh.position.set(rt.x, 0.1, rt.z);
      if (rt.axis === 'x') mesh.rotation.y = rt.speed > 0 ? Math.PI / 2 : -Math.PI / 2;
      else mesh.rotation.y = rt.speed > 0 ? 0 : Math.PI;
      this.scene.add(mesh);
      this.traffic.push({ mesh, axis: rt.axis, speed: rt.speed, min: rt.min, max: rt.max });
    });
  }

  private buildAllZones() {
    CITY_1_ENTITIES.forEach((cfg) => {
      const root = new THREE.Group();
      root.position.set(...cfg.position);
      if (cfg.rotationY) root.rotation.y = cfg.rotationY;

      const lockedGroup = buildLockedSilhouette(cfg, this.mats);
      const unlockedGroup = buildUnlockedPrefab(cfg, this.mats, this.animRefs);
      const startUnlocked = Boolean(cfg.startUnlocked);

      lockedGroup.visible = !startUnlocked;
      unlockedGroup.visible = startUnlocked;
      root.add(lockedGroup, unlockedGroup);

      let padGroup: THREE.Group | undefined;
      if (!startUnlocked && cfg.cost > 0) {
        padGroup = this.mats.createUnlockPadMesh(cfg.label, cfg.cost);
        const [ox, oz] = cfg.padOffset ?? [0, cfg.size[2] / 2 + 2.2];
        padGroup.position.set(ox, 0, oz);
        padGroup.userData = { entityId: cfg.id };
        padGroup.traverse((child) => {
          child.userData = { entityId: cfg.id };
        });
        root.add(padGroup);
        this.clickablePads.push(padGroup);
      }

      this.scene.add(root);
      this.entities.set(cfg.id, {
        id: cfg.id,
        config: cfg,
        root,
        lockedGroup,
        unlockedGroup,
        padGroup,
        unlocked: startUnlocked,
        popProgress: startUnlocked ? 1 : 0,
      });
    });
  }

  public unlockEntity(id: string) {
    const ent = this.entities.get(id);
    if (!ent || ent.unlocked) return;

    ent.unlocked = true;
    ent.popProgress = 0.01;
    ent.lockedGroup.visible = false;
    ent.unlockedGroup.visible = true;
    ent.unlockedGroup.scale.set(1, 0.05, 1);
    if (ent.padGroup) ent.padGroup.visible = false;

    this.spawnConfetti(ent.root.position.clone().add(new THREE.Vector3(0, 3, 0)));

    // Auto-unlock Finale Monument & World Map when City Hall is bought
    if (id === 'z6_brew_tower_hq') {
      this.unlockEntity('z6_golden_cup');
      this.unlockEntity('z6_world_portal');
    }
  }

  public unlockUpToZone(maxZone: ZoneId) {
    this.entities.forEach((ent) => {
      if (ent.config.zone <= maxZone && !ent.unlocked) {
        this.unlockEntity(ent.id);
      }
    });
  }

  public resetToActOne() {
    this.entities.forEach((ent) => {
      const keep = Boolean(ent.config.startUnlocked);
      ent.unlocked = keep;
      ent.popProgress = keep ? 1 : 0;
      ent.lockedGroup.visible = !keep;
      ent.unlockedGroup.visible = keep;
      ent.unlockedGroup.scale.set(1, 1, 1);
      if (ent.padGroup) ent.padGroup.visible = !keep;
    });
  }

  public getOwnershipStats() {
    let unlocked = 0;
    let total = 0;
    let passivePerSec = 0;
    this.entities.forEach((ent) => {
      total++;
      if (ent.unlocked) {
        unlocked++;
        passivePerSec += ent.config.passiveIncomePerSec ?? 0;
      }
    });
    return { unlocked, total, percent: Math.round((unlocked / total) * 100), passivePerSec };
  }

  private spawnConfetti(origin: THREE.Vector3) {
    const colors = [CITY_PALETTE.brewGreen, CITY_PALETTE.amberGold, CITY_PALETTE.cashGreen, 0xffffff];
    const geo = new THREE.BoxGeometry(0.45, 0.45, 0.45);
    for (let i = 0; i < 18; i++) {
      const mat = this.mats.get(`conf_${i % 4}`, colors[i % 4]);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(origin);
      this.scene.add(mesh);
      this.confetti.push({
        mesh,
        vel: new THREE.Vector3((Math.random() - 0.5) * 14, 7 + Math.random() * 8, (Math.random() - 0.5) * 14),
        life: 1.2,
      });
    }
  }

  public update(dt: number) {
    const clampedDt = Math.min(dt, 0.05);
    this.elapsed += clampedDt;

    // 1. Building Pop-In Spring Animation
    this.entities.forEach((ent) => {
      if (ent.unlocked && ent.popProgress < 1) {
        ent.popProgress = Math.min(1, ent.popProgress + clampedDt * 2.6);
        const t = ent.popProgress;
        // Overshoot spring curve
        const s = t < 0.7 ? (t / 0.7) * 1.12 : 1.12 - ((t - 0.7) / 0.3) * 0.12;
        ent.unlockedGroup.scale.set(1, Math.max(0.05, s), 1);
      }
    });

    // 2. Factory Conveyor Belt Crates
    this.animRefs.conveyorItems.forEach((crate) => {
      crate.position.x += clampedDt * 3.8;
      if (crate.position.x > 13.5) crate.position.x = -13.5;
    });

    // 3. Rotating Golden Cup Monument & Portal Ring
    if (this.animRefs.goldenCup) {
      this.animRefs.goldenCup.rotation.y += clampedDt * 0.9;
      this.animRefs.goldenCup.position.y = 4.4 + Math.sin(this.elapsed * 2.2) * 0.25;
    }
    if (this.animRefs.portalRing) {
      this.animRefs.portalRing.rotation.z += clampedDt * 1.4;
    }

    // 4. Bobbing Harbor Yachts & Ocean Shimmer
    this.animRefs.yachts.forEach((y, idx) => {
      y.position.y = 0.15 + Math.sin(this.elapsed * 2 + idx) * 0.14;
      y.rotation.z = Math.sin(this.elapsed * 1.5 + idx) * 0.04;
    });
    this.oceanMesh.position.y = -0.18 + Math.sin(this.elapsed * 1.2) * 0.06;

    // 5. Airport Runway Jet Loop
    if (this.animRefs.airplane) {
      this.animRefs.airplane.position.x += clampedDt * 9;
      if (this.animRefs.airplane.position.x > 18) {
        this.animRefs.airplane.position.x = -18;
      }
      const lift = Math.max(0, (this.animRefs.airplane.position.x - 4) * 0.35);
      this.animRefs.airplane.position.y = 0.2 + lift;
    }

    // 6. Ambient City Traffic
    this.traffic.forEach((car) => {
      if (car.axis === 'x') {
        car.mesh.position.x += car.speed * clampedDt;
        if (car.mesh.position.x > car.max) car.mesh.position.x = car.min;
        if (car.mesh.position.x < car.min) car.mesh.position.x = car.max;
      } else {
        car.mesh.position.z += car.speed * clampedDt;
        if (car.mesh.position.z > car.max) car.mesh.position.z = car.min;
        if (car.mesh.position.z < car.min) car.mesh.position.z = car.max;
      }
    });

    // 7. Confetti Burst Physics
    for (let i = this.confetti.length - 1; i >= 0; i--) {
      const c = this.confetti[i];
      c.life -= clampedDt;
      c.vel.y -= 24 * clampedDt;
      c.mesh.position.addScaledVector(c.vel, clampedDt);
      c.mesh.rotation.x += 6 * clampedDt;
      c.mesh.rotation.y += 5 * clampedDt;
      if (c.life <= 0) {
        this.scene.remove(c.mesh);
        this.confetti.splice(i, 1);
      }
    }
  }

  public dispose() {
    this.mats.dispose();
  }
}
