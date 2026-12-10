import Feather from '@expo/vector-icons/Feather';
import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import {
  buildings,
  findLockTarget,
  roads,
  ROUND_SECONDS,
  trees,
  WORLD_H,
  WORLD_W,
  type RouteState,
  type SfxEvent,
} from '../data/cargo';
import { fonts } from '../theme';
import { Copy } from './ui';

const hudTheme = {
  boost: '#FF5A26',
  ready: '#FFD052',
  charge: '#5CEBFF',
  heart: '#FF5A5A',
  heartLost: 'rgba(255, 255, 255, 0.25)',
} as const;

type HudSnapshot = {
  timeSec: number;
  hearts: number;
  delivered: number;
  totalMailboxes: number;
  score: number;
  driftCharge: number;
  boostActive: boolean;
  drifting: boolean;
  lockName?: string;
  compassAngle?: number;
  popups: { id: number; left: number; top: number; text: string; color: string; alpha: number }[];
};

let audioCtx: AudioContext | null = null;

export function playCargoSfx(event: SfxEvent, muted: boolean) {
  if (muted || Platform.OS !== 'web' || typeof window === 'undefined') return;
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === 'suspended') void audioCtx.resume();

    const now = audioCtx.currentTime;
    const playTone = (freq: number, endFreq: number, dur: number, type: OscillatorType = 'triangle', gainVal = 0.08, delay = 0) => {
      if (!audioCtx) return;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + delay);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + delay + dur);
      gain.gain.setValueAtTime(gainVal, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.02);
    };

    if (event === 'throw') playTone(320, 620, 0.11, 'sine', 0.06);
    else if (event === 'deliver') {
      playTone(523, 659, 0.12, 'triangle', 0.09);
      playTone(784, 987, 0.16, 'triangle', 0.08, 0.07);
    } else if (event === 'driftDeliver') {
      playTone(587, 880, 0.12, 'triangle', 0.1);
      playTone(880, 1174, 0.2, 'sine', 0.09, 0.08);
    } else if (event === 'boost') {
      playTone(220, 660, 0.22, 'sawtooth', 0.05);
    } else if (event === 'crash') {
      playTone(140, 55, 0.22, 'sawtooth', 0.11);
    } else if (event === 'win') {
      playTone(523, 523, 0.12, 'triangle', 0.09, 0);
      playTone(659, 659, 0.12, 'triangle', 0.09, 0.1);
      playTone(784, 784, 0.12, 'triangle', 0.09, 0.2);
      playTone(1046, 1046, 0.3, 'triangle', 0.11, 0.3);
    }
  } catch {
    // Ignore audio errors on blocked autoplay
  }
}

export function PaperRouteCanvas({
  stateRef,
  onThrow,
  width,
  height,
  reducedMotion,
}: {
  stateRef: React.MutableRefObject<RouteState>;
  onThrow: (worldPoint?: { x: number; z: number }) => void;
  width: number;
  height: number;
  reducedMotion: boolean;
}) {
  if (Platform.OS !== 'web') {
    return (
      <View style={[styles.fallback, { width, height }]}>
        <Copy style={styles.fallbackText}>3D Bisiklet Modu Web tarayıcıda oynanır.</Copy>
      </View>
    );
  }
  return <WebPaperRouteCanvas stateRef={stateRef} onThrow={onThrow} width={width} height={height} reducedMotion={reducedMotion} />;
}

