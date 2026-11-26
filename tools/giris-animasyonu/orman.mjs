import * as T from './three.module.js';

const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
renderer.setSize(720, 454);
const scene = new T.Scene();
// Projection coordinates use the original forest image as their reference.
const camera = new T.OrthographicCamera(0.185, 0.99, -0.19, -0.95, 0.1, 10);
camera.position.z = 4;
const textures = new T.TextureLoader();
const [motherImage, pupImage] = await Promise.all(
  ['orman-anne.webp', 'orman-yavru.webp'].map(name => textures.loadAsync('/' + name)),
);
for (const tex of [motherImage, pupImage]) tex.colorSpace = T.SRGBColorSpace;

function sprite(texture, order) {
  const geometry = new T.PlaneGeometry(1, 1, 72, 72);
  const material = new T.MeshBasicMaterial({
    map: texture, transparent: true, depthTest: false, depthWrite: false, side: T.DoubleSide,
  });
  const character = new T.Mesh(geometry, material);
  character.frustumCulled = false;
  character.renderOrder = order;
  scene.add(character);
  return character;
}

function armTexture(image) {
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext('2d');
  ctx.scale(canvas.width, canvas.height);
  ctx.beginPath();
  ctx.ellipse(0.47, 0.568, 0.114, 0.062, -0.39, 0, 2 * Math.PI);
  ctx.clip();
  ctx.drawImage(image, 0, 0, 1, 1);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

const mother = sprite(motherImage, 1);
const pup = sprite(pupImage, 2);
const nearerPaw = sprite(armTexture(motherImage.image), 3);

const shadowCanvas = document.createElement('canvas');
shadowCanvas.width = shadowCanvas.height = 128;
const c = shadowCanvas.getContext('2d');
const gradient = c.createRadialGradient(64, 64, 0, 64, 64, 64);
gradient.addColorStop(0, 'rgba(61,38,20,.47)');
gradient.addColorStop(0.56, 'rgba(71,48,24,.22)');
gradient.addColorStop(1, 'rgba(71,48,24,0)');
c.fillStyle = gradient;
c.fillRect(0, 0, 128, 128);
const shadowTexture = new T.CanvasTexture(shadowCanvas);
shadowTexture.colorSpace = T.SRGBColorSpace;
const makeShadow = () => {
  const mesh = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({
    map: shadowTexture, transparent: true, depthTest: false, depthWrite: false,
  }));
  mesh.renderOrder = 0;
  scene.add(mesh);
  return mesh;
};
const motherShadow = makeShadow();
motherShadow.position.set(0.868, -0.663, 0);
motherShadow.scale.set(0.207, 0.052, 1);
const pupShadow = makeShadow();

const steps = [
  [0.267, 0.860], [0.355, 0.754], [0.489, 0.717],
  [0.609, 0.682], [0.736, 0.642], [0.849, 0.571],
];
const beats = [0.18, 0.85, 1.38, 1.90, 2.44, 3.10];
const smooth = (a, b, x) => T.MathUtils.smoothstep(x, a, b);
const mix = T.MathUtils.lerp;
const bump = (a, b, c, d, time) => smooth(a, b, time) * (1 - smooth(c, d, time));
const gaussian = (x, y, a, b, rx, ry) => Math.exp(-(((x-a)/rx)**2 + ((y-b)/ry)**2));

function update(mesh, point) {
  const { attributes } = mesh.geometry;
  for (let i = 0; i < attributes.position.count; i++) {
    const u = attributes.uv.getX(i);
    const v = 1 - attributes.uv.getY(i);
    const [x, y] = point(u, v);
    attributes.position.setXYZ(i, x, -y, 0);
  }
  attributes.position.needsUpdate = true;
}

