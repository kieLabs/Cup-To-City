import * as THREE from 'three';
import { CITY_PALETTE } from '@/data/cities/city1-brew-city';
import { CityBuilder } from '@/engine/city/CityBuilder';

export type CounterZone = 'z1' | 'z2';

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
  heldCup: THREE.Group;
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

type ServerState = 'to_brew' | 'brewing' | 'to_serve' | 'serving';

interface ServerStaffAgent {
  id: number;
  root: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  stackAnchor: THREE.Group;
  cups: THREE.Group[];
  state: ServerState;
  timer: number;
  walkCycle: number;
  speed: number;
  maxStack: number;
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
  cleaners: number;
  serverCost: number;
  cleanerCost: number;
  hrDeskUnlocked: boolean;
  dirtyTables: number;
  waitingCustomers: number;
}

export interface AICallbacks {
  onSpawnCash: (dropPos: THREE.Vector3, amount: number) => void;
  onStaffChange: (snapshot: StaffHudSnapshot) => void;
  onBanner: (text: string) => void;
}

const CUSTOMER_SHIRTS = [0x3b82f6, 0xec4899, 0x8b5cf6, 0xf97316, 0x14b8a6, 0xeab308];
const TRASH_BIN_POS = new THREE.Vector3(-7.0, 0, 2.0);
const Z1_QUEUE_ANCHOR = new THREE.Vector3(0, 0, 7.6);
const Z2_QUEUE_ANCHOR = new THREE.Vector3(-5.5, 0, -7.8);
const Z1_CASH_DROP = new THREE.Vector3(3.8, 0, 5.5);
const Z2_CASH_DROP = new THREE.Vector3(-1.2, 0, -10.0);

export class AISystem {
  private readonly city: CityBuilder;
  private readonly callbacks: AICallbacks;

  private readonly customers: CustomerAgent[] = [];
  private readonly servers: ServerStaffAgent[] = [];
  private readonly cleaners: CleanerStaffAgent[] = [];
  private readonly tableSlots: TableSlot[] = [];
  private readonly flyingTrash: FlyingTrash[] = [];
  private readonly bubbleCache = new Map<string, THREE.MeshBasicMaterial>();

  private nextId = 1;
  private customerSpawnCount = 0;
  private spawnTimer = 0.8;
  private cleanProgress = 0;
  private lastHudHash = '';

  constructor(city: CityBuilder, callbacks: AICallbacks) {
    this.city = city;
    this.callbacks = callbacks;
    this.initTableSlots();
    this.emitStaffHud();
  }

  private initTableSlots() {
    // Zone 1 Standing Tables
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

    // Zone 2 Indoor Dining Wing A (z2_dining_1 at x=1, z=-16 -> 3 tables)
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

    // Zone 2 Indoor Dining Wing B (z2_dining_2 at x=1, z=-24 -> 3 tables)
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
      canvas.height = 96;
      const ctx = canvas.getContext('2d')!;

      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.roundRect(6, 6, 244, 84, 24);
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#0F172A';
      ctx.stroke();

      ctx.fillStyle = fg;
      ctx.font = 'bold 34px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 128, 49);

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      this.bubbleCache.set(key, new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
    }
    return this.bubbleCache.get(key)!;
  }

