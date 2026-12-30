// Optional, local-only hardware diagnostic (?inspect=1&perf=1).
// No overhead on regular gameplay; no telemetry or storage.
const panel=document.createElement('aside');
panel.setAttribute('aria-label','性能诊断');
panel.style.cssText='position:fixed;z-index:99999;pointer-events:none;top:calc(env(safe-area-inset-top,0px) + 8px);right:calc(env(safe-area-inset-right,0px) + 8px);padding:9px 12px;color:#f3eadb;background:rgba(18,24,26,.83);border-radius:8px;font:12px/1.6 ui-monospace,monospace;white-space:pre;max-width:95vw';
document.body.append(panel);
const num=(n,d=1)=>Number.isFinite(n)&&n>0?n.toFixed(d):'—';
const fmt=n=>Number.isFinite(n)?Math.round(n).toLocaleString('zh-CN'):'—';
function update(){
  if(document.hidden)return;
  const diag=window.__fuxue?.engine?.getDiagnostics?.();
  if(!diag){panel.textContent='拂雪 · 流畅度诊断\n正在加载；网址需含 inspect=1';return;}
  const p=diag.performance||{},gap=p.meanPaintIntervalMs,gpu=p.gpuSampleAgeMs!=null&&p.gpuSampleAgeMs<1500?p.meanGpuMs:null;
  panel.textContent=[
    '拂雪 · 流畅度诊断',
    (p.moving?'移动/环顾':'静止节流')+'  '+(p.motionFrames>1&&gap>0?num(1000/gap)+' FPS（移动均值）':'等待移动…'),
    '帧间隔 '+num(gap)+' ms · 目标 '+(p.motionTargetHz||60)+' Hz',
    'CPU提交 '+num(p.meanSubmitMs)+' ms · GPU '+num(gpu)+' ms',
    '绘制 '+fmt(diag.drawCalls)+' 次 · '+fmt(diag.triangles)+' 面',
    '像素 '+fmt(diag.width)+'×'+fmt(diag.height)+' · '+diag.quality,
    'WebGL2'+(diag.softwareGPU?' · 软件渲染':' · 非软件标记'),
    '分辨率比例 '+num(p.scale,2)+' · 重建 '+fmt(p.framebufferReallocations)
  ].join('\n');
}
update();setInterval(update,500);
