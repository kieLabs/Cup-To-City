import * as THREE from 'three';
import { CITY_PALETTE } from '@/data/cities/city1-brew-city';
import { audio } from '@/engine/audio/AudioManager';

interface FloatingPopup {
  sprite: THREE.Sprite;
  velY: number;
  life: number;
  maxLife: number;
  baseScaleX: number;
  baseScaleY: number;
}

interface FireworkRocket {
  mesh: THREE.Mesh;
  velY: number;
  targetY: number;
  color: number;
}

interface FireworkSpark {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

export interface RushHourSnapshot {
  active: boolean;
  secondsLeft: number;
  nextInSeconds: number;
}

export interface EffectsCallbacks {
  onRushChange: (snap: RushHourSnapshot) => void;
  onBanner: (text: string) => void;
}

const FIREWORK_COLORS = [
  CITY_PALETTE.amberGold,
  CITY_PALETTE.cashGreen,
  0x38bdf8,
  0xf43f5e,
  0xa855f7,
  0xfef08a,
];

const RUSH_DURATION = 25;
const RUSH_COOLDOWN = 90;

export class EffectsManager {
  private readonly scene: THREE.Scene;
  private readonly callbacks: EffectsCallbacks;

  private readonly popups: FloatingPopup[] = [];
  private readonly rockets: FireworkRocket[] = [];
  private readonly sparks: FireworkSpark[] = [];
  private readonly materialCache = new Map<string, THREE.SpriteMaterial>();
  private readonly sparkGeo = new THREE.BoxGeometry(0.42, 0.42, 0.42);
  private readonly rocketGeo = new THREE.BoxGeometry(0.32, 1.1, 0.32);
  private readonly colorMatCache = new Map<number, THREE.MeshBasicMaterial>();

  // Rush Hour Event state (first event arrives at 45s so players feel it early)
  private rushActive = false;
  private rushTimer = 45;
  private lastRushHash = '';

  // Continuous Fireworks Show timer
  private showRemaining = 0;
  private nextRocketTimer = 0;
  private showCenter = new THREE.Vector3(0, 0, -152);

  constructor(scene: THREE.Scene, callbacks: EffectsCallbacks) {
    this.scene = scene;
    this.callbacks = callbacks;
    this.emitRushState(true);
  }

  public isRushActive(): boolean {
    return this.rushActive;
  }

  public getCashEventMultiplier(): number {
    return this.rushActive ? 2 : 1;
  }

  public triggerRushHourNow() {
    if (this.rushActive) return;
    this.rushActive = true;
    this.rushTimer = RUSH_DURATION;
    audio.playUnlockFanfare(false);
    this.callbacks.onBanner('RUSH HOUR LIVE — 2X CASH & FAST CUSTOMERS FOR 25S!');
    this.emitRushState(true);
  }

  private getSparkMaterial(color: number): THREE.MeshBasicMaterial {
    if (!this.colorMatCache.has(color)) {
      this.colorMatCache.set(color, new THREE.MeshBasicMaterial({ color }));
    }
    return this.colorMatCache.get(color)!;
  }

  private getPopupMaterial(text: string, fgHex: string, strokeHex: string): THREE.SpriteMaterial {
    const key = `${text}_${fgHex}_${strokeHex}`;
    if (this.materialCache.has(key)) {
      return this.materialCache.get(key)!;
    }

    // Prevent unbounded cache growth over long play sessions
    if (this.materialCache.size > 80) {
      const oldestKey = this.materialCache.keys().next().value;
      if (oldestKey) {
        const oldMat = this.materialCache.get(oldestKey);
        oldMat?.map?.dispose();
        oldMat?.dispose();
        this.materialCache.delete(oldestKey);
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 96;
    const ctx = canvas.getContext('2d')!;

    ctx.font = '900 50px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 12;
    ctx.strokeStyle = strokeHex;
    ctx.strokeText(text, 128, 50);

    ctx.fillStyle = fgHex;
    ctx.fillText(text, 128, 50);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthTest: false,
    });
    this.materialCache.set(key, mat);
    return mat;
  }

