import * as THREE from 'three';
import { CITY_PALETTE } from '@/data/cities/city1-brew-city';
import { CityBuilder } from '@/engine/city/CityBuilder';
import { AreaStaffKey } from '@/engine/save/EmpireExpansionStore';

export type CounterZone = 'z1' | 'z2';
export type CounterProductId = 'hot_tea' | 'iced_tea' | 'pastry';
export type ServerRole = 'cashier_z1' | 'tea_runner' | 'food_runner' | 'cashier_z2';

export interface MiniMapActor {
  x: number;
  z: number;
  kind: 'customer' | 'vip' | 'server' | 'cleaner';
}

interface CounterStockItem {
  productId: CounterProductId;
  price: number;
  mesh: THREE.Group;
}

interface TableSlot {
  id: string;
  entityId: string;
  seatPos: THREE.Vector3;
  cupPos: THREE.Vector3;
  occupiedBy: number | null;
  dirty: boolean;
  reservedByCleaner: number | null;
  dirtyCupMesh?: THREE.Group;
  dirtyAlertMesh?: THREE.Mesh;
}

type CustomerState = 'to_queue' | 'queuing' | 'to_table' | 'drinking' | 'leaving';

interface CustomerAgent {
  id: number;
  root: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  heldItem: THREE.Group;
  bubbleMesh: THREE.Mesh;
  state: CustomerState;
  counter: CounterZone;
  queueIndex: number;
  cupsNeeded: number;
  cupsReceived: number;
  isVip: boolean;
  targetPos: THREE.Vector3;
  assignedTable: TableSlot | null;
  drinkTimer: number;
  walkCycle: number;
  speed: number;
}

type ServerState =
  | 'to_post'
  | 'at_post'
  | 'to_fetch'
  | 'fetching'
  | 'to_deposit'
  | 'depositing'
  | 'covering_counter';

interface ServerStaffAgent {
  id: number;
  role: ServerRole;
  assignedCounter: CounterZone;
  root: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  stackAnchor: THREE.Group;
  carried: Array<{ productId: CounterProductId; price: number; mesh: THREE.Group }>;
  state: ServerState;
  fetchProduct: CounterProductId;
  fetchPos: THREE.Vector3;
  depositPos: THREE.Vector3;
  postPos: THREE.Vector3;
  timer: number;
  emptyWaitTimer: number;
  walkCycle: number;
  speed: number;
  maxStack: number;
}

interface AreaWorkerAgent {
  key: string;
  root: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  carriedProp: THREE.Group;
  pointA: THREE.Vector3;
  pointB: THREE.Vector3;
  goingToB: boolean;
  pauseTimer: number;
  walkCycle: number;
  speed: number;
  stationary: boolean;
}

interface DriveThruCarAgent {
  root: THREE.Group;
  waypointIndex: number;
  waitTimer: number;
  served: boolean;
  speed: number;
}

interface BusCommuter {
  root: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  target: THREE.Vector3;
  life: number;
  walkCycle: number;
}

type CleanerState = 'idle' | 'to_table' | 'to_bin';

interface CleanerStaffAgent {
  id: number;
  root: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  heldTrash: THREE.Group;
  state: CleanerState;
  targetTable: TableSlot | null;
  walkCycle: number;
  speed: number;
}

interface FlyingTrash {
  mesh: THREE.Group;
  start: THREE.Vector3;
  end: THREE.Vector3;
  t: number;
}

export interface StaffHudSnapshot {
  servers: number;
  areaWorkers: number;
  cleaners: number;
  serverCost: number;
  cleanerCost: number;
  hrDeskUnlocked: boolean;
  dirtyTables: number;
  waitingCustomers: number;
  z1CounterStock: number;
  z2CounterStock: number;
  maxLaneStack: number;
  nextServerRoleLabel: string;
}

export interface AICallbacks {
  onSpawnCash: (dropPos: THREE.Vector3, amount: number) => void;
  onStaffChange: (snapshot: StaffHudSnapshot) => void;
  onBanner: (text: string) => void;
  onCupServed?: () => void;
  onTableCleaned?: () => void;
}

// Strict Customer Palette: ZERO White and ZERO Red (reserved for AI Servers!)
const CUSTOMER_SHIRTS = [0x2563eb, 0x9333ea, 0x0d9488, 0xea580c, 0x16a34a, 0x0284c7, 0xd97706];
const SERVER_WHITE_SHIRT = 0xffffff;
const SERVER_RED_CAP = 0xdc2626;
const MANAGER_GOLD_CAP = 0xf59e0b;

const TRASH_BIN_POS = new THREE.Vector3(-7.0, 0, 2.0);
const Z1_QUEUE_ANCHOR = new THREE.Vector3(0, 0, 7.6);
const Z2_QUEUE_ANCHOR = new THREE.Vector3(-5.5, 0, -7.8);
const Z1_CASH_DROP = new THREE.Vector3(3.8, 0, 5.5);
const Z2_CASH_DROP = new THREE.Vector3(-1.2, 0, -10.0);
const Z3_CASH_DROP = new THREE.Vector3(-19.5, 0, -4.0);

const DRIVE_THRU_WAYPOINTS = [
  new THREE.Vector3(-53, 0.1, 10),
  new THREE.Vector3(-53, 0.1, -26),
  new THREE.Vector3(-24, 0.1, -26),
  new THREE.Vector3(-24, 0.1, -8), // Pickup Window stop
  new THREE.Vector3(-24, 0.1, 12),
];

const ROLE_ORDER: ServerRole[] = ['cashier_z1', 'tea_runner', 'food_runner', 'cashier_z2'];
const ROLE_LABELS: Record<ServerRole, string> = {
  cashier_z1: 'Cashier (Sells at Counter)',
  tea_runner: 'Tea Runner (Restocks + Backup)',
  food_runner: 'Iced Tea & Burger Runner',
  cashier_z2: 'Cafe Cashier / Flex Runner',
};
const ROLE_TAG: Record<ServerRole, string> = {
  cashier_z1: 'CASHIER',
  tea_runner: 'TEA STAFF',
  food_runner: 'FOOD STAFF',
  cashier_z2: 'CAFE STAFF',
};

const PRODUCT_PRICES: Record<CounterProductId, number> = {
  hot_tea: 5,
  iced_tea: 12,
  pastry: 25,
};

const PRODUCT_STACK_HEIGHT: Record<CounterProductId, number> = {
  hot_tea: 0.34,
  iced_tea: 0.37,
  pastry: 0.28,
};

const ALL_PRODUCTS: CounterProductId[] = ['pastry', 'iced_tea', 'hot_tea'];

export class AISystem {
  private readonly city: CityBuilder;
  private readonly callbacks: AICallbacks;

  private readonly customers: CustomerAgent[] = [];
  private readonly servers: ServerStaffAgent[] = [];
  private readonly areaWorkers: AreaWorkerAgent[] = [];
  private readonly cleaners: CleanerStaffAgent[] = [];
  private readonly tableSlots: TableSlot[] = [];
  private readonly flyingTrash: FlyingTrash[] = [];
  private readonly bubbleCache = new Map<string, THREE.MeshBasicMaterial>();

  // Interactive Drive-Thru Cars + City Commuter Bus + Open HQ Accounting Floor
  private readonly driveThruCars: DriveThruCarAgent[] = [];
  private readonly busCommuters: BusCommuter[] = [];
  private readonly openHQGroup = new THREE.Group();
  private cityBus: THREE.Group | null = null;
  private busState: 'approaching' | 'boarding' | 'departing' | 'cooldown' = 'cooldown';
  private busTimer = 4;
  private dtSpawnTimer = 2.5;
  private openHQBuilt = false;

  private maxStackPerProduct = 8;
  private hiredAreaStaff: Record<AreaStaffKey, number> = {
    z3_drivethru_staff: 0,
    z3_hr_manager: 0,
    z4_factory_staff: 0,
    z4_hr_manager: 0,
    z5_stand_staff: 0,
    z5_hr_manager: 0,
    z6_waterfront_staff: 0,
    z6_hq_accountant: 0,
  };

  private readonly counterStocks: Record<CounterZone, Record<CounterProductId, CounterStockItem[]>> = {
    z1: { hot_tea: [], iced_tea: [], pastry: [] },
    z2: { hot_tea: [], iced_tea: [], pastry: [] },
  };

  private nextId = 1;
  private customerSpawnCount = 0;
  private spawnTimer = 0.8;
  private areaCheckTimer = 0;
  private cleanProgress = 0;
  private lastHudHash = '';