  private createCupProp(color = CITY_PALETTE.warmCream): THREE.Group {
    const g = new THREE.Group();
    const mats = this.city.mats;
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.12, 0.3, 8),
      mats.get(`ai_cup_${color}`, color)
    );
    body.position.y = 0.15;
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.13, 0.1, 8), mats.brewGreen);
    sleeve.position.y = 0.14;
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.17, 0.05, 8), mats.white);
    lid.position.y = 0.31;
    g.add(body, sleeve, lid);
    return g;
  }

  private buildLowPolyHumanoid(shirtColor: number, hatColor?: number, isVip = false) {
    const mats = this.city.mats;
    const root = new THREE.Group();
    const skinMat = mats.get('aiSkin', 0xfdba74);
    const shirtMat = mats.get(`shirt_${shirtColor}`, shirtColor);

    // Blob shadow
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.55, 12), mats.shadowBlob);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.16;
    root.add(shadow);

    // Legs
    const legGeo = new THREE.BoxGeometry(0.22, 0.6, 0.22);
    const leftLeg = new THREE.Mesh(legGeo, mats.darkRoof);
    leftLeg.position.set(-0.15, 0.45, 0);
    const rightLeg = new THREE.Mesh(legGeo, mats.darkRoof);
    rightLeg.position.set(0.15, 0.45, 0);
    root.add(leftLeg, rightLeg);

    // Torso & Head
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

    return { root, leftLeg, rightLeg };
  }

  // ==================== CUSTOMER SPAWNING & QUEUE ====================

  private getQueueFor(counter: CounterZone) {
    return this.customers
      .filter((c) => c.counter === counter && (c.state === 'to_queue' || c.state === 'queuing'))
      .sort((a, b) => a.queueIndex - b.queueIndex);
  }

  private getQueueSlotPos(counter: CounterZone, index: number): THREE.Vector3 {
    if (counter === 'z1') {
      // Line up neatly along sidewalk in front of Z1 counter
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
      return; // Queue full
    }

    this.customerSpawnCount++;
    const isVip = this.customerSpawnCount % 6 === 0;
    const shirtColor = isVip ? CITY_PALETTE.amberGold : CUSTOMER_SHIRTS[this.customerSpawnCount % CUSTOMER_SHIRTS.length];
    const { root, leftLeg, rightLeg } = this.buildLowPolyHumanoid(shirtColor, undefined, isVip);

    // Spawn from left or right Brew Street sidewalk
    const fromLeft = Math.random() > 0.5;
    root.position.set(fromLeft ? -16 : 16, 0, 9.0);

    const heldCup = this.createCupProp();
    heldCup.position.set(0.32, 1.08, 0.35);
    heldCup.visible = false;
    root.add(heldCup);

    const cupsNeeded = isVip ? 2 : Math.random() > 0.65 ? 2 : 1;
    const bubbleMat = this.getBubbleMaterial(
      isVip ? `VIP ${cupsNeeded}x` : `${cupsNeeded}x Tea`,
      isVip ? '#FEF08A' : '#FFFFFF',
      '#0F172A'
    );
    const bubbleMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.56), bubbleMat);
    bubbleMesh.position.set(0, 2.75, 0);
    root.add(bubbleMesh);

    const activeQueue = targetCounter === 'z1' ? z1Queue : z2Queue;
    const qIdx = activeQueue.length;

    const agent: CustomerAgent = {
      id: this.nextId++,
      root,
      leftLeg,
      rightLeg,
      heldCup,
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

  // Called by PlayerController & AI Server when delivering a cup at a counter
  public serveFrontCustomer(
    counter: CounterZone,
    baseCupPrice: number
  ): { targetPos: THREE.Vector3; cashPos: THREE.Vector3; payout: number; isVip: boolean } | null {
    const front = this.customers.find(
      (c) => c.counter === counter && c.state === 'queuing' && c.queueIndex === 0
    );
    if (!front) return null;

    front.cupsReceived++;
    front.heldCup.visible = true;

    const remaining = front.cupsNeeded - front.cupsReceived;
    const payout = front.isVip ? baseCupPrice * 3 : baseCupPrice;
    const cashPos = counter === 'z1' ? Z1_CASH_DROP.clone() : Z2_CASH_DROP.clone();
    const targetPos = front.root.position.clone().add(new THREE.Vector3(0, 1.2, 0));

    if (remaining > 0) {
      front.bubbleMesh.material = this.getBubbleMaterial(
        front.isVip ? `VIP ${remaining}x` : `${remaining}x Tea`,
        front.isVip ? '#FEF08A' : '#FFFFFF'
      );
    } else {
      // Order complete! Find a clean unlocked table or leave happy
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

    // Place empty cup on table + floating red alert
    if (!slot.dirtyCupMesh) {
      slot.dirtyCupMesh = this.createCupProp(CITY_PALETTE.lockedSlate);
      slot.dirtyCupMesh.position.copy(slot.cupPos);
      slot.dirtyCupMesh.rotation.z = 0.45; // Tipped empty cup look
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
      const mesh = this.createCupProp(CITY_PALETTE.lockedSlate);
      mesh.position.copy(slot.cupPos);
      this.city.scene.add(mesh);
      this.flyingTrash.push({
        mesh,
        start: slot.cupPos.clone(),
        end: TRASH_BIN_POS.clone().add(new THREE.Vector3(0, 1.2, 0)),
        t: 0,
      });
    }

    this.emitStaffHud();
  }

  // Called by PlayerController every frame so player can clean dirty tables just by walking near them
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
      this.callbacks.onSpawnCash(Z1_CASH_DROP, 3); // Tidy tip bonus
      return true;
    }
    return false;
  }

  // ==================== AI STAFF HIRING (HR DESK) ====================

  public getServerCost() {
    return 150 + this.servers.length * 200;
  }

  public getCleanerCost() {
    return 120 + this.cleaners.length * 180;
  }

  public hireServer(): boolean {
    if (this.servers.length >= 4) return false;
    const { root, leftLeg, rightLeg } = this.buildLowPolyHumanoid(0x0284c7, CITY_PALETTE.brewGreen);
    root.position.set(-2.5 + this.servers.length * 1.1, 0, 3.8);

    const stackAnchor = new THREE.Group();
    stackAnchor.position.set(0, 1.05, 0.55);
    root.add(stackAnchor);

    this.city.scene.add(root);
    this.servers.push({
      id: this.nextId++,
      root,
      leftLeg,
      rightLeg,
      stackAnchor,
      cups: [],
      state: 'to_brew',
      timer: 0,
      walkCycle: 0,
      speed: 6.2,
      maxStack: 4,
    });

    this.callbacks.onBanner(`HIRED AI SERVER #${this.servers.length}!`);
    this.emitStaffHud();
    return true;
  }

  public hireCleaner(): boolean {
    if (this.cleaners.length >= 3) return false;
    const { root, leftLeg, rightLeg } = this.buildLowPolyHumanoid(CITY_PALETTE.amberGold, 0x0f172a);
    root.position.set(-5.8 + this.cleaners.length * 1.0, 0, 3.8);

    const heldTrash = this.createCupProp(CITY_PALETTE.lockedSlate);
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
      speed: 6.8,
    });

    this.callbacks.onBanner(`HIRED AI CLEANER #${this.cleaners.length}!`);
    this.emitStaffHud();
    return true;
  }

  public isNearHRDesk(playerPos: THREE.Vector3): boolean {
    const hrUnlocked = Boolean(this.city.entities.get('z2_hr_desk')?.unlocked);
    if (!hrUnlocked) return false;
    return Math.hypot(playerPos.x - 11, playerPos.z - -10) < 3.0;
  }

  // ==================== MAIN AI UPDATE LOOP ====================

  public update(dt: number) {
    const step = Math.min(dt, 0.05);

    // 1. Spawn new customers steadily
    this.spawnTimer -= step;
    if (this.spawnTimer <= 0) {
      const cafeOpen = Boolean(this.city.entities.get('z2_cafe_shell')?.unlocked);
      this.spawnTimer = cafeOpen ? 2.1 : 3.2;
      if (this.customers.length < (cafeOpen ? 16 : 9)) {
        this.spawnCustomer();
      }
    }

    this.updateCustomers(step);
    this.updateServers(step);
    this.updateCleaners(step);
    this.updateFlyingTrash(step);

    // Pulse dirty table alerts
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

    if (dist < 0.22) {
      leftLeg.rotation.x = THREE.MathUtils.lerp(leftLeg.rotation.x, 0, dt * 10);
      rightLeg.rotation.x = THREE.MathUtils.lerp(rightLeg.rotation.x, 0, dt * 10);
      return { arrived: true, walkCycle };
    }

    const move = Math.min(dist, speed * dt);
    root.position.x += (dx / dist) * move;
    root.position.z += (dz / dist) * move;

    const angle = Math.atan2(dx, dz);
    root.rotation.y = angle;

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
          c.root.rotation.y = Math.PI; // Face North toward counter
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
            this.callbacks.onSpawnCash(
              c.counter === 'z1' ? Z1_CASH_DROP : Z2_CASH_DROP,
              c.isVip ? 15 : 5
            );
            c.assignedTable = null;
          }
          c.heldCup.visible = false;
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
    const brewPoint = new THREE.Vector3(-4.0, 0, 3.8);

    this.servers.forEach((s) => {
      if (s.state === 'to_brew') {
        const res = this.moveToward(s.root, s.leftLeg, s.rightLeg, brewPoint, s.speed, dt, s.walkCycle);
        s.walkCycle = res.walkCycle;
        if (res.arrived) {
          s.state = 'brewing';
          s.timer = 0;
        }
      } else if (s.state === 'brewing') {
        s.timer += dt;
        if (s.timer >= 0.48) {
          s.timer = 0;
          const cup = this.createCupProp();
          cup.position.y = s.cups.length * 0.32;
          s.stackAnchor.add(cup);
          s.cups.push(cup);
          if (s.cups.length >= s.maxStack) {
            s.state = 'to_serve';
          }
        }
      } else if (s.state === 'to_serve') {
        // Choose whichever counter currently has waiting customers
        const z2Waiting = this.customers.some((c) => c.counter === 'z2' && c.state === 'queuing');
        const servePos = z2Waiting ? new THREE.Vector3(-5.5, 0, -10.0) : new THREE.Vector3(0.0, 0, 4.5);
        const res = this.moveToward(s.root, s.leftLeg, s.rightLeg, servePos, s.speed, dt, s.walkCycle);
        s.walkCycle = res.walkCycle;
        if (res.arrived) {
          s.state = 'serving';
          s.timer = 0;
        }
      } else if (s.state === 'serving') {
        if (s.cups.length === 0) {
          s.state = 'to_brew';
          return;
        }
        s.timer += dt;
        if (s.timer >= 0.42) {
          s.timer = 0;
          const counter: CounterZone = s.root.position.z < -2 ? 'z2' : 'z1';
          const served = this.serveFrontCustomer(counter, 5);
          if (served) {
            const cup = s.cups.pop();
            if (cup) s.stackAnchor.remove(cup);
            this.callbacks.onSpawnCash(served.cashPos, served.payout);
          }
        }
      }
    });
  }

  private updateCleaners(dt: number) {
    const restPos = new THREE.Vector3(-5.8, 0, 4.0);

    this.cleaners.forEach((cl) => {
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
        const res = this.moveToward(cl.root, cl.leftLeg, cl.rightLeg, cl.targetTable.seatPos, cl.speed, dt, cl.walkCycle);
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

  public getSnapshot(): StaffHudSnapshot {
    return {
      servers: this.servers.length,
      cleaners: this.cleaners.length,
      serverCost: this.getServerCost(),
      cleanerCost: this.getCleanerCost(),
      hrDeskUnlocked: Boolean(this.city.entities.get('z2_hr_desk')?.unlocked),
      dirtyTables: this.tableSlots.filter((t) => t.dirty).length,
      waitingCustomers: this.customers.filter((c) => c.state === 'queuing').length,
    };
  }

  public emitStaffHud() {
    const snap = this.getSnapshot();
    const hash = `${snap.servers}_${snap.cleaners}_${snap.hrDeskUnlocked}_${snap.dirtyTables}_${snap.waitingCustomers}`;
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

    this.cleaners.forEach((cl) => this.city.scene.remove(cl.root));
    this.cleaners.length = 0;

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
