import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';
import type { PondProfile } from '../types/aquaculture';
import type { Translations } from '../i18n/translations';

interface Hardware3DViewProps {
  pond: PondProfile;
  effectiveAeratorOn: boolean;
  t: Translations;
}

interface HardwarePartInfo {
  id: string;
  name: string;
  role: string;
  spec: string;
}

const HARDWARE_PARTS: HardwarePartInfo[] = [
  { id: 'esp32', name: 'ESP32-WROOM-32 DevKit', role: 'Edge microcontroller & Wi-Fi telemetry node', spec: 'Dual-core 240 MHz · ThingSpeak HTTP client · Local fail-safe relay logic' },
  { id: 'oled', name: '1.3" I2C OLED Display', role: 'Local pond-side readout screen', spec: '128×64 monochrome · Displays live DO, pH, temp, turbidity, and relay state' },
  { id: 'relay', name: 'Opto-Isolated Relay Module', role: 'Aerator contactor trigger interface', spec: 'Active-low 5V/10A switching · Controlled locally by ESP32 firmware' },
  { id: 'terminals', name: 'Waterproof Sensor Terminal Block', role: 'Analog/digital probe signal harness', spec: 'Fields 1–4: DO (ADC), pH (BNC), Temp (OneWire DS18B20), Turbidity (ADC)' },
  { id: 'battery', name: '12V LiFePO4 Battery & Buck Stage', role: 'Uninterruptible field power supply', spec: '12V → 5V/3.3V regulated rail · Solar charge controller ready' },
  { id: 'enclosure', name: 'IP65 Polycarbonate Enclosure', role: 'Weatherproof pond-bank housing', spec: 'UV-stabilized shell · Rubber gasket seal · Bottom cable glands' },
];

function drawOledTexture(
  ctx: CanvasRenderingContext2D,
  doVal: string,
  phVal: string,
  tempVal: string,
  aeratorOn: boolean,
  isSim: boolean
) {
  ctx.fillStyle = '#040b0e';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 2;
  ctx.strokeRect(4, 4, 248, 120);

  ctx.fillStyle = '#22d3ee';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('DRAGON AQUACULTURE', 16, 26);

  ctx.fillStyle = isSim ? '#f59e0b' : '#22c55e';
  ctx.font = 'bold 12px monospace';
  ctx.fillText(isSim ? 'MODE: SIMULATION' : 'MODE: THINGSPEAK', 16, 44);

  ctx.fillStyle = '#e2f5f2';
  ctx.font = 'bold 18px monospace';
  ctx.fillText(`DO:   ${doVal} mg/L`, 16, 70);
  ctx.fillText(`pH:   ${phVal}`, 16, 92);
  ctx.fillText(`TEMP: ${tempVal} C`, 16, 114);

  ctx.fillStyle = aeratorOn ? '#22c55e' : '#94a3b8';
  ctx.font = 'bold 14px monospace';
  ctx.fillText(aeratorOn ? 'RLY:ON' : 'RLY:OFF', 178, 114);
}

