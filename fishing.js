// 拂雪 · 临流垂钓。A real cast / float / bite / line-tension game, not a menu award.
import * as THREE from 'three';
const CSS=new URL('./fishing.css?v=5',import.meta.url),UP=new THREE.Vector3(0,1,0),TAU=Math.PI*2;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t,finite=Number.isFinite;
const STORAGE='fuxue.fishing.v4';
const saveLocal=v=>{try{localStorage.setItem(STORAGE,JSON.stringify(v))}catch{}};
const loadLocal=()=>{try{return JSON.parse(localStorage.getItem(STORAGE))}catch{return null}};
const seasons=['spring','summer','autumn','winter'];
const seasonName={spring:'春',summer:'夏',autumn:'秋',winter:'冬'};
export const FISH_SPECIES={
 crucian:{name:'鲫鱼',length:[12,25],mass:[55,320],strength:.86,weight:4.0,season:[1.3,.85,1.4,.78],color:0x8b8a6e},
 carp:{name:'鲤鱼',length:[19,36],mass:[150,780],strength:1.22,weight:2.2,season:[1.1,1.4,1.08,.48],color:0xab8762},
 perch:{name:'河鲈',length:[16,32],mass:[85,470],strength:1.16,weight:1.4,season:[1.05,.88,1.45,.65],color:0x657f77},
 bream:{name:'鳊鱼',length:[14,27],mass:[60,335],strength:.95,weight:2.4,season:[1.18,1.25,.95,.70],color:0x9da29b},
 minnow:{name:'白条',length:[8,16],mass:[10,55],strength:.68,weight:2.5,season:[1.0,1.45,1.10,.48],color:0xc2c9c1},
 grasscarp:{name:'草鱼',length:[23,39],mass:[210,950],strength:1.38,weight:1.1,season:[1.15,1.5,.82,.28],color:0x8a936b}
};
export const FISHING_SPOTS=[
 {id:'east',label:'东岸 · 柳阴',origin:[-4.94,-.018,6.34],water:[-8.45,-.60,7.42],view:{position:[-4.92,1.55,6.34],target:[-8.45,-.35,7.42]}},
 {id:'west',label:'西岸 · 静湾',origin:[-19.63,-.018,3.25],water:[-16.30,-.60,3.90],view:{position:[-19.63,1.55,3.25],target:[-16.30,-.35,3.90]}},
 {id:'pier',label:'水榭 · 临栏',origin:[-17.80,-.001,-5.10],water:[-17.80,-.60,-2.64],view:{position:[-17.80,1.56,-5.10],target:[-17.80,-.30,-2.64]}},
 {id:'bridge',label:'石桥 · 缓流',origin:[-12.38,1.50,5.62],water:[-12.22,-.60,8.28],view:{position:[-12.38,3.04,5.50],target:[-12.22,-.27,8.28]}}
];
function climate(env={}){
 const hour=finite(env.hour)?env.hour:10,season=seasons.includes(env.season)?env.season:'spring',weather=String(env.weather||'clear');
 const twilight=(hour>=5.0&&hour<=8.5)||(hour>=16.6&&hour<=20.4),night=hour<4.5||hour>21.0;
 const speed=(twilight?1.20:night?.85:1)*(weather==='rain'||weather==='drizzle'?1.16:weather==='snow'||weather==='storm'?.77:1)*(season==='winter'?.79:season==='summer'?1.11:1);
 return {hour,season,weather,twilight,night,speed}
}
function chooseSpecies(random,env,spot='east',power=.55){
 const c=climate(env),si=seasons.indexOf(c.season),entries=Object.entries(FISH_SPECIES).map(([id,s])=>{
  let w=s.weight*s.season[si];if(spot==='bridge'&&['carp','grasscarp','perch'].includes(id))w*=1.25;if(spot==='pier'&&['crucian','minnow','bream'].includes(id))w*=1.20;if(power<.35&&id==='minnow')w*=1.65;if(power>.73&&['carp','grasscarp'].includes(id))w*=1.25;if(c.twilight&&id==='perch')w*=1.25;return [id,w]
 });let r=random()*entries.reduce((n,x)=>n+x[1],0);for(const [id,w] of entries){r-=w;if(r<=0)return id}return entries.at(-1)[0]
}
function fishMeasurements(id,random){
 const f=FISH_SPECIES[id],p=.15+.8*random(),length=Math.round(lerp(...f.length,p)*10)/10;
 const mass=Math.round(lerp(f.mass[0],f.mass[1],p*p)*(.94+random()*.12));
 return {species:id,name:f.name,length,weight:mass,quality:p>.76?'肥美':p>.4?'寻常':'小尾'}
}
/** Pure state machine, deterministic when a seeded random is supplied. Timing is generous
 * and frame-rate-independent. A missed bite returns to waiting; no item is given until landing. */
