#!/usr/bin/env node
// Real browser / real inputs on the Pages project subpath. Capture mode leaves real screenshots.
// Usage: node tools/v2-check.mjs <output dir> ipad|desktop
// On a GPU-poor CI, PAUSE_SCENE=1 pauses only the background 3-D animation after boot;
// pointer events, world raycasts, real HTML/canvas input, sound context and the game logic remain live.
import {createServer} from 'node:http';
import {readFile,stat,mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';import {fileURLToPath} from 'node:url';
import {verifyWorldPick,verifyReader} from './verify-reader.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),out=path.resolve(process.argv[2]||'test-output'),desktop=process.argv[3]==='desktop';
const vp=desktop?{width:1366,height:856}:{width:1210,height:834},mobile=!desktop,base='/fuxue/';
const mime={html:'text/html',js:'text/javascript',css:'text/css',json:'application/json',jpg:'image/jpeg',png:'image/png',webp:'image/webp',svg:'image/svg+xml',mp3:'audio/mpeg',ogg:'audio/ogg',woff2:'font/woff2'};
const http=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://test');if(!u.pathname.startsWith(base))throw 404;
 const rel=decodeURIComponent(u.pathname.slice(base.length))||'index.html',f=path.resolve(root,rel);if(!f.startsWith(root+path.sep)||!(await stat(f)).isFile())throw 404;
 res.writeHead(200,{'content-type':mime[path.extname(f).slice(1)]||'application/octet-stream','cache-control':'no-cache'});res.end(await readFile(f));
}catch{res.writeHead(404);res.end()}});await new Promise(r=>http.listen(0,'127.0.0.1',r));
const pw=await import(process.env.PLAYWRIGHT_MODULE||'playwright');let b,pg,cdp;const evidence={viewport:vp,mode:desktop?'desktop':'ipad',pausedSoftwareCI:!!process.env.PAUSE_SCENE,errors:[],badResponses:[],checks:[]},start=Date.now();
const assert=(v,k)=>{evidence.checks.push({ok:!!v,title:k});if(!v)throw Error(k)};
const click=async l=>{if(typeof l==='string'){if(['#views','#shelf','#tea','#arts','#environment','#settings','#help','#immerse'].includes(l)&&await pg.locator('#room-tray').count()&&!await pg.locator('#room-tray').isVisible())await click('#room-menu');l=pg.locator(l);}await l.waitFor({state:'visible',timeout:15000});await l.evaluate(e=>e.scrollIntoView({behavior:'instant',block:'nearest',inline:'nearest'}));const r=await l.boundingBox();if(!r||r.width<1)throw Error('Control is not visible: '+l);const x=r.x+r.width/2,y=r.y+r.height/2;const hit=await l.evaluate((e,[x,y])=>{const n=document.elementFromPoint(x,y);return {ok:e===n||e.contains(n),tag:n?.outerHTML.slice(0,160),box:[x,y]}},[x,y]);if(!hit.ok)throw Error('Control blocked: '+l+' '+JSON.stringify(hit));if(mobile)await pg.touchscreen.tap(x,y);else await pg.mouse.click(x,y)};
async function touch(type,points){await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],i)=>({x,y,id:i+1,force:.55,radiusX:3,radiusY:3}))})}
async function stroke(loc){const r=await pg.locator(loc).first().boundingBox();if(!r)throw Error('Missing paper');const points=[[.35,.33],[.36,.36],[.40,.41],[.47,.44],[.55,.53]].map(([x,y])=>[r.x+x*r.width,r.y+y*r.height]);if(mobile){await touch('touchStart',[points[0]]);for(const p of points.slice(1))await touch('touchMove',[p]);await touch('touchEnd',[])}else{await pg.mouse.move(...points[0]);await pg.mouse.down();for(const p of points.slice(1))await pg.mouse.move(...p);await pg.mouse.up()}}
const waitJS=(fn,arg)=>pg.waitForFunction(fn,arg,{timeout:35000,polling:70});
const shot=async tag=>{if(!process.env.CAPTURE)return;const n=await pg.evaluate(()=>{const e=__fuxue.engine;e.start();e.invalidate(true);return e.getDiagnostics().frames});if(tag!=='entrance')await pg.waitForFunction(v=>__fuxue.engine.getDiagnostics().frames>v,n,{timeout:120000,polling:100});
 await pg.evaluate(()=>__fuxue.engine.stop());const {data}=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:91,fromSurface:true,captureBeyondViewport:false});await writeFile(path.join(out,evidence.mode+'-'+tag+'.jpg'),Buffer.from(data,'base64'));if(!process.env.PAUSE_SCENE)await pg.evaluate(()=>__fuxue.engine.start())};
