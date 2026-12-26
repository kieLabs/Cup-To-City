'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { ZONE_CAMERAS, ZoneId } from '@/data/cities/city1-brew-city';
import { CityBuilder, NextGoalInfo } from '@/engine/city/CityBuilder';
import { PlayerController, PlayerHudSnapshot } from '@/engine/player/PlayerController';
import { AISystem, StaffHudSnapshot } from '@/engine/ai/AISystem';
import {
  clearSave,
  CURRENT_SAVE_VERSION,
  DEFAULT_UPGRADES,
  formatMoney,
  getUpgradeCost,
  loadSave,
  UPGRADE_LIST,
  UpgradeId,
  UpgradeLevels,
  writeSave,
} from '@/engine/save/SaveManager';
import {
  AreaStaffDef,
  calculateOfflineEarnings,
  clearExpansion,
  createDefaultExpansion,
  DAILY_MISSIONS,
  ExpansionDataV1,
  getAreaStaffCost,
  getFameMultiplier,
  getTableLaneCapacity,
  getTableSpaceCost,
  getTotalAreaStaffCount,
  getTotalAreaStaffIncome,
  loadExpansion,
  MissionDef,
  saveExpansion,
  SCOOTER_COST,
} from '@/engine/save/EmpireExpansionStore';
import { audio } from '@/engine/audio/AudioManager';
import { EffectsManager, RushHourSnapshot } from '@/engine/fx/EffectsManager';
import { DayNightCycle, DayPhase } from '@/engine/fx/DayNightCycle';
import VirtualJoystick from '@/components/VirtualJoystick';
import UpgradeModal from '@/components/UpgradeModal';
import HQStaffModal from '@/components/HQStaffModal';
import MissionsModal from '@/components/MissionsModal';
import MiniMap, { MiniMapSnapshot } from '@/components/MiniMap';

type CameraMode = 'play' | 'map';

