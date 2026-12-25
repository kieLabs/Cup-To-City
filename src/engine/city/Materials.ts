import * as THREE from 'three';
import { CITY_PALETTE } from '@/data/cities/city1-brew-city';

export class MaterialLibrary {
  private cache = new Map<string, THREE.MeshLambertMaterial>();

  get(key: string, color: number, options?: { transparent?: boolean; opacity?: number; emissive?: number }) {
    const cacheKey = `${key}_${color}_${options?.opacity ?? 1}_${options?.emissive ?? 0}`;
    if (!this.cache.has(cacheKey)) {
      this.cache.set(
        cacheKey,
        new THREE.MeshLambertMaterial({
          color,
          transparent: options?.transparent ?? false,
          opacity: options?.opacity ?? 1,
          emissive: options?.emissive ? new THREE.Color(options.emissive) : new THREE.Color(0x000000),
          emissiveIntensity: options?.emissive ? 0.35 : 0,
        })
      );
    }
    return this.cache.get(cacheKey)!;
  }

  // Standard semantic materials
  get brewGreen() { return this.get('brewGreen', CITY_PALETTE.brewGreen); }
  get brewDark() { return this.get('brewDark', CITY_PALETTE.brewDark); }
  get amberGold() { return this.get('amberGold', CITY_PALETTE.amberGold); }
  get goldBright() { return this.get('goldBright', CITY_PALETTE.goldBright, { emissive: 0xd97706 }); }
  get warmCream() { return this.get('warmCream', CITY_PALETTE.warmCream); }
  get wood() { return this.get('wood', CITY_PALETTE.woodBrown); }
  get woodLight() { return this.get('woodLight', CITY_PALETTE.woodLight); }
  get cashGreen() { return this.get('cashGreen', CITY_PALETTE.cashGreen, { emissive: 0x15803d }); }
  get lockedSlate() { return this.get('lockedSlate', CITY_PALETTE.lockedSlate, { transparent: true, opacity: 0.88 }); }
  get saleCoral() { return this.get('saleCoral', CITY_PALETTE.saleCoral); }
  get asphalt() { return this.get('asphalt', CITY_PALETTE.asphalt); }
  get sidewalk() { return this.get('sidewalk', CITY_PALETTE.sidewalk); }
  get parkGrass() { return this.get('parkGrass', CITY_PALETTE.parkGrass); }
  get grassDeep() { return this.get('grassDeep', CITY_PALETTE.grassDeep); }
  get coastalBlue() { return this.get('coastalBlue', CITY_PALETTE.coastalBlue); }
  get glass() { return this.get('glass', CITY_PALETTE.glassBlue, { transparent: true, opacity: 0.72 }); }
  get steel() { return this.get('steel', CITY_PALETTE.steelGrey); }
  get darkRoof() { return this.get('darkRoof', CITY_PALETTE.darkRoof); }
  get white() { return this.get('white', CITY_PALETTE.white); }
  get shadowBlob() { return this.get('shadowBlob', 0x0f172a, { transparent: true, opacity: 0.22 }); }

  createSignMesh(
    text: string,
    width: number,
    height: number,
    bgHex = '#16A34A',
    fgHex = '#FFFFFF',
    subtext?: string
  ): THREE.Mesh {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = subtext ? 192 : 128;
    const ctx = canvas.getContext('2d')!;

    // Rounded badge background
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle border
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, canvas.width - 12, canvas.height - 12);

    // Main English label
    ctx.fillStyle = fgHex;
    ctx.font = 'bold 46px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, canvas.width / 2, subtext ? 68 : canvas.height / 2);

    if (subtext) {
      ctx.fillStyle = '#FEF08A';
      ctx.font = 'bold 38px system-ui, -apple-system, sans-serif';
      ctx.fillText(subtext, canvas.width / 2, 134);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshBasicMaterial({ map: texture });
    const geo = new THREE.PlaneGeometry(width, height);
    return new THREE.Mesh(geo, mat);
  }

  createUnlockPadMesh(label: string, cost: number): THREE.Group {
    const group = new THREE.Group();

    const base = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 0.12, 2.8),
      this.get('padRing', CITY_PALETTE.cashGreen, { transparent: true, opacity: 0.85, emissive: 0x16a34a })
    );
    base.position.y = 0.2;
    group.add(base);

    const inner = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 2.2), this.warmCream);
    inner.position.y = 0.2;
    group.add(inner);

    const priceStr = cost >= 1_000_000
      ? `$${(cost / 1_000_000).toFixed(1)}M`
      : cost >= 1_000
        ? `$${(cost / 1_000).toFixed(1)}K`
        : `$${cost}`;

    const sign = this.createSignMesh(label.toUpperCase(), 3.6, 1.35, '#EF4444', '#FFFFFF', `BUY ${priceStr}`);
    sign.position.set(0, 1.6, 0);
    sign.rotation.x = -0.35;
    group.add(sign);

    return group;
  }

  dispose() {
    this.cache.forEach((m) => m.dispose());
    this.cache.clear();
  }
}
