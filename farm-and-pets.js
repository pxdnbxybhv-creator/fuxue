// 拂雪 · 田畴与伴侣。Real terrain-dependent plots, growing plants and textured animals.
import * as THREE from 'three';
const ASSET=new URL('./assets/farm/',import.meta.url),CSS=new URL('./farm-life.css',import.meta.url),TAU=Math.PI*2;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)},v=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const CH={spring:'春',summer:'夏',autumn:'秋',winter:'冬'},seasons=['spring','summer','autumn','winter'];
const seasonOf=x=>({春:'spring',春季:'spring',夏:'summer',夏季:'summer',秋:'autumn',秋季:'autumn',冬:'winter',冬季:'winter',fall:'autumn'}[x]||seasons[Number(x)]|| (seasons.includes(x)?x:'spring'));
export const FARM_CROPS={
 rice:{name:'水稻',days:4,season:['spring','summer'],amount:6,kind:'grass',color:0x608044,ripe:0xbf9e4b},
 wheat:{name:'小麦',days:3,season:['spring','autumn','winter'],amount:5,kind:'grass',color:0x748155,ripe:0xbca15a},
 bokchoy:{name:'青菜',days:2,season:['spring','autumn','winter'],amount:4,kind:'leaf',color:0x41683e},
 cabbage:{name:'包菜',days:3,season:['spring','autumn','winter'],amount:3,kind:'cabbage',color:0x7b985e},
 sweetPotato:{name:'红薯',days:3,season:['spring','summer','autumn'],amount:4,kind:'vine',color:0x4c7847},
 soybean:{name:'黄豆',days:3,season:['spring','summer'],amount:4,kind:'bean',color:0x66834b},
 lotusRoot:{name:'莲藕',days:4,season:['spring','summer'],amount:3,kind:'lotus',color:0x53794e},
 teaLeaf:{name:'茶叶',days:3,season:['spring','summer','autumn'],amount:5,kind:'tea',color:0x365f38},
 mushroom:{name:'香菇',days:2,season:['spring','autumn','winter'],amount:3,kind:'fungus',color:0x947458}
};
const seeds=Object.fromEntries(Object.keys(FARM_CROPS).map(k=>['seed-'+k,3]));
const defaults=()=>({day:1,season:'spring',inventory:{...seeds,rice:6,wheat:4,fish:2,egg:0},energy:100});
const memory={get(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},set(k,d){try{localStorage.setItem(k,JSON.stringify(d));return true}catch{return false}}};
function fallbackLife(){let state=memory.get('fuxue.farm.fallback.v3',defaults());const save=()=>memory.set('fuxue.farm.fallback.v3',state);return{getState:()=>state,consume(cost){if(Object.entries(cost).some(([k,n])=>(state.inventory[k]||0)<n))return false;for(const [k,n] of Object.entries(cost))state.inventory[k]-=n;save();return true},add(items){for(const [k,n] of Object.entries(items))state.inventory[k]=(state.inventory[k]||0)+n;save();return true},advanceDays(n=1){state.day+=n;save();return state.day}}}
function rand(seed){return()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}}
function node(tag,cls,text){const e=document.createElement(tag);e.className=cls||'';if(text!==undefined)e.textContent=text;return e}
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
function tex(c,color=true){const t=new THREE.CanvasTexture(c);if(color)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t}
function soilTexture(){const c=canvas(512,512),x=c.getContext('2d'),r=rand(8437);x.fillStyle='#63503a';x.fillRect(0,0,512,512);for(let i=0;i<14500;i++){const a=r()*512,b=r()*512,w=.7+r()*4.5,h=.7+r()*2.8;x.fillStyle=i%3===0?'#b6a08025':i%3===1?'#342b2235':'#80664750';x.beginPath();x.ellipse(a,b,w,h,r()*Math.PI,0,TAU);x.fill()}for(let i=0;i<190;i++){const a=r()*512,b=r()*512,q=1+r()*4;x.fillStyle='#2d251b55';x.fillRect(a,b,q,q*.45);x.fillStyle='#b1a18655';x.fillRect(a,b-1,q,.7)}return tex(c)}
function woodTexture(){const c=canvas(512,128),x=c.getContext('2d'),r=rand(2332);x.fillStyle='#847054';x.fillRect(0,0,512,128);for(let i=0;i<250;i++){let y=r()*128;x.strokeStyle=i%2?'#b3a08155':'#40352430';x.lineWidth=.4+r()*1.65;x.beginPath();x.moveTo(0,y);x.bezierCurveTo(170,y+r()*3,340,y-r()*5,512,y+r()*2);x.stroke()}return tex(c)}
function shadowTexture(){const c=canvas(64,64),x=c.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'#1f211b80');g.addColorStop(.45,'#24271e4d');g.addColorStop(1,'#24271e00');x.fillStyle=g;x.fillRect(0,0,64,64);return tex(c)}
function leafGeometry(type='leaf',N=12,M=6){
 const p=[],uv=[],indices=[],cols=[];const color=new THREE.Color();
 for(let j=0;j<=N;j++)for(let i=0;i<=M;i++){
  const t=j/N,u=i/M*2-1,w=(type==='grass'?Math.sin(Math.PI*t)**.65*.037:type==='lotus'?Math.sqrt(Math.max(0,1-(t*2-1)**2))*.50:Math.sin(Math.PI*t)**.76*.40);
  const ripple=Math.sin(t*25+u*6)*.012*Math.abs(u),curve=type==='grass'?t*.65-t*t*.38:type==='lotus'?.08*Math.sin(Math.PI*t):t*.48-.50*t*t;
  p.push(u*w,curve+(1-Math.abs(u))*.065*Math.sin(Math.PI*t)+ripple,t);
  uv.push(i/M,t);const a=.82+.13*Math.sin(Math.PI*t)+.045*Math.cos(u*6)+(Math.abs(u)<.10?.19:0);color.setRGB(a,a*.995,a*.90);cols.push(color.r,color.g,color.b)
 }
 for(let j=0;j<N;j++)for(let i=0;i<M;i++){const a=j*(M+1)+i,b=a+1,c=a+M+1,d=c+1;indices.push(a,c,b,b,c,d)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));g.setIndex(indices);g.computeVertexNormals();return g
}
function leafTexture(){const c=canvas(128,256),x=c.getContext('2d'),r=rand(7472),g=x.createLinearGradient(0,0,128,0);g.addColorStop(0,'#c5c8a0');g.addColorStop(.42,'#ebebd2');g.addColorStop(.50,'#fffde7');g.addColorStop(.58,'#dedfc3');g.addColorStop(1,'#aeb58e');x.fillStyle=g;x.fillRect(0,0,128,256);
 x.strokeStyle='#f8f4d769';x.lineWidth=2.2;x.beginPath();x.moveTo(64,0);x.lineTo(64,256);x.stroke();for(let i=0;i<14;i++){const y=16+i*16;x.lineWidth=1.0;x.strokeStyle='#f4eac860';for(const s of [-1,1]){x.beginPath();x.moveTo(64,y);x.quadraticCurveTo(64+s*25,y+18,64+s*63,y+37);x.stroke()}}for(let i=0;i<2200;i++){x.fillStyle=r()>.5?'#ffffff12':'#47583d14';x.fillRect(r()*128,r()*256,r()*2+.3,r()*2+.3)}return tex(c)}
