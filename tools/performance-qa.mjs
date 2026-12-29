import {createServer} from 'node:http';import {readFile,stat,mkdir,writeFile}from'node:fs/promises';import path from'node:path';
const ROOT=path.resolve(process.argv[2]),OUT=path.resolve(process.argv[3]),Q=process.argv[4]||'low';const vp={width:1210,height:834};
const mime={html:'text/html',js:'text/javascript',css:'text/css',json:'application/json',jpg:'image/jpeg',webp:'image/webp',woff2:'font/woff2',svg:'image/svg+xml',ogg:'audio/ogg'};
const server=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://qa');let p=path.resolve(ROOT,'.'+u.pathname.replace(/^\/fuxue/,'/'));if(p!==ROOT&&!p.startsWith(ROOT+'/'))throw Error();if((await stat(p)).isDirectory())p=path.join(p,'index.html');res.writeHead(200,{'content-type':mime[path.extname(p).slice(1)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});await new Promise(r=>server.listen(0,'127.0.0.1',r));
const pw=await import(process.env.PLAYWRIGHT_MODULE||'playwright');let b,p,c;const report={root:ROOT,quality:Q,viewport:vp,errors:[],http:[],runs:[]};
try{await mkdir(OUT,{recursive:true});b=await pw.chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--ignore-gpu-blocklist']});
 p=await b.newPage({viewport:vp,deviceScaleFactor:1,hasTouch:true,isMobile:true,reducedMotion:'reduce'});p.on('pageerror',e=>report.errors.push(e.message));p.on('response',r=>{if(r.status()>=400)report.http.push([r.status(),r.url()])});
 await p.addInitScript(q=>{localStorage.setItem('fuxue.quality',q);window._fPerf={frames:[],tasks:[],on:false};let last;
 const tick=t=>{if(_fPerf.on&&last)_fPerf.frames.push(t-last);last=t;requestAnimationFrame(tick)};requestAnimationFrame(tick);
 try{new PerformanceObserver(e=>{if(_fPerf.on)_fPerf.tasks.push(...e.getEntries().map(x=>x.duration))}).observe({type:'longtask',buffered:false})}catch{}
 },Q);c=await p.context().newCDPSession(p);
 const t0=Date.now();await p.goto('http://127.0.0.1:'+server.address().port+'/fuxue/?inspect=1',{waitUntil:'domcontentloaded',timeout:240000});
 await p.waitForFunction(()=>window.__fuxue?.ready||window.__fuxue?.fallback,null,{timeout:240000,polling:200});
 const diag=await p.evaluate(()=>__fuxue.engine?.getDiagnostics());report.bootMs=Date.now()-t0;report.boot=diag;console.log('boot',report.bootMs,diag?.renderer);
 await p.evaluate(()=>{const f=__fuxue,e=f.engine;window._rStats={total:0,world:0,other:0,cpu:[],calls:0,triangles:0,env:[],events:0};const r=e.renderer,render=r.render.bind(r);let depth=0;r.render=(s,c)=>{const outer=depth++===0,start=performance.now();try{return render(s,c)}finally{depth--;if(_fPerf.on){_rStats.total++;if(s===e.scene)_rStats.world++;else _rStats.other++;if(outer){_rStats.cpu.push(performance.now()-start);if(s===e.scene){_rStats.calls+=r.info.render.calls;_rStats.triangles+=r.info.render.triangles}}}}};
 const original=e.setEnvironment.bind(e);e.setEnvironment=(...args)=>{let t=performance.now();try{return original(...args)}finally{if(_fPerf.on)_rStats.env.push(performance.now()-t)}};document.addEventListener('fuxue:environment',()=>{if(_fPerf.on)_rStats.events++});});
 const begin=async key=>p.evaluate(key=>{const e=__fuxue.engine,p=__fuxue.presets[key];if(p)e.goTo(p.position,p.target,0);_fPerf.frames=[];_fPerf.tasks=[];Object.assign(_rStats,{total:0,world:0,other:0,cpu:[],calls:0,triangles:0,env:[],events:0});_fPerf.on=true;window._m0=performance.now();window._p0=e.camera.position.toArray();window._f0=e.getDiagnostics().frames;},key);
 const finish=async label=>{const s=await p.evaluate(label=>{_fPerf.on=false;const e=__fuxue.engine,d=e.getDiagnostics(),duration=performance.now()-_m0,stats=a=>{a=[...a].sort((a,b)=>a-b);return {n:a.length,avg:a.length?a.reduce((s,x)=>s+x,0)/a.length:0,p50:a[Math.floor(a.length*.5)]||0,p95:a[Math.floor(a.length*.95)]||0,max:a.at(-1)||0}};return {label,duration,painted:d.frames-_f0,render:{..._rStats,cpu:stats(_rStats.cpu),env:stats(_rStats.env)},animationIntervals:stats(_fPerf.frames),longTasks:stats(_fPerf.tasks),start:_p0,end:e.camera.position.toArray(),diag:d}},label);report.runs.push(s);console.log(label,'painted',s.painted,'duration',Math.round(s.duration),'p95',Math.round(s.animationIntervals.p95),'renders',s.render.total);await writeFile(path.join(OUT,'report.json'),JSON.stringify(report,null,2))};
 const touch=(type,pts)=>c.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y],i)=>({x,y,id:i+1,radiusX:4,radiusY:4,force:.6}))});
 // Same open river bank for each run. Genuine two-finger independent touch movement and camera.
 await begin('courtyard');await touch('touchStart',[[210,650],[850,394]]);await touch('touchMove',[[210,578],[850,394]]);
 for(let i=0;i<14;i++){await touch('touchMove',[[210,578],[850+Math.sin(i*.28)*88,394+Math.sin(i*.19)*14]]);await p.waitForTimeout(120);}
 await touch('touchEnd',[]);await p.waitForTimeout(500);await finish('walk-turn');
 await begin('bridge');await p.waitForTimeout(1600);await finish('water-idle');
 await begin('room');await p.evaluate(()=>{const s=__fuxue.studio;for(let i=0;i<18;i++)setTimeout(()=>s.setEnvironment({hour:7+i*.45}),i*24);for(let i=0;i<4;i++)setTimeout(()=>s.setEnvironment({season:['winter','spring','summer','autumn'][i]}),500+i*55);});await p.waitForTimeout(2200);await finish('environment-burst');
 report.ok=!report.errors.length&&!report.http.length;await p.evaluate(()=>__fuxue.engine.stop());
}catch(e){report.error=String(e?.stack||e);report.ok=false;console.error(e.message)}
finally{await writeFile(path.join(OUT,'report.json'),JSON.stringify(report,null,2));await b?.close();await new Promise(r=>server.close(r));}

