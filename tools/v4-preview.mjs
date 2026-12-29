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
async function pose(key){await p.evaluate(k=>{const f=__fuxue,v=f.presets[k];f.engine.goTo(v.position,v.target,0);f.world.update?.(.016,f.engine.camera);f.engine.scene.updateMatrixWorld(true);f.engine.camera.updateMatrixWorld(true);},key)}
async function findMeta(type,id){
return p.evaluate(async ([type,id])=>{const f=__fuxue,T=await import('three'),cam=f.engine.camera,scene=f.engine.scene,el=f.engine.renderer.domElement,bb=el.getBoundingClientRect(),r=new T.Raycaster();scene.updateMatrixWorld(true);cam.updateMatrixWorld(true);
const meshes=[],refs=[];const meta=o=>{for(let n=o;n;n=n.parent){if(n.userData.interact)return n.userData.interact}return null};scene.traverseVisible(o=>{if(!o.isMesh||o.userData.ignorePick||o.userData.pickThrough)return;meshes.push(o);const m=meta(o);if(m?.type===type&&m?.id===id)refs.push(o)});
const pts=[];for(const ref of refs){const box=new T.Box3().setFromObject(ref);if(!box.isEmpty()){const c=box.getCenter(new T.Vector3());pts.push(c);const attr=ref.geometry?.attributes?.position,index=ref.geometry?.index;if(attr){const N=index?.count||attr.count,step=Math.max(3,Math.floor(N/150/3)*3);for(let i=0;i+2<N;i+=step){const q=new T.Vector3(),t=new T.Vector3();for(let j=0;j<3;j++)q.add(t.fromBufferAttribute(attr,index?.getX(i+j)??i+j));q.multiplyScalar(1/3).applyMatrix4(ref.matrixWorld);pts.push(q)}}for(const a of [-.32,0,.32])for(const b of [-.32,.32])pts.push(c.clone().add(new T.Vector3((box.max.x-box.min.x)*a,0,(box.max.z-box.min.z)*b)))}}
for(const pt of pts.slice(0,420)){const v=pt.clone().project(cam);if(!Number.isFinite(v.x)||Math.abs(v.x)>.94||Math.abs(v.y)>.9||v.z>1||v.z< -1)continue;r.setFromCamera(v,cam);const h=r.intersectObjects(meshes,false).find(h=>h.object.material?.visible!==false&&!(h.object.material?.transparent&&h.object.material.opacity<.07));const m=meta(h?.object);if(m?.type===type&&m.id===id)return [bb.x+(v.x+1)*bb.width/2,bb.y+(1-v.y)*bb.height/2]}return null;
},[type,id])}
async function boot(){await p.goto(url,{waitUntil:'domcontentloaded',timeout:240000});await wait(()=>window.__fuxue?.ready||window.__fuxue?.fallback,null,240000);const boot=await p.evaluate(()=>({ok:__fuxue.ready,errors:__fuxue.errors,issues:__fuxue.issues,diag:__fuxue.engine?.getDiagnostics?.(),farm:__fuxue.farm?.assetErrors,actual:__fuxue.world?.geometry?.actual3D}));findings.diagnostics=boot;await checkpoint('paged-path build loads complete real 3D estate, private room and all five animal meshes',boot.ok&&boot.actual&&!boot.errors.length&&!boot.issues.length&&!boot.farm.length);await p.evaluate(()=>__fuxue.engine.stop());}
try{
 await mkdir(out,{recursive:true});browser=await launch.chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=angle','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const q=process.env.QUALITY||'high',width=+(process.env.WIDTH||780),height=+(process.env.HEIGHT||530);
 p=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,reducedMotion:'reduce',deviceScaleFactor:1});p.setDefaultTimeout(120000);
 await p.addInitScript(q=>{localStorage.setItem('fuxue.quality',q);localStorage.setItem('fuxue.season.v4',JSON.stringify({mode:'manual',manual:{hour:11.4,season:'spring'},weather:'clear',nightMode:'candle'}))},q);cdp=await p.context().newCDPSession(p);
 p.on('pageerror',e=>findings.errors.push(e.message));p.on('response',r=>{if(r.status()>=400)findings.http.push([r.status(),r.url()])});
 await boot();await p.waitForTimeout(700);
 const shot=async name=>{const data=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:93,fromSurface:true});await writeFile(path.join(out,name+'.jpg'),Buffer.from(data.data,'base64'));findings.shots.push(name)};
 if(!process.env.UI_ONLY){
   await pose('bridge');await p.evaluate(()=>__fuxue.studio.setImmersive(true));await frame();await frame();await shot('bridge-clear');
   const t1=await p.evaluate(()=>__fuxue.world.river.getDiagnostics());
   await p.waitForTimeout(1400);await frame();const t2=await p.evaluate(()=>__fuxue.world.river.getDiagnostics());await shot('bridge-flow-later');
   findings.flow={before:t1,after:t2,active:t2.phase>t1.phase};await checkpoint('clear river advances physical flow time under a fixed camera',findings.flow.active);
   await pose('river');await frame();await shot('bank-clear');await p.evaluate(()=>__fuxue.studio.setImmersive(false));
 }
 await p.setViewportSize({width:1210,height:834});await p.evaluate(()=>{const f=__fuxue;f.engine.setQuality('low');f.world.setQuality('low');f.fishJar.setQuality('low')});await pose('farm');await frame();
 const plot=await p.evaluate(()=>__fuxue.farm.getState().plots.find(x=>!x.crop).id);await p.evaluate(id=>__fuxue.farm.open(id),plot);await p.waitForTimeout(300);await shot('seed-slips-ipad');await p.evaluate(()=>__fuxue.farm.close());
 await pose('fishing-east');await frame();await p.evaluate(()=>{__fuxue.fishing.open('east')});await p.waitForTimeout(350);await frame();await shot('fishing-ipad');await p.evaluate(()=>__fuxue.fishing.close());
 await pose('fishJar');await frame();await shot('courtyard-jar');
 findings.ok=!findings.errors.length&&!findings.http.length;
}catch(e){findings.ok=false;findings.error=String(e?.stack||e);console.error(e.message);process.exitCode=1}
finally{await writeFile(path.join(out,'preview-qa.json'),JSON.stringify(findings,null,2));await browser?.close();await new Promise(r=>server.close(r))}
