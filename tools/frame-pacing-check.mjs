import assert from 'node:assert/strict';
import {createPaintClock,createScaleGovernor,MOTION_HZ} from '../frame-pacing.js';

// The same clock used by engine.loop. Synthetic vsync, not a GPU benchmark.
for(const [hz,jitter] of [[60,0],[120,0],[90,0],[144,0],[59.94,0],[60,.24],[120,.24],[30,0]]){
  const clock=createPaintClock(),draws=[];
  for(let i=0;i<hz*8;i++){
    const t=i*1000/hz+jitter*Math.sin(i*.71);
    if(clock.due(t,MOTION_HZ))draws.push(t);
  }
  assert.ok(Math.abs(draws.length-8*Math.min(hz,60))<=2,'paint count: '+hz+' Hz, '+draws.length);
  const gaps=draws.slice(1).map((v,i)=>v-draws[i]);
  assert.ok(Math.max(...gaps)<36,'no sporadic doubled 60Hz frame: '+hz);
  if(hz===120||hz===60)assert.ok(Math.max(...gaps)<18);
}
{
  const c=createPaintClock();assert.equal(c.due(100,4),true);
  assert.equal(c.due(112,4),false);assert.equal(c.due(116,60),true); // gesture beats idle deadline
  assert.equal(c.due(120,60),false);assert.equal(c.due(3116,60),true);assert.equal(c.due(3124,60),false);
  c.reset();assert.equal(c.due(3125,60),true);assert.equal(c.due(3134,4),false);
  assert.equal(c.due(3375,4),true);
}
{
  const g=createScaleGovernor();let t=1000,scale=1;
  const feed=(n,gap,cpu,gpu)=>{const out=[];for(let i=0;i<n;i++){
    t+=gap;const a=g.observe(t,gap,cpu,gpu,scale,.6,true);
    if(a!==null){out.push(a);if(typeof a==='number')scale=a;}
  }return out;};
  assert.equal(feed(1,2000,150,0).length,0,'single shader/load stall should not resize');
  g.reset();
  assert.equal(feed(100,33.3,25,3).length,0,'CPU-only load must not blur the image');
  const down=feed(32,33.3,10,28);assert.deepEqual(down,[.88]);
  assert.equal(feed(5,33.3,10,28).length,0,'no duplicate reallocation');
  const up=feed(550,16.66,6,7);assert.deepEqual(up,[.93]);
  g.resetQuality(t);assert.equal(feed(40,33.3,10,28).length,0,'settle after quality change');
}
console.log('PASS: 8 display timelines, motion wake, stall/reset, GPU/CPU separation and resize hysteresis.');