export const Hardware3DView: React.FC<Hardware3DViewProps> = ({ pond, effectiveAeratorOn, t }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [explode, setExplode] = useState(0);
  const [selectedPart, setSelectedPart] = useState<string>('esp32');
  const [dockOpen, setDockOpen] = useState(true);

  const explodeRef = useRef(explode);
  const aeratorRef = useRef(effectiveAeratorOn);
  const oledStateRef = useRef({ doVal: '--', phVal: '--', tempVal: '--', isSim: pond.isSimulated });
  const cameraGoalRef = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);

  useEffect(() => {
    explodeRef.current = explode;
  }, [explode]);

  useEffect(() => {
    aeratorRef.current = effectiveAeratorOn;
  }, [effectiveAeratorOn]);

  useEffect(() => {
    oledStateRef.current = {
      doVal: pond.latest?.dissolvedOxygen !== null && pond.latest?.dissolvedOxygen !== undefined ? pond.latest.dissolvedOxygen.toFixed(1) : '--',
      phVal: pond.latest?.ph !== null && pond.latest?.ph !== undefined ? pond.latest.ph.toFixed(1) : '--',
      tempVal: pond.latest?.temperature !== null && pond.latest?.temperature !== undefined ? pond.latest.temperature.toFixed(1) : '--',
      isSim: pond.isSimulated,
    };
  }, [pond.latest, pond.isSimulated]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 520;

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
    scene.background = new THREE.Color(0x0b1210);
    scene.fog = new THREE.FogExp2(0x0b1210, 0.032);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 80);
    const defaultCamPos = new THREE.Vector3(6.2, 4.4, 6.8);
    const defaultTarget = new THREE.Vector3(0, 0.6, 0);
    camera.position.copy(defaultCamPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(defaultTarget);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 3.2;
    controls.maxDistance = 16;
    controls.addEventListener('start', () => {
      cameraGoalRef.current = null;
    });

    // Studio lighting rig
    scene.add(new THREE.HemisphereLight(0xd1fae5, 0x0f1714, 0.65));
    const key = new THREE.DirectionalLight(0xfff5e0, 1.5);
    key.position.set(8, 12, 6);
    key.castShadow = !isSoftwareGl;
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x22d3ee, 0.7);
    rim.position.set(-7, 6, -6);
    scene.add(rim);

    // Workbench plate
    const benchMat = new THREE.MeshStandardMaterial({ color: 0x131d19, roughness: 0.75, metalness: 0.25 });
    const bench = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 6.8, 0.2, 48), benchMat);
    bench.position.y = -0.1;
    bench.receiveShadow = true;
    scene.add(bench);

    const clickables: THREE.Object3D[] = [];
    const registerPart = (obj: THREE.Object3D, id: string) => {
      obj.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) {
          c.userData.partId = id;
          clickables.push(c);
        }
      });
    };

    // 1. Enclosure base (IP65 box)
    const encGroup = new THREE.Group();
    const encMat = new THREE.MeshStandardMaterial({ color: 0x263238, roughness: 0.55, metalness: 0.15 });
    const gasketMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.7, metalness: 0.0 });
    const basePlate = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.35, 3.2), encMat);
    basePlate.position.y = 0.18;
    basePlate.castShadow = true;
    basePlate.receiveShadow = true;
    encGroup.add(basePlate);
    const gasket = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.06, 3.0), gasketMat);
    gasket.position.y = 0.38;
    encGroup.add(gasket);
    registerPart(encGroup, 'enclosure');
    scene.add(encGroup);

    // 2. Main green PCB carrier
    const pcbGroup = new THREE.Group();
    const pcbMat = new THREE.MeshStandardMaterial({ color: 0x0b4f32, roughness: 0.45, metalness: 0.18 });
    const pcb = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.08, 2.6), pcbMat);
    pcb.position.y = 0.52;
    pcbGroup.add(pcb);
    // Brass standoffs
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a348, roughness: 0.25, metalness: 0.9 });
    for (const [sx, sz] of [[-1.7, -1.1], [1.7, -1.1], [-1.7, 1.1], [1.7, 1.1]]) {
      const standoff = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.22, 8), brassMat);
      standoff.position.set(sx, 0.44, sz);
      pcbGroup.add(standoff);
    }
    scene.add(pcbGroup);

    // 3. ESP32-WROOM-32 module
    const espGroup = new THREE.Group();
    const darkPcb = new THREE.MeshStandardMaterial({ color: 0x181c20, roughness: 0.5, metalness: 0.2 });
    const shieldMat = new THREE.MeshStandardMaterial({ color: 0xbac7cf, roughness: 0.22, metalness: 0.92 });
    const espBoard = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 1.6), darkPcb);
    espBoard.position.set(-0.85, 0.72, -0.15);
    espGroup.add(espBoard);
    const rfShield = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.14, 0.85), shieldMat);
    rfShield.position.set(-0.85, 0.82, -0.35);
    espGroup.add(rfShield);
    const usbPort = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.2), shieldMat);
    usbPort.position.set(-0.85, 0.8, 0.58);
    espGroup.add(usbPort);
    registerPart(espGroup, 'esp32');
    scene.add(espGroup);

    // 4. Live OLED Display
    const oledCanvas = document.createElement('canvas');
    oledCanvas.width = 256;
    oledCanvas.height = 128;
    const oledCtx = oledCanvas.getContext('2d')!;
    drawOledTexture(oledCtx, '--', '--', '--', false, false);
    const oledTex = new THREE.CanvasTexture(oledCanvas);
    oledTex.colorSpace = THREE.SRGBColorSpace;

    const oledGroup = new THREE.Group();
    const oledFrame = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.12, 0.82), darkPcb);
    oledFrame.position.set(0.78, 0.82, -0.58);
    oledGroup.add(oledFrame);
    const oledScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.24, 0.64),
      new THREE.MeshBasicMaterial({ map: oledTex })
    );
    oledScreen.rotation.x = -Math.PI / 2;
    oledScreen.position.set(0.78, 0.89, -0.58);
    oledGroup.add(oledScreen);
    registerPart(oledGroup, 'oled');
    scene.add(oledGroup);

    // 5. Relay Module
    const relayGroup = new THREE.Group();
    const relayBlueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35, metalness: 0.08 });
    const relayBase = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.08, 0.88), darkPcb);
    relayBase.position.set(0.82, 0.72, 0.52);
    relayGroup.add(relayBase);
    const relayCube1 = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.56), relayBlueMat);
    relayCube1.position.set(0.54, 0.96, 0.46);
    relayGroup.add(relayCube1);
    const relayCube2 = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.56), relayBlueMat);
    relayCube2.position.set(1.1, 0.96, 0.46);
    relayGroup.add(relayCube2);
    const relayLedMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x22c55e,
      emissiveIntensity: 1.5,
    });
    const relayLed = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), relayLedMat);
    relayLed.position.set(0.54, 0.8, 0.86);
    relayGroup.add(relayLed);
    registerPart(relayGroup, 'relay');
    scene.add(relayGroup);

    // 6. Waterproof Terminal Blocks + color-coded probe cables
    const termGroup = new THREE.Group();
    const termColors = [0x22d3ee, 0x22c55e, 0xf59e0b, 0xa78bfa];
    for (let i = 0; i < 4; i++) {
      const x = -1.35 + i * 0.65;
      const block = new THREE.Mesh(
        new THREE.BoxGeometry(0.48, 0.28, 0.34),
        new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.45, metalness: 0.05 })
      );
      block.position.set(x, 0.68, 1.15);
      termGroup.add(block);

      const gland = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.09, 0.38, 10),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.2 })
      );
      gland.rotation.x = Math.PI / 2;
      gland.position.set(x, 0.28, 1.72);
      termGroup.add(gland);

      const cableCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(x, 0.28, 1.88),
        new THREE.Vector3(x * 1.1, 0.16, 2.55),
        new THREE.Vector3(x * 1.2, 0.08, 3.25),
      ]);
      const cable = new THREE.Mesh(
        new THREE.TubeGeometry(cableCurve, 14, 0.045, 8, false),
        new THREE.MeshStandardMaterial({ color: termColors[i], roughness: 0.55, metalness: 0.1 })
      );
      termGroup.add(cable);
    }
    registerPart(termGroup, 'terminals');
    scene.add(termGroup);

    // 7. LiFePO4 Battery Pack behind enclosure
    const batGroup = new THREE.Group();
    const batMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.3 });
    const batPack = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.68, 0.95), batMat);
    batPack.position.set(0, 0.34, -2.35);
    batPack.castShadow = true;
    batGroup.add(batPack);
    const batStripe = new THREE.Mesh(
      new THREE.BoxGeometry(1.76, 0.1, 0.96),
      new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.35 })
    );
    batStripe.position.set(0, 0.56, -2.35);
    batGroup.add(batStripe);
    registerPart(batGroup, 'battery');
    scene.add(batGroup);

    // 8. Clear Polycarbonate Lid
    const lidGroup = new THREE.Group();
    const lidMat = new THREE.MeshPhysicalMaterial({
      color: 0xdff7f2,
      transparent: true,
      opacity: 0.22,
      roughness: 0.1,
      metalness: 0.05,
      depthWrite: false,
    });
    const lid = new THREE.Mesh(new THREE.BoxGeometry(4.42, 0.48, 3.22), lidMat);
    lid.position.y = 1.2;
    lid.renderOrder = 4;
    lidGroup.add(lid);
    registerPart(lidGroup, 'enclosure');
    scene.add(lidGroup);

    // Click to inspect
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
      const hits = raycaster.intersectObjects(clickables, false);
      if (hits.length > 0 && hits[0].object.userData.partId) {
        setSelectedPart(hits[0].object.userData.partId as string);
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
    let lastOledUpdate = 0;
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
      const tNow = clock.elapsedTime;
      const ex = explodeRef.current;

      // Damped exploded view assembly offsets
      lidGroup.position.y = THREE.MathUtils.damp(lidGroup.position.y, ex * 2.1, 7, dt);
      espGroup.position.y = THREE.MathUtils.damp(espGroup.position.y, ex * 1.15, 7, dt);
      oledGroup.position.y = THREE.MathUtils.damp(oledGroup.position.y, ex * 1.45, 7, dt);
      relayGroup.position.y = THREE.MathUtils.damp(relayGroup.position.y, ex * 0.9, 7, dt);
      pcbGroup.position.y = THREE.MathUtils.damp(pcbGroup.position.y, ex * 0.4, 7, dt);
      termGroup.position.z = THREE.MathUtils.damp(termGroup.position.z, ex * 0.45, 7, dt);
      batGroup.position.z = THREE.MathUtils.damp(batGroup.position.z, -ex * 0.65, 7, dt);

      // Update relay LED
      const on = aeratorRef.current;
      relayLedMat.color.setHex(on ? 0x22c55e : 0x475569);
      relayLedMat.emissive.setHex(on ? 0x22c55e : 0x1e293b);
      relayLedMat.emissiveIntensity = on ? 1.8 : 0.25;

      // Refresh OLED canvas every 0.8s
      if (tNow - lastOledUpdate > 0.8) {
        lastOledUpdate = tNow;
        const o = oledStateRef.current;
        drawOledTexture(oledCtx, o.doVal, o.phVal, o.tempVal, on, o.isSim);
        oledTex.needsUpdate = true;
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
      oledTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const currentInfo = HARDWARE_PARTS.find((p) => p.id === selectedPart) ?? HARDWARE_PARTS[0];

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-display text-lg font-semibold text-slate-100">{t.nav.hardware3d} — ESP32 Field Node</h2>
        <p className="text-xs text-slate-400">
          Interactive 3D assembly synced to {pond.name} telemetry · Click any component or drag the exploded view slider
        </p>
      </div>

      <div className="relative rounded-xl overflow-hidden border border-emerald-500/20 bg-[#0b1210] h-[500px] sm:h-[560px]">
        <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

        {/* Selected Part Readout */}
        <div className="absolute top-3 left-3 z-10 max-w-sm px-3.5 py-2.5 rounded-lg bg-[#091210]/92 border border-emerald-500/25">
          <div className="text-xs font-semibold text-emerald-300">{currentInfo.name}</div>
          <div className="text-xs text-slate-200 mt-0.5">{currentInfo.role}</div>
          <div className="text-[11px] font-mono text-slate-400 mt-1">{currentInfo.spec}</div>
        </div>

        {/* Collapsible bottom dock */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 w-[min(780px,94%)] flex flex-col items-center pointer-events-none">
          <button
            onClick={() => setDockOpen((v) => !v)}
            className="pointer-events-auto mb-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-t-md bg-[#0b1512]/95 border border-b-0 border-emerald-500/25 text-[11px] font-medium text-slate-300 hover:text-emerald-300"
          >
            {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            {dockOpen ? t.common.hideControls : t.common.showControls}
          </button>

          {dockOpen && (
            <div className="pointer-events-auto w-full px-4 py-2.5 rounded-xl bg-[#0a1411]/95 border border-emerald-500/25 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-[200px] flex-1">
                <label htmlFor="explode-slider" className="text-xs font-medium text-slate-300 whitespace-nowrap">
                  Exploded View
                </label>
                <input
                  id="explode-slider"
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={explode}
                  onChange={(e) => setExplode(Number(e.target.value))}
                  className="w-full accent-emerald-400"
                />
                <span className="font-mono tabular-nums text-xs text-cyan-300 w-10 text-right">
                  {Math.round(explode * 100)}%
                </span>
              </div>

              <button
                onClick={() => {
                  setExplode(0);
                  cameraGoalRef.current = {
                    pos: new THREE.Vector3(6.2, 4.4, 6.8),
                    target: new THREE.Vector3(0, 0.6, 0),
                  };
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-slate-200 bg-white/5 hover:bg-emerald-500/15 hover:text-emerald-300 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {t.common.resetCamera}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Component Grid */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {HARDWARE_PARTS.map((part) => (
          <button
            key={part.id}
            onClick={() => setSelectedPart(part.id)}
            className={`p-3.5 rounded-xl text-left dragon-surface transition-colors ${
              selectedPart === part.id ? '!border-emerald-400/50 bg-[#13211c]' : 'dragon-surface-hover'
            }`}
          >
            <div className="text-sm font-semibold text-slate-100">{part.name}</div>
            <div className="text-xs text-slate-400 mt-1">{part.role}</div>
          </button>
        ))}
      </div>
    </div>
  );
};