function WebPaperRouteCanvas({
  stateRef,
  onThrow,
  width,
  height,
  reducedMotion,
}: {
  stateRef: React.MutableRefObject<RouteState>;
  onThrow: (worldPoint?: { x: number; z: number }) => void;
  width: number;
  height: number;
  reducedMotion: boolean;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const sizeRef = useRef({ width, height });
  const onThrowRef = useRef(onThrow);
  useEffect(() => {
    onThrowRef.current = onThrow;
  }, [onThrow]);
  useEffect(() => {
    sizeRef.current = { width, height };
    if (rendererRef.current && cameraRef.current) {
      rendererRef.current.setSize(width, height, false);
      cameraRef.current.aspect = width / height;
      cameraRef.current.updateProjectionMatrix();
    }
  }, [width, height]);

  const [hud, setHud] = useState<HudSnapshot>({
    timeSec: ROUND_SECONDS,
    hearts: 2,
    delivered: 0,
    totalMailboxes: 7,
    score: 0,
    driftCharge: 0,
    boostActive: false,
    drifting: false,
    popups: [],
  });

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const initSize = sizeRef.current;
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(initSize.width, initSize.height, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.borderRadius = '18px';
    renderer.domElement.style.cursor = 'crosshair';
    host.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#9EDEF0');
    scene.fog = new THREE.FogExp2('#BFEBF7', 0.0062);

    const camera = new THREE.PerspectiveCamera(44, initSize.width / initSize.height, 0.5, 240);
    cameraRef.current = camera;

    // Sunlit neighborhood lighting
    const hemi = new THREE.HemisphereLight('#FFFCEB', '#6E9A57', 0.95);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight('#FFF6DD', 1.65);
    sun.position.set(42, 68, 36);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 160;
    const d = 58;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    scene.add(sun);
    scene.add(sun.target);

    // Build static neighborhood 3D world
    const worldGroup = buildNeighborhood();
    scene.add(worldGroup);

    // Interactive 3D mailboxes
    const mailboxNodes = new Map<string, {
      group: THREE.Group;
      flag: THREE.Mesh;
      ring: THREE.Mesh;
      beacon: THREE.Mesh;
    }>();
    for (const box of stateRef.current.mailboxes) {
      const node = buildMailboxMesh();
      node.group.position.set(box.x, 0, box.z);
      node.group.rotation.y = box.facing;
      scene.add(node.group);
      mailboxNodes.set(box.id, node);
    }

    // Lock-on target reticle + dotted parabolic aim line
    const lockRing = new THREE.Mesh(
      new THREE.RingGeometry(1.5, 2.05, 28),
      new THREE.MeshBasicMaterial({ color: '#FFD052', side: THREE.DoubleSide, transparent: true, opacity: 0.92 }),
    );
    lockRing.rotation.x = -Math.PI / 2;
    lockRing.position.y = 0.14;
    lockRing.visible = false;
    scene.add(lockRing);

    const aimDots: THREE.Mesh[] = [];
    const aimDotGeo = new THREE.SphereGeometry(0.18, 8, 8);
    const aimDotMat = new THREE.MeshBasicMaterial({ color: '#FFF6B3' });
    for (let i = 0; i < 9; i++) {
      const dot = new THREE.Mesh(aimDotGeo, aimDotMat);
      dot.visible = false;
      scene.add(dot);
      aimDots.push(dot);
    }

    // Patrolling 3D traffic cars
    const carNodes = new Map<number, THREE.Group>();
    for (const car of stateRef.current.cars) {
      const mesh = buildCarMesh(car.color);
      mesh.position.set(car.x, 0, car.z);
      scene.add(mesh);
      carNodes.set(car.id, mesh);
    }

    // Player Bike + Rider root
    const playerRoot = new THREE.Group();
    const leanGroup = new THREE.Group();
    playerRoot.add(leanGroup);
    scene.add(playerRoot);

    // Ground shadow disc + turbo aura ring under player
    const bikeShadow = new THREE.Mesh(
      new THREE.CircleGeometry(1.35, 20),
      new THREE.MeshBasicMaterial({ color: '#11161C', transparent: true, opacity: 0.32 }),
    );
    bikeShadow.rotation.x = -Math.PI / 2;
    bikeShadow.position.y = 0.06;
    playerRoot.add(bikeShadow);

    const turboRing = new THREE.Mesh(
      new THREE.RingGeometry(1.45, 1.9, 28),
      new THREE.MeshBasicMaterial({ color: '#FFD052', side: THREE.DoubleSide, transparent: true, opacity: 0.85 }),
    );
    turboRing.rotation.x = -Math.PI / 2;
    turboRing.position.y = 0.09;
    turboRing.visible = false;
    playerRoot.add(turboRing);

    // Immediate procedural bike + rider fallback while FBX files load
    const fallbackRig = buildFallbackBikeAndRider();
    leanGroup.add(fallbackRig.group);

    let bikeParts: {
      handle?: THREE.Object3D;
      frontWheel?: THREE.Object3D;
      rearWheel?: THREE.Object3D;
      pedals?: THREE.Object3D;
      rightArm?: THREE.Object3D;
      chest?: THREE.Object3D;
    } = {
      handle: fallbackRig.handle,
      frontWheel: fallbackRig.frontWheel,
      rearWheel: fallbackRig.rearWheel,
      rightArm: fallbackRig.rightArm,
    };

    let disposed = false;
    loadBikeAndJacob(
      (rig) => {
        if (disposed) return;
        leanGroup.remove(fallbackRig.group);
        leanGroup.add(rig.group);
        bikeParts = rig;
      },
    );

    // Dynamic pools: skid marks, papers, particles
    const skidGroup = new THREE.Group();
    scene.add(skidGroup);
    const skidPool: THREE.Mesh[] = [];
    const skidGeo = new THREE.PlaneGeometry(0.52, 1);

    const paperGroup = new THREE.Group();
    scene.add(paperGroup);
    const paperPool: { group: THREE.Group; roll: THREE.Mesh; shadow: THREE.Mesh }[] = [];

    const particleGroup = new THREE.Group();
    scene.add(particleGroup);
    const particlePool: THREE.Mesh[] = [];
    const particleGeo = new THREE.BoxGeometry(1, 1, 1);

    // Pointer click -> raycast to y=0 ground plane and throw newspaper
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hitPoint = new THREE.Vector3();

    function handlePointerDown(ev: PointerEvent) {
      if (stateRef.current.phase !== 'run') return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      if (raycaster.ray.intersectPlane(groundPlane, hitPoint)) {
        onThrowRef.current({ x: hitPoint.x, z: hitPoint.z });
      } else {
        onThrowRef.current();
      }
    }
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);

    // Smooth camera state
    let camX = stateRef.current.bike.x;
    let camZ = stateRef.current.bike.z;
    let prevWheelSpin = 0;
    let hudTimer = 0;
    let lastTime = performance.now();
    let rafId = 0;

    const projVec = new THREE.Vector3();

    function animate(now: number) {
      if (disposed) return;
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const s = stateRef.current;
      const b = s.bike;

      // Update player position & orientation (-Z forward on BMX -> rotY = -angle - PI/2)
      playerRoot.position.set(b.x, 0, b.z);
      playerRoot.rotation.y = -b.angle - Math.PI / 2;

      // Dynamic lean into drift slip angle + blink during crash invulnerability
      leanGroup.rotation.z = Math.max(-0.46, Math.min(0.46, b.slipAngle * 1.1));
      leanGroup.visible = b.invulnTimer <= 0 || Math.floor(b.invulnTimer * 14) % 2 === 0;

      // Steer handlebars, spin wheels & animate throwing arm
      const wheelDelta = b.wheelSpin - prevWheelSpin;
      prevWheelSpin = b.wheelSpin;
      if (bikeParts.handle) {
        if (bikeParts.handle.name === 'BMX_Handle') {
          bikeParts.handle.rotation.z = Math.PI - b.steer * 0.85;
        } else {
          bikeParts.handle.rotation.y = -b.steer * 0.85;
        }
      }
      if (bikeParts.frontWheel) {
        if (bikeParts.frontWheel.name === 'BMX_Front_Wheel') bikeParts.frontWheel.rotateZ(wheelDelta);
        else bikeParts.frontWheel.rotateX(-wheelDelta);
      }
      if (bikeParts.rearWheel) {
        if (bikeParts.rearWheel.name === 'BMX_Rear_Wheel') bikeParts.rearWheel.rotateZ(wheelDelta);
        else bikeParts.rearWheel.rotateX(-wheelDelta);
      }
      if (bikeParts.pedals) {
        bikeParts.pedals.rotateZ(wheelDelta * 0.65);
      }
      if (bikeParts.rightArm) {
        const throwRatio = b.throwAnim > 0 ? Math.sin((b.throwAnim / 0.32) * Math.PI) : 0;
        bikeParts.rightArm.rotation.x = -0.7 - throwRatio * 1.35;
      }

      // Turbo ring visual
      if (b.boostTimer > 0 || b.driftCharge >= 0.78) {
        turboRing.visible = true;
        const pulse = 1 + Math.sin(now * 0.02) * 0.08;
        turboRing.scale.setScalar(pulse);
        (turboRing.material as THREE.MeshBasicMaterial).color.set(b.boostTimer > 0 ? '#FF6B2B' : '#FFD052');
      } else {
        turboRing.visible = false;
      }

      // Camera smooth follow with velocity look-ahead & boost zoom
      const lookX = b.x + b.vx * 0.24;
      const lookZ = b.z + b.vz * 0.24;
      const camLerp = 1 - Math.exp(-8 * dt);
      camX += (lookX - camX) * camLerp;
      camZ += (lookZ - camZ) * camLerp;

      const zoomOut = b.boostTimer > 0 ? 2.8 : 0;
      const shakeAmp = reducedMotion ? 0 : s.shake * 0.65;
      const sx = (Math.random() - 0.5) * shakeAmp;
      const sz = (Math.random() - 0.5) * shakeAmp;

      camera.position.set(camX + sx, 22.5 + zoomOut, camZ + 15.5 + zoomOut * 0.65 + sz);
      camera.lookAt(camX, 0.9, camZ - 1.2);

      sun.position.set(camX + 35, 65, camZ + 28);
      sun.target.position.set(camX, 0, camZ);
      sun.target.updateMatrixWorld();

      // Update mailboxes (flag pop + glowing beacon)
      for (const box of s.mailboxes) {
        const node = mailboxNodes.get(box.id);
        if (!node) continue;
        node.flag.rotation.z = -box.flagLift * Math.PI * 0.5;
        node.beacon.visible = !box.delivered;
        node.ring.visible = !box.delivered;
        if (!box.delivered) {
          node.beacon.position.y = 3.2 + Math.sin(now * 0.005 + box.x) * 0.35;
          node.beacon.rotation.y = now * 0.003;
        }
      }

      // Lock-on target reticle + dotted trajectory arc
      const lock = s.phase === 'run' ? findLockTarget(s) : undefined;
      if (lock) {
        lockRing.visible = true;
        lockRing.position.set(lock.x, 0.14, lock.z);
        const sPulse = 1 + Math.sin(now * 0.012) * 0.14;
        lockRing.scale.setScalar(sPulse);

        for (let i = 0; i < aimDots.length; i++) {
          const t = (i + 1) / (aimDots.length + 1);
          const dot = aimDots[i];
          dot.visible = true;
          dot.position.set(
            b.x + (lock.x - b.x) * t,
            1.4 + Math.sin(t * Math.PI) * 2.4,
            b.z + (lock.z - b.z) * t,
          );
        }
      } else {
        lockRing.visible = false;
        for (const dot of aimDots) dot.visible = false;
      }

      // Update patrolling cars
      for (const car of s.cars) {
        const node = carNodes.get(car.id);
        if (!node) continue;
        node.position.set(car.x, 0, car.z);
        node.rotation.y = -car.angle + Math.PI / 2;
      }

      // Sync skid marks pool
      syncSkids(s, skidGroup, skidPool, skidGeo);
      // Sync flying newspapers
      syncPapers(s, paperGroup, paperPool);
      // Sync particles
      syncParticles(s, particleGroup, particlePool, particleGeo);

      renderer.render(scene, camera);

      // Draw circular minimap & update React HUD at ~15Hz
      hudTimer += dt;
      if (hudTimer >= 0.065) {
        hudTimer = 0;
        drawMinimap(minimapRef.current, s);

        let compassAngle: number | undefined;
        let nearestDist = Infinity;
        for (const box of s.mailboxes) {
          if (box.delivered) continue;
          const dist = Math.hypot(box.x - b.x, box.z - b.z);
          if (dist < nearestDist) {
            nearestDist = dist;
            compassAngle = Math.atan2(box.z - b.z, box.x - b.x);
          }
        }

        const curSize = sizeRef.current;
        const projectedPopups = s.popups.map((p) => {
          projVec.set(p.x, p.y, p.z).project(camera);
          return {
            id: p.id,
            left: (projVec.x * 0.5 + 0.5) * curSize.width,
            top: (-projVec.y * 0.5 + 0.5) * curSize.height,
            text: p.text,
            color: p.color,
            alpha: Math.min(1, p.life * 1.4),
          };
        });

        setHud({
          timeSec: Math.ceil(s.timeLeft),
          hearts: s.hearts,
          delivered: s.delivered,
          totalMailboxes: s.mailboxes.length,
          score: s.score,
          driftCharge: b.driftCharge,
          boostActive: b.boostTimer > 0,
          drifting: b.drifting,
          lockName: lock?.name,
          compassAngle: nearestDist > 24 ? compassAngle : undefined,
          popups: projectedPopups,
        });
      }

      rafId = requestAnimationFrame(animate);
    }

    rafId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      rendererRef.current = null;
      cameraRef.current = null;
      renderer.dispose();
      if (renderer.domElement.parentNode === host) host.removeChild(renderer.domElement);
    };
  }, [reducedMotion, stateRef]);

  const mins = Math.floor(hud.timeSec / 60);
  const secs = String(hud.timeSec % 60).padStart(2, '0');
  const chargePct = Math.round(hud.driftCharge * 100);

  return (
    <View style={[styles.wrap, { width, height }]} testID="paper-route-stage">
      <div ref={hostRef} style={{ width: '100%', height: '100%' }} />

      {/* Top-Left HUD: Clock, Hearts, Drift Turbo Bar */}
      <View pointerEvents="none" style={styles.hudTopLeft}>
        <View style={styles.hudCard}>
          <Copy style={styles.clockText}>{mins}:{secs}</Copy>
          <View style={styles.heartsRow}>
            {[0, 1].map((i) => (
              <Feather
                key={i}
                name="heart"
                size={15}
                color={i < hud.hearts ? hudTheme.heart : hudTheme.heartLost}
              />
            ))}
          </View>
          <Copy style={styles.scoreText}>{hud.score} p</Copy>
        </View>

        <View style={styles.driftCard}>
          <View style={styles.driftHead}>
            <Copy style={styles.driftLabel}>
              {hud.boostActive ? 'TURBO AKTİF!' : hud.driftCharge >= 0.78 ? 'BIRAK -> TURBO!' : 'DRİFT TURBO'}
            </Copy>
            <Copy style={styles.driftPct}>{hud.boostActive ? '100%' : `${chargePct}%`}</Copy>
          </View>
          <View style={styles.driftTrack}>
            <View
              style={[
                styles.driftFill,
                {
                  width: `${hud.boostActive ? 100 : chargePct}%`,
                  backgroundColor: hud.boostActive ? hudTheme.boost : hud.driftCharge >= 0.78 ? hudTheme.ready : hudTheme.charge,
                },
              ]}
            />
          </View>
        </View>
      </View>

      {/* Top-Right HUD: Bully-style Circular Minimap + Delivered Counter */}
      <View pointerEvents="none" style={styles.hudTopRight}>
        <View style={styles.minimapRing}>
          <canvas ref={minimapRef} aria-hidden="true" width={88} height={88} style={{ borderRadius: 44, display: 'block' }} />
        </View>
        <View style={styles.counterPill}>
          <Copy style={styles.counterText}>
            {hud.delivered} / {hud.totalMailboxes} gazete
          </Copy>
        </View>
        {hud.lockName && (
          <View style={styles.lockPill}>
            <Copy style={styles.lockText}>Hedef: {hud.lockName}</Copy>
          </View>
        )}
      </View>

      {/* Nearest Mailbox Direction Compass */}
      {hud.compassAngle !== undefined && (
        <View pointerEvents="none" style={styles.compassWrap}>
          <View style={[styles.compassArrow, { transform: [{ rotate: `${hud.compassAngle + Math.PI / 2}rad` }] }]}>
            <Feather name="arrow-up" size={17} color={hudTheme.ready} />
          </View>
        </View>
      )}

      {/* Projected 3D Score Popups */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {hud.popups.map((p) => (
          <Copy
            key={p.id}
            style={[
              styles.popup,
              {
                left: Math.max(20, Math.min(width - 140, p.left - 55)),
                top: Math.max(18, Math.min(height - 30, p.top - 16)),
                color: p.color,
                opacity: p.alpha,
              },
            ]}
          >
            {p.text}
          </Copy>
        ))}
      </View>
    </View>
  );
}

