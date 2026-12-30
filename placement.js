// 拂雪 · physical carrying and placement. World units are metres.
// Surfaces are geometric support planes, not a menu of predetermined slots.
import * as THREE from 'three';
const KEY='fuxue.tea.placement.v2',UP=new THREE.Vector3(0,1,0);
const finite=v=>Number.isFinite(v),rad=v=>((v+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;
const store={get(){try{return JSON.parse(localStorage.getItem(KEY))||{}}catch{return {}}},set(v){try{localStorage.setItem(KEY,JSON.stringify(v))}catch{}}};
const ancestor=(o,root)=>{for(let q=o;q;q=q.parent)if(q===root)return true;return false};
const surface=(id,label,x,y,z,w,d,yaw=0,extra={})=>({id,label,x,y,z,w,d,yaw,...extra});
const normalizeSurface=s=>{if(!s?.id)return null;const [x,y,z]=Array.isArray(s.center)?s.center:[s.x,s.y,s.z],w=s.w??s.width,d=s.d??s.depth,yaw=s.yaw??0;if(![x,y,z,w,d,yaw].every(finite)||w<=0||d<=0)return null;return {...s,x,y,z,w,d,yaw,label:s.label||'台面'}};
// All exposed, reachable horizontal support regions in the V2 study.
// Future rooms register their own surfaces in the same coordinate system.
export const STUDY_SURFACES=[
 surface('desk','书案',0,.801,-.70,2.36,1.11),
 surface('console','供案',-1.70,.8735,-2.78,2.075,.426),
 surface('console-low','供案隔层',-1.70,.2635,-2.78,1.77,.285),
 ...[.36,.92,1.48,2.04].map((y,i)=>surface('shelf-'+i,'书架第'+(i+1)+'层',2.45,y,-2.88,2.90,.418,0,{shelf:true,clearance:.501})),
 surface('cabinet-top','书柜顶',2.45,2.694,-2.88,3.05,.46,0,{shelf:true}),
 surface('daybed','窗下榻',-3.80,.4415,.42,1.62,.58,Math.PI/2),
 surface('qin-table','琴案',-3.67,.744,-1.61,1.60,.59,Math.PI/2),
 surface('go-table','棋案',-2.65,.663,2.23,1.01,.90,Math.PI/2),
 surface('art-table','书画案',3.72,.770,1.37,2.20,.745,-Math.PI/2),
];
const rect=(x,z,w,d,yaw=0)=>({x,z,w,d,yaw});
function corners(a,margin=0){const c=Math.cos(a.yaw),s=Math.sin(a.yaw);return [[-1,-1],[-1,1],[1,1],[1,-1]].map(([u,v])=>{const dx=u*(a.w/2+margin),dz=v*(a.d/2+margin);return [a.x+c*dx+s*dz,a.z-s*dx+c*dz]})}
function inside(s,x,z,margin=0){const dx=x-s.x,dz=z-s.z,c=Math.cos(s.yaw),q=Math.sin(s.yaw),lx=dx*c-dz*q,lz=dx*q+dz*c;return Math.abs(lx)<=s.w/2-margin+1e-5&&Math.abs(lz)<=s.d/2-margin+1e-5}
function overlap(a,b){const ac=corners(a,.003),bc=corners(b,.003);for(const yaw of [a.yaw,a.yaw+Math.PI/2,b.yaw,b.yaw+Math.PI/2]){const x=Math.cos(yaw),z=-Math.sin(yaw),ap=ac.map(v=>v[0]*x+v[1]*z),bp=bc.map(v=>v[0]*x+v[1]*z);if(Math.max(...ap)<=Math.min(...bp)||Math.max(...bp)<=Math.min(...ap))return false}return true}
function worldLocal(x,z,centerX,centerZ,yaw){return [centerX+Math.cos(yaw)*x+Math.sin(yaw)*z,centerZ-Math.sin(yaw)*x+Math.cos(yaw)*z]}
function blocker(s,x,z,w,d,yaw=0){return {surface:s,...rect(x,z,w,d,yaw)}}
const staticBlocks=[
 blocker('desk',-1.002,-1.095,.16,.17),blocker('desk',-.805,-1.107,.21,.15),blocker('desk',-1.07,-.965,.164,.16),
 blocker('desk',.025,-1.086,.34,.19), // ink/brush stationery
 blocker('console',-2.27,-2.768,.44,.29),blocker('console',-1.056,-2.778,.235,.235),
 blocker('daybed',-3.796,.985,.33,.32),
 blocker('shelf-0',1.24,-2.898,.42,.29),
 // rear cabinet supports join the shelves without closing the usable fronts
 ...[0,1,2,3].flatMap(i=>[blocker('shelf-'+i,1.96,-3.045,.08,.077),blocker('shelf-'+i,2.96,-3.045,.075,.077)]),
 blocker('qin-table',-3.67,-1.61,.27,1.36),
 blocker('go-table',-2.65,2.23,.50,.52),
 ...[-.365,.365].flatMap(x=>{const [a,b]=worldLocal(x,-.037,-2.65,2.23,Math.PI/2),[c,d]=worldLocal(x,.142,-2.65,2.23,Math.PI/2);return [blocker('go-table',a,b,.195,.195),blocker('go-table',c,d,.2,.2)]}),
 // The art papers, ink, and brushes themselves are not deposit surfaces.
 ...[[-.46,.035,.48,.57],[.52,.035,.78,.50],[-.79,-.235,.17,.11],[-.102,-.235,.17,.14],[-.777,-.105,.09,.09],[-.81,.223,.055,.11],[.965,-.23,.15,.10],[.16,-.25,.18,.14],[.975,0,.10,.29],[.932,.20,.055,.18],[0,-.19,.19,.19]].map(([x,z,w,d])=>{const [a,b]=worldLocal(x,z,3.72,1.37,-Math.PI/2);return blocker('art-table',a,b,w,d,-Math.PI/2)})
];
function validXYZ(p){return Array.isArray(p)&&p.length===3&&p.every(finite)&&Math.abs(p[0])<90&&Math.abs(p[2])<90&&p[1]>=-.01&&p[1]<9}
function validQ(q){return Array.isArray(q)&&q.length===4&&q.every(finite)&&Math.hypot(...q)>.9&&Math.hypot(...q)<1.1}
const tempQ=new THREE.Quaternion(),tempV=new THREE.Vector3(),euler=new THREE.Euler(0,0,0,'YXZ');
function yawOf(o){o.getWorldQuaternion(tempQ);return euler.setFromQuaternion(tempQ,'YXZ').y}
function boxOf(o){return new THREE.Box3().setFromObject(o)}
function boxRect(b){return rect((b.min.x+b.max.x)/2,(b.min.z+b.max.z)/2,Math.max(.001,b.max.x-b.min.x),Math.max(.001,b.max.z-b.min.z),0)}
function trimBox(b){return b&&!b.isEmpty()&&[b.min.x,b.min.y,b.min.z,b.max.x,b.max.y,b.max.z].every(finite)}
export function createPlacement({scene,engine,books,tea,arts,notify=()=>{},onInspectTea=()=>{},surfaces=[]}={}){
 if(!scene||!engine?.camera)throw Error('放置系统需要场景与视点');
 const cam=engine.camera,canvas=engine.renderer?.domElement||document.querySelector('#stage canvas');
 const surfaceList=[...STUDY_SURFACES.map(s=>({...s})),...surfaces.map(normalizeSurface).filter(Boolean)],teaItems=tea?.getPlacementItems?.()||[],teaBy=new Map(teaItems.map(t=>[t.id,t])),tray=teaBy.get('tea-tray');
 const saved=store.get();
 // Restore parent-relative tray contents first, and independent objects in world metres.
 for(const t of [...teaItems].sort((a,b)=>Number(!!b.container)-Number(!!a.container))){const p=saved[t.id];if(!p||!validXYZ(p.position)||!validQ(p.quaternion))continue;const o=t.object,container=p.parent==='tray'&&t!==tray&&tray?.object;
  (container||scene).add(o);o.position.fromArray(p.position);o.quaternion.fromArray(p.quaternion).normalize();o.scale.setScalar(1)}
 const stockBoxes=[],instMat=new THREE.Matrix4();
 // Decorative stock is static, but real title covers remain separate movables.
 for(const m of books?.group?.children||[]){if(!m.isInstancedMesh)continue;m.updateWorldMatrix(true,false);m.geometry.computeBoundingBox();for(let i=0;i<m.count;i++){m.getMatrixAt(i,instMat);const b=m.geometry.boundingBox.clone().applyMatrix4(instMat).applyMatrix4(m.matrixWorld);if(trimBox(b))stockBoxes.push(b)}}
 const ghost=new THREE.Group();ghost.name='物品落点 · 临时';ghost.visible=false;ghost.userData.ignorePick=true;scene.add(ghost);
 const faceM=new THREE.MeshBasicMaterial({color:0xdccd9d,transparent:true,opacity:.19,depthWrite:false,side:THREE.DoubleSide});
 const edgeM=new THREE.LineBasicMaterial({color:0xf0d9a1,transparent:true,opacity:.83,depthWrite:false});const face=new THREE.Mesh(new THREE.PlaneGeometry(1,1),faceM);face.rotation.x=-Math.PI/2;face.userData.ignorePick=true;face.userData.pickThrough=true;
 const edge=new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-.5,.0008,-.5),new THREE.Vector3(.5,.0008,-.5),new THREE.Vector3(.5,.0008,.5),new THREE.Vector3(-.5,.0008,.5)]),edgeM);ghost.add(face,edge);
 const hud=document.createElement('aside');hud.className='fxp-held';hud.hidden=true;hud.setAttribute('aria-label','当前拿取器物');hud.innerHTML='<div><b class="fxp-name"></b><small class="fxp-hint">点选空处放下</small></div><button data-placement="inspect">赏鉴</button><button data-placement="rotate" aria-label="转向四十五度">转向</button><button data-placement="cancel">放回</button>';document.body.append(hud);
 const bbar=document.querySelector('.fxb-bar'),bookRotate=document.createElement('button');bookRotate.type='button';bookRotate.className='fxp-bookrotate';bookRotate.dataset.placement='rotate';bookRotate.setAttribute('aria-label','书本转向四十五度');bookRotate.textContent='转向';bookRotate.hidden=true;bbar?.append(bookRotate);
 let held=null,target=null,pointer=null,lastAim=0,lastHud='',lastCamera=new THREE.Vector3(Infinity,0,0),lastRotation=new THREE.Quaternion(),disposed=false;
 const ray=new THREE.Raycaster(),ndc=new THREE.Vector2(),plane=new THREE.Plane(UP,0),hitP=new THREE.Vector3(),aimLocal=new THREE.Vector3(),holdPos=new THREE.Vector3(),holdQ=new THREE.Quaternion(),pickMesh=[];
 // V4: a finite, local occlusion ray. Never raycast all 80k plant instances when placing
 // a book on an interior table. Bounding tests are conservative; exact mesh triangles
 // still decide both previews and the committed placement.
 const occCache=new Map(),instCache=new WeakMap(),rayHits=[],instanceHits=[];
 const localInv=new THREE.Matrix4(),instanceMat=new THREE.Matrix4(),probeMesh=new THREE.Mesh();
 const segEnd=new THREE.Vector3(),segA=new THREE.Vector3(),segB=new THREE.Vector3(),aabbHit=new THREE.Vector3();
 // Keep the working set local to the hand. The halo covers every legal
 // 5 m placement ray until the camera has translated more than 1.5 m.
 const searchBall=new THREE.Sphere(new THREE.Vector3(),6.6),worldSphere=new THREE.Sphere();
 let occList=[],lastOccBuild=-Infinity,lastSceneChildren=-1;
 const diagnostics={rangeRejects:0,rangeCandidates:0,cacheBuilds:0,scannedMeshes:0,checks:0,ordinaryCandidates:0,instanceCandidates:0,instancesBroadphase:0,rayMs:0,lastOrdinary:0,lastInstances:0,lastScanned:0};
 function visibleNow(o){let q=o;for(;q&&q!==scene;q=q.parent)if(!q.visible)return false;return q===scene;}
 function opaqueNow(o){if(!o?.isMesh||o===face||o.userData.ignorePick||o.userData.pickThrough||!visibleNow(o))return false;if(held?.type==='tea'&&ancestor(o,held.item.object))return false;const m=o.material;return !(Array.isArray(m)?m.every(v=>v.transparent):m?.transparent)}
 function instanceBounds(o){
   const g=o.geometry,version=o.instanceMatrix.version,count=o.count,old=instCache.get(o);
   if(old&&old.version===version&&old.count===count&&old.geometry===g)return old;
   if(!g.boundingSphere)g.computeBoundingSphere();
   const base=g.boundingSphere;if(!base||!Number.isFinite(base.radius))return null;
   const a=o.instanceMatrix.array,centers=new Float32Array(count*4),box=new THREE.Box3();
   const cx=base.center.x,cy=base.center.y,cz=base.center.z,rr=(base.radius+.025)**2;
   let minX=Infinity,minY=Infinity,minZ=Infinity,maxX=-Infinity,maxY=-Infinity,maxZ=-Infinity;
   for(let i=0,m=0;i<count;i++,m+=16){
     const x=a[m]*cx+a[m+4]*cy+a[m+8]*cz+a[m+12],y=a[m+1]*cx+a[m+5]*cy+a[m+9]*cz+a[m+13],z=a[m+2]*cx+a[m+6]*cy+a[m+10]*cz+a[m+14];
     const s0=a[m]*a[m]+a[m+1]*a[m+1]+a[m+2]*a[m+2],s1=a[m+4]*a[m+4]+a[m+5]*a[m+5]+a[m+6]*a[m+6],s2=a[m+8]*a[m+8]+a[m+9]*a[m+9]+a[m+10]*a[m+10];
     const q=rr*Math.max(s0,s1,s2),r=Math.sqrt(q),j=i*4;
     centers[j]=x;centers[j+1]=y;centers[j+2]=z;centers[j+3]=q;
     minX=Math.min(minX,x-r);minY=Math.min(minY,y-r);minZ=Math.min(minZ,z-r);maxX=Math.max(maxX,x+r);maxY=Math.max(maxY,y+r);maxZ=Math.max(maxZ,z+r);
   }box.min.set(minX,minY,minZ);box.max.set(maxX,maxY,maxZ);
   const result={version,count,geometry:g,centers,box};instCache.set(o,result);return result;
 }
 function updateOccBound(r){
   const o=r.o,g=o.geometry;if(!g)return false;
   // Candidate objects already have renderer-updated world matrices. For committed
   // picks, the caller refreshes only nearby/currently visible objects if needed.
   if(o.isInstancedMesh){
     const inf=instanceBounds(o);if(!inf||inf.box.isEmpty())return false;
     r.inst=inf;r.box.copy(inf.box).applyMatrix4(o.matrixWorld);
   }else{
     if(!g.boundingBox)g.computeBoundingBox();
     if(!g.boundingBox||g.boundingBox.isEmpty())return false;
     r.inst=null;r.box.copy(g.boundingBox).applyMatrix4(o.matrixWorld).expandByScalar(o.morphTargetInfluences?.length ? .03 : .006);
   }return true;
 }
 function refreshOccluders(now,force=false){
   if(!force&&now-lastOccBuild<1200&&scene.children.length===lastSceneChildren&&searchBall.center.distanceToSquared(ray.ray.origin)<2.25)return;
   searchBall.center.copy(ray.ray.origin);
   lastOccBuild=now;lastSceneChildren=scene.children.length;const next=[];
   scene.traverseVisible(o=>{
     if(!o.isMesh||o===face||o.userData.pickThrough)return;
     const m=o.material;if(Array.isArray(m)?m.every(v=>v.transparent):m?.transparent)return;
     let r=occCache.get(o);if(!r){r={o,box:new THREE.Box3(),inst:null};occCache.set(o,r);}
     // No full-scene forced updateMatrixWorld: update the object's path only while
     // building the low-frequency cache. Renderer handles geometry in normal frames.
     if(force)o.updateWorldMatrix?.(true,false);
     // These outdoor batches explicitly store the full-instance bounding
     // sphere. Reject the whole distant grove before materialising per-leaf
     // spheres; the currently selected quality may show only a subset.
     if(o.isInstancedMesh&&o.userData.fullCount&&o.boundingSphere){
       worldSphere.copy(o.boundingSphere).applyMatrix4(o.matrixWorld);
       if(!searchBall.intersectsSphere(worldSphere)){diagnostics.rangeRejects++;return;}
     }
     if(updateOccBound(r)&&r.box.intersectsSphere(searchBall))next.push(r);
     else diagnostics.rangeRejects++;
   });
   // Drop references to removed crop batches; meshes reused elsewhere remain cached.
   if(occCache.size>next.length*1.6+24){const live=new Set(next.map(r=>r.o));for(const o of occCache.keys())if(!live.has(o))occCache.delete(o);}
   occList=next;diagnostics.rangeCandidates+=next.length;diagnostics.cacheBuilds++;diagnostics.scannedMeshes+=next.length;diagnostics.lastScanned=next.length;
 }
 function segmentHitsBox(box,far2){if(box.containsPoint(ray.ray.origin))return true;const p=ray.ray.intersectBox(box,aabbHit);return !!p&&p.distanceToSquared(ray.ray.origin)<=far2;}
 function exactInstances(r,maxDist){
   const o=r.o,inf=r.inst;if(!inf||!o.layers.test(ray.layers))return 0;
   localInv.copy(o.matrixWorld).invert();ray.ray.at(maxDist,segEnd);segA.copy(ray.ray.origin).applyMatrix4(localInv);segB.copy(segEnd).applyMatrix4(localInv);
   const dx=segB.x-segA.x,dy=segB.y-segA.y,dz=segB.z-segA.z,len2=dx*dx+dy*dy+dz*dz;if(len2<1e-9)return 0;
   const a=inf.centers,m=o.instanceMatrix.array;let candidates=0;diagnostics.instancesBroadphase+=inf.count;
   probeMesh.geometry=o.geometry;probeMesh.material=o.material;
   for(let i=0,j=0;i<inf.count;i++,j+=4){
     const x=a[j]-segA.x,y=a[j+1]-segA.y,z=a[j+2]-segA.z,q=Math.max(0,Math.min(1,(x*dx+y*dy+z*dz)/len2));
     const ax=x-q*dx,ay=y-q*dy,az=z-q*dz;
     if(ax*ax+ay*ay+az*az>a[j+3])continue;
     instanceMat.fromArray(m,i*16);probeMesh.matrixWorld.multiplyMatrices(o.matrixWorld,instanceMat);
     probeMesh.raycast(ray,instanceHits);candidates++;
   }return candidates;
 }

 function wake(shadow=false){engine.invalidate?.(shadow)}
 function persistTea(){const d={};for(const t of teaItems){const o=t.object;if(held?.type==='tea'&&t.id===held.id)continue;
   if(t!==tray&&o.parent===tray?.object)d[t.id]={parent:'tray',position:o.position.toArray(),quaternion:o.quaternion.toArray()};
   else d[t.id]={parent:'world',position:o.getWorldPosition(new THREE.Vector3()).toArray(),quaternion:o.getWorldQuaternion(new THREE.Quaternion()).toArray()}}store.set(d)}
 function ignored(root,value,record=[]){root.traverse(o=>{if(!o.isMesh)return;if(value){record.push([o,o.userData.ignorePick]);o.userData.ignorePick=true}});return record}
 function restoreIgnored(list){for(const [o,v] of list||[])if(v===undefined)delete o.userData.ignorePick;else o.userData.ignorePick=v}
 function clear(){held=null;engine.setHoverEnabled?.(true);target=null;ghost.visible=false;hud.hidden=true;bookRotate.hidden=true;lastHud='';wake()}
 function setHint(text){if(text!==lastHud){lastHud=text;hud.querySelector('.fxp-hint').textContent=text;if(held?.type==='book'&&bbar)bbar.title=text}}
 function showUI(){const h=held;engine.setHoverEnabled?.(!h);hud.hidden=!h||h.type!=='tea';bookRotate.hidden=!h||h.type!=='book';if(h?.type==='tea')hud.querySelector('.fxp-name').textContent=h.item.label;setHint('点选空处放下 · E 对准放置')}
 function carryBook(id){if(!id)return;if(held?.type==='book'&&held.id===id)return;if(held?.type==='tea')cancel();held={type:'book',id,yaw:0,item:{id,type:'book',label:books.available?.find(x=>x.id===id)?.title||'书本'}};target=null;showUI();wake(true)}
 function syncBook(){const s=books?.getState?.();if(s?.mode==='hand'&&s.id){carryBook(s.id)}else if(held?.type==='book')clear()}
 function bookEvent(){syncBook()}
 document.addEventListener('fuxue:reader',bookEvent);
 function beginTea(id){const item=teaBy.get(id);if(!item)return false;if(held?.type==='tea'&&held.id===id)return true;if(held)cancel();if(books?.getState?.().id)books.deactivate?.(false);
  const o=item.object,prior={parent:o.parent,p:o.position.clone(),q:o.quaternion.clone(),s:o.scale.clone()},yaw=yawOf(o);scene.attach(o);
  held={type:'tea',id,item,yaw,prior,flags:ignored(o,true)};target=null;showUI();wake(true);notify('拿起'+item.label+'，点案面或书架空处放下。');return true
 }
 function cancel(){const h=held;if(!h)return false;if(h.type==='book'){books.cancelPickup?.();if(held===h)clear();wake(true);return true}
  const o=h.item.object,p=h.prior;restoreIgnored(h.flags);p.parent.add(o);o.position.copy(p.p);o.quaternion.copy(p.q);o.scale.copy(p.s);clear();wake(true);return true
 }
 function objects(){
  const a=[];for(const t of teaItems){if(held?.type==='tea'&&(t.id===held.id||ancestor(t.object,held.item.object)))continue;
   // A tray is its support base, not a compound AABB including cups.
   const p=t.object.getWorldPosition(new THREE.Vector3()),yaw=yawOf(t.object);
   const traySize=t.container?{width:t.width,depth:t.depth,height:t.height}:t;
   a.push({id:t.id,type:'tea',object:t.object,area:rect(p.x,p.z,traySize.width,traySize.depth,yaw),minY:p.y,maxY:p.y+traySize.height})}
  for(const b of books?.movableBooks?.()||[]){if(b.held||!b.object.visible)continue;const bx=boxOf(b.object);if(trimBox(bx))a.push({type:'book',id:b.id,object:b.object,area:boxRect(bx),minY:bx.min.y,maxY:bx.max.y})}
  return a
 }
 function allSurfaces(){
  const a=surfaceList.slice();if(tray&&!(held?.type==='tea'&&held.id===tray.id)){const p=tray.object.getWorldPosition(new THREE.Vector3());a.push(surface('tray','茶盘',p.x,p.y+tray.top,p.z,.574,.292,yawOf(tray.object),{container:tray.object}))}
  return a
 }
 function canFit(s,x,z,yaw,w,d,h){
  const a=rect(x,z,w,d,yaw);if(s.clearance&&h>s.clearance)return '上方空间不足';
  if(!corners(a).every(([x,z])=>inside(s,x,z,.007)))return '边缘太窄，放下会悬空';
  for(const local of s.occupied||[]){const [lx,lz]=local.offset||[0,0],[wx,wz]=worldLocal(lx,lz,s.x,s.z,s.yaw),w=local.width||2*local.radius||0,d=local.depth||2*local.radius||0;if(w>0&&d>0&&overlap(a,rect(wx,wz,w,d,s.yaw)))return '这里已有器物'}
  if(staticBlocks.some(b=>b.surface===s.id&&overlap(a,b)))return '这里已有器物';
  for(const b of stockBoxes){if(b.max.y>s.y+.004&&b.min.y<s.y+h+.005&&overlap(a,boxRect(b)))return '这里已有藏书'}
  for(const b of objects()){if(s.container===b.object)continue;if(held?.type===b.type&&held.id===b.id)continue;if(b.maxY>s.y+.004&&b.minY<s.y+h+.005&&overlap(a,b.area))return '这里已有器物'}
  return ''
 }
 function dimensions(s){if(held?.type==='book')return s.shelf?[{w:.237,d:.323,h:.031,closed:true}]:[{w:.486,d:.333,h:.045,closed:false},{w:.237,d:.323,h:.031,closed:true}];
  const t=held?.item;return t?[{w:t.width,d:t.depth,h:t.height+(t.container?.17:0),closed:false}]:[]}
 function atSurface(s,p){
  const yaw=held.yaw;let invalid=null;for(const box of dimensions(s)){const cause=canFit(s,p.x,p.z,yaw,box.w,box.d,box.h),r={...box,x:p.x,y:s.y,z:p.z,yaw,surface:s.id,label:s.label,s,valid:!cause,reason:cause};if(r.valid)return r;invalid=r}
  return invalid
 }
 function rayAt(x,y){const r=canvas?.getBoundingClientRect();if(!r?.width||!r.height)return false;if(!finite(x)||!finite(y)){x=r.left+r.width/2;y=r.top+r.height/2}
  ndc.set((x-r.left)/r.width*2-1,-(y-r.top)/r.height*2+1);cam.updateMatrixWorld(true);ray.setFromCamera(ndc,cam);ray.near=.035;ray.far=5;return true}
 function firstOpaque(maxDist=5,exact=false){
  const started=performance.now();diagnostics.checks++;
  const far=Math.min(5,maxDist+.025),far2=far*far;
  refreshOccluders(started,exact);
  pickMesh.length=0;rayHits.length=0;instanceHits.length=0;let instances=0;
  const oldFar=ray.far;ray.far=far;
  for(const r of occList){
    const o=r.o;if(!opaqueNow(o))continue;
    // Movable props can change while the broader cache is warm. Refit only their
    // bounding boxes; static world and large instance clouds need no recompute.
    if(r.inst&&(r.inst.version!==o.instanceMatrix.version||r.inst.count!==o.count||r.inst.geometry!==o.geometry))updateOccBound(r);
    if(!segmentHitsBox(r.box,far2))continue;
    if(r.inst)instances+=exactInstances(r,far);
    else if(o.layers.test(ray.layers))pickMesh.push(o);
  }
  if(pickMesh.length)ray.intersectObjects(pickMesh,false,rayHits);
  let nearest=null;for(const hits of [rayHits,instanceHits])for(const h of hits)if(h.distance>.035&&(!nearest||h.distance<nearest.distance))nearest=h;
  ray.far=oldFar;diagnostics.ordinaryCandidates+=pickMesh.length;diagnostics.instanceCandidates+=instances;diagnostics.lastOrdinary=pickMesh.length;diagnostics.lastInstances=instances;diagnostics.rayMs+=performance.now()-started;
  return nearest;
 }
 function find(x,y,occlusion=true,exact=false){if(!held||!rayAt(x,y)||ray.ray.direction.y>=-.012)return null;const choices=[];
  for(const s of allSurfaces()){plane.constant=-s.y;const p=ray.ray.intersectPlane(plane,hitP);if(!p||!inside(s,p.x,p.z))continue;const dist=p.distanceTo(ray.ray.origin);if(dist<.10||dist>4.5||ray.ray.origin.y<s.y-.06)continue;choices.push({s,p:p.clone(),dist})}
  if(!choices.length)return null;choices.sort((a,b)=>a.dist-b.dist);
  const c=choices[0],result=atSurface(c.s,c.p);if(!result)return null;
  if(result.valid&&occlusion){const hit=firstOpaque(c.dist,exact);if(hit&&hit.distance<c.dist-.045&&Math.abs(hit.point.y-c.s.y)>.023){result.valid=false;result.reason='落点被前方器物或墙面挡住'}}
  return result
 }
 function preview(r){
  const prev=target;target=r;
  const same=(!prev&&!r)||!!(prev&&r&&prev.surface===r.surface&&prev.valid===r.valid&&prev.reason===r.reason&&Math.abs(prev.x-r.x)<.001&&Math.abs(prev.z-r.z)<.001&&Math.abs(prev.yaw-r.yaw)<.0005&&prev.w===r.w&&prev.d===r.d);
  const show=!!r,changedVisible=ghost.visible!==show;
  if(same&&!changedVisible)return;
  ghost.visible=show;
  if(!r){setHint('点案面、隔板等空处放下');if(changedVisible)wake();return}
  ghost.position.set(r.x,r.y+.004,r.z);ghost.rotation.set(0,r.yaw,0);ghost.scale.set(r.w,1,r.d);faceM.color.set(r.valid?0xe4c78d:0xb65340);edgeM.color.set(r.valid?0xf2da9c:0xe49070);setHint(r.valid?'放在'+r.label+' · 点击落定':r.reason);wake()
 }
 function drop(r){if(!held||!r?.valid)return false;const h=held;
  if(h.type==='book'){const ok=books.placeAt?.({x:r.x,y:r.y,z:r.z,yaw:r.yaw,surface:r.surface,label:r.label,closed:r.closed});if(!ok)return false;if(held===h)clear()}
  else{const o=h.item.object;restoreIgnored(h.flags);scene.attach(o);o.position.set(r.x,r.y+.001,r.z);o.quaternion.setFromAxisAngle(UP,r.yaw);o.scale.setScalar(1);o.updateWorldMatrix(true,false);if(r.s.container&&r.s.container!==o)r.s.container.attach(o);clear();persistTea()}
  notify('已放在'+r.label+'。');wake(true);return true
 }
 function tap(x,y){syncBook();if(!held)return false;if(books.isReading?.()||engine.getInputEnabled?.()===false)return true;
  const r=find(x,y,true,true);preview(r);if(r?.valid){drop(r);return true}notify(r?.reason||'请对准可承托物品的空案面或隔板。');wake();return true
 }
 function quick(){syncBook();if(held?.type!=='book')return false;const s=surfaceList.find(x=>x.id==='desk');
  for(const x of [-.55,-.3,-.77,-.13,.22,.45])for(const z of [-.65,-.49,-.93,-.33]){const r=atSurface(s,{x,z});if(r?.valid)return drop(r)}notify('书案已满，请选择其他空处。');return false}
 books?.setQuickPlacement?.(quick);
 function dispatch(meta,object,hit){if(!meta)return false;if(meta.type==='book'){if(hit?.distance>4.5){notify('请走近书架再取阅。');return true}if(held?.type==='tea')cancel();books.pickup?.(meta.id)||books.interact?.(meta.id);syncBook();if(held)notify('取到手中，点任意空案面或隔板放下。');wake(true);return true}
  if(meta.type==='tea'&&teaBy.has(meta.id)){if(hit?.distance>4.5){notify('请走近茶具再取。');return true}return beginTea(meta.id)}return false
 }
 function rotate(){if(!held)return false;held.yaw=rad(held.yaw+Math.PI/4);if(pointer||target){preview(find(pointer?.x,pointer?.y,true))}wake();return true}
 function update(dt=0,camera=cam){if(disposed||!held)return; // Reader events synchronously maintain held state.
  const modal=books?.isReading?.()||engine.getInputEnabled?.()===false;
  if(held.type==='tea'){const t=held.item,large=t.container;camera.updateMatrixWorld(true);aimLocal.set(large?.15:.19,large?-.34:-.19,large?-.88:-.57);camera.localToWorld(aimLocal);holdPos.copy(aimLocal);const o=t.object,damp=1-Math.exp(-Math.max(.01,Math.min(.12,dt||.016))*13);o.position.lerp(holdPos,damp);holdQ.setFromAxisAngle(UP,held.yaw);o.quaternion.slerp(holdQ,damp)}
  if(modal){ghost.visible=false;return}
  const now=performance.now(),moved=lastCamera.distanceToSquared(camera.position)>.001||1-Math.abs(camera.quaternion.dot(lastRotation))>.00035;
  if(now-lastAim>180&&(moved||!target&&now-lastAim>750)){lastAim=now;lastCamera.copy(camera.position);lastRotation.copy(camera.quaternion);preview(find(pointer?.x,pointer?.y,true))}
 }
 function point(e){if(!held)return;if(e.pointerType!=='mouse'){pointer=null;return}pointer={x:e.clientX,y:e.clientY};const now=performance.now();if(now-lastAim>140){lastAim=now;preview(find(pointer.x,pointer.y,true))}}
 function key(e){if(!held||books?.isReading?.()||engine.getInputEnabled?.()===false||e.target?.closest?.('input,textarea,select'))return;if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();cancel()}else if(e.key.toLowerCase()==='r'){e.preventDefault();e.stopImmediatePropagation();rotate()}}
 const click=e=>{const b=e.target.closest('[data-placement]');if(!b)return;switch(b.dataset.placement){case'rotate':rotate();break;case'cancel':cancel();break;case'inspect':if(held?.type==='tea')onInspectTea(held.item.object.userData.interact);break}};
 hud.addEventListener('click',click);bookRotate.addEventListener('click',click);canvas?.addEventListener('pointermove',point,{passive:true});canvas?.addEventListener('pointerleave',()=>{pointer=null;});window.addEventListener('keydown',key,true);
 engine.setPlacementHandler?.(tap);syncBook();wake(true);
 return {dispatch,tap,update,cancel,rotate,getDiagnostics:()=>({...diagnostics,cacheSize:occList.length}),beginHold:(type,id)=>type==='book'?(books.pickup?.(id),syncBook(),!!held):beginTea(id),isHolding:()=>!!held,registerSurface(s){const v=normalizeSurface(s);if(!v)return false;surfaceList.push(v);return true},getState:()=>({held:held?{type:held.type,id:held.id,yaw:held.yaw}:null,target:target?{surface:target.surface,x:target.x,y:target.y,z:target.z,yaw:target.yaw,valid:target.valid,reason:target.reason,closed:target.closed}:null,tea:teaItems.map(t=>({id:t.id,position:t.object.getWorldPosition(new THREE.Vector3()).toArray(),yaw:yawOf(t.object),parent:t.object.parent===tray?.object?'tray':'world'})),books:books?.movableBooks?.().map(({id,pose,held})=>({id,pose,held}))||[]}),dispose(){if(disposed)return;cancel();disposed=true;occCache.clear();occList.length=0;probeMesh.geometry=null;probeMesh.material=null;engine.setPlacementHandler?.(null);books?.setQuickPlacement?.(null);document.removeEventListener('fuxue:reader',bookEvent);window.removeEventListener('keydown',key,true);canvas?.removeEventListener('pointermove',point);hud.remove();bookRotate.remove();scene.remove(ghost);face.geometry.dispose();faceM.dispose();edge.geometry.dispose();edgeM.dispose()}}
}
