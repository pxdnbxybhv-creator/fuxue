// Real estate geometry + Three.js frustum/distance tests. Node >=18.19.
// Texture I/O only is stubbed. No browser, GPU, network or external packages.
// Optional argument = checkout path, then --report-only (also runs on V4).
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {resolve,dirname} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
const args=process.argv.slice(2),root=resolve(args.find(s=>!s.startsWith('--'))||dirname(fileURLToPath(import.meta.url))+'/..');
const reportOnly=args.includes('--report-only'),threeURL=pathToFileURL(resolve(root,'vendor/three.module.min.js')).href;
const redirects=`export function resolve(id,ctx,next){return next(id==="three"?${JSON.stringify(threeURL)}:id,ctx)}
export function load(url,ctx,next){return next(url,url.startsWith("file:")&&/\\.js(?:[?]|$)/.test(url)?{...ctx,format:"module"}:ctx)}`;
register('data:text/javascript,'+encodeURIComponent(redirects),import.meta.url);
const T=await import('three'),{buildWorld,landmarks}=await import(pathToFileURL(resolve(root,'new-world.js')).href);
T.TextureLoader.prototype.load=function(){return new T.Texture()};
const scene=new T.Scene(),camera=new T.PerspectiveCamera(62,1.45,.05,220);
global.gc?.();const mem0=process.memoryUsage();
const world=buildWorld(scene,{quality:'low'});
if(global.gc){
  await new Promise(resolve=>setImmediate(resolve));global.gc();const m=process.memoryUsage();
  console.log('Retained static scenery (no textures/renderer), MiB:',
    JSON.stringify({jsHeap:(m.heapUsed-mem0.heapUsed)/1048576,arrayBuffers:(m.arrayBuffers-mem0.arrayBuffers)/1048576}));
}
function aim(key){const p=landmarks[key];camera.position.fromArray(p.position);camera.lookAt(...p.target);camera.updateMatrixWorld();}
function step(){world.update(1/60,camera);}
const frustum=new T.Frustum(),vp=new T.Matrix4();
function submitted(){
  scene.updateMatrixWorld();frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  let calls=0,triangles=0;
  scene.traverseVisible(o=>{
    if(!o.isMesh||o.frustumCulled&&!frustum.intersectsObject(o))return;
    calls++;triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);
  });return {calls,triangles};
}
const result=[];
for(const season of ['spring','winter']){
  world.setEnvironment({season,weather:'clear',hour:12});
  for(const q of ['low','auto','high','ultra']){
    world.setQuality(q);
    for(const key of ['home','courtyard','bridge']){aim(key);step();result.push({season,q,key,...submitted()});}
  }
}
console.table(result);
if(reportOnly)process.exit(0);
world.setEnvironment({season:'spring'});world.setQuality('low');aim('home');step();
const d=()=>world.getDiagnostics(),n=d().visibilityPasses;
assert.equal(world.river.water.visible,false,'actual creek bounds must be outside east-facing study');
for(let i=0;i<600;i++){camera.rotateY(Math.sin(i)*.0008);step();}
assert.equal(d().visibilityPasses,n,'stationary turn jitter must not rescan all vegetation');
camera.position.x+=.9;step();assert.equal(d().visibilityPasses,n+1,'walking triggers distance LOD');
world.setEnvironment({season:'winter',weather:'snow'});step();
assert.equal(d().visibilityPasses,n+2,'season invalidates cache even without input');
assert.ok(d().instancesVisible<60000,'winter removes spring blossom and deciduous geometry');
world.setEnvironment({season:'spring',weather:'clear'});step();const spring=d().instancesVisible;
assert.ok(spring>0,'spring foliage restored');
aim('bridge');step();assert.equal(world.river.water.visible,true,'visible water must return on bridge');const renderer={userData:{fxMoving:true},extensions:{has:()=>false},getRenderTarget:()=>null,xr:{enabled:false},shadowMap:{autoUpdate:false},state:{buffers:{depth:{setMask(){}}}},setRenderTarget(){},clear(){},render(){}};
let now=performance.now();const oldTime=Object.getOwnPropertyDescriptor(globalThis,'performance');
try{
  // Synthetic clock/renderer tests scheduling only, not GPU cost or final pixels.
  Object.defineProperty(globalThis,'performance',{configurable:true,value:{now:()=>now}});
  const draw=()=>{camera.updateMatrixWorld();step();world.river.water.onBeforeRender(renderer,scene,camera)};
  for(const q of ['auto','high','ultra']){
    world.setQuality(q);renderer.userData.fxQuality=q;renderer.userData.fxMoving=true;
    let before=world.river.getDiagnostics().reflectionPasses;
    for(let i=0;i<12;i++){now+=750;camera.rotateY(.003);draw();}
    assert.equal(world.river.getDiagnostics().reflectionPasses,before,q+' should not draw mirrors during motion');
    renderer.userData.fxMoving=false;now+=3500;draw();
    assert.ok(world.river.getDiagnostics().reflectionPasses>before,q+' idle mirror must recover');
  }
  world.setQuality('low');renderer.userData.fxQuality='low';const before=world.river.getDiagnostics();
  now+=3000;draw();const after=world.river.getDiagnostics();assert.equal(after.reflectionPasses,before.reflectionPasses);assert.ok(after.phase>before.phase,'low keeps real-time river flow');
}finally{Object.defineProperty(globalThis,'performance',oldTime);}
console.log('Pass: portal/foliage invalidation, all-tier moving/idle mirror policy, low water animation.');
