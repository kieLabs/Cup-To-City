import * as THREE from 'three';
import { CityThemeId } from '@/engine/save/EmpireExpansionStore';

export type DayPhase = 'Morning' | 'Day' | 'Sunset' | 'Night';

interface PhasePalette {
  sky: THREE.Color;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  sunColor: THREE.Color;
  hemiInt: number;
  sunInt: number;
}

const PALETTES: Record<DayPhase, PhasePalette> = {
  Morning: {
    sky: new THREE.Color(0xfde68a),
    hemiSky: new THREE.Color(0xfef3c7),
    hemiGround: new THREE.Color(0xfde68a),
    sunColor: new THREE.Color(0xffedd5),
    hemiInt: 0.92,
    sunInt: 1.0,
  },
  Day: {
    sky: new THREE.Color(0xbae6fd),
    hemiSky: new THREE.Color(0xe0f2fe),
    hemiGround: new THREE.Color(0xfef3c7),
    sunColor: new THREE.Color(0xfff7ed),
    hemiInt: 1.0,
    sunInt: 1.18,
  },
  Sunset: {
    sky: new THREE.Color(0xfb923c),
    hemiSky: new THREE.Color(0xfdba74),
    hemiGround: new THREE.Color(0x7c2d12),
    sunColor: new THREE.Color(0xf97316),
    hemiInt: 0.78,
    sunInt: 0.95,
  },
  Night: {
    sky: new THREE.Color(0x0f172a),
    hemiSky: new THREE.Color(0x334155),
    hemiGround: new THREE.Color(0x0f172a),
    sunColor: new THREE.Color(0x93c5fd),
    hemiInt: 0.58,
    sunInt: 0.45,
  },
};

const NEON_HARBOR_NIGHT: PhasePalette = {
  sky: new THREE.Color(0x1e1b4b),
  hemiSky: new THREE.Color(0x6366f1),
  hemiGround: new THREE.Color(0x0f172a),
  sunColor: new THREE.Color(0x38bdf8),
  hemiInt: 0.72,
  sunInt: 0.7,
};

export class DayNightCycle {
  private readonly scene: THREE.Scene;
  private readonly hemiLight: THREE.HemisphereLight | null;
  private readonly sunLight: THREE.DirectionalLight | null;
  private readonly starField: THREE.Points;
  private readonly onPhaseChange: (phase: DayPhase) => void;

  private timeOfDay = 0.28; // Start in crisp bright Day
  private cycleDurationSec = 240; // Full 4-minute day/night loop
  private theme: CityThemeId = 'brew-city';
  private lastPhase: DayPhase = 'Day';

  private readonly tmpSky = new THREE.Color();
  private readonly tmpHemiSky = new THREE.Color();
  private readonly tmpHemiGnd = new THREE.Color();
  private readonly tmpSun = new THREE.Color();

  constructor(scene: THREE.Scene, onPhaseChange: (phase: DayPhase) => void) {
    this.scene = scene;
    this.onPhaseChange = onPhaseChange;

    this.hemiLight =
      (scene.children.find((c) => c instanceof THREE.HemisphereLight) as THREE.HemisphereLight) ?? null;
    this.sunLight =
      (scene.children.find((c) => c instanceof THREE.DirectionalLight) as THREE.DirectionalLight) ?? null;

    // Lightweight night stars overhead
    const starPositions = new Float32Array(90 * 3);
    for (let i = 0; i < 90; i++) {
      starPositions[i * 3] = (Math.random() - 0.5) * 260;
      starPositions[i * 3 + 1] = 85 + Math.random() * 45;
      starPositions[i * 3 + 2] = -60 + (Math.random() - 0.5) * 260;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const mat = new THREE.PointsMaterial({ color: 0xfef08a, size: 1.6, transparent: true, opacity: 0 });
    this.starField = new THREE.Points(geo, mat);
    this.scene.add(this.starField);
  }

  public setTheme(theme: CityThemeId) {
    this.theme = theme;
  }

  public skipToNextPhase() {
    this.timeOfDay = (this.timeOfDay + 0.25) % 1;
  }

  public isNight(): boolean {
    return this.lastPhase === 'Night' || this.theme === 'neon-harbor';
  }

  public update(dt: number) {
    this.timeOfDay = (this.timeOfDay + Math.min(dt, 0.05) / this.cycleDurationSec) % 1;

    const t = this.timeOfDay;
    let fromP: PhasePalette;
    let toP: PhasePalette;
    let alpha = 0;
    let phase: DayPhase = 'Day';

    const nightPal = this.theme === 'neon-harbor' ? NEON_HARBOR_NIGHT : PALETTES.Night;

    if (t < 0.2) {
      fromP = nightPal;
      toP = PALETTES.Morning;
      alpha = t / 0.2;
      phase = alpha > 0.5 ? 'Morning' : 'Night';
    } else if (t < 0.55) {
      fromP = PALETTES.Morning;
      toP = PALETTES.Day;
      alpha = Math.min(1, (t - 0.2) / 0.12);
      phase = 'Day';
    } else if (t < 0.72) {
      fromP = PALETTES.Day;
      toP = PALETTES.Sunset;
      alpha = (t - 0.55) / 0.17;
      phase = alpha > 0.45 ? 'Sunset' : 'Day';
    } else if (t < 0.86) {
      fromP = PALETTES.Sunset;
      toP = nightPal;
      alpha = (t - 0.72) / 0.14;
      phase = alpha > 0.55 ? 'Night' : 'Sunset';
    } else {
      fromP = nightPal;
      toP = nightPal;
      alpha = 0;
      phase = 'Night';
    }

    // In City 2 (Neon Harbor), bias sky subtly toward cool twilight
    this.tmpSky.lerpColors(fromP.sky, toP.sky, alpha);
    if (this.theme === 'neon-harbor') {
      this.tmpSky.lerp(NEON_HARBOR_NIGHT.sky, 0.48);
    }

    this.scene.background = this.tmpSky;
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(this.tmpSky);
    }

    if (this.hemiLight) {
      this.tmpHemiSky.lerpColors(fromP.hemiSky, toP.hemiSky, alpha);
      this.tmpHemiGnd.lerpColors(fromP.hemiGround, toP.hemiGround, alpha);
      this.hemiLight.color.copy(this.tmpHemiSky);
      this.hemiLight.groundColor.copy(this.tmpHemiGnd);
      this.hemiLight.intensity = THREE.MathUtils.lerp(fromP.hemiInt, toP.hemiInt, alpha);
    }

    if (this.sunLight) {
      this.tmpSun.lerpColors(fromP.sunColor, toP.sunColor, alpha);
      this.sunLight.color.copy(this.tmpSun);
      this.sunLight.intensity = THREE.MathUtils.lerp(fromP.sunInt, toP.sunInt, alpha);
      const sunAngle = t * Math.PI * 2;
      this.sunLight.position.set(Math.cos(sunAngle) * 75, Math.max(25, Math.sin(sunAngle) * 95), 50);
    }

    const starMat = this.starField.material as THREE.PointsMaterial;
    const targetStars = phase === 'Night' || this.theme === 'neon-harbor' ? 0.9 : 0;
    starMat.opacity = THREE.MathUtils.lerp(starMat.opacity, targetStars, Math.min(1, dt * 2));

    if (phase !== this.lastPhase) {
      this.lastPhase = phase;
      this.onPhaseChange(phase);
    }
  }

  public dispose() {
    this.scene.remove(this.starField);
    this.starField.geometry.dispose();
    (this.starField.material as THREE.Material).dispose();
  }
}