function drawMinimap(canvas: HTMLCanvasElement | null, state: RouteState) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const size = canvas.width;
  const r = size / 2;
  ctx.clearRect(0, 0, size, size);

  ctx.save();
  ctx.beginPath();
  ctx.arc(r, r, r - 2, 0, Math.PI * 2);
  ctx.clip();

  // Park grass base
  ctx.fillStyle = '#2C5C36';
  ctx.fillRect(0, 0, size, size);

  const sx = size / WORLD_W;
  const sz = size / WORLD_H;

  // Roads
  ctx.fillStyle = '#272D36';
  for (const road of roads) {
    ctx.fillRect((road.x - road.w / 2) * sx, (road.z - road.d / 2) * sz, road.w * sx, road.d * sz);
  }

  // Buildings
  ctx.fillStyle = '#53626E';
  for (const b of buildings) {
    ctx.fillRect((b.x - b.w / 2) * sx, (b.z - b.d / 2) * sz, b.w * sx, b.d * sz);
  }

  // Mailboxes
  for (const box of state.mailboxes) {
    ctx.beginPath();
    ctx.arc(box.x * sx, box.z * sz, box.delivered ? 2.4 : 3.8, 0, Math.PI * 2);
    ctx.fillStyle = box.delivered ? '#52D17C' : '#FFD052';
    ctx.fill();
  }

  // Cars
  ctx.fillStyle = '#FF5C5C';
  for (const car of state.cars) {
    ctx.fillRect(car.x * sx - 2, car.z * sz - 2, 4, 4);
  }

  // Player arrow
  ctx.save();
  ctx.translate(state.bike.x * sx, state.bike.z * sz);
  ctx.rotate(state.bike.angle);
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.lineTo(-4, -3.5);
  ctx.lineTo(-4, 3.5);
  ctx.closePath();
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = '#E84C22';
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

