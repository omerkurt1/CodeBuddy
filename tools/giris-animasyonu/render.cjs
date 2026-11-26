// From the project root, install the render-only dependencies in .impeccable/render-tools:
// npm install --prefix .impeccable/render-tools --no-save three@0.187.0 sharp@0.34.5
// Run node tools/giris-animasyonu/render.cjs --forest to rebuild the forest scene.
const fs=require('node:fs/promises');
const path=require('node:path');
const http=require('node:http');
const app=path.resolve(__dirname,'../..');
const local=path.join(app,'.impeccable/render-tools/node_modules');
const sharp=require(path.join(local,'sharp'));
const {chromium}=require(path.join(app,'node_modules/playwright'));
const assets=path.join(app,'assets');
const three=path.join(local,'three/build');
const forest=process.argv.includes('--forest');
const entry=forest?'orman.mjs':'sahne.mjs';
const sprites=forest?['orman-anne.webp','orman-yavru.webp']:['kapibara.png','cark.png','komut-tusu.png'];
const files={
 ['/'+entry]:path.join(__dirname,entry),
 '/three.module.js':path.join(three,'three.module.js'),
 '/three.core.js':path.join(three,'three.core.js'),
 ...Object.fromEntries(sprites.map(n=>['/'+n,path.join(assets,n)]))
};
async function main() {
 const server=http.createServer(async(req,res)=>{
   if(req.url==='/'){res.setHeader('Content-Type','text/html');return res.end('<script type="module" src="/'+entry+'"></script>');}
   if(!files[req.url]){res.statusCode=404;return res.end();}
   res.setHeader('Content-Type',req.url.endsWith('.png')?'image/png':req.url.endsWith('.webp')?'image/webp':'text/javascript');
   res.end(await fs.readFile(files[req.url]));
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 try{
   browser=await chromium.launch({channel:'chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
   const p=await browser.newPage();p.on('pageerror',console.error);
   await p.goto('http://127.0.0.1:'+server.address().port);
   await p.waitForFunction(()=>!!window.renderFrame);
   const width=720,height=forest?454:464, count=forest?135:73;
   const msPerFrame=forest?1000/30:62.5;
   const delays=Array.from({length:count},(_,i)=>Math.floor((i+1)*msPerFrame)-Math.floor(i*msPerFrame));
   const pixels=Buffer.alloc(width*height*4*count);
   for(let i=0;i<count;i++){
     const src=Buffer.from(await p.evaluate(frame=>window.renderFrame(frame),i),'base64');
     if(i===0)await sharp(src).webp({quality:93}).toFile(path.join(assets,forest?'orman-bekleyis.webp':'dere-ilk-kare.webp'));
     if(forest&&i===count-1)await sharp(src).webp({quality:93}).toFile(path.join(assets,'orman-kucak.webp'));
     if(process.argv.includes('--preview'))break;
     const frame=await sharp(src).ensureAlpha().raw().toBuffer();
     frame.copy(pixels,i*width*height*4);
   }
   if(!process.argv.includes('--preview')){
     const file=path.join(assets,forest?'orman-gecisi.webp':'dere-acilis.webp');
     await sharp(pixels,{raw:{width,height:height*count,pageHeight:height,channels:4}})
       .webp({quality:forest?81:87,alphaQuality:90,effort:4,minSize:true,loop:1,delay:delays}).toFile(file);
     const meta=await sharp(file,{animated:true}).metadata();
     // libwebp merges identical resting frames and carries their delay forward.
     const duration=meta.delay.reduce((sum,ms)=>sum+ms,0);
     if(meta.pages<2||duration!==Math.floor(count*msPerFrame)||meta.loop!==1)throw Error('Unexpected clip timing');
     console.log(meta.pages+' frames, '+duration+' ms, '+Math.round((await fs.stat(file)).size/1024)+' KiB');
   }
 }finally{await browser?.close();server.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
