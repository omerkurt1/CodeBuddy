// Source for the local welcome animation. The runtime only loads the baked frames.
import * as T from './three.module.js';
const W = 720, H = 464;
const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H);
renderer.setClearColor(0x000000, 0);
const scene = new T.Scene();
const camera = new T.OrthographicCamera(-2.92, 2.92, 2.92 * H / W, -2.92 * H / W, 0.1, 40);
camera.position.set(0, 3.02, 13);
camera.lookAt(0, 1.46, 0);
scene.add(new T.HemisphereLight(0xfff3db, 0xbb9479, 2.2));
const sun = new T.DirectionalLight(0xffe2ae, 2.2);
sun.position.set(-4, 7, 5);
scene.add(sun);
const edge = new T.DirectionalLight(0xb2decf, 1.35);
edge.position.set(4, 2, -3);
scene.add(edge);
function make(geometry, material, parent = scene) {
  const mesh = new T.Mesh(geometry, material);
  parent.add(mesh);
  return mesh;
}
function clay(color) { return new T.MeshStandardMaterial({color, roughness: 0.86}); }
function oval(parent, x,y,z, a,b,c, material) {
  const obj = make(new T.SphereGeometry(1, 24, 16), material, parent);
  obj.position.set(x,y,z); obj.scale.set(a,b,c); return obj;
}
function canvasTexture(w,h,paint) {
  const c = document.createElement('canvas'); c.width=w;c.height=h;
  paint(c.getContext('2d'));
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; return tex;
}
const shade = canvasTexture(128,128,ctx=>{
  const g=ctx.createRadialGradient(64,64,0,64,64,64);
  g.addColorStop(0,'rgba(65,39,23,0.50)');g.addColorStop(0.45,'rgba(76,49,26,0.26)');g.addColorStop(1,'rgba(87,62,42,0)');
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
});
function shadow(x,z,w,h) {
  const m=make(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false}));
  m.position.set(x,0.012,z);m.rotation.x=-Math.PI/2;
}
shadow(-0.94,0.04,3.64,2.65);shadow(1.26,0,2.95,2.1);
const load = new T.TextureLoader();
const [fur, timber, keyArt] = await Promise.all(['kapibara.png','cark.png','komut-tusu.png'].map(n=>load.loadAsync('/'+n)));
for(const map of [fur,timber,keyArt]) map.colorSpace=T.SRGBColorSpace;
function printed(map) {
  return new T.MeshBasicMaterial({map,transparent:true,alphaTest:0.08,side:T.DoubleSide});
}
const wheelMount=new T.Group();scene.add(wheelMount);
wheelMount.position.set(1.46,0.99,-0.18);wheelMount.rotation.y=-0.43;
const wheel=new T.Group();wheelMount.add(wheel);
const grain=canvasTexture(256,128,ctx=>{
  ctx.fillStyle='#AD713D';ctx.fillRect(0,0,256,128);
  for(let i=0;i<110;i++){
    const y=i*1.19;
    ctx.strokeStyle=i%3?'rgba(82,40,15,0.24)':'rgba(255,207,134,0.43)';
    ctx.lineWidth=i%4===0?1.5:.6;ctx.beginPath();ctx.moveTo(0,y);
    ctx.bezierCurveTo(80,y+Math.sin(i)*8,160,y-Math.cos(i*.6)*7,256,y);ctx.stroke();
  }
});
const oak=new T.MeshStandardMaterial({map:grain,bumpMap:grain,bumpScale:.018,roughness:.84});
const copper=clay('#8C5732');
for(const z of [-0.22,0.22]){
  const face=make(new T.PlaneGeometry(1.89,1.89),printed(timber),wheel);
  face.position.z=z;
}
for(let i=0;i<8;i++){
  const angle=i*Math.PI/4+0.15;
  const blade=make(new T.BoxGeometry(0.24,0.067,0.44),oak,wheel);
  blade.position.set(-0.875*Math.sin(angle),0.875*Math.cos(angle),0); blade.rotation.z=angle;
}
const axle=make(new T.CylinderGeometry(0.102,0.102,0.97,24),copper,wheelMount);
axle.rotation.x=Math.PI/2;axle.position.z=-.29;
const post=make(new T.BoxGeometry(0.17,0.95,0.18),oak,wheelMount);
post.position.set(0,-0.47,-0.42);

