import * as THREE from 'three';
import {
  CITY_1_ENTITIES,
  CITY_PALETTE,
  CITY_ROADS,
  CITY_THEMES,
  CityEntityConfig,
  CityThemeId,
  ZoneId,
} from '@/data/cities/city1-brew-city';
import { MaterialLibrary } from './Materials';
import {
  AnimatedRefs,
  buildLockedSilhouette,
  buildUnlockedPrefab,
  BuiltEntity,
} from './Prefabs';

export type TimeOfDayLabel = 'Day' | 'Sunset' | 'Night' | 'Dawn';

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

interface PadVisual {
  label: string;
  cost: number;
  lastPaid: number;
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
  fillBar: THREE.Mesh;
}

export interface NextGoalInfo {
  id: string;
  label: string;
  cost: number;
  zone: ZoneId;
  padWorldPos: THREE.Vector3;
}

function fmtShortMoney(n: number): string {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 10_000) return `$${(n / 1_000).toFixed(1)}K`;
  return `$${Math.floor(n).toLocaleString()}`;
}

export class CityBuilder {
  public readonly scene: THREE.Scene;
  public readonly mats = new MaterialLibrary();
  public readonly entities = new Map<string, BuiltEntity>();
  public readonly clickablePads: THREE.Object3D[] = [];

  private readonly animRefs: AnimatedRefs = { conveyorItems: [], yachts: [] };
  private readonly traffic: TrafficCar[] = [];
  private readonly confetti: ConfettiPiece[] = [];
  private readonly padVisuals = new Map<string, PadVisual>();
  private readonly nextGoalBeacon = new THREE.Group();

  private hemiLight!: THREE.HemisphereLight;
  private sunLight!: THREE.DirectionalLight;
  private landMesh!: THREE.Mesh;
  private oceanMesh!: THREE.Mesh;
  private lampBulbMat!: THREE.MeshLambertMaterial;

