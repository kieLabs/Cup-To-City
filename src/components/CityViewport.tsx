'use client';

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { ZONE_CAMERAS, ZoneId } from '@/data/cities/city1-brew-city';
import { CityBuilder } from '@/engine/city/CityBuilder';

export default function CityViewport() {
  const mountRef = useRef<HTMLDivElement>(null);
  const cityRef = useRef<CityBuilder | null>(null);
  const camTargetRef = useRef(new THREE.Vector3(0, 0, 4));
  const desiredTargetRef = useRef(new THREE.Vector3(0, 0, 4));
  const zoomRef = useRef(1.0);
  const desiredZoomRef = useRef(1.0);

  const [activeZone, setActiveZone] = useState<ZoneId>(1);
  const [stats, setStats] = useState({ unlocked: 4, total: 35, percent: 11, passivePerSec: 0 });
  const [banner, setBanner] = useState('Click any glowing BUY pad or switch Acts below');

  const syncStats = () => {
    if (cityRef.current) setStats(cityRef.current.getOwnershipStats());
  };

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
    syncStats();

    // Controls: WASD + Pointer Drag Pan + Wheel Zoom + Click to Unlock Pad
    const keys = new Set<string>();
    let dragging = false;
    let pointerDownPos = { x: 0, y: 0 };
    let lastPos = { x: 0, y: 0 };
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    const onKeyDown = (e: KeyboardEvent) => keys.add(e.key.toLowerCase());
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      pointerDownPos = { x: e.clientX, y: e.clientY };
      lastPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastPos.x;
      const dy = e.clientY - lastPos.y;
      lastPos = { x: e.clientX, y: e.clientY };
      const panSpeed = 0.08 * zoomRef.current;
      desiredTargetRef.current.x = THREE.MathUtils.clamp(desiredTargetRef.current.x - dx * panSpeed, -75, 75);
      desiredTargetRef.current.z = THREE.MathUtils.clamp(desiredTargetRef.current.z - dy * panSpeed, -170, 22);
    };

    const onPointerUp = (e: PointerEvent) => {
      dragging = false;
      const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (moved < 6) {
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(city.clickablePads, true);
        if (hits.length > 0) {
          const entityId = hits[0].object.userData?.entityId as string | undefined;
          if (entityId) {
            const ent = city.entities.get(entityId);
            if (ent && !ent.unlocked) {
              city.unlockEntity(entityId);
              setBanner(`BUILT: ${ent.config.label.toUpperCase()}!`);
              syncStats();
            }
          }
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      desiredZoomRef.current = THREE.MathUtils.clamp(desiredZoomRef.current + e.deltaY * 0.0012, 0.7, 3.6);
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

      // Keyboard pan
      const moveSpeed = 38 * zoomRef.current * Math.min(dt, 0.05);
      if (keys.has('w') || keys.has('arrowup')) desiredTargetRef.current.z -= moveSpeed;
      if (keys.has('s') || keys.has('arrowdown')) desiredTargetRef.current.z += moveSpeed;
      if (keys.has('a') || keys.has('arrowleft')) desiredTargetRef.current.x -= moveSpeed;
      if (keys.has('d') || keys.has('arrowright')) desiredTargetRef.current.x += moveSpeed;

      desiredTargetRef.current.x = THREE.MathUtils.clamp(desiredTargetRef.current.x, -75, 75);
      desiredTargetRef.current.z = THREE.MathUtils.clamp(desiredTargetRef.current.z, -170, 22);

      // Smooth Isometric Chase Camera Lerp
      camTargetRef.current.lerp(desiredTargetRef.current, 0.1);
      zoomRef.current = THREE.MathUtils.lerp(zoomRef.current, desiredZoomRef.current, 0.1);

      const offsetY = 22 * zoomRef.current;
      const offsetZ = 20 * zoomRef.current;
      camera.position.set(camTargetRef.current.x, offsetY, camTargetRef.current.z + offsetZ);
      camera.lookAt(camTargetRef.current.x, 0, camTargetRef.current.z - 2);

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

  const jumpToZone = (zone: ZoneId) => {
    setActiveZone(zone);
    const cam = ZONE_CAMERAS[zone];
    desiredTargetRef.current.set(...cam.target);
    desiredZoomRef.current = cam.zoom;
    setBanner(cam.name.toUpperCase());
  };

  const handleUnlockZone = () => {
    cityRef.current?.unlockUpToZone(activeZone);
    setBanner(`UNLOCKED UP TO ACT ${activeZone}!`);
    syncStats();
  };

  const handleUnlockAll = () => {
    cityRef.current?.unlockUpToZone(6);
    setBanner('YOU OWN THE ENTIRE BREW CITY!');
    syncStats();
  };

  const handleReset = () => {
    cityRef.current?.resetToActOne();
    jumpToZone(1);
    setBanner('RESET TO ACT 1: STREET TEA CART');
    syncStats();
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-sky-200 select-none">
      <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />

      {/* Top HUD Bar (100% English) */}
      <div className="pointer-events-none absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto flex items-center gap-3 rounded-2xl bg-slate-900/85 px-4 py-2 text-white shadow-lg backdrop-blur">
          <span className="text-lg font-extrabold tracking-wide text-emerald-400">BREW EMPIRE</span>
          <span className="rounded-lg bg-emerald-600 px-2.5 py-0.5 text-xs font-bold">
            CITY OWNED: {stats.percent}% ({stats.unlocked}/{stats.total})
          </span>
          <span className="rounded-lg bg-amber-500 px-2.5 py-0.5 text-xs font-bold text-slate-950">
            +${stats.passivePerSec.toLocaleString()}/sec
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            onClick={handleUnlockZone}
            className="rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white shadow hover:bg-emerald-500"
          >
            Build Act {activeZone}
          </button>
          <button
            onClick={handleUnlockAll}
            className="rounded-xl bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 shadow hover:bg-amber-400"
          >
            Unlock Full City
          </button>
          <button
            onClick={handleReset}
            className="rounded-xl bg-slate-800 px-3 py-2 text-xs font-bold text-slate-200 shadow hover:bg-slate-700"
          >
            Reset Act 1
          </button>
        </div>
      </div>

      {/* Live Milestone Banner */}
      <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 rounded-full bg-slate-900/75 px-4 py-1 text-xs font-semibold tracking-wide text-amber-300 backdrop-blur">
        {banner}
      </div>

      {/* Bottom Zone Navigator */}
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
    </div>
  );
}