const key=make(new T.PlaneGeometry(0.90,0.90,1,20),printed(keyArt));
const keyVertices=key.geometry.attributes.position;
const keyRest=keyVertices.array.slice();
key.position.set(0.59,0.51,0.45);
key.rotation.y=-0.14;
const capyGeometry=new T.PlaneGeometry(2.95,2.95,115,115);
const capy=make(capyGeometry,printed(fur));capy.frustumCulled=false;
capy.position.set(-0.97,1.46,0.51);
const positions=capyGeometry.attributes.position;
const original=positions.array.slice();
const uv=capyGeometry.attributes.uv;
const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);
const pulse=(a,b,c,d,t)=>smooth(a,b,t)*(1-smooth(c,d,t));
const area=(x,y,cx,cy,rx,ry)=>Math.exp(-((x-cx)**2/(rx*rx)+(y-cy)**2/(ry*ry)));
const dots = [];
const water=clay('#73C8BA');
const pool=oval(scene,1.54,0.005,0.10,1.12,0.034,0.68,clay('#599E95'));
const ripple=make(new T.TorusGeometry(0.54,.010,8,72,Math.PI*1.42),clay('#A0D7BE'));
ripple.rotation.x=-Math.PI/2;ripple.position.set(1.61,0.046,0.11);
for(let i=0;i<5;i++) dots.push(oval(scene,0,0,0,0.032,0.049,0.032,water));
const stones=[[-2.14,0.62,0.2],[-2.33,0.4,0.12],[2.17,0.40,0.15],[2.36,0.25,0.09]];
for(const [x,z,r] of stones){
  const pebble=oval(scene,x,r*0.42,z,r,r*0.52,r*0.80,clay('#A99B78'));
  pebble.rotation.z=x*0.1;shadow(x,z,3*r,2*r);
}
const reeds=clay('#46786B');
for(let i=0;i<4;i++){
  const leaf=oval(scene,2.34+i*0.036,0.18+i%2*.06,-0.24,.029,.22+i%2*.06,.019,reeds);
  leaf.rotation.z=-.38+i*.22;
}
function render(frame) {
  const t=frame/16;
  const prepare=pulse(0.05,.55,.62,1.02,t);
  const press=pulse(.66,1.02,1.14,1.58,t);
  const watch=pulse(1.22,1.74,2.9,3.56,t);
  const wave=pulse(2.73,3.17,3.68,4.32,t);
  const blink=pulse(.37,.45,.47,.58,t)+pulse(2.42,2.50,2.51,2.62,t);
  for(let k=0;k<positions.count;k++){
    const u=uv.getX(k), v=1-uv.getY(k);
    const x=original[k*3], y=original[k*3+1];
    const head=(1-smooth(.49,.66,v))*smooth(.2,.48,u)+area(u,v,.42,.26,.24,.23)*.36;
    const arm=smooth(.62,.84,u)*smooth(.50,.58,v)*(1-smooth(.70,.77,v));
    const lid=area(u,v,.553,.276,.066,.066)+area(u,v,.736,.214,.049,.052);
    const eyeY=(v<.24&&u>.67?.214:.276);
    const faceDepth=area(u,v,.57,.34,.36,.29)*.5+area(u,v,.74,.38,.22,.19)*.27;
    const headYaw=-.25*prepare+.30*watch-.31*wave;
    const dx=x-.05, dz=faceDepth-.20;
    const lookX=(dx*(Math.cos(headYaw)-1)+dz*Math.sin(headYaw))*head;
    const lift=.34*prepare-.14*press+(.46+.115*Math.sin((t-3.05)*12))*wave;
    const lean=head*(.12*prepare-.22*press+.105*watch+.08*wave);
    positions.setXYZ(k,x+lookX+head*.11*press+arm*(-.10*prepare+.075*press-.14*wave),
      y+lean+arm*lift+blink*lid*(v-eyeY)*2.95*.88,
      faceDepth+area(u,v,.32,.71,.31,.33)*.32+head*(-dx*Math.sin(headYaw))+arm*.15*wave);
  }
  positions.needsUpdate=true;
  for(let i=0;i<keyVertices.count;i++)
    keyVertices.setY(i,keyRest[i*3+1]-.09*press*smooth(-.05,.19,keyRest[i*3+1]));
  keyVertices.needsUpdate=true;
  // The first eighth turn is the stream's drift. The tap drives two full turns.
  const drift=smooth(0,.95,t)*.13;
  const spin=smooth(.97,3.95,t);
  wheel.rotation.z=-(drift+2*spin)*2*Math.PI;
  const wash=pulse(1,1.55,3.1,4.0,t)*Math.sin(t*7);
  ripple.scale.set(1.18+.13*wash,.69+.09*wash,1);
  pool.scale.y=.034+.004*wash;
  dots.forEach((drop,i)=>{
    const age=(t-1.16-i*.115)%1.07,phase=age/.65;
    drop.visible=t>1.16+i*.115&&t<3.60&&phase>=0&&phase<1;
    drop.position.set(1.97+phase*(.31+i*.038),.24+Math.sin(phase*Math.PI)*(.24+i*.019),.14+i*.025);
    drop.scale.setScalar(.034*(1-phase*.55));drop.scale.y*=1.6;
  });
  renderer.render(scene,camera);
  return renderer.domElement.toDataURL('image/png').split(',')[1];
}
window.renderFrame=render;