  private activeTheme: CityThemeId = 'brew-city';
  private dayCyclePhase = 0.08; // 0..1 full 240s cycle
  private elapsed = 0;
  private readonly skyColor = new THREE.Color(CITY_PALETTE.skyClear);
  private readonly cDay = new THREE.Color();
  private readonly cSunset = new THREE.Color();
  private readonly cNight = new THREE.Color();

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.setupAtmosphere();
    this.buildTerrainAndOcean();
    this.buildRoadNetwork();
    this.buildInstancedProps();
    this.buildAmbientTraffic();
    this.buildAllZones();
    this.buildNextGoalBeacon();
    this.refreshNextGoalBeacon();
    this.setCityTheme('brew-city');
  }

  private setupAtmosphere() {
    this.scene.background = this.skyColor;
    this.scene.fog = new THREE.FogExp2(CITY_PALETTE.skyClear, 0.003);

    this.hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0xfef3c7, 1.0);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff7ed, 1.15);
    this.sunLight.position.set(60, 95, 50);
    this.scene.add(this.sunLight);
  }

  public setCityTheme(theme: CityThemeId) {
    this.activeTheme = theme;
    const t = CITY_THEMES[theme];
    this.cDay.setHex(t.daySky);
    this.cSunset.setHex(t.sunsetSky);
    this.cNight.setHex(t.nightSky);
    if (this.landMesh) (this.landMesh.material as THREE.MeshLambertMaterial).color.setHex(t.grass);
    if (this.oceanMesh) (this.oceanMesh.material as THREE.MeshLambertMaterial).color.setHex(t.ocean);
    this.updateDayNightLighting(0);
  }

  public cycleTimeOfDay(): TimeOfDayLabel {
    // Jump smoothly between Day -> Sunset -> Night
    if (this.dayCyclePhase < 0.45) this.dayCyclePhase = 0.52;
    else if (this.dayCyclePhase < 0.72) this.dayCyclePhase = 0.78;
    else this.dayCyclePhase = 0.1;
    this.updateDayNightLighting(0);
    return this.getTimeOfDay();
  }

  public getTimeOfDay(): TimeOfDayLabel {
    if (this.dayCyclePhase < 0.46) return 'Day';
    if (this.dayCyclePhase < 0.66) return 'Sunset';
    if (this.dayCyclePhase < 0.9) return 'Night';
    return 'Dawn';
  }

  private updateDayNightLighting(dt: number) {
    // Complete smooth cycle every 240 seconds
    this.dayCyclePhase = (this.dayCyclePhase + dt / 240) % 1;
    const p = this.dayCyclePhase;

    let sunInt = 1.15;
    let hemiInt = 1.0;
    let nightGlow = 0.25;

    if (p < 0.45) {
      this.skyColor.copy(this.cDay);
    } else if (p < 0.62) {
      const k = (p - 0.45) / 0.17;
      this.skyColor.lerpColors(this.cDay, this.cSunset, k);
      sunInt = 1.15 - k * 0.35;
      hemiInt = 1.0 - k * 0.25;
      nightGlow = 0.25 + k * 0.5;
    } else if (p < 0.74) {
      const k = (p - 0.62) / 0.12;
      this.skyColor.lerpColors(this.cSunset, this.cNight, k);
      sunInt = 0.8 - k * 0.5;
      hemiInt = 0.75 - k * 0.35;
      nightGlow = 0.75 + k * 0.65;
    } else if (p < 0.88) {
      this.skyColor.copy(this.cNight);
      sunInt = 0.3;
      hemiInt = 0.42;
      nightGlow = 1.4;
    } else {
      const k = (p - 0.88) / 0.12;
      this.skyColor.lerpColors(this.cNight, this.cDay, k);
      sunInt = 0.3 + k * 0.85;
      hemiInt = 0.42 + k * 0.58;
      nightGlow = 1.4 - k * 1.15;
    }

    this.scene.background = this.skyColor;
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(this.skyColor);
    }
    this.sunLight.intensity = sunInt;
    this.hemiLight.intensity = hemiInt;
    if (this.lampBulbMat) {
      this.lampBulbMat.emissiveIntensity = nightGlow;
    }
  }

  private buildTerrainAndOcean() {
    this.landMesh = new THREE.Mesh(
      new THREE.BoxGeometry(240, 1, 245),
      new THREE.MeshLambertMaterial({ color: CITY_PALETTE.parkGrass })
    );
    this.landMesh.position.set(0, -0.5, -52.5);
    this.scene.add(this.landMesh);

    const promenade = new THREE.Mesh(new THREE.BoxGeometry(164, 0.24, 40), this.mats.sidewalk);
    promenade.position.set(0, 0.02, -155);
    this.scene.add(promenade);

    this.oceanMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(360, 180),
      new THREE.MeshLambertMaterial({ color: CITY_PALETTE.coastalBlue })
    );
    this.oceanMesh.rotation.x = -Math.PI / 2;
    this.oceanMesh.position.set(0, -0.15, -264);
    this.scene.add(this.oceanMesh);

    const harborBay = new THREE.Mesh(new THREE.PlaneGeometry(34, 24), this.mats.coastalBlue);
    harborBay.rotation.x = -Math.PI / 2;
    harborBay.position.set(-58, 0.16, -172);
    this.scene.add(harborBay);

    const z1Pad = new THREE.Mesh(new THREE.BoxGeometry(26, 0.2, 14), this.mats.sidewalk);
    z1Pad.position.set(0, 0.04, 3);
    this.scene.add(z1Pad);

    [-11, 11].forEach((sx) => {
      const walk = new THREE.Mesh(new THREE.BoxGeometry(4, 0.2, 85), this.mats.sidewalk);
      walk.position.set(sx, 0.04, -82.5);
      this.scene.add(walk);
    });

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

    const stripeGeo = new THREE.BoxGeometry(0.65, 0.05, 3.2);
    [
      [0, 15],
      [-5.5, -36],
      [5.5, -36],
      [0, -130],
    ].forEach(([cx, cz]) => {
      for (let i = -2; i <= 2; i++) {
        const s = new THREE.Mesh(stripeGeo, this.mats.white);
        s.position.set(cx + i * 1.2, 0.09, cz);
        this.scene.add(s);
      }
    });
  }

  private buildInstancedProps() {
    const treePositions: [number, number][] = [];
    for (let z = -120; z <= -46; z += 11) treePositions.push([0, z]);
    for (let x = -74; x <= 74; x += 12) {
      treePositions.push([x, 24]);
      treePositions.push([x, -30.5]);
    }
    for (let z = -124; z <= 6; z += 13) {
      treePositions.push([-72, z]);
      treePositions.push([72, z]);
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

    const lampPositions: [number, number][] = [];
    for (let x = -66; x <= 66; x += 16) {
      lampPositions.push([x, 9.4]);
      lampPositions.push([x, -124.5]);
    }
    for (let z = -118; z <= -46; z += 18) {
      lampPositions.push([-10.2, z]);
      lampPositions.push([10.2, z]);
    }

    this.lampBulbMat = new THREE.MeshLambertMaterial({
      color: CITY_PALETTE.goldBright,
      emissive: new THREE.Color(0xfbbf24),
      emissiveIntensity: 0.35,
    });

    const poleMesh = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.1, 0.14, 4.4, 6),
      this.mats.darkRoof,
      lampPositions.length
    );
    const bulbMesh = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.36, 8, 8),
      this.lampBulbMat,
      lampPositions.length
    );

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
    const carColors = [0x3b82f6, 0xf59e0b, 0x10b981, 0x8b5cf6, 0x06b6d4, 0xf97316];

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

  private drawPadCanvas(canvas: HTMLCanvasElement, label: string, paid: number, cost: number) {
    const ctx = canvas.getContext('2d')!;
    const w = canvas.width;
    const h = canvas.height;
    const remaining = Math.max(0, cost - paid);
    const pct = cost > 0 ? Math.min(1, paid / cost) : 0;

    ctx.fillStyle = paid > 0 ? '#0F172A' : '#DC2626';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = paid > 0 ? '#22C55E' : '#FFFFFF';
    ctx.lineWidth = 10;
    ctx.strokeRect(6, 6, w - 12, h - 12);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 38px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label.toUpperCase().slice(0, 22), w / 2, 50);

    if (paid > 0) {
      ctx.fillStyle = '#4ADE80';
      ctx.font = 'bold 34px system-ui, -apple-system, sans-serif';
      ctx.fillText(`PAID ${fmtShortMoney(paid)} / ${fmtShortMoney(cost)}`, w / 2, 106);

      ctx.fillStyle = '#FEF08A';
      ctx.font = 'bold 34px system-ui, -apple-system, sans-serif';
      ctx.fillText(`LEFT: ${fmtShortMoney(remaining)}`, w / 2, 152);
    } else {
      ctx.fillStyle = '#FEF08A';
      ctx.font = 'bold 46px system-ui, -apple-system, sans-serif';
      ctx.fillText(`BUY ${fmtShortMoney(cost)}`, w / 2, 122);
    }

    const barX = 36;
    const barY = h - 38;
    const barW = w - 72;
    const barH = 20;
    ctx.fillStyle = '#334155';
    ctx.fillRect(barX, barY, barW, barH);
    if (pct > 0) {
      ctx.fillStyle = '#22C55E';
      ctx.fillRect(barX, barY, Math.max(10, barW * pct), barH);
    }
  }

  private createDynamicUnlockPad(cfg: CityEntityConfig): THREE.Group {
    const group = new THREE.Group();

    const base = new THREE.Mesh(
      new THREE.BoxGeometry(2.9, 0.12, 2.9),
      this.mats.get('padRing', CITY_PALETTE.cashGreen, { transparent: true, opacity: 0.85, emissive: 0x16a34a })
    );
    base.position.y = 0.2;
    group.add(base);

    const inner = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.14, 2.3), this.mats.warmCream);
    inner.position.y = 0.2;
    group.add(inner);

    const fillBar = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.17, 2.2), this.mats.cashGreen);
    fillBar.position.set(0, 0.21, 0);
    fillBar.scale.set(0.001, 1, 1);
    fillBar.visible = false;
    group.add(fillBar);

    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 224;
    this.drawPadCanvas(canvas, cfg.label, 0, cfg.cost);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.9, 1.7), new THREE.MeshBasicMaterial({ map: texture }));
    sign.position.set(0, 1.85, 0);
    sign.rotation.x = -0.35;
    group.add(sign);

    this.padVisuals.set(cfg.id, {
      label: cfg.label,
      cost: cfg.cost,
      lastPaid: 0,
      canvas,
      texture,
      fillBar,
    });

    return group;
  }

  public updatePadProgress(id: string, paid: number) {
    const vis = this.padVisuals.get(id);
    if (!vis) return;
    const clamped = Math.max(0, Math.min(vis.cost, Math.floor(paid)));
    if (clamped === vis.lastPaid && clamped > 0) return;

    vis.lastPaid = clamped;
    this.drawPadCanvas(vis.canvas, vis.label, clamped, vis.cost);
    vis.texture.needsUpdate = true;

    const pct = vis.cost > 0 ? clamped / vis.cost : 0;
    if (pct > 0.005) {
      vis.fillBar.visible = true;
      vis.fillBar.scale.set(pct, 1, 1);
      vis.fillBar.position.x = -1.1 * (1 - pct);
    } else {
      vis.fillBar.visible = false;
    }
  }

  private buildNextGoalBeacon() {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.4, 8), this.mats.goldBright);
    cone.rotation.x = Math.PI;
    cone.position.y = 4.2;

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.1, 8), this.mats.goldBright);
    stem.position.y = 5.2;

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.7, 2.15, 24),
      this.mats.get('beaconRing', CITY_PALETTE.amberGold, { transparent: true, opacity: 0.9 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.22;

    this.nextGoalBeacon.add(cone, stem, ring);
    this.nextGoalBeacon.visible = false;
    this.scene.add(this.nextGoalBeacon);
  }

  public getNextBuyableEntity(): NextGoalInfo | null {
    const locked = Array.from(this.entities.values())
      .filter((e) => !e.unlocked && e.config.cost > 0 && e.padGroup)
      .sort((a, b) => (a.config.zone !== b.config.zone ? a.config.zone - b.config.zone : a.config.cost - b.config.cost));

    if (locked.length === 0) return null;
    const next = locked[0];
    const padWorldPos = new THREE.Vector3();
    next.padGroup!.getWorldPosition(padWorldPos);

    return {
      id: next.id,
      label: next.config.label,
      cost: next.config.cost,
      zone: next.config.zone,
      padWorldPos,
    };
  }

  public refreshNextGoalBeacon() {
    const next = this.getNextBuyableEntity();
    if (!next) {
      this.nextGoalBeacon.visible = false;
      return;
    }
    this.nextGoalBeacon.visible = true;
    this.nextGoalBeacon.position.set(next.padWorldPos.x, 0, next.padWorldPos.z);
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
        padGroup = this.createDynamicUnlockPad(cfg);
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

    if (id === 'z6_brew_tower_hq') {
      this.unlockEntity('z6_golden_cup');
      this.unlockEntity('z6_world_portal');
    }

    this.refreshNextGoalBeacon();
  }

  public unlockUpToZone(maxZone: ZoneId) {
    this.entities.forEach((ent) => {
      if (ent.config.zone <= maxZone && !ent.unlocked) this.unlockEntity(ent.id);
    });
    this.refreshNextGoalBeacon();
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
      this.updatePadProgress(ent.id, 0);
    });
    this.refreshNextGoalBeacon();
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
    this.updateDayNightLighting(clampedDt);

    this.entities.forEach((ent) => {
      if (ent.unlocked && ent.popProgress < 1) {
        ent.popProgress = Math.min(1, ent.popProgress + clampedDt * 2.6);
        const t = ent.popProgress;
        const s = t < 0.7 ? (t / 0.7) * 1.12 : 1.12 - ((t - 0.7) / 0.3) * 0.12;
        ent.unlockedGroup.scale.set(1, Math.max(0.05, s), 1);
      }
    });

    if (this.nextGoalBeacon.visible) {
      const bob = Math.sin(this.elapsed * 4.2) * 0.45;
      this.nextGoalBeacon.children[0].position.y = 4.1 + bob;
      this.nextGoalBeacon.children[1].position.y = 5.1 + bob;
      this.nextGoalBeacon.children[0].rotation.y += clampedDt * 2.2;
      const ringPulse = 1 + Math.sin(this.elapsed * 4.5) * 0.1;
      this.nextGoalBeacon.children[2].scale.set(ringPulse, ringPulse, 1);
    }

    this.animRefs.conveyorItems.forEach((crate) => {
      crate.position.x += clampedDt * 3.8;
      if (crate.position.x > 13.5) crate.position.x = -13.5;
    });

    if (this.animRefs.goldenCup) {
      this.animRefs.goldenCup.rotation.y += clampedDt * 0.9;
      this.animRefs.goldenCup.position.y = 4.4 + Math.sin(this.elapsed * 2.2) * 0.25;
    }
    if (this.animRefs.portalRing) this.animRefs.portalRing.rotation.z += clampedDt * 1.4;

    this.animRefs.yachts.forEach((y, idx) => {
      y.position.y = 0.15 + Math.sin(this.elapsed * 2 + idx) * 0.14;
      y.rotation.z = Math.sin(this.elapsed * 1.5 + idx) * 0.04;
    });
    this.oceanMesh.position.y = -0.18 + Math.sin(this.elapsed * 1.2) * 0.06;

    if (this.animRefs.airplane) {
      this.animRefs.airplane.position.x += clampedDt * 9;
      if (this.animRefs.airplane.position.x > 18) this.animRefs.airplane.position.x = -18;
      this.animRefs.airplane.position.y = 0.2 + Math.max(0, (this.animRefs.airplane.position.x - 4) * 0.35);
    }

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
    this.padVisuals.forEach((v) => v.texture.dispose());
    this.padVisuals.clear();
    this.lampBulbMat?.dispose();
    this.mats.dispose();
  }
}
