'use client';

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { ZONE_CAMERAS, ZoneId } from '@/data/cities/city1-brew-city';
import { CityBuilder } from '@/engine/city/CityBuilder';
import { PlayerController, PlayerHudSnapshot } from '@/engine/player/PlayerController';
import { AISystem, StaffHudSnapshot } from '@/engine/ai/AISystem';
import VirtualJoystick from '@/components/VirtualJoystick';

type CameraMode = 'play' | 'map';

export default function CityViewport() {
  const mountRef = useRef<HTMLDivElement>(null);
  const cityRef = useRef<CityBuilder | null>(null);
  const playerRef = useRef<PlayerController | null>(null);
  const aiRef = useRef<AISystem | null>(null);
  const joystickRef = useRef({ x: 0, z: 0 });
  const modeRef = useRef<CameraMode>('play');
  const hrAutoOpenedRef = useRef(false);

  const camTargetRef = useRef(new THREE.Vector3(0, 0, 3.6));
  const desiredTargetRef = useRef(new THREE.Vector3(0, 0, 3.6));
  const zoomRef = useRef(0.85);
  const desiredZoomRef = useRef(0.85);

  const [mode, setMode] = useState<CameraMode>('play');
  const [activeZone, setActiveZone] = useState<ZoneId>(1);
  const [hrOpen, setHrOpen] = useState(false);
  const [hud, setHud] = useState<PlayerHudSnapshot>({
    cash: 50,
    stackCount: 0,
    maxStack: 6,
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

  const syncStats = () => {
    if (cityRef.current) setStats(cityRef.current.getOwnershipStats());
    aiRef.current?.emitStaffHud();
  };

  useEffect(() => {
    modeRef.current = mode;
    if (mode === 'play') desiredZoomRef.current = 0.85;
  }, [mode]);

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

    const player = new PlayerController(city, {
      onHudChange: (snapshot) => setHud(snapshot),
      onBanner: (text) => setBanner(text),
      onEntityUnlocked: () => syncStats(),
    });
    playerRef.current = player;

    const ai = new AISystem(city, {
      onSpawnCash: (pos, amount) => player.spawnCashBill(pos, amount),
      onStaffChange: (snapshot) => setStaff(snapshot),
      onBanner: (text) => setBanner(text),
    });
    aiRef.current = ai;
    player.attachAI(ai);
    syncStats();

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

        // Auto-open HR Desk panel when walking up to Zone 2 HR Desk
        const nearHr = ai.isNearHRDesk(player.root.position);
        if (nearHr && !hrAutoOpenedRef.current) {
          hrAutoOpenedRef.current = true;
          setHrOpen(true);
        } else if (!nearHr) {
          hrAutoOpenedRef.current = false;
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

      ai.update(dt);
      city.update(dt);
      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      city.dispose();
      renderer.dispose();
      container.removeChild(renderer.domElement);
    };
  }, []);

  const handleHireServer = () => {
    const player = playerRef.current;
    const ai = aiRef.current;
    if (!player || !ai) return;
    const cost = ai.getServerCost();
    if (player.spendCash(cost)) {
      ai.hireServer();
    } else {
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
    } else {
      setBanner(`NEED $${cost.toLocaleString()} TO HIRE AI CLEANER`);
    }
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
    cityRef.current?.resetToActOne();
    playerRef.current?.reset();
    aiRef.current?.reset();
    setHrOpen(false);
    setMode('play');
    setActiveZone(1);
    setBanner('RESET TO ACT 1: STREET TEA CART');
    syncStats();
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-sky-200 select-none">
      <div ref={mountRef} className="h-full w-full" />

      {/* Top HUD Bar */}
      <div className="pointer-events-none absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-2xl bg-slate-900/85 px-4 py-2 text-white shadow-lg backdrop-blur">
          <span className="text-base font-extrabold tracking-wide text-emerald-400">BREW EMPIRE</span>
          <span className="rounded-lg bg-emerald-600 px-2.5 py-0.5 text-sm font-extrabold">
            ${hud.cash.toLocaleString()}
          </span>
          <span className="rounded-lg bg-amber-500 px-2.5 py-0.5 text-xs font-bold text-slate-950">
            CUPS: {hud.stackCount}/{hud.maxStack}
          </span>
          <span className="rounded-lg bg-sky-600 px-2.5 py-0.5 text-xs font-bold">
            QUEUE: {staff.waitingCustomers}
          </span>
          {staff.dirtyTables > 0 && (
            <span className="rounded-lg bg-rose-600 px-2.5 py-0.5 text-xs font-bold">
              MESSY: {staff.dirtyTables}
            </span>
          )}
          <span className="hidden rounded-lg bg-slate-700 px-2.5 py-0.5 text-xs font-bold md:inline">
            CITY: {stats.percent}% {stats.passivePerSec > 0 ? `(+$${stats.passivePerSec}/s)` : ''}
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            onClick={() => setHrOpen((v) => !v)}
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
          <button
            onClick={() => playerRef.current?.addCash(500)}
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
        <div className="rounded-full bg-slate-900/80 px-4 py-1 text-xs font-bold tracking-wide text-amber-300 backdrop-blur">
          {banner}
        </div>
        {mode === 'play' && (
          <div className="rounded-full bg-white/90 px-3.5 py-0.5 text-xs font-semibold text-slate-800 shadow">
            {hud.hint}
          </div>
        )}
      </div>

      {/* Staff HR Hiring Modal (100% Global English) */}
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

      {/* Virtual Joystick */}
      <VirtualJoystick inputRef={joystickRef} visible={mode === 'play'} />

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
