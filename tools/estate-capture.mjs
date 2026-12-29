// Browser integration: real web page + ray picked bed, registered surfaces, shared farm/cooking/day state, save restoration.
import {createServer} from 'node:http';import {readFile,stat,mkdir,writeFile} from 'node:fs/promises';import path from 'node:path';import {fileURLToPath}from'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),out=path.resolve(process.argv[2]||'test-output'),screens=!!process.env.CAPTURE,phone=process.argv[3]!=='desktop',vp=phone?{width:1210,height:834}:{width:1366,height:856};
const mime={html:'text/html',js:'text/javascript',css:'text/css',json:'application/json',jpg:'image/jpeg',webp:'image/webp',woff2:'font/woff2',svg:'image/svg+xml',ogg:'audio/ogg'};
const server=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://qa');let p=path.resolve(root,'.'+u.pathname.replace(/^\/fuxue/,'/'));if(p!==root&&!p.startsWith(root+'/'))throw Error();if((await stat(p)).isDirectory())p=path.join(p,'index.html');res.writeHead(200,{'content-type':mime[path.extname(p).slice(1)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});await new Promise(r=>server.listen(0,'127.0.0.1',r));
const launch=await import(process.env.PLAYWRIGHT_MODULE||'playwright');let browser,p,cdp;const findings={checks:[],errors:[],http:[],diagnostics:{},shots:[]},mode=phone?'ipad':'desktop',url='http://127.0.0.1:'+server.address().port+'/fuxue/?inspect=1';
async function checkpoint(n,v){findings.checks.push({name:n,pass:!!v});console.log(n,!!v);await writeFile(path.join(out,mode+'-progress.json'),JSON.stringify(findings));if(!v)throw Error(n)}
const wait=(f,arg,ms=180000)=>p.waitForFunction(f,arg,{timeout:ms,polling:100});
async function frame(){await p.evaluate(()=>{const e=__fuxue.engine;e.start();e.invalidate(true)});await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await p.evaluate(()=>__fuxue.engine.stop())}
async function shoot(name){if(!screens)return;await frame();const q=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:91,fromSurface:true});await writeFile(path.join(out,mode+'-'+name+'.jpg'),Buffer.from(q.data,'base64'));findings.shots.push(name)}
const tapScreen=async x=>{if(!x)throw Error('No real visible world hit');phone?await p.touchscreen.tap(...x):await p.mouse.click(...x)};
const tap=async sel=>{const el=p.locator(sel).first();await el.scrollIntoViewIfNeeded();await (phone?el.tap({timeout:30000}):el.click({timeout:30000}))};
async function pose(key){await p.evaluate(k=>{const f=__fuxue,v=f.presets[k];f.engine.goTo(v.position,v.target,0);f.engine.scene.updateMatrixWorld(true);f.engine.camera.updateMatrixWorld(true);},key)}
async function findMeta(type,id){
return p.evaluate(async ([type,id])=>{const f=__fuxue,T=await import('three'),cam=f.engine.camera,scene=f.engine.scene,el=f.engine.renderer.domElement,bb=el.getBoundingClientRect(),r=new T.Raycaster();scene.updateMatrixWorld(true);cam.updateMatrixWorld(true);
const meshes=[],refs=[];const meta=o=>{for(let n=o;n;n=n.parent){if(n.userData.interact)return n.userData.interact}return null};scene.traverseVisible(o=>{if(!o.isMesh||o.userData.ignorePick||o.userData.pickThrough)return;meshes.push(o);const m=meta(o);if(m?.type===type&&m?.id===id)refs.push(o)});
const pts=[];for(const ref of refs){const box=new T.Box3().setFromObject(ref);if(!box.isEmpty()){const c=box.getCenter(new T.Vector3());pts.push(c);for(const a of [-.32,0,.32])for(const b of [-.32,.32])pts.push(c.clone().add(new T.Vector3((box.max.x-box.min.x)*a,0,(box.max.z-box.min.z)*b)))}}
for(const pt of pts.slice(0,420)){const v=pt.clone().project(cam);if(!Number.isFinite(v.x)||Math.abs(v.x)>.94||Math.abs(v.y)>.9||v.z>1||v.z< -1)continue;r.setFromCamera(v,cam);const h=r.intersectObjects(meshes,false).find(h=>!(h.object.material?.transparent&&h.object.material.opacity<.7));const m=meta(h?.object);if(m?.type===type&&m.id===id)return [bb.x+(v.x+1)*bb.width/2,bb.y+(1-v.y)*bb.height/2]}return null;
},[type,id])}
async function boot(){await p.goto(url,{waitUntil:'domcontentloaded',timeout:240000});await wait(()=>window.__fuxue?.ready||window.__fuxue?.fallback,null,240000);const boot=await p.evaluate(()=>({ok:__fuxue.ready,errors:__fuxue.errors,issues:__fuxue.issues,diag:__fuxue.engine?.getDiagnostics?.(),farm:__fuxue.farm?.assetErrors,actual:__fuxue.world?.geometry?.actual3D}));findings.diagnostics=boot;await checkpoint('paged-path build loads complete real 3D estate, private room and all five animal meshes',boot.ok&&boot.actual&&!boot.errors.length&&!boot.issues.length&&!boot.farm.length);await p.evaluate(()=>__fuxue.engine.stop());}
try{
 await mkdir(out,{recursive:true});browser=await launch.chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--use-gl=angle','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const W=+(process.env.WIDTH||760),H=+(process.env.HEIGHT||520),q=process.env.QUALITY||'high';
 p=await browser.newPage({viewport:{width:W,height:H},isMobile:true,hasTouch:true,reducedMotion:'reduce',deviceScaleFactor:1});p.setDefaultTimeout(180000);await p.addInitScript(v=>localStorage.setItem('fuxue.quality',v),q);cdp=await p.context().newCDPSession(p);p.on('pageerror',e=>findings.errors.push(e.message));p.on('response',r=>{if(r.status()>=400)findings.http.push([r.status(),r.url()])});
 await boot();await p.waitForTimeout(650);
 await p.evaluate(()=>{__fuxue.studio.setClockMode?.('manual');__fuxue.studio.setImmersive(true)});
 const configs=[
  {id:'tea-desk-dusk',key:'studySide',season:'autumn',hour:17.4,nightMode:'lamps',group:'dev'},
  {id:'tea-desk-day',key:'studySide',season:'autumn',hour:16.13,group:'dev'},
  {id:'entry-spring',key:'room',season:'spring',hour:16.7,group:'dev'},
  {id:'entry-autumn',key:'room',season:'autumn',hour:16.15,group:'dev'},
  {id:'bedroom-autumn',key:'bedroom',season:'autumn',hour:16.15,group:'dev'},
  {id:'bedroom-spring',key:'bedroom',season:'spring',hour:16.7,group:'dev'},
  {id:'bedroom-lamps',key:'bedroom',season:'autumn',hour:17.8,nightMode:'lamps',group:'dev'},
  {id:'bedroom-candle-off',key:'bedroom',season:'autumn',hour:21.5,lit:false,group:'dev'},
  {id:'bedroom-candle-on',key:'bedroom',season:'autumn',hour:21.5,lit:true,group:'dev'},
  {id:'reading-holdout-off',key:'privateDesk',season:'winter',hour:22.2,lit:false,group:'holdout'},
  {id:'reading-holdout-on',key:'privateDesk',season:'winter',hour:22.2,lit:true,group:'holdout'},
  {id:'bridge-holdout',key:'bridge',season:'spring',hour:9.5,group:'holdout'}
 ];
 const use=process.env.VIEWS?.split(',');const cases=use?configs.filter(c=>use.includes(c.id)):configs;
 for(const c of cases){await p.evaluate(async c=>{
  const f=__fuxue, e=f.engine,pose=c.key==='studySide'?{position:[8.25,1.48,-.45],target:[6.5,1.03,1.03]}:c.key==='bedroom'?f.world.landmarks.bedroom:f.presets[c.key];
  e.goTo(pose.position,pose.target,0);f.studio.setEnvironment({hour:c.hour,season:c.season,weather:'clear',nightMode:c.nightMode||'candle'},false);await new Promise(r=>requestAnimationFrame(r));if(c.lit!==undefined)e.candle.setLit(c.lit);
  },c);
 await frame();await frame();const data=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:94,fromSurface:true});await writeFile(path.join(out,c.id+'.jpg'),Buffer.from(data.data,'base64'));const d=await p.evaluate(()=>__fuxue.engine.getDiagnostics()); findings.shots.push({...c,environment:d.environment,msaa:d.msaa,shadows:d.shadows,triangles:d.triangles});await writeFile(path.join(out,'protocol.json'),JSON.stringify({width:W,height:H,quality:q,fov:49,shots:findings.shots},null,2));console.log(c.id,d.msaa,d.drawCalls)
 }
 findings.ok=!findings.errors.length&&!findings.http.length;
}catch(e){findings.ok=false;findings.error=String(e?.stack||e);console.error(e);process.exitCode=1}
finally{await writeFile(path.join(out,'estate-qa.json'),JSON.stringify(findings,null,2));await browser?.close();await new Promise(r=>server.close(r))}
