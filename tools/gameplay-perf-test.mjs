// Node >= 22.15; no browser, GPU, external packages, live network or user saves.
// Exercise real game modules / Three.js math; tiny stubs only for DOM and texture I/O.
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
const src=new URL('../vendor/three.module.min.js',import.meta.url).href;
registerHooks({resolve(id,ctx,next){return id==='three'?{url:src,shortCircuit:true}:next(id,ctx)}});
const T=await import('three'),{buildFarmAndPets}=await import('../farm-and-pets.js'),{buildFishJar}=await import('../fish-jar.js'),{createPlacement}=await import('../placement.js');
const noop=()=>{},grad={addColorStop:noop};
class El extends EventTarget{
 constructor(){super();this.dataset={};this.style={};this.classList={add:noop,remove:noop,contains:()=>false};}
 getContext(){return new Proxy({createRadialGradient:()=>grad,createLinearGradient:()=>grad,createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(o,k)=>k in o?o[k]:noop})}
 append(){} remove(){} setAttribute(){} focus(){} querySelector(){return new El()} getBoundingClientRect(){return {left:0,top:0,width:400,height:400}}
}
globalThis.document=Object.assign(new El(),{body:new El(),head:new El(),createElement:()=>new El()});
globalThis.window=new El();globalThis.localStorage={getItem:()=>null,setItem:noop};
globalThis.fetch=async()=>({ok:false});T.TextureLoader.prototype.load=function(url,onLoad){const t=new T.Texture();if(onLoad)queueMicrotask(()=>onLoad(t));return t};
let now=1000;
Object.defineProperty(globalThis,'performance',{configurable:true,value:{now:()=>now}});
const clock={day:1,date:'2026-12-29',season:'winter'},life={getClock:()=>clock,getState:()=>({...clock,inventory:{}})};
const s=new T.Scene(),camera=new T.PerspectiveCamera(),env={hour:12,weather:'clear'};
const oldWarn=console.warn; console.warn=noop;
let saves=0;
let farm;
try{farm=await buildFarmAndPets(s,{life,onChange:()=>{++saves}})}finally{console.warn=oldWarn}
const ticks=(n)=>{for(let i=0;i<n;i++){now+=1000/60;farm.update(1/60,camera,env)}};
const triangles=()=>{let n=0;farm.group.traverse(o=>{if(o.isInstancedMesh)n+=o.count*(o.geometry.index?.count||o.geometry.attributes.position.count)/3});return n};
const cropData=()=>JSON.stringify(farm.getState().plots);
const initial=cropData(),saveBase=saves;camera.position.set(0,1.7,12);ticks(1);const near=triangles();
camera.position.z=48;ticks(1);const far=triangles();assert.ok(far<near);const lodChanges=farm.getUpdateDiagnostics().lodChanges;
for(let i=0;i<240;i++){camera.rotation.y+=.02;ticks(1)}
assert.equal(farm.getUpdateDiagnostics().lodChanges,lodChanges,'turning in place cannot keep rebuilding LOD');assert.ok(farm.getUpdateDiagnostics().animalSteps>0,'away pets still simulate');
camera.position.z=12;ticks(1);assert.equal(triangles(),near);assert.equal(cropData(),initial);assert.equal(saves,saveBase);
clock.day=2;farm.update(0,camera,env);assert.equal(saves,saveBase+1,'midnight synchronised exactly once');farm.update(0,camera,env);assert.equal(saves,saveBase+1);
console.log('PASS farm: '+near+' → '+far+' instanced triangles at distance, unchanged full-detail geometry on return, no save writes on camera movement; one calendar settlement.');
const jar=buildFishJar(s,{life,onChange:()=>true});
const fish={id:'bench-01',species:'crucian',name:'鲫鱼',length:16,weight:140,caughtDay:1};
assert.ok(jar.addFish(fish));const fishState=jar.getSnapshot();camera.position.copy(jar.group.position);camera.position.y+=1;
assert.ok(jar.feed());const water=jar.group.getObjectByName('清水宽口水面').material.uniforms;
jar.update(.1,camera,env);assert.ok(water.ripple.value>0);
const nearbyTicks=jar.getDiagnostics().animationTicks;camera.position.z+=40;
for(let i=0;i<600;i++){now+=1000/60;jar.update(1/60,camera,env)}assert.equal(jar.getDiagnostics().animationTicks,nearbyTicks);
camera.position.copy(jar.group.position);jar.update(.1,camera,env);assert.equal(water.ripple.value,0);assert.deepEqual(jar.getSnapshot().fish,fishState.fish);
console.log('PASS vat: 600 distant frames generated zero fish animation uploads/ticks; no stale feed pulse after return.');
const placeScene=new T.Scene(),canvas=new El(),cam=new T.PerspectiveCamera(50,1,.01,200);
cam.position.set(30,2,32);cam.lookAt(30,.8,30);cam.updateMatrixWorld(true);
const cup=new T.Group(),cupDef={id:'test-cup',width:.08,height:.09,depth:.08,label:'茶盏',object:cup};placeScene.add(cup);
const distant=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial(),50);distant.position.x=-80;distant.userData.fullCount=50;distant.computeBoundingSphere();placeScene.add(distant);
const wall=new T.Mesh(new T.BoxGeometry(.8,1,.1),new T.MeshBasicMaterial());wall.position.set(30,1.4,31);placeScene.add(wall);placeScene.updateMatrixWorld(true);
const engine={camera:cam,renderer:{domElement:canvas}};
let reads=0;const books={getState:()=>{++reads;return{}},isReading:()=>false,movableBooks:()=>[]};
const pl=createPlacement({scene:placeScene,engine,books,tea:{getPlacementItems:()=>[cupDef]},surfaces:[{id:'testing',label:'案',x:30,y:.8,z:30,w:2,d:2}]});
const initialReads=reads;for(let i=0;i<600;i++){now+=16;pl.update(.016,cam)}assert.equal(reads,initialReads,'no periodic polling of books');
pl.beginHold('tea',cupDef.id);pl.tap(200,200);assert.ok(pl.isHolding(),'wall occludes tabletop');assert.equal(pl.getState().target.valid,false);assert.ok(pl.getDiagnostics().rangeRejects>0,'far outdoor batch excluded');placeScene.remove(wall);pl.tap(200,200);assert.equal(pl.isHolding(),false,'removing wall allows placement');assert.ok(cup.position.distanceTo(new T.Vector3(30,.801,30))<.005);
console.log('PASS placement: 600 empty-handed frames made zero book polls. Distant grove excluded, local wall still blocks, clear tabletop accepts actual tea.');