  constructor(city: CityBuilder, callbacks: AICallbacks) {
    this.city = city;
    this.callbacks = callbacks;
    this.city.scene.add(this.openHQGroup);
    this.initTableSlots();
    this.syncAreaWorkers();
    this.emitStaffHud();
  }

  public setMaxStackPerProduct(limit: number) {
    this.maxStackPerProduct = Math.max(8, Math.min(32, limit));
    this.emitStaffHud();
  }

  public syncHiredAreaStaff(counts: Record<AreaStaffKey, number>) {
    this.hiredAreaStaff = { ...counts };
    this.syncAreaWorkers();
  }

  private initTableSlots() {
    this.tableSlots.push(
      {
        id: 't_z1_1',
        entityId: 'z1_table_1',
        seatPos: new THREE.Vector3(-7.5, 0, 7.2),
        cupPos: new THREE.Vector3(-7.5, 1.2, 6.0),
        occupiedBy: null,
        dirty: false,
        reservedByCleaner: null,
      },
      {
        id: 't_z1_2',
        entityId: 'z1_table_2',
        seatPos: new THREE.Vector3(7.5, 0, 7.2),
        cupPos: new THREE.Vector3(7.5, 1.2, 6.0),
        occupiedBy: null,
        dirty: false,
        reservedByCleaner: null,
      }
    );

    [-2.6, 1.0, 4.6].forEach((tx, idx) => {
      this.tableSlots.push({
        id: `t_z2_a_${idx}`,
        entityId: 'z2_dining_1',
        seatPos: new THREE.Vector3(tx, 0, -14.6),
        cupPos: new THREE.Vector3(tx, 1.15, -16.0),
        occupiedBy: null,
        dirty: false,
        reservedByCleaner: null,
      });
    });

    [-2.6, 1.0, 4.6].forEach((tx, idx) => {
      this.tableSlots.push({
        id: `t_z2_b_${idx}`,
        entityId: 'z2_dining_2',
        seatPos: new THREE.Vector3(tx, 0, -22.6),
        cupPos: new THREE.Vector3(tx, 1.15, -24.0),
        occupiedBy: null,
        dirty: false,
        reservedByCleaner: null,
      });
    });
  }

