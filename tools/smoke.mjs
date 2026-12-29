#!/usr/bin/env node
// Usage: npm install --no-save playwright ; npx playwright install chromium
// node tools/smoke.mjs <output-directory> [desktop|ipad|portrait]
// PLAYWRIGHT_MODULE may point to an installed Playwright module; CHROMIUM_EXECUTABLE overrides the browser binary.
import {createServer} from 'node:http';
import {readFile,stat,mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const mode=process.argv[3]||'ipad',out=path.resolve(process.argv[2]||'test-output');
const compat=mode==='fallback',quick=process.env.QUICK==='1';const desktop=mode==='desktop',portrait=mode==='portrait';
const viewport=desktop?{width:1366,height:856}:portrait?{width:834,height:1210}:{width:1210,height:834};
const pw=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2'};
const server=createServer(async(req,res)=>{
 try{const u=new URL(req.url,'http://localhost');const mount='/fuxue/';if(!u.pathname.startsWith(mount)){res.writeHead(404);return res.end();}const local=decodeURIComponent(u.pathname.slice(mount.length));const p=path.resolve(root,local.endsWith('/')||!local?local+'index.html':local);
     if(!p.startsWith(root+path.sep)||!(await stat(p)).isFile()){res.writeHead(404);return res.end();}
     const b=await readFile(p);res.writeHead(200,{'content-type':types[path.extname(p)]||'application/octet-stream','cache-control':'no-store'});res.end(b);
 }catch{res.writeHead(404);res.end();}
});await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port+'/fuxue/?inspect=1';
let browser;const evidence={mode,viewport,errors:[],badResponses:[],checks:[],timing:{}};
function assert(cond,title){evidence.checks.push({title,ok:!!cond});if(!cond)throw Error(title);}
const t0=Date.now();
try{
 await mkdir(out,{recursive:true});
 browser=await pw.chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const pg=await browser.newPage({viewport,deviceScaleFactor:1,hasTouch:!desktop,isMobile:!desktop,reducedMotion:'reduce'});
 if(compat)await pg.addInitScript(()=>{const old=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(kind,...args){return kind==='webgl2'?null:old.call(this,kind,...args)}});
 pg.on('pageerror',e=>evidence.errors.push(e.message));
 pg.on('response',r=>{if(r.status()>=400)evidence.badResponses.push({url:new URL(r.url()).pathname,status:r.status()})});
 await pg.goto(url,{waitUntil:'domcontentloaded',timeout:120000});
 await pg.waitForFunction(()=>window.__fuxue?.ready||window.__fuxue?.fallback,null,{timeout:120000});
 const state=()=>pg.evaluate(()=>({ready:window.__fuxue?.ready,fallback:window.__fuxue?.fallback,issues:window.__fuxue?.issues,errors:window.__fuxue?.errors}));
 let s=await state();if(compat){assert(s.fallback&&!s.ready,'WebGL failure leads to a usable text-only shelf');await pg.locator('#fallback-books').tap();await pg.locator('.fxb-catalog-entry[data-book=chajing]').tap();await pg.locator('[data-act=read]').tap();await pg.waitForFunction(()=>window.__fuxue.books.getState().ready);assert((await pg.locator('.fxb-paper').last().innerText()).trim().length>3,'authentic book remains readable without WebGL');assert(!evidence.errors.length&&!evidence.badResponses.length,'compatibility mode has no error/404');}else{assert(s.ready,'WebGL study booted (not fallback): '+JSON.stringify(s));evidence.timing.readyMs=Date.now()-t0;if(process.env.ECO_TEST){await pg.evaluate(()=>window.__fuxue.engine.setQuality('low'));evidence.testQuality='low';}
 await pg.waitForFunction(()=>performance.getEntriesByType('resource').filter(r=>/\.webp$/.test(r.name)).length>=7,null,{timeout:30000});await pg.waitForTimeout(1400);
 let status=await pg.evaluate(()=>{const {engine,books}=window.__fuxue;const r=engine.renderer.info;return{diagnostics:engine.getDiagnostics?.(),dimensions:[engine.renderer.domElement.width,engine.renderer.domElement.height],render:r.render,memory:r.memory,books:books.available?.map(({id,title})=>({id,title}))}});
 evidence.scene=status;
 const shot=async(name)=>{if(process.env.NO_SHOTS)return;const submitted=await pg.evaluate(()=>{const e=window.__fuxue.engine;e.invalidate();return e.getDiagnostics().frames});await pg.waitForFunction(n=>window.__fuxue.engine.getDiagnostics().frames>n+1,submitted,{timeout:60000});await pg.evaluate(()=>window.__fuxue.engine.stop());try{await pg.screenshot({path:path.join(out,mode+'-'+name+'.jpg'),type:'jpeg',quality:91,timeout:120000,animations:'disabled'});}finally{await pg.evaluate(()=>window.__fuxue.engine.start())}};await shot('room');
 const click=async loc=>desktop?loc.click():loc.tap();
 await click(pg.locator('#views'));assert(await pg.locator('#panel[open]').count()===1,'view menu opens');
 await click(pg.locator('[data-pose="shelf"]'));await pg.waitForTimeout(700);
 const v=await pg.evaluate(()=>window.__fuxue.engine.camera.position.toArray());evidence.shelfXYZ=v;assert(v[0]>1,'camera moved to bookshelf');
 const physical=await import('./verify-reader.mjs');
 await physical.verifyWorldPick(pg,click,evidence,assert,'book',desktop);
 await click(pg.locator('#shelf'));await pg.waitForTimeout(320);evidence.shelfMenuText=(await pg.locator('body').innerText()).slice(-3500);
 assert(evidence.shelfMenuText.includes('茶')&&(evidence.shelfMenuText.includes('論')||evidence.shelfMenuText.includes('论')),'library exposes classics');
 if(!quick)await shot('shelf');
 // The reader integration supplies the finer take / place / page-turn checks.
 if (!quick){const {verifyReader}=await import('./verify-reader.mjs');await verifyReader(pg,click,evidence,assert,shot);}
 await pg.evaluate(()=>{if(window.__fuxue.books?.close)window.__fuxue.books.close()});await pg.waitForTimeout(150);
 if(await pg.locator('#tea').isVisible()){await click(pg.locator('#tea'));await pg.waitForTimeout(700);if(!quick)await shot('tea');await physical.verifyWorldPick(pg,click,evidence,assert,'tea',desktop);}
 await click(pg.locator('#settings'));assert(await pg.locator('#hdr-blurb').isVisible(),'display output status visible');
 evidence.display=await pg.locator('#hdr-blurb').innerText();await click(pg.locator('#panel-close'));
 assert(!evidence.errors.length,'no uncaught page errors: '+evidence.errors.join('; '));
 assert(!evidence.badResponses.length,'all resources returned successfully: '+JSON.stringify(evidence.badResponses));
 s=await state();assert(!s.issues.length,'Three.js texture requests successful');
 assert(await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'viewport has no horizontal overflow');
 }
 evidence.ok=true;
}catch(e){evidence.ok=false;evidence.failure=String(e.stack||e);process.exitCode=1;}
finally{evidence.timing.totalMs=Date.now()-t0;await writeFile(path.join(out,mode+'-result.json'),JSON.stringify(evidence,null,2));console.log(JSON.stringify(evidence));await browser?.close();await new Promise(r=>server.close(r));}