// This is a narrowly scoped local glTF reader for the three bundled CC0 files:
// one mesh, one primitive, float attributes, integer indices, embedded JPEGs.
async function loadAnimal(file,height,kind){
 const res=await fetch(new URL(file,ASSET));if(!res.ok)throw Error('模型载入失败 '+file);const ab=await res.arrayBuffer(),dv=new DataView(ab);if(dv.getUint32(0,true)!==0x46546c67||dv.getUint32(4,true)!==2)throw Error('非 GLB 2');const len=dv.getUint32(12,true),j=JSON.parse(new TextDecoder().decode(new Uint8Array(ab,20,len))),offset=28+len;
 const primitive=j.meshes[0].primitives[0],get=a=>{const info=j.accessors[a],view=j.bufferViews[info.bufferView],len=info.count*({SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[info.type]),ctor={5126:Float32Array,5125:Uint32Array,5123:Uint16Array,5121:Uint8Array}[info.componentType];if(!ctor||view.byteStride)throw Error('不支持的本地模型布局');return new ctor(ab,offset+(view.byteOffset||0)+(info.byteOffset||0),len).slice()};
 const pos=get(primitive.attributes.POSITION),norm=get(primitive.attributes.NORMAL),uv=get(primitive.attributes.TEXCOORD_0),idx=get(primitive.indices),a=j.accessors[primitive.attributes.POSITION],min=a.min,max=a.max,scale=height/(max[1]-min[1]),cx=(min[0]+max[0])/2,cz=(min[2]+max[2])/2,length=(max[2]-min[2])*scale,width=(max[0]-min[0])*scale;
 for(let i=0;i<pos.length;i+=3){pos[i]=(pos[i]-cx)*scale;pos[i+1]=(pos[i+1]-min[1])*scale;pos[i+2]=(pos[i+2]-cz)*scale}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('normal',new THREE.BufferAttribute(norm,3));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setIndex(new THREE.BufferAttribute(idx,1));g.computeBoundingSphere();g.computeBoundingBox();
 // Four mild relative morphs: alternating leg reach, head dipping, petting response.
 const morph=[new Float32Array(pos.length),new Float32Array(pos.length),new Float32Array(pos.length),new Float32Array(pos.length)];
 for(let i=0;i<pos.length;i+=3){const x=pos[i],y=pos[i+1],z=pos[i+2],yn=y/height,zn=z/length,side=x>=0?1:-1,foot=(1-smooth(.12,.48,yn)),front=kind==='cat'?(zn>0?1:-1):1,phase=side*front;
  for(let k=0;k<2;k++){const sign=phase*(k===0?1:-1);morph[k][i+2]=sign*height*(kind==='cat'?.13:.12)*foot;morph[k][i+1]=height*.075*foot*(sign>0?1:0)}
  const head=smooth(.42,.78,yn)*smooth(-.03,.24,zn),py=height*.50,pz=length*.10,angle=kind==='cat'?.30:.55,dy=y-py,dz=z-pz;
  morph[2][i+1]=head*(Math.cos(angle)*dy-Math.sin(angle)*dz-dy);morph[2][i+2]=head*(Math.sin(angle)*dy+Math.cos(angle)*dz-dz);
  const wag=kind==='cat'?smooth(.05,.45,-zn)*smooth(.10,.5,yn):0;morph[3][i]=height*(.09*head+.10*wag);morph[3][i+1]=height*.008*Math.sin(yn*Math.PI)*head
 }
 g.morphTargetsRelative=true;g.morphAttributes.position=morph.map(v=>new THREE.BufferAttribute(v,3));
 async function imageTexture(n,color){const im=j.images[j.textures[n].source],bv=j.bufferViews[im.bufferView],blob=new Blob([new Uint8Array(ab,offset+(bv.byteOffset||0),bv.byteLength)],{type:im.mimeType});const url=URL.createObjectURL(blob);
  try{const image=await new Promise((resolve,reject)=>{const el=new Image();el.onload=()=>resolve(el);el.onerror=reject;el.src=url});const t=new THREE.Texture(image);t.colorSpace=color?THREE.SRGBColorSpace:THREE.NoColorSpace;t.flipY=false;t.anisotropy=4;t.needsUpdate=true;return t}finally{URL.revokeObjectURL(url)}}
 const [map,roughnessMap,normalMap]=await Promise.all([imageTexture(0,true),imageTexture(1,false),imageTexture(2,false)]);
 const material=new THREE.MeshStandardMaterial({map,roughnessMap,normalMap,normalScale:new THREE.Vector2(.62,.62),roughness:1,metalness:0,color:0xffffff});
 return {g,material,width,length,height,textures:[map,roughnessMap,normalMap]}
}
const plotIds=Array.from({length:6},(_,i)=>'plot-'+(i+1));
const animalDefs=[
 {id:'hen-1',name:'麦穗',kind:'hen',start:[6.20,11.25],speed:.30},
 {id:'hen-2',name:'栗子',kind:'hen',start:[7.60,12.20],speed:.28},
 {id:'duck-1',name:'白露',kind:'duck',start:[5.80,13.40],speed:.25},
 {id:'duck-2',name:'小雪',kind:'duck',start:[7.68,14.15],speed:.25},
 {id:'cat-1',name:'墨团',kind:'cat',start:[9.15,11.00],speed:.43}
];
const labels={hen:'母鸡',duck:'白鸭',cat:'灰猫'};
export async function buildFarmAndPets(scene,options={}){
 const life=options.life?.getState?options.life:options.getState?options:fallbackLife(),notify=options.notify||(()=>{}),changed=options.onChange||(()=>{}),ground=typeof options.heightAt==='function'?options.heightAt:()=>0;
 const heightAt=(x,z)=>{const y=Number(ground(x,z));return Number.isFinite(y)?y:0},root=new THREE.Group();root.name='田园与小院动物';scene.add(root);
 const modelResult=await Promise.allSettled([loadAnimal('barred-rock-chicken.glb',.44,'hen'),loadAnimal('farm-duck.glb',.38,'duck'),loadAnimal('russian-blue-cat.glb',.33,'cat')]);
 const models={},assetErrors=[];['hen','duck','cat'].forEach((k,i)=>{if(modelResult[i].status==='fulfilled')models[k]=modelResult[i].value;else assetErrors.push(k+': '+String(modelResult[i].reason))});if(assetErrors.length)console.warn('田园动物素材：',assetErrors);
 const state=()=>life.getState?.()||defaults(),clock=()=>life.getClock?.()||state(),initial=clock(),day=()=>Math.max(1,Math.floor(clock().day||1)),season=()=>seasonOf(clock().season),inv=()=>state().inventory||{},consume=cost=>life.consume?.(cost)===true,add=(items,meta)=>typeof life.add==='function'&&life.add(items,meta)!==false;
 const local=options.snapshot||memory.get('fuxue.farm.v3',{}),plots=[],creatures=[],colliders=[],stations={farm:{position:[.1,1.6,7.85],target:[.05,.15,11.95]},animals:{position:[7.10,1.6,9.35],target:[7.55,.22,12.65]}};
 let seenDay=Number.isInteger(local.seenDay)?Math.min(local.seenDay,day()):day(),seenSeason=seasonOf(local.seenSeason||initial.season),weather='clear',disposed=false,active=null,lastFocus=null,elapsed=0,lastClockCheck=-Infinity;
 const updateStats={frames:0,clockChecks:0,animalSteps:0,morphSteps:0,farSkips:0,lodChanges:0,plotBuilds:0,soilUpdates:0,saves:0};
 const soilMap=soilTexture(),leafMap=leafTexture(),woodMap=woodTexture(),shadowMap=shadowTexture(),materials=[],geometries=[];
 const mat=o=>{const m=new THREE.MeshStandardMaterial(o);materials.push(m);return m};
 const geo=g=>{geometries.push(g);return g};
 const soilSide=mat({map:soilMap,color:0x60513e,roughness:1}),wood=mat({map:woodMap,color:0x948363,roughness:.95}),darkWood=mat({map:woodMap,color:0x6b5b48,roughness:.92}),roof=mat({color:0x5b615b,roughness:.87}),ceramic=mat({color:0x798b80,roughness:.43}),eggMat=mat({color:0xeee4cf,roughness:.64}),grainMat=mat({color:0xb69b62,roughness:.92}),straw=mat({color:0xa68a56,roughness:.98});
 const leafGeo=geo(leafGeometry()),grassGeo=geo(leafGeometry('grass')),lotusGeo=geo(new THREE.CircleGeometry(1,28,0,TAU-.17)),sphere=geo(new THREE.SphereGeometry(1,12,8)),stemGeo=geo(new THREE.CylinderGeometry(.007,.010,1,6)),grainGeo=geo(new THREE.SphereGeometry(1,7,5)),boxGeo=geo(new THREE.BoxGeometry(1,1,1)),ringGeo=geo(new THREE.TorusGeometry(1,.1,6,32));
 lotusGeo.setAttribute('color',new THREE.Float32BufferAttribute(new Float32Array(lotusGeo.attributes.position.count*3).fill(1),3));
 // Keep every plant, random transform, material, and the longitudinal midrib. At
 // garden distance the narrow cross-leaf facets occupy less than a pixel.
 const fineLeafToFar=new Map([[leafGeo,geo(leafGeometry('leaf',6,2))],[grassGeo,geo(leafGeometry('grass',6,2))]]);
 // Matching conservative local bounds let the instance batch retain its
 // cached bounds forever; a transition must not loop over hundreds of leaves.
 for(const [fine,far] of fineLeafToFar){fine.computeBoundingSphere();far.computeBoundingSphere();fine.boundingSphere.union(far.boundingSphere);far.boundingSphere.copy(fine.boundingSphere);fine.computeBoundingBox();far.computeBoundingBox();fine.boundingBox.union(far.boundingBox);far.boundingBox.copy(fine.boundingBox);}
 let lastLodX=Infinity,lastLodZ=Infinity;
 const shadowMat=new THREE.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false,opacity:.85,polygonOffset:true,polygonOffsetFactor:-1});materials.push(shadowMat);const shadowGeo=geo(new THREE.PlaneGeometry(1,1));
 const cropMats=new Map(),cropMaterials=(id)=>{if(cropMats.has(id))return cropMats.get(id);const crop=FARM_CROPS[id],leaf=mat({color:crop.color,map:leafMap,side:THREE.DoubleSide,vertexColors:true,roughness:.78}),stem=mat({color:0x829457,roughness:.85}),fruit=mat({color:crop.ripe|| (id==='soybean'?0x657d40:id==='lotusRoot'?0xd8a29b:0xd5c29a),roughness:.78}),m={leaf,stem,fruit};cropMats.set(id,m);return m};
 function mesh(parent,g,m,x,y,z,sx=1,sy=1,sz=1){const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
 function box(parent,x,y,z,w,h,d,m=wood){return mesh(parent,boxGeo,m,x,y,z,w,h,d)}
 function rod(parent,a,b,r,m=wood){const p=v(...a),q=v(...b),line=q.clone().sub(p),g=geo(new THREE.CylinderGeometry(r*.86,r,line.length(),8));const m0=mesh(parent,g,m,...p.clone().add(q).multiplyScalar(.5).toArray());m0.quaternion.setFromUnitVectors(v(0,1,0),line.normalize());return m0}
 const gx=[-2.15,2.27],gz=[9.76,12.02,14.27],plotW=2.22,plotD=1.69;
 const initialCrops=Object.keys(FARM_CROPS).filter(k=>FARM_CROPS[k].season.includes(season()));
 function setupPlot(i){
  const x=gx[i%2],z=gz[Math.floor(i/2)],y=heightAt(x,z),id=plotIds[i],g=new THREE.Group();g.position.set(x,y,z);g.name='田垄 '+(i+1);g.userData.interact={type:'farm',id,label:'田垄 '+(i+1)};root.add(g);
  const base=box(g,0,.030,0,plotW,.060,plotD,soilSide);const topGeo=geo(new THREE.PlaneGeometry(plotW,plotD,32,28));topGeo.rotateX(-Math.PI/2);const attr=topGeo.attributes.position,r=rand(150+i*903);
  for(let j=0;j<attr.count;j++){const dx=attr.getX(j),dz=attr.getZ(j);attr.setY(j,.086+.014*Math.cos((dx/plotW+.5)*TAU*5)+r()*.005+(heightAt(x+dx,z+dz)-y)*.7)}topGeo.computeVertexNormals();
  const topMat=mat({map:soilMap,color:0xd3c5ad,roughness:.99}),top=mesh(g,topGeo,topMat,0,0,0);top.castShadow=false;
  const cropGroup=new THREE.Group();cropGroup.position.y=.100;g.add(cropGroup);
  const waterMat=new THREE.MeshPhysicalMaterial({color:0x777b5e,transparent:true,opacity:.49,roughness:.19,metalness:.08,depthWrite:false});materials.push(waterMat);
  const puddle=mesh(g,geo(new THREE.PlaneGeometry(plotW-.12,plotD-.12)),waterMat,0,.102,0);puddle.rotation.x=-Math.PI/2;puddle.visible=false;puddle.castShadow=false;
  // Low wooden marker is part of the actual plot, not a floating UI label.
  box(g,plotW/2-.08,.18,plotD/2-.055,.045,.25,.045,wood);box(g,plotW/2-.08,.29,plotD/2-.055,.16,.092,.017,darkWood);
  const old=Array.isArray(local.plots)?local.plots.find(a=>a.id===id):null,seed=i===0||i===3||i===5?initialCrops[(i===0?0:i===3?1:2)%initialCrops.length]:null;
  const crop=old&&Object.prototype.hasOwnProperty.call(old,'crop')?(FARM_CROPS[old.crop]?old.crop:null):seed;
  let age=old&&Number.isFinite(old.age)?clamp(old.age,0,crop?FARM_CROPS[crop].days:0):crop?(i===5?FARM_CROPS[crop].days:i===3?1:0):0;
  const p={id,i,x,y,z,g,topMat,cropGroup,puddle,farLeaf:false,leafLayer:null,crop,age,watered:!!old?.watered,watering:0,drops:null};plots.push(p);renderPlot(p);return p
 }
 function layer(parent,g,m,transforms){if(!transforms.length)return;const o=new THREE.InstancedMesh(g,m,transforms.length),d=new THREE.Object3D();transforms.forEach((a,i)=>{d.position.set(a[0],a[1],a[2]);d.rotation.set(a[3]||0,a[4]||0,a[5]||0,'YXZ');d.scale.set(a[6]??1,a[7]??1,a[8]??1);d.updateMatrix();o.setMatrixAt(i,d.matrix);if(a[9])o.setColorAt(i,new THREE.Color(a[9]))});o.castShadow=true;o.receiveShadow=true;o.updateMatrix();o.matrixAutoUpdate=false;parent.add(o);return o}
 function stemTransform(a,b,r=.9){const p=v(...a),q=v(...b),d=q.clone().sub(p),m=p.add(q).multiplyScalar(.5),rot=new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(v(0,1,0),d.clone().normalize()),'YXZ');return [m.x,m.y,m.z,rot.x,rot.y,rot.z,r,d.length(),r]}
 function updateSoil(p){updateStats.soilUpdates++;p.topMat.color.set(p.watered?0xa18b70:0xd6c8b4);p.topMat.roughness=p.watered?.78:.98;p.puddle.visible=!!p.crop&&['rice','lotusRoot'].includes(p.crop)&&(p.watered||p.age>0);}
 function renderPlot(p){
  updateStats.plotBuilds++;for(const o of p.cropGroup.children)o.dispose?.();p.cropGroup.clear();p.leafLayer=null;updateSoil(p);if(!p.crop)return;
  const crop=FARM_CROPS[p.crop],m=cropMaterials(p.crop),progress=clamp((p.age+.25)/(crop.days+.25),.13,1),r=rand(923+p.i*301+Object.keys(FARM_CROPS).indexOf(p.crop)*31),leaves=[],stems=[],fruit=[],mature=p.age>=crop.days;
  const plants=crop.kind==='grass'?[[5,5]]:crop.kind==='lotus'?[[3,3]]:crop.kind==='vine'?[[3,3]]:[[4,3]];
  const [nx,nz]=plants[0];for(let u=0;u<nx;u++)for(let q=0;q<nz;q++){
   const x=(u/(nx-1)-.5)*(plotW-.36)+(r()-.5)*.065,z=(q/(nz-1)-.5)*(plotD-.34)+(r()-.5)*.06,s=progress*(.83+r()*.29);
   if(crop.kind==='grass'){
    for(let k=0;k<3;k++){const xx=x+(r()-.5)*.075,zz=z+(r()-.5)*.07,h=(.19+s*.41)*(.86+r()*.15);stems.push(stemTransform([xx,0,zz],[xx+.012,h,zz+.014],.33));
     for(let j=0;j<4;j++){let a=r()*TAU,l=(.10+s*.26)*(.8+r()*.40);leaves.push([xx,h*(.14+j*.18),zz,-.24-r()*.35,a,0,l,l,l])}
     if(mature)for(let j=0;j<5;j++){const a=r()*TAU,yy=h+j*.011;fruit.push([xx+.017*Math.cos(a),yy,zz+.014*Math.sin(a),.3,a,.10,.013,.026,.011])}
    }
   }else if(crop.kind==='lotus'){
    const h=.13+.27*s;stems.push(stemTransform([x,0,z],[x,h,z],.55));leaves.push([x,h,z,-Math.PI/2,r()*TAU,0,.105+.13*s,.105+.13*s,1]);
    if(mature&&(u+q)%3===0){for(let k=0;k<7;k++){let a=k/7*TAU;fruit.push([x+Math.sin(a)*.036,h+.12,z+Math.cos(a)*.036,-.6,a,.19,.025,.042,.022])}stems.push(stemTransform([x,0,z],[x,h+.10,z],.44))}
   }else if(crop.kind==='fungus'){
    for(let k=0;k<2;k++){const xx=x+(r()-.5)*.14,zz=z+(r()-.5)*.13,h=.02+.085*s;stems.push(stemTransform([xx,0,zz],[xx,h,zz],1.1));fruit.push([xx,h,zz,0,r()*TAU,0,.035+.063*s,.024+.027*s,.035+.063*s])}
   }else{
    const n=crop.kind==='cabbage'?Math.round(7+12*progress):crop.kind==='tea'?Math.round(8+9*progress):Math.round(5+7*progress);
    for(let k=0;k<n;k++){
      const a=k*2.399+r()*.53,L=(crop.kind==='vine'?.24:crop.kind==='cabbage'?.23:crop.kind==='tea'?.16:.19)*(s+.22)*(.75+r()*.34);
      const h=crop.kind==='bean'?(.10+.23*s)*(k/n):crop.kind==='tea'?.06+.23*s*(k/n):crop.kind==='cabbage'?.015+.07*s*(k/n):.011;
      const spread=crop.kind==='vine'?(.03+.13*s)*(k/n):0;
      leaves.push([x+Math.sin(a)*spread,h,z+Math.cos(a)*spread,crop.kind==='cabbage'?-0.20-k/n*.55:crop.kind==='vine'?.10:-.25-r()*.38,a,0,L,L,L])
    }
    if(['bean','tea'].includes(crop.kind)){const h=.08+.34*s;stems.push(stemTransform([x,0,z],[x,h,z],.6));if(mature&&crop.kind==='bean')for(let k=0;k<5;k++){let a=r()*TAU;fruit.push([x+Math.cos(a)*.077,h*.60+r()*.06,z+Math.sin(a)*.077,.2,a,.35,.014,.045,.013])}}
   }
  }
  // Cabbage has a pale tight central heart; broad outer leaves remain curved.
  if(crop.kind==='cabbage'&&progress>.45){for(let u=0;u<nx;u++)for(let q=0;q<nz;q++){let x=(u/(nx-1)-.5)*(plotW-.36),z=(q/(nz-1)-.5)*(plotD-.34);fruit.push([x,.06+.043*progress,z,0,0,0,.065*progress,.078*progress,.065*progress])}}
  p.fineLeaf=crop.kind==='grass'?grassGeo:crop.kind==='lotus'?lotusGeo:leafGeo;
  p.leafLayer=layer(p.cropGroup,p.farLeaf?(fineLeafToFar.get(p.fineLeaf)||p.fineLeaf):p.fineLeaf,m.leaf,leaves);
  layer(p.cropGroup,stemGeo,m.stem,stems);layer(p.cropGroup,crop.kind==='grass'?grainGeo:sphere,m.fruit,fruit)
 }
 for(let i=0;i<6;i++)setupPlot(i);
 // Rustic animal enclosure with an open south gate and a low weathered coop.
 const animalZone={minX:5.14,maxX:10.26,minZ:10.13,maxZ:15.35},pen=new THREE.Group();pen.name='竹木禽舍';root.add(pen);
 function fence(a,b){const ya=Math.min(heightAt(a[0],a[1]),heightAt(b[0],b[1]));colliders.push(new THREE.Box3(v(Math.min(a[0],b[0])-.042,ya,Math.min(a[1],b[1])-.042),v(Math.max(a[0],b[0])+.042,ya+.67,Math.max(a[1],b[1])+.042)));const dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz),n=Math.ceil(L/.88);for(let i=0;i<=n;i++){const x=a[0]+dx*i/n,z=a[1]+dz*i/n,y=heightAt(x,z);box(pen,x,y+.33,z,.078,.66,.075,darkWood);if(i<n){const xx=a[0]+dx*(i+1)/n,zz=a[1]+dz*(i+1)/n,yy=heightAt(xx,zz);for(const h of [.25,.50])rod(pen,[x,y+h,z],[xx,yy+h,zz],.025,wood)}}}
 fence([5.05,10],[6.68,10]);fence([7.68,10],[10.38,10]);fence([5.05,10],[5.05,15.48]);fence([10.38,10],[10.38,15.48]);fence([5.05,15.48],[10.38,15.48]);
 const coopX=9.35,coopZ=14.47,coopY=heightAt(coopX,coopZ),coop=new THREE.Group();coop.position.set(coopX,coopY,coopZ);coop.rotation.y=Math.PI;coop.userData.interact={type:'farm',id:'nest',label:'鸡鸭巢 · 捡蛋'};pen.add(coop);
 box(coop,0,.25,0,1.44,.10,1.06,wood);for(const sx of [-1,1])for(const sz of [-1,1])box(coop,sx*.59,.37,sz*.44,.088,.74,.088,darkWood);
 box(coop,0,.57,-.49,1.42,.67,.075,wood);for(const sx of [-1,1])box(coop,sx*.68,.54,0,.073,.60,1.02,wood);
 for(const sx of [-1,1]){const r0=box(coop,sx*.39,.91,0,.87,.067,1.25,roof);r0.rotation.z=-sx*.38;for(let k=0;k<8;k++){const tile=box(coop,sx*(.04+k*.096),1.075-k*.038,0,.110,.023,1.26,roof);tile.rotation.z=-sx*.38}}
 // Gable infill above the nesting entrance; the lower doorway stays open.
 for(const sign of [-1,1]){
  const tri=geo(new THREE.BufferGeometry());tri.setAttribute('position',new THREE.Float32BufferAttribute([-.69,.80,sign*.50,.69,.80,sign*.50,0,1.10,sign*.50],3));tri.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,.5,1],2));tri.setIndex(sign>0?[0,1,2]:[0,2,1]);tri.computeVertexNormals();mesh(coop,tri,wood,0,0,0)
 }
 box(coop,0,.17,.65,.47,.055,.61,wood).rotation.x=.23;for(let i=0;i<6;i++)box(coop,0,.108+i*.024,.91-i*.095,.44,.03,.025,darkWood);
 colliders.push(new THREE.Box3(v(coopX-.73,coopY,coopZ-.56),v(coopX+.73,coopY+1.12,coopZ+.56)));const nest=new THREE.Group();nest.position.set(0,.323,.15);coop.add(nest);mesh(nest,ringGeo,straw,0,0,0,.30,.22,.16).rotation.x=-Math.PI/2;const eggs=[];
 for(let i=0;i<12;i++){const a=i*2.399,r=.035+.015*i,o=mesh(nest,sphere,eggMat,r*Math.cos(a),.033+(i%3)*.007,r*.55*Math.sin(a),.021,.029,.020);o.rotation.z=(i%3-1)*.35;o.visible=false;eggs.push(o)}
 // Small shallow duck basin: not an obstruction to the playable path.
 const pondX=5.96,pondZ=14.52,pondY=heightAt(pondX,pondZ),pond=new THREE.Group();pond.position.set(pondX,pondY,pondZ);pen.add(pond);
 const basin=mat({color:0x6d6854,map:soilMap,roughness:.95}),water=new THREE.MeshPhysicalMaterial({color:0x728a79,roughness:.13,metalness:.17,transparent:true,opacity:.82,clearcoat:.85});materials.push(water);
 mesh(pond,geo(new THREE.CylinderGeometry(.76,.74,.055,38)),basin,0,.026,0,1,1,.75);
 mesh(pond,geo(new THREE.CircleGeometry(.69,40)),water,0,.058,0,1,.73,1).rotation.x=-Math.PI/2;
 mesh(pond,ringGeo,basin,0,.052,0,.72,.56,.28).rotation.x=-Math.PI/2;
 const stoneR=rand(1931),ringStone=geo(new THREE.IcosahedronGeometry(1,1)),sp=ringStone.attributes.position;
 for(let i=0;i<sp.count;i++){const x=sp.getX(i),y=sp.getY(i),z=sp.getZ(i),f=.91+.15*Math.sin(x*8+y*11+z*7);sp.setXYZ(i,x*f,y*f,z*f)}ringStone.computeVertexNormals();
 const bank=mat({color:0x8a8476,roughness:.98});
 for(let i=0;i<22;i++){const a=i/22*TAU+(stoneR()-.5)*.08,r=.69+stoneR()*.05;const s=mesh(pond,ringStone,bank,r*Math.cos(a),.064,r*.75*Math.sin(a),.077+stoneR()*.07,.035+stoneR()*.027,.061+stoneR()*.058);s.rotation.y=a+stoneR()*.8}


 // Batch static timber/roof details by material without touching interactive
 // ancestors, so the open enclosure costs a few draws even on iPad.
 function batchDirect(parent){
  const by=new Map();for(const o of parent.children){if(!o.isMesh||o.isInstancedMesh||o.material?.transparent||Array.isArray(o.material))continue;const key=o.material.uuid+':'+o.castShadow+':'+o.receiveShadow;if(!by.has(key))by.set(key,[]);by.get(key).push(o)}
  for(const ms of by.values()){if(ms.length<2)continue;const a=[],n=[],u=[],p0=new THREE.Vector3(),n0=new THREE.Vector3();const normalM=new THREE.Matrix3();
   for(const o of ms){o.updateMatrix();normalM.getNormalMatrix(o.matrix);let g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone(),pos=g.attributes.position,nor=g.attributes.normal,uv=g.attributes.uv;
    for(let i=0;i<pos.count;i++){p0.fromBufferAttribute(pos,i).applyMatrix4(o.matrix);n0.fromBufferAttribute(nor,i).applyMatrix3(normalM).normalize();a.push(p0.x,p0.y,p0.z);n.push(n0.x,n0.y,n0.z);u.push(uv?.getX(i)||0,uv?.getY(i)||0)}g.dispose();parent.remove(o)}
   const g=geo(new THREE.BufferGeometry());g.setAttribute('position',new THREE.Float32BufferAttribute(a,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));g.computeBoundingSphere();const o=new THREE.Mesh(g,ms[0].material);o.castShadow=ms[0].castShadow;o.receiveShadow=ms[0].receiveShadow;parent.add(o)
  }
 }
 batchDirect(pen);batchDirect(coop);batchDirect(pond);
 const bowls={};
 function foodBowl(id,x,z,isCat){const y=heightAt(x,z);const g=new THREE.Group();g.position.set(x,y,z);g.userData.interact={type:'animal',id,label:isCat?'墨团的食碟':'鸡鸭食槽'};pen.add(g);
  const bowlGeo=geo(new THREE.LatheGeometry([[0,0],[.07,0],[.105,.012],[.132,.045],[.128,.054],[.119,.051],[.102,.019],[0,.017]].map(a=>new THREE.Vector2(...a)),28));mesh(g,bowlGeo,isCat?ceramic:darkWood,0,.006,0,isCat?.75:1,isCat?.75:1,isCat?.75:1);
  const gr=new THREE.Group();g.add(gr);const r=rand(isCat?825:988);for(let i=0;i<18;i++){const a=r()*TAU,rr=Math.sqrt(r())*.074;mesh(gr,grainGeo,grainMat,rr*Math.cos(a),.033+r()*.009,rr*Math.sin(a),.009,.005,.006)}batchDirect(gr);gr.visible=false;bowls[id]={x,z,g,gr,visible:0};return g}
 foodBowl('feed-poultry',7.93,12.82,false);foodBowl('feed-cat',9.52,10.70,true);
 function appearance(a,d,model){
  const g=a.g;if(model){const mesh=new THREE.Mesh(model.g,model.material);mesh.name=d.name+' · 真实纹理动物';mesh.castShadow=true;mesh.receiveShadow=true;mesh.updateMorphTargets();g.add(mesh);a.mesh=mesh}
  else{const fallback=mat({color:d.kind==='cat'?0x777b78:d.kind==='duck'?0xe8e3d6:0x786c5c,roughness:.85});mesh(g,sphere,fallback,0,.19,0,.12,.13,.21)}
  const sh=mesh(g,shadowGeo,shadowMat,0,.004,0,model?model.width*1.35:.30,model?model.length*1.35:.42,1);sh.rotation.x=-Math.PI/2;sh.castShadow=sh.receiveShadow=false;sh.userData.ignorePick=true
 }
 for(const d of animalDefs){const ss=local.animals?.find?.(a=>a.id===d.id),g=new THREE.Group(),x=Number.isFinite(ss?.x)?clamp(ss.x,animalZone.minX,animalZone.maxX):d.start[0],z=Number.isFinite(ss?.z)?clamp(ss.z,animalZone.minZ,animalZone.maxZ):d.start[1];g.position.set(x,heightAt(x,z),z);g.rotation.y=ss?.yaw||0;g.name=d.name+' · '+labels[d.kind];g.userData.interact={type:'animal',id:d.id,label:d.name+' · '+labels[d.kind]};root.add(g);
  const a={...d,g,mesh:null,fedDay:Number.isInteger(ss?.fedDay)?ss.fedDay:day()-1,affection:clamp(Number(ss?.affection)||0,0,100),petDay:ss?.petDay||0,eggs:clamp(Number(ss?.eggs)||0,0,4),target:v(x,0,z),activity:'idle',timer:1+creatures.length*.44,phase:Math.random()*TAU,respond:0,accum:0,lod:'near'};appearance(a,d,models[d.kind]);g.updateMatrix();g.matrixAutoUpdate=false;for(const child of g.children){child.updateMatrix();child.matrixAutoUpdate=false;}creatures.push(a)
 }
 function refreshEggs(){const n=creatures.reduce((sum,a)=>sum+(a.kind==='cat'?0:a.eggs),0);eggs.forEach((e,i)=>e.visible=i<Math.min(n,eggs.length))}
 refreshEggs();
 root.traverse(o=>{if(o!==root){o.updateMatrix();o.matrixAutoUpdate=false;}});
 function snapshot(){return {version:3,seenDay,seenSeason,plots:plots.map(p=>({id:p.id,crop:p.crop,age:p.age,watered:p.watered})),animals:creatures.map(a=>({id:a.id,x:a.g.position.x,z:a.g.position.z,yaw:a.g.rotation.y,fedDay:a.fedDay,affection:a.affection,petDay:a.petDay,eggs:a.eggs}))}}
 function save(){const snap=snapshot();updateStats.saves++;if(typeof options.onChange!=='function')memory.set('fuxue.farm.v3',snap);try{changed(snap)}catch{}}
 function emit(type,detail={}){document.dispatchEvent(new CustomEvent('fuxue:life-action',{detail:{type,...detail}}))}
 function loadSnapshot(s){if(!s||!Array.isArray(s.plots))return false;seenDay=Number.isInteger(s.seenDay)?Math.min(s.seenDay,day()):day();seenSeason=seasonOf(s.seenSeason||season());for(const p of plots){const q=s.plots.find(a=>a.id===p.id);if(!q)continue;p.crop=FARM_CROPS[q.crop]?q.crop:null;p.age=p.crop?clamp(Number(q.age)||0,0,FARM_CROPS[p.crop].days):0;p.watered=!!q.watered;renderPlot(p)}
  for(const a of creatures){const q=s.animals?.find(x=>x.id===a.id);if(!q)continue;a.fedDay=Number.isInteger(q.fedDay)?q.fedDay:a.fedDay;a.affection=clamp(Number(q.affection)||0,0,100);a.eggs=clamp(Number(q.eggs)||0,0,4);if(Number.isFinite(q.x)&&Number.isFinite(q.z)){a.g.position.x=clamp(q.x,animalZone.minX,animalZone.maxX);a.g.position.z=clamp(q.z,animalZone.minZ,animalZone.maxZ);a.g.position.y=heightAt(a.g.position.x,a.g.position.z);a.g.rotation.y=Number(q.yaw)||0;a.g.updateMatrix();a.target.copy(a.g.position)}}refreshEggs();save();return true}
 function syncDays(c=clock()){
  const now=Math.max(1,Math.floor(c.day||1)),currentSeason=seasonOf(c.season);
  if(now<=seenDay)return false; // monotone Beijing days; never replay elapsed dates.
  const rain=['rain','storm','雨','rainy','snow','雪'].includes(weather);
  // A saved watering/feed action represents a single observed natural day, not
  // imaginary actions on every date since the player last opened the garden.
  // Current weather cannot retroactively water a crop for weeks of absence.
  for(const p of plots){
    if(!p.crop)continue;const spec=FARM_CROPS[p.crop],age=p.age,watered=p.watered;
    if(age<spec.days&&watered&&spec.season.includes(seenSeason))p.age++;
    p.watered=rain&&spec.season.includes(currentSeason)&&p.age<spec.days;
    if(p.age!==age)renderPlot(p);else if(p.watered!==watered)updateSoil(p);
  }
  for(const a of creatures)if(a.kind!=='cat'&&a.fedDay>=seenDay&&a.fedDay<now)a.eggs=Math.min(4,a.eggs+1);
  seenDay=now;seenSeason=currentSeason;refreshEggs();save();if(active)renderUI();return true;
 }
 const droplets=[];const dropMat=new THREE.MeshBasicMaterial({color:0xc2d7d4,transparent:true,opacity:.7});materials.push(dropMat);
 function splash(p){for(let i=0;i<15;i++){const o=mesh(root,grainGeo,dropMat,p.x+(Math.random()-.5)*.8,p.y+.39+Math.random()*.24,p.z+(Math.random()-.5)*.64,.012,.026,.012);o.castShadow=false;droplets.push({o,vy:-.15-Math.random()*.15,t:.5})}}
 const getPlot=id=>plots.find(x=>x.id===id),getAnimal=id=>creatures.find(x=>x.id===id);
 function plant(id,crop){syncDays();const p=getPlot(id),c=FARM_CROPS[crop];if(!p||p.crop||!c)return false;if(!c.season.includes(season())){notify('此时不是'+c.name+'的适播期。');return false}if(!consume({['seed-'+crop]:1})){notify('缺少'+c.name+'种子。');return false}p.crop=crop;p.age=0;p.watered=false;renderPlot(p);save();emit('plant',{crop,id});notify('已播下'+c.name+'，点田垄为它浇水。');return true}
 function waterPlot(id){syncDays();const p=getPlot(id);if(!p?.crop||p.watered)return false;p.watered=true;splash(p);updateSoil(p);save();emit('water',{id});notify('给'+FARM_CROPS[p.crop].name+'浇过水了。');return true}
 function harvest(id){syncDays();const p=getPlot(id);if(!p?.crop)return false;const crop=p.crop,c=FARM_CROPS[crop];if(p.age<c.days)return false;const items={[crop]:c.amount,['seed-'+crop]:1};if(!add(items,{from:'farm',plot:id}))return false;p.crop=null;p.age=0;p.watered=false;renderPlot(p);save();emit('harvest',{crop,amount:c.amount});notify('收获'+c.name+' ×'+c.amount+'，并留下种子。');return true}
 function pickFeed(a){if(a.kind==='cat')return inv().fish>0?{fish:1}:null;return inv().rice>0?{rice:1}:inv().wheat>0?{wheat:1}:null}
 function feed(id){syncDays();const list=id==='feed-poultry'?creatures.filter(a=>a.kind!=='cat'):id==='feed-cat'?creatures.filter(a=>a.kind==='cat'):[getAnimal(id)].filter(Boolean);
  let done=0;for(const a of list){if(a.fedDay>=day())continue;const cost=pickFeed(a);if(!cost||!consume(cost))continue;a.fedDay=day();a.affection=clamp(a.affection+3,0,100);const b=bowls[a.kind==='cat'?'feed-cat':'feed-poultry'];const angle=(creatures.indexOf(a)%4)*TAU/4+.30;a.target.set(b.x+Math.cos(angle)*(a.kind==='cat'?.22:.34),0,b.z+Math.sin(angle)*(a.kind==='cat'?.22:.34));a.activity='feed';a.timer=10;b.gr.visible=true;b.visible=10;done++}
  if(done){save();emit('feed',{id,count:done});notify('已给 '+done+' 只小伙伴添食。')}else notify(list.every(a=>a.fedDay>=day())?'今天已经喂过了。':'食料不足：鸡鸭食用谷物，猫食用鱼。');return done>0
 }
 function pet(id){const a=getAnimal(id);if(!a)return false;if(a.petDay!==day()){a.affection=clamp(a.affection+4,0,100);a.petDay=day();save()}a.respond=2.4;a.activity='pet';a.timer=2.4;a.target.copy(a.g.position);emit('pet',{id,kind:a.kind});notify(a.name+(a.kind==='cat'?'慢慢抬起头，蹭了蹭你。':'停下来望向你。'));return true}
 function collectEggs(){syncDays();const total=creatures.reduce((n,a)=>n+(a.kind==='cat'?0:a.eggs),0);if(!total){notify('巢里暂时没有蛋，记得喂食，明日再来。');return false}if(!add({egg:total},{from:'nest'}))return false;for(const a of creatures)a.eggs=0;refreshEggs();save();emit('egg',{amount:total});notify('拾得鸡鸭蛋 ×'+total+'。');return true}
 function advance(){if(typeof life.syncCalendar==='function')life.syncCalendar();const grew=syncDays();renderUI();if(!grew)notify('田园随北京时间自然换日，明日继续照料。');return grew}
 // Brief, contextual field journal only while looking after a selected plot or animal.
 if(!document.querySelector('link[data-fuxue-farm]')){const l=node('link');l.rel='stylesheet';l.href=CSS.href;l.dataset.fuxueFarm='';document.head.append(l)}
 const modal=node('div','fxfarm-root');modal.hidden=true;modal.innerHTML='<section class="fxfarm-panel" role="dialog" aria-modal="true" aria-labelledby="fxfarm-title"><header><div><small>拂雪 · 四时田园</small><h2 id="fxfarm-title"></h2></div><button data-farm="close" aria-label="关上田园小册">归田 ×</button></header><p class="fxfarm-intro"></p><div class="fxfarm-content"></div><footer class="fxfarm-foot"></footer></section>';document.body.append(modal);
 function button(act,label,data={}){const b=node('button','',label);b.type='button';b.dataset.farm=act;for(const [k,v] of Object.entries(data))b.dataset[k]=v;return b}
 const cropInk={rice:['稻','水稻'],wheat:['麦','小麦'],bokchoy:['菘','青菜'],cabbage:['甘蓝','包菜'],sweetPotato:['薯','红薯'],soybean:['菽','黄豆'],lotusRoot:['藕','莲藕'],teaLeaf:['茶','茶叶'],mushroom:['蕈','香菇']};
 function renderUI(){if(!active)return;modal.dataset.kind=active.kind;const title=modal.querySelector('h2'),intro=modal.querySelector('.fxfarm-intro'),body=modal.querySelector('.fxfarm-content'),foot=modal.querySelector('.fxfarm-foot');body.replaceChildren();foot.replaceChildren();const c=clock(),seasonName=CH[seasonOf(c.season)]||'春';foot.append(node('span','',seasonName+' · '+(c.date||('第 '+c.day+' 日'))+' · 北京时间'));
  if(active.kind==='plot'){const p=getPlot(active.id);title.textContent='田畦 '+(p.i+1);if(!p.crop){intro.textContent='依四时择种。播种后，点田畦润土；待自然换日与成熟，便可采收。';body.className='fxfarm-content fxfarm-seeds';for(const [k,c] of Object.entries(FARM_CROPS)){const n=inv()['seed-'+k]||0,b=button('plant',c.name,{crop:k}),[oldName,commonName]=cropInk[k]||[c.name,c.name],inSeason=c.season.includes(season()),availability=!inSeason?'候时':!n?'缺种':'可播';
 b.replaceChildren(node('b','',oldName),node('small','fxfarm-common',commonName+' · 润土 '+c.days+' 日'),node('small','fxfarm-availability',c.season.map(s=>CH[s]).join('')+' · 种 '+n+' · '+availability));b.dataset.status=availability;b.setAttribute('aria-label',oldName+'，'+commonName+'，'+availability+'，种子'+n+'份');b.disabled=!inSeason||!n;body.append(b)}}else{const c=FARM_CROPS[p.crop];body.className='fxfarm-content';intro.textContent=(cropInk[p.crop]?.[0]||c.name)+' · '+c.name+' · 生长 '+p.age+' / '+c.days+' 日'+(p.watered?' · 已润土':' · 待润土');const meter=node('progress','');meter.max=c.days;meter.value=p.age;body.append(meter);if(p.age>=c.days)body.append(button('harvest','采收 · '+c.name));else if(!p.watered)body.append(button('water','润土 · 浇水'))}
   foot.append(node('span','','按北京时间自然换日，明日继续。'))
  }else if(active.kind==='animal'){const a=getAnimal(active.id);title.textContent=a.name;intro.textContent=labels[a.kind]+' · '+(a.fedDay>=day()?'饱腹':'等候添食')+' · 亲近 '+a.affection;body.className='fxfarm-content';body.append(button('feed',a.kind==='cat'?'投鱼 · 喂猫':'添谷 · 投食'),button('pet','轻抚'));if(a.kind!=='cat')body.append(button('eggs','拾卵 · 取蛋'));foot.append(node('span','','按北京时间自然换日。'))
  }else {title.textContent='田园小册';intro.textContent='田垄可直接播种、浇水与采收。禽舍可添食、抚摸和拾蛋。';body.className='fxfarm-content fxfarm-seeds';for(const p of plots){const c=p.crop&&FARM_CROPS[p.crop];body.append(button('open-plot','田垄 '+(p.i+1)+' · '+(c?c.name+' '+p.age+'/'+c.days:'空地'),{id:p.id}))}foot.append(node('span','','按北京时间自然换日，明日继续。'))}
 }
 function open(kind,id){if(kind==='plot'&&!getPlot(id)||kind==='animal'&&!getAnimal(id))return false;lastFocus=document.activeElement;active={kind,id};modal.hidden=false;renderUI();modal.querySelector('[data-farm="close"]').focus({preventScroll:true});document.dispatchEvent(new CustomEvent('fuxue:farm',{detail:{open:true,kind,id}}));return true}
 function close(){if(!active)return false;active=null;modal.hidden=true;lastFocus?.isConnected&&lastFocus.focus?.({preventScroll:true});document.dispatchEvent(new CustomEvent('fuxue:farm',{detail:{open:false}}));return true}
 modal.addEventListener('click',e=>{const b=e.target.closest('[data-farm]');if(!b)return;const a=active,act=b.dataset.farm;if(act==='close'){close();return}if(act==='plant'){if(plant(a.id,b.dataset.crop))close();return}if(act==='open-plot'){open('plot',b.dataset.id);return}if(act==='water'){waterPlot(a.id);close();return}if(act==='harvest'){harvest(a.id);close();return}if(act==='feed'){feed(a.id);close();return}if(act==='pet'){pet(a.id);close();return}if(act==='eggs'){collectEggs();close();return}if(act==='next'){advance();return}});
 const key=e=>{if(!active)return;if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close()}else if(e.key==='Tab'){const a=[...modal.querySelectorAll('button:not(:disabled)')];if(e.shiftKey&&document.activeElement===a[0]){e.preventDefault();a.at(-1)?.focus()}else if(!e.shiftKey&&document.activeElement===a.at(-1)){e.preventDefault();a[0]?.focus()}}};window.addEventListener('keydown',key,true);
 function interact(meta,object,hit){if(!meta||!['farm','animal'].includes(meta.type))return false;if(hit?.distance>4.2){notify('走近些再照料。');return true}syncDays();const id=meta.id;
  if(id==='nest'){collectEggs();return true}if(id==='feed-cat'||id==='feed-poultry'){feed(id);return true}
  if(meta.type==='farm'){const p=getPlot(id);if(!p)return false;if(!p.crop)open('plot',id);else if(p.age>=FARM_CROPS[p.crop].days)harvest(id);else if(!p.watered)waterPlot(id);else open('plot',id);return true}
  const a=getAnimal(id);if(!a)return false;pet(id);if(!document.body.classList.contains('is-immersive'))open('animal',id);return true
 }
 function validTarget(a,x,z){if(x<animalZone.minX||x>animalZone.maxX||z<animalZone.minZ||z>animalZone.maxZ)return false;if(Math.abs(x-coopX)<.82&&Math.abs(z-coopZ)<.68)return false;if(Math.hypot((x-pondX)*1.0,(z-pondZ)*1.3)<.82)return false;for(const b of creatures)if(b!==a&&Math.hypot(x-b.g.position.x,z-b.g.position.z)<.30)return false;return true}
 function choose(a){for(let j=0;j<12;j++){const x=animalZone.minX+Math.random()*(animalZone.maxX-animalZone.minX),z=animalZone.minZ+Math.random()*(animalZone.maxZ-animalZone.minZ);if(validTarget(a,x,z)){a.target.set(x,0,z);a.activity='walk';a.timer=6+Math.random()*9;return}}a.activity='idle';a.timer=2+Math.random()*3}
 // Pure camera rotation never changes this LOD. Update only on actual translation;
 // the overlapping bands avoid geometry swaps at a boundary. The full mesh is
 // always used at planting/inspection range; this is entirely visual.
 function updateLeafRange(cam){
  if(!cam||((cam.x-lastLodX)**2+(cam.z-lastLodZ)**2)<.25)return;
  lastLodX=cam.x;lastLodZ=cam.z;
  for(const p of plots){
   const far=(cam.x-p.x)**2+(cam.z-p.z)**2>(p.farLeaf?12:15)**2;
   if(far===p.farLeaf)continue;p.farLeaf=far;
   if(!p.leafLayer||!fineLeafToFar.has(p.fineLeaf))continue;
   p.leafLayer.geometry=far?fineLeafToFar.get(p.fineLeaf):p.fineLeaf;
   updateStats.lodChanges++;
  }
 }
 const feedBowls=Object.values(bowls);
 function update(dt,camera,environment={}){
  if(disposed)return;updateStats.frames++;environment=environment||{};const explicit=dt===0;dt=clamp(Number.isFinite(dt)?dt:.016,0,.175);elapsed+=dt;
  weather=environment.weather||environment.env?.weather||weather;
  // No inventory clone or calendar allocation every painted frame. User actions
  // and actual midnight notifications still call syncDays immediately.
  const now=performance.now();if(explicit||now-lastClockCheck>=900){lastClockCheck=now;updateStats.clockChecks++;const c=clock();if(c.day>seenDay)syncDays(c);}
  if(dt===0)return;
  for(let i=droplets.length-1;i>=0;i--){const d=droplets[i];d.t-=dt;d.vy-=dt*1.7;d.o.position.y+=d.vy*dt;if(d.t<=0){root.remove(d.o);droplets.splice(i,1)}}
  for(const b of feedBowls){if(b.visible>0){b.visible-=dt;b.gr.visible=b.visible>0}}
  const cam=camera?.position;updateLeafRange(cam);
  for(const a of creatures){
   const g=a.g,p=g.position,d2=cam?(p.x-cam.x)**2+(p.z-cam.z)**2:0,lod=d2<12**2?'near':d2<24**2?'middle':'far';
   const interval=lod==='near'?1/34:lod==='middle'?1/9:1/2.8;a.accum+=dt;
   if(a.lod!==lod){a.lod=lod;a.accum=Math.max(a.accum,interval);if(a.mesh){a.mesh.castShadow=lod==='near';if(lod==='far'&&a.mesh.morphTargetInfluences)a.mesh.morphTargetInfluences.fill(0);}}
   if(a.accum<interval){if(lod!=='near')updateStats.farSkips++;continue;}
   // Far pets continue making choices and walking at a lower simulation cadence.
   // The ≤.40s step limits physical movement to less than a body length.
   const stepDt=Math.min(.40,a.accum);a.accum=0;updateStats.animalSteps++;
   a.timer-=stepDt;a.respond=Math.max(0,a.respond-stepDt);let dx=a.target.x-p.x,dz=a.target.z-p.z,dist=Math.hypot(dx,dz),walking=(a.activity==='walk'||a.activity==='feed')&&dist>.10;
   if(walking){const angle=Math.atan2(dx,dz),diff=Math.atan2(Math.sin(angle-g.rotation.y),Math.cos(angle-g.rotation.y));g.rotation.y+=diff*Math.min(1,stepDt*4.5);const step=Math.min(dist,a.speed*stepDt*(a.activity==='feed'?1.32:1));const nx=p.x+dx/dist*step,nz=p.z+dz/dist*step;
    if(validTarget(a,nx,nz)){p.x=clamp(nx,animalZone.minX,animalZone.maxX);p.z=clamp(nz,animalZone.minZ,animalZone.maxZ)}else{walking=false;a.timer=0}
   }
   if(a.activity==='walk'&&(!walking||a.timer<0)){a.activity='idle';a.timer=1.5+Math.random()*3.2}
   else if(a.activity==='feed'&&!walking&&a.timer<0){a.activity='idle';a.timer=1.8+Math.random()*2}
   else if(a.activity==='pet'&&a.timer<0){a.activity='idle';a.timer=1.2}
   else if(a.activity==='idle'&&a.timer<0)choose(a);
   p.y=heightAt(p.x,p.z)+(walking?Math.abs(Math.sin(elapsed*TAU*2+a.phase))*.007:0);
   if(a.activity==='pet'&&camera){const angle=Math.atan2(camera.position.x-p.x,camera.position.z-p.z);g.rotation.y+=Math.atan2(Math.sin(angle-g.rotation.y),Math.cos(angle-g.rotation.y))*Math.min(1,stepDt*3)}
   if(lod!=='far'&&a.mesh?.morphTargetInfluences){updateStats.morphSteps++;const inf=a.mesh.morphTargetInfluences,w=walking?Math.sin(elapsed*TAU*2+a.phase):0;inf[0]=Math.max(0,w);inf[1]=Math.max(0,-w);inf[2]=!walking&&a.activity==='feed'?(.28+.72*Math.abs(Math.sin(elapsed*3.3+a.phase))):!walking&&a.kind!=='cat'?Math.max(0,Math.sin(elapsed*.92+a.phase-.7))*.42:0;inf[3]=a.respond>0?Math.max(0,Math.sin(a.respond*1.3))*.8:.2*(.5+.5*Math.sin(elapsed*1.28+a.phase))}
   g.updateMatrix();
  }
 }
 return {group:root,colliders,stations,assetErrors,interact,update,getUpdateDiagnostics:()=>({...updateStats}),getState:()=>({day:day(),season:season(),plots:snapshot().plots,animals:snapshot().animals,nest:creatures.reduce((n,a)=>n+a.eggs,0),inventory:{...inv()},assetErrors:[...assetErrors],open:active?.kind||null}),getSnapshot:snapshot,loadSnapshot,plant,water:waterPlot,harvest,feed,pet,collectEggs,advanceDay:advance,open:(id='farm')=>getPlot(id)?open('plot',id):getAnimal(id)?open('animal',id):open('overview',id),close,isOpen:()=>!!active,dispose(){if(disposed)return;disposed=true;save();close();window.removeEventListener('keydown',key,true);modal.remove();scene.remove(root);for(const m of materials)m.dispose();for(const g of geometries)g.dispose();for(const t of [soilMap,leafMap,woodMap,shadowMap])t.dispose();for(const m of Object.values(models)){m.g.dispose();m.material.dispose();for(const t of m.textures)t.dispose()}}}
}