function buildNeighborhood(): THREE.Group {
  const g = new THREE.Group();

  // Sunlit grass ground
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(WORLD_W + 60, WORLD_H + 60),
    new THREE.MeshStandardMaterial({ color: '#78BC58', roughness: 0.92 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(WORLD_W / 2, 0, WORLD_H / 2);
  ground.receiveShadow = true;
  g.add(ground);

  // Subtle mowed grass lawn strips for neighborhood blocks
  const lawnMat = new THREE.MeshStandardMaterial({ color: '#6AAE4C', roughness: 0.95 });
  for (let x = 10; x < WORLD_W; x += 16) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(8, WORLD_H), lawnMat);
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(x, 0.01, WORLD_H / 2);
    strip.receiveShadow = true;
    g.add(strip);
  }

  // Concrete sidewalks bordering the 4 inner blocks and outer avenues
  const walkMat = new THREE.MeshStandardMaterial({ color: '#DBD6C8', roughness: 0.85 });
  const roadMat = new THREE.MeshStandardMaterial({ color: '#39414C', roughness: 0.82 });
  const lineMat = new THREE.MeshBasicMaterial({ color: '#F6D365' });

  for (const r of roads) {
    const walk = new THREE.Mesh(new THREE.BoxGeometry(r.w + 4.4, 0.16, r.d + 4.4), walkMat);
    walk.position.set(r.x, 0.04, r.z);
    walk.receiveShadow = true;
    g.add(walk);

    const asphalt = new THREE.Mesh(new THREE.BoxGeometry(r.w, 0.18, r.d), roadMat);
    asphalt.position.set(r.x, 0.06, r.z);
    asphalt.receiveShadow = true;
    g.add(asphalt);

    // Center dashed lane markings
    if (r.w > r.d) {
      for (let x = r.x - r.w / 2 + 5; x < r.x + r.w / 2 - 4; x += 7) {
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.35), lineMat);
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(x, 0.16, r.z);
        g.add(dash);
      }
    } else {
      for (let z = r.z - r.d / 2 + 5; z < r.z + r.d / 2 - 4; z += 7) {
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 3.4), lineMat);
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(r.x, 0.16, z);
        g.add(dash);
      }
    }
  }

  // Suburban 3D houses with gabled roofs, windows, and chimneys
  const winMat = new THREE.MeshStandardMaterial({ color: '#8AD0E6', roughness: 0.25, metalness: 0.1 });
  const doorMat = new THREE.MeshStandardMaterial({ color: '#6E4229', roughness: 0.7 });
  const chimMat = new THREE.MeshStandardMaterial({ color: '#A64D3B', roughness: 0.8 });

  for (const b of buildings) {
    const house = new THREE.Group();
    house.position.set(b.x, 0, b.z);

    const wallH = b.h * 0.68;
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(b.w, wallH, b.d),
      new THREE.MeshStandardMaterial({ color: b.wall, roughness: 0.85 }),
    );
    body.position.y = wallH / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    house.add(body);

    // Pitched 3D roof using 4-sided cone rotated 45 deg
    const roofH = b.h * 0.42;
    const roofRadius = Math.max(b.w, b.d) * 0.76;
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(roofRadius, roofH, 4),
      new THREE.MeshStandardMaterial({ color: b.roof, roughness: 0.75, flatShading: true }),
    );
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(b.w / Math.max(b.w, b.d), 1, b.d / Math.max(b.w, b.d));
    roof.position.y = wallH + roofH / 2 - 0.15;
    roof.castShadow = true;
    roof.receiveShadow = true;
    house.add(roof);

    const chim = new THREE.Mesh(new THREE.BoxGeometry(1.1, roofH * 0.85, 1.1), chimMat);
    chim.position.set(b.w * 0.22, wallH + roofH * 0.55, -b.d * 0.15);
    chim.castShadow = true;
    house.add(chim);

    // Front door & windows on both main faces
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.4, 0.25), doorMat);
    door.position.set(0, 1.2, b.d / 2 + 0.05);
    house.add(door);

    for (const wx of [-b.w * 0.28, b.w * 0.28]) {
      const winFront = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.4, 0.2), winMat);
      winFront.position.set(wx, wallH * 0.62, b.d / 2 + 0.05);
      house.add(winFront);

      const winBack = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.4, 0.2), winMat);
      winBack.position.set(wx, wallH * 0.62, -b.d / 2 - 0.05);
      house.add(winBack);
    }

    g.add(house);
  }

  // Stylized 3D low-poly trees
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#70492E', roughness: 0.9 });
  const leafMat1 = new THREE.MeshStandardMaterial({ color: '#3B8A49', roughness: 0.8, flatShading: true });
  const leafMat2 = new THREE.MeshStandardMaterial({ color: '#4DA55A', roughness: 0.8, flatShading: true });

  for (const t of trees) {
    const tree = new THREE.Group();
    tree.position.set(t.x, 0, t.z);
    tree.scale.setScalar(t.scale);

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.58, 2.6, 7), trunkMat);
    trunk.position.y = 1.3;
    trunk.castShadow = true;
    tree.add(trunk);

    const crown1 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.05, 0), leafMat1);
    crown1.position.y = 3.5;
    crown1.castShadow = true;
    tree.add(crown1);

    const crown2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45, 0), leafMat2);
    crown2.position.set(0.3, 4.9, -0.2);
    crown2.castShadow = true;
    tree.add(crown2);

    g.add(tree);
  }

  return g;
}

