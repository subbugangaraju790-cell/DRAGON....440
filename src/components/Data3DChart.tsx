import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';
import type { SensorReading } from '../types/aquaculture';
import { formatDateTimeShort } from '../utils/validation';

interface Data3DChartProps {
  readings: SensorReading[];
  pondName: string;
  isSimulated: boolean;
}

type LaneKey = 'do' | 'temp' | 'turb' | 'ph';

const LANES: { key: LaneKey; label: string; unit: string; z: number; color: number; hex: string; max: number }[] = [
  { key: 'do', label: 'DO', unit: 'mg/L', z: -2.4, color: 0x22d3ee, hex: '#22d3ee', max: 14 },
  { key: 'temp', label: 'Temp', unit: '°C', z: -0.8, color: 0xf59e0b, hex: '#f59e0b', max: 45 },
  { key: 'turb', label: 'Turbidity', unit: 'NTU', z: 0.8, color: 0xa78bfa, hex: '#a78bfa', max: 400 },
  { key: 'ph', label: 'pH', unit: 'pH', z: 2.4, color: 0x22c55e, hex: '#22c55e', max: 14 },
];

function createLabelSprite(text: string, color: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'rgba(7,14,12,0.88)';
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.fillRect(6, 8, 244, 48);
  ctx.strokeRect(6, 8, 244, 48);
  ctx.fillStyle = color;
  ctx.font = 'bold 26px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 33);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.7, 0.42, 1);
  return sprite;
}