function renderFrame(frame) {
  const time = frame / 30;
  const stage = Math.min(4, beats.slice(1, -1).filter(end => time >= end).length);
  const elapsed = time - beats[stage];
  const duration = beats[stage + 1] - beats[stage];
  const leap = T.MathUtils.clamp((elapsed - 0.13) / (duration - 0.13), 0, 1);
  const arcHeight = 4 * leap * (1 - leap);
  const isFinalLeap = stage === 4;
  const groundX = mix(steps[stage][0], steps[stage + 1][0], leap);
  const groundY = mix(steps[stage][1], steps[stage + 1][1], leap);
  const touchdown = bump(0, 0.033, 0.047, 0.10, elapsed);
  const crouch = bump(0.033, 0.103, 0.11, 0.158, elapsed);
  const push = bump(0.099, 0.151, 0.185, 0.248, elapsed);
  const tuck = bump(0.10, 0.40, 0.57, 0.85, leap);
  const reach = bump(0.56, 0.78, 0.93, 1, leap);
  const rearPush = bump(0, 0.075, 0.17, 0.40, leap);
  const close = smooth(2.99, 3.68, time);
  const snuggle = bump(3.49, 3.78, 4.09, 4.46, time);
  const lean = bump(2.49, 2.96, 3.30, 3.86, time);
  const rebound = bump(3.08, 3.20, 3.27, 3.44, time);
  const blink = bump(0.15, 0.21, 0.23, 0.31, time) + bump(3.30, 3.45, 4.32, 4.6, time);

  const paws = (u, v) => {
    const body = smooth(0.04, 0.76, v) * (1 - smooth(0.80, 0.99, v));
    const head = (1 - smooth(0.28, 0.47, v)) * smooth(0.15, 0.33, u);
    const far = (1 - smooth(0.1, 0.63, u)) * bump(0.34, 0.403, 0.53, 0.65, v);
    const near = gaussian(u, v, 0.45, 0.55, 0.19, 0.082);
    const eyelid = gaussian(u, v, 0.566, 0.19, 0.067, 0.055);
    return [
      0.725 + 0.25 * (u - 0.075 * head * lean - 0.037 * head * snuggle
        + far * (0.22 * close - 0.034 * lean) - near * 0.054 * close - 0.023 * body * rebound),
      0.259 + 0.405 * (v + 0.052 * head * lean + 0.091 * head * snuggle
        + far * (0.14 * close - 0.031 * lean) + near * (0.22 * close - 0.048 * lean)
        + 0.027 * body * rebound - (v - 0.19) * eyelid * 0.80 * blink),
    ];
  };
  update(mother, paws);
  nearerPaw.visible = close > 0;
  if (nearerPaw.visible) {
    nearerPaw.material.opacity = smooth(0, 0.26, close);
    update(nearerPaw, paws);
  }

  const footX = groundX + 0.009 * close;
  const footY = groundY - arcHeight * (isFinalLeap ? 0.112 : 0.074) - 0.012 * close + 0.007 * snuggle;
  const pitch = -0.33 * Math.sin(2 * Math.PI * leap) + 0.09 * touchdown
    - 0.52 * smooth(0.30, 0.99, leap) * Number(isFinalLeap);
  const compression = Math.max(touchdown, crouch);
  const scaleY = 1 - 0.15 * compression + 0.08 * push;
  const scaleX = 1 + 0.10 * push + 0.035 * reach;

  function bendLeg(u, v, jointX, jointY, bend, weight) {
    const dx = u - jointX;
    const dy = v - jointY;
    return [weight * (dx * (Math.cos(bend) - 1) - dy * Math.sin(bend)),
      weight * (dx * Math.sin(bend) + dy * (Math.cos(bend) - 1))];
  }

  update(pup, (u, v) => {
    const belowChest = smooth(0.65, 0.88, v);
    const front = smooth(0.34, 0.56, u);
    const frontBend = 0.92 * tuck - 0.54 * reach - 0.31 * push - 0.30 * close;
    const rearBend = -0.70 * tuck + 0.58 * rearPush - 0.15 * compression;
    const [frontX, frontY] = bendLeg(u, v, 0.60, 0.735, frontBend, belowChest * front);
    const [rearX, rearY] = bendLeg(u, v, 0.23, 0.73, rearBend, belowChest * (1 - front));
    const head = gaussian(u, v, 0.76, 0.31, 0.30, 0.29);
    const x = (u - 0.5 + frontX + rearX + 0.037 * head * reach) * scaleX * 0.118;
    const y = (v - 1 + frontY + rearY - 0.11 * tuck * belowChest - 0.10 * front * belowChest * close
      + 0.075 * head * (reach - push)) * scaleY * 0.139;
    // Rotate in physical image space so the projection does not shear the torso.
    return [
      footX + x * Math.cos(pitch) - y * Math.sin(pitch) / 1.5,
      footY + x * Math.sin(pitch) * 1.5 + y * Math.cos(pitch),
    ];
  });
  pupShadow.position.set(groundX, -groundY - 0.004, 0);
  pupShadow.scale.set(0.114 - 0.032 * arcHeight, 0.025 - 0.012 * arcHeight, 1);
  pupShadow.material.opacity = (1 - 0.65 * arcHeight) * (1 - smooth(0.62, 0.99, leap) * Number(isFinalLeap));

  renderer.render(scene, camera);
  return renderer.domElement.toDataURL('image/png').split(',')[1];
}
window.renderFrame = renderFrame;