function buildMailboxMesh() {
  const group = new THREE.Group();

  const post = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 1.6, 0.32),
    new THREE.MeshStandardMaterial({ color: '#7D5333', roughness: 0.8 }),
  );
  post.position.y = 0.8;
  post.castShadow = true;
  group.add(post);

  const box = new THREE.Mesh(
    new THREE.BoxGeometry(0.85, 0.68, 1.15),
    new THREE.MeshStandardMaterial({ color: '#2F4D6E', roughness: 0.5, metalness: 0.2 }),
  );
  box.position.y = 1.85;
  box.castShadow = true;
  group.add(box);

  const roof = new THREE.Mesh(
    new THREE.CylinderGeometry(0.44, 0.44, 1.15, 10, 1, false, 0, Math.PI),
    new THREE.MeshStandardMaterial({ color: '#395E85', roughness: 0.45, metalness: 0.25 }),
  );
  roof.rotation.x = Math.PI / 2;
  roof.rotation.z = -Math.PI / 2;
  roof.position.y = 2.18;
  group.add(roof);

  const flag = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.72, 0.28),
    new THREE.MeshStandardMaterial({ color: '#E84C22', roughness: 0.4 }),
  );
  flag.position.set(0.46, 2.0, 0.15);
  group.add(flag);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.1, 1.5, 24),
    new THREE.MeshBasicMaterial({ color: '#FFD052', side: THREE.DoubleSide, transparent: true, opacity: 0.65 }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.12;
  group.add(ring);

  const beacon = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.55, 0),
    new THREE.MeshStandardMaterial({ color: '#FFD052', emissive: '#E8851A', emissiveIntensity: 0.45 }),
  );
  beacon.position.y = 3.2;
  group.add(beacon);

  return { group, flag, ring, beacon };
}

