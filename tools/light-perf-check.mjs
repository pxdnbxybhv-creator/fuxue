import fs from 'node:fs';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
const d={};
for(const v of ['old','new']){
 const f=fs.readFileSync(v==='old'?process.argv[2]||'/tmp/fuxue-old-engine.js':process.argv[3]||'engine.js','utf8');
 const tests={};
 const head=f.slice(f.indexOf('  const zoneCenters='),f.indexOf('  function updateReflection('));
 const sim=Function('THREE',`let t=0,perfMoving=true,lastShadowFocusAt=0,quality='high',shadowZone='',shadowHalf=0;
 const shadowFocus=new THREE.Vector3(Infinity,0,0),solarDir=new THREE.Vector3(-.65,.55,.35).normalize(),
 renderer={shadowMap:{enabled:true,needsUpdate:false}},sun=new THREE.DirectionalLight(),camera=new THREE.PerspectiveCamera();
 sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);camera.position.set(16,1.65,0);
 const performance={now:()=>t},zoneAt=(x,z)=>x>=10?'outdoors':'hall', floorAt=()=>0;
 ${head}
 const tick=(ms,force=false)=>{t+=ms;sun.shadow.needsUpdate=renderer.shadowMap.needsUpdate=false;updateShadowFocus(force);return +sun.shadow.needsUpdate;};
 return {tick,camera,sun,getZone:()=>shadowZone};`)(THREE);
 sim.tick(1000,true);
 let updates=0;for(let i=0;i<300;i++){sim.camera.rotation.y=i*2*Math.PI/300;updates+=sim.tick(1000/60);}
 tests.stationary360=updates;
 updates=0;for(let i=0;i<360;i++){sim.camera.position.x+=.033333333;updates+=sim.tick(1000/60);}
 tests.walk12m=updates;
 const p=sim.sun.target.position.clone();
 sim.camera.position.x=0;for(let i=0;i<2;i++)sim.tick(1000/60);
 tests.transitionImmediate=sim.getZone()==='hall';assert.equal(sim.tick(17,true),1,'forced environment/caster refresh');
 // Call the actual viewport listener against the actual wake() implementation,
 // then advance the existing delayed-shadow branch. Nothing has moved the light.
 const wake=f.slice(f.indexOf('  const wake='),f.indexOf('  const hover=makeElement'));
 const ev=f.split('\n').find(l=>l.includes("listen(parent,'pointerdown'"));
 const delayed=f.split('\n').find(l=>l.includes('if(shadowDue&&t>shadowDue)'));
 const pointer=Function(`let dirty=false,awakeUntil=0,t=1000,shadowDue=0,redraws=0;
 const performance={now:()=>t},renderer={shadowMap:{enabled:true,needsUpdate:false}},sun={castShadow:true,shadow:{needsUpdate:false}},candle=undefined;
 const parent={},listen=(p,n,fn)=>{fn();if(sun.shadow.needsUpdate){redraws++;sun.shadow.needsUpdate=false;}};
 ${wake}
 ${ev}
 t+=251;${delayed}
 return redraws+Number(sun.shadow.needsUpdate);`)();
 tests.touchBegin=pointer;
 const ls=f.slice(f.indexOf('function createLightBudget('),f.indexOf('function makeLights('));
 let simTime=0,reads=0;
 const make=Function('THREE','performance',ls+'return createLightBudget;')(THREE,{now:()=>simTime});
 const scene=new THREE.Scene(),fixtureNear=new THREE.PointLight(0xffff00,1,3,2),fixtureFar=new THREE.PointLight(0xff00ff,3,4,2),eye=new THREE.PerspectiveCamera();
 fixtureFar.position.x=15;scene.add(fixtureNear,fixtureFar);
 const og=fixtureNear.getWorldPosition;fixtureNear.getWorldPosition=function(...args){reads++;return og.apply(this,args);};
 const b=make(scene);b.refresh();b.setQuality('high');b.update(eye,()=>0,true);assert.ok(scene.children.find(o=>o.isGroup).children.some(s=>s.isPointLight && s.visible && s.intensity===1));
 reads=0;for(let i=0;i<300;i++){simTime+=1000/60;eye.rotation.y=i*.03;b.update(eye,()=>0);}
 tests.stationarySourceSelections=reads;
 eye.position.x=15;b.update(eye,()=>0);assert.ok(scene.children.find(o=>o.isGroup).children.some(s=>s.isPointLight && s.visible && s.intensity===3));
 b.dispose();assert.ok(fixtureNear.visible&&fixtureFar.visible);d[v]=tests;
}
assert.ok(d.old.stationary360>=3&&d.new.stationary360===0);
assert.equal(d.old.touchBegin,2);assert.equal(d.new.touchBegin,0);
assert.ok(d.new.walk12m>0&&d.new.walk12m<=d.old.walk12m);assert.ok(d.new.transitionImmediate);
assert.ok(d.new.stationarySourceSelections<d.old.stationarySourceSelections/3);
console.log(JSON.stringify(d,null,2));