export class FishingRound{
 constructor({random=Math.random,env={},spot='east'}={}){this.random=random;this.env=env;this.spot=spot;this.reset()}
 reset(){this.phase='ready';this.elapsed=0;this.charge=0;this.castPower=0;this.castProgress=0;this.biteWindow=0;this.waitFor=0;this.fish=null;this.tension=0;this.progress=0;this.holding=false;this.overload=0;this.fight=0;this.missed=0;this.landed=null;this.notice=''}
 beginAim(){if(!['ready','lost'].includes(this.phase))return false;this.reset();this.phase='aim';return true}
 cast(power=this.charge,env=this.env,spot=this.spot){if(!['aim','ready','lost'].includes(this.phase))return false;this.env={...env};this.spot=spot;this.castPower=clamp(power,.15,1);this.phase='casting';this.elapsed=0;this.castProgress=0;this.fish=chooseSpecies(this.random,env,spot,this.castPower);this.waitFor=this.delay();this.notice='抛竿';return true}
 delay(){const c=climate(this.env);return clamp((4.3+this.random()*5.2)/c.speed,3.1,12.8)}
 strike(){if(this.phase!=='bite'){if(['waiting','nibble'].includes(this.phase))this.notice='轻等浮漂沉下再提竿';return false}
  this.phase='reeling';this.elapsed=0;this.progress=0;this.tension=.34;this.overload=0;this.notice='中鱼';return true}
 setReel(v){this.holding=!!v&&this.phase==='reeling'}
 step(dt){if(!finite(dt)||dt<=0)return null;dt=clamp(dt,0,.24);this.elapsed+=dt;this.notice='';
  if(this.phase==='aim'){this.charge=clamp(this.charge+dt/1.28,.05,1);return null}
  if(this.phase==='casting'){this.castProgress=clamp(this.elapsed/.90,0,1);if(this.castProgress>=1){this.phase='waiting';this.elapsed=0;return 'splash'}return null}
  if(this.phase==='waiting'){if(this.elapsed>=this.waitFor){this.phase='nibble';this.elapsed=0;this.waitFor=.7+this.random()*.65;return 'nibble'}return null}
  if(this.phase==='nibble'){if(this.elapsed>=this.waitFor){this.phase='bite';this.elapsed=0;this.biteWindow=3.4+this.random()*.70;return 'bite'}return null}
  if(this.phase==='bite'){if(this.elapsed>=this.biteWindow){this.phase='waiting';this.elapsed=0;this.waitFor=this.delay()*.78;this.missed++;return 'miss'}return null}
  if(this.phase==='reeling'){
   const strength=FISH_SPECIES[this.fish]?.strength||1;
   this.fight=.24+.76*Math.pow(.5+.5*Math.sin(this.elapsed*(2.0+strength*.76)+.6),2);
   if(this.holding){this.tension=clamp(this.tension+dt*(.13+this.fight*.29*strength),.03,1.05);const efficiency=this.tension>.90?.30:this.tension>.78?.70:1;this.progress=clamp(this.progress+dt*(.23-.055*this.fight*strength)*efficiency,0,1)}
   else {this.tension=clamp(this.tension-dt*(.39+.11*(1-this.fight)),.09,1.03);this.progress=clamp(this.progress-dt*.016*strength,0,1)}
   if(this.tension>=.985)this.overload+=dt;else this.overload=Math.max(0,this.overload-dt*1.8);
   if(this.overload>.78){this.phase='lost';this.holding=false;this.notice='线绷断了';return 'snap'}
   if(this.progress>=1){this.phase='landed';this.holding=false;this.landed=fishMeasurements(this.fish,this.random);return 'land'}
  }return null
 }
}
function cleanCatch(c){if(!c||typeof c.id!=='string'||c.id.length<3||c.id.length>120||!FISH_SPECIES[c.species]||!finite(c.length)||c.length<2||c.length>100||!finite(c.weight)||c.weight<1||c.weight>10000)return null;return {id:c.id,species:c.species,name:FISH_SPECIES[c.species].name,length:Math.round(c.length*10)/10,weight:Math.round(c.weight),quality:String(c.quality||'寻常').slice(0,12),caughtDay:Math.max(1,Math.floor(+c.caughtDay||1)),caughtDate:/^\d{4}-\d{2}-\d{2}$/.test(c.caughtDate||'')?c.caughtDate:null,spot:FISHING_SPOTS.some(s=>s.id===c.spot)?c.spot:'east'}}
function cleanSnapshot(s){return {version:4,pending:cleanCatch(s?.pending),caught:clamp(Math.floor(+s?.caught||0),0,999999),released:clamp(Math.floor(+s?.released||0),0,999999),kept:clamp(Math.floor(+s?.kept||0),0,999999),taken:clamp(Math.floor(+s?.taken||0),0,999999),casts:clamp(Math.floor(+s?.casts||0),0,999999),history:(Array.isArray(s?.history)?s.history:[]).filter(h=>h&&typeof h.id==='string'&&['inventory','tank','release'].includes(h.destination)).slice(-24).map(h=>({id:h.id.slice(0,120),destination:h.destination,species:h.species,day:Math.floor(+h.day||1)}))}}
function vector(a){return new THREE.Vector3(...a)}
function el(tag,cls,text){const e=document.createElement(tag);e.className=cls||'';if(text!==undefined)e.textContent=text;return e}
function marked(o){o.userData.ignorePick=true;o.userData.pickThrough=true;return o}
function waterValid(p){
 if(!p||p.x<-18.84||p.x>-5.72||p.z<-14.95||p.z>20.12)return false;
 if(p.z>4.42&&p.z<6.04)return false; // below the bridge deck, not visible from a rod
 if(p.x<-15.20&&p.z>-5.86&&p.z<-4.10)return false; // pavilion pier
 return true
}
function castPoint(spot,power,aim,lateral=0){
 const origin=vector(spot.origin),home=vector(spot.water),d=home.clone().sub(origin);d.y=0;d.normalize();let desired=d.clone();
 if(aim&&waterValid(aim)){const a=aim.clone().sub(origin);a.y=0;if(a.length()>1){a.normalize();const angle=Math.atan2(d.x*a.z-d.z*a.x,d.dot(a)),q=clamp(angle,-.72,.72);desired.set(d.x*Math.cos(q)-d.z*Math.sin(q),0,d.x*Math.sin(q)+d.z*Math.cos(q))}}
 else{const q=clamp(lateral,-.60,.60);desired.set(d.x*Math.cos(q)-d.z*Math.sin(q),0,d.x*Math.sin(q)+d.z*Math.cos(q))}
 const near=spot.id==='bridge'?2.30:spot.id==='pier'?1.9:2.05,max=spot.id==='pier'?4.8:6.25,D=lerp(near,max,power);
 for(const scale of [1,.83,.62])for(const shrink of [1,.65,.25,0]){const dd=d.clone().lerp(desired,shrink).normalize(),p=origin.clone().addScaledVector(dd,D*scale);p.y=home.y;if(waterValid(p))return p}
 return home
}
// Merge the tiny, real bamboo rod, cork, wicker basket and rest into one draw
// per shoreline station. No image/network dependency and no animated props while idle.
function landingPoint(spot,far){const o=vector(spot.origin),d=far.clone().sub(o);d.y=0;d.normalize();for(const distance of [1.3,1.6,1.9,2.2,2.5]){const p=o.clone().addScaledVector(d,distance);p.y=spot.water[1];if(waterValid(p))return p}return castPoint(spot,.15,far,0)}
function makeStationGeometry(){
 const parts=[];const matrix=new THREE.Matrix4(),q=new THREE.Quaternion(),c=new THREE.Color(),v=new THREE.Vector3(),n=new THREE.Vector3(),norm=new THREE.Matrix3();const positions=[],normals=[],colors=[];
 function part(g,pos,color,rotation=new THREE.Quaternion(),scale=new THREE.Vector3(1,1,1)){matrix.compose(pos,rotation,scale);let flat=g.index?g.toNonIndexed():g.clone();norm.getNormalMatrix(matrix);const p=flat.attributes.position,nn=flat.attributes.normal;c.set(color);
  for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(matrix);n.fromBufferAttribute(nn,i).applyMatrix3(norm).normalize();let shade=.92+.10*Math.sin(v.x*91+v.y*71+v.z*53);positions.push(v.x,v.y,v.z);normals.push(n.x,n.y,n.z);colors.push(c.r*shade,c.g*shade,c.b*shade)}g.dispose();flat.dispose()}
 function stick(a,b,r1,r2,col){const x=vector(a),y=vector(b),d=y.clone().sub(x),len=d.length();q.setFromUnitVectors(UP,d.normalize());part(new THREE.CylinderGeometry(r2,r1,len,7),x.lerp(y,.5),col,q)}
 const rod=[[.14,.13,.05],[.19,.79,.05],[.32,1.55,.08],[.53,2.08,.12]];for(let i=0;i<3;i++)stick(rod[i],rod[i+1],.024-i*.006,.018-i*.006,0x9f8654);
 stick([.14,.12,.05],[.16,.45,.05],.033,.033,0x4c4b35);
 for(let i=0;i<3;i++){let y=.35+i*.57;part(new THREE.TorusGeometry(.023,.0038,4,12),new THREE.Vector3(.16+i*.10,y,.05),0x473f30,new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),Math.PI/2))}
 const basket=new THREE.Vector3(-.10,0,-.04),radius=t=>.117+.029*Math.sin(Math.PI*t)-.018*t;
 part(new THREE.LatheGeometry(Array.from({length:13},(_,i)=>new THREE.Vector2(radius(i/12),.017+.245*i/12)),26),basket,0x856c46);
 part(new THREE.CylinderGeometry(.11,.105,.015,22),basket.clone().add(new THREE.Vector3(0,.01,0)),0x5f4f36);
 for(let i=0;i<12;i++){let t=i/12;part(new THREE.TorusGeometry(radius(t)+.001,.003,4,28),basket.clone().add(new THREE.Vector3(0,.017+.245*t,0)),i%4?0x9d8253:0x5b4933,new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),Math.PI/2))}
 for(let j=0;j<12;j++){let a=j/12*TAU;stick([basket.x+.117*Math.cos(a),.02,basket.z+.117*Math.sin(a)],[basket.x+.10*Math.cos(a),.262,basket.z+.10*Math.sin(a)],.003,.003,0xb5996b)}
 const arch=new THREE.CatmullRomCurve3(Array.from({length:10},(_,i)=>{let t=i/9*Math.PI;return new THREE.Vector3(basket.x+.10*Math.cos(t),.266+.105*Math.sin(t),basket.z)}));part(new THREE.TubeGeometry(arch,12,.006,5,false),new THREE.Vector3(),0x695638);
 part(new THREE.BoxGeometry(.32,.053,.18),new THREE.Vector3(.09,.035,.16),0x625743);const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.computeBoundingSphere();return g
}
function fishGeometry(){const g=new THREE.SphereGeometry(1,17,11),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);p.setXYZ(i,x*.38*(.76+.22*(1-z)),y*.48*(.88+.12*(1-z)),z)}g.computeVertexNormals();return g}
function finGeometry(){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,0,.38,-.62,0,.07,-.34,0,0,0,0,.07,-.34,0,-.07,-.34,0,0,0,0,-.07,-.34,0,-.38,-.62],3));g.computeVertexNormals();return g}
function snapshotWith(s,c,d){const next=cleanSnapshot(s);next.pending=null;next.history=next.history.filter(h=>h.id!==c.id);next.history.push({id:c.id,destination:d,species:c.species,day:c.caughtDay});if(next.history.length>24)next.history.shift();if(d==='inventory')next.taken++;if(d==='tank')next.kept++;if(d==='release')next.released++;return next}
export function buildFishing(scene,{engine,life,tank,notify=()=>{},onChange,snapshot,spots=FISHING_SPOTS,environment,heightAt,random=Math.random}={}){
 if(!scene||!engine?.camera)throw Error('垂钓需要场景视点');
 const camera=engine.camera,stage=engine.renderer?.domElement||document.querySelector('#stage canvas'),group=new THREE.Group();group.name='临流四处钓位';scene.add(group);
 const S=spots.map(s=>({...s,origin:s.origin.slice(),water:s.water.slice()})),byId=new Map(S.map(s=>[s.id,s])),stations={};const geo=makeStationGeometry(),propMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.91});
 for(const s of S){const m=new THREE.Mesh(geo,propMat);const xyz=s.origin.slice();if(typeof heightAt==='function'&&finite(heightAt(xyz[0],xyz[2])))xyz[1]=heightAt(xyz[0],xyz[2]);m.position.fromArray(xyz);m.rotation.y=Math.atan2(s.water[0]-xyz[0],s.water[2]-xyz[2])+.36;m.castShadow=false;m.receiveShadow=true;m.name='竿与柳篓 · '+s.label;m.userData.interact={type:'fishing',id:s.id,label:'垂钓 · '+s.label};group.add(m);s.origin=xyz;stations['fishing-'+s.id]={name:s.label+'钓位',label:s.label+'钓位',position:s.view.position.slice(),target:s.view.target.slice(),desc:'走到水畔，点竹竿与柳篓开始垂钓。'}}
 // The dynamic rig is only visible and updated during a session, with no
 // shadows, no per-frame allocations and no forced high-frequency renderer wakeups.
 const rig=marked(new THREE.Group());rig.name='手中竹竿与浮漂';rig.visible=false;scene.add(rig);
 const mats=[],geos=[];function material(c,o={}){const m=new THREE.MeshBasicMaterial({color:c,...o});mats.push(m);return m}function mesh(g,m){geos.push(g);const o=marked(new THREE.Mesh(g,m));rig.add(o);o.castShadow=o.receiveShadow=false;return o}
 const bamboo=new THREE.MeshStandardMaterial({color:0xb99b5d,roughness:.57,vertexColors:true}),handle=new THREE.MeshStandardMaterial({color:0x584b34,roughness:.87}),corkRed=material(0xa84435),corkCream=material(0xeeddbd),finMat=material(0x82876c,{side:THREE.DoubleSide}),bodyMat=new THREE.MeshStandardMaterial({color:0xb9b5a1,roughness:.55,metalness:.06});mats.push(bodyMat);
 mats.push(bamboo,handle);
 const handleMesh=mesh(new THREE.CylinderGeometry(.011,.014,1,9),handle);
 const ROD_N=20,ROD_K=8,rodGeo=new THREE.BufferGeometry(),rodP=new Float32Array((ROD_N+1)*ROD_K*3),rodN=new Float32Array(rodP.length),rodC=new Float32Array(rodP.length),rodI=[];
 const ringCos=Array.from({length:ROD_K},(_,j)=>Math.cos(j/ROD_K*TAU)),ringSin=Array.from({length:ROD_K},(_,j)=>Math.sin(j/ROD_K*TAU));
 for(let i=0;i<=ROD_N;i++)for(let j=0;j<ROD_K;j++){const ix=(i*ROD_K+j)*3,t=i/ROD_N,band=[.25,.5,.75].some(x=>Math.abs(t-x)<.017)?.69:.91+.09*Math.sin(j*.82);rodC[ix]=band;rodC[ix+1]=band*.98;rodC[ix+2]=band*.89;if(i<ROD_N){const a=i*ROD_K+j,b=i*ROD_K+(j+1)%ROD_K,c=(i+1)*ROD_K+j,d=(i+1)*ROD_K+(j+1)%ROD_K;rodI.push(a,c,b,b,c,d)}}
 rodGeo.setAttribute('position',new THREE.BufferAttribute(rodP,3));rodGeo.setAttribute('normal',new THREE.BufferAttribute(rodN,3));rodGeo.setAttribute('color',new THREE.BufferAttribute(rodC,3));rodGeo.setIndex(rodI);const rodMesh=mesh(rodGeo,bamboo);rodMesh.frustumCulled=false;
 const lineGeo=new THREE.BufferGeometry(),linePos=new Float32Array(16*3);lineGeo.setAttribute('position',new THREE.BufferAttribute(linePos,3));const lineMat=new THREE.LineBasicMaterial({color:0xe1e0cb,transparent:true,opacity:.76,depthWrite:false});mats.push(lineMat);geos.push(lineGeo);const line=marked(new THREE.Line(lineGeo,lineMat));line.frustumCulled=false;rig.add(line);
 const bobber=marked(new THREE.Group());rig.add(bobber);const floatBottom=new THREE.Mesh(new THREE.CapsuleGeometry(.023,.045,3,9),corkCream),floatTop=new THREE.Mesh(new THREE.SphereGeometry(.026,10,7),corkRed);floatBottom.position.y=.015;floatTop.position.y=.050;bobber.add(floatBottom,floatTop);geos.push(floatBottom.geometry,floatTop.geometry);
 const ripples=[];for(let i=0;i<2;i++){const m=material(0xd7e0d2,{transparent:true,opacity:.28,depthWrite:false,side:THREE.FrontSide});const r=mesh(new THREE.RingGeometry(.93,1,24),m);r.rotation.x=-Math.PI/2;r.visible=false;ripples.push(r)}
 const fish=marked(new THREE.Group());rig.add(fish);const fb=new THREE.Mesh(fishGeometry(),bodyMat),ft=new THREE.Mesh(finGeometry(),finMat);ft.position.z=-.84;fish.add(fb,ft);geos.push(fb.geometry,ft.geometry);fish.visible=false;
 const root=el('div','fxfish-root');root.hidden=true;root.innerHTML=`<section class="fxfish-ui" role="dialog" aria-modal="true" aria-label="临流垂钓">
 <div class="fxfish-gesture" aria-label="水面抛竿和提竿区域"></div>
 <header class="fxfish-head"><div><small>拂雪 · 临流垂钓</small><h2></h2><span class="fxfish-climate"></span></div><button type="button" data-fish="close" aria-label="收竿返回">收竿 ×</button></header>
 <div class="fxfish-cue" aria-hidden="true" hidden><span></span></div>
 <div class="fxfish-control"><div class="fxfish-status" role="status" aria-live="polite"></div><div class="fxfish-meter" hidden><div class="fxfish-meter-row"><span class="fxfish-meter-name">抛竿力度</span><span class="fxfish-meter-val"></span></div><div class="fxfish-track"><i></i></div></div><div class="fxfish-meter fxfish-reel-progress" hidden><div class="fxfish-meter-row"><span>起鱼</span><span class="fxfish-progress-val"></span></div><div class="fxfish-track"><i></i></div></div><button type="button" class="fxfish-grip" aria-label="握竿，按住抛竿" data-fish="grip">按住抛竿</button><small class="fxfish-gesture-help"></small></div>
 <div class="fxfish-catch" hidden><p class="fxfish-catch-small">浮漂归岸 · 一尾收获</p><h3></h3><p class="fxfish-measure"></p><p class="fxfish-jar-note"></p><div class="fxfish-choices"><button type="button" data-fish="tank">养鱼 · 入缸</button><button type="button" data-fish="inventory">庖厨 · 收鱼</button><button type="button" data-fish="release">归水 · 放生</button></div></div>
 </section>`;document.body.append(root);
 if(!document.querySelector('link[data-fuxue-fishing]')){const l=el('link');l.rel='stylesheet';l.href=CSS.href;l.dataset.fuxueFishing='';document.head.append(l)}
 const qs=s=>root.querySelector(s),grip=qs('.fxfish-grip'),gesture=qs('.fxfish-gesture'),status=qs('.fxfish-status'),meter=qs('.fxfish-meter'),reelMeter=qs('.fxfish-reel-progress'),bar=meter.querySelector('i'),reelBar=reelMeter.querySelector('i'),cue=qs('.fxfish-cue'),catchCard=qs('.fxfish-catch');
 let data=cleanSnapshot(snapshot??life?.getSnapshot?.('fishing')??loadLocal()),round=new FishingRound({random}),active=null,focused=null,frame=0,lastTick=0,lastUI=0,lastPhase='',pointer=null,aim=null,lateral=0,castTarget=null,nearTarget=null,splashAt=-99,elapsedVisual=0,settling=false,disposed=false,keyboardHeld=false,previousFov=null,lastClock=0;
 const ray=new THREE.Raycaster(),ndc=new THREE.Vector2(),plane=new THREE.Plane(UP,.60),hit=new THREE.Vector3(),tip=new THREE.Vector3(),base=new THREE.Vector3(),mid=new THREE.Vector3(),upper=new THREE.Vector3(),direction=new THREE.Vector3(),point=new THREE.Vector3(),tmp=new THREE.Vector3(),q=new THREE.Quaternion(),pCurve=new THREE.Vector3(),tCurve=new THREE.Vector3(),uCurve=new THREE.Vector3(),vCurve=new THREE.Vector3(),crossCurve=new THREE.Vector3(),ctrl1=new THREE.Vector3(),ctrl2=new THREE.Vector3();
 function env(){
  const e=typeof environment==='function'?environment():environment,visual={...(engine.getEnvironment?.()||{}),...(e||{})},s=life?.getState?.()||{},clock=life?.getClock?.()||{};
  let h=clock.hour??s.hour;if(!finite(h)){const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Shanghai',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date()),take=k=>Number(parts.find(p=>p.type===k)?.value||0);h=take('hour')+take('minute')/60+take('second')/3600}
  let season=s.season||clock.season;if(!seasons.includes(season)){const month=Number(new Intl.DateTimeFormat('en',{timeZone:'Asia/Shanghai',month:'numeric'}).format(new Date()));season=month>=3&&month<=5?'spring':month>=6&&month<=8?'summer':month>=9&&month<=11?'autumn':'winter'}
  // Visual time/season previews never improve the actual resource odds. Weather
  // is used when the live clock supplies it; otherwise use neutral conditions.
  return {...visual,hour:h,season,weather:clock.weather||s.weather||(clock.live===true&&visual.liveWeather?visual.liveWeather:'clear')}
 }
 function renderClock(){if(!active)return;const c=climate(env());qs('.fxfish-climate').textContent=(seasonName[c.season]||'')+' · '+String(Math.floor(c.hour)).padStart(2,'0')+':'+String(Math.floor((c.hour%1)*60)).padStart(2,'0');lastClock=performance.now()}
 function save(){saveLocal(data);if(typeof onChange==='function')onChange(cleanSnapshot(data));else life?.setSnapshot?.('fishing',cleanSnapshot(data))}
 function wake(){engine.invalidate?.(false)}
 function emit(type){document.dispatchEvent(new CustomEvent('fuxue:fishing-action',{detail:{type,spot:active?.id,position:(castTarget||nearTarget)?.toArray()||active?.water?.slice()}}))}
 function phaseText(){switch(round.phase){case'ready':return '握住竹竿，向水面轻抛';case'aim':return '松手抛竿，拖动可改变落点';case'casting':return '浮漂飞向水面……';case'waiting':return round.missed?'鱼未上钩，静候下一次沉漂。':'看着浮漂，静候鱼讯。';case'nibble':return '浮漂轻动，先别急。';case'bite':return '浮漂沉下！轻提竿';case'reeling':return round.tension>.86?'线太紧，松手缓一缓':round.tension>.69?'张力渐升，准备松手':'收线把鱼慢慢引到近岸';case'lost':return '线绷断，鱼游走了。可重抛。';case'landed':return '鱼已起岸';default:return ''}}
 function renderUI(force=false){if(!active)return;const phase=data.pending?'landed':round.phase;if(force||phase!==lastPhase){lastPhase=phase;root.dataset.phase=phase;
  status.textContent=phaseText();grip.textContent=['ready','lost','aim'].includes(phase)?(phase==='aim'?'松手抛竿':'执竿 · 抛线'):phase==='bite'?'提竿！':phase==='reeling'?'按住收线':phase==='nibble'?'轻候浮漂':phase==='waiting'?'等待鱼讯':'正在抛竿';grip.disabled=['casting','waiting','nibble','landed'].includes(phase);grip.setAttribute('aria-label',grip.textContent);
  meter.hidden=!(phase==='aim'||phase==='reeling'||phase==='bite');reelMeter.hidden=phase!=='reeling';meter.querySelector('.fxfish-meter-name').textContent=phase==='reeling'?'鱼线张力':phase==='bite'?'提竿时机':'抛竿力度';
  qs('.fxfish-gesture-help').textContent=phase==='reeling'?'按住收线，张力高时松手；空格键亦可。':phase==='bite'?'现在触水面或点提竿。':phase==='ready'||phase==='lost'?'触水面或握竿，按住蓄力；松手即抛。':phase==='aim'?'左右拖动调方向；松手定远近。':'慢下来，听听流水。';
  catchCard.hidden=phase!=='landed';qs('.fxfish-control').hidden=phase==='landed';cue.hidden=!(phase==='bite'||phase==='nibble');cue.querySelector('span').textContent=phase==='bite'?'沉漂 · 提竿':'试饵';
 }
  if(phase==='aim'||phase==='reeling'||phase==='bite'){const m=phase==='aim'?round.charge:phase==='bite'?1-round.elapsed/Math.max(1,round.biteWindow):clamp(round.tension,0,1);bar.style.width=Math.round(m*100)+'%';meter.querySelector('.fxfish-meter-val').textContent=Math.round(m*100)+'%';meter.dataset.warn=phase==='reeling'?(m>.84?'high':m>.69?'mid':'low'):'low'}
  if(phase==='reeling'){reelBar.style.width=Math.round(round.progress*100)+'%';qs('.fxfish-progress-val').textContent=Math.round(round.progress*100)+'%';const text=phaseText();if(status.textContent!==text)status.textContent=text}
  if(phase==='landed'&&data.pending){const c=data.pending;catchCard.querySelector('h3').textContent=c.name;catchCard.querySelector('.fxfish-measure').textContent=c.length.toFixed(1)+' 厘米 · '+c.weight+' 克 · '+c.quality;const keep=tank?.canKeep?!!tank.canKeep(c):!!tank?.addFish;qs('[data-fish=tank]').disabled=!keep||settling;qs('[data-fish=inventory]').disabled=settling;qs('[data-fish=release]').disabled=settling;catchCard.querySelector('.fxfish-jar-note').textContent=keep?'可携活鱼回庭院鱼缸，亦可放生。':'鱼缸暂不能容纳此鱼，可带回庖厨或放生。'}
 }
 function makePending(){if(data.pending||!round.landed)return;const live=life?.getState?.()||{},day=Math.floor(live.day||1),id=globalThis.crypto?.randomUUID?.()||'fish-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
  data.pending={id,species:round.landed.species,name:round.landed.name,length:round.landed.length,weight:round.landed.weight,quality:round.landed.quality,caughtDay:day,caughtDate:live.date||life?.getClock?.().date||null,spot:active.id};data.caught++;save();emit('land');wake()
 }
 function settle(destination){if(settling||!data.pending||!['inventory','tank','release'].includes(destination))return false;settling=true;const c=data.pending,next=snapshotWith(data,c,destination);renderUI(true);let success=false;const atomic=typeof life?.settleFish==='function';
  try{
   if(destination==='tank'){
    if(!tank){notify('鱼缸暂未布置。');return false}
    if(typeof life?.settleFish==='function'&&typeof tank.snapshotWithFish==='function'){const t=tank.snapshotWithFish(c);if(!t){notify('鱼缸已经满了或暂不能容纳。');return false}success=life.settleFish(c,next,{destination:'tank',tankSnapshot:t})===true;if(success)tank.loadSnapshot?.(life.getSnapshot?.('fishJar')||t,{persist:false})}
    else success=tank.hasFish?.(c.id)===true||tank.addFish?.(c)===true
   }else if(destination==='inventory'){
    // Refuse an inventory award if the same identified fish already lives in
    // the tank (for old, non-atomic save versions).
    if(tank?.hasFish?.(c.id)){notify('这尾鱼已经在庭前鱼缸里。');return false}
    if(typeof life?.settleFish==='function')success=life.settleFish(c,next,{destination:'inventory'})===true;
    else if(typeof life?.add==='function')success=life.add({fish:1},{journal:'临水垂钓，收获'+c.name+'一尾。'})!==false;
   }else success=typeof life?.settleFish==='function'?life.settleFish(c,next,{destination:'release'})===true:true;
   if(!success){notify('尚未完成保存，请再试一次。');return false}
   data=atomic?cleanSnapshot(life.getSnapshot?.('fishing')||next):next;if(atomic)saveLocal(data);else save();emit(destination==='tank'?'keep':destination==='release'?'release':'take');notify(destination==='tank'?c.name+'已养入庭前鱼缸。':destination==='inventory'?c.name+'已收入庖厨。':c.name+'游回河中了。');round.reset();castTarget=null;nearTarget=null;lastPhase='';wake();return true
  }finally{settling=false;renderUI(true)}
 }
 function simulate(t){if(!active||disposed)return;frame=requestAnimationFrame(simulate);if(document.hidden){lastTick=t;return}if(!lastTick){lastTick=t;return}const dt=(t-lastTick)/1000;if(dt<.048)return;lastTick=t;
  if(!data.pending){const event=round.step(dt);if(event){if(event==='splash'){splashAt=elapsedVisual;emit('splash')}if(event==='bite'){emit('bite');wake()}if(event==='snap'){emit('snap');wake()}if(event==='miss')emit('miss');if(event==='land')makePending();renderUI(true)}}
  if(t-lastUI>98&&!data.pending){lastUI=t;renderUI()}if(t-lastClock>15000)renderClock()
 }
 function aimFrom(x,y){const r=stage?.getBoundingClientRect();if(!r?.width||!r.height)return null;ndc.set((x-r.left)/r.width*2-1,-(y-r.top)/r.height*2+1);camera.updateMatrixWorld(true);ray.setFromCamera(ndc,camera);if(ray.ray.direction.y>=-.005)return null;const p=ray.ray.intersectPlane(plane,hit);return waterValid(p)?p.clone():null}
 function startGrip(x,y,pointerId){if(!active||data.pending)return false;const phase=round.phase;
  if(['ready','lost'].includes(phase)){round.beginAim();aim=finite(x)&&finite(y)?aimFrom(x,y):null;lateral=0;pointer={id:pointerId,x,y,sx:x,sy:y,time:performance.now(),phase:'aim'};renderUI(true);return true}
  if(phase==='bite'){round.strike();round.setReel(true);pointer={id:pointerId,phase:'reeling'};emit('hook');renderUI(true);wake();return true}
  if(phase==='reeling'){round.setReel(true);pointer={id:pointerId,phase:'reeling'};return true}return false
 }
 function moveGrip(x,y,pointerId){if(!pointer||pointer.id!==pointerId||pointer.phase!=='aim')return;pointer.x=x;pointer.y=y;if(finite(pointer.sx)&&finite(x))lateral=clamp((x-pointer.sx)/Math.max(240,stage.clientWidth||innerWidth)*1.6,-.56,.56);aim=aimFrom(x,y)||aim}
 function endGrip(pointerId,canceled=false){if(!pointer||pointer.id!==pointerId)return false;const p=pointer;pointer=null;
  if(p.phase==='aim'&&round.phase==='aim'){if(canceled){round.reset();renderUI(true);return false}
   const dragged=finite(p.x)&&finite(p.sx)?Math.hypot(p.x-p.sx,p.y-p.sy):0,held=(performance.now()-p.time)/1000,power=clamp(Math.max(round.charge,held/1.28,dragged/Math.max(210,innerHeight*.45))*.94+.07,.19,1);
   castTarget=castPoint(active,power,aim,lateral);nearTarget=landingPoint(active,castTarget);round.cast(power,env(),active.id);data.casts++;save();emit('cast');renderUI(true);wake();return true
  }
  round.setReel(false);return true
 }
 function pointerDown(e){if(e.button!==0||pointer)return;e.preventDefault();if(startGrip(e.clientX,e.clientY,e.pointerId))try{e.currentTarget.setPointerCapture(e.pointerId)}catch{}}
 function pointerMove(e){if(pointer?.id!==e.pointerId)return;e.preventDefault();moveGrip(e.clientX,e.clientY,e.pointerId)}
 function pointerUp(e){if(pointer?.id!==e.pointerId)return;e.preventDefault();endGrip(e.pointerId,e.type==='pointercancel'||e.type==='lostpointercapture')}
 for(const x of [gesture,grip]){x.addEventListener('pointerdown',pointerDown);x.addEventListener('pointermove',pointerMove);x.addEventListener('pointerup',pointerUp);x.addEventListener('pointercancel',pointerUp);x.addEventListener('lostpointercapture',pointerUp)}
 const keyboard=e=>{if(!active)return;if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close();return}
  if(e.key==='Tab'){const a=[...root.querySelectorAll('button:not(:disabled)')].filter(v=>v.offsetParent!==null);if(a.length){if(e.shiftKey&&document.activeElement===a[0]){e.preventDefault();a.at(-1).focus()}else if(!e.shiftKey&&document.activeElement===a.at(-1)){e.preventDefault();a[0].focus()}}return}
  if((e.code==='Space'||e.key===' '||e.code==='Enter'&&document.activeElement===grip)&&!e.repeat&&!data.pending){e.preventDefault();e.stopImmediatePropagation();keyboardHeld=true;startGrip(NaN,NaN,'keyboard')}}
 const keyboardUp=e=>{if(!active||!keyboardHeld||!(e.code==='Space'||e.key===' '||e.code==='Enter'))return;e.preventDefault();e.stopImmediatePropagation();keyboardHeld=false;endGrip('keyboard')};
 window.addEventListener('keydown',keyboard,true);window.addEventListener('keyup',keyboardUp,true);
 function visibility(){if(document.hidden){if(pointer)endGrip(pointer.id,true);round.setReel(false);keyboardHeld=false;lastTick=0}}document.addEventListener('visibilitychange',visibility);
 root.addEventListener('click',e=>{const b=e.target.closest('[data-fish]');if(!b)return;const act=b.dataset.fish;if(act==='close')close();else if(['tank','inventory','release'].includes(act))settle(act);else if(act==='grip'&&e.detail===0&&!data.pending&&!pointer){if(startGrip(NaN,NaN,'a11y'))endGrip('a11y')}});
 function open(id='east'){if(disposed)return false;const s=byId.get(id);if(!s)return false;if(active)return active.id===id;
  const pos=camera.position,dist=Math.hypot(pos.x-s.origin[0],pos.z-s.origin[2]);if(dist>4.1){notify('走到'+s.label+'，再点岸边竹竿开始垂钓。');return false}
  active=s;focused=document.activeElement;previousFov=engine.getFov?.();round=new FishingRound({random,env:env(),spot:id});elapsedVisual=0;castTarget=null;nearTarget=null;pointer=null;keyboardHeld=false;lastPhase='';splashAt=-99;root.hidden=false;rig.visible=true;
  if(data.pending){round.phase='landed';round.landed=data.pending;const p=byId.get(data.pending.spot)||s;castTarget=vector(p.water);nearTarget=landingPoint(s,castTarget)}
  qs('h2').textContent=s.label;renderClock();
  // Keep the real current walking position; only lean the gaze toward the water.
  const t=s.water.slice();t[1]+=.13;engine.goTo?.(pos.toArray(),t,.24);
  document.dispatchEvent(new CustomEvent('fuxue:fishing',{detail:{open:true,id}}));renderUI(true);(data.pending?qs('[data-fish=release]'):grip).focus({preventScroll:true});lastTick=0;lastUI=0;frame=requestAnimationFrame(simulate);wake();return true
 }
 function close(){if(!active)return false;const id=active.id;active=null;cancelAnimationFrame(frame);frame=0;pointer=null;keyboardHeld=false;round.setReel(false);root.hidden=true;rig.visible=false;save();document.dispatchEvent(new CustomEvent('fuxue:fishing',{detail:{open:false,id}}));focused?.isConnected&&focused.focus?.({preventScroll:true});focused=null;wake();return true}
 function segment(mesh,a,b){direction.subVectors(b,a);const length=direction.length();mesh.position.addVectors(a,b).multiplyScalar(.5);mesh.scale.set(1,length,1);if(length>.001)mesh.quaternion.setFromUnitVectors(UP,direction.normalize())}
 function update(dt=0,cam=camera,envState){if(!active||disposed)return;elapsedVisual+=Math.min(.22,dt||.016);cam.updateMatrixWorld(true);
  const phase=data.pending?'landed':round.phase,wind=['rain','snow','storm','drizzle'].includes(envState?.weather)?1.65:1,charge=phase==='aim'?round.charge:0,tension=phase==='reeling'?round.tension:0;
  base.set(.28,-.36,-.48).applyMatrix4(cam.matrixWorld);mid.set(.32,-.21-.09*charge,-.78).applyMatrix4(cam.matrixWorld);ctrl1.set(.35,-.05-.13*charge,-1.06).applyMatrix4(cam.matrixWorld);ctrl2.set(.36,.065-.21*charge-.04*tension,-1.37).applyMatrix4(cam.matrixWorld);tip.set(.37,.105-.28*charge-.15*tension,-1.77).applyMatrix4(cam.matrixWorld);segment(handleMesh,base,mid);
  // The bamboo shaft bends continuously, with tapered internodes, rather than
  // three angular cylinders. 168 vertices are rewritten only on rendered frames.
  for(let i=0;i<=ROD_N;i++){const t=i/ROD_N,s=1-t;
   pCurve.copy(mid).multiplyScalar(s*s*s).addScaledVector(ctrl1,3*s*s*t).addScaledVector(ctrl2,3*s*t*t).addScaledVector(tip,t*t*t);
   tCurve.copy(ctrl1).sub(mid).multiplyScalar(3*s*s);tmp.copy(ctrl2).sub(ctrl1);tCurve.addScaledVector(tmp,6*s*t);tmp.copy(tip).sub(ctrl2);tCurve.addScaledVector(tmp,3*t*t).normalize();
   uCurve.crossVectors(tCurve,UP).normalize();if(uCurve.lengthSq()<.001)uCurve.set(1,0,0);vCurve.crossVectors(tCurve,uCurve).normalize();const radius=lerp(.010,.0028,t);
   for(let j=0;j<ROD_K;j++){const k=(i*ROD_K+j)*3;crossCurve.copy(uCurve).multiplyScalar(ringCos[j]).addScaledVector(vCurve,ringSin[j]);rodP[k]=pCurve.x+radius*crossCurve.x;rodP[k+1]=pCurve.y+radius*crossCurve.y;rodP[k+2]=pCurve.z+radius*crossCurve.z;rodN[k]=crossCurve.x;rodN[k+1]=crossCurve.y;rodN[k+2]=crossCurve.z}
  }rodGeo.attributes.position.needsUpdate=true;rodGeo.attributes.normal.needsUpdate=true;
  const floating=['casting','waiting','nibble','bite','reeling','landed'].includes(phase)&&!!castTarget;bobber.visible=floating&&phase!=='landed';line.visible=floating&&phase!=='landed';fish.visible=phase==='landed'&&!!data.pending;
  let x=0,y=-.60,z=0;if(floating){const t=phase==='casting'?round.castProgress:phase==='reeling'?clamp(round.progress,0,1):0;point.copy(castTarget);
   if(phase==='casting'){point.lerpVectors(tip,castTarget,t);point.y+=Math.sin(t*Math.PI)*.85}
   else if(phase==='reeling'){point.lerp(nearTarget||castTarget,.94*t);point.x+=Math.sin(elapsedVisual*4.1)*.10*round.fight;point.z+=Math.cos(elapsedVisual*3.5)*.06*round.fight;point.y=-.60-.018*round.fight}
   else {point.x+=Math.sin(elapsedVisual*.86)*.026*wind;point.z+=Math.cos(elapsedVisual*.71)*.034*wind;point.y=castTarget.y+.012*Math.sin(elapsedVisual*3.2)-(phase==='bite'?.072:phase==='nibble'?.026*Math.abs(Math.sin(elapsedVisual*12)):0)}
   x=point.x;y=point.y;z=point.z;bobber.position.set(x,y,z);bobber.rotation.z=.07*Math.sin(elapsedVisual*3.6)+(phase==='nibble'?.22*Math.sin(elapsedVisual*13):0);
   for(let i=0;i<16;i++){const t=i/15;tmp.lerpVectors(tip,point,t);tmp.y-=Math.sin(Math.PI*t)*(.12*(1-clamp(tension,0,1)));linePos[i*3]=tmp.x;linePos[i*3+1]=tmp.y;linePos[i*3+2]=tmp.z}lineGeo.attributes.position.needsUpdate=true;
  }
  const pulse=phase==='nibble'||phase==='bite'||phase==='reeling'||elapsedVisual-splashAt<1.5;for(let i=0;i<ripples.length;i++){const o=ripples[i];o.visible=floating&&pulse&&phase!=='casting'&&phase!=='landed';if(o.visible){const a=(elapsedVisual*.70+i*.47)%1;o.position.set(x,-.595,z);o.scale.setScalar(.055+a*.35);o.material.opacity=.37*(1-a)}}
  if(fish.visible){const c=data.pending;bodyMat.color.set(FISH_SPECIES[c.species]?.color||0x999d8f);finMat.color.copy(bodyMat.color).multiplyScalar(.70);fish.position.set(-.20,-.19,-.60).applyMatrix4(cam.matrixWorld);fish.quaternion.copy(cam.quaternion).multiply(q.setFromAxisAngle(UP,Math.PI/2));fish.scale.setScalar(clamp(c.length/200,.05,.24));fish.rotation.z+=.012*Math.sin(elapsedVisual*4)}
  if(!cue.hidden&&floating){tmp.copy(bobber.position);tmp.y+=.13;tmp.project(cam);cue.style.left=clamp((tmp.x+1)*50,7,93)+'%';cue.style.top=clamp((1-tmp.y)*50,11,79)+'%'}
 }
 function interact(meta,obj,hit){if(meta?.type!=='fishing')return false;if(hit?.distance>4.2){notify('走近竹竿再垂钓。');return true}open(meta.id);return true}
 return {group,stations,spots:S,open,close,interact,update,isOpen:()=>!!active,settle,getSnapshot:()=>cleanSnapshot(data),loadSnapshot(s){if(active)close();data=cleanSnapshot(s);save();return true},getState:()=>({id:active?.id||null,phase:data.pending?'landed':active?round.phase:'idle',charge:round.charge,castPower:round.castPower,tension:round.tension,progress:round.progress,holding:round.holding,missed:round.missed,target:castTarget?.toArray()||null,pending:data.pending?{...data.pending}:null,stats:{caught:data.caught,released:data.released,kept:data.kept,taken:data.taken,casts:data.casts}}),dispose(){if(disposed)return;close();disposed=true;window.removeEventListener('keydown',keyboard,true);window.removeEventListener('keyup',keyboardUp,true);document.removeEventListener('visibilitychange',visibility);root.remove();scene.remove(group,rig);geo.dispose();propMat.dispose();for(const g of geos)g.dispose();for(const m of mats)m.dispose()}}
}
