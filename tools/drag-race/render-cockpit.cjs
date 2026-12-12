// Bake the supplied Grab3D cockpit and Kenney cars using the repo's Three.js and Chrome.
const fs = require('node:fs/promises');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const source = process.argv[2];
if (!source) throw new Error('Supply the folder containing the GLBs and Textures/colormap.png.');
const threeRoot = path.resolve(__dirname, '../../node_modules/three');
const output = path.resolve(__dirname, '../../assets/drag-race');
const sources = new Set([
  'gear-shift.glb', 'car-pedals.glb', 'kenney-sedan-sports.glb', 'kenney-race.glb',
  'kenney-race-future.glb', 'Textures/colormap.png',
]);

const server = http.createServer(async (request, response) => {
  const name = new URL(request.url, 'http://localhost').pathname.slice(1);
  const allowedModule = /^(build|examples\/jsm)\/[a-zA-Z0-9.\/_-]+\.js$/.test(name) && !name.includes('..');
  try {
    if (!name) {
      response.setHeader('Content-Type', 'text/html');
      return response.end('<script type="importmap">{"imports":{"three":"/build/three.module.js"}}</script>');
    }
    if (!sources.has(name) && !allowedModule) {
      response.writeHead(404);
      return response.end();
    }
    response.setHeader('Content-Type', allowedModule ? 'text/javascript' : name.endsWith('.png') ? 'image/png' : 'model/gltf-binary');
    response.end(await fs.readFile(path.join(allowedModule ? threeRoot : source, name)));
  } catch {
    response.writeHead(404);
    response.end();
  }
});

async function main() {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  let browser;
  try {
    browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    const page = await browser.newPage();
    await page.goto('http://127.0.0.1:' + server.address().port);
    const sprites = await page.evaluate(async () => {
      const THREE = await import('/build/three.module.js');
      const { GLTFLoader } = await import('/examples/jsm/loaders/GLTFLoader.js');
      const loader = new GLTFLoader();
      const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
      renderer.setClearColor(0, 0);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.03;
      const scene = new THREE.Scene();
      scene.add(new THREE.HemisphereLight(0xf1f6ff, 0x817563, 1.85));
      for (const [color, strength, x, y, z] of [
        [0xffe4c9, 2.8, -4, 6, 5], [0xa0ccff, 1.9, 4, 5, -3], [0xffffff, 1.25, 4, 3, 6],
      ]) {
        const light = new THREE.DirectionalLight(color, strength);
        light.position.set(x, y, z);
        scene.add(light);
      }
      const result = {};

      async function capture(asset, width, height, angle, view, moving, poses) {
        const model = (await loader.loadAsync('/' + asset + '.glb')).scene;
        scene.add(model);
        model.rotation.y = angle;
        const controlledPart = moving?.(model);
        const initialRotation = controlledPart?.rotation.x ?? 0;
        const box = new THREE.Box3().setFromObject(model, true);
        const center = box.getCenter(new THREE.Vector3());
        const dimensions = box.getSize(new THREE.Vector3());
        const vertical = Math.max(dimensions.x * height / width, dimensions.y, dimensions.z * .66) * 1.48;
        const horizontal = vertical * width / height;
        const camera = new THREE.OrthographicCamera(-horizontal / 2, horizontal / 2, vertical / 2, -vertical / 2, .001, 100);
        camera.position.copy(center).add(new THREE.Vector3(...view).normalize().multiplyScalar(dimensions.length() * 3));
        camera.lookAt(center);
        renderer.setSize(width, height);
        const frames = poses.map(([name, tilt]) => {
          if (controlledPart) controlledPart.rotation.x = initialRotation + tilt * Math.PI / 180;
          renderer.render(scene, camera);
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const context = canvas.getContext('2d', { willReadFrequently: true });
          context.drawImage(renderer.domElement, 0, 0);
          return [name, canvas, context.getImageData(0, 0, width, height).data];
        });
        // Crop to the union of all poses so changing sprite never moves its anchor.
        let left = width, top = height, right = 0, bottom = 0;
        for (const [, , pixels] of frames) {
          for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
              if (pixels[(y * width + x) * 4 + 3] === 0) continue;
              left = Math.min(left, x);
              top = Math.min(top, y);
              right = Math.max(right, x);
              bottom = Math.max(bottom, y);
            }
          }
        }
        if (right <= left || bottom <= top) throw new Error('Empty model: ' + asset);
        const cropped = document.createElement('canvas');
        cropped.width = right - left + 1;
        cropped.height = bottom - top + 1;
        const ctx = cropped.getContext('2d');
        for (const [name, canvas] of frames) {
          ctx.clearRect(0, 0, cropped.width, cropped.height);
          ctx.drawImage(canvas, -left, -top);
          result[name] = cropped.toDataURL('image/webp', .95).split(',')[1];
        }
        scene.remove(model);
      }

      for (const [name, asset] of [
        ['sedan', 'kenney-sedan-sports'], ['formula', 'kenney-race'], ['future', 'kenney-race-future'],
      ]) {
        await capture(asset, 1480, 682, Math.PI / 2, [1.8, 3.35, 13], null, [[name, 0]]);
      }

      await capture('car-pedals', 500, 610, 0, [.25, .43, 1], (model) => {
        const pedal = model.getObjectByName('car-pedals_pedal_r');
        pedal.parent.children.filter((child) => child !== pedal).forEach((child) => child.removeFromParent());
        return pedal;
      }, [['pedal-rest', 0], ['pedal-pressed', 27]]);
      await capture('gear-shift', 528, 590, 0, [.37, .67, 1],
        (model) => model.getObjectByName('gear-shift_lever'),
        [['shift-rest', 0], ['shift-up', -12], ['shift-down', 12]]);

      return result;
    });
    for (const [name, data] of Object.entries(sprites)) {
      await fs.writeFile(path.join(output, name + '.webp'), Buffer.from(data, 'base64'));
      console.log(name);
    }
  } finally {
    await browser?.close();
    server.close();
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
