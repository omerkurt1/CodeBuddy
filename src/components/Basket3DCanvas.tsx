import Feather from '@expo/vector-icons/Feather';
import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  BACKBOARD_Z,
  BALL_R,
  EYE_Y,
  getCameraLookTarget,
  IDEAL_POWER,
  RIM_R,
  RIM_TUBE_R,
  RIM_Y,
  sampleAimArc,
  type BasketMatchState,
  type BasketSfx,
} from '../data/basket3d';
import { fonts } from '../theme';
import { Copy } from './ui';

let basketAudioCtx: AudioContext | null = null;

export function playBasketSfx(event: BasketSfx, muted: boolean) {
  if (muted || Platform.OS !== 'web' || typeof window === 'undefined') return;
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    if (!basketAudioCtx) basketAudioCtx = new Ctx();
    if (basketAudioCtx.state === 'suspended') void basketAudioCtx.resume();
    const ctx = basketAudioCtx;
    const now = ctx.currentTime;

    const tone = (f0: number, f1: number, dur: number, type: OscillatorType, vol: number, delay = 0) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f0, now + delay);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, f1), now + delay + dur);
      gain.gain.setValueAtTime(vol, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + dur);
    };

    if (event === 'shoot') {
      tone(210, 340, 0.11, 'sine', 0.06);
    } else if (event === 'swish') {
      tone(980, 1460, 0.14, 'triangle', 0.07);
      tone(660, 1180, 0.22, 'sine', 0.09, 0.06);
    } else if (event === 'score') {
      tone(523, 784, 0.15, 'triangle', 0.09);
      tone(784, 1046, 0.22, 'triangle', 0.08, 0.09);
    } else if (event === 'rim') {
      tone(420, 260, 0.14, 'square', 0.05);
      tone(680, 510, 0.09, 'triangle', 0.05);
    } else if (event === 'board') {
      tone(160, 90, 0.1, 'triangle', 0.09);
    } else if (event === 'bounce') {
      tone(130, 72, 0.09, 'sine', 0.07);
    } else if (event === 'win') {
      tone(523, 659, 0.14, 'triangle', 0.08, 0);
      tone(659, 784, 0.14, 'triangle', 0.08, 0.1);
      tone(784, 1046, 0.28, 'triangle', 0.1, 0.2);
    }
  } catch {
    // Web Audio unavailable
  }
}

function createCourtTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Rich maple hardwood planks
    ctx.fillStyle = '#C68847';
    ctx.fillRect(0, 0, 1024, 1024);
    const planks = 32;
    const plankW = 1024 / planks;
    for (let i = 0; i < planks; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,230,190,0.09)' : 'rgba(95,52,18,0.08)';
      ctx.fillRect(i * plankW, 0, plankW - 1, 1024);
      ctx.fillStyle = 'rgba(70,35,10,0.18)';
      ctx.fillRect(i * plankW, 0, 1, 1024);
    }

    // Court coordinates: map world x in [-8, 8] -> [0..1024], z in [-2, 14] -> [0..1024]
    const toPxX = (wx: number) => ((wx + 8) / 16) * 1024;
    const toPxY = (wz: number) => ((wz + 2) / 16) * 1024;

    // Painted key (dark navy-slate with orange border)
    const keyLeft = toPxX(-2.4);
    const keyW = toPxX(2.4) - keyLeft;
    const keyTop = toPxY(-1.2);
    const keyH = toPxY(4.5) - keyTop;
    ctx.fillStyle = 'rgba(25, 42, 62, 0.88)';
    ctx.fillRect(keyLeft, keyTop, keyW, keyH);
    ctx.strokeStyle = '#FFF5E8';
    ctx.lineWidth = 6;
    ctx.strokeRect(keyLeft, keyTop, keyW, keyH);

    // Free-throw circle
    ctx.beginPath();
    ctx.arc(toPxX(0), toPxY(4.5), (1.8 / 16) * 1024, 0, Math.PI * 2);
    ctx.strokeStyle = '#FFF5E8';
    ctx.lineWidth = 6;
    ctx.stroke();

    // Three-point arc centered on hoop (0, 0)
    ctx.beginPath();
    ctx.arc(toPxX(0), toPxY(0), (5.5 / 16) * 1024, 0.15, Math.PI - 0.15);
    ctx.strokeStyle = '#FFF5E8';
    ctx.lineWidth = 7;
    ctx.stroke();

    // Baseline
    ctx.beginPath();
    ctx.moveTo(toPxX(-7.2), toPxY(-1.2));
    ctx.lineTo(toPxX(7.2), toPxY(-1.2));
    ctx.strokeStyle = '#FFF5E8';
    ctx.lineWidth = 8;
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

type BallColorVariant = 'orange' | 'blue' | 'gold';