const {buildTea}=await import('../tea.js'),{buildKitchen}=await import('../cooking.js');
const service=buildTea(s),items=service.getPlacementItems(),tray=items.find(i=>i.container).object;
const teaCup=items.find(i=>i.id==='tea-cup').object,glaze=teaCup.children.find(o=>o.isMesh);
assert.ok(items.every(i=>i.object.matrixAutoUpdate));assert.equal(glaze.matrixAutoUpdate,false);
const a0=glaze.getWorldPosition(new T.Vector3());tray.position.x+=.4;
assert.ok(Math.abs(glaze.getWorldPosition(new T.Vector3()).distanceTo(a0)-.4)<1e-5);
const kitchen=buildKitchen(s,{origin:[2,0,6]});await kitchen.ready;
let fixedKitchen=0;kitchen.group.traverse(o=>{if(o.isMesh&&!o.matrixAutoUpdate)fixedKitchen++});
assert.ok(fixedKitchen>10);camera.position.set(2,1.7,6);kitchen.physical.setJarOpen(0,true);
for(let i=0;i<120;i++)kitchen.update(1/60,env,camera);
assert.ok(kitchen.physical.getDiagnostics().jarOpen[0]>.98,'animated lid still moves');
console.log('PASS: carried tea components follow their moving tray; '+fixedKitchen+' baked kitchen meshes skip per-frame local matrix composition, dynamic jar lid still opens.');