export const Data3DChart: React.FC<Data3DChartProps> = ({ readings, pondName, isSimulated }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [activeLane, setActiveLane] = useState<'all' | LaneKey>('all');
  const [selectedEntry, setSelectedEntry] = useState<{ reading: SensorReading; lane: LaneKey } | null>(null);
  const [dockOpen, setDockOpen] = useState(true);
  const [autoSpin, setAutoSpin] = useState(false);

  const autoSpinRef = useRef(autoSpin);
  const cameraGoalRef = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);

  useEffect(() => {
    autoSpinRef.current = autoSpin;
  }, [autoSpin]);

  // Slice latest 28 records for legible 3D spacing
  const windowData = readings.slice(-28);

  useEffect(() => {
    if (windowData.length > 0 && !selectedEntry) {
      setSelectedEntry({ reading: windowData[windowData.length - 1], lane: 'do' });
    }
  }, [windowData.length]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 480;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060c0a);
    scene.fog = new THREE.FogExp2(0x060c0a, 0.025);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    const defaultPos = new THREE.Vector3(10.5, 7.2, 10.8);
    const defaultTarget = new THREE.Vector3(0, 1.1, 0);
    camera.position.copy(defaultPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(defaultTarget);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.minDistance = 4.5;
    controls.maxDistance = 26;
    controls.addEventListener('start', () => {
      cameraGoalRef.current = null;
      setAutoSpin(false);
    });

    // Three-point lighting
    scene.add(new THREE.HemisphereLight(0x67e8f9, 0x0a1410, 0.72));
    const key = new THREE.DirectionalLight(0xf0fdf4, 1.45);
    key.position.set(10, 16, 10);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x22d3ee, 0.75);
    rim.position.set(-10, 8, -8);
    scene.add(rim);

    // Base platform & subtle neon coordinate grid
    const spanX = Math.max(windowData.length, 8) * 0.48;
    const platW = spanX + 2.8;
    const platD = 7.4;

    const basePlate = new THREE.Mesh(
      new THREE.BoxGeometry(platW, 0.18, platD),
      new THREE.MeshStandardMaterial({ color: 0x0e1815, roughness: 0.55, metalness: 0.35 })
    );
    basePlate.position.y = -0.1;
    scene.add(basePlate);

    const grid = new THREE.GridHelper(Math.max(platW, 12), 20, 0x10b981, 0x153028);
    grid.position.y = 0.005;
    scene.add(grid);

    // Frame rails around platform
    const railMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x10b981,
      emissiveIntensity: 0.35,
      roughness: 0.3,
    });
    const railF = new THREE.Mesh(new THREE.BoxGeometry(platW, 0.04, 0.05), railMat);
    railF.position.set(0, 0.01, platD / 2);
    scene.add(railF);
    const railB = new THREE.Mesh(new THREE.BoxGeometry(platW, 0.04, 0.05), railMat);
    railB.position.set(0, 0.01, -platD / 2);
    scene.add(railB);

    // Build extruded 3D bars + trend ribbons
    const clickableMeshes: THREE.Object3D[] = [];
    const disposables: { dispose: () => void }[] = [];
    const stepX = windowData.length > 1 ? spanX / (windowData.length - 1) : 0.6;
    const startX = -spanX / 2;

    const visibleLanes = activeLane === 'all' ? LANES : LANES.filter((l) => l.key === activeLane);

    for (const lane of visibleLanes) {
      const sprite = createLabelSprite(`${lane.label} (${lane.unit})`, lane.hex);
      sprite.position.set(startX - 1.35, 0.6, lane.z);
      scene.add(sprite);
      disposables.push(sprite.material, sprite.material.map!);

      const ribbonPts: THREE.Vector3[] = [];
      const barMatValid = new THREE.MeshStandardMaterial({
        color: lane.color,
        emissive: lane.color,
        emissiveIntensity: 0.25,
        roughness: 0.28,
        metalness: 0.38,
      });
      const barMatFault = new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xef4444,
        emissiveIntensity: 0.55,
        roughness: 0.4,
        metalness: 0.1,
      });
      disposables.push(barMatValid, barMatFault);

      const barGeoCache = new THREE.BoxGeometry(0.28, 1, 0.44);
      disposables.push(barGeoCache);

      windowData.forEach((r, idx) => {
        const x = startX + idx * stepX;
        const val =
          lane.key === 'do'
            ? r.dissolvedOxygen
            : lane.key === 'temp'
              ? r.temperature
              : lane.key === 'turb'
                ? r.turbidity
                : r.ph;

        const isFault = val === null;
        const norm = isFault ? 0.04 : Math.max(0.06, Math.min(val / lane.max, 1.0));
        const h = norm * 4.4;

        const bar = new THREE.Mesh(barGeoCache, isFault ? barMatFault : barMatValid);
        bar.scale.set(1, h, 1);
        bar.position.set(x, h / 2, lane.z);
        bar.userData = { reading: r, lane: lane.key };
        scene.add(bar);
        clickableMeshes.push(bar);

        if (!isFault) {
          ribbonPts.push(new THREE.Vector3(x, h + 0.18, lane.z));
        }

        // Glow cap on aerator ON entries (only along DO lane)
        if (lane.key === 'do' && r.aeratorOn === true) {
          const cap = new THREE.Mesh(
            new THREE.BoxGeometry(0.3, 0.08, 0.46),
            new THREE.MeshBasicMaterial({ color: 0x22c55e })
          );
          cap.position.set(x, h + 0.05, lane.z);
          scene.add(cap);
          disposables.push(cap.geometry, cap.material as THREE.Material);
        }
      });

      // Floating 3D trend tube connecting valid peaks in this lane
      if (ribbonPts.length >= 2) {
        const curve = new THREE.CatmullRomCurve3(ribbonPts);
        const tubeGeo = new THREE.TubeGeometry(curve, Math.max(ribbonPts.length * 3, 24), 0.045, 8, false);
        const tubeMat = new THREE.MeshStandardMaterial({
          color: lane.color,
          emissive: lane.color,
          emissiveIntensity: 0.75,
          roughness: 0.2,
          metalness: 0.5,
        });
        const tube = new THREE.Mesh(tubeGeo, tubeMat);
        scene.add(tube);
        disposables.push(tubeGeo, tubeMat);
      }
    }

    // Raycast click-to-inspect
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;
    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };
    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0 && hits[0].object.userData.reading) {
        setSelectedEntry({
          reading: hits[0].object.userData.reading as SensorReading,
          lane: hits[0].object.userData.lane as LaneKey,
        });
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const ro = new ResizeObserver(() => {
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.08);
      if (autoSpinRef.current && !isSoftwareGl) {
        const angle = dt * 0.22;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        const px = camera.position.x - controls.target.x;
        const pz = camera.position.z - controls.target.z;
        camera.position.x = controls.target.x + px * cos - pz * sin;
        camera.position.z = controls.target.z + px * sin + pz * cos;
      }

      if (cameraGoalRef.current) {
        const g = cameraGoalRef.current;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, g.pos.x, 6, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, g.pos.y, 6, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, g.pos.z, 6, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, g.target.x, 6, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, g.target.y, 6, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, g.target.z, 6, dt);
        if (camera.position.distanceTo(g.pos) < 0.08) cameraGoalRef.current = null;
      }

      controls.update();
      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [activeLane, readings.length, readings[readings.length - 1]?.entryId]);

  const sel = selectedEntry?.reading;

  return (
    <div className="relative rounded-xl overflow-hidden border border-emerald-500/25 bg-[#060c0a] h-[520px]">
      {windowData.length === 0 ? (
        <div className="w-full h-full flex items-center justify-center text-sm text-slate-400">
          No telemetry records loaded yet for 3D visualization.
        </div>
      ) : (
        <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
      )}

      {/* Top-Left Entry Readout HUD */}
      <div className="absolute top-3 left-3 z-10 px-3.5 py-2.5 rounded-lg bg-[#091210]/92 border border-emerald-500/25 max-w-md">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-emerald-300">{pondName} · 3D Data Matrix</span>
          <span className="text-slate-600">·</span>
          <span className={isSimulated ? 'text-amber-300' : 'text-cyan-300'}>
            {isSimulated ? 'DEMO DATA' : 'Live ThingSpeak'}
          </span>
        </div>
        {sel && (
          <div className="mt-1.5 text-[11px] font-mono tabular-nums text-slate-200 flex flex-wrap gap-x-3 gap-y-0.5">
            <span className="text-slate-400">#{sel.entryId}</span>
            <span className="text-cyan-300">DO {sel.dissolvedOxygen !== null ? sel.dissolvedOxygen.toFixed(2) : '--'}</span>
            <span className="text-amber-300">T {sel.temperature !== null ? `${sel.temperature.toFixed(1)}°C` : '--'}</span>
            <span className="text-violet-300">Turb {sel.turbidity !== null ? sel.turbidity.toFixed(0) : '--'}</span>
            <span className={sel.ph !== null ? 'text-emerald-300' : 'text-rose-400'}>
              pH {sel.ph !== null ? sel.ph.toFixed(2) : 'FAULT'}
            </span>
            <span className="text-slate-400 w-full">{formatDateTimeShort(sel.timestamp)} · Red stub = fault/disconnected probe</span>
          </div>
        )}
      </div>

      {/* Collapsible Bottom Control Dock */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 w-[min(740px,94%)] flex flex-col items-center pointer-events-none">
        <button
          onClick={() => setDockOpen((v) => !v)}
          className="pointer-events-auto mb-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-t-md bg-[#0b1512]/95 border border-b-0 border-emerald-500/25 text-[11px] font-medium text-slate-300 hover:text-emerald-300"
        >
          {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          {dockOpen ? 'Hide Controls' : 'Show Controls'}
        </button>

        {dockOpen && (
          <div className="pointer-events-auto w-full px-3 py-2 rounded-xl bg-[#0a1411]/95 border border-emerald-500/25 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 flex-wrap">
              <button
                onClick={() => setActiveLane('all')}
                className={`px-2.5 py-1.5 rounded text-xs font-medium ${
                  activeLane === 'all' ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-300 hover:bg-white/5'
                }`}
              >
                All Channels
              </button>
              {LANES.map((l) => (
                <button
                  key={l.key}
                  onClick={() => setActiveLane(l.key)}
                  className={`px-2.5 py-1.5 rounded text-xs font-medium ${
                    activeLane === l.key ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-300 hover:bg-white/5'
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setAutoSpin((v) => !v)}
                className={`px-2.5 py-1.5 rounded text-xs font-medium ${
                  autoSpin ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-300 hover:bg-white/5'
                }`}
              >
                {autoSpin ? 'Stop Orbit' : 'Auto Orbit'}
              </button>
              <button
                onClick={() => {
                  cameraGoalRef.current = {
                    pos: new THREE.Vector3(10.5, 7.2, 10.8),
                    target: new THREE.Vector3(0, 1.1, 0),
                  };
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-xs font-medium text-slate-300 hover:text-emerald-300 hover:bg-white/5"
                title="Reset camera"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
