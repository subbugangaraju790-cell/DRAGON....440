import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, RotateCcw, Layers, Wind, Info } from 'lucide-react';
import type { HealthStatus, PondProfile } from '../types/aquaculture';
import type { Translations } from '../i18n/translations';
import { evaluateMetricStatus, formatRelativeTime } from '../utils/validation';
import { StatusLabel } from './StatusLabel';

interface Pond3DViewProps {
  pond: PondProfile;
  effectiveAeratorOn: boolean;
  onToggleSimAerator?: () => void;
  t: Translations;
}

type SensorKey = 'do' | 'ph' | 'temp' | 'turbidity';

interface SensorMeta {
  key: SensorKey;
  label: string;
  pos: [number, number, number];
  fieldLabel: string;
  color: string;
  unit: string;
}

const SENSORS: SensorMeta[] = [
  { key: 'do', label: 'Dissolved Oxygen Probe', pos: [-3.2, 0, 1.5], fieldLabel: 'Field 1', color: '#22d3ee', unit: 'mg/L' },
  { key: 'ph', label: 'pH Glass Electrode', pos: [-0.8, 0, -2.1], fieldLabel: 'Field 2', color: '#22c55e', unit: 'pH' },
  { key: 'temp', label: 'Temperature Sensor (DS18B20)', pos: [2.8, 0, -1.6], fieldLabel: 'Field 3', color: '#f59e0b', unit: '°C' },
  { key: 'turbidity', label: 'Optical Turbidity Probe', pos: [2.5, 0, 2.0], fieldLabel: 'Field 4', color: '#a78bfa', unit: 'NTU' },
];

const CAMERA_PRESETS = {
  overview: { label: 'Overview', pos: new THREE.Vector3(11.5, 8.8, 12.5), target: new THREE.Vector3(0, -0.4, 0) },
  aerator: { label: 'Aerator', pos: new THREE.Vector3(-4.2, 3.2, 4.8), target: new THREE.Vector3(-1.4, 0.1, 0.0) },
  underwater: { label: 'Subsurface', pos: new THREE.Vector3(0.5, -0.8, 7.6), target: new THREE.Vector3(0, -1.3, 0) },
  top: { label: 'Top Down', pos: new THREE.Vector3(0.1, 16.5, 0.2), target: new THREE.Vector3(0, 0, 0) },
};

// Reusable module-scope math objects (zero GC in loop)
const _vec3 = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();

function statusHex(status: HealthStatus): number {
  if (status === 'healthy') return 0x22c55e;
  if (status === 'caution') return 0xf59e0b;
  if (status === 'critical') return 0xef4444;
  return 0x64748b;
}

function createProceduralWaterTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0e4c4a';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 650; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 4 + Math.random() * 14;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(34,211,238,0.06)' : 'rgba(16,185,129,0.05)';
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.45, Math.random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPondBedTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#182420';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1200; i++) {
    ctx.fillStyle = i % 3 === 0 ? 'rgba(65,82,70,0.25)' : 'rgba(20,30,26,0.35)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 3 + Math.random() * 6, 3 + Math.random() * 6);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const Pond3DView: React.FC<Pond3DViewProps> = ({
  pond,
  effectiveAeratorOn,
  t,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [selectedSensor, setSelectedSensor] = useState<SensorKey | null>('do');
  const [dockOpen, setDockOpen] = useState(true);
  const [underwaterCutaway, setUnderwaterCutaway] = useState(false);

  // Refs synced into the animation loop without tearing down WebGL
  const aeratorRef = useRef(effectiveAeratorOn);
  const cutawayRef = useRef(underwaterCutaway);
  const sensorStatusesRef = useRef<Record<SensorKey, HealthStatus>>({
    do: 'offline',
    ph: 'offline',
    temp: 'offline',
    turbidity: 'offline',
  });
  const cameraGoalRef = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);

  const latest = pond.latest;
  const sensorStatuses: Record<SensorKey, HealthStatus> = {
    do: evaluateMetricStatus('do', latest?.dissolvedOxygen ?? null, pond.thresholds),
    ph: evaluateMetricStatus('ph', latest?.ph ?? null, pond.thresholds),
    temp: evaluateMetricStatus('temp', latest?.temperature ?? null, pond.thresholds),
    turbidity: evaluateMetricStatus('turbidity', latest?.turbidity ?? null, pond.thresholds),
  };

  const latestValuesRef = useRef<{ do: string; ph: string; temp: string; turbidity: string }>({
    do: '--',
    ph: '--',
    temp: '--',
    turbidity: '--',
  });

  useEffect(() => {
    aeratorRef.current = effectiveAeratorOn;
  }, [effectiveAeratorOn]);

  useEffect(() => {
    cutawayRef.current = underwaterCutaway;
  }, [underwaterCutaway]);

  useEffect(() => {
    sensorStatusesRef.current = sensorStatuses;
  }, [sensorStatuses.do, sensorStatuses.ph, sensorStatuses.temp, sensorStatuses.turbidity]);

  useEffect(() => {
    latestValuesRef.current = {
      do: latest?.dissolvedOxygen !== null && latest?.dissolvedOxygen !== undefined ? `${latest.dissolvedOxygen.toFixed(2)} mg/L` : '--',
      ph: latest?.ph !== null && latest?.ph !== undefined ? latest.ph.toFixed(2) : latest?.faults?.some((f) => f.toLowerCase().includes('ph')) ? 'FAULT' : '--',
      temp: latest?.temperature !== null && latest?.temperature !== undefined ? `${latest.temperature.toFixed(1)} °C` : '--',
      turbidity: latest?.turbidity !== null && latest?.turbidity !== undefined ? `${latest.turbidity.toFixed(0)} NTU` : '--',
    };
  }, [latest]);

  const jumpCamera = (preset: keyof typeof CAMERA_PRESETS) => {
    cameraGoalRef.current = {
      pos: CAMERA_PRESETS[preset].pos.clone(),
      target: CAMERA_PRESETS[preset].target.clone(),
    };
  };

  const getMetricDisplay = (key: SensorKey) => {
    if (!latest) return '--';
    if (key === 'do') return latest.dissolvedOxygen !== null ? `${latest.dissolvedOxygen.toFixed(2)} mg/L` : '--';
    if (key === 'ph') return latest.ph !== null ? latest.ph.toFixed(2) : '--';
    if (key === 'temp') return latest.temperature !== null ? `${latest.temperature.toFixed(1)} °C` : '--';
    return latest.turbidity !== null ? `${latest.turbidity.toFixed(0)} NTU` : '--';
  };

  useEffect(() => {
    if (viewMode !== '3d') return;
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 520;

    // Detect software WebGL strictly for rendering cost parameters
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
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x091311);
    scene.fog = new THREE.FogExp2(0x091311, 0.021);

    // Studio environment map for crisp metallic and water reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 120);
    camera.position.copy(CAMERA_PRESETS.overview.pos);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(CAMERA_PRESETS.overview.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI * 0.56;
    controls.minDistance = 4.2;
    controls.maxDistance = 28;
    controls.addEventListener('start', () => {
      cameraGoalRef.current = null;
    });
    controlsRef.current = controls;

    // Warm/cool 3-point lighting rig
    const hemi = new THREE.HemisphereLight(0x9be7dc, 0x16221b, 0.72);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.55);
    keyLight.position.set(12, 16, 9);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -14;
    keyLight.shadow.camera.right = 14;
    keyLight.shadow.camera.top = 14;
    keyLight.shadow.camera.bottom = -14;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x22d3ee, 0.58);
    rimLight.position.set(-10, 8, -11);
    scene.add(rimLight);

    // Subtle underwater ambient glow
    const underwaterGlow = new THREE.PointLight(0x06b6d4, 1.8, 18);
    underwaterGlow.position.set(0, -1.2, 0);
    scene.add(underwaterGlow);

    // Ground plane extending beyond the pond (no floating void slab)
    const terrainMat = new THREE.MeshStandardMaterial({ color: 0x111a14, roughness: 0.94, metalness: 0.0 });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), terrainMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -2.2;
    ground.receiveShadow = true;
    scene.add(ground);

    // Pond embankment berm (rounded composite border walls)
    const pondW = 11.4;
    const pondD = 7.8;
    const embankmentMat = new THREE.MeshStandardMaterial({ color: 0x2a261f, roughness: 0.92, metalness: 0.02 });
    const grassTopMat = new THREE.MeshStandardMaterial({ color: 0x1e3826, roughness: 0.88, metalness: 0.0 });
    const linerMat = new THREE.MeshStandardMaterial({ color: 0x121d1a, roughness: 0.65, metalness: 0.1 });

    const sideConfigs: { pos: [number, number, number]; size: [number, number, number] }[] = [
      { pos: [0, -0.8, -pondD / 2 - 0.85], size: [pondW + 3.4, 2.8, 1.7] },
      { pos: [0, -0.8, pondD / 2 + 0.85], size: [pondW + 3.4, 2.8, 1.7] },
      { pos: [-pondW / 2 - 0.85, -0.8, 0], size: [1.7, 2.8, pondD] },
      { pos: [pondW / 2 + 0.85, -0.8, 0], size: [1.7, 2.8, pondD] },
    ];
    for (const s of sideConfigs) {
      const bank = new THREE.Mesh(new THREE.BoxGeometry(s.size[0], s.size[1], s.size[2]), embankmentMat);
      bank.position.set(s.pos[0], s.pos[1], s.pos[2]);
      bank.receiveShadow = true;
      bank.castShadow = true;
      scene.add(bank);

      const turf = new THREE.Mesh(new THREE.BoxGeometry(s.size[0] * 0.98, 0.16, s.size[2] * 0.98), grassTopMat);
      turf.position.set(s.pos[0], 0.62, s.pos[2]);
      turf.receiveShadow = true;
      scene.add(turf);
    }

    // Pond inner liner walls
    const linerThickness = 0.08;
    const innerLinerGeoH = new THREE.BoxGeometry(pondW, 2.15, linerThickness);
    const linerN = new THREE.Mesh(innerLinerGeoH, linerMat);
    linerN.position.set(0, -1.05, -pondD / 2);
    scene.add(linerN);
    const linerS = new THREE.Mesh(innerLinerGeoH, linerMat);
    linerS.position.set(0, -1.05, pondD / 2);
    scene.add(linerS);
    const innerLinerGeoV = new THREE.BoxGeometry(linerThickness, 2.15, pondD);
    const linerW = new THREE.Mesh(innerLinerGeoV, linerMat);
    linerW.position.set(-pondW / 2, -1.05, 0);
    scene.add(linerW);
    const linerE = new THREE.Mesh(innerLinerGeoV, linerMat);
    linerE.position.set(pondW / 2, -1.05, 0);
    scene.add(linerE);

    // Textured pond bed
    const bedTex = createPondBedTexture();
    const bedMat = new THREE.MeshStandardMaterial({ map: bedTex, roughness: 0.95, metalness: 0.0 });
    const pondBed = new THREE.Mesh(new THREE.PlaneGeometry(pondW, pondD), bedMat);
    pondBed.rotation.x = -Math.PI / 2;
    pondBed.position.y = -2.1;
    pondBed.receiveShadow = true;
    scene.add(pondBed);

    // Timber service walkway / pier extending over the pond edge
    const walkwayGroup = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c4028, roughness: 0.86, metalness: 0.04 });
    const postMat = new THREE.MeshStandardMaterial({ color: 0x3b2818, roughness: 0.9, metalness: 0.02 });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.14, 3.6), woodMat);
    deck.position.set(-3.2, 0.78, 3.2);
    deck.castShadow = true;
    deck.receiveShadow = true;
    walkwayGroup.add(deck);
    for (const [px, pz] of [[-4.0, 1.7], [-2.4, 1.7], [-4.0, 4.5], [-2.4, 4.5]]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 2.9, 8), postMat);
      post.position.set(px, -0.65, pz);
      walkwayGroup.add(post);
    }
    scene.add(walkwayGroup);

    // Small solar telemetry pole mounted near the walkway
    const poleGroup = new THREE.Group();
    const galvMat = new THREE.MeshStandardMaterial({ color: 0x8ea0a8, roughness: 0.32, metalness: 0.85 });
    const boxMat = new THREE.MeshStandardMaterial({ color: 0xd9e3e0, roughness: 0.48, metalness: 0.05 });
    const panelMat = new THREE.MeshStandardMaterial({ color: 0x0c2440, roughness: 0.2, metalness: 0.7 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 2.8, 12), galvMat);
    pole.position.set(-4.35, 2.0, 3.9);
    pole.castShadow = true;
    poleGroup.add(pole);
    const ctrlBox = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.72, 0.32), boxMat);
    ctrlBox.position.set(-4.35, 2.05, 4.08);
    ctrlBox.castShadow = true;
    poleGroup.add(ctrlBox);
    const statusLed = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 1.4 })
    );
    statusLed.position.set(-4.18, 2.26, 4.25);
    poleGroup.add(statusLed);
    const solarPanel = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.05, 0.78), panelMat);
    solarPanel.position.set(-4.35, 3.48, 3.9);
    solarPanel.rotation.x = 0.38;
    poleGroup.add(solarPanel);
    scene.add(poleGroup);

    // Instanced pond bank rocks & reeds for natural perimeter depth
    const rockGeo = new THREE.DodecahedronGeometry(0.35, 0);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x4b534f, roughness: 0.9, metalness: 0.05 });
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, 28);
    for (let i = 0; i < 28; i++) {
      const side = i % 4;
      let rx = 0;
      let rz = 0;
      if (side === 0) {
        rx = (Math.random() - 0.5) * (pondW + 2.4);
        rz = -pondD / 2 - 0.95 + (Math.random() - 0.5) * 0.6;
      } else if (side === 1) {
        rx = (Math.random() - 0.5) * (pondW + 2.4);
        rz = pondD / 2 + 0.95 + (Math.random() - 0.5) * 0.6;
      } else if (side === 2) {
        rx = -pondW / 2 - 0.95 + (Math.random() - 0.5) * 0.6;
        rz = (Math.random() - 0.5) * (pondD + 1.5);
      } else {
        rx = pondW / 2 + 0.95 + (Math.random() - 0.5) * 0.6;
        rz = (Math.random() - 0.5) * (pondD + 1.5);
      }
      _vec3.set(rx, 0.72, rz);
      _euler.set(Math.random() * 1.2, Math.random() * 3.14, Math.random() * 0.8);
      _quat.setFromEuler(_euler);
      const sc = 0.65 + Math.random() * 0.9;
      _scale.set(sc * 1.2, sc * 0.65, sc);
      _mat4.compose(_vec3, _quat, _scale);
      rocks.setMatrixAt(i, _mat4);
    }
    rocks.computeBoundingSphere();
    scene.add(rocks);

    // Pond reed clusters
    const reedGeo = new THREE.CylinderGeometry(0.015, 0.032, 1.35, 5);
    const reedMat = new THREE.MeshStandardMaterial({ color: 0x2f6b3d, roughness: 0.85, metalness: 0.0 });
    const reeds = new THREE.InstancedMesh(reedGeo, reedMat, 48);
    for (let i = 0; i < 48; i++) {
      const rx = i < 24 ? pondW / 2 + 0.45 + Math.random() * 0.9 : -pondW / 2 - 0.45 - Math.random() * 0.9;
      const rz = (Math.random() - 0.5) * (pondD + 0.6);
      _vec3.set(rx, 1.15, rz);
      _euler.set((Math.random() - 0.5) * 0.25, Math.random() * 3.14, (Math.random() - 0.5) * 0.25);
      _quat.setFromEuler(_euler);
      const s = 0.75 + Math.random() * 0.55;
      _scale.set(1, s, 1);
      _mat4.compose(_vec3, _quat, _scale);
      reeds.setMatrixAt(i, _mat4);
    }
    reeds.computeBoundingSphere();
    scene.add(reeds);

    // Animated Water Surface
    const waterTex = createProceduralWaterTexture();
    const waterGeo = new THREE.PlaneGeometry(pondW, pondD, 28, 20);
    waterGeo.rotateX(-Math.PI / 2);
    const waterBaseY = new Float32Array(waterGeo.attributes.position.count);
    for (let i = 0; i < waterBaseY.length; i++) {
      waterBaseY[i] = waterGeo.attributes.position.getY(i);
    }
    const waterMat = new THREE.MeshPhysicalMaterial({
      map: waterTex,
      color: 0x116466,
      roughness: 0.14,
      metalness: 0.12,
      clearcoat: 0.9,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.position.y = 0.0;
    waterMesh.renderOrder = 3;
    scene.add(waterMesh);

    // Composite Paddlewheel Aerator (multi-part industrial model)
    const aeratorGroup = new THREE.Group();
    aeratorGroup.position.set(-1.35, 0.04, 0.0);
    const floatMat = new THREE.MeshStandardMaterial({ color: 0xe6a100, roughness: 0.42, metalness: 0.05 });
    const motorMat = new THREE.MeshStandardMaterial({ color: 0x1f2933, roughness: 0.38, metalness: 0.75 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x9fb3bf, roughness: 0.28, metalness: 0.88 });
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0x0f9f6e, roughness: 0.45, metalness: 0.2 });

    // Twin pontoons
    const floatGeo = new THREE.CapsuleGeometry(0.18, 1.55, 8, 16);
    floatGeo.rotateZ(Math.PI / 2);
    const floatF = new THREE.Mesh(floatGeo, floatMat);
    floatF.position.set(0, 0.02, 0.78);
    floatF.castShadow = true;
    aeratorGroup.add(floatF);
    const floatB = new THREE.Mesh(floatGeo, floatMat);
    floatB.position.set(0, 0.02, -0.78);
    floatB.castShadow = true;
    aeratorGroup.add(floatB);

    // Steel bridge crossbars
    const barGeo = new THREE.BoxGeometry(0.12, 0.09, 1.72);
    const barL = new THREE.Mesh(barGeo, steelMat);
    barL.position.set(-0.72, 0.22, 0);
    aeratorGroup.add(barL);
    const barR = new THREE.Mesh(barGeo, steelMat);
    barR.position.set(0.72, 0.22, 0);
    aeratorGroup.add(barR);

    // Central motor housing + splash shroud
    const motorHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.7, 16), motorMat);
    motorHousing.rotation.z = Math.PI / 2;
    motorHousing.position.set(0, 0.42, 0);
    motorHousing.castShadow = true;
    aeratorGroup.add(motorHousing);

    const motorCap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.42), floatMat);
    motorCap.position.set(0, 0.66, 0);
    aeratorGroup.add(motorCap);

    // Aerator beacon light reflecting live ON/OFF status
    const aeratorBeaconMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x22c55e,
      emissiveIntensity: 1.5,
    });
    const aeratorBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 12), aeratorBeaconMat);
    aeratorBeacon.position.set(0, 0.82, 0);
    aeratorGroup.add(aeratorBeacon);

    // Spinning shaft + two paddlewheel rotors
    const rotorShaftGroup = new THREE.Group();
    rotorShaftGroup.position.set(0, 0.26, 0);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.35, 12), steelMat);
    shaft.rotation.z = Math.PI / 2;
    rotorShaftGroup.add(shaft);

    for (const sideX of [-1.02, 1.02]) {
      const wheelHub = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.16, 12), motorMat);
      wheelHub.rotation.z = Math.PI / 2;
      wheelHub.position.set(sideX, 0, 0);
      rotorShaftGroup.add(wheelHub);

      for (let b = 0; b < 8; b++) {
        const angle = (b / 8) * Math.PI * 2;
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.46, 0.04), bladeMat);
        blade.position.set(sideX, Math.sin(angle) * 0.34, Math.cos(angle) * 0.34);
        blade.rotation.x = -angle;
        rotorShaftGroup.add(blade);
      }
    }
    aeratorGroup.add(rotorShaftGroup);
    scene.add(aeratorGroup);

    // Bubble Particle System (synced to aerator state)
    const bubbleCount = 120;
    const bubbleGeo = new THREE.SphereGeometry(0.055, 8, 8);
    const bubbleMat = new THREE.MeshStandardMaterial({
      color: 0xa5f3fc,
      emissive: 0x22d3ee,
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.75,
      roughness: 0.1,
    });
    const bubbles = new THREE.InstancedMesh(bubbleGeo, bubbleMat, bubbleCount);
    bubbles.frustumCulled = false;
    const bubbleData = Array.from({ length: bubbleCount }, (_, i) => ({
      side: i % 2 === 0 ? -1.02 : 1.02,
      x: (Math.random() - 0.5) * 0.65,
      y: -0.9 + Math.random() * 1.1,
      z: (Math.random() - 0.5) * 1.8,
      speed: 0.6 + Math.random() * 1.2,
      scale: 0.45 + Math.random() * 0.9,
    }));
    scene.add(bubbles);

    // Swimming Fish (composite multi-part groups: body + tail fin + dorsal fin)
    const fishGroups: { group: THREE.Group; tail: THREE.Mesh; radiusX: number; radiusZ: number; depth: number; speed: number; phase: number }[] = [];
    const fishColors = [0x38bdf8, 0x34d399, 0x94a3b8, 0x22d3ee];
    for (let i = 0; i < 10; i++) {
      const fg = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({
        color: fishColors[i % fishColors.length],
        roughness: 0.35,
        metalness: 0.25,
      });
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), bodyMat);
      body.scale.set(1.75, 0.78, 0.52);
      fg.add(body);

      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.3, 4), bodyMat);
      tail.rotation.z = Math.PI / 2;
      tail.position.set(-0.34, 0, 0);
      tail.scale.set(1, 1, 0.25);
      fg.add(tail);

      const dorsal = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.16, 4), bodyMat);
      dorsal.position.set(0.0, 0.16, 0);
      dorsal.scale.set(1.2, 1, 0.3);
      fg.add(dorsal);

      scene.add(fg);
      fishGroups.push({
        group: fg,
        tail,
        radiusX: 2.2 + (i % 4) * 0.75,
        radiusZ: 1.5 + (i % 3) * 0.65,
        depth: -0.7 - (i % 4) * 0.28,
        speed: 0.26 + (i % 3) * 0.1,
        phase: (i / 10) * Math.PI * 2,
      });
    }

    // Bottom-dwelling Shrimp models (curved segmented silhouettes)
    const shrimpGroups: { group: THREE.Group; phase: number; centerX: number; centerZ: number; speed: number }[] = [];
    const shrimpMat = new THREE.MeshStandardMaterial({ color: 0xf4a261, roughness: 0.5, metalness: 0.15 });
    for (let i = 0; i < 8; i++) {
      const sg = new THREE.Group();
      const seg1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.16, 5, 8), shrimpMat);
      seg1.rotation.z = Math.PI / 2;
      sg.add(seg1);
      const seg2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.14, 5, 8), shrimpMat);
      seg2.rotation.z = Math.PI / 2 + 0.35;
      seg2.position.set(-0.14, -0.03, 0);
      sg.add(seg2);
      const tailFan = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.015, 0.08), shrimpMat);
      tailFan.position.set(-0.26, -0.07, 0);
      sg.add(tailFan);
      scene.add(sg);
      shrimpGroups.push({
        group: sg,
        phase: i * 0.9,
        centerX: (Math.random() - 0.5) * 6.5,
        centerZ: (Math.random() - 0.5) * 4.4,
        speed: 0.2 + Math.random() * 0.2,
      });
    }

    // Clickable Sensor Probes (4 composite buoys with submerged probe rods, data beams & floating 3D readout billboards)
    const clickableMeshes: THREE.Object3D[] = [];
    const probeIndicatorMats: Record<SensorKey, THREE.MeshStandardMaterial> = {} as Record<
      SensorKey,
      THREE.MeshStandardMaterial
    >;
    const spriteCanvases: Record<SensorKey, { ctx: CanvasRenderingContext2D; tex: THREE.CanvasTexture; mat: THREE.SpriteMaterial; sprite: THREE.Sprite; lastText: string }> =
      {} as Record<SensorKey, { ctx: CanvasRenderingContext2D; tex: THREE.CanvasTexture; mat: THREE.SpriteMaterial; sprite: THREE.Sprite; lastText: string }>;

    const drawBillboard = (ctx: CanvasRenderingContext2D, title: string, value: string, accent: string) => {
      ctx.clearRect(0, 0, 280, 108);
      ctx.fillStyle = 'rgba(7, 15, 13, 0.90)';
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3;
      ctx.fillRect(6, 6, 268, 96);
      ctx.strokeRect(6, 6, 268, 96);
      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 20px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(title, 140, 38);
      ctx.fillStyle = value === 'FAULT' ? '#fb7185' : '#f8fafc';
      ctx.font = 'bold 34px monospace';
      ctx.fillText(value, 140, 78);
    };

    const hexToCss = (st: HealthStatus) =>
      st === 'healthy' ? '#22c55e' : st === 'caution' ? '#f59e0b' : st === 'critical' ? '#ef4444' : '#64748b';

    for (const s of SENSORS) {
      const pg = new THREE.Group();
      pg.position.set(s.pos[0], 0.05, s.pos[2]);

      const buoyMat = new THREE.MeshStandardMaterial({ color: 0x1a2622, roughness: 0.4, metalness: 0.35 });
      const floatRing = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.07, 10, 20), buoyMat);
      floatRing.rotation.x = Math.PI / 2;
      pg.add(floatRing);

      const collarMat = new THREE.MeshStandardMaterial({
        color: statusHex(sensorStatusesRef.current[s.key]),
        emissive: statusHex(sensorStatusesRef.current[s.key]),
        emissiveIntensity: 1.0,
        roughness: 0.25,
      });
      probeIndicatorMats[s.key] = collarMat;

      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.26, 14), collarMat);
      cap.position.y = 0.22;
      pg.add(cap);

      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.55, 8), steelMat);
      mast.position.y = 0.55;
      pg.add(mast);

      // Subtle holographic data beam rising to floating 3D readout
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.04, 1.4, 8),
        new THREE.MeshBasicMaterial({ color: s.color, transparent: true, opacity: 0.35, depthWrite: false })
      );
      beam.position.y = 1.45;
      pg.add(beam);

      const canvas = document.createElement('canvas');
      canvas.width = 280;
      canvas.height = 108;
      const ctx = canvas.getContext('2d')!;
      const initVal = latestValuesRef.current[s.key];
      drawBillboard(ctx, `${s.key.toUpperCase()} (${s.fieldLabel})`, initVal, hexToCss(sensorStatusesRef.current[s.key]));
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      const spMat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
      const sprite = new THREE.Sprite(spMat);
      sprite.position.set(0, 2.35, 0);
      sprite.scale.set(2.1, 0.82, 1);
      pg.add(sprite);
      spriteCanvases[s.key] = { ctx, tex, mat: spMat, sprite, lastText: '' };

      const submergedProbe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.045, 1.45, 10),
        new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.3, metalness: 0.85 })
      );
      submergedProbe.position.y = -0.7;
      pg.add(submergedProbe);

      const hitProxy = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.55, 2.6, 8),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitProxy.position.y = 0.5;
      hitProxy.userData.sensorKey = s.key;
      pg.add(hitProxy);
      clickableMeshes.push(hitProxy);

      scene.add(pg);
    }

    // Floating 3D Aerator status billboard
    const aeratorCanvas = document.createElement('canvas');
    aeratorCanvas.width = 280;
    aeratorCanvas.height = 96;
    const aeratorCtx = aeratorCanvas.getContext('2d')!;
    const aeratorTex = new THREE.CanvasTexture(aeratorCanvas);
    aeratorTex.colorSpace = THREE.SRGBColorSpace;
    const aeratorSpriteMat = new THREE.SpriteMaterial({ map: aeratorTex, transparent: true, depthTest: false });
    const aeratorSprite = new THREE.Sprite(aeratorSpriteMat);
    aeratorSprite.position.set(-1.35, 1.85, 0);
    aeratorSprite.scale.set(2.05, 0.7, 1);
    scene.add(aeratorSprite);
    let lastAeratorLabel = '';

    // Raycasting with click vs drag discrimination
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
      if (hits.length > 0) {
        const key = hits[0].object.userData.sensorKey as SensorKey;
        if (key) setSelectedSensor(key);
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // Handle WebGL context loss gracefully
    const onContextLost = (ev: Event) => {
      ev.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    // Resize observer
    const ro = new ResizeObserver(() => {
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    // Pre-warm shaders on hardware GPU
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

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

    const posAttr = waterGeo.attributes.position as THREE.BufferAttribute;

    function tick() {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.08);
      const elapsed = clock.elapsedTime;
      const isAeratorRunning = aeratorRef.current;

      // Damped camera preset transitions
      if (cameraGoalRef.current) {
        const g = cameraGoalRef.current;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, g.pos.x, 6, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, g.pos.y, 6, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, g.pos.z, 6, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, g.target.x, 6, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, g.target.y, 6, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, g.target.z, 6, dt);
        if (camera.position.distanceTo(g.pos) < 0.08 && controls.target.distanceTo(g.target) < 0.08) {
          cameraGoalRef.current = null;
        }
      }

      controls.update();

      // Update water surface opacity for subsurface cutaway mode
      waterMat.opacity = THREE.MathUtils.damp(waterMat.opacity, cutawayRef.current ? 0.22 : 0.68, 7, dt);

      // Gentle wave displacement (amplified near aerator when ON)
      waterTex.offset.x += dt * (isAeratorRunning ? 0.08 : 0.015);
      waterTex.offset.y += dt * 0.01;
      const waveAmp = isAeratorRunning ? 0.085 : 0.032;
      for (let i = 0; i < posAttr.count; i++) {
        const x = posAttr.getX(i);
        const z = posAttr.getZ(i);
        const dist = Math.hypot(x + 1.35, z);
        const aeratorWave = isAeratorRunning ? Math.sin(dist * 3.2 - elapsed * 6.0) * (0.09 / (1 + dist * 0.45)) : 0;
        const ambientWave = Math.sin(x * 0.8 + elapsed * 1.4) * Math.cos(z * 0.7 + elapsed * 1.1) * waveAmp;
        posAttr.setY(i, waterBaseY[i] + ambientWave + aeratorWave);
      }
      posAttr.needsUpdate = true;

      // Aerator rotor rotation & beacon color
      if (isAeratorRunning) {
        rotorShaftGroup.rotation.x -= dt * 6.2;
        aeratorBeaconMat.color.setHex(0x22c55e);
        aeratorBeaconMat.emissive.setHex(0x22c55e);
        aeratorBeaconMat.emissiveIntensity = 1.6;
        aeratorGroup.position.y = 0.04 + Math.sin(elapsed * 4.5) * 0.025;
      } else {
        aeratorBeaconMat.color.setHex(0x64748b);
        aeratorBeaconMat.emissive.setHex(0x334155);
        aeratorBeaconMat.emissiveIntensity = 0.3;
        aeratorGroup.position.y = 0.04 + Math.sin(elapsed * 1.3) * 0.01;
      }

      // Bubbles animation synced to aerator state
      for (let i = 0; i < bubbleCount; i++) {
        const b = bubbleData[i];
        if (isAeratorRunning) {
          b.y += b.speed * dt;
          if (b.y > 0.16) {
            b.y = -1.05;
            b.z = (Math.random() - 0.5) * 2.1;
          }
          _vec3.set(-1.35 + b.side + b.x, b.y, b.z);
          const sc = b.scale;
          _scale.set(sc, sc, sc);
        } else {
          // Very faint quiescent bubbles near bed when OFF
          if (i < 16) {
            b.y += 0.15 * dt;
            if (b.y > 0.0) b.y = -1.8;
            _vec3.set(-1.35 + b.side + b.x, b.y, b.z);
            _scale.set(0.32, 0.32, 0.32);
          } else {
            _vec3.set(0, -10, 0);
            _scale.set(0.001, 0.001, 0.001);
          }
        }
        _quat.identity();
        _mat4.compose(_vec3, _quat, _scale);
        bubbles.setMatrixAt(i, _mat4);
      }
      bubbles.instanceMatrix.needsUpdate = true;

      // Swimming fish kinematics
      for (const fish of fishGroups) {
        const ang = elapsed * fish.speed + fish.phase;
        const fx = Math.cos(ang) * fish.radiusX;
        const fz = Math.sin(ang) * fish.radiusZ;
        const nextFx = Math.cos(ang + 0.05) * fish.radiusX;
        const nextFz = Math.sin(ang + 0.05) * fish.radiusZ;
        fish.group.position.set(fx, fish.depth + Math.sin(elapsed * 1.6 + fish.phase) * 0.08, fz);
        fish.group.rotation.y = Math.atan2(-(nextFz - fz), nextFx - fx);
        fish.tail.rotation.y = Math.sin(elapsed * 9.5 + fish.phase) * 0.35;
      }

      // Shrimp crawling on pond bed
      for (const shrimp of shrimpGroups) {
        const ang = elapsed * shrimp.speed + shrimp.phase;
        const sx = THREE.MathUtils.clamp(shrimp.centerX + Math.cos(ang) * 0.9, -4.8, 4.8);
        const sz = THREE.MathUtils.clamp(shrimp.centerZ + Math.sin(ang * 1.3) * 0.7, -3.1, 3.1);
        shrimp.group.position.set(sx, -2.02, sz);
        shrimp.group.rotation.y = -ang;
      }

      // Sync sensor probe beacon colors & floating 3D readout billboards
      for (const s of SENSORS) {
        const st = sensorStatusesRef.current[s.key];
        const hex = statusHex(st);
        const mat = probeIndicatorMats[s.key];
        mat.color.setHex(hex);
        mat.emissive.setHex(hex);

        const sp = spriteCanvases[s.key];
        const valText = latestValuesRef.current[s.key];
        const keySig = `${valText}|${st}`;
        if (sp.lastText !== keySig) {
          sp.lastText = keySig;
          drawBillboard(sp.ctx, `${s.key.toUpperCase()} (${s.fieldLabel})`, valText, hexToCss(st));
          sp.tex.needsUpdate = true;
        }
        sp.sprite.position.y = 2.35 + Math.sin(elapsed * 1.8 + s.pos[0]) * 0.06;
      }

      const aerText = isAeratorRunning ? 'ON' : 'OFF';
      if (lastAeratorLabel !== aerText) {
        lastAeratorLabel = aerText;
        aeratorCtx.clearRect(0, 0, 280, 96);
        aeratorCtx.fillStyle = 'rgba(7, 15, 13, 0.90)';
        aeratorCtx.strokeStyle = isAeratorRunning ? '#22c55e' : '#64748b';
        aeratorCtx.lineWidth = 3;
        aeratorCtx.fillRect(6, 6, 268, 84);
        aeratorCtx.strokeRect(6, 6, 268, 84);
        aeratorCtx.fillStyle = '#94a3b8';
        aeratorCtx.font = 'bold 18px monospace';
        aeratorCtx.textAlign = 'center';
        aeratorCtx.fillText('AERATOR (F5)', 140, 34);
        aeratorCtx.fillStyle = isAeratorRunning ? '#4ade80' : '#cbd5e1';
        aeratorCtx.font = 'bold 30px monospace';
        aeratorCtx.fillText(aerText, 140, 72);
        aeratorTex.needsUpdate = true;
      }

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
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      controls.dispose();
      bedTex.dispose();
      waterTex.dispose();
      aeratorTex.dispose();
      aeratorSpriteMat.dispose();
      for (const s of SENSORS) {
        spriteCanvases[s.key].tex.dispose();
        spriteCanvases[s.key].mat.dispose();
      }
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [viewMode]);

  const activeMeta = SENSORS.find((s) => s.key === selectedSensor) ?? SENSORS[0];

  return (
    <div className="space-y-4">
      {/* Header strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-100">
            {pond.name} — {t.nav.pond3d}
          </h2>
          <p className="text-xs text-slate-400">
            {pond.isSimulated ? t.status.simulation : `${t.status.live} · Channel ${pond.channelId}`}
            {' · '}
            {pond.areaAcres} acres · {pond.depthMeters}m depth
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center p-0.5 rounded-md bg-[#111a16] border border-emerald-500/20">
            <button
              onClick={() => setViewMode('3d')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors ${
                viewMode === '3d' ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {t.common.view3D}
            </button>
            <button
              onClick={() => setViewMode('2d')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors ${
                viewMode === '2d' ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {t.common.view2D}
            </button>
          </div>
        </div>
      </div>

      {pond.isSimulated && (
        <div className="px-3.5 py-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300 flex items-center gap-2">
          <Info className="w-4 h-4 shrink-0" />
          <span>{t.common.simulationNotice}</span>
        </div>
      )}

      {/* Viewport */}
      <div className="relative rounded-xl overflow-hidden border border-emerald-500/20 bg-[#091311] h-[520px] sm:h-[580px]">
        {viewMode === '3d' ? (
          <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
        ) : (
          /* Interactive 2D Pond Schematic */
          <div className="w-full h-full p-6 flex items-center justify-center bg-[#0a1412]">
            <div className="relative w-full max-w-3xl aspect-[16/10] rounded-2xl border-2 border-emerald-500/35 bg-gradient-to-br from-[#0e3235] via-[#0c2627] to-[#081918] overflow-hidden">
              {/* Grid lines */}
              <div
                className="absolute inset-0 opacity-20"
                style={{
                  backgroundImage:
                    'linear-gradient(to right, #22d3ee 1px, transparent 1px), linear-gradient(to bottom, #22d3ee 1px, transparent 1px)',
                  backgroundSize: '48px 48px',
                }}
              />
              {/* Aerator unit */}
              <div
                className={`absolute left-[31%] top-[44%] -translate-x-1/2 -translate-y-1/2 px-3 py-2 rounded-lg border text-xs font-mono ${
                  effectiveAeratorOn
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                    : 'bg-slate-800/80 border-slate-600 text-slate-300'
                }`}
              >
                <div className="flex items-center gap-1.5 font-semibold">
                  <Wind className={`w-3.5 h-3.5 ${effectiveAeratorOn ? 'animate-spin' : ''}`} />
                  <span>Paddlewheel Aerator: {effectiveAeratorOn ? t.status.on : t.status.off}</span>
                </div>
              </div>

              {/* Sensor nodes */}
              {SENSORS.map((s) => {
                const leftPct = 50 + (s.pos[0] / 5.7) * 40;
                const topPct = 50 + (s.pos[2] / 3.9) * 36;
                const st = sensorStatuses[s.key];
                const isSel = selectedSensor === s.key;
                return (
                  <button
                    key={s.key}
                    onClick={() => setSelectedSensor(s.key)}
                    style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 px-3 py-2 rounded-lg border text-left transition-transform hover:scale-105 ${
                      isSel
                        ? 'bg-[#0f1d19] border-cyan-400 shadow-lg'
                        : 'bg-[#0c1714]/95 border-emerald-500/30 hover:border-cyan-400/60'
                    }`}
                  >
                    <div className="text-[10px] font-mono text-slate-400 uppercase">{s.fieldLabel}</div>
                    <div className="text-xs font-semibold text-slate-100 whitespace-nowrap">{getMetricDisplay(s.key)}</div>
                    <StatusLabel status={st} label={t.status[st]} compact />
                  </button>
                );
              })}

              <div className="absolute bottom-3 left-4 text-[11px] font-mono text-cyan-300/70">
                Top-Down Pond Schematic · {pond.areaAcres} ac · Click any probe node to inspect
              </div>
            </div>
          </div>
        )}

        {/* Top-left minimal spec strip (no backdrop-blur over WebGL) */}
        <div className="absolute top-3 left-3 z-10 px-3 py-2 rounded-lg bg-[#091210]/90 border border-emerald-500/25 pointer-events-auto">
          <div className="flex items-center gap-3 text-xs">
            <span className="font-semibold text-slate-100">{activeMeta.label}</span>
            <span className="text-slate-600">·</span>
            <span className="font-mono tabular-nums text-cyan-300">{getMetricDisplay(activeMeta.key)}</span>
            <StatusLabel status={sensorStatuses[activeMeta.key]} label={t.status[sensorStatuses[activeMeta.key]]} compact />
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5 font-mono">
            {activeMeta.fieldLabel} · {pond.lastUpdated ? formatRelativeTime(pond.lastUpdated) : t.common.noData}
          </div>
        </div>

        {/* Collapsible bottom control dock (zero center viewport occlusion) */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 w-[min(780px,94%)] flex flex-col items-center pointer-events-none">
          <button
            onClick={() => setDockOpen((v) => !v)}
            className="pointer-events-auto mb-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-t-md bg-[#0b1512]/95 border border-b-0 border-emerald-500/25 text-[11px] font-medium text-slate-300 hover:text-emerald-300"
          >
            {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            {dockOpen ? t.common.hideControls : t.common.showControls}
          </button>

          {dockOpen && (
            <div className="pointer-events-auto w-full px-3 py-2 rounded-xl bg-[#0a1411]/95 border border-emerald-500/25 flex flex-wrap items-center justify-between gap-2">
              {/* Sensor Quick Inspect buttons */}
              <div className="flex items-center gap-1 flex-wrap">
                {SENSORS.map((s) => (
                  <button
                    key={s.key}
                    onClick={() => setSelectedSensor(s.key)}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                      selectedSensor === s.key
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35'
                        : 'text-slate-300 hover:bg-white/5 border border-transparent'
                    }`}
                  >
                    {s.key.toUpperCase()}
                  </button>
                ))}
              </div>

              {/* Camera Presets & Cutaway */}
              {viewMode === '3d' && (
                <div className="flex items-center gap-1 flex-wrap">
                  {(Object.keys(CAMERA_PRESETS) as (keyof typeof CAMERA_PRESETS)[]).map((k) => (
                    <button
                      key={k}
                      onClick={() => jumpCamera(k)}
                      className="px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-300 hover:text-cyan-300 hover:bg-white/5 whitespace-nowrap"
                    >
                      {CAMERA_PRESETS[k].label}
                    </button>
                  ))}
                  <button
                    onClick={() => setUnderwaterCutaway((v) => !v)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
                      underwaterCutaway ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-300 hover:bg-white/5'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    Cutaway
                  </button>
                  <button
                    onClick={() => jumpCamera('overview')}
                    className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md text-xs font-medium text-slate-300 hover:text-emerald-300 hover:bg-white/5"
                    title={t.common.resetCamera}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Sensor Strip Below Viewport */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {SENSORS.map((s) => {
          const st = sensorStatuses[s.key];
          const isSel = selectedSensor === s.key;
          return (
            <button
              key={s.key}
              onClick={() => setSelectedSensor(s.key)}
              className={`p-3.5 rounded-xl text-left dragon-surface transition-colors ${
                isSel ? '!border-cyan-400/50 bg-[#12201b]' : 'dragon-surface-hover'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                <span>{s.fieldLabel}</span>
                <StatusLabel status={st} label={t.status[st]} compact />
              </div>
              <div className="text-sm font-medium text-slate-200 mt-1">{s.label}</div>
              <div className="font-mono tabular-nums text-lg font-semibold text-cyan-300 mt-1">
                {getMetricDisplay(s.key)}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