export default function CityViewport() {
  const mountRef = useRef<HTMLDivElement>(null);
  const cityRef = useRef<CityBuilder | null>(null);
  const playerRef = useRef<PlayerController | null>(null);
  const aiRef = useRef<AISystem | null>(null);
  const effectsRef = useRef<EffectsManager | null>(null);
  const dayNightRef = useRef<DayNightCycle | null>(null);

  const joystickRef = useRef({ x: 0, z: 0 });
  const modeRef = useRef<CameraMode>('play');
  const hrAutoOpenedRef = useRef(false);
  const hqAutoOpenedRef = useRef(false);
  const upgradesRef = useRef<UpgradeLevels>({ ...DEFAULT_UPGRADES });
  const expansionRef = useRef<ExpansionDataV1>(createDefaultExpansion());

  const goalPanRef = useRef<{ active: boolean; target: THREE.Vector3; timer: number; zoom: number }>({
    active: false,
    target: new THREE.Vector3(),
    timer: 0,
    zoom: 1.05,
  });

  const camTargetRef = useRef(new THREE.Vector3(0, 0, 3.6));
  const desiredTargetRef = useRef(new THREE.Vector3(0, 0, 3.6));
  const zoomRef = useRef(0.85);
  const desiredZoomRef = useRef(0.85);

  const [mode, setMode] = useState<CameraMode>('play');
  const [activeZone, setActiveZone] = useState<ZoneId>(1);
  const [muted, setMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [dayPhase, setDayPhase] = useState<DayPhase>('Day');

  const [hqStaffOpen, setHqStaffOpen] = useState(false);
  const [upgradesOpen, setUpgradesOpen] = useState(false);
  const [missionsOpen, setMissionsOpen] = useState(false);
  const [finaleOpen, setFinaleOpen] = useState(false);
  const [offlineVault, setOfflineVault] = useState<{ secondsAway: number; earned: number } | null>(null);

  const [cityHallOwned, setCityHallOwned] = useState(false);
  const [unlockedSet, setUnlockedSet] = useState<Set<string>>(new Set());
  const [nextGoal, setNextGoal] = useState<NextGoalInfo | null>(null);
  const [upgrades, setUpgrades] = useState<UpgradeLevels>({ ...DEFAULT_UPGRADES });
  const [expansion, setExpansion] = useState<ExpansionDataV1>(createDefaultExpansion());
  const [lastSavedText, setLastSavedText] = useState('Not saved yet');

  const [rush, setRush] = useState<RushHourSnapshot>({
    active: false,
    secondsLeft: 0,
    nextInSeconds: 45,
  });
  const [hud, setHud] = useState<PlayerHudSnapshot>({
    cash: 50,
    stackCount: 0,
    maxStack: 6,
    cashMultiplier: 1.0,
    scooterActive: false,
    hint: 'Drag anywhere on screen to brew Tea & stock the Counter!',
    activePad: null,
  });
  const [staff, setStaff] = useState<StaffHudSnapshot>({
    servers: 0,
    areaWorkers: 0,
    cleaners: 0,
    serverCost: 150,
    cleanerCost: 120,
    hrDeskUnlocked: false,
    dirtyTables: 0,
    waitingCustomers: 0,
    z1CounterStock: 0,
    z2CounterStock: 0,
    maxLaneStack: 8,
    nextServerRoleLabel: 'Cashier (Sells at Counter)',
  });
  const [stats, setStats] = useState({ unlocked: 4, total: 35, percent: 11, passivePerSec: 0 });
  const [banner, setBanner] = useState('BREW EMPIRE — DRAG ANYWHERE TO PLAY');

  const updateExpansionState = useCallback((updater: (prev: ExpansionDataV1) => ExpansionDataV1) => {
    const next = updater(expansionRef.current);
    expansionRef.current = next;
    setExpansion(next);
    saveExpansion(next);

    // Push live expansion parameters into engines
    aiRef.current?.setMaxStackPerProduct(getTableLaneCapacity(next.tableSpaceLevel));
    aiRef.current?.syncHiredAreaStaff(next.areaStaff);
    playerRef.current?.setFameMultiplier(getFameMultiplier(next.prestigeLevel));
    playerRef.current?.setExtraStaffPassive(getTotalAreaStaffIncome(next.areaStaff));
    dayNightRef.current?.setTheme(next.activeCity);
  }, []);

  const persistGame = useCallback(() => {
    const city = cityRef.current;
    const player = playerRef.current;
    const ai = aiRef.current;
    if (!city || !player || !ai) return;

    const unlockedIds: string[] = [];
    city.entities.forEach((ent) => {
      if (ent.unlocked) unlockedIds.push(ent.id);
    });

    const aiSnap = ai.getSnapshot();
    const ok = writeSave({
      saveVersion: CURRENT_SAVE_VERSION,
      savedAt: Date.now(),
      cash: Math.floor(player.cash),
      unlockedIds,
      padPaid: player.getPadPaidRecord(),
      servers: aiSnap.servers,
      cleaners: aiSnap.cleaners,
      upgrades: { ...upgradesRef.current },
    });
    saveExpansion(expansionRef.current);

    if (ok) {
      const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      setLastSavedText(`Saved at ${timeStr}`);
    }
  }, []);

  const syncStats = useCallback(() => {
    const city = cityRef.current;
    if (city) {
      const ow = city.getOwnershipStats();
      setStats(ow);
      setCityHallOwned(Boolean(city.entities.get('z6_brew_tower_hq')?.unlocked));
      setNextGoal(city.getNextBuyableEntity());

      const ids = new Set<string>();
      city.entities.forEach((e) => {
        if (e.unlocked) ids.add(e.id);
      });
      setUnlockedSet(ids);

      if (ow.unlocked > expansionRef.current.missionStats.buildingsUnlocked) {
        updateExpansionState((prev) => ({
          ...prev,
          missionStats: { ...prev.missionStats, buildingsUnlocked: ow.unlocked },
        }));
      }
    }
    aiRef.current?.syncAreaWorkers();
    aiRef.current?.emitStaffHud();
  }, [updateExpansionState]);

  const focusNextGoalCamera = useCallback(() => {
    const city = cityRef.current;
    if (!city) return;
    const goal = city.getNextBuyableEntity();
    setNextGoal(goal);
    if (!goal) return;

    const paid = playerRef.current?.getPaidForEntity(goal.id) ?? 0;
    const left = Math.max(0, goal.cost - paid);

    joystickRef.current.x = 0;
    joystickRef.current.z = 0;
    setMode('play');
    goalPanRef.current = {
      active: true,
      target: goal.padWorldPos.clone(),
      timer: 2.2,
      zoom: 1.05,
    };
    setBanner(
      paid > 0
        ? `NEXT BUY: ${goal.label.toUpperCase()} — PAID ${formatMoney(paid)} / LEFT ${formatMoney(left)}`
        : `NEXT BUY: ${goal.label.toUpperCase()} (${formatMoney(goal.cost)})`
    );
  }, []);

  const getMiniMapSnapshot = useCallback((): MiniMapSnapshot | null => {
    const city = cityRef.current;
    const player = playerRef.current;
    const ai = aiRef.current;
    if (!city || !player || !ai) return null;

    const entities = Array.from(city.entities.values()).map((e) => ({
      x: e.config.position[0],
      z: e.config.position[2],
      w: e.config.size[0],
      d: e.config.size[2],
      unlocked: e.unlocked,
    }));

    const goal = city.getNextBuyableEntity();
    return {
      playerX: player.root.position.x,
      playerZ: player.root.position.z,
      playerRotY: player.root.rotation.y,
      entities,
      actors: ai.getMiniMapActors(),
      nextGoal: goal ? { x: goal.padWorldPos.x, z: goal.padWorldPos.z } : null,
    };
  }, []);

  useEffect(() => {
    modeRef.current = mode;
    joystickRef.current.x = 0;
    joystickRef.current.z = 0;
    if (mode === 'play') desiredZoomRef.current = 0.85;
  }, [mode]);

  const anyModalOpen = hqStaffOpen || upgradesOpen || missionsOpen || finaleOpen || Boolean(offlineVault);
  useEffect(() => {
    if (anyModalOpen) {
      joystickRef.current.x = 0;
      joystickRef.current.z = 0;
    }
  }, [anyModalOpen]);

  useEffect(() => {
    setMuted(audio.initMuteFromStorage());
    const unlockAudio = () => audio.unlock();
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));

    window.addEventListener('pointerdown', unlockAudio, { passive: true });
    window.addEventListener('keydown', unlockAudio, { passive: true });
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
      document.removeEventListener('fullscreenchange', onFsChange);
    };
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.5, 500);
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    const city = new CityBuilder(scene);
    cityRef.current = city;

    const dayNight = new DayNightCycle(scene, (phase) => setDayPhase(phase));
    dayNightRef.current = dayNight;

    const effects = new EffectsManager(scene, {
      onRushChange: (snap) => setRush(snap),
      onBanner: (text) => setBanner(text),
    });
    effectsRef.current = effects;

    let panTimeout: number | undefined;

    const player = new PlayerController(city, {
      onHudChange: (snapshot) => setHud(snapshot),
      onBanner: (text) => setBanner(text),
      onCashEarned: (amt) => {
        expansionRef.current = {
          ...expansionRef.current,
          missionStats: {
            ...expansionRef.current.missionStats,
            cashEarned: expansionRef.current.missionStats.cashEarned + amt,
          },
        };
      },
      onEntityUnlocked: (entityId) => {
        syncStats();
        persistGame();
        if (entityId === 'z6_brew_tower_hq') {
          setFinaleOpen(true);
        } else {
          window.clearTimeout(panTimeout);
          panTimeout = window.setTimeout(() => focusNextGoalCamera(), 700);
        }
      },
    });
    playerRef.current = player;
    player.attachEffects(effects);

    const ai = new AISystem(city, {
      onSpawnCash: (pos, amount) => {
        const boosted = Math.max(1, Math.round(amount * player.getEffectiveCashMultiplier()));
        player.spawnCashBill(pos, boosted);
      },
      onStaffChange: (snapshot) => setStaff(snapshot),
      onBanner: (text) => {
        setBanner(text);
        if (text.startsWith('VIP')) audio.playVipArrival();
      },
      onCupServed: () => {
        expansionRef.current = {
          ...expansionRef.current,
          missionStats: {
            ...expansionRef.current.missionStats,
            cupsServed: expansionRef.current.missionStats.cupsServed + 1,
          },
        };
      },
      onTableCleaned: () => {
        expansionRef.current = {
          ...expansionRef.current,
          missionStats: {
            ...expansionRef.current.missionStats,
            tablesCleaned: expansionRef.current.missionStats.tablesCleaned + 1,
          },
        };
      },
    });
    aiRef.current = ai;
    player.attachAI(ai);

    // Restore Expansion + Core Save on Boot
    const loadedExp = loadExpansion();
    expansionRef.current = loadedExp;
    setExpansion(loadedExp);
    ai.setMaxStackPerProduct(getTableLaneCapacity(loadedExp.tableSpaceLevel));
    ai.syncHiredAreaStaff(loadedExp.areaStaff);
    player.setFameMultiplier(getFameMultiplier(loadedExp.prestigeLevel));
    player.setExtraStaffPassive(getTotalAreaStaffIncome(loadedExp.areaStaff));
    dayNight.setTheme(loadedExp.activeCity);

    const saved = loadSave();
    if (saved) {
      saved.unlockedIds.forEach((id) => {
        const ent = city.entities.get(id);
        if (ent && !ent.unlocked) {
          ent.unlocked = true;
          ent.popProgress = 1;
          ent.lockedGroup.visible = false;
          ent.unlockedGroup.visible = true;
          ent.unlockedGroup.scale.set(1, 1, 1);
          if (ent.padGroup) ent.padGroup.visible = false;
        }
      });

      city.refreshNextGoalBeacon();
      upgradesRef.current = { ...saved.upgrades };
      setUpgrades({ ...saved.upgrades });
      player.restoreProgress(saved.cash, saved.padPaid, saved.upgrades);

      for (let i = 0; i < saved.servers; i++) ai.hireServer();
      for (let i = 0; i < saved.cleaners; i++) ai.hireCleaner();

      // Calculate Offline Earnings Vault
      const baseRate =
        city.getOwnershipStats().passivePerSec + getTotalAreaStaffIncome(loadedExp.areaStaff);
      const totalRate = Math.round(baseRate * player.getEffectiveCashMultiplier());
      const offline = calculateOfflineEarnings(saved.savedAt, totalRate);
      if (offline) setOfflineVault(offline);

      setBanner(
        loadedExp.activeCity === 'neon-harbor'
          ? 'WELCOME BACK TO CITY 2: NEON HARBOR!'
          : 'WELCOME BACK TO BREW CITY!'
      );
      const savedTime = new Date(saved.savedAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
      setLastSavedText(`Restored (${savedTime})`);
    }
    syncStats();

    const saveTimer = window.setInterval(() => {
      setExpansion({ ...expansionRef.current });
      persistGame();
    }, 3000);
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') persistGame();
    };
    const onBeforeUnload = () => persistGame();

    const keys = new Set<string>();
    let dragging = false;
    let lastPos = { x: 0, y: 0 };

    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      keys.add(k);
      if (k === 'e' && expansionRef.current.scooterOwned && playerRef.current) {
        playerRef.current.setScooterActive(!playerRef.current.scooterActive);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
    const onWindowBlur = () => {
      keys.clear();
      dragging = false;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (modeRef.current !== 'map') return;
      dragging = true;
      lastPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!dragging || modeRef.current !== 'map') return;
      const dx = e.clientX - lastPos.x;
      const dy = e.clientY - lastPos.y;
      lastPos = { x: e.clientX, y: e.clientY };
      const panSpeed = 0.08 * zoomRef.current;
      desiredTargetRef.current.x = THREE.MathUtils.clamp(desiredTargetRef.current.x - dx * panSpeed, -75, 75);
      desiredTargetRef.current.z = THREE.MathUtils.clamp(desiredTargetRef.current.z - dy * panSpeed, -170, 22);
    };

    const onPointerUp = () => {
      dragging = false;
    };

    const onWheel = (e: WheelEvent) => {
      const minZ = modeRef.current === 'play' ? 0.65 : 0.7;
      const maxZ = modeRef.current === 'play' ? 1.5 : 3.6;
      desiredZoomRef.current = THREE.MathUtils.clamp(desiredZoomRef.current + e.deltaY * 0.001, minZ, maxZ);
    };

    const onResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);
    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('beforeunload', onBeforeUnload);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: true });

    let rafId = 0;
    let lastTime = performance.now();

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      let moveX = joystickRef.current.x;
      let moveZ = joystickRef.current.z;
      if (keys.has('w') || keys.has('arrowup')) moveZ -= 1;
      if (keys.has('s') || keys.has('arrowdown')) moveZ += 1;
      if (keys.has('a') || keys.has('arrowleft')) moveX -= 1;
      if (keys.has('d') || keys.has('arrowright')) moveX += 1;

      if (modeRef.current === 'play') {
        player.update(dt, moveX, moveZ);

        if (goalPanRef.current.active) {
          goalPanRef.current.timer -= Math.min(dt, 0.05);
          desiredTargetRef.current.copy(goalPanRef.current.target);
          desiredZoomRef.current = goalPanRef.current.zoom;
          if (goalPanRef.current.timer <= 0) {
            goalPanRef.current.active = false;
            desiredZoomRef.current = 0.85;
          }
        } else {
          desiredTargetRef.current.set(player.root.position.x, 0, player.root.position.z);
        }

        const nearHr = ai.isNearHRDesk(player.root.position);
        if (nearHr && !hrAutoOpenedRef.current) {
          hrAutoOpenedRef.current = true;
          setHqStaffOpen(true);
        } else if (!nearHr) {
          hrAutoOpenedRef.current = false;
        }

        const nearHq = player.isNearHQOffice();
        if (nearHq && !hqAutoOpenedRef.current) {
          hqAutoOpenedRef.current = true;
          setHqStaffOpen(true);
        } else if (!nearHq) {
          hqAutoOpenedRef.current = false;
        }
      } else {
        goalPanRef.current.active = false;
        player.update(dt, 0, 0);
        const pan = 36 * zoomRef.current * Math.min(dt, 0.05);
        desiredTargetRef.current.x = THREE.MathUtils.clamp(desiredTargetRef.current.x + moveX * pan, -75, 75);
        desiredTargetRef.current.z = THREE.MathUtils.clamp(desiredTargetRef.current.z + moveZ * pan, -170, 22);
      }

      const camLerp = goalPanRef.current.active ? 0.065 : 0.12;
      camTargetRef.current.lerp(desiredTargetRef.current, camLerp);
      zoomRef.current = THREE.MathUtils.lerp(zoomRef.current, desiredZoomRef.current, 0.08);

      camera.position.set(camTargetRef.current.x, 20 * zoomRef.current, camTargetRef.current.z + 18 * zoomRef.current);
      camera.lookAt(camTargetRef.current.x, 0.6, camTargetRef.current.z - 1.5);

      const aiDt = effects.isRushActive() ? dt * 1.35 : dt;
      ai.update(aiDt);
      effects.update(dt);
      dayNight.update(dt);
      city.update(dt);
      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      persistGame();
      window.clearTimeout(panTimeout);
      window.clearInterval(saveTimer);
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('beforeunload', onBeforeUnload);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      dayNight.dispose();
      effects.dispose();
      city.dispose();
      renderer.dispose();
      container.removeChild(renderer.domElement);
    };
  }, [focusNextGoalCamera, persistGame, syncStats]);

  // ==================== HANDLERS ====================

  const handleToggleFullscreen = async () => {
    try {
      const doc = document as Document & { webkitExitFullscreen?: () => Promise<void> };
      const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> };
      if (!document.fullscreenElement) {
        if (el.requestFullscreen) await el.requestFullscreen();
        else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
      } else {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen();
      }
    } catch {
      setBanner('FULLSCREEN BLOCKED BY BROWSER');
    }
  };

  const handleBuyUpgrade = (id: UpgradeId) => {
    const player = playerRef.current;
    if (!player) return;
    const cfg = UPGRADE_LIST.find((u) => u.id === id);
    if (!cfg) return;
    const currentLv = upgradesRef.current[id];
    if (currentLv >= cfg.maxLevel) return;

    const cost = getUpgradeCost(id, currentLv);
    if (!player.spendCash(cost)) {
      audio.playError();
      setBanner(`NEED ${formatMoney(cost)} FOR ${cfg.name.toUpperCase()}`);
      return;
    }

    const nextLevels: UpgradeLevels = { ...upgradesRef.current, [id]: currentLv + 1 };
    upgradesRef.current = nextLevels;
    setUpgrades(nextLevels);
    player.applyUpgradeLevels(nextLevels);
    audio.playUpgradeChime();
    setBanner(`UPGRADED ${cfg.name.toUpperCase()} TO LV.${currentLv + 1}!`);
    persistGame();
  };

  const handleBuyTableSpace = () => {
    const player = playerRef.current;
    if (!player) return;
    const lv = expansionRef.current.tableSpaceLevel;
    if (lv >= 10) return;
    const cost = getTableSpaceCost(lv);
    if (!player.spendCash(cost)) {
      audio.playError();
      setBanner(`NEED ${formatMoney(cost)} FOR COUNTER TABLE SPACE`);
      return;
    }
    updateExpansionState((prev) => ({ ...prev, tableSpaceLevel: prev.tableSpaceLevel + 1 }));
    audio.playUpgradeChime();
    setBanner(`COUNTER SPACE UPGRADED: ${getTableLaneCapacity(lv + 1)} ITEMS PER LANE!`);
    persistGame();
  };

  const handleBuyOrToggleScooter = () => {
    const player = playerRef.current;
    if (!player) return;
    if (expansionRef.current.scooterOwned) {
      player.setScooterActive(!player.scooterActive);
      audio.playBrewPop(6);
      setBanner(player.scooterActive ? 'BREW SCOOTER ACTIVE — 2.1X SPEED!' : 'SCOOTER PARKED');
      return;
    }
    if (!player.spendCash(SCOOTER_COST)) {
      audio.playError();
      setBanner(`NEED ${formatMoney(SCOOTER_COST)} FOR ELECTRIC SCOOTER`);
      return;
    }
    updateExpansionState((prev) => ({ ...prev, scooterOwned: true }));
    player.setScooterActive(true);
    audio.playUnlockFanfare(false);
    setBanner('ELECTRIC BREW SCOOTER UNLOCKED!');
    persistGame();
  };

  const handleHireShopServer = () => {
    const player = playerRef.current;
    const ai = aiRef.current;
    if (!player || !ai) return;
    const cost = ai.getServerCost();
    if (player.spendCash(cost)) {
      ai.hireServer();
      updateExpansionState((prev) => ({
        ...prev,
        missionStats: { ...prev.missionStats, staffHired: prev.missionStats.staffHired + 1 },
      }));
      audio.playUpgradeChime();
      persistGame();
    } else {
      audio.playError();
      setBanner(`NEED ${formatMoney(cost)} TO HIRE STAFF`);
    }
  };

  const handleHireCleaner = () => {
    const player = playerRef.current;
    const ai = aiRef.current;
    if (!player || !ai) return;
    const cost = ai.getCleanerCost();
    if (player.spendCash(cost)) {
      ai.hireCleaner();
      updateExpansionState((prev) => ({
        ...prev,
        missionStats: { ...prev.missionStats, staffHired: prev.missionStats.staffHired + 1 },
      }));
      audio.playUpgradeChime();
      persistGame();
    } else {
      audio.playError();
      setBanner(`NEED ${formatMoney(cost)} TO HIRE CLEANER`);
    }
  };

  const handleHireAreaStaff = (def: AreaStaffDef) => {
    const player = playerRef.current;
    if (!player) return;
    const count = expansionRef.current.areaStaff[def.key] ?? 0;
    if (count >= def.maxCount || !unlockedSet.has(def.requiresEntityId)) return;

    const cost = getAreaStaffCost(def, count);
    if (!player.spendCash(cost)) {
      audio.playError();
      setBanner(`NEED ${formatMoney(cost)} FOR ${def.roleTitle.toUpperCase()}`);
      return;
    }

    updateExpansionState((prev) => ({
      ...prev,
      areaStaff: { ...prev.areaStaff, [def.key]: count + 1 },
      missionStats: { ...prev.missionStats, staffHired: prev.missionStats.staffHired + 1 },
    }));
    audio.playUpgradeChime();
    setBanner(`HIRED ${def.roleTitle.toUpperCase()}!`);
    persistGame();
  };

  const handleClaimMission = (mission: MissionDef) => {
    if (expansionRef.current.claimedMissions.includes(mission.id)) return;
    const val = expansionRef.current.missionStats[mission.statKey] ?? 0;
    if (val < mission.target) return;

    playerRef.current?.addCash(mission.cashReward);
    updateExpansionState((prev) => ({
      ...prev,
      stars: prev.stars + mission.starReward,
      claimedMissions: [...prev.claimedMissions, mission.id],
    }));
    audio.playUnlockFanfare(false);
    setBanner(`MISSION COMPLETE: +${formatMoney(mission.cashReward)} & +${mission.starReward}★!`);
    persistGame();
  };

  const handlePrestigeCityTwo = () => {
    const nextPrestige = expansionRef.current.prestigeLevel + 1;
    const nextCity = expansionRef.current.activeCity === 'brew-city' ? 'neon-harbor' : 'brew-city';
    const fameMult = getFameMultiplier(nextPrestige);

    clearSave();
    upgradesRef.current = { ...DEFAULT_UPGRADES };
    setUpgrades({ ...DEFAULT_UPGRADES });
    cityRef.current?.resetToActOne();
    playerRef.current?.reset(250);
    aiRef.current?.reset();

    updateExpansionState((prev) => ({
      ...createDefaultExpansion(),
      stars: prev.stars + 10,
      prestigeLevel: nextPrestige,
      activeCity: nextCity,
      scooterOwned: prev.scooterOwned,
    }));

    setFinaleOpen(false);
    setMode('play');
    audio.playUnlockFanfare(true);
    setBanner(
      `LAUNCHED ${nextCity === 'neon-harbor' ? 'CITY 2: NEON HARBOR' : 'BREW CITY'} — PERMANENT ${fameMult}X FAME!`
    );
    syncStats();
    persistGame();
  };

  const handleReset = () => {
    clearSave();
    clearExpansion();
    upgradesRef.current = { ...DEFAULT_UPGRADES };
    setUpgrades({ ...DEFAULT_UPGRADES });
    const fresh = createDefaultExpansion();
    expansionRef.current = fresh;
    setExpansion(fresh);
    goalPanRef.current.active = false;
    cityRef.current?.resetToActOne();
    playerRef.current?.reset(50);
    playerRef.current?.setFameMultiplier(1);
    playerRef.current?.setExtraStaffPassive(0);
    aiRef.current?.reset();
    aiRef.current?.setMaxStackPerProduct(8);
    aiRef.current?.syncHiredAreaStaff(fresh.areaStaff);
    dayNightRef.current?.setTheme('brew-city');
    effectsRef.current?.reset();
    setHqStaffOpen(false);
    setUpgradesOpen(false);
    setMissionsOpen(false);
    setFinaleOpen(false);
    setOfflineVault(null);
    setMode('play');
    setActiveZone(1);
    setLastSavedText('Reset to fresh save');
    setBanner('RESET TO ACT 1: STREET TEA CART');
    syncStats();
  };

  const jumpToZone = (zone: ZoneId) => {
    setMode('map');
    setActiveZone(zone);
    const cam = ZONE_CAMERAS[zone];
    desiredTargetRef.current.set(...cam.target);
    desiredZoomRef.current = cam.zoom;
    setBanner(cam.name.toUpperCase());
  };

  const fameMult = getFameMultiplier(expansion.prestigeLevel);
  const effectiveMult = hud.cashMultiplier * fameMult * (rush.active ? 2 : 1);
  const totalBasePassive = stats.passivePerSec + getTotalAreaStaffIncome(expansion.areaStaff);
  const boostedPassive = Math.round(totalBasePassive * effectiveMult);

  const readyMissionCount = DAILY_MISSIONS.filter(
    (m) =>
      !expansion.claimedMissions.includes(m.id) &&
      (expansion.missionStats[m.statKey] ?? 0) >= m.target
  ).length;

  const nextGoalPaid = nextGoal ? playerRef.current?.getPaidForEntity(nextGoal.id) ?? 0 : 0;
  const nextGoalLeft = nextGoal ? Math.max(0, nextGoal.cost - nextGoalPaid) : 0;
  const nextGoalPct = nextGoal && nextGoal.cost > 0 ? Math.round((nextGoalPaid / nextGoal.cost) * 100) : 0;
  const activePadPct = hud.activePad ? Math.round((hud.activePad.paid / hud.activePad.cost) * 100) : 0;

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-sky-200 select-none">
      <div ref={mountRef} className="h-full w-full" />

      {/* Anywhere Screen Drag Movement */}
      <VirtualJoystick inputRef={joystickRef} visible={mode === 'play' && !anyModalOpen} />

      {/* ZERO-OVERLAP TOP HUD */}
      <div className="pointer-events-none fixed top-0 left-0 right-0 z-20 flex flex-col gap-1.5 p-2">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          {/* Stats Pill */}
          <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-900/90 px-2.5 py-1.5 text-white shadow-lg backdrop-blur">
            <span className="text-xs font-black tracking-wide text-emerald-400">
              {expansion.activeCity === 'neon-harbor' ? 'NEON HARBOR' : 'BREW CITY'}
            </span>
            <span className="rounded-md bg-emerald-600 px-2 py-0.5 text-xs font-extrabold">
              {formatMoney(hud.cash)}
            </span>
            <span className="rounded-md bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-slate-950">
              TRAY {hud.stackCount}/{hud.maxStack}
            </span>
            <span className="rounded-md bg-teal-600 px-1.5 py-0.5 text-[10px] font-bold">
              TABLE {staff.z1CounterStock + staff.z2CounterStock}/{staff.maxLaneStack * 3}
            </span>
            <span className="rounded-md bg-sky-600 px-1.5 py-0.5 text-[10px] font-bold">
              Q {staff.waitingCustomers}
            </span>
            {fameMult > 1 && (
              <span className="rounded-md bg-fuchsia-600 px-1.5 py-0.5 text-[10px] font-black">
                FAME {fameMult}X
              </span>
            )}
            {rush.active && (
              <span className="animate-pulse rounded-md bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-slate-950">
                2X {rush.secondsLeft}s
              </span>
            )}
            {staff.dirtyTables > 0 && (
              <span className="rounded-md bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold">
                MESS {staff.dirtyTables}
              </span>
            )}
            <span className="hidden rounded-md bg-slate-700 px-1.5 py-0.5 text-[10px] font-bold lg:inline">
              CITY {stats.percent}% {boostedPassive > 0 ? `(+${formatMoney(boostedPassive)}/s)` : ''}
            </span>
          </div>

          {/* Action Buttons */}
          <div className="pointer-events-auto flex flex-wrap items-center gap-1">
            <button
              onClick={() => dayNightRef.current?.skipToNextPhase()}
              className="rounded-lg bg-indigo-900/90 px-2 py-1.5 text-[11px] font-bold text-amber-200 shadow hover:bg-indigo-800"
              title="Tap to change Time of Day"
            >
              {dayPhase}
            </button>
            <button
              onClick={handleToggleFullscreen}
              className="rounded-lg bg-slate-900/90 px-2 py-1.5 text-[11px] font-bold text-white shadow hover:bg-slate-800"
            >
              {isFullscreen ? 'Exit' : 'Full'}
            </button>
            <button
              onClick={() => setMuted(audio.toggleMute())}
              className={`rounded-lg px-2 py-1.5 text-[11px] font-bold shadow ${
                muted ? 'bg-rose-600 text-white' : 'bg-slate-900/90 text-emerald-300'
              }`}
            >
              {muted ? 'Mute' : 'SFX'}
            </button>
            <button
              onClick={() => {
                setHqStaffOpen(false);
                setUpgradesOpen(false);
                setMissionsOpen((v) => !v);
              }}
              className="relative rounded-lg bg-amber-500 px-2 py-1.5 text-[11px] font-extrabold text-slate-950 shadow hover:bg-amber-400"
            >
              ★ {expansion.stars}
              {readyMissionCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-600 text-[9px] font-black text-white">
                  {readyMissionCount}
                </span>
              )}
            </button>
            <button
              onClick={() => {
                setHqStaffOpen(false);
                setMissionsOpen(false);
                setUpgradesOpen((v) => !v);
              }}
              className="rounded-lg bg-purple-600 px-2 py-1.5 text-[11px] font-bold text-white shadow hover:bg-purple-500"
            >
              Upgrades
            </button>
            <button
              onClick={() => {
                setUpgradesOpen(false);
                setMissionsOpen(false);
                setHqStaffOpen((v) => !v);
              }}
              className="rounded-lg bg-sky-600 px-2 py-1.5 text-[11px] font-bold text-white shadow hover:bg-sky-500"
            >
              HQ Staff ({staff.servers + getTotalAreaStaffCount(expansion.areaStaff) + staff.cleaners})
            </button>
            <button
              onClick={() => setMode(mode === 'play' ? 'map' : 'play')}
              className="rounded-lg bg-emerald-600 px-2 py-1.5 text-[11px] font-bold text-white shadow hover:bg-emerald-500"
            >
              {mode === 'play' ? 'Map' : 'Play'}
            </button>
            {cityHallOwned && (
              <button
                onClick={() => setFinaleOpen(true)}
                className="rounded-lg bg-fuchsia-600 px-2 py-1.5 text-[11px] font-extrabold text-white shadow hover:bg-fuchsia-500"
              >
                City 2
              </button>
            )}
            <button
              onClick={() => {
                playerRef.current?.addCash(500);
                persistGame();
              }}
              className="rounded-lg bg-amber-400 px-2 py-1.5 text-[11px] font-bold text-slate-950 shadow"
            >
              +$500
            </button>
            <button
              onClick={handleReset}
              className="rounded-lg bg-slate-800 px-2 py-1.5 text-[11px] font-bold text-slate-200 shadow"
            >
              Reset
            </button>
          </div>
        </div>

        {/* Row 2: Dedicated NEXT BUY Box + Non-Overlapping Status Line */}
        <div className="flex flex-wrap items-start justify-between gap-2">
          {nextGoal && (
            <button
              onClick={focusNextGoalCamera}
              className="pointer-events-auto flex items-center gap-2 rounded-xl border border-amber-400/80 bg-slate-900/90 px-2.5 py-1.5 text-left text-white shadow-xl backdrop-blur transition hover:bg-slate-800"
            >
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-400 text-sm font-black text-slate-950">
                &rarr;
              </div>
              <div className="min-w-[130px]">
                <div className="flex items-center justify-between gap-2 text-[10px] font-extrabold tracking-wider text-amber-300">
                  <span>NEXT BUY • ACT {nextGoal.zone}</span>
                  <span>{formatMoney(nextGoal.cost)}</span>
                </div>
                <div className="truncate text-xs font-extrabold text-white">{nextGoal.label}</div>
                {nextGoalPaid > 0 && (
                  <div className="mt-0.5">
                    <div className="flex justify-between text-[9px] font-bold">
                      <span className="text-emerald-300">Paid {formatMoney(nextGoalPaid)}</span>
                      <span className="text-rose-300">Left {formatMoney(nextGoalLeft)}</span>
                    </div>
                    <div className="mt-0.5 h-1 w-full overflow-hidden rounded-full bg-slate-700">
                      <div style={{ width: `${nextGoalPct}%` }} className="h-full bg-emerald-400" />
                    </div>
                  </div>
                )}
              </div>
            </button>
          )}

          <div className="ml-auto flex flex-col items-end gap-0.5">
            <div
              className={`rounded-full px-3 py-1 text-[11px] font-bold tracking-wide shadow backdrop-blur ${
                rush.active ? 'bg-amber-400 text-slate-950' : 'bg-slate-900/80 text-amber-300'
              }`}
            >
              {banner}
            </div>
            {mode === 'play' && (
              <div className="hidden rounded-full bg-white/90 px-2.5 py-0.5 text-[10px] font-semibold text-slate-800 shadow sm:block">
                {hud.hint}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Quick Scooter Ride Toggle Button (Bottom-Left) */}
      {mode === 'play' && !anyModalOpen && (
        <button
          onClick={handleBuyOrToggleScooter}
          className={`fixed bottom-3 left-3 z-20 rounded-2xl border-2 px-3.5 py-2 text-xs font-extrabold shadow-xl transition ${
            expansion.scooterOwned
              ? hud.scooterActive
                ? 'border-amber-300 bg-amber-400 text-slate-950'
                : 'border-white/50 bg-slate-900/85 text-amber-300'
              : 'border-white/30 bg-slate-900/75 text-slate-200'
          }`}
        >
          {expansion.scooterOwned
            ? hud.scooterActive
              ? 'Scooter: ON (2.1x)'
              : 'Ride Scooter [E]'
            : `Buy Scooter (${formatMoney(SCOOTER_COST)})`}
        </button>
      )}

      {/* Live Pad Investment Tracker Card */}
      {mode === 'play' && hud.activePad && (
        <div className="pointer-events-none fixed bottom-4 left-1/2 z-20 w-72 -translate-x-1/2 rounded-2xl border border-emerald-400/60 bg-slate-900/95 p-3 text-white shadow-2xl backdrop-blur">
          <div className="flex items-center justify-between text-xs font-extrabold">
            <span className="truncate text-emerald-400">{hud.activePad.label.toUpperCase()}</span>
            <span className="text-amber-300">{activePadPct}%</span>
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[11px] font-bold">
            <span className="text-emerald-300">Invested: {formatMoney(hud.activePad.paid)}</span>
            <span className="text-rose-300">Left: {formatMoney(hud.activePad.remaining)}</span>
          </div>
          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-700">
            <div
              style={{ width: `${activePadPct}%` }}
              className="h-full rounded-full bg-emerald-400 transition-all duration-150"
            />
          </div>
          <div className="mt-1 text-center text-[10px] text-slate-400">
            Total Price: {formatMoney(hud.activePad.cost)}
          </div>
        </div>
      )}

      {/* Compact Live Mini-Map */}
      {mode === 'play' && !anyModalOpen && (
        <MiniMap getSnapshot={getMiniMapSnapshot} onExpandMap={() => setMode('map')} />
      )}

      {/* Brew HQ Global Staff & HR Modal */}
      <HQStaffModal
        open={hqStaffOpen}
        cash={hud.cash}
        staff={staff}
        areaStaff={expansion.areaStaff}
        unlockedIds={unlockedSet}
        cityPassivePerSec={stats.passivePerSec}
        effectiveMultiplier={effectiveMult}
        onHireShopServer={handleHireShopServer}
        onHireCleaner={handleHireCleaner}
        onHireAreaStaff={handleHireAreaStaff}
        onClose={() => setHqStaffOpen(false)}
      />

      {/* Player & Table Upgrades Modal */}
      <UpgradeModal
        open={upgradesOpen}
        cash={hud.cash}
        levels={upgrades}
        tableSpaceLevel={expansion.tableSpaceLevel}
        scooterOwned={expansion.scooterOwned}
        scooterActive={hud.scooterActive}
        lastSavedText={lastSavedText}
        onBuyUpgrade={handleBuyUpgrade}
        onBuyTableSpace={handleBuyTableSpace}
        onBuyOrToggleScooter={handleBuyOrToggleScooter}
        onSaveNow={() => {
          persistGame();
          audio.playUpgradeChime();
          setBanner('GAME PROGRESS SAVED!');
        }}
        onClose={() => setUpgradesOpen(false)}
      />

      {/* Daily Missions Modal */}
      <MissionsModal
        open={missionsOpen}
        stats={expansion.missionStats}
        claimedIds={expansion.claimedMissions}
        stars={expansion.stars}
        onClaim={handleClaimMission}
        onClose={() => setMissionsOpen(false)}
      />

      {/* Offline Earnings Welcome-Back Vault Modal */}
      {offlineVault && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl border-2 border-emerald-400 bg-slate-900 p-6 text-center text-white shadow-2xl">
            <div className="mx-auto mb-2 inline-block rounded-full bg-emerald-500 px-3 py-1 text-xs font-black text-slate-950">
              OFFLINE VAULT
            </div>
            <h2 className="text-xl font-black text-white">WELCOME BACK, BOSS!</h2>
            <p className="mt-1 text-xs text-slate-300">
              Your Brew HQ &amp; city staff kept working for{' '}
              <span className="font-bold text-amber-300">
                {Math.max(1, Math.round(offlineVault.secondsAway / 60))} min
              </span>{' '}
              while you were away.
            </p>
            <div className="my-4 rounded-2xl bg-slate-800 py-3 text-3xl font-black text-emerald-400">
              +{formatMoney(offlineVault.earned)}
            </div>
            <button
              onClick={() => {
                playerRef.current?.addCash(offlineVault.earned);
                audio.playUnlockFanfare(false);
                setOfflineVault(null);
                persistGame();
              }}
              className="w-full rounded-xl bg-emerald-500 py-3 text-sm font-black text-slate-950 shadow hover:bg-emerald-400"
            >
              COLLECT EARNINGS
            </button>
          </div>
        </div>
      )}

      {/* Grand Finale & Prestige City 2 (Neon Harbor) Modal */}
      {finaleOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl border-2 border-amber-400 bg-slate-900 p-6 text-center text-white shadow-2xl">
            <div className="mx-auto mb-2 inline-block rounded-full bg-amber-400 px-3 py-1 text-xs font-black tracking-widest text-slate-950">
              CITY OWNER ACHIEVED
            </div>
            <h2 className="text-2xl font-black text-emerald-400">
              {expansion.activeCity === 'neon-harbor' ? 'NEON HARBOR CONQUERED!' : 'WELCOME TO BREW CITY!'}
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              Launch your empire into{' '}
              <span className="font-bold text-sky-300">
                {expansion.activeCity === 'neon-harbor' ? 'Brew City Prestige+' : 'City 2: Neon Harbor'}
              </span>{' '}
              with a permanent{' '}
              <span className="font-black text-amber-300">
                {getFameMultiplier(expansion.prestigeLevel + 1)}x Brand Fame Multiplier
              </span>{' '}
              + 10 Achievement Stars!
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <button
                onClick={handlePrestigeCityTwo}
                className="w-full rounded-xl bg-fuchsia-600 py-2.5 text-xs font-black text-white shadow hover:bg-fuchsia-500"
              >
                Prestige &rarr; Launch City 2 ({getFameMultiplier(expansion.prestigeLevel + 1)}x Fame)
              </button>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setFinaleOpen(false);
                    setMode('map');
                    setActiveZone(6);
                    desiredTargetRef.current.set(...ZONE_CAMERAS[6].target);
                    desiredZoomRef.current = ZONE_CAMERAS[6].zoom;
                    effectsRef.current?.startFireworksShow(10, new THREE.Vector3(0, 0, -152));
                    audio.playUnlockFanfare(true);
                  }}
                  className="flex-1 rounded-xl bg-amber-400 py-2.5 text-xs font-black text-slate-950 hover:bg-amber-300"
                >
                  Fireworks
                </button>
                <button
                  onClick={() => setFinaleOpen(false)}
                  className="flex-1 rounded-xl bg-emerald-600 py-2.5 text-xs font-black text-white hover:bg-emerald-500"
                >
                  Keep Playing
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Act Navigator (Full Map Mode) */}
      {mode === 'map' && (
        <div className="fixed bottom-4 left-1/2 z-20 flex -translate-x-1/2 flex-wrap justify-center gap-1.5 rounded-2xl bg-slate-900/85 p-2 shadow-xl backdrop-blur">
          {([1, 2, 3, 4, 5, 6] as ZoneId[]).map((z) => (
            <button
              key={z}
              onClick={() => jumpToZone(z)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                activeZone === z
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
            >
              Act {z}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
