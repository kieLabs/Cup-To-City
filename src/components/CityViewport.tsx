'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { ZONE_CAMERAS, ZoneId } from '@/data/cities/city1-brew-city';
import { CityBuilder } from '@/engine/city/CityBuilder';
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
import { audio } from '@/engine/audio/AudioManager';
import { EffectsManager, RushHourSnapshot } from '@/engine/fx/EffectsManager';
import VirtualJoystick from '@/components/VirtualJoystick';
import UpgradeModal from '@/components/UpgradeModal';

type CameraMode = 'play' | 'map';

export default function CityViewport() {
  const mountRef = useRef<HTMLDivElement>(null);
  const cityRef = useRef<CityBuilder | null>(null);
  const playerRef = useRef<PlayerController | null>(null);
  const aiRef = useRef<AISystem | null>(null);
  const effectsRef = useRef<EffectsManager | null>(null);
  const joystickRef = useRef({ x: 0, z: 0 });
  const modeRef = useRef<CameraMode>('play');
  const hrAutoOpenedRef = useRef(false);
  const hqAutoOpenedRef = useRef(false);
  const upgradesRef = useRef<UpgradeLevels>({ ...DEFAULT_UPGRADES });

  const camTargetRef = useRef(new THREE.Vector3(0, 0, 3.6));
  const desiredTargetRef = useRef(new THREE.Vector3(0, 0, 3.6));
  const zoomRef = useRef(0.85);
  const desiredZoomRef = useRef(0.85);

  const [mode, setMode] = useState<CameraMode>('play');
  const [activeZone, setActiveZone] = useState<ZoneId>(1);
  const [muted, setMuted] = useState(false);
  const [hrOpen, setHrOpen] = useState(false);
  const [upgradesOpen, setUpgradesOpen] = useState(false);
  const [finaleOpen, setFinaleOpen] = useState(false);
  const [cityHallOwned, setCityHallOwned] = useState(false);
  const [upgrades, setUpgrades] = useState<UpgradeLevels>({ ...DEFAULT_UPGRADES });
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
    hint: 'Move to the Tea Cart to brew fresh cups!',
  });
  const [staff, setStaff] = useState<StaffHudSnapshot>({
    servers: 0,
    cleaners: 0,
    serverCost: 150,
    cleanerCost: 120,
    hrDeskUnlocked: false,
    dirtyTables: 0,
    waitingCustomers: 0,
  });
  const [stats, setStats] = useState({ unlocked: 4, total: 35, percent: 11, passivePerSec: 0 });
  const [banner, setBanner] = useState('BREW EMPIRE — FROM TEA CART TO CITY KING');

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

    if (ok) {
      const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      setLastSavedText(`Saved at ${timeStr}`);
    }
  }, []);

  const syncStats = useCallback(() => {
    if (cityRef.current) {
      setStats(cityRef.current.getOwnershipStats());
      setCityHallOwned(Boolean(cityRef.current.entities.get('z6_brew_tower_hq')?.unlocked));
    }
    aiRef.current?.emitStaffHud();
  }, []);

  useEffect(() => {
    modeRef.current = mode;
    if (mode === 'play') desiredZoomRef.current = 0.85;
  }, [mode]);

  useEffect(() => {
    setMuted(audio.initMuteFromStorage());
    const unlockAudio = () => audio.unlock();
    window.addEventListener('pointerdown', unlockAudio, { passive: true });
    window.addEventListener('keydown', unlockAudio, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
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

    const effects = new EffectsManager(scene, {
      onRushChange: (snap) => setRush(snap),
      onBanner: (text) => setBanner(text),
    });
    effectsRef.current = effects;

    const player = new PlayerController(city, {
      onHudChange: (snapshot) => setHud(snapshot),
      onBanner: (text) => setBanner(text),
      onEntityUnlocked: (entityId) => {
        syncStats();
        persistGame();
        if (entityId === 'z6_brew_tower_hq') {
          setFinaleOpen(true);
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
    });
    aiRef.current = ai;
    player.attachAI(ai);

    // Restore Versioned Save on Boot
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

      upgradesRef.current = { ...saved.upgrades };
      setUpgrades({ ...saved.upgrades });
      player.restoreProgress(saved.cash, saved.padPaid, saved.upgrades);

      for (let i = 0; i < saved.servers; i++) ai.hireServer();
      for (let i = 0; i < saved.cleaners; i++) ai.hireCleaner();

      setBanner('WELCOME BACK TO BREW CITY — PROGRESS RESTORED!');
      const savedTime = new Date(saved.savedAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
      setLastSavedText(`Restored (${savedTime})`);
    }
    syncStats();

    const saveTimer = window.setInterval(() => persistGame(), 3000);
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') persistGame();
    };
    const onBeforeUnload = () => persistGame();

    const keys = new Set<string>();
    let dragging = false;
    let lastPos = { x: 0, y: 0 };

    const onKeyDown = (e: KeyboardEvent) => keys.add(e.key.toLowerCase());
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());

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
        desiredTargetRef.current.set(player.root.position.x, 0, player.root.position.z);

        const nearHr = ai.isNearHRDesk(player.root.position);
        if (nearHr && !hrAutoOpenedRef.current) {
          hrAutoOpenedRef.current = true;
          setHrOpen(true);
        } else if (!nearHr) {
          hrAutoOpenedRef.current = false;
        }

        const nearHq = player.isNearHQOffice();
        if (nearHq && !hqAutoOpenedRef.current) {
          hqAutoOpenedRef.current = true;
          setUpgradesOpen(true);
        } else if (!nearHq) {
          hqAutoOpenedRef.current = false;
        }
      } else {
        player.update(dt, 0, 0);
        const pan = 36 * zoomRef.current * Math.min(dt, 0.05);
        desiredTargetRef.current.x = THREE.MathUtils.clamp(desiredTargetRef.current.x + moveX * pan, -75, 75);
        desiredTargetRef.current.z = THREE.MathUtils.clamp(desiredTargetRef.current.z + moveZ * pan, -170, 22);
      }

      camTargetRef.current.lerp(desiredTargetRef.current, 0.12);
      zoomRef.current = THREE.MathUtils.lerp(zoomRef.current, desiredZoomRef.current, 0.1);

      camera.position.set(camTargetRef.current.x, 20 * zoomRef.current, camTargetRef.current.z + 18 * zoomRef.current);
      camera.lookAt(camTargetRef.current.x, 0.6, camTargetRef.current.z - 1.5);

      // Customers & staff move 1.35x faster during Rush Hour!
      const aiDt = effects.isRushActive() ? dt * 1.35 : dt;
      ai.update(aiDt);
      effects.update(dt);
      city.update(dt);
      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      persistGame();
      window.clearInterval(saveTimer);
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('beforeunload', onBeforeUnload);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      effects.dispose();
      city.dispose();
      renderer.dispose();
      container.removeChild(renderer.domElement);
    };
  }, [persistGame, syncStats]);

  const handleToggleMute = () => {
    setMuted(audio.toggleMute());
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

    const nextLevels: UpgradeLevels = {
      ...upgradesRef.current,
      [id]: currentLv + 1,
    };
    upgradesRef.current = nextLevels;
    setUpgrades(nextLevels);
    player.applyUpgradeLevels(nextLevels);
    audio.playUpgradeChime();
    effectsRef.current?.spawnTextPopup(
      new THREE.Vector3(player.root.position.x, 3.0, player.root.position.z),
      `${cfg.name.toUpperCase()} +1!`,
      '#C084FC',
      '#3B0764',
      1.15
    );
    setBanner(`UPGRADED ${cfg.name.toUpperCase()} TO LV.${currentLv + 1}!`);
    persistGame();
  };

  const handleHireServer = () => {
    const player = playerRef.current;
    const ai = aiRef.current;
    if (!player || !ai) return;
    const cost = ai.getServerCost();
    if (player.spendCash(cost)) {
      ai.hireServer();
      audio.playUpgradeChime();
      persistGame();
    } else {
      audio.playError();
      setBanner(`NEED $${cost.toLocaleString()} TO HIRE AI SERVER`);
    }
  };

  const handleHireCleaner = () => {
    const player = playerRef.current;
    const ai = aiRef.current;
    if (!player || !ai) return;
    const cost = ai.getCleanerCost();
    if (player.spendCash(cost)) {
      ai.hireCleaner();
      audio.playUpgradeChime();
      persistGame();
    } else {
      audio.playError();
      setBanner(`NEED $${cost.toLocaleString()} TO HIRE AI CLEANER`);
    }
  };

  const handleCelebrateCity = () => {
    setMode('map');
    setActiveZone(6);
    const cam = ZONE_CAMERAS[6];
    desiredTargetRef.current.set(...cam.target);
    desiredZoomRef.current = cam.zoom;
    effectsRef.current?.startFireworksShow(10, new THREE.Vector3(0, 0, -152));
    audio.playUnlockFanfare(true);
    setBanner('FIREWORKS OVER BREW CITY!');
  };

  const jumpToZone = (zone: ZoneId) => {
    setMode('map');
    setActiveZone(zone);
    const cam = ZONE_CAMERAS[zone];
    desiredTargetRef.current.set(...cam.target);
    desiredZoomRef.current = cam.zoom;
    setBanner(cam.name.toUpperCase());
  };

  const handleReset = () => {
    clearSave();
    upgradesRef.current = { ...DEFAULT_UPGRADES };
    setUpgrades({ ...DEFAULT_UPGRADES });
    cityRef.current?.resetToActOne();
    playerRef.current?.reset();
    aiRef.current?.reset();
    effectsRef.current?.reset();
    setHrOpen(false);
    setUpgradesOpen(false);
    setFinaleOpen(false);
    setMode('play');
    setActiveZone(1);
    setLastSavedText('Reset to fresh save');
    setBanner('RESET TO ACT 1: STREET TEA CART');
    syncStats();
  };

  const effectiveMult = hud.cashMultiplier * (rush.active ? 2 : 1);
  const boostedPassive = Math.round(stats.passivePerSec * effectiveMult);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-sky-200 select-none">
      <div ref={mountRef} className="h-full w-full" />

      {/* Top HUD Bar */}
      <div className="pointer-events-none absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-2xl bg-slate-900/85 px-4 py-2 text-white shadow-lg backdrop-blur">
          <span className="text-base font-extrabold tracking-wide text-emerald-400">BREW EMPIRE</span>
          <span className="rounded-lg bg-emerald-600 px-2.5 py-0.5 text-sm font-extrabold">
            {formatMoney(hud.cash)}
          </span>
          <span className="rounded-lg bg-amber-500 px-2.5 py-0.5 text-xs font-bold text-slate-950">
            CUPS: {hud.stackCount}/{hud.maxStack}
          </span>
          <span className="rounded-lg bg-sky-600 px-2.5 py-0.5 text-xs font-bold">
            QUEUE: {staff.waitingCustomers}
          </span>
          {effectiveMult > 1 && (
            <span className="rounded-lg bg-purple-600 px-2 py-0.5 text-xs font-bold">
              {effectiveMult.toFixed(2)}x
            </span>
          )}
          {rush.active ? (
            <span className="animate-pulse rounded-lg bg-amber-400 px-2.5 py-0.5 text-xs font-extrabold text-slate-950 shadow">
              RUSH 2X: {rush.secondsLeft}s
            </span>
          ) : (
            <span className="hidden rounded-lg bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-amber-300 sm:inline">
              Rush in {rush.nextInSeconds}s
            </span>
          )}
          {staff.dirtyTables > 0 && (
            <span className="rounded-lg bg-rose-600 px-2.5 py-0.5 text-xs font-bold">
              MESSY: {staff.dirtyTables}
            </span>
          )}
          <span className="hidden rounded-lg bg-slate-700 px-2.5 py-0.5 text-xs font-bold lg:inline">
            CITY: {stats.percent}% {boostedPassive > 0 ? `(+${formatMoney(boostedPassive)}/s)` : ''}
          </span>
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          <button
            onClick={handleToggleMute}
            aria-label={muted ? 'Unmute Sound' : 'Mute Sound'}
            className={`rounded-xl px-3 py-2 text-xs font-bold shadow transition ${
              muted
                ? 'bg-rose-600 text-white hover:bg-rose-500'
                : 'bg-slate-900/90 text-emerald-300 hover:bg-slate-800'
            }`}
          >
            {muted ? 'Muted' : 'Sound ON'}
          </button>
          <button
            onClick={() => {
              setHrOpen(false);
              setUpgradesOpen((v) => !v);
            }}
            className="rounded-xl bg-purple-600 px-3 py-2 text-xs font-bold text-white shadow hover:bg-purple-500"
          >
            Upgrades
          </button>
          <button
            onClick={() => {
              setUpgradesOpen(false);
              setHrOpen((v) => !v);
            }}
            className="rounded-xl bg-sky-600 px-3 py-2 text-xs font-bold text-white shadow hover:bg-sky-500"
          >
            Staff HR ({staff.servers + staff.cleaners})
          </button>
          <button
            onClick={() => setMode(mode === 'play' ? 'map' : 'play')}
            className="rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white shadow hover:bg-emerald-500"
          >
            {mode === 'play' ? 'City Map' : 'Play Mode'}
          </button>
          {cityHallOwned && (
            <button
              onClick={handleCelebrateCity}
              className="rounded-xl bg-rose-500 px-3 py-2 text-xs font-bold text-white shadow hover:bg-rose-400"
            >
              Fireworks
            </button>
          )}
          <button
            onClick={() => {
              playerRef.current?.addCash(500);
              persistGame();
            }}
            className="rounded-xl bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 shadow hover:bg-amber-400"
          >
            +$500 Test
          </button>
          <button
            onClick={handleReset}
            className="rounded-xl bg-slate-800 px-3 py-2 text-xs font-bold text-slate-200 shadow hover:bg-slate-700"
          >
            Reset
          </button>
        </div>
      </div>

      {/* Live Milestone & Onboarding Hint */}
      <div className="pointer-events-none absolute top-16 left-1/2 flex -translate-x-1/2 flex-col items-center gap-1 text-center">
        <div
          className={`rounded-full px-4 py-1 text-xs font-bold tracking-wide backdrop-blur ${
            rush.active
              ? 'bg-amber-400 text-slate-950 shadow-lg'
              : 'bg-slate-900/80 text-amber-300'
          }`}
        >
          {banner}
        </div>
        {mode === 'play' && (
          <div className="rounded-full bg-white/90 px-3.5 py-0.5 text-xs font-semibold text-slate-800 shadow">
            {hud.hint}
          </div>
        )}
      </div>

      {/* Staff HR Hiring Modal */}
      {hrOpen && (
        <div className="absolute top-28 right-4 z-30 w-72 rounded-2xl border border-slate-700 bg-slate-900/95 p-4 text-white shadow-2xl backdrop-blur">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-extrabold tracking-wide text-emerald-400">HR STAFF DESK</h2>
              <p className="text-[11px] text-slate-400">
                {staff.hrDeskUnlocked ? 'Cafe HR Desk Active' : 'Early Hiring Enabled'}
              </p>
            </div>
            <button
              onClick={() => setHrOpen(false)}
              className="rounded-lg bg-slate-800 px-2 py-1 text-xs font-bold text-slate-300 hover:bg-slate-700"
            >
              Close
            </button>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between rounded-xl bg-slate-800/90 p-3">
              <div>
                <div className="text-xs font-bold text-white">AI Server ({staff.servers}/4)</div>
                <div className="text-[11px] text-slate-400">Auto-brews & serves queue</div>
              </div>
              <button
                onClick={handleHireServer}
                disabled={staff.servers >= 4 || hud.cash < staff.serverCost}
                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-extrabold text-white disabled:bg-slate-700 disabled:text-slate-400"
              >
                {staff.servers >= 4 ? 'MAX' : `$${staff.serverCost}`}
              </button>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-slate-800/90 p-3">
              <div>
                <div className="text-xs font-bold text-white">AI Cleaner ({staff.cleaners}/3)</div>
                <div className="text-[11px] text-slate-400">Clears messy cups to bin</div>
              </div>
              <button
                onClick={handleHireCleaner}
                disabled={staff.cleaners >= 3 || hud.cash < staff.cleanerCost}
                className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-extrabold text-slate-950 disabled:bg-slate-700 disabled:text-slate-400"
              >
                {staff.cleaners >= 3 ? 'MAX' : `$${staff.cleanerCost}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Player Upgrades Modal */}
      <UpgradeModal
        open={upgradesOpen}
        cash={hud.cash}
        levels={upgrades}
        lastSavedText={lastSavedText}
        onBuyUpgrade={handleBuyUpgrade}
        onSaveNow={() => {
          persistGame();
          audio.playUpgradeChime();
          setBanner('GAME PROGRESS SAVED!');
        }}
        onClose={() => setUpgradesOpen(false)}
      />

      {/* Grand Finale Modal (Triggered on Buying City Hall & Brew Tower HQ) */}
      {finaleOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl border-2 border-amber-400 bg-slate-900 p-6 text-center text-white shadow-2xl">
            <div className="mx-auto mb-2 inline-block rounded-full bg-amber-400 px-3 py-1 text-xs font-black tracking-widest text-slate-950">
              CITY OWNER ACHIEVED
            </div>
            <h2 className="text-2xl font-black text-emerald-400">WELCOME TO BREW CITY!</h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              You turned a single street tea cart into a city-wide empire. The Golden Cup Monument
              now shines in City Hall Plaza and the World Map Terminal is open for future cities!
            </p>
            <div className="mt-4 rounded-xl bg-slate-800 p-3 text-xs text-sky-300">
              Next Expansion: <span className="font-bold text-white">City 2 — Neon Harbor (Coming Soon)</span>
            </div>
            <div className="mt-5 flex gap-2">
              <button
                onClick={() => {
                  setFinaleOpen(false);
                  handleCelebrateCity();
                }}
                className="flex-1 rounded-xl bg-amber-400 py-2.5 text-xs font-black text-slate-950 hover:bg-amber-300"
              >
                Watch Fireworks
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
      )}

      {/* Virtual Joystick */}
      <VirtualJoystick inputRef={joystickRef} visible={mode === 'play' && !upgradesOpen && !finaleOpen} />

      {/* Bottom Act Navigator (Map Mode) */}
      {mode === 'map' && (
        <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 flex-wrap justify-center gap-1.5 rounded-2xl bg-slate-900/85 p-2 shadow-xl backdrop-blur">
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