  private getBubbleMaterial(text: string, bg = '#FFFFFF', fg = '#0F172A'): THREE.MeshBasicMaterial {
    const key = `${text}_${bg}_${fg}`;
    if (!this.bubbleCache.has(key)) {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 88;
      const ctx = canvas.getContext('2d')!;

      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.roundRect(6, 6, 244, 76, 22);
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#0F172A';
      ctx.stroke();

      ctx.fillStyle = fg;
      ctx.font = 'bold 28px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 128, 45);

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      this.bubbleCache.set(key, new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
    }
    return this.bubbleCache.get(key)!;
  }

  public createProductProp(productId: CounterProductId): THREE.Group {
    const g = new THREE.Group();
    const mats = this.city.mats;

    if (productId === 'pastry') {
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.22, 0.04, 10), mats.white);
      plate.position.y = 0.02;
      const bottomBun = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.19, 0.08, 10), mats.amberGold);
      bottomBun.position.y = 0.08;
      const patty = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.06, 10), mats.wood);
      patty.position.y = 0.14;
      const lettuce = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.035, 10), mats.parkGrass);
      lettuce.position.y = 0.19;
      const topBun = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), mats.amberGold);
      topBun.scale.set(1, 0.5, 1);
      topBun.position.y = 0.23;
      g.add(plate, bottomBun, patty, lettuce, topBun);
    } else if (productId === 'iced_tea') {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.32, 10), mats.glass);
      body.position.y = 0.16;
      const drink = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.1, 0.23, 10),
        mats.get('icedTeaLiquid', 0x0284c7)
      );
      drink.position.y = 0.13;
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.04, 10), mats.white);
      lid.position.y = 0.33;
      const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.18, 6), mats.brewGreen);
      straw.position.set(0.04, 0.39, 0);
      straw.rotation.z = -0.15;
      g.add(body, drink, lid, straw);
    } else {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.3, 10), mats.warmCream);
      body.position.y = 0.15;
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.135, 0.11, 10), mats.brewGreen);
      sleeve.position.y = 0.14;
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.17, 0.05, 10), mats.white);
      lid.position.y = 0.31;
      g.add(body, sleeve, lid);
    }

    return g;
  }

  private createDeliveryBoxProp(color: number): THREE.Group {
    const g = new THREE.Group();
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.42, 0.48),
      this.city.mats.get(`dbox_${color}`, color)
    );
    box.position.y = 0.21;
    const tape = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 0.14), this.city.mats.warmCream);
    tape.position.y = 0.24;
    g.add(box, tape);
    return g;
  }

  private createTrashCupProp(): THREE.Group {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.11, 0.28, 8), this.city.mats.lockedSlate);
    body.position.y = 0.14;
    g.add(body);
    return g;
  }

  // ==================== VERTICAL STACKED COUNTER LANES ====================

  private getColumnBasePos(counter: CounterZone, productId: CounterProductId): THREE.Vector3 {
    if (counter === 'z1') {
      const x = productId === 'hot_tea' ? -1.3 : productId === 'iced_tea' ? -0.15 : 0.72;
      return new THREE.Vector3(x, 1.26, 5.95);
    }
    const x = productId === 'hot_tea' ? -7.7 : productId === 'iced_tea' ? -5.5 : -3.3;
    return new THREE.Vector3(x, 1.43, -10.0);
  }

  public hasCounterSpace(counter: CounterZone, productId?: CounterProductId): boolean {
    if (productId) {
      return this.counterStocks[counter][productId].length < this.maxStackPerProduct;
    }
    return ALL_PRODUCTS.some((p) => this.counterStocks[counter][p].length < this.maxStackPerProduct);
  }

  public getCounterStockCount(counter: CounterZone): number {
    const bucket = this.counterStocks[counter];
    return bucket.hot_tea.length + bucket.iced_tea.length + bucket.pastry.length;
  }

  public getNextCounterDropPos(counter: CounterZone, productId: CounterProductId): THREE.Vector3 {
    const col = this.counterStocks[counter][productId];
    const base = this.getColumnBasePos(counter, productId);
    const stepH = PRODUCT_STACK_HEIGHT[productId];
    return new THREE.Vector3(base.x, base.y + col.length * stepH, base.z);
  }

  public placeItemOnCounter(counter: CounterZone, productId: CounterProductId, price: number): boolean {
    const col = this.counterStocks[counter][productId];
    if (col.length >= this.maxStackPerProduct) return false;

    const pos = this.getNextCounterDropPos(counter, productId);
    const mesh = this.createProductProp(productId);
    mesh.position.copy(pos);
    this.city.scene.add(mesh);

    col.push({ productId, price, mesh });
    this.emitStaffHud();
    return true;
  }

  private popTopItemFromCounter(counter: CounterZone): { productId: CounterProductId; price: number } | null {
    const bucket = this.counterStocks[counter];
    for (const prodId of ALL_PRODUCTS) {
      const col = bucket[prodId];
      if (col.length > 0) {
        const item = col.pop()!;
        this.city.scene.remove(item.mesh);
        this.emitStaffHud();
        return { productId: item.productId, price: item.price };
      }
    }
    return null;
  }

  public serveFromCounterStock(
    counter: CounterZone
  ): { targetPos: THREE.Vector3; cashPos: THREE.Vector3; payout: number; isVip: boolean; productId: CounterProductId } | null {
    if (this.getCounterStockCount(counter) === 0) return null;
    const front = this.customers.find(
      (c) => c.counter === counter && c.state === 'queuing' && c.queueIndex === 0
    );
    if (!front) return null;

    const taken = this.popTopItemFromCounter(counter);
    if (!taken) return null;

    const res = this.deliverToCustomer(front, counter, taken.price, taken.productId);
    this.callbacks.onCupServed?.();
    return { ...res, productId: taken.productId };
  }

  // ==================== HUMANOID BUILDERS ====================

  private buildServerUniformHumanoid(tagText: string, isManager = false) {
    const mats = this.city.mats;
    const root = new THREE.Group();
    const skinMat = mats.get('aiSkin', 0xfdba74);
    const whiteMat = mats.get('serverWhiteShirt', SERVER_WHITE_SHIRT);
    const capColor = isManager ? MANAGER_GOLD_CAP : SERVER_RED_CAP;
    const capMat = mats.get(`uniformCap_${capColor}`, capColor);
    const trimMat = mats.get('serverRedCap', SERVER_RED_CAP);

    const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.55, 12), mats.shadowBlob);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.16;
    root.add(shadow);

    const legGeo = new THREE.BoxGeometry(0.22, 0.6, 0.22);
    const leftLeg = new THREE.Mesh(legGeo, mats.darkRoof);
    leftLeg.position.set(-0.15, 0.45, 0);
    const rightLeg = new THREE.Mesh(legGeo, mats.darkRoof);
    rightLeg.position.set(0.15, 0.45, 0);
    root.add(leftLeg, rightLeg);

    // Crisp White Uniform Shirt + Red Tie/Apron + Red Cap (Gold Cap for HR Managers)
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.8, 0.4), whiteMat);
    torso.position.y = 1.1;
    const redTie = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.46, 0.06), trimMat);
    redTie.position.set(0, 1.12, 0.21);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), skinMat);
    head.position.y = 1.8;

    const capTop = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.18, 0.56), capMat);
    capTop.position.y = 2.1;
    const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.07, 0.26), capMat);
    capBrim.position.set(0, 2.02, 0.34);

    root.add(torso, redTie, head, capTop, capBrim);

    const tag = new THREE.Mesh(
      new THREE.PlaneGeometry(1.65, 0.44),
      this.getBubbleMaterial(tagText, isManager ? '#F59E0B' : '#DC2626', isManager ? '#0F172A' : '#FFFFFF')
    );
    tag.position.set(0, 2.75, 0);
    root.add(tag);

    return { root, leftLeg, rightLeg };
  }

  private buildLowPolyHumanoid(
    shirtColor: number,
    hatColor?: number,
    isVip = false,
    badge?: { text: string; bg: string; fg: string }
  ) {
    const mats = this.city.mats;
    const root = new THREE.Group();
    const skinMat = mats.get('aiSkin', 0xfdba74);
    const shirtMat = mats.get(`shirt_${shirtColor}`, shirtColor);

    const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.55, 12), mats.shadowBlob);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.16;
    root.add(shadow);

    const legGeo = new THREE.BoxGeometry(0.22, 0.6, 0.22);
    const leftLeg = new THREE.Mesh(legGeo, mats.darkRoof);
    leftLeg.position.set(-0.15, 0.45, 0);
    const rightLeg = new THREE.Mesh(legGeo, mats.darkRoof);
    rightLeg.position.set(0.15, 0.45, 0);
    root.add(leftLeg, rightLeg);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.78, 0.38), shirtMat);
    torso.position.y = 1.1;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), skinMat);
    head.position.y = 1.8;
    root.add(torso, head);

    if (isVip) {
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.2, 0.22, 6), mats.goldBright);
      crown.position.y = 2.18;
      root.add(crown);
    } else if (hatColor !== undefined) {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.16, 0.54), mats.get(`hat_${hatColor}`, hatColor));
      cap.position.y = 2.08;
      root.add(cap);
    }

    if (badge) {
      const tag = new THREE.Mesh(
        new THREE.PlaneGeometry(1.5, 0.46),
        this.getBubbleMaterial(badge.text, badge.bg, badge.fg)
      );
      tag.position.set(0, 2.75, 0);
      root.add(tag);
    }

    return { root, leftLeg, rightLeg };
  }

  // ==================== OPEN-VIEW BREW HQ ACCOUNTING FLOOR ====================

  private ensureOpenHQAccountingFloor() {
    if (this.openHQBuilt) return;
    if (!this.city.entities.get('z3_hq_office')?.unlocked) return;

    this.openHQBuilt = true;
    const mats = this.city.mats;

    // Open-air sunlit glass HQ Accounting Terrace right in front of Brew HQ Office
    const floor = new THREE.Mesh(new THREE.BoxGeometry(14, 0.18, 6.2), mats.warmCream);
    floor.position.set(-38.5, 0.18, -2.5);
    this.openHQGroup.add(floor);

    const curb = new THREE.Mesh(new THREE.BoxGeometry(14.3, 0.32, 0.25), mats.brewGreen);
    curb.position.set(-38.5, 0.32, 0.65);
    this.openHQGroup.add(curb);

    // 4 Open Accounting Workstations with Monitors & Green Cash Ledgers
    [-43.2, -40.1, -37.0, -33.9].forEach((dx) => {
      const desk = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.9, 1.2), mats.woodLight);
      desk.position.set(dx, 0.65, -3.1);
      const monitor = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.55, 0.1), mats.glass);
      monitor.position.set(dx, 1.4, -3.35);
      const ledger = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.38), mats.cashGreen);
      ledger.position.set(dx + 0.55, 1.15, -2.9);
      this.openHQGroup.add(desk, monitor, ledger);
    });

    const sign = mats.createSignMesh('HQ ACCOUNTS & HR', 6.5, 1.15, '#0F172A', '#4ADE80');
    sign.position.set(-38.5, 2.6, -5.2);
    this.openHQGroup.add(sign);
  }

  // ==================== INTERACTIVE DRIVE-THRU CARS & CITY BUS STAND ====================

  private updateDriveThruCars(dt: number) {
    if (!this.city.entities.get('z3_drivethru_window')?.unlocked) return;

    this.dtSpawnTimer -= dt;
    if (this.dtSpawnTimer <= 0 && this.driveThruCars.length < 3) {
      this.dtSpawnTimer = 5.2;
      const colors = [0x3b82f6, 0x10b981, 0xa855f7, 0xf59e0b, 0x0ea5e9];
      const col = colors[Math.floor(Math.random() * colors.length)];
      const car = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.8, 4.1), this.city.mats.get(`dtcar_${col}`, col));
      body.position.y = 0.6;
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.65, 2.1), this.city.mats.glass);
      cabin.position.set(0, 1.25, -0.2);
      car.add(body, cabin);
      car.position.copy(DRIVE_THRU_WAYPOINTS[0]);
      this.city.scene.add(car);

      this.driveThruCars.push({
        root: car,
        waypointIndex: 1,
        waitTimer: 0,
        served: false,
        speed: 9.5,
      });
    }

    for (let i = this.driveThruCars.length - 1; i >= 0; i--) {
      const car = this.driveThruCars[i];
      const target = DRIVE_THRU_WAYPOINTS[car.waypointIndex];
      const dx = target.x - car.root.position.x;
      const dz = target.z - car.root.position.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 0.4) {
        if (car.waypointIndex === 3 && !car.served) {
          // Stopped at Drive-Thru Window — serve Brew Box & drop cash!
          car.waitTimer += dt;
          const staffSpeedBoost = 1 + (this.hiredAreaStaff.z3_drivethru_staff ?? 0) * 0.4;
          if (car.waitTimer >= 1.8 / staffSpeedBoost) {
            car.served = true;
            this.callbacks.onSpawnCash(Z3_CASH_DROP, 60);
            this.callbacks.onCupServed?.();
            car.waypointIndex++;
          }
          continue;
        }

        car.waypointIndex++;
        if (car.waypointIndex >= DRIVE_THRU_WAYPOINTS.length) {
          this.city.scene.remove(car.root);
          this.driveThruCars.splice(i, 1);
          continue;
        }
      } else {
        const move = Math.min(dist, car.speed * dt);
        car.root.position.x += (dx / dist) * move;
        car.root.position.z += (dz / dist) * move;
        car.root.rotation.y = Math.atan2(dx, dz);
      }
    }
  }

  private updateCityBusStand(dt: number) {
    if (!this.city.entities.get('z5_metro_kiosk')?.unlocked) return;

    if (!this.cityBus) {
      const bus = new THREE.Group();
      const mats = this.city.mats;
      const hull = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.3, 8.2), mats.amberGold);
      hull.position.y = 1.5;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.86, 0.45, 8.25), mats.brewGreen);
      stripe.position.y = 1.25;
      const win = new THREE.Mesh(new THREE.BoxGeometry(2.84, 0.75, 6.8), mats.glass);
      win.position.y = 2.0;
      const sign = mats.createSignMesh('CITY BUS', 2.4, 0.6, '#0F172A', '#FEF08A');
      sign.position.set(0, 2.45, 4.15);
      bus.add(hull, stripe, win, sign);
      bus.position.set(-5.5, 0.1, -118);
      this.city.scene.add(bus);
      this.cityBus = bus;
      this.busState = 'approaching';
    }

    const stopZ = -52;
    if (this.busState === 'approaching') {
      this.cityBus.position.z += dt * 13;
      if (this.cityBus.position.z >= stopZ) {
        this.cityBus.position.z = stopZ;
        this.busState = 'boarding';
        this.busTimer = 3.2;

        // Drop off 5 commuters who walk straight into the Bus/Metro Kiosk!
        for (let i = 0; i < 5; i++) {
          const col = CUSTOMER_SHIRTS[(i + Math.floor(performance.now())) % CUSTOMER_SHIRTS.length];
          const { root, leftLeg, rightLeg } = this.buildLowPolyHumanoid(col);
          root.position.set(-8.2, 0, stopZ - 2.4 + i * 1.2);
          this.city.scene.add(root);
          this.busCommuters.push({
            root,
            leftLeg,
            rightLeg,
            target: new THREE.Vector3(-19 + (i % 2) * 2, 0, stopZ - 2 + i * 0.9),
            life: 4.5,
            walkCycle: 0,
          });
        }
        this.callbacks.onBanner('CITY BUS ARRIVED — COMMUTER RUSH AT BUS STAND!');
        this.callbacks.onSpawnCash(new THREE.Vector3(-12, 0, -52), 250);
      }
    } else if (this.busState === 'boarding') {
      this.busTimer -= dt;
      if (this.busTimer <= 0) this.busState = 'departing';
    } else if (this.busState === 'departing') {
      this.cityBus.position.z += dt * 14;
      if (this.cityBus.position.z >= -41) {
        this.busState = 'cooldown';
        this.busTimer = 8;
        this.cityBus.visible = false;
      }
    } else {
      this.busTimer -= dt;
      if (this.busTimer <= 0) {
        this.cityBus.position.set(-5.5, 0.1, -120);
        this.cityBus.visible = true;
        this.busState = 'approaching';
      }
    }

    for (let i = this.busCommuters.length - 1; i >= 0; i--) {
      const c = this.busCommuters[i];
      c.life -= dt;
      const res = this.moveToward(c.root, c.leftLeg, c.rightLeg, c.target, 4.6, dt, c.walkCycle);
      c.walkCycle = res.walkCycle;
      if (c.life <= 0) {
        this.city.scene.remove(c.root);
        this.busCommuters.splice(i, 1);
      }
    }
  }

  // ==================== CUSTOMERS ====================

  private getQueueFor(counter: CounterZone) {
    return this.customers
      .filter((c) => c.counter === counter && (c.state === 'to_queue' || c.state === 'queuing'))
      .sort((a, b) => a.queueIndex - b.queueIndex);
  }

  private getQueueSlotPos(counter: CounterZone, index: number): THREE.Vector3 {
    if (counter === 'z1') {
      return new THREE.Vector3(Z1_QUEUE_ANCHOR.x + index * 1.15, 0, Z1_QUEUE_ANCHOR.z + (index > 2 ? 0.8 : 0));
    }
    return new THREE.Vector3(Z2_QUEUE_ANCHOR.x + index * 1.1, 0, Z2_QUEUE_ANCHOR.z);
  }

  private spawnCustomer() {
    const cafeUnlocked = Boolean(this.city.entities.get('z2_cafe_shell')?.unlocked);
    const z1Queue = this.getQueueFor('z1');
    const z2Queue = this.getQueueFor('z2');

    let targetCounter: CounterZone = 'z1';
    if (cafeUnlocked && z2Queue.length < 4 && (z1Queue.length >= 3 || Math.random() > 0.45)) {
      targetCounter = 'z2';
    } else if (z1Queue.length >= 5) {
      return;
    }

    this.customerSpawnCount++;
    const isVip = this.customerSpawnCount % 6 === 0;
    const shirtColor = isVip
      ? CITY_PALETTE.amberGold
      : CUSTOMER_SHIRTS[this.customerSpawnCount % CUSTOMER_SHIRTS.length];
    const { root, leftLeg, rightLeg } = this.buildLowPolyHumanoid(shirtColor, undefined, isVip);

    const fromLeft = Math.random() > 0.5;
    root.position.set(fromLeft ? -16 : 16, 0, 9.0);

    const heldItem = this.createProductProp('hot_tea');
    heldItem.position.set(0.32, 1.08, 0.35);
    heldItem.visible = false;
    root.add(heldItem);

    const cupsNeeded = isVip ? 2 : Math.random() > 0.65 ? 2 : 1;
    const bubbleMat = this.getBubbleMaterial(
      isVip ? `VIP ${cupsNeeded}x` : `${cupsNeeded}x Order`,
      isVip ? '#FEF08A' : '#FFFFFF',
      '#0F172A'
    );
    const bubbleMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 0.54), bubbleMat);
    bubbleMesh.position.set(0, 2.75, 0);
    root.add(bubbleMesh);

    const activeQueue = targetCounter === 'z1' ? z1Queue : z2Queue;
    const qIdx = activeQueue.length;

    const agent: CustomerAgent = {
      id: this.nextId++,
      root,
      leftLeg,
      rightLeg,
      heldItem,
      bubbleMesh,
      state: 'to_queue',
      counter: targetCounter,
      queueIndex: qIdx,
      cupsNeeded,
      cupsReceived: 0,
      isVip,
      targetPos: this.getQueueSlotPos(targetCounter, qIdx),
      assignedTable: null,
      drinkTimer: 0,
      walkCycle: 0,
      speed: isVip ? 5.2 : 4.2 + Math.random() * 0.8,
    };

    this.city.scene.add(root);
    this.customers.push(agent);

    if (isVip) {
      this.callbacks.onBanner('VIP CRITIC ARRIVED — SERVE FAST FOR 3X CASH!');
    }
    this.emitStaffHud();
  }

  private reflowQueue(counter: CounterZone) {
    const queue = this.getQueueFor(counter);
    queue.forEach((c, idx) => {
      c.queueIndex = idx;
      c.targetPos.copy(this.getQueueSlotPos(counter, idx));
      if (c.state === 'queuing' && c.root.position.distanceTo(c.targetPos) > 0.25) {
        c.state = 'to_queue';
      }
    });
  }

  private deliverToCustomer(
    front: CustomerAgent,
    counter: CounterZone,
    basePrice: number,
    productId: CounterProductId
  ) {
    front.cupsReceived++;

    front.root.remove(front.heldItem);
    front.heldItem = this.createProductProp(productId);
    front.heldItem.position.set(0.32, 1.08, 0.35);
    front.heldItem.visible = true;
    front.root.add(front.heldItem);

    const remaining = front.cupsNeeded - front.cupsReceived;
    const payout = front.isVip ? basePrice * 3 : basePrice;
    const cashPos = counter === 'z1' ? Z1_CASH_DROP.clone() : Z2_CASH_DROP.clone();
    const targetPos = front.root.position.clone().add(new THREE.Vector3(0, 1.2, 0));

    if (remaining > 0) {
      front.bubbleMesh.material = this.getBubbleMaterial(
        front.isVip ? `VIP ${remaining}x` : `${remaining}x Left`,
        front.isVip ? '#FEF08A' : '#FFFFFF'
      );
    } else {
      const freeTable = this.findAvailableCleanTable();
      if (freeTable) {
        freeTable.occupiedBy = front.id;
        front.assignedTable = freeTable;
        front.state = 'to_table';
        front.targetPos.copy(freeTable.seatPos);
        front.bubbleMesh.material = this.getBubbleMaterial('10/10 Brew!', '#DCFCE7', '#166534');
      } else {
        front.state = 'leaving';
        front.targetPos.set(Math.random() > 0.5 ? 19 : -19, 0, 9.2);
        front.bubbleMesh.material = this.getBubbleMaterial('So Fresh!', '#DCFCE7', '#166534');
      }
      this.reflowQueue(counter);
    }

    this.emitStaffHud();
    return { targetPos, cashPos, payout, isVip: front.isVip };
  }

  private findAvailableCleanTable(): TableSlot | null {
    return (
      this.tableSlots.find((slot) => {
        const ent = this.city.entities.get(slot.entityId);
        return Boolean(ent?.unlocked) && slot.occupiedBy === null && !slot.dirty;
      }) ?? null
    );
  }

  private markTableDirty(slot: TableSlot) {
    slot.dirty = true;
    slot.occupiedBy = null;

    if (!slot.dirtyCupMesh) {
      slot.dirtyCupMesh = this.createTrashCupProp();
      slot.dirtyCupMesh.position.copy(slot.cupPos);
      slot.dirtyCupMesh.rotation.z = 0.45;
      this.city.scene.add(slot.dirtyCupMesh);
    } else {
      slot.dirtyCupMesh.visible = true;
    }

    if (!slot.dirtyAlertMesh) {
      slot.dirtyAlertMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(1.3, 0.48),
        this.getBubbleMaterial('CLEAN ME', '#FEE2E2', '#B91C1C')
      );
      slot.dirtyAlertMesh.position.set(slot.cupPos.x, slot.cupPos.y + 0.95, slot.cupPos.z);
      this.city.scene.add(slot.dirtyAlertMesh);
    } else {
      slot.dirtyAlertMesh.visible = true;
    }

    this.emitStaffHud();
  }

  private clearTableDirty(slot: TableSlot, launchToBin: boolean) {
    slot.dirty = false;
    slot.reservedByCleaner = null;

    if (slot.dirtyCupMesh) slot.dirtyCupMesh.visible = false;
    if (slot.dirtyAlertMesh) slot.dirtyAlertMesh.visible = false;

    if (launchToBin) {
      const mesh = this.createTrashCupProp();
      mesh.position.copy(slot.cupPos);
      this.city.scene.add(mesh);
      this.flyingTrash.push({
        mesh,
        start: slot.cupPos.clone(),
        end: TRASH_BIN_POS.clone().add(new THREE.Vector3(0, 1.2, 0)),
        t: 0,
      });
    }

    this.callbacks.onTableCleaned?.();
    this.emitStaffHud();
  }

  public tryCleanNearbyTable(playerPos: THREE.Vector3, dt: number): boolean {
    const nearDirty = this.tableSlots.find(
      (s) => s.dirty && Math.hypot(playerPos.x - s.cupPos.x, playerPos.z - s.cupPos.z) < 2.2
    );
    if (!nearDirty) {
      this.cleanProgress = 0;
      return false;
    }

    this.cleanProgress += dt;
    if (this.cleanProgress >= 0.3) {
      this.cleanProgress = 0;
      this.clearTableDirty(nearDirty, true);
      this.callbacks.onSpawnCash(Z1_CASH_DROP, 3);
      return true;
    }
    return false;
  }

  // ==================== HIREABLE SHOP AI SERVERS ====================

  public getServerCost() {
    return 150 + this.servers.length * 200;
  }

  public getCleanerCost() {
    return 120 + this.cleaners.length * 180;
  }

  public hireServer(): boolean {
    if (this.servers.length >= ROLE_ORDER.length) return false;

    const role = ROLE_ORDER[this.servers.length];
    const { root, leftLeg, rightLeg } = this.buildServerUniformHumanoid(ROLE_TAG[role], false);

    const cafeOpen = Boolean(this.city.entities.get('z2_cafe_shell')?.unlocked);
    const assignedCounter: CounterZone = role === 'cashier_z2' && cafeOpen ? 'z2' : 'z1';

    const postPos =
      role === 'cashier_z2' && cafeOpen
        ? new THREE.Vector3(-5.5, 0, -11.3)
        : new THREE.Vector3(0.0, 0, 4.65);

    const depositOffsetX =
      role === 'tea_runner' ? -1.4 : role === 'food_runner' ? 1.4 : role === 'cashier_z2' ? -0.7 : 0;
    const depositPos =
      assignedCounter === 'z2'
        ? new THREE.Vector3(-5.5 + depositOffsetX, 0, -11.3)
        : new THREE.Vector3(depositOffsetX, 0, 4.65);

    root.position.set(-2.5 + this.servers.length * 1.4, 0, 3.6);

    const stackAnchor = new THREE.Group();
    stackAnchor.position.set(0, 1.05, 0.55);
    root.add(stackAnchor);

    const isDealer = role === 'cashier_z1' || (role === 'cashier_z2' && cafeOpen);

    this.city.scene.add(root);
    this.servers.push({
      id: this.nextId++,
      role,
      assignedCounter,
      root,
      leftLeg,
      rightLeg,
      stackAnchor,
      carried: [],
      state: isDealer ? 'to_post' : 'to_fetch',
      fetchProduct: 'hot_tea',
      fetchPos: new THREE.Vector3(-4.0, 0, 3.8),
      depositPos,
      postPos,
      timer: 0,
      emptyWaitTimer: 0,
      walkCycle: 0,
      speed: isDealer ? 6.4 : 6.8,
      maxStack: isDealer ? 3 : 4,
    });

    this.callbacks.onBanner(`HIRED ${ROLE_TAG[role]} — ${ROLE_LABELS[role].toUpperCase()}!`);
    this.emitStaffHud();
    return true;
  }

  public hireCleaner(): boolean {
    if (this.cleaners.length >= 3) return false;
    const { root, leftLeg, rightLeg } = this.buildLowPolyHumanoid(0x0d9488, 0x0f172a, false, {
      text: 'CLEANER',
      bg: '#F59E0B',
      fg: '#0F172A',
    });
    root.position.set(-5.8 + this.cleaners.length * 1.1, 0, 3.8);

    const heldTrash = this.createTrashCupProp();
    heldTrash.position.set(0, 1.05, 0.55);
    heldTrash.visible = false;
    root.add(heldTrash);

    this.city.scene.add(root);
    this.cleaners.push({
      id: this.nextId++,
      root,
      leftLeg,
      rightLeg,
      heldTrash,
      state: 'idle',
      targetTable: null,
      walkCycle: 0,
      speed: 7.0,
    });

    this.callbacks.onBanner(`HIRED AI CLEANER #${this.cleaners.length}!`);
    this.emitStaffHud();
    return true;
  }

  // ==================== ALL-AREA WORKERS, HR MANAGERS & BREW HQ ACCOUNTANTS ====================

  public syncAreaWorkers() {
    this.ensureOpenHQAccountingFloor();

    const desired: Array<{
      key: string;
      tag: string;
      isManager: boolean;
      pointA: [number, number];
      pointB: [number, number];
      boxColor: number;
      stationary?: boolean;
    }> = [];

    // Auto-deployed starter staff on unlock + Extra hired staff from Brew HQ Global Hiring Panel
    if (this.city.entities.get('z3_drivethru_window')?.unlocked) {
      const count = 1 + (this.hiredAreaStaff.z3_drivethru_staff ?? 0);
      for (let i = 0; i < count; i++) {
        desired.push({
          key: `z3_dt_${i}`,
          tag: 'BOX STAFF',
          isManager: false,
          pointA: [-19.5 - i * 0.9, -14.5],
          pointB: [-19.5 - i * 0.9, -6.5],
          boxColor: CITY_PALETTE.amberGold,
        });
      }
    }

    if (this.city.entities.get('z3_rider_dock')?.unlocked) {
      desired.push({
        key: 'z3_dock_base',
        tag: 'DELIVERY',
        isManager: false,
        pointA: [-27.0, 3.0],
        pointB: [-41.0, 3.0],
        boxColor: CITY_PALETTE.brewGreen,
      });
    }

    if ((this.hiredAreaStaff.z3_hr_manager ?? 0) > 0 && this.city.entities.get('z3_hq_office')?.unlocked) {
      desired.push({
        key: 'z3_hr_mgr',
        tag: 'HR MANAGER',
        isManager: true,
        pointA: [-33.0, -1.0],
        pointB: [-25.0, -1.0],
        boxColor: CITY_PALETTE.goldBright,
      });
    }

    if (this.city.entities.get('z4_factory_shell')?.unlocked) {
      const count = 1 + (this.hiredAreaStaff.z4_factory_staff ?? 0);
      for (let i = 0; i < count; i++) {
        desired.push({
          key: `z4_fac_${i}`,
          tag: 'FACTORY',
          isManager: false,
          pointA: [47.5 - i * 1.4, -21.0],
          pointB: [53.5, -14.5 + i * 2.2],
          boxColor: CITY_PALETTE.goldBright,
        });
      }
    }

    if ((this.hiredAreaStaff.z4_hr_manager ?? 0) > 0) {
      desired.push({
        key: 'z4_hr_mgr',
        tag: 'FACTORY HR',
        isManager: true,
        pointA: [34.0, -12.0],
        pointB: [45.0, -12.0],
        boxColor: CITY_PALETTE.goldBright,
      });
    }

    if (this.city.entities.get('z5_metro_kiosk')?.unlocked) {
      const count = 1 + (this.hiredAreaStaff.z5_stand_staff ?? 0);
      for (let i = 0; i < count; i++) {
        desired.push({
          key: `z5_stand_${i}`,
          tag: i === 0 ? 'BUS STAND' : 'DOWNTOWN',
          isManager: false,
          pointA: [-17.5, -52.0 - i * 14],
          pointB: [-13.5, -52.0 - i * 14],
          boxColor: CITY_PALETTE.warmCream,
        });
      }
    }

    if ((this.hiredAreaStaff.z5_hr_manager ?? 0) > 0) {
      desired.push({
        key: 'z5_hr_mgr',
        tag: 'CITY HR',
        isManager: true,
        pointA: [-11.5, -80.0],
        pointB: [11.5, -80.0],
        boxColor: CITY_PALETTE.goldBright,
      });
    }

    if (this.city.entities.get('z6_yacht_club')?.unlocked) {
      const count = Math.max(1, this.hiredAreaStaff.z6_waterfront_staff ?? 0);
      for (let i = 0; i < count; i++) {
        desired.push({
          key: `z6_wf_${i}`,
          tag: 'WATERFRONT',
          isManager: false,
          pointA: [-48 + i * 24, -142],
          pointB: [-40 + i * 24, -142],
          boxColor: CITY_PALETTE.brewGreen,
        });
      }
    }

    // Open-View BREW HQ Finance Accountants working directly at the 4 open HQ desks
    const hqAccountants = this.hiredAreaStaff.z6_hq_accountant ?? 0;
    const deskXs = [-43.2, -40.1, -37.0, -33.9];
    for (let i = 0; i < Math.min(4, hqAccountants); i++) {
      desired.push({
        key: `hq_acc_${i}`,
        tag: 'HQ FINANCE',
        isManager: true,
        pointA: [deskXs[i], -2.0],
        pointB: [deskXs[i], -2.0],
        boxColor: CITY_PALETTE.cashGreen,
        stationary: true,
      });
    }

    let spawnedAny = false;
    for (const sp of desired) {
      if (this.areaWorkers.some((w) => w.key === sp.key)) continue;

      const { root, leftLeg, rightLeg } = this.buildServerUniformHumanoid(sp.tag, sp.isManager);
      root.position.set(sp.pointA[0], 0, sp.pointA[1]);

      const carriedProp = this.createDeliveryBoxProp(sp.boxColor);
      carriedProp.position.set(0, 1.02, 0.56);
      carriedProp.visible = !sp.stationary;
      root.add(carriedProp);

      this.city.scene.add(root);
      this.areaWorkers.push({
        key: sp.key,
        root,
        leftLeg,
        rightLeg,
        carriedProp,
        pointA: new THREE.Vector3(sp.pointA[0], 0, sp.pointA[1]),
        pointB: new THREE.Vector3(sp.pointB[0], 0, sp.pointB[1]),
        goingToB: true,
        pauseTimer: 0,
        walkCycle: 0,
        speed: 4.8,
        stationary: Boolean(sp.stationary),
      });
      spawnedAny = true;
    }

    if (spawnedAny) this.emitStaffHud();
  }

  public isNearHRDesk(playerPos: THREE.Vector3): boolean {
    const hrUnlocked = Boolean(this.city.entities.get('z2_hr_desk')?.unlocked);
    if (!hrUnlocked) return false;
    return Math.hypot(playerPos.x - 11, playerPos.z - -10) < 3.0;
  }

  private isDealerAtCounter(counter: CounterZone): boolean {
    return this.servers.some(
      (s) =>
        (s.role === 'cashier_z1' || s.role === 'cashier_z2') &&
        s.assignedCounter === counter &&
        s.state === 'at_post'
    );
  }

  private isAnotherRunnerCovering(counter: CounterZone, excludeId: number): boolean {
    return this.servers.some(
      (s) => s.id !== excludeId && s.assignedCounter === counter && s.state === 'covering_counter'
    );
  }

  private pickFetchTargetFor(s: ServerStaffAgent): { productId: CounterProductId; pos: THREE.Vector3 } {
    const icedOpen = Boolean(this.city.entities.get('z2_iced_tea_bar')?.unlocked);
    const burgerOpen = Boolean(this.city.entities.get('z2_pastry_oven')?.unlocked);

    if (s.role === 'food_runner') {
      if (burgerOpen && this.hasCounterSpace(s.assignedCounter, 'pastry') && (!icedOpen || Math.random() > 0.45)) {
        return { productId: 'pastry', pos: new THREE.Vector3(-10.2, 0, -22.0) };
      }
      if (icedOpen && this.hasCounterSpace(s.assignedCounter, 'iced_tea')) {
        return { productId: 'iced_tea', pos: new THREE.Vector3(-10.2, 0, -14.0) };
      }
      return { productId: 'hot_tea', pos: new THREE.Vector3(-2.6, 0, 3.85) };
    }

    if (s.role === 'cashier_z2') {
      if (burgerOpen) return { productId: 'pastry', pos: new THREE.Vector3(-10.2, 0, -20.8) };
      if (icedOpen) return { productId: 'iced_tea', pos: new THREE.Vector3(-10.2, 0, -13.0) };
      return { productId: 'hot_tea', pos: new THREE.Vector3(-3.3, 0, 4.4) };
    }

    if (s.role === 'cashier_z1') {
      if (icedOpen && Math.random() > 0.55) {
        return { productId: 'iced_tea', pos: new THREE.Vector3(-10.5, 0, -15.2) };
      }
      return { productId: 'hot_tea', pos: new THREE.Vector3(-4.0, 0, 4.35) };
    }

    return { productId: 'hot_tea', pos: new THREE.Vector3(-4.9, 0, 3.85) };
  }

  private getDepositSpotFor(s: ServerStaffAgent): { counter: CounterZone; pos: THREE.Vector3 } {
    const cafeOpen = Boolean(this.city.entities.get('z2_cafe_shell')?.unlocked);

    if (s.role === 'cashier_z2' && cafeOpen) {
      return { counter: 'z2', pos: new THREE.Vector3(-5.5, 0, -11.3) };
    }
    if (s.role === 'food_runner' && cafeOpen && this.hasCounterSpace('z2', s.fetchProduct)) {
      return { counter: 'z2', pos: new THREE.Vector3(-3.9, 0, -11.3) };
    }

    const offsetX =
      s.role === 'tea_runner' ? -1.45 : s.role === 'food_runner' ? 1.45 : s.role === 'cashier_z2' ? -0.75 : 0;
    return { counter: 'z1', pos: new THREE.Vector3(offsetX, 0, 4.65) };
  }

  // ==================== MAIN AI UPDATE LOOP ====================

  public update(dt: number) {
    const step = Math.min(dt, 0.05);

    this.spawnTimer -= step;
    if (this.spawnTimer <= 0) {
      const cafeOpen = Boolean(this.city.entities.get('z2_cafe_shell')?.unlocked);
      this.spawnTimer = cafeOpen ? 2.1 : 3.1;
      if (this.customers.length < (cafeOpen ? 16 : 9)) {
        this.spawnCustomer();
      }
    }

    this.areaCheckTimer += step;
    if (this.areaCheckTimer >= 1.2) {
      this.areaCheckTimer = 0;
      this.syncAreaWorkers();
    }

    this.updateCustomers(step);
    this.updateServers(step);
    this.updateAreaWorkers(step);
    this.updateDriveThruCars(step);
    this.updateCityBusStand(step);
    this.updateCleaners(step);
    this.updateFlyingTrash(step);

    const bob = Math.sin(performance.now() * 0.006) * 0.12;
    this.tableSlots.forEach((s) => {
      if (s.dirty && s.dirtyAlertMesh) {
        s.dirtyAlertMesh.position.y = s.cupPos.y + 0.95 + bob;
      }
    });
  }

  private moveToward(
    root: THREE.Group,
    leftLeg: THREE.Mesh,
    rightLeg: THREE.Mesh,
    target: THREE.Vector3,
    speed: number,
    dt: number,
    walkCycle: number
  ): { arrived: boolean; walkCycle: number } {
    const dx = target.x - root.position.x;
    const dz = target.z - root.position.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 0.24) {
      leftLeg.rotation.x = THREE.MathUtils.lerp(leftLeg.rotation.x, 0, dt * 10);
      rightLeg.rotation.x = THREE.MathUtils.lerp(rightLeg.rotation.x, 0, dt * 10);
      return { arrived: true, walkCycle };
    }

    const move = Math.min(dist, speed * dt);
    root.position.x += (dx / dist) * move;
    root.position.z += (dz / dist) * move;
    root.rotation.y = Math.atan2(dx, dz);

    const nextCycle = walkCycle + dt * speed * 2.1;
    const swing = Math.sin(nextCycle) * 0.6;
    leftLeg.rotation.x = swing;
    rightLeg.rotation.x = -swing;
    return { arrived: false, walkCycle: nextCycle };
  }

  private updateCustomers(dt: number) {
    for (let i = this.customers.length - 1; i >= 0; i--) {
      const c = this.customers[i];

      if (c.state === 'to_queue') {
        const res = this.moveToward(c.root, c.leftLeg, c.rightLeg, c.targetPos, c.speed, dt, c.walkCycle);
        c.walkCycle = res.walkCycle;
        if (res.arrived) {
          c.state = 'queuing';
          c.root.rotation.y = Math.PI;
        }
      } else if (c.state === 'to_table') {
        const res = this.moveToward(c.root, c.leftLeg, c.rightLeg, c.targetPos, c.speed, dt, c.walkCycle);
        c.walkCycle = res.walkCycle;
        if (res.arrived) {
          c.state = 'drinking';
          c.drinkTimer = 5.5;
          c.root.rotation.y = Math.PI;
          c.bubbleMesh.visible = false;
        }
      } else if (c.state === 'drinking') {
        c.drinkTimer -= dt;
        if (c.drinkTimer <= 0) {
          if (c.assignedTable) {
            this.markTableDirty(c.assignedTable);
            this.callbacks.onSpawnCash(c.counter === 'z1' ? Z1_CASH_DROP : Z2_CASH_DROP, c.isVip ? 15 : 5);
            c.assignedTable = null;
          }
          c.heldItem.visible = false;
          c.state = 'leaving';
          c.targetPos.set(Math.random() > 0.5 ? 20 : -20, 0, 9.2);
        }
      } else if (c.state === 'leaving') {
        const res = this.moveToward(c.root, c.leftLeg, c.rightLeg, c.targetPos, c.speed, dt, c.walkCycle);
        c.walkCycle = res.walkCycle;
        if (res.arrived) {
          this.city.scene.remove(c.root);
          this.customers.splice(i, 1);
          this.emitStaffHud();
        }
      }
    }
  }

  private updateServers(dt: number) {
    const cafeOpen = Boolean(this.city.entities.get('z2_cafe_shell')?.unlocked);

    this.servers.forEach((s) => {
      if (s.role === 'cashier_z2' && cafeOpen && s.assignedCounter !== 'z2') {
        s.assignedCounter = 'z2';
        s.postPos.set(-5.5, 0, -11.3);
        s.state = 'to_post';
      }

      const isDealer = s.role === 'cashier_z1' || (s.role === 'cashier_z2' && cafeOpen);
      const hasWaiting = this.customers.some((c) => c.counter === s.assignedCounter && c.state === 'queuing');
      const counterStock = this.getCounterStockCount(s.assignedCounter);

      if (isDealer) {
        if (s.state === 'to_post') {
          const res = this.moveToward(s.root, s.leftLeg, s.rightLeg, s.postPos, s.speed, dt, s.walkCycle);
          s.walkCycle = res.walkCycle;
          if (res.arrived) {
            s.state = 'at_post';
            s.root.rotation.y = 0;
            s.timer = 0;
            s.emptyWaitTimer = 0;
          }
        } else if (s.state === 'at_post') {
          s.root.rotation.y = 0;
          if (counterStock > 0 && hasWaiting) {
            s.emptyWaitTimer = 0;
            s.timer += dt;
            if (s.timer >= 0.36) {
              s.timer = 0;
              const served = this.serveFromCounterStock(s.assignedCounter);
              if (served) this.callbacks.onSpawnCash(served.cashPos, served.payout);
            }
          } else if (counterStock === 0) {
            const runnerAlmostHere = this.servers.some(
              (r) =>
                r.id !== s.id &&
                r.state === 'to_deposit' &&
                r.assignedCounter === s.assignedCounter &&
                r.root.position.distanceTo(s.postPos) < 3.5
            );
            if (!runnerAlmostHere) {
              s.emptyWaitTimer += dt;
              if (s.emptyWaitTimer >= 0.85) {
                s.emptyWaitTimer = 0;
                const target = this.pickFetchTargetFor(s);
                s.fetchProduct = target.productId;
                s.fetchPos.copy(target.pos);
                s.state = 'to_fetch';
              }
            }
          }
        } else if (s.state === 'to_fetch') {
          const res = this.moveToward(s.root, s.leftLeg, s.rightLeg, s.fetchPos, s.speed, dt, s.walkCycle);
          s.walkCycle = res.walkCycle;
          if (res.arrived) {
            s.state = 'fetching';
            s.timer = 0;
          }
        } else if (s.state === 'fetching') {
          s.timer += dt;
          if (s.timer >= 0.38) {
            s.timer = 0;
            const prop = this.createProductProp(s.fetchProduct);
            prop.position.y = s.carried.length * PRODUCT_STACK_HEIGHT[s.fetchProduct];
            s.stackAnchor.add(prop);
            s.carried.push({ productId: s.fetchProduct, price: PRODUCT_PRICES[s.fetchProduct], mesh: prop });
            if (s.carried.length >= s.maxStack) {
              s.depositPos.copy(s.postPos);
              s.state = 'to_deposit';
            }
          }
        } else if (s.state === 'to_deposit') {
          const res = this.moveToward(s.root, s.leftLeg, s.rightLeg, s.postPos, s.speed, dt, s.walkCycle);
          s.walkCycle = res.walkCycle;
          if (res.arrived) {
            s.state = 'depositing';
            s.timer = 0;
          }
        } else if (s.state === 'depositing') {
          s.timer += dt;
          if (s.timer >= 0.16) {
            s.timer = 0;
            const top = s.carried[s.carried.length - 1];
            if (top && this.hasCounterSpace(s.assignedCounter, top.productId)) {
              s.carried.pop();
              s.stackAnchor.remove(top.mesh);
              this.placeItemOnCounter(s.assignedCounter, top.productId, top.price);
            } else {
              s.state = 'at_post';
            }
          }
        }
        return;
      }

      const dealerPresent = this.isDealerAtCounter(s.assignedCounter);

      if (s.state === 'covering_counter') {
        if (dealerPresent || counterStock === 0 || !hasWaiting) {
          const nextFetch = this.pickFetchTargetFor(s);
          s.fetchProduct = nextFetch.productId;
          s.fetchPos.copy(nextFetch.pos);
          s.state = s.carried.length > 0 ? 'to_deposit' : 'to_fetch';
          return;
        }
        const coverSpot = s.assignedCounter === 'z2' ? new THREE.Vector3(-5.5, 0, -11.3) : new THREE.Vector3(0, 0, 4.65);
        const res = this.moveToward(s.root, s.leftLeg, s.rightLeg, coverSpot, s.speed, dt, s.walkCycle);
        s.walkCycle = res.walkCycle;
        if (res.arrived) {
          s.root.rotation.y = 0;
          s.timer += dt;
          if (s.timer >= 0.4) {
            s.timer = 0;
            const served = this.serveFromCounterStock(s.assignedCounter);
            if (served) this.callbacks.onSpawnCash(served.cashPos, served.payout);
          }
        }
        return;
      }

      if (
        !dealerPresent &&
        counterStock > 0 &&
        hasWaiting &&
        s.carried.length === 0 &&
        !this.isAnotherRunnerCovering(s.assignedCounter, s.id)
      ) {
        s.state = 'covering_counter';
        s.timer = 0;
        return;
      }

      if (s.state === 'to_fetch') {
        if (!this.hasCounterSpace(s.assignedCounter, s.fetchProduct) && s.carried.length === 0) {
          s.leftLeg.rotation.x = THREE.MathUtils.lerp(s.leftLeg.rotation.x, 0, dt * 8);
          s.rightLeg.rotation.x = THREE.MathUtils.lerp(s.rightLeg.rotation.x, 0, dt * 8);
          return;
        }
        const res = this.moveToward(s.root, s.leftLeg, s.rightLeg, s.fetchPos, s.speed, dt, s.walkCycle);
        s.walkCycle = res.walkCycle;
        if (res.arrived) {
          s.state = 'fetching';
          s.timer = 0;
        }
      } else if (s.state === 'fetching') {
        s.timer += dt;
        if (s.timer >= 0.42) {
          s.timer = 0;
          const prop = this.createProductProp(s.fetchProduct);
          prop.position.y = s.carried.length * PRODUCT_STACK_HEIGHT[s.fetchProduct];
          s.stackAnchor.add(prop);
          s.carried.push({ productId: s.fetchProduct, price: PRODUCT_PRICES[s.fetchProduct], mesh: prop });
          if (s.carried.length >= s.maxStack) {
            const dep = this.getDepositSpotFor(s);
            s.assignedCounter = dep.counter;
            s.depositPos.copy(dep.pos);
            s.state = 'to_deposit';
          }
        }
      } else if (s.state === 'to_deposit') {
        const res = this.moveToward(s.root, s.leftLeg, s.rightLeg, s.depositPos, s.speed, dt, s.walkCycle);
        s.walkCycle = res.walkCycle;
        if (res.arrived) {
          s.state = 'depositing';
          s.timer = 0;
        }
      } else if (s.state === 'depositing') {
        s.timer += dt;
        if (s.timer >= 0.16) {
          s.timer = 0;
          const top = s.carried[s.carried.length - 1];
          if (top && this.hasCounterSpace(s.assignedCounter, top.productId)) {
            s.carried.pop();
            s.stackAnchor.remove(top.mesh);
            this.placeItemOnCounter(s.assignedCounter, top.productId, top.price);
          } else if (s.carried.length === 0) {
            if (
              !this.isDealerAtCounter(s.assignedCounter) &&
              this.getCounterStockCount(s.assignedCounter) > 0 &&
              hasWaiting &&
              !this.isAnotherRunnerCovering(s.assignedCounter, s.id)
            ) {
              s.state = 'covering_counter';
            } else {
              const nextFetch = this.pickFetchTargetFor(s);
              s.fetchProduct = nextFetch.productId;
              s.fetchPos.copy(nextFetch.pos);
              s.state = 'to_fetch';
            }
          }
        }
      }
    });
  }

  private updateAreaWorkers(dt: number) {
    this.areaWorkers.forEach((w) => {
      if (w.stationary) {
        w.root.rotation.y = Math.PI + Math.sin(performance.now() * 0.003) * 0.25;
        return;
      }

      if (w.pauseTimer > 0) {
        w.pauseTimer -= dt;
        w.leftLeg.rotation.x = THREE.MathUtils.lerp(w.leftLeg.rotation.x, 0, dt * 8);
        w.rightLeg.rotation.x = THREE.MathUtils.lerp(w.rightLeg.rotation.x, 0, dt * 8);
        return;
      }

      const target = w.goingToB ? w.pointB : w.pointA;
      const res = this.moveToward(w.root, w.leftLeg, w.rightLeg, target, w.speed, dt, w.walkCycle);
      w.walkCycle = res.walkCycle;
      if (res.arrived) {
        w.goingToB = !w.goingToB;
        w.carriedProp.visible = w.goingToB;
        w.pauseTimer = 0.65;
      }
    });
  }

  private updateCleaners(dt: number) {
    this.cleaners.forEach((cl, idx) => {
      const restPos = new THREE.Vector3(-6.2 + idx * 1.15, 0, 3.6);

      if (cl.state === 'idle') {
        const dirty = this.tableSlots.find((t) => t.dirty && t.reservedByCleaner === null);
        if (dirty) {
          dirty.reservedByCleaner = cl.id;
          cl.targetTable = dirty;
          cl.state = 'to_table';
        } else {
          const res = this.moveToward(cl.root, cl.leftLeg, cl.rightLeg, restPos, cl.speed * 0.75, dt, cl.walkCycle);
          cl.walkCycle = res.walkCycle;
        }
      } else if (cl.state === 'to_table') {
        if (!cl.targetTable || !cl.targetTable.dirty) {
          cl.targetTable = null;
          cl.state = 'idle';
          return;
        }
        const res = this.moveToward(
          cl.root,
          cl.leftLeg,
          cl.rightLeg,
          cl.targetTable.seatPos,
          cl.speed,
          dt,
          cl.walkCycle
        );
        cl.walkCycle = res.walkCycle;
        if (res.arrived) {
          this.clearTableDirty(cl.targetTable, false);
          cl.targetTable = null;
          cl.heldTrash.visible = true;
          cl.state = 'to_bin';
        }
      } else if (cl.state === 'to_bin') {
        const binStand = new THREE.Vector3(TRASH_BIN_POS.x + 1.1, 0, TRASH_BIN_POS.z + 1.0);
        const res = this.moveToward(cl.root, cl.leftLeg, cl.rightLeg, binStand, cl.speed, dt, cl.walkCycle);
        cl.walkCycle = res.walkCycle;
        if (res.arrived) {
          cl.heldTrash.visible = false;
          cl.state = 'idle';
        }
      }
    });
  }

  private updateFlyingTrash(dt: number) {
    for (let i = this.flyingTrash.length - 1; i >= 0; i--) {
      const tr = this.flyingTrash[i];
      tr.t += dt * 3.5;
      const p = Math.min(1, tr.t);
      tr.mesh.position.lerpVectors(tr.start, tr.end, p);
      tr.mesh.position.y += Math.sin(p * Math.PI) * 1.4;
      tr.mesh.rotation.x += dt * 10;
      if (tr.t >= 1) {
        this.city.scene.remove(tr.mesh);
        this.flyingTrash.splice(i, 1);
      }
    }
  }

  public getMiniMapActors(): MiniMapActor[] {
    const out: MiniMapActor[] = [];
    this.customers.forEach((c) => {
      out.push({ x: c.root.position.x, z: c.root.position.z, kind: c.isVip ? 'vip' : 'customer' });
    });
    this.servers.forEach((s) => {
      out.push({ x: s.root.position.x, z: s.root.position.z, kind: 'server' });
    });
    this.areaWorkers.forEach((w) => {
      out.push({ x: w.root.position.x, z: w.root.position.z, kind: 'server' });
    });
    this.cleaners.forEach((cl) => {
      out.push({ x: cl.root.position.x, z: cl.root.position.z, kind: 'cleaner' });
    });
    return out;
  }

  public getSnapshot(): StaffHudSnapshot {
    const nextRole = ROLE_ORDER[this.servers.length];
    return {
      servers: this.servers.length,
      areaWorkers: this.areaWorkers.length,
      cleaners: this.cleaners.length,
      serverCost: this.getServerCost(),
      cleanerCost: this.getCleanerCost(),
      hrDeskUnlocked: Boolean(this.city.entities.get('z2_hr_desk')?.unlocked),
      dirtyTables: this.tableSlots.filter((t) => t.dirty).length,
      waitingCustomers: this.customers.filter((c) => c.state === 'queuing').length,
      z1CounterStock: this.getCounterStockCount('z1'),
      z2CounterStock: this.getCounterStockCount('z2'),
      maxLaneStack: this.maxStackPerProduct,
      nextServerRoleLabel: nextRole ? ROLE_LABELS[nextRole] : 'All 4 Shop Roles Active',
    };
  }

  public emitStaffHud() {
    const snap = this.getSnapshot();
    const hash = `${snap.servers}_${snap.areaWorkers}_${snap.cleaners}_${snap.hrDeskUnlocked}_${snap.dirtyTables}_${snap.waitingCustomers}_${snap.z1CounterStock}_${snap.z2CounterStock}_${snap.maxLaneStack}`;
    if (hash !== this.lastHudHash) {
      this.lastHudHash = hash;
      this.callbacks.onStaffChange(snap);
    }
  }

  public reset() {
    this.customers.forEach((c) => this.city.scene.remove(c.root));
    this.customers.length = 0;

    this.servers.forEach((s) => this.city.scene.remove(s.root));
    this.servers.length = 0;

    this.areaWorkers.forEach((w) => this.city.scene.remove(w.root));
    this.areaWorkers.length = 0;

    this.driveThruCars.forEach((car) => this.city.scene.remove(car.root));
    this.driveThruCars.length = 0;

    this.busCommuters.forEach((c) => this.city.scene.remove(c.root));
    this.busCommuters.length = 0;

    if (this.cityBus) {
      this.city.scene.remove(this.cityBus);
      this.cityBus = null;
      this.busState = 'cooldown';
    }

    this.cleaners.forEach((cl) => this.city.scene.remove(cl.root));
    this.cleaners.length = 0;

    (['z1', 'z2'] as CounterZone[]).forEach((z) => {
      ALL_PRODUCTS.forEach((p) => {
        this.counterStocks[z][p].forEach((it) => this.city.scene.remove(it.mesh));
        this.counterStocks[z][p].length = 0;
      });
    });

    this.tableSlots.forEach((t) => {
      t.occupiedBy = null;
      t.dirty = false;
      t.reservedByCleaner = null;
      if (t.dirtyCupMesh) t.dirtyCupMesh.visible = false;
      if (t.dirtyAlertMesh) t.dirtyAlertMesh.visible = false;
    });

    this.customerSpawnCount = 0;
    this.spawnTimer = 0.8;
    this.lastHudHash = '';
    this.emitStaffHud();
  }
}
