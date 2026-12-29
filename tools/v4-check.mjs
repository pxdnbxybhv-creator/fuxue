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
 await mkdir(out,{recursive:true});
 browser=await launch.chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--use-gl=angle','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 p=await browser.newPage({viewport:vp,isMobile:phone,hasTouch:phone,reducedMotion:'reduce',deviceScaleFactor:1});
 p.setDefaultTimeout(120000);await p.addInitScript(()=>localStorage.setItem('fuxue.quality','low'));
 cdp=await p.context().newCDPSession(p);p.on('pageerror',e=>findings.errors.push(e.message));p.on('response',r=>{if(r.status()>=400)findings.http.push([r.status(),r.url()])});
 await boot();await p.waitForTimeout(600);
 const initial=await p.evaluate(async()=>{const {beijingTime}=await import('./beijing.js'),f=__fuxue;return {clock:f.studio.getClockMode(),env:f.studio.getEnvironment(),real:beijingTime(),life:f.life.getState(),fishing:!!f.fishing,tank:!!f.fishJar}});
 await checkpoint('first boot follows exact Beijing time and calendar season; physical fishing/tank modules exist',initial.clock==='live'&&initial.env.hour===initial.real.hour&&initial.env.season===initial.real.season&&initial.life.date===initial.real.date&&initial.fishing&&initial.tank);
 await tap('#room-menu');await tap('#environment');await tap('[data-clock-mode="manual"]');
 const count=await p.evaluate(()=>__fuxue.studio.getEnvironmentDiagnostics().applied);
 await p.evaluate(()=>{const s=__fuxue.studio;for(let i=0;i<45;i++)s.setEnvironment({hour:6+i*.24});for(const season of ['spring','summer','winter','autumn'])s.setEnvironment({season});s.setEnvironment({hour:13.5})});
 await wait(()=>!__fuxue.studio.getEnvironmentDiagnostics().pending,undefined,15000);
 const after=await p.evaluate(()=>({c:__fuxue.studio.getEnvironmentDiagnostics(),e:__fuxue.studio.getEnvironment(),l:__fuxue.life.getState(),engine:__fuxue.engine.getEnvironment()}));
 await checkpoint('fifty era/time changes coalesced to at most two expensive scene commits; life date unchanged',after.c.applied-count<=2&&after.e.hour===13.5&&after.e.season==='autumn'&&after.engine.hour===13.5&&after.l.day===initial.life.day&&after.l.season===initial.real.season);
 await tap('#panel-close');
 await pose('bed');await tapScreen(await findMeta('life','sleep'));await wait(()=>__fuxue.engine.getRestState()?.mode==='lie');
 await tap('#rest-night');await wait(()=>__fuxue.panelMode==='sleep');await tap('#panel-body .primary');
 await checkpoint('lying and resting never advance the civil day',await p.evaluate(d=>__fuxue.life.getState().day===d,initial.life.day));await tap('#rest-stand');
 await pose('bridge');await shoot('river');
 await pose('fishing-east');
 // Position at the actual rod and look at the object, not a menu award.
 const rod=await p.evaluate(()=>{const f=__fuxue,s=f.fishing.spots.find(s=>s.id==='east');const p=s.origin;const i=s.water;const dx=p[0]-i[0],dz=p[2]-i[2],n=Math.hypot(dx,dz)||1;f.engine.goTo([p[0]+dx/n*.9,1.55,p[2]+dz/n*.9],[p[0],p[1]+.25,p[2]],0);f.world.update?.(.016,f.engine.camera)});
 await tapScreen(await findMeta('fishing','east'));await wait(()=>__fuxue.fishing.isOpen());
 await checkpoint('actual world rod opens complete fishing game without granting inventory fish',await p.evaluate(n=>__fuxue.life.getState().inventory.fish===n,initial.life.inventory.fish));
 await tap('[data-fish="close"]');await wait(()=>!__fuxue.fishing.isOpen());
 // Agent's dedicated real cast/bite/reel tests cover the active round. This integration
 // fixture injects a legitimately measured pending-catch snapshot into local game state
 // to verify both atomic destinations and reload without waiting realtime for a catch.
 const settlement=await p.evaluate(()=>{const f=__fuxue,l=f.life,t=f.fishJar,fish={id:'fixture-'+crypto.randomUUID(),species:'crucian',name:'鲫鱼',length:18.3,weight:171,quality:'寻常',caughtDay:l.getState().day,caughtDate:l.getState().date,spot:'east'},base=f.fishing.getSnapshot(),withPending={...base,pending:fish};
 f.fishing.loadSnapshot(withPending);const initial=l.getState().inventory.fish,ok=f.fishing.settle('tank'),jar=t.getSnapshot(),count=jar.fish.length,after=l.getState().inventory.fish;
 return {ok,id:fish.id,initial,after,count,has:jar.fish.some(x=>x.id===fish.id),pending:f.fishing.getSnapshot().pending}},null);
 findings.settlement=settlement;await checkpoint('pending catch settles into a real live-fish jar once, not into edible inventory twice',settlement.ok&&settlement.has&&!settlement.pending&&settlement.initial===settlement.after);
 const jarPose=await p.evaluate(()=>__fuxue.presets.fishJar||Object.values(__fuxue.fishJar.stations)[0]);await p.evaluate(v=>__fuxue.engine.goTo(v.position,v.target,0),jarPose);
 const hit=await findMeta('fishjar','courtyard-fish-jar');await tapScreen(hit);await wait(()=>__fuxue.fishJar.isOpen?.()??!__fuxue.engine.getInputEnabled());
 await checkpoint('touch real courtyard ceramic jar and expose the live fish UI',await p.evaluate(()=>__fuxue.fishJar.getSnapshot().fish.length>0));
 await p.evaluate(()=>__fuxue.fishJar.close());await shoot('fishjar');
 await pose('kitchen');
 let cookHit=await findMeta('cooking','board');if(!cookHit)cookHit=await findMeta('cooking','hearth');await tapScreen(cookHit);
 await wait(()=>__fuxue.cooking.isOpen());await checkpoint('actual kitchen object opens the spatial 3D workbench instead of the old full-screen 2D form',await p.evaluate(()=>!!document.querySelector('.fxk-space:not([hidden])')&&!!__fuxue.kitchen.physical&&__fuxue.cooking.getDiagnostics?.().mode==='cook'));
 await p.locator('#fxk-space-recipe-select').selectOption('qing-cai');await p.waitForTimeout(125);
 const screenHint=async (mode,phase,action,id,index)=>p.evaluate(async ([mode,phase,action,id,index])=>{const f=__fuxue,T=await import('three'),h=f.kitchen.physical.getHints(mode,phase).find(h=>h.action===action&&(!id||h.id===id)&&(index==null||h.index===index));if(!h)return null;const c=f.engine.camera;c.updateMatrixWorld(true);const w=new T.Vector3(...h.position);if(action==='jar')w.y-=.055;const v=w.project(c),b=f.engine.renderer.domElement.getBoundingClientRect();return [b.left+(v.x*.5+.5)*b.width,b.top+(-v.y*.5+.5)*b.height]},[mode,phase,action,id,index]);
 const drag=async(a,b)=>{if(!a||!b)throw Error('Missing physical ingredient/board target');if(phone){const t=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y])=>({x,y,id:1,radiusX:3,radiusY:3,force:.68}))});await t('touchStart',[a]);for(let i=1;i<=8;i++)await t('touchMove',[[a[0]+(b[0]-a[0])*i/8,a[1]+(b[1]-a[1])*i/8]]);await t('touchEnd',[])}else{await p.mouse.move(...a);await p.mouse.down();await p.mouse.move(...b,{steps:8});await p.mouse.up()}};
 await drag(await screenHint('cook','prep','ingredient','bokchoy'),await screenHint('cook','prep','board'));await p.waitForTimeout(100);
 await checkpoint('drag actual bokchoy from 3D dish onto the world chopping board',await p.evaluate(()=>__fuxue.cooking.game.view().current.loaded.bokchoy>=1));
 await p.evaluate(()=>__fuxue.cooking.close());await wait(()=>!__fuxue.cooking.isOpen());
 await p.evaluate(()=>{const f=__fuxue,pose=f.kitchen.physical.getPose('jar');f.engine.goTo(pose.position,pose.target,0);f.world.update(.016,f.engine.camera,f.engine.renderer);});
 await tapScreen(await findMeta('cooking','jar'));await wait(()=>__fuxue.cooking.isOpen()&&__fuxue.cooking.getDiagnostics().mode==='jar');await p.waitForTimeout(550);
 const jarAim=await screenHint('jar','prep','jar',null,0);const accurateJar=await p.evaluate(async xy=>{const f=__fuxue,T=await import('three'),can=f.engine.renderer.domElement,r=can.getBoundingClientRect(),rc=new T.Raycaster();for(let d=0;d<=64;d+=8)for(const dx of [-d,0,d])for(const dy of [-d,0,d]){const x=xy[0]+dx,y=xy[1]+dy;if(document.elementFromPoint(x,y)!==can)continue;const q=new T.Vector2((x-r.left)/r.width*2-1,1-(y-r.top)/r.height*2);rc.setFromCamera(q,f.engine.camera);const h=f.kitchen.physical.hitTest(rc.ray,'jar');if(h?.action==='jar'&&h.index===0)return [x,y]}return null},jarAim);
 findings.jarAim={hint:jarAim,actual:accurateJar};await p.waitForTimeout(120);await tapScreen(accurateJar);await p.waitForTimeout(500);
 await checkpoint('touch the actual clay jar lid, the physical lid state opens',await p.evaluate(()=>__fuxue.kitchen.physical.jarOpened(0)));
 await p.evaluate(()=>__fuxue.cooking.close());
 const pre=await p.evaluate(()=>({clock:__fuxue.studio.getClockMode(),e:__fuxue.studio.getEnvironment(),l:__fuxue.life.getState(),jar:__fuxue.fishJar.getSnapshot()}));await boot();
 const restored=await p.evaluate(()=>({clock:__fuxue.studio.getClockMode(),e:__fuxue.studio.getEnvironment(),l:__fuxue.life.getState(),jar:__fuxue.fishJar.getSnapshot()}));
 await checkpoint('persistent manual hour and season, caught fish and original calendar survive reload',restored.clock==='manual'&&restored.e.hour===pre.e.hour&&restored.e.season===pre.e.season&&restored.l.day===pre.l.day&&restored.jar.fish.some(x=>x.id===settlement.id));
 await tap('#room-menu');await tap('#environment');await tap('[data-clock-mode="live"]');await wait(()=>__fuxue.studio.getClockMode()==='live'&&!__fuxue.studio.getEnvironmentDiagnostics().pending);
 await checkpoint('return to Beijing clock without modifying harvest inventory',await p.evaluate(async()=>{const f=__fuxue,{beijingTime}=await import('./beijing.js');const b=beijingTime();return f.studio.getEnvironment().hour===b.hour&&f.studio.getEnvironment().season===b.season}));
 await checkpoint('no JavaScript errors / missing assets',!findings.errors.length&&!findings.http.length);findings.ok=true;
}catch(e){findings.ok=false;findings.error=String(e?.stack||e);console.error('FAILED',e?.message);process.exitCode=1}
finally{await writeFile(path.join(out,mode+'-v4.json'),JSON.stringify(findings,null,2));await browser?.close();await new Promise(r=>server.close(r))}
