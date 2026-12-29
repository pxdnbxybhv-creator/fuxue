#!/usr/bin/env node
// A fixed-camera laboratory render (SDR) with full scene occlusion. No camera fitting.
import{createServer}from'node:http';import{readFile,stat,writeFile,mkdir}from'node:fs/promises';import path from'node:path';import{fileURLToPath}from'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),spec=JSON.parse(await readFile(path.join(root,'tools/visual-scenarios.json'),'utf8'));
const out=path.resolve(process.argv[2]||'visual-output'),split=process.argv[3]||'dev',labels=(process.argv[4]||'scanned').split(',');
if(!['dev','holdout','all'].includes(split)||labels.some(x=>!['procedural','scanned'].includes(x)))throw Error('Usage: node tools/visual-capture.mjs <out> dev|holdout|all procedural,scanned');
const types={html:'text/html',js:'text/javascript',css:'text/css',json:'application/json',jpg:'image/jpeg',png:'image/png',webp:'image/webp',svg:'image/svg+xml',mp3:'audio/mpeg',woff2:'font/woff2'};
const server=createServer(async(q,r)=>{try{const u=new URL(q.url,'http://qa'),f=path.resolve(root,'.'+decodeURIComponent(u.pathname==='/'?'/index.html':u.pathname));if(!f.startsWith(root+path.sep)||!(await stat(f)).isFile())throw 404;r.writeHead(200,{'content-type':types[path.extname(f).slice(1)]||'application/octet-stream'});r.end(await readFile(f))}catch{r.writeHead(404);r.end()}});await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
try{
 const pw=await import(process.env.PLAYWRIGHT_MODULE||'playwright');browser=await pw.chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader','--use-gl=angle']});
 const p=await browser.newPage({viewport:{width:spec.viewport[0],height:spec.viewport[1]},deviceScaleFactor:1,reducedMotion:'reduce'});await p.goto('http://127.0.0.1:'+server.address().port+'/?inspect=1',{waitUntil:'domcontentloaded',timeout:120000});await p.waitForFunction(()=>window.__fuxue?.ready,null,{timeout:180000});
 await p.evaluate(()=>{__fuxue.engine.stop();__fuxue.engine.setQuality('low');__fuxue.engine.stop()});
 const views=spec.scenarios.filter(q=>split==='all'||q.split===split);const {scenarios,...protocol}=spec;
 for(const label of labels){
  const dir=path.join(out,label);await mkdir(dir,{recursive:true});await p.evaluate(l=>__fuxue.room.userData.setFloorQuality(l==='scanned'?'high':'low'),label);
  await p.waitForFunction(()=>{let ready=true;__fuxue.engine.scene.traverse(o=>{const m=o.material;if(!m)return;for(const a of Array.isArray(m)?m:[m])for(const k of ['map','normalMap','roughnessMap','bumpMap'])if(a[k]?.isTexture&&!a[k].isDataTexture&&!a[k].isRenderTargetTexture&&!a[k].image?.width)ready=false});return ready},null,{timeout:90000});
  for(const v of views){
   const frames=await p.evaluate(async({v,spec})=>{
    const T=await import('three'),{engine,room,arts}=__fuxue,c=engine.camera,r=engine.renderer,s=engine.scene;
    const env=engine.setEnvironment({hour:v.hour,weather:v.weather,season:v.season});room.userData.setEnvironment(env);arts.setLampIntensity(env.lampOn);
    c.fov=spec.fov;c.aspect=spec.viewport[0]/spec.viewport[1];c.position.set(...v.eye);c.lookAt(...v.target);c.updateProjectionMatrix();c.updateMatrixWorld(true);s.updateMatrixWorld(true);
    r.setPixelRatio(1);r.setSize(...spec.viewport,false);r.setRenderTarget(null);r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=spec.exposure;r.outputColorSpace=T.SRGBColorSpace;
    r.render(s,c);const image=r.domElement.toDataURL('image/png').split(',')[1];
    const black=new T.MeshBasicMaterial({color:0,side:T.DoubleSide}),white=new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide}),keep=[];
    const bg=s.background,fog=s.fog;s.background=new T.Color(0);s.fog=null;r.toneMapping=T.NoToneMapping;
    s.traverseVisible(o=>{if(!o.isMesh&&!o.isPoints&&!o.isLine)return;let id=o.userData.qaSurface;for(let a=o;a&&!id;a=a.parent)if(a.userData?.interact?.id===v.object)id=v.object;
     const orig=o.material;keep.push([o,orig,o.onBeforeRender,o.visible]);o.onBeforeRender=()=>{};
     if(o.isPoints||o.isLine||o.userData.ignorePick||o.userData.pickThrough||orig?.transparent&&orig.opacity<.08){o.visible=false;return}
     o.material=id===v.object?white:black;
    });
    r.render(s,c);const mask=r.domElement.toDataURL('image/png').split(',')[1];
    for(const [o,m,f,vis]of keep){o.material=m;o.onBeforeRender=f;o.visible=vis}s.fog=fog;s.background=bg;black.dispose();white.dispose();
    return {image,mask};
   },{v,spec});await writeFile(path.join(dir,v.id+'.png'),Buffer.from(frames.image,'base64'));await writeFile(path.join(dir,v.id+'.mask.png'),Buffer.from(frames.mask,'base64'));
  }
  await writeFile(path.join(dir,'manifest.json'),JSON.stringify({label,protocol,views},null,2));
 }
 console.log(JSON.stringify({views:views.length,variants:labels,out,protocol:spec.version}));
}finally{await browser?.close();await new Promise(r=>server.close(r))}