function buildCarMesh(color: string): THREE.Group {
  const g = new THREE.Group();

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(2.3, 1.1, 4.6),
    new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.15 }),
  );
  body.position.y = 0.85;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(1.95, 0.85, 2.35),
    new THREE.MeshStandardMaterial({ color: '#CBE9F5', roughness: 0.2, metalness: 0.1 }),
  );
  cabin.position.set(0, 1.75, -0.2);
  cabin.castShadow = true;
  g.add(cabin);

  const wheelMat = new THREE.MeshStandardMaterial({ color: '#1E2228', roughness: 0.85 });
  const wheelGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.35, 12);
  for (const [wx, wz] of [[-1.12, 1.35], [1.12, 1.35], [-1.12, -1.35], [1.12, -1.35]]) {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, 0.46, wz);
    w.castShadow = true;
    g.add(w);
  }

  const headMat = new THREE.MeshBasicMaterial({ color: '#FFF4AE' });
  for (const hx of [-0.72, 0.72]) {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.24, 0.12), headMat);
    h.position.set(hx, 0.85, 2.32);
    g.add(h);
  }

  return g;
}

function buildFallbackBikeAndRider() {
  const group = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: '#F5C43D', roughness: 0.45 });
  const tireMat = new THREE.MeshStandardMaterial({ color: '#21262D', roughness: 0.85 });
  const wheelGeo = new THREE.TorusGeometry(0.46, 0.1, 8, 18);

  const rearWheel = new THREE.Mesh(wheelGeo, tireMat);
  rearWheel.rotation.y = Math.PI / 2;
  rearWheel.position.set(0, 0.56, 0.85);
  rearWheel.castShadow = true;
  group.add(rearWheel);

  const handle = new THREE.Group();
  handle.position.set(0, 1.22, -0.68);
  const frontWheel = new THREE.Mesh(wheelGeo, tireMat);
  frontWheel.rotation.y = Math.PI / 2;
  frontWheel.position.set(0, -0.66, -0.15);
  frontWheel.castShadow = true;
  handle.add(frontWheel);

  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.1, 0.1), tireMat);
  bar.position.set(0, 0.15, 0);
  handle.add(bar);
  group.add(handle);

  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 1.55), frameMat);
  frame.position.set(0, 0.95, 0.08);
  frame.castShadow = true;
  group.add(frame);

  // Newspaper bag on rear rack
  const bag = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 0.42, 0.55),
    new THREE.MeshStandardMaterial({ color: '#B35D2E', roughness: 0.8 }),
  );
  bag.position.set(0, 1.15, 0.85);
  bag.castShadow = true;
  group.add(bag);

  // Rider torso + head + right throwing arm
  const torso = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.72, 0.36),
    new THREE.MeshStandardMaterial({ color: '#2A7EC9', roughness: 0.7 }),
  );
  torso.position.set(0, 1.56, 0.25);
  torso.rotation.x = 0.25;
  torso.castShadow = true;
  group.add(torso);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 12, 12),
    new THREE.MeshStandardMaterial({ color: '#F2A359', roughness: 0.7 }),
  );
  head.position.set(0, 2.15, 0.1);
  head.castShadow = true;
  group.add(head);

  const rightArm = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.55, 0.18),
    new THREE.MeshStandardMaterial({ color: '#2A7EC9', roughness: 0.7 }),
  );
  rightArm.position.set(0.36, 1.65, 0.15);
  group.add(rightArm);

  return { group, handle, frontWheel, rearWheel, rightArm };
}

