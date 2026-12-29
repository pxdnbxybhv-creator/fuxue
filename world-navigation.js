// 拂雪 V3 — metres, first-person body, no render dependencies.
// This subsystem uses the architectural walkable surface/height contract;
// a floor ray alone never grants permission to walk onto a roof or water.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const finite=Number.isFinite;
const DEFAULT_BOUNDS={minX:-4.18,maxX:4.18,minZ:-2.98,maxZ:2.98};
const value=(v,k,i)=>Array.isArray(v)?v[i]:v?.[k];
const id=(x,z)=>x+','+z;
function normalizeBox(b){
  const a=b?.min,c=b?.max;if(!a||!c)return null;
  const lo=['x','y','z'].map((k,i)=>Number(value(a,k,i))),hi=['x','y','z'].map((k,i)=>Number(value(c,k,i)));
  if(!lo.every(finite)||!hi.every(finite))return null;
  return {minX:Math.min(lo[0],hi[0]),maxX:Math.max(lo[0],hi[0]),
    minY:Math.min(lo[1],hi[1]),maxY:Math.max(lo[1],hi[1]),
    minZ:Math.min(lo[2],hi[2]),maxZ:Math.max(lo[2],hi[2]),source:b};
}
class Heap{
  constructor(){this.a=[];}
  push(i,f){const a=this.a,n={i,f};let p=a.length;a.push(n);while(p){const k=(p-1)>>1;if(a[k].f<=f)break;a[p]=a[k];p=k;}a[p]=n;}
  pop(){const a=this.a;if(!a.length)return null;const first=a[0],last=a.pop();if(a.length){let p=0;while(p*2+1<a.length){let k=p*2+1;if(k+1<a.length&&a[k+1].f<a[k].f)k++;if(last.f<=a[k].f)break;a[p]=a[k];p=k;}a[p]=last;}return first;}
  get length(){return this.a.length;}
}
class Hash{
  constructor(cell=1.35){this.cell=cell;this.map=new Map();this.large=[];}
  rebuild(boxes,r){
    this.map.clear();this.large=[];
    for(const b of boxes){
      const x0=Math.floor((b.minX-r)/this.cell),x1=Math.floor((b.maxX+r)/this.cell);
      const z0=Math.floor((b.minZ-r)/this.cell),z1=Math.floor((b.maxZ+r)/this.cell);
      if((x1-x0+1)*(z1-z0+1)>320){this.large.push(b);continue;}
      for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
        const key=id(x,z),list=this.map.get(key);if(list)list.push(b);else this.map.set(key,[b]);
      }
    }
  }
  at(x,z){return this.map.get(id(Math.floor(x/this.cell),Math.floor(z/this.cell)))||[];}
}
export function createWorldNavigation(options={}){
  let bounds={...DEFAULT_BOUNDS},radius=.19,standing=1.69,stepUp=.235,stepDown=.30,grid=.255,version=0;
  let ground=()=>0,walk=null,staticBoxes=[],dynamicBoxes=[],spatial=new Hash(),dynamic=new Hash();
  const safeBounds=()=>{
    if(bounds.maxX<=bounds.minX||bounds.maxZ<=bounds.minZ)bounds={...DEFAULT_BOUNDS};
  };
  function configure(spec={}){
    const b=spec.bounds||spec;
    for(const k of Object.keys(DEFAULT_BOUNDS))if(finite(b?.[k]))bounds[k]=b[k];safeBounds();
    if(finite(spec.bodyRadius))radius=clamp(spec.bodyRadius,.14,.36);
    if(finite(spec.bodyHeight))standing=clamp(spec.bodyHeight,1.25,2);
    if(finite(spec.stepUp))stepUp=clamp(spec.stepUp,.08,.42);
    if(finite(spec.stepDown))stepDown=clamp(spec.stepDown,.10,.45);
    if(finite(spec.grid))grid=clamp(spec.grid,.16,.40);
    if(typeof spec.heightAt==='function')ground=spec.heightAt;
    if(typeof spec.canWalk==='function')walk=spec.canWalk;
    if(Array.isArray(spec.colliders))staticBoxes=spec.colliders.map(normalizeBox).filter(Boolean);
    spatial.rebuild(staticBoxes,radius);dynamic.rebuild(dynamicBoxes,radius);version++;
    return api;
  }
  function setColliders(boxes=[]){staticBoxes=(boxes||[]).map(normalizeBox).filter(Boolean);spatial.rebuild(staticBoxes,radius);version++;return api;}
  function setDynamicColliders(boxes=[]){dynamicBoxes=(boxes||[]).map(normalizeBox).filter(Boolean);dynamic.rebuild(dynamicBoxes,radius);version++;return api;}
  function heightAt(x,z){let h;try{h=ground(x,z);}catch{return NaN;}return finite(h)?h:NaN;}
  function sampleGround(x,z){
    if(!finite(x)||!finite(z)||x<bounds.minX||x>bounds.maxX||z<bounds.minZ||z>bounds.maxZ)return {ok:false,reason:'boundary'};
    // canWalk supplied by world already includes the body radius at real path edges.
    if(walk&&!walk(x,z,radius))return {ok:false,reason:'surface'};
    const y=heightAt(x,z);return finite(y)?{ok:true,x,z,y}:{ok:false,reason:'water'};
  }
  function collide(x,z,y,box){
    if(box.maxY<=y+.095||box.minY>=y+standing)return null; // floor/threshold or overhead eaves
    const cx=clamp(x,box.minX,box.maxX),cz=clamp(z,box.minZ,box.maxZ);
    const dx=x-cx,dz=z-cz,sq=dx*dx+dz*dz;if(sq>=radius*radius-1e-10)return null;
    const len=Math.sqrt(sq);
    let nx=0,nz=0,pen=radius-len;
    if(len>1e-7){nx=dx/len;nz=dz/len;}
    else{const sides=[[x-box.minX,-1,0],[box.maxX-x,1,0],[z-box.minZ,0,-1],[box.maxZ-z,0,1]].sort((a,b)=>a[0]-b[0]);nx=sides[0][1];nz=sides[0][2];pen+=sides[0][0];}
    return {ok:false,reason:'collider',normal:[nx,nz],penetration:pen,box:box.source};
  }
  function sample(x,z){
    const g=sampleGround(x,z);if(!g.ok)return g;
    let hit=null;
    // Small local lists: heavy visual meshes never enter this CPU collision query.
    for(const group of [spatial.at(x,z),spatial.large,dynamic.at(x,z),dynamic.large])for(const b of group){
      const c=collide(x,z,g.y,b);if(c&&(!hit||c.penetration>hit.penetration))hit=c;
    }
    return hit||g;
  }
  function canOccupy(x,z){return sample(x,z).ok;}
  function transition(from,to,checkObstacles=true){
    const n=Math.max(1,Math.ceil(Math.hypot(to.x-from.x,to.z-from.z)/.072));
    let prev=finite(from.y)?from.y:heightAt(from.x,from.z);
    if(!finite(prev))return {ok:false,reason:'start'};
    let q;
    for(let i=1;i<=n;i++){
      const t=i/n,x=from.x+(to.x-from.x)*t,z=from.z+(to.z-from.z)*t;
      q=checkObstacles?sample(x,z):sampleGround(x,z);
      if(!q.ok)return q;
      const dh=q.y-prev;
      if(dh>stepUp||dh<-stepDown)return {ok:false,reason:'step',rise:dh};
      prev=q.y;
    }
    return q;
  }
  function segmentClear(ax,az,bx,bz){const a=sample(ax,az);return a.ok&&transition(a,{x:bx,z:bz}).ok;}
  // A circle sweeps below the eye. Tangent projection first, axis fallbacks second;
  // repeated small sweeps cannot tunnel through a jamb or narrow bridge railing.
  function sweep(state,dx,dz){
    const x0=Number(state?.x),z0=Number(state?.z),h0=heightAt(x0,z0);
    if(!finite(dx)||!finite(dz)||!finite(h0))return {x:x0,z:z0,y:h0,dx:0,dz:0,blocked:true,reason:'start'};
    let cur={x:x0,z:z0,y:h0},reason='',hitX=false,hitZ=false;
    const n=Math.max(1,Math.min(250,Math.ceil(Math.hypot(dx,dz)/Math.max(.035,radius*.36)))),vx=dx/n,vz=dz/n;
    for(let i=0;i<n;i++){
      const target={x:cur.x+vx,z:cur.z+vz},direct=transition(cur,target);
      if(direct.ok){cur=direct;continue;}
      reason=direct.reason;
      const candidates=[];
      if(direct.normal){
        const [nx,nz]=direct.normal,into=vx*nx+vz*nz;
        if(into<0)candidates.push([vx-into*nx,vz-into*nz]);
      }
      candidates.push([vx,0],[0,vz]);
      // The option making the most progress toward intended displacement wins.
      let best=null,score=1e-10;
      for(const [a,b] of candidates){if(Math.hypot(a,b)<1e-6)continue;
        const q=transition(cur,{x:cur.x+a,z:cur.z+b});if(!q.ok)continue;
        const v=a*vx+b*vz;if(v>score){score=v;best=q;}
      }
      if(best){
        if(Math.abs(best.x-cur.x-vx)>1e-5)hitX=true;
        if(Math.abs(best.z-cur.z-vz)>1e-5)hitZ=true;
        cur=best;
      }else{hitX=hitX||Math.abs(vx)>1e-8;hitZ=hitZ||Math.abs(vz)>1e-8;}
    }
    return {x:cur.x,z:cur.z,y:cur.y,dx:cur.x-x0,dz:cur.z-z0,blocked:!!reason,hitX,hitZ,reason};
  }
  function nearestWalkable(x,z,opt={}){
    const orig=sample(x,z);if(orig.ok)return orig;
    const max=finite(opt.maxDistance)?clamp(opt.maxDistance,.04,4):2.25;
    const preference=Array.isArray(opt.direction)?opt.direction:[0,0];
    // Find close points but don't cut across open water. Used for intentionally
    // leaning viewpoints; normal walking always uses sweep.
    for(let r=.045;r<=max+.001;r+=.045){
      const count=Math.max(24,Math.ceil(2*Math.PI*r/.13));let best=null,score=-Infinity;
      for(let i=0;i<count;i++){
        const a=i/count*Math.PI*2,px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r,q=sample(px,pz);
        if(!q.ok)continue;
        const go=transition({x,z,y:heightAt(x,z)},q,false);
        if(!go.ok)continue;const s=Math.cos(a)*preference[0]+Math.sin(a)*preference[1];
        if(s>score){best=q;score=s;}
      }
      if(best)return best;
    }return null;
  }
  function route(sx,sz,tx,tz,opt={}){
    const S=sample(sx,sz),T=sample(tx,tz);if(!S.ok||!T.ok)return [];
    if(segmentClear(sx,sz,tx,tz))return [[tx,tz]];
    const size=grid,nx=Math.ceil((bounds.maxX-bounds.minX)/size),nz=Math.ceil((bounds.maxZ-bounds.minZ)/size);
    // Avoid browser stalls for unexpectedly huge imported maps; normal estate is
    // roughly 25k cells. A* can still search >100k where the user extends it.
    const maxNodes=Math.min(180000,Number(opt.maxNodes)||120000);if(nx*nz>maxNodes)return [];
    const N=nx*nz,g=new Float64Array(N).fill(Infinity),parents=new Int32Array(N).fill(-1);
    const visiting=new Uint8Array(N),known=new Uint8Array(N),heights=new Float32Array(N);
    const at=i=>({x:Math.min(bounds.maxX-.001,bounds.minX+(i%nx+.5)*size),z:Math.min(bounds.maxZ-.001,bounds.minZ+(Math.floor(i/nx)+.5)*size)});
    function tile(i){
      const p=at(i);
      if(!known[i]){const a=sample(p.x,p.z);known[i]=a.ok?1:2;heights[i]=a.y||0;}
      return known[i]===1?{...p,y:heights[i],ok:true}:null;
    }
    function near(p){
      const i0=clamp(Math.floor((p.x-bounds.minX)/size),0,nx-1),j0=clamp(Math.floor((p.z-bounds.minZ)/size),0,nz-1);
      const out=[];
      for(let u=-2;u<=2;u++)for(let v=-2;v<=2;v++){
        const i=i0+u,j=j0+v;if(i<0||j<0||i>=nx||j>=nz)continue;
        const k=j*nx+i,a=tile(k);if(a&&transition(p,a).ok)out.push([k,Math.hypot(p.x-a.x,p.z-a.z)]);
      }
      return out.sort((a,b)=>a[1]-b[1]).slice(0,8);
    }
    const starts=near(S),ends=new Set(near(T).map(a=>a[0]));if(!starts.length||!ends.size)return [];
    const h=i=>{const p=at(i);return Math.hypot(tx-p.x,tz-p.z);},open=new Heap();
    for(const [i,c] of starts){g[i]=c;parents[i]=-1;open.push(i,c+h(i));}
    let end=-1,iterations=0;
    while(open.length&&iterations++<maxNodes){
      const i=open.pop().i;if(visiting[i])continue;visiting[i]=1;
      if(ends.has(i)&&transition(tile(i),T).ok){end=i;break;}
      const c=i%nx,r=Math.floor(i/nx),a=tile(i);if(!a)continue;
      for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
        if(!dx&&!dz||c+dx<0||r+dz<0||c+dx>=nx||r+dz>=nz)continue;
        const j=(r+dz)*nx+c+dx;if(visiting[j])continue;
        const b=tile(j);if(!b||!transition(a,b).ok)continue;
        if(dx&&dz){const p=tile(r*nx+c+dx),q=tile((r+dz)*nx+c);if(!p||!q||!transition(a,p).ok||!transition(a,q).ok)continue;}
        const newG=g[i]+Math.hypot(dx*size,dz*size,b.y-a.y);
        if(newG<g[j]){g[j]=newG;parents[j]=i;open.push(j,newG+h(j));}
      }
    }
    if(end<0)return [];
    const raw=[];for(let i=end;i>=0;i=parents[i]){const p=at(i);raw.push([p.x,p.z]);}raw.reverse();raw.push([tx,tz]);
    // Greedy line-of-sight compression preserves the same radius and actual
    // height transitions. A route cannot "smooth" a turn by cutting the river.
    const out=[];let px=sx,pz=sz,i=0;
    while(i<raw.length){
      let j=raw.length-1;
      while(j>i&&!segmentClear(px,pz,...raw[j]))j--;
      if(!segmentClear(px,pz,...raw[j]))return [];
      [px,pz]=raw[j];out.push(raw[j]);i=j+1;
    }
    return out;
  }
  function getDiagnostics(){return {bounds:{...bounds},radius,standing,stepUp,stepDown,grid,version,staticColliders:staticBoxes.length,dynamicColliders:dynamicBoxes.length};}
  const api={configure,setColliders,setDynamicColliders,heightAt,sample,sampleGround,canOccupy,transition,segmentClear,sweep,nearestWalkable,route,getDiagnostics};
  configure(options);return api;
}