function createBallTexture(variant: BallColorVariant): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = variant === 'gold' ? '#FFC93C' : variant === 'blue' ? '#1E90FF' : '#E8611A';
    ctx.fillRect(0, 0, 512, 256);

    // Subtle pebble sheen
    ctx.fillStyle = variant === 'gold' ? 'rgba(255,255,255,0.16)' : 'rgba(15,25,40,0.09)';
    for (let y = 8; y < 256; y += 12) {
      for (let x = (y % 24 === 0 ? 6 : 0); x < 512; x += 12) {
        ctx.fillRect(x, y, 3, 3);
      }
    }

    // Crisp black rubber seams
    ctx.strokeStyle = '#1B1512';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(0, 128);
    ctx.lineTo(512, 128);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(128, 0);
    ctx.lineTo(128, 256);
    ctx.moveTo(384, 0);
    ctx.lineTo(384, 256);
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(256, 128, 120, 96, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRecoloredBallTexture(sourceTex: THREE.Texture, targetRgb: [number, number, number]): THREE.CanvasTexture | null {
  const img = sourceTex.image as (CanvasImageSource & { width?: number; height?: number }) | undefined;
  const w = img?.width ?? 0;
  const h = img?.height ?? 0;
  if (!img || w <= 0 || h <= 0) return null;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.drawImage(img, 0, 0, w, h);
  const imageData = ctx.getImageData(0, 0, w, h);
  const data = imageData.data;
  const [tr, tg, tb] = targetRgb;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const maxCh = Math.max(r, g, b);
    // Preserve dark black rubber seams intact
    if (maxCh < 60) continue;
    const tone = Math.min(1.12, maxCh / 225);
    data[i] = Math.min(255, Math.round(tr * tone));
    data[i + 1] = Math.min(255, Math.round(tg * tone));
    data[i + 2] = Math.min(255, Math.round(tb * tone));
  }

  ctx.putImageData(imageData, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = sourceTex.flipY;
  tex.wrapS = sourceTex.wrapS;
  tex.wrapT = sourceTex.wrapT;
  tex.needsUpdate = true;
  return tex;
}

function createCrowdTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0D1724';
    ctx.fillRect(0, 0, 512, 256);

    const palette = ['#26405E', '#35567B', '#4B3A4E', '#5E4230', '#2E5955', '#685936', '#7A8CA3'];
    const rows = 8;
    const cols = 38;
    const rowH = 256 / rows;
    const colW = 512 / cols;

    for (let r = 0; r < rows; r++) {
      // Dark riser shadow stripe
      ctx.fillStyle = r % 2 === 0 ? '#111E2E' : '#0B1420';
      ctx.fillRect(0, r * rowH, 512, rowH);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.fillRect(0, r * rowH, 512, 4);

      for (let c = 0; c < cols; c++) {
        const seed = (r * 37 + c * 19 + r * c) % 13;
        if (seed === 0) continue; // Occasional empty seat
        const color = palette[(r * 5 + c * 3) % palette.length];
        const cx = (c + 0.5) * colW + ((r % 2) * 3 - 1.5);
        const cy = r * rowH + rowH * 0.62;

        // Stylized seated spectator silhouette
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.roundRect(cx - colW * 0.32, cy - rowH * 0.16, colW * 0.64, rowH * 0.44, 3);
        ctx.fill();

        ctx.fillStyle = 'rgba(218, 228, 240, 0.45)';
        ctx.beginPath();
        ctx.arc(cx, cy - rowH * 0.25, colW * 0.18, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(3, 1);
  return tex;
}

function createRibbonTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#09131E';
    ctx.fillRect(0, 0, 1024, 96);

    // Top and bottom glowing border lines
    ctx.fillStyle = '#DCEBFF';
    ctx.fillRect(0, 6, 1024, 5);
    ctx.fillRect(0, 85, 1024, 5);

    // Angled LED chevrons + stadium banner typography
    ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
    for (let x = -40; x < 1060; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 82);
      ctx.lineTo(x + 22, 14);
      ctx.lineTo(x + 34, 14);
      ctx.lineTo(x + 12, 82);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = '#F3F8FF';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CODEBUDDY ARENA  •  3B BASKET', 260, 49);
    ctx.fillText('CODEBUDDY ARENA  •  3B BASKET', 772, 49);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

function buildArenaEnvironment(scene: THREE.Scene) {
  const arenaGroup = new THREE.Group();
  const crowdTex = createCrowdTexture();
  const ribbonTex = createRibbonTexture();

  const riserMat = new THREE.MeshStandardMaterial({ color: '#142233', roughness: 0.88 });
  const crowdMat = new THREE.MeshStandardMaterial({ map: crowdTex, roughness: 0.85, metalness: 0.05 });
  const steelMat = new THREE.MeshStandardMaterial({ color: '#172638', roughness: 0.6, metalness: 0.4 });
  const ledMat = new THREE.MeshStandardMaterial({
    map: ribbonTex,
    emissiveMap: ribbonTex,
    emissive: '#FF8C32',
    emissiveIntensity: 0.62,
    roughness: 0.35,
  });

  // Courtside baseline barrier wall + glowing LED perimeter ribbon
  const barrier = new THREE.Mesh(new THREE.BoxGeometry(22, 1.02, 0.32), riserMat);
  barrier.position.set(0, 0.51, -2.65);
  arenaGroup.add(barrier);

  const ledRibbon = new THREE.Mesh(new THREE.PlaneGeometry(21.4, 0.46), ledMat);
  ledRibbon.position.set(0, 0.68, -2.47);
  arenaGroup.add(ledRibbon);

  // Back tiered stadium bleachers behind baseline
  for (let i = 0; i < 5; i++) {
    const tierY = 1.2 + i * 0.68;
    const tierZ = -3.35 - i * 0.92;
    const tier = new THREE.Mesh(new THREE.BoxGeometry(26, 0.7, 0.95), crowdMat);
    tier.position.set(0, tierY, tierZ);
    arenaGroup.add(tier);
  }

  // Angled left & right sideline bleachers + LED side ribbons
  ([-1, 1] as const).forEach((side) => {
    const standGroup = new THREE.Group();
    standGroup.position.set(side * 9.8, 0, 2.2);
    standGroup.rotation.y = -side * 1.42;

    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(16, 1.0, 0.3), riserMat);
    sideWall.position.set(0, 0.5, 0);
    standGroup.add(sideWall);

    const sideLed = new THREE.Mesh(new THREE.PlaneGeometry(15.6, 0.42), ledMat);
    sideLed.position.set(0, 0.66, 0.17);
    standGroup.add(sideLed);

    for (let i = 0; i < 4; i++) {
      const sTier = new THREE.Mesh(new THREE.BoxGeometry(18, 0.72, 0.95), crowdMat);
      sTier.position.set(0, 1.2 + i * 0.7, -0.65 - i * 0.9);
      standGroup.add(sTier);
    }
    arenaGroup.add(standGroup);
  });

  // Enclosing dark upper stadium backdrop
  const backBackdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 12),
    new THREE.MeshStandardMaterial({ color: '#0A1320', roughness: 0.95 }),
  );
  backBackdrop.position.set(0, 6.2, -8.5);
  arenaGroup.add(backBackdrop);

  // Overhead steel roof trusses
  [-4.4, -1.6, 1.4, 4.4].forEach((tz) => {
    const truss = new THREE.Mesh(new THREE.BoxGeometry(24, 0.26, 0.34), steelMat);
    truss.position.set(0, 7.6, tz);
    arenaGroup.add(truss);
  });

  // Twin side arena wing scoreboards (leaves center backboard & aim dots unobstructed)
  ([-1, 1] as const).forEach((side) => {
    const wingBoard = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.85, 0.22), riserMat);
    wingBoard.position.set(side * 4.5, 5.55, -4.4);
    wingBoard.rotation.y = -side * 0.32;
    arenaGroup.add(wingBoard);

    const wingStrip = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 0.26), ledMat);
    wingStrip.position.set(side * 4.5, 5.55, -4.27);
    wingStrip.rotation.y = -side * 0.32;
    arenaGroup.add(wingStrip);
  });

  // Overhead arena light fixtures + soft volumetric spotlight cones
  const fixtureMat = new THREE.MeshBasicMaterial({ color: '#FFF6E3' });
  const coneMat = new THREE.MeshBasicMaterial({
    color: '#CBE4FF',
    transparent: true,
    opacity: 0.042,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const spotPositions: [number, number, number][] = [
    [-3.6, 7.35, -1.8],
    [3.6, 7.35, -1.8],
    [-2.4, 7.35, 1.4],
    [2.4, 7.35, 1.4],
  ];
  spotPositions.forEach(([sx, sy, sz]) => {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.14, 0.32), fixtureMat);
    lamp.position.set(sx, sy, sz);
    arenaGroup.add(lamp);

    const cone = new THREE.Mesh(new THREE.ConeGeometry(2.35, 6.8, 20, 1, true), coneMat);
    cone.position.set(sx * 0.82, sy - 3.4, sz);
    cone.rotation.z = sx > 0 ? 0.16 : -0.16;
    arenaGroup.add(cone);
  });

  scene.add(arenaGroup);
  return { arenaGroup, ledMat, crowdTex, ribbonTex };
}