function loadBikeAndJacob(
  onReady: (rig: {
    group: THREE.Group;
    handle?: THREE.Object3D;
    frontWheel?: THREE.Object3D;
    rearWheel?: THREE.Object3D;
    pedals?: THREE.Object3D;
    rightArm?: THREE.Object3D;
  }) => void,
) {
  const fbxLoader = new FBXLoader();
  const texLoader = new THREE.TextureLoader();

  const bikeColor = texLoader.load('/models/paper-route/bikes_basecolor.png');
  bikeColor.colorSpace = THREE.SRGBColorSpace;
  const bikeRough = texLoader.load('/models/paper-route/bikes_roughness.png');
  const bikeMetal = texLoader.load('/models/paper-route/bikes_metallic.png');
  const bikeNormalMap = texLoader.load('/models/paper-route/bikes_normal.png');

  const jacobBodyTex = texLoader.load('/models/paper-route/jacob_color.png');
  jacobBodyTex.colorSpace = THREE.SRGBColorSpace;
  const jacobPropsTex = texLoader.load('/models/paper-route/jacob_props.png');
  jacobPropsTex.colorSpace = THREE.SRGBColorSpace;

  Promise.all([
    fbxLoader.loadAsync('/models/paper-route/bikes.fbx'),
    fbxLoader.loadAsync('/models/paper-route/jacob.fbx'),
  ])
    .then(([bikesRoot, jacobRoot]) => {
      const rigGroup = new THREE.Group();

      // Isolate ONLY the BMX bike from bikes.fbx
      const bmxBody = bikesRoot.getObjectByName('BMX_Body');
      if (!bmxBody) return;
      for (const discard of ['Mountain_Bike_Body', 'Unicycle_Frame_and_Seat']) {
        const obj = bikesRoot.getObjectByName(discard);
        if (obj) obj.visible = false;
      }

      const bikeMat = new THREE.MeshStandardMaterial({
        map: bikeColor,
        roughnessMap: bikeRough,
        metalnessMap: bikeMetal,
        normalMap: bikeNormalMap,
        roughness: 0.65,
        metalness: 0.35,
      });

      const bikeNorm = new THREE.Group();
      bikeNorm.add(bmxBody);
      bmxBody.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          const m = o as THREE.Mesh;
          m.material = bikeMat;
          m.castShadow = true;
          m.receiveShadow = true;
        }
      });

      bikeNorm.updateMatrixWorld(true);
      const bikeBox = new THREE.Box3().setFromObject(bikeNorm);
      const bikeSize = bikeBox.getSize(new THREE.Vector3());
      const bikeCenter = bikeBox.getCenter(new THREE.Vector3());
      const bikeScale = 2.65 / (bikeSize.z || 1);

      bmxBody.position.x -= bikeCenter.x;
      bmxBody.position.z -= bikeCenter.z;
      bmxBody.position.y -= bikeBox.min.y;
      bikeNorm.scale.setScalar(bikeScale);
      rigGroup.add(bikeNorm);

      // Rear newspaper rack satchel on BMX
      const satchel = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.38, 0.52),
        new THREE.MeshStandardMaterial({ color: '#B35D2E', roughness: 0.8 }),
      );
      satchel.position.set(0, 1.05, 0.72);
      satchel.castShadow = true;
      rigGroup.add(satchel);

      // Clean up Jacob environment props & outline mesh, apply character textures
      const hideNames = new Set([
        'Rocks',
        'Ground',
        'Grass',
        'JacobMedieval-Claymore',
        'JacobOutline',
        'JacobMedieval-Pauldron',
      ]);
      const jacobBodyMat = new THREE.MeshStandardMaterial({ map: jacobBodyTex, roughness: 0.78 });
      const jacobPropsMat = new THREE.MeshStandardMaterial({ map: jacobPropsTex, roughness: 0.78 });

      jacobRoot.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          const mesh = o as THREE.Mesh;
          if (hideNames.has(mesh.name)) {
            mesh.visible = false;
            return;
          }
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          mesh.frustumCulled = false;
          mesh.material = mesh.name === 'Jacob' ? jacobBodyMat : jacobPropsMat;
        }
      });

      // Pose Jacob seated onto the BMX saddle and leaning toward handlebars
      const uLegL = jacobRoot.getObjectByName('DEF-ULEGL');
      const uLegR = jacobRoot.getObjectByName('DEF-ULEGR');
      const lLegL = jacobRoot.getObjectByName('DEF-LLEGL');
      const lLegR = jacobRoot.getObjectByName('DEF-LLEGR');
      const chest = jacobRoot.getObjectByName('DEF-CHEST');
      const uArmL = jacobRoot.getObjectByName('DEF-UARM_01L');
      const uArmR = jacobRoot.getObjectByName('DEF-UARM_01R');

      if (uLegL) uLegL.rotation.x += 0.95;
      if (uLegR) uLegR.rotation.x -= 0.85;
      if (lLegL) lLegL.rotation.z -= 0.7;
      if (lLegR) lLegR.rotation.z += 0.7;
      if (chest) chest.rotation.x += 0.25;
      if (uArmL) uArmL.rotation.x -= 0.75;
      if (uArmR) uArmR.rotation.x -= 0.75;

      const jacobWrap = new THREE.Group();
      jacobWrap.add(jacobRoot);
      jacobWrap.scale.setScalar(0.0086);
      // Jacob faces +Z in FBX -> rotate PI so he faces -Z along BMX forward
      jacobWrap.rotation.y = Math.PI;
      jacobWrap.position.set(0, 0.72, 0.34);
      rigGroup.add(jacobWrap);

      onReady({
        group: rigGroup,
        handle: bikesRoot.getObjectByName('BMX_Handle'),
        frontWheel: bikesRoot.getObjectByName('BMX_Front_Wheel'),
        rearWheel: bikesRoot.getObjectByName('BMX_Rear_Wheel'),
        pedals: bikesRoot.getObjectByName('BMX_Pedals'),
        rightArm: uArmR,
      });
    })
    .catch(() => {
      // Fallback procedural bike + rider remains active
    });
}