  public spawnCashPopup(worldPos: THREE.Vector3, amount: number, isBonus = false) {
    const label =
      amount >= 1_000_000
        ? `+$${(amount / 1_000_000).toFixed(1)}M`
        : amount >= 10_000
          ? `+$${(amount / 1_000).toFixed(1)}K`
          : `+$${Math.floor(amount).toLocaleString()}`;

    const fg = isBonus || this.rushActive ? '#FEF08A' : '#4ADE80';
    const stroke = isBonus || this.rushActive ? '#92400E' : '#052E16';
    this.spawnTextPopup(worldPos, label, fg, stroke, isBonus ? 1.25 : 1.0);
  }

  public spawnTextPopup(
    worldPos: THREE.Vector3,
    text: string,
    fgHex = '#FFFFFF',
    strokeHex = '#0F172A',
    scaleMult = 1.0
  ) {
    // Cap simultaneous sprites for consistent mobile FPS
    if (this.popups.length >= 28) {
      const oldest = this.popups.shift();
      if (oldest) this.scene.remove(oldest.sprite);
    }

    const mat = this.getPopupMaterial(text, fgHex, strokeHex);
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(
      worldPos.x + (Math.random() - 0.5) * 0.9,
      worldPos.y,
      worldPos.z + (Math.random() - 0.5) * 0.6
    );

    const baseScaleX = 2.6 * scaleMult;
    const baseScaleY = 0.98 * scaleMult;
    sprite.scale.set(baseScaleX * 0.4, baseScaleY * 0.4, 1);
    sprite.renderOrder = 20;
    this.scene.add(sprite);

    this.popups.push({
      sprite,
      velY: 2.8,
      life: 0.95,
      maxLife: 0.95,
      baseScaleX,
      baseScaleY,
    });
  }

  // Launch a single firework rocket above a given landmark
  public launchFireworkAt(origin: THREE.Vector3) {
    const color = FIREWORK_COLORS[Math.floor(Math.random() * FIREWORK_COLORS.length)];
    const mesh = new THREE.Mesh(this.rocketGeo, this.getSparkMaterial(color));
    mesh.position.set(
      origin.x + (Math.random() - 0.5) * 26,
      8,
      origin.z + (Math.random() - 0.5) * 20
    );
    this.scene.add(mesh);

    this.rockets.push({
      mesh,
      velY: 34 + Math.random() * 10,
      targetY: 32 + Math.random() * 18,
      color,
    });
  }

  // Trigger grand multi-rocket celebration above City Hall & Waterfront
  public startFireworksShow(durationSeconds = 12, center?: THREE.Vector3) {
    this.showRemaining = Math.max(this.showRemaining, durationSeconds);
    this.nextRocketTimer = 0.05;
    if (center) this.showCenter.copy(center);
    else this.showCenter.set(0, 0, -152);
  }

  private explodeRocket(pos: THREE.Vector3, color: number) {
    const secondary = FIREWORK_COLORS[Math.floor(Math.random() * FIREWORK_COLORS.length)];
    const count = 24;

    for (let i = 0; i < count; i++) {
      // Fibonacci-like spherical burst
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = 10 + Math.random() * 11;

      const vel = new THREE.Vector3(
        Math.sin(phi) * Math.cos(theta) * speed,
        Math.cos(phi) * speed + 3,
        Math.sin(phi) * Math.sin(theta) * speed
      );

      const mat = this.getSparkMaterial(i % 3 === 0 ? secondary : color);
      const mesh = new THREE.Mesh(this.sparkGeo, mat);
      mesh.position.copy(pos);
      this.scene.add(mesh);

      this.sparks.push({
        mesh,
        vel,
        life: 1.15 + Math.random() * 0.4,
        maxLife: 1.55,
      });
    }
  }