export function Basket3DCanvas({
  stateRef,
  aimX,
  power,
  charging,
  width,
  height,
  onDragAim,
  onReleaseShot,
  onCancelDrag,
}: {
  stateRef: React.MutableRefObject<BasketMatchState>;
  aimX: number;
  power: number;
  charging: boolean;
  width: number;
  height: number;
  onDragAim: (nextAimX: number, nextPower: number) => void;
  onReleaseShot: (shotAimX: number, shotPower: number) => void;
  onCancelDrag: () => void;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const propsRef = useRef({ aimX, power, charging });
  const callbacksRef = useRef({ onDragAim, onReleaseShot, onCancelDrag });
  const dragRef = useRef<{
    id: number;
    startX: number;
    startY: number;
    curAimX: number;
    curPower: number;
    moved: boolean;
  } | null>(null);

  const [hud, setHud] = useState({
    banner: '',
    scored: false,
    golden: false,
    playerName: 'Turuncu',
    playerColor: '#FF8C32',
    phase: 'ready' as BasketMatchState['phase'],
  });

  useEffect(() => {
    propsRef.current = { aimX, power, charging };
  }, [aimX, power, charging]);

  useEffect(() => {
    callbacksRef.current = { onDragAim, onReleaseShot, onCancelDrag };
  }, [onDragAim, onReleaseShot, onCancelDrag]);

  // HUD text sync from stateRef
  useEffect(() => {
    const id = setInterval(() => {
      const s = stateRef.current;
      const activeP = s.players[s.currentPlayer];
      setHud((prev) => {
        if (
          prev.banner === s.banner &&
          prev.scored === s.ball.scored &&
          prev.golden === activeP.goldenActive &&
          prev.playerName === activeP.name &&
          prev.playerColor === activeP.color &&
          prev.phase === s.phase
        ) {
          return prev;
        }
        return {
          banner: s.banner,
          scored: s.ball.scored,
          golden: activeP.goldenActive,
          playerName: activeP.name,
          playerColor: activeP.color,
          phase: s.phase,
        };
      });
    }, 60);
    return () => clearInterval(id);
  }, [stateRef]);

  // Three.js WebGL Setup & Render Loop
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const host = hostRef.current;
    if (!host) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.localClippingEnabled = true;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.borderRadius = '16px';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0B1522');
    scene.fog = new THREE.Fog('#0B1522', 16, 44);

    const camera = new THREE.PerspectiveCamera(70, Math.max(0.5, width / height), 0.08, 45);

    // Arena Lighting
    const hemi = new THREE.HemisphereLight('#EAF4FF', '#2C221A', 1.15);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFF6E5', 1.65);
    keyLight.position.set(4.5, 9.2, 6.0);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 22;
    keyLight.shadow.camera.left = -7;
    keyLight.shadow.camera.right = 7;
    keyLight.shadow.camera.top = 7;
    keyLight.shadow.camera.bottom = -4;
    scene.add(keyLight);

    const hoopSpot = new THREE.PointLight('#FFE29E', 1.25, 9);
    hoopSpot.position.set(0, 4.3, 0.8);
    scene.add(hoopSpot);

    const ballLight = new THREE.PointLight('#FFF3E0', 1.0, 3.6);
    scene.add(ballLight);

    const { ledMat, crowdTex, ribbonTex } = buildArenaEnvironment(scene);

    // Gym Floor & Walls (instant procedural fallback, hidden once court.glb loads)
    const proceduralCourtGroup = new THREE.Group();
    const floorTex = createCourtTexture();
    const floorMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 16),
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.42, metalness: 0.06 }),
    );
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set(0, 0, 6);
    floorMesh.receiveShadow = true;
    proceduralCourtGroup.add(floorMesh);

    // Back gym wall & glowing horizon band
    const wall = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 9),
      new THREE.MeshStandardMaterial({ color: '#1B2D40', roughness: 0.9 }),
    );
    wall.position.set(0, 4.5, -2.8);
    proceduralCourtGroup.add(wall);

    const padBar = new THREE.Mesh(
      new THREE.BoxGeometry(18, 1.35, 0.16),
      new THREE.MeshStandardMaterial({ color: '#14202E', roughness: 0.85 }),
    );
    padBar.position.set(0, 0.68, -2.7);
    proceduralCourtGroup.add(padBar);
    scene.add(proceduralCourtGroup);

    // Hoop Stanchion & Arm
    const hoopGroup = new THREE.Group();
    const poleMat = new THREE.MeshStandardMaterial({ color: '#26384A', metalness: 0.45, roughness: 0.5 });
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 3.65, 16), poleMat);
    post.position.set(0, 1.82, BACKBOARD_Z - 0.85);
    post.castShadow = true;
    hoopGroup.add(post);

    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.19, 1.9, 16),
      new THREE.MeshStandardMaterial({ color: '#E84C22', roughness: 0.7 }),
    );
    pad.position.set(0, 0.95, BACKBOARD_Z - 0.85);
    hoopGroup.add(pad);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.88), poleMat);
    arm.position.set(0, 3.25, BACKBOARD_Z - 0.44);
    hoopGroup.add(arm);

    // Translucent Glass Backboard + White Frame + Red Target Square
    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(1.82, 1.12, 0.04),
      new THREE.MeshStandardMaterial({
        color: '#DCEEFF',
        transparent: true,
        opacity: 0.34,
        roughness: 0.12,
        metalness: 0.18,
      }),
    );
    glass.position.set(0, 3.44, BACKBOARD_Z);
    hoopGroup.add(glass);

    const frameMat = new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.4 });
    const topF = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.045, 0.055), frameMat);
    topF.position.set(0, 4.0, BACKBOARD_Z);
    const botF = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.045, 0.055), frameMat);
    botF.position.set(0, 2.88, BACKBOARD_Z);
    const leftF = new THREE.Mesh(new THREE.BoxGeometry(0.045, 1.12, 0.055), frameMat);
    leftF.position.set(-0.91, 3.44, BACKBOARD_Z);
    const rightF = new THREE.Mesh(new THREE.BoxGeometry(0.045, 1.12, 0.055), frameMat);
    rightF.position.set(0.91, 3.44, BACKBOARD_Z);
    hoopGroup.add(topF, botF, leftF, rightF);

    const sqMat = new THREE.MeshStandardMaterial({ color: '#FF4B2B', roughness: 0.45 });
    const sqW = 0.59;
    const sqH = 0.45;
    const sqY = 3.31;
    const sqZ = BACKBOARD_Z + 0.025;
    const sqTop = new THREE.Mesh(new THREE.BoxGeometry(sqW, 0.032, 0.01), sqMat);
    sqTop.position.set(0, sqY + sqH / 2, sqZ);
    const sqBot = new THREE.Mesh(new THREE.BoxGeometry(sqW, 0.032, 0.01), sqMat);
    sqBot.position.set(0, sqY - sqH / 2, sqZ);
    const sqL = new THREE.Mesh(new THREE.BoxGeometry(0.032, sqH, 0.01), sqMat);
    sqL.position.set(-sqW / 2, sqY, sqZ);
    const sqR = new THREE.Mesh(new THREE.BoxGeometry(0.032, sqH, 0.01), sqMat);
    sqR.position.set(sqW / 2, sqY, sqZ);
    hoopGroup.add(sqTop, sqBot, sqL, sqR);

    // Metallic Rim Neck + Torus + Flash Ring
    const neck = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.06, 0.14),
      new THREE.MeshStandardMaterial({ color: '#FF5722', metalness: 0.45, roughness: 0.35 }),
    );
    neck.position.set(0, RIM_Y - 0.02, BACKBOARD_Z + 0.08);
    hoopGroup.add(neck);

    const rimMat = new THREE.MeshStandardMaterial({
      color: '#FF5A1F',
      metalness: 0.55,
      roughness: 0.28,
      emissive: '#000000',
    });
    const rimMesh = new THREE.Mesh(new THREE.TorusGeometry(RIM_R, RIM_TUBE_R, 14, 36), rimMat);
    rimMesh.rotation.x = Math.PI / 2;
    rimMesh.position.set(0, RIM_Y, 0);
    rimMesh.castShadow = true;
    hoopGroup.add(rimMesh);

    const rimFlashMat = new THREE.MeshBasicMaterial({ color: '#7CF5A4', transparent: true, opacity: 0 });
    const rimFlashRing = new THREE.Mesh(new THREE.TorusGeometry(RIM_R + 0.04, 0.016, 10, 32), rimFlashMat);
    rimFlashRing.rotation.x = Math.PI / 2;
    rimFlashRing.position.set(0, RIM_Y + 0.01, 0);
    hoopGroup.add(rimFlashRing);

    // 3D Dynamic Swish Net (procedural fallback replaced by hoop-and-ball.glb net)
    const netGroup = new THREE.Group();
    netGroup.position.set(0, RIM_Y - 0.01, 0);
    const proceduralNetGroup = new THREE.Group();
    const netMat = new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.55 });
    const strandCount = 14;
    for (let i = 0; i < strandCount; i++) {
      const a0 = (i / strandCount) * Math.PI * 2;
      const a1 = ((i + 0.65) / strandCount) * Math.PI * 2;
      const topX = Math.cos(a0) * (RIM_R - 0.01);
      const topZ = Math.sin(a0) * (RIM_R - 0.01);
      const botX = Math.cos(a1) * (RIM_R * 0.56);
      const botZ = Math.sin(a1) * (RIM_R * 0.56);
      const midX = (topX + botX) / 2;
      const midZ = (topZ + botZ) / 2;
      const len = Math.hypot(botX - topX, 0.44, botZ - topZ);
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0045, len, 6), netMat);
      cord.position.set(midX, -0.22, midZ);
      cord.lookAt(botX, -0.44, botZ);
      cord.rotateX(Math.PI / 2);
      proceduralNetGroup.add(cord);
    }
    const netRingMid = new THREE.Mesh(new THREE.TorusGeometry(RIM_R * 0.74, 0.006, 8, 24), netMat);
    netRingMid.rotation.x = Math.PI / 2;
    netRingMid.position.y = -0.21;
    const netRingBot = new THREE.Mesh(new THREE.TorusGeometry(RIM_R * 0.56, 0.006, 8, 24), netMat);
    netRingBot.rotation.x = Math.PI / 2;
    netRingBot.position.y = -0.43;
    proceduralNetGroup.add(netRingMid, netRingBot);
    netGroup.add(proceduralNetGroup);
    hoopGroup.add(netGroup);

    scene.add(hoopGroup);

    // Basketball Container (procedural fallback replaced by hoop-and-ball.glb Sphere) + Contact Shadow
    const ballContainer = new THREE.Group();
    const orangeBallTex = createBallTexture('orange');
    const blueBallTex = createBallTexture('blue');
    const goldBallTex = createBallTexture('gold');
    const ballMat = new THREE.MeshStandardMaterial({ map: orangeBallTex, roughness: 0.42, metalness: 0.05 });
    const ballMesh = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 28, 24), ballMat);
    ballMesh.castShadow = true;
    ballContainer.add(ballMesh);
    scene.add(ballContainer);

    const floorShadow = new THREE.Mesh(
      new THREE.CircleGeometry(BALL_R * 1.15, 20),
      new THREE.MeshBasicMaterial({ color: '#091017', transparent: true, opacity: 0.35 }),
    );
    floorShadow.rotation.x = -Math.PI / 2;
    floorShadow.position.y = 0.01;
    scene.add(floorShadow);

    // 3D Aim Arc Dots
    const aimDotsGroup = new THREE.Group();
    const aimDotMeshes: THREE.Mesh[] = [];
    for (let i = 0; i < 9; i++) {
      const dotMat = new THREE.MeshBasicMaterial({
        color: '#FFD052',
        transparent: true,
        opacity: Math.max(0.25, 0.85 - i * 0.07),
      });
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.026 - i * 0.0014, 10, 8), dotMat);
      aimDotsGroup.add(dot);
      aimDotMeshes.push(dot);
    }
    scene.add(aimDotsGroup);

    // Floating Basketball Energy Halo (active player color / gold indicator)
    const hoverHaloGroup = new THREE.Group();
    const haloRingMat = new THREE.MeshBasicMaterial({
      color: '#FF8C32',
      transparent: true,
      opacity: 0.76,
    });
    const haloRing = new THREE.Mesh(new THREE.TorusGeometry(BALL_R * 1.18, 0.007, 10, 36), haloRingMat);
    haloRing.rotation.x = Math.PI / 2;
    const haloDiscMat = new THREE.MeshBasicMaterial({
      color: '#FF8C32',
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    });
    const haloDisc = new THREE.Mesh(new THREE.CircleGeometry(BALL_R * 1.05, 24), haloDiscMat);
    haloDisc.rotation.x = -Math.PI / 2;
    hoverHaloGroup.add(haloRing, haloDisc);
    scene.add(hoverHaloGroup);

    // GLB Model State & Loaders
    let disposed = false;
    const gltfLoader = new GLTFLoader();
    const disposableTextures: THREE.Texture[] = [];
    const glbBallMaterials: {
      mat: THREE.MeshStandardMaterial;
      origColor: THREE.Color;
      origEmissive: THREE.Color;
      origEmissiveIntensity: number;
      origMap: THREE.Texture | null;
      blueMap: THREE.Texture | null;
      goldMap: THREE.Texture | null;
    }[] = [];
    const glbRimMaterials: THREE.MeshStandardMaterial[] = [];
    const courtClipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0.08);

    gltfLoader.load(
      '/models/basket3d/court.glb',
      (gltf) => {
        if (disposed) return;
        const courtRoot = gltf.scene;
        courtRoot.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(courtRoot);
        // court.glb playable deck sits at local y ≈ 0.388; drop it to world y = 0 and clip above 0.08m
        courtRoot.position.set(0, -0.39, -box.min.z - 1.55);
        courtRoot.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const mesh = child as THREE.Mesh;
            mesh.receiveShadow = true;
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            mats.forEach((mat) => {
              mat.clippingPlanes = [courtClipPlane];
              mat.clipShadows = true;
              mat.needsUpdate = true;
            });
          }
        });
        scene.add(courtRoot);
        proceduralCourtGroup.visible = false;
      },
      undefined,
      () => {
        // Keep procedural fallback court on load failure
      },
    );

    gltfLoader.load(
      '/models/basket3d/hoop-and-ball.glb',
      (gltf) => {
        if (disposed) return;
        gltf.scene.updateMatrixWorld(true);
        const ringObj = gltf.scene.getObjectByName('ring');
        const netObj = gltf.scene.getObjectByName('net');
        const ballObj = gltf.scene.getObjectByName('Sphere');

        if (netObj) gltf.scene.attach(netObj);
        if (ringObj) gltf.scene.attach(ringObj);
        if (ballObj) gltf.scene.attach(ballObj);

        if (ballObj) {
          const ballBox = new THREE.Box3().setFromObject(ballObj);
          const ballSize = ballBox.getSize(new THREE.Vector3());
          const ballCenter = ballBox.getCenter(new THREE.Vector3());
          const maxDim = Math.max(ballSize.x, ballSize.y, ballSize.z, 0.001);
          const ballScale = (BALL_R * 2) / maxDim;

          const ballModelPivot = new THREE.Group();
          ballModelPivot.attach(ballObj);
          ballObj.position.sub(ballCenter);
          ballModelPivot.scale.setScalar(ballScale);
          ballModelPivot.traverse((child) => {
            if ((child as THREE.Mesh).isMesh) {
              const m = child as THREE.Mesh;
              m.castShadow = true;
              const mats = Array.isArray(m.material) ? m.material : [m.material];
              mats.forEach((mat) => {
                if ((mat as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
                  const std = mat as THREE.MeshStandardMaterial;
                  const blueMap = std.map ? createRecoloredBallTexture(std.map, [34, 158, 255]) : null;
                  const goldMap = std.map ? createRecoloredBallTexture(std.map, [255, 206, 56]) : null;
                  if (blueMap) disposableTextures.push(blueMap);
                  if (goldMap) disposableTextures.push(goldMap);
                  glbBallMaterials.push({
                    mat: std,
                    origColor: std.color.clone(),
                    origEmissive: std.emissive.clone(),
                    origEmissiveIntensity: std.emissiveIntensity,
                    origMap: std.map,
                    blueMap,
                    goldMap,
                  });
                }
              });
            }
          });
          ballContainer.add(ballModelPivot);
          ballMesh.visible = false;
        }

        if (ringObj) {
          const ringBox = new THREE.Box3().setFromObject(ringObj);
          const ringSize = ringBox.getSize(new THREE.Vector3());
          const ringCenter = ringBox.getCenter(new THREE.Vector3());
          const ringDia = Math.max(ringSize.x, ringSize.z, 0.001);
          const rimScale = (RIM_R * 2) / ringDia;

          const rimModelPivot = new THREE.Group();
          rimModelPivot.attach(ringObj);
          ringObj.position.sub(ringCenter);
          rimModelPivot.scale.setScalar(rimScale);
          rimModelPivot.position.set(0, RIM_Y, 0);
          rimModelPivot.traverse((child) => {
            if ((child as THREE.Mesh).isMesh) {
              const m = child as THREE.Mesh;
              m.castShadow = true;
              const mats = Array.isArray(m.material) ? m.material : [m.material];
              mats.forEach((mat) => {
                if ((mat as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
                  const std = mat as THREE.MeshStandardMaterial;
                  std.color.set('#FF5A1F');
                  std.metalness = 0.48;
                  std.roughness = 0.3;
                  std.needsUpdate = true;
                  glbRimMaterials.push(std);
                }
              });
            }
          });
          hoopGroup.add(rimModelPivot);
          rimMesh.visible = false;

          if (netObj) {
            const netModelPivot = new THREE.Group();
            netModelPivot.attach(netObj);
            netObj.position.sub(ringCenter);
            netModelPivot.scale.setScalar(rimScale);
            netModelPivot.position.set(0, 0.01, 0);
            netModelPivot.traverse((child) => {
              if ((child as THREE.Mesh).isMesh) {
                const m = child as THREE.Mesh;
                const mats = Array.isArray(m.material) ? m.material : [m.material];
                mats.forEach((mat) => {
                  mat.side = THREE.DoubleSide;
                  if ((mat as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
                    const std = mat as THREE.MeshStandardMaterial;
                    if (std.color.r + std.color.g + std.color.b < 1.8) {
                      std.color.set('#F8FAFC');
                    }
                    std.needsUpdate = true;
                  }
                });
              }
            });
            netGroup.add(netModelPivot);
            proceduralNetGroup.visible = false;
          }
        }
      },
      undefined,
      () => {
        // Keep procedural fallback rim/net/ball on load failure
      },
    );

    // Animation loop
    let raf = 0;
    let lastTime = performance.now();
    let activeBallVariant: BallColorVariant = 'orange';
    let prevPlayer = stateRef.current.currentPlayer;
    let turnPopTimer = 0;

    const renderFrame = (now: number) => {
      const elapsedSec = now / 1000;
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const s = stateRef.current;
      const { aimX: curAim, power: curPow, charging: isCharging } = propsRef.current;
      const look = getCameraLookTarget();

      // Detect player handover to trigger lively floating ball pop-in
      if (s.currentPlayer !== prevPlayer) {
        prevPlayer = s.currentPlayer;
        turnPopTimer = 0.36;
      } else if (turnPopTimer > 0) {
        turnPopTimer = Math.max(0, turnPopTimer - dt);
      }

      // Update camera position to current shooting spot
      camera.position.set(s.spot.x, EYE_Y, s.spot.z);
      camera.lookAt(look.x, look.y - 0.16, look.z);

      // Update floating ball key light in front of camera
      const localLight = new THREE.Vector3(0.15, 0.25, -0.2);
      localLight.applyQuaternion(camera.quaternion).add(camera.position);
      ballLight.position.copy(localLight);

      // Update Arena LED accent color, halo tint & Player Basketball Variant (Turuncu / Mavi / Altin)
      const pStats = s.players[s.currentPlayer];
      const haloColor = pStats.goldenActive ? '#FFD052' : pStats.color;
      haloRingMat.color.set(haloColor);
      haloDiscMat.color.set(haloColor);
      ledMat.emissive.set(s.rimFlash > 0.05 ? '#7CF5A4' : pStats.color);

      const nextVariant: BallColorVariant = pStats.goldenActive
        ? 'gold'
        : s.currentPlayer === 1
          ? 'blue'
          : 'orange';

      if (nextVariant !== activeBallVariant) {
        activeBallVariant = nextVariant;
        ballMat.map =
          nextVariant === 'gold'
            ? goldBallTex
            : nextVariant === 'blue'
              ? blueBallTex
              : orangeBallTex;
        ballMat.needsUpdate = true;
        glbBallMaterials.forEach((entry) => {
          if (nextVariant === 'gold') {
            entry.mat.map = entry.goldMap ?? entry.origMap;
            entry.mat.color.copy(entry.origColor);
            entry.mat.emissive.set('#FFB800');
            entry.mat.emissiveIntensity = 0.35;
          } else if (nextVariant === 'blue') {
            entry.mat.map = entry.blueMap ?? entry.origMap;
            entry.mat.color.copy(entry.origColor);
            entry.mat.emissive.copy(entry.origEmissive);
            entry.mat.emissiveIntensity = entry.origEmissiveIntensity;
          } else {
            entry.mat.map = entry.origMap;
            entry.mat.color.copy(entry.origColor);
            entry.mat.emissive.copy(entry.origEmissive);
            entry.mat.emissiveIntensity = entry.origEmissiveIntensity;
          }
          entry.mat.needsUpdate = true;
        });
      }

      // Position Basketball (levitating & spinning in front of camera during aim/ready/question, or flying in 3D space)
      const chargeRaise = s.phase === 'aim' ? (isCharging ? (curPow - 0.25) / 0.75 : 0.15) : 0;
      const floatBob = s.phase === 'aim' || s.phase === 'ready' ? Math.sin(elapsedSec * 2.8) * 0.02 : 0;
      const chargePull = isCharging ? (curPow - 0.35) * 0.05 : 0;
      const popProgress = turnPopTimer > 0 ? 1 - turnPopTimer / 0.36 : 1;
      const popScale =
        turnPopTimer > 0
          ? 0.78 + 0.22 * popProgress + Math.sin(popProgress * Math.PI) * 0.16
          : 1;

      if (s.phase === 'aim' || s.phase === 'ready' || s.phase === 'question') {
        const localBall = new THREE.Vector3(curAim * 0.04, -0.21 + chargeRaise * 0.095 + floatBob, -0.58 + chargePull);
        localBall.applyQuaternion(camera.quaternion).add(camera.position);
        ballContainer.position.copy(localBall);
        ballContainer.scale.setScalar(popScale);
        ballContainer.rotation.set(0.25 + Math.sin(elapsedSec * 1.9) * 0.12, elapsedSec * (isCharging ? 2.4 : 0.9), 0);

        hoverHaloGroup.visible = true;
        const localHalo = new THREE.Vector3(
          curAim * 0.04,
          -0.21 - BALL_R - 0.03 + chargeRaise * 0.095 + floatBob * 0.6,
          -0.58 + chargePull,
        );
        localHalo.applyQuaternion(camera.quaternion).add(camera.position);
        hoverHaloGroup.position.copy(localHalo);
        hoverHaloGroup.scale.setScalar((1 + Math.sin(elapsedSec * 4) * 0.06) * popScale);
      } else {
        hoverHaloGroup.visible = false;
        ballContainer.scale.setScalar(1);
        ballContainer.position.set(s.ball.x, s.ball.y, s.ball.z);
        ballContainer.rotation.x += s.ball.spinX * 0.016;
        ballContainer.rotation.z += s.ball.spinZ * 0.016;
      }

      // Update ground shadow under ball
      floorShadow.position.set(ballContainer.position.x, 0.012, ballContainer.position.z);
      const heightRatio = Math.max(0.2, 1 - ballContainer.position.y / 5.5);
      floorShadow.scale.setScalar(heightRatio);
      (floorShadow.material as THREE.MeshBasicMaterial).opacity = 0.42 * heightRatio;

      // Aim Arc Dots
      if (s.phase === 'aim') {
        aimDotsGroup.visible = true;
        const pts = sampleAimArc(s.spot, curAim, curPow, aimDotMeshes.length);
        for (let i = 0; i < aimDotMeshes.length; i++) {
          const p = pts[i];
          aimDotMeshes[i].position.set(p.x, p.y, p.z);
          (aimDotMeshes[i].material as THREE.MeshBasicMaterial).color.set(pStats.color);
        }
      } else {
        aimDotsGroup.visible = false;
      }

      // Net swish ripple + rim flash
      const rip = s.netRipple;
      if (rip > 0.01) {
        const flare = 1 + Math.sin(elapsedSec * 22) * 0.18 * rip;
        netGroup.scale.set(flare, 1 - 0.12 * rip, flare);
        netGroup.rotation.z = Math.sin(elapsedSec * 19) * 0.14 * rip;
      } else {
        netGroup.scale.set(1, 1, 1);
        netGroup.rotation.z = 0;
      }

      rimFlashMat.opacity = s.rimFlash * 0.9;
      const rimFlashHex = s.rimFlash > 0.05 ? 0x226633 : 0x000000;
      rimMat.emissive.setHex(rimFlashHex);
      glbRimMaterials.forEach((mat) => {
        mat.emissive.setHex(rimFlashHex);
      });

      renderer.render(scene, camera);
      raf = requestAnimationFrame(renderFrame);
    };

    raf = requestAnimationFrame(renderFrame);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      floorTex.dispose();
      crowdTex.dispose();
      ribbonTex.dispose();
      orangeBallTex.dispose();
      blueBallTex.dispose();
      goldBallTex.dispose();
      disposableTextures.forEach((t) => t.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, [width, height, stateRef]);

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (stateRef.current.phase !== 'aim') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      curAimX: propsRef.current.aimX,
      curPower: IDEAL_POWER,
      moved: false,
    };
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const d = dragRef.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.startX;
    const dy = d.startY - e.clientY; // positive when dragging upward
    if (Math.hypot(dx, dy) > 8) d.moved = true;
    const nextAim = Math.max(-1, Math.min(1, dx / 135));
    const nextPow = Math.max(0.32, Math.min(0.98, 0.38 + Math.max(0, dy) / 210));
    d.curAimX = nextAim;
    d.curPower = nextPow;
    callbacksRef.current.onDragAim(nextAim, nextPow);
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    const d = dragRef.current;
    if (!d || d.id !== e.pointerId) return;
    dragRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if already released
    }
    if (d.moved && stateRef.current.phase === 'aim' && e.clientY < d.startY - 18) {
      callbacksRef.current.onReleaseShot(d.curAimX, d.curPower);
    } else {
      callbacksRef.current.onCancelDrag();
    }
  }

  if (Platform.OS !== 'web') {
    return (
      <View style={[s.fallback, { width, height }]}>
        <Feather name="target" size={32} color="#FFD052" />
        <Copy style={s.fallbackText}>3D Basket Atma sahnesi Web sürümünde etkindir.</Copy>
      </View>
    );
  }

  return (
    <View style={[s.wrap, { width, height }]}>
      <div
        ref={hostRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{ width: '100%', height: '100%', touchAction: 'none', cursor: hud.phase === 'aim' ? 'grab' : 'default' }}
      />

      {/* Top In-Canvas Turn & Swish Banner */}
      <View pointerEvents="none" style={s.topHud}>
        <View style={[s.turnPill, { borderColor: hud.playerColor }]}>
          <View style={[s.dot, { backgroundColor: hud.playerColor }]} />
          <Copy style={s.turnText}>{hud.playerName}</Copy>
          {hud.golden && (
            <View style={s.goldTag}>
              <Copy style={s.goldText}>2x ALTIN</Copy>
            </View>
          )}
        </View>

        {!!hud.banner && (
          <View style={[s.bannerPill, !hud.scored && { borderColor: hud.playerColor }, hud.scored && s.bannerScored]}>
            <Copy accessibilityLiveRegion="polite" style={[s.bannerText, hud.scored && s.bannerScoredText]}>
              {hud.banner}
            </Copy>
          </View>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: {
    position: 'relative',
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#132232',
    borderWidth: 1.5,
    borderColor: '#31495E',
  },
  topHud: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  turnPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: 'rgba(13, 22, 31, 0.78)',
    borderWidth: 1.5,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  turnText: { color: '#F6FAFD', fontFamily: fonts.black, fontSize: 13 },
  goldTag: { backgroundColor: '#FFD052', borderRadius: 999, paddingHorizontal: 7, paddingVertical: 2 },
  goldText: { color: '#18222C', fontFamily: fonts.black, fontSize: 10.5 },
  bannerPill: {
    backgroundColor: 'rgba(13, 22, 31, 0.84)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 6,
  },
  bannerScored: {
    backgroundColor: 'rgba(19, 68, 49, 0.92)',
    borderColor: '#7CF5A4',
  },
  bannerText: { color: '#F6FAFD', fontFamily: fonts.black, fontSize: 13.5 },
  bannerScoredText: { color: '#8EF7B2' },
  fallback: {
    backgroundColor: '#132232',
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    padding: 20,
  },
  fallbackText: { color: '#DCE8F2', fontFamily: fonts.bold, fontSize: 14, textAlign: 'center' },
});