const pose=async id=>{await click('#views');await click('[data-pose="'+id+'"]');};
const enterArt=async id=>{await click('#arts');await click('[data-art="'+id+'"]');};
try{await mkdir(out,{recursive:true});b=await pw.chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 pg=await b.newPage({viewport:vp,deviceScaleFactor:1,hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce'});pg.setDefaultTimeout(75000);if(process.env.ECO_TEST)await pg.addInitScript(()=>{try{localStorage.setItem('fuxue.quality','low')}catch{}});cdp=await pg.context().newCDPSession(pg);
 pg.on('pageerror',e=>evidence.errors.push(e.message));pg.on('response',r=>{if(r.status()>=400)evidence.badResponses.push([new URL(r.url()).pathname,r.status()])});
 await pg.goto('http://127.0.0.1:'+http.address().port+base+'?inspect=1',{waitUntil:'domcontentloaded',timeout:150000});await pg.waitForFunction(()=>window.__fuxue?.ready||window.__fuxue?.fallback,null,{timeout:150000});
 const boot=await pg.evaluate(()=>{const v=__fuxue;return {ready:v.ready,errors:v.errors,assets:v.issues,diagnostics:v.engine?.getDiagnostics(),arts:!!v.arts,audio:!!v.sound}});
 assert(boot.ready&&boot.arts&&boot.audio,'V2 loaded the complete 3D room, physical arts, sound and activities: '+JSON.stringify(boot.errors));evidence.boot=boot;
 await pg.evaluate(()=>{document.body.addEventListener('fuxue:test',()=>{});window._changes=[];document.addEventListener('fuxue:environment',e=>window._changes.push(e.detail))});
 if(process.env.ECO_TEST)await pg.evaluate(()=>__fuxue.engine.setQuality('low'));await waitJS(()=>__fuxue.engine.getDiagnostics().frames>=2);await pg.waitForTimeout(550);
 if(process.env.PAUSE_SCENE)await pg.evaluate(()=>__fuxue.engine.stop());await shot('entrance');
 if(process.env.PHOTO_ONLY==='entrance'){assert(true,'captured the complete production entrance');evidence.ok=true;}else if(process.env.PHOTO_ONLY){
   await pg.evaluate(()=>{__fuxue.studio.setEnvironment({hour:10.5,season:'spring',weather:'clear'});__fuxue.visit('window');__fuxue.studio.setImmersive(true)});await shot('spring-window');
   await pg.evaluate(()=>{__fuxue.studio.setEnvironment({hour:19.6,season:'summer',weather:'rain'});__fuxue.engine.goTo([1.8,1.46,2.7],[-1.1,1.03,-1.1],0)});await shot('rain-evening');
   await pg.evaluate(()=>{__fuxue.studio.setEnvironment({hour:14,season:'autumn',weather:'clear'});__fuxue.engine.goTo([.93,1.13,-.19],[.65,.875,-.67],0)});await shot('tea-autumn');
   assert(true,'captured actual rendered weather, seasons, courtyard and tea');evidence.ok=true;
 }else{
 await click('#environment');await pg.locator('#env-time').fill('21:15');await click('[data-env-weather="rain"]');await click('[data-env-season="summer"]');
 await waitJS(()=>{const e=__fuxue.studio.getEnvironment();return e.hour===21.25&&e.weather==='rain'&&e.season==='summer'&&window._changes.at(-1)?.weather==='rain'});
 assert(await pg.locator('#env-summary').innerText()==='夏 · 雨 · 21:15','manual time, weather, season affect shared live state and labels');
 await click('#ambience-on');await waitJS(()=>__fuxue.studio.getAudioState().ambience);await click('#sound-mute');assert(await pg.evaluate(()=>__fuxue.studio.getAudioState().muted),'master mute toggled');await click('#sound-mute');await click('#ambience-on');
 await click('#panel-close');evidence.environment=await pg.evaluate(()=>window._changes.at(-1));await shot('summer-rain-night');
 await click('#environment');await pg.locator('#env-time').fill('10:30');await click('[data-env-weather="clear"]');await click('[data-env-season="spring"]');await click('#panel-close');await pose('window');await shot('spring-water');
 await click('#immerse');await click('#immersive-enter');assert(await pg.evaluate(()=>__fuxue.studio.isImmersive()&&getComputedStyle(document.querySelector('#shell')).visibility==='hidden'&&!document.querySelector('#panel').open),'immersion hides the complete HUD and closes panels');
 if(mobile){await touch('touchStart',[[260,272],[316,274],[374,276]]);await touch('touchEnd',[])}else await pg.keyboard.press('Escape');
 await waitJS(()=>!__fuxue.studio.isImmersive());assert(true,mobile?'three-finger gesture restores HUD':'Escape restores HUD');
 await enterArt('go');const board=pg.locator('.fxa-work canvas').first();await click(board);await waitJS(()=>__fuxue.activities.getState().go.stones.length>0);
 assert(await pg.evaluate(()=>__fuxue.activities.getState().go.stones.length>0),'a real legal move is visible in the Go game');await shot('go');await click('.fxa-root [data-act="close"]');await waitJS(()=>!__fuxue.activities.isOpen());
 for(const id of ['calligraphy','painting']){await enterArt(id);await stroke('.fxa-work canvas');await waitJS(k=>__fuxue.activities.getState().art[k].strokes>0,id);
  await pg.waitForTimeout(240);assert(await pg.evaluate(k=>JSON.parse(localStorage.getItem('fuxue.ink.v2.'+k))?.strokes?.length>0,id),'real '+id+' brush stroke saved on-device');await shot(id);await click('.fxa-root [data-act="close"]');await waitJS(()=>!__fuxue.activities.isOpen());}
 await enterArt('qin');await waitJS(()=>__fuxue.qin.isOpen());await shot('qin');await click('.fxq-string[data-string="0"]');await waitJS(()=>__fuxue.sound.getState().qinNotes>0);await pg.keyboard.press('Escape');
 await waitJS(()=>!__fuxue.qin.isOpen());assert(true,'qin station opens, accepts a string key and returns to the room');
 await click('#shelf');await verifyReader(pg,click,evidence,assert,async()=>{});await pose('shelf');await verifyWorldPick(pg,click,evidence,assert,'book',desktop);
 await click('#tea');await verifyWorldPick(pg,click,evidence,assert,'tea',desktop);await shot('tea');await click('#settings');
 assert((await pg.locator('#quality-list button').allTextContents()).includes('极致'),'ultra quality tier is available');evidence.output=await pg.locator('#hdr-blurb').innerText();await click('#panel-close');
 if(mobile){await pg.setViewportSize({width:834,height:1210});await click('#environment');assert(await pg.locator('#env-time').isVisible(),'time and season controls remain usable after iPad portrait rotation');await click('#panel-close');}
 assert(await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'responsive HUD has no horizontal overflow');assert(!evidence.errors.length,'no uncaught JavaScript errors: '+evidence.errors.join(';'));
 assert(!evidence.badResponses.length,'all local resources returned successfully: '+JSON.stringify(evidence.badResponses));evidence.display=await pg.evaluate(()=>__fuxue.engine.getDiagnostics());evidence.ok=true;}
}catch(e){evidence.ok=false;evidence.failure=String(e.stack||e);if(pg)try{evidence.last=await pg.evaluate(()=>({controls:[...document.querySelectorAll('.fxa-root [data-act=close],.fxa-root,.fxa-chamber')].map(e=>{const r=e.getBoundingClientRect();return [e.tagName,e.className,r.x,r.y,r.width,r.height]}),panel:__fuxue?.panelMode,errors:__fuxue?.errors,scene:__fuxue?.ready,body:document.body.innerText.slice(-900)}))}catch{};process.exitCode=1}
finally{evidence.totalMs=Date.now()-start;await writeFile(path.join(out,evidence.mode+'-v2.json'),JSON.stringify(evidence,null,2));console.log(JSON.stringify({ok:evidence.ok,checks:evidence.checks.length,failure:evidence.failure,output:out}));await b?.close();await new Promise(r=>http.close(r));}