  public update(dt: number) {
    const step = Math.min(dt, 0.05);

    // 1. Rush Hour Timer Loop
    this.rushTimer -= step;
    if (this.rushTimer <= 0) {
      if (this.rushActive) {
        this.rushActive = false;
        this.rushTimer = RUSH_COOLDOWN;
        this.callbacks.onBanner('RUSH HOUR ENDED — GREAT EARNINGS!');
      } else {
        this.rushActive = true;
        this.rushTimer = RUSH_DURATION;
        audio.playUnlockFanfare(false);
        this.callbacks.onBanner('RUSH HOUR LIVE — 2X CASH & FAST CUSTOMERS FOR 25S!');
      }
    }
    this.emitRushState(false);

    // 2. Floating Popups
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.life -= step;
      if (p.life <= 0) {
        this.scene.remove(p.sprite);
        this.popups.splice(i, 1);
        continue;
      }

      p.sprite.position.y += p.velY * step;
      p.velY *= 0.94;

      const elapsedRatio = 1 - p.life / p.maxLife;
      const popScale =
        elapsedRatio < 0.18
          ? 0.45 + (elapsedRatio / 0.18) * 0.72
          : elapsedRatio > 0.72
            ? Math.max(0.05, 1.1 - ((elapsedRatio - 0.72) / 0.28) * 0.95)
            : 1.1;
      p.sprite.scale.set(p.baseScaleX * popScale, p.baseScaleY * popScale, 1);
    }

    // 3. Fireworks Show Spawner
    if (this.showRemaining > 0) {
      this.showRemaining -= step;
      this.nextRocketTimer -= step;
      if (this.nextRocketTimer <= 0) {
        this.nextRocketTimer = 0.42;
        this.launchFireworkAt(this.showCenter);
      }
    }

    // 4. Rising Rockets
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.mesh.position.y += r.velY * step;
      if (r.mesh.position.y >= r.targetY) {
        this.explodeRocket(r.mesh.position, r.color);
        this.scene.remove(r.mesh);
        this.rockets.splice(i, 1);
      }
    }

    // 5. Exploding Sparks
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life -= step;
      if (s.life <= 0) {
        this.scene.remove(s.mesh);
        this.sparks.splice(i, 1);
        continue;
      }

      s.vel.y -= 14 * step;
      s.vel.multiplyScalar(0.97);
      s.mesh.position.addScaledVector(s.vel, step);
      s.mesh.rotation.x += 6 * step;
      s.mesh.rotation.y += 5 * step;

      const shrink = Math.max(0.08, s.life / s.maxLife);
      s.mesh.scale.setScalar(shrink);
    }
  }

  private emitRushState(force: boolean) {
    const secs = Math.max(0, Math.ceil(this.rushTimer));
    const snap: RushHourSnapshot = {
      active: this.rushActive,
      secondsLeft: this.rushActive ? secs : 0,
      nextInSeconds: this.rushActive ? 0 : secs,
    };
    const hash = `${snap.active}_${snap.secondsLeft}_${snap.nextInSeconds}`;
    if (force || hash !== this.lastRushHash) {
      this.lastRushHash = hash;
      this.callbacks.onRushChange(snap);
    }
  }

  public reset() {
    this.rushActive = false;
    this.rushTimer = 45;
    this.showRemaining = 0;

    this.popups.forEach((p) => this.scene.remove(p.sprite));
    this.popups.length = 0;

    this.rockets.forEach((r) => this.scene.remove(r.mesh));
    this.rockets.length = 0;

    this.sparks.forEach((s) => this.scene.remove(s.mesh));
    this.sparks.length = 0;

    this.emitRushState(true);
  }

  public dispose() {
    this.reset();
    this.materialCache.forEach((m) => {
      m.map?.dispose();
      m.dispose();
    });
    this.materialCache.clear();
    this.colorMatCache.forEach((m) => m.dispose());
    this.colorMatCache.clear();
    this.sparkGeo.dispose();
    this.rocketGeo.dispose();
  }
}