function syncSkids(state: RouteState, group: THREE.Group, pool: THREE.Mesh[], geo: THREE.PlaneGeometry) {
  while (pool.length < state.skids.length) {
    const m = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({ color: '#1F2329', transparent: true, opacity: 0.65, depthWrite: false }),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.17;
    group.add(m);
    pool.push(m);
  }
  for (let i = 0; i < pool.length; i++) {
    const mesh = pool[i];
    const skid = state.skids[i];
    if (!skid) {
      mesh.visible = false;
      continue;
    }
    mesh.visible = true;
    const dx = skid.x2 - skid.x1;
    const dz = skid.z2 - skid.z1;
    const len = Math.hypot(dx, dz) || 0.1;
    mesh.position.set((skid.x1 + skid.x2) / 2, 0.17, (skid.z1 + skid.z2) / 2);
    mesh.rotation.z = -Math.atan2(dx, dz);
    mesh.scale.set(1, len + 0.18, 1);
    const mat = mesh.material as THREE.MeshBasicMaterial;
    mat.color.set(skid.gold ? '#F5A623' : '#1E232A');
    mat.opacity = skid.alpha;
  }
}

function syncPapers(
  state: RouteState,
  group: THREE.Group,
  pool: { group: THREE.Group; roll: THREE.Mesh; shadow: THREE.Mesh }[],
) {
  while (pool.length < state.papers.length) {
    const pGroup = new THREE.Group();
    const roll = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 0.72, 10),
      new THREE.MeshStandardMaterial({ color: '#F7F3E3', roughness: 0.7 }),
    );
    roll.castShadow = true;
    pGroup.add(roll);

    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.32, 12),
      new THREE.MeshBasicMaterial({ color: '#11161C', transparent: true, opacity: 0.3 }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.18;
    group.add(pGroup);
    group.add(shadow);
    pool.push({ group: pGroup, roll, shadow });
  }
  for (let i = 0; i < pool.length; i++) {
    const entry = pool[i];
    const paper = state.papers[i];
    if (!paper) {
      entry.group.visible = false;
      entry.shadow.visible = false;
      continue;
    }
    entry.group.visible = true;
    entry.shadow.visible = true;
    entry.group.position.set(paper.x, paper.y, paper.z);
    entry.roll.rotation.set(paper.spin, paper.spin * 0.6, Math.PI / 2);
    entry.shadow.position.set(paper.x, 0.18, paper.z);
    const s = Math.max(0.45, 1 - paper.y * 0.08);
    entry.shadow.scale.setScalar(s);
  }
}

function syncParticles(state: RouteState, group: THREE.Group, pool: THREE.Mesh[], geo: THREE.BoxGeometry) {
  while (pool.length < state.particles.length) {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true }));
    group.add(m);
    pool.push(m);
  }
  for (let i = 0; i < pool.length; i++) {
    const mesh = pool[i];
    const p = state.particles[i];
    if (!p) {
      mesh.visible = false;
      continue;
    }
    mesh.visible = true;
    mesh.position.set(p.x, p.y, p.z);
    const ratio = p.life / p.maxLife;
    mesh.scale.setScalar(p.size * ratio);
    const mat = mesh.material as THREE.MeshBasicMaterial;
    mat.color.set(p.color);
    mat.opacity = Math.min(1, ratio * 1.2);
  }
}

const styles = StyleSheet.create({
  wrap: {
    position: 'relative',
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#1E3440',
    backgroundColor: '#9EDEF0',
  },
  fallback: {
    borderRadius: 18,
    backgroundColor: '#1B3A48',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  fallbackText: { color: '#FFFFFF', fontFamily: fonts.bold, fontSize: 16, textAlign: 'center' },
  hudTopLeft: { position: 'absolute', top: 10, left: 10, gap: 7 },
  hudCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(18, 28, 36, 0.84)',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  clockText: { color: '#FFFFFF', fontFamily: fonts.black, fontSize: 15, fontVariant: ['tabular-nums'] },
  heartsRow: { flexDirection: 'row', gap: 4, alignItems: 'center' },
  scoreText: { color: '#FFD052', fontFamily: fonts.black, fontSize: 14, fontVariant: ['tabular-nums'] },
  driftCard: {
    width: 174,
    backgroundColor: 'rgba(18, 28, 36, 0.84)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    gap: 4,
  },
  driftHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  driftLabel: { color: '#F6F4DB', fontFamily: fonts.black, fontSize: 11 },
  driftPct: { color: '#FFD052', fontFamily: fonts.black, fontSize: 11, fontVariant: ['tabular-nums'] },
  driftTrack: {
    height: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    overflow: 'hidden',
  },
  driftFill: { height: '100%', borderRadius: 999 },
  hudTopRight: { position: 'absolute', top: 10, right: 10, alignItems: 'flex-end', gap: 6 },
  minimapRing: {
    width: 92,
    height: 92,
    borderRadius: 46,
    padding: 2,
    backgroundColor: 'rgba(18, 28, 36, 0.9)',
    borderWidth: 2,
    borderColor: '#FFD052',
    alignItems: 'center',
    justifyContent: 'center',
  },
  counterPill: {
    backgroundColor: 'rgba(18, 28, 36, 0.86)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
  },
  counterText: { color: '#FFFFFF', fontFamily: fonts.black, fontSize: 13, fontVariant: ['tabular-nums'] },
  lockPill: {
    backgroundColor: 'rgba(232, 76, 34, 0.92)',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  lockText: { color: '#FFFFFF', fontFamily: fonts.extraBold, fontSize: 11 },
  compassWrap: { position: 'absolute', bottom: 12, right: 12 },
  compassArrow: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(18, 28, 36, 0.86)',
    borderWidth: 2,
    borderColor: '#FFD052',
    alignItems: 'center',
    justifyContent: 'center',
  },
  popup: {
    position: 'absolute',
    fontFamily: fonts.black,
    fontSize: 14,
    textShadowColor: 'rgba(0,0,0,0.85)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
});
