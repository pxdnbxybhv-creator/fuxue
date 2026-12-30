// Observe world submits, not rAF callbacks (idle/throttled rAF is not a displayed frame).
// Pass an inspected game window; this never edits storage or installs a permanent render hook.
export async function measureTurn(w, {durationMs=8000,warmupMs=4000,scene='room'}={}) {
  const app=w.__fuxue, engine=app?.engine, dest=app?.presets?.[scene];
  if (!app?.ready || !engine?.getInputEnabled() || !dest) throw Error('The inspected game is not ready for input.');
  if (w.document.hidden) throw Error('Keep the benchmark in a foreground tab.');
  const renderer=engine.renderer, canvas=renderer.domElement, r=canvas.getBoundingClientRect();
  const raf=()=>new Promise(resolve=>w.requestAnimationFrame(resolve));
  const now=()=>w.performance.now();
  const summarize=a=>{ const s=a.slice().sort((x,y)=>x-y); const q=p=>s.length?+s[Math.ceil(s.length*p)-1].toFixed(2):null;
    return {n:s.length,p50:q(.50),p95:q(.95),p99:q(.99),max:q(1)}; };
  const snapshot=()=>{const d=engine.getDiagnostics(),p=d.performance;
    return {frames:d.frames,quality:d.quality,softwareGPU:d.softwareGPU,width:d.width,height:d.height,
      worldDrawCalls:d.drawCalls,worldTriangles:d.triangles,environment:d.environment,renderPath:p.renderPath,
      adaptive:p.adaptive,renderScale:p.scale,motionFrames:p.motionFrames,gpuMs:p.gpuSampleAgeMs!=null&&p.gpuSampleAgeMs<1500?p.meanGpuMs:null,
      zone:d.zone,msaa:d.msaa};};
  engine.goTo(dest.position,dest.target,0);
  let active=false,stamps=[],submits=[],calls=[],tris=[],yawMin=Infinity,yawMax=-Infinity,interrupted=false;
  // Preserve the receiver: Three can call renderer.render from nested passes, but these are not presented world frames.
  const original=renderer.render;
  renderer.render=function(s,c,...args){if(!active||s!==engine.scene||c!==engine.camera)return original.call(this,s,c,...args);
    const t=now(); const result=original.call(this,s,c,...args); stamps.push(t);submits.push(now()-t);
    calls.push(this.info.render.calls);tris.push(this.info.render.triangles);return result;};
  const x0=r.left+r.width*.72,y=r.top+r.height*.5, amplitude=Math.min(r.width*.21,240), period=3200;
  const touch=(kind,x)=>canvas.dispatchEvent(new w.PointerEvent(kind,{bubbles:true,cancelable:true,pointerType:'touch',
    pointerId:71,isPrimary:true,clientX:x,clientY:y,button:kind==='pointerdown'?0:-1,buttons:kind==='pointercancel'?0:1}));
  const visibility=()=>{if(w.document.hidden)interrupted=true;};
  w.document.addEventListener('visibilitychange',visibility);
  const run=async ms=>{ const first=now(); let elapsed=0;
    do { await raf(); if(interrupted)throw Error('Benchmark invalid: tab was backgrounded.');
      elapsed=now()-first;touch('pointermove',x0+amplitude*Math.sin(elapsed*2*Math.PI/period));
      // Quaternion.y is continuous at +/-pi, unlike camera.rotation.y in Euler form.
      if(active){const y=engine.camera.quaternion.y;yawMin=Math.min(yawMin,y);yawMax=Math.max(yawMax,y);}
    }while(elapsed<ms);return elapsed; };
  try {
    touch('pointerdown',x0);await run(warmupMs);
    const before=snapshot(); const start=now(); active=true;await run(durationMs);active=false;const elapsed=now()-start,end=snapshot();
    const gaps=stamps.slice(1).map((t,i)=>t-stamps[i]); const rendered=end.frames-before.frames;
    const problems=[];if(rendered!==stamps.length)problems.push('World submits and engine frame count disagree.');
    if(!(yawMax-yawMin>.01))problems.push('Camera did not turn.');
    if(gaps.length<20)problems.push('Fewer than 20 intervals: tails are not reliable.');
    return {scenario:'stationary continuous touch-look; no movement or idle samples',scene,elapsedMs:Math.round(elapsed),
      warmupMs,viewport:[w.innerWidth,w.innerHeight],screenDPR:w.devicePixelRatio,userAgent:w.navigator.userAgent,
      before,end,rendered,worldSubmits:stamps.length,renderedFPS:+(1000*rendered/elapsed).toFixed(2),
      actualWorldFrameGapMs:summarize(gaps),over33ms:gaps.filter(n=>n>33.5).length,over50ms:gaps.filter(n=>n>50).length,
      worldSubmitMs:summarize(submits),worldDrawCalls:summarize(calls),worldTriangles:summarize(tris),cameraMoved:yawMax-yawMin>.01,warnings:problems};
  } finally {active=false;renderer.render=original;touch('pointercancel',x0);w.document.removeEventListener('visibilitychange',visibility);}
}
