// 拂雪 V4 | A fully three-dimensional, navigable Jiangnan homestead.
// Units = metres. Nothing in the walkable region is a photo backdrop.
// CC0 scanned PBR materials in assets/world, see SOURCES.md.
import * as THREE from 'three';
import {buildHall} from './assets/world/hall.js?v=5';
import {buildRiver} from './assets/world/river.js?v=5';

const DIM={minX:-28.8,maxX:12.2,minZ:-12,maxZ:17.4};
const clamp=THREE.MathUtils.clamp;
const V=THREE.Vector3,Q=THREE.Quaternion;
const ROOM={hall:{x0:-4.4,x1:4.4,z0:-3.2,z1:3.2},study:{x0:4.4,x1:9.4,z0:-3.2,z1:1.5},kitchen:{x0:5.2,x1:9.2,z0:4.0,z1:7.6}};
const roomList=Object.values(ROOM);
export const landmarks={
  home:{position:[5.10,1.55,-1.60],target:[7.82,1.02,-.55],label:'拂雪小书房'},
  bedroom:{position:[5.95,1.55,.55],target:[7.67,1.14,-1.8],label:'小书房'},
  hall:{position:[-1.08,1.58,2.77],target:[.35,1.10,-1.1],label:'会客厅'},
  courtyard:{position:[-1.14,1.56,6.92],target:[0,1.6,1.5],label:'庭院'},
  kitchen:{position:[7.20,1.58,7.40],target:[7.3,1.11,5.0],label:'厨房'},
  farm:{position:[.1,1.56,9.18],target:[-1.6,.72,12.5],label:'菜圃'},
  animals:{position:[4.56,1.56,12.22],target:[7.8,.79,12.8],label:'饲养小院'},
  bridge:{position:[-10.56,2.82,5.20],target:[-17.2,1.0,1.40],label:'石拱桥'},
  river:{position:[-4.92,1.56,5.25],target:[-13.3,.45,-3.8],label:'临水'},
  pavilion:{position:[-15.65,1.55,-5.0],target:[-9.6,.73,-1],label:'水榭'},
  westGarden:{position:[-23.31,1.57,3.8],target:[-20.5,1.2,7.9],label:'对岸园林'},
  backGarden:{position:[1.245,1.56,-5.522],target:[-.8,1.4,-8.1],label:'后花园'}
};
const pos=(x,y,z)=>new V(x,y,z);

function textureLibrary(quality='auto'){
  const loader=new THREE.TextureLoader(), scans={},items=[],ids=['floor','beam','plaster','moss-wall','slate','path','stone','soil','grass','bark','rock'];
  const model=q=>q==='low'||q==='auto'?'lite':'hi';
  let tier=model(quality),revision=0;
  function url(id,tag,t){return new URL('./assets/world/'+id+'-'+tag+(t==='lite'?'-lite':'')+'.webp',import.meta.url).href;}
  for(const id of ids){
    scans[id]={};
    for(const tag of ['diff','normal','rough']){
      const tx=loader.load(url(id,tag,tier));tx.wrapS=tx.wrapT=THREE.RepeatWrapping;tx.anisotropy=tier==='hi'?12:4;tx.minFilter=THREE.LinearMipmapLinearFilter;tx.magFilter=THREE.LinearFilter;tx.generateMipmaps=true;
      if(tag==='diff')tx.colorSpace=THREE.SRGBColorSpace;scans[id][tag]=tx;items.push({id,tag,tx});
    }
  }
  function setQuality(q='auto'){
    const next=model(q);if(next===tier)return;tier=next;const r=++revision;
    for(const it of items){
      loader.load(url(it.id,it.tag,tier),texture=>{
        if(r===revision){it.tx.image=texture.image;it.tx.anisotropy=tier==='hi'?12:4;it.tx.needsUpdate=true;}
        texture.dispose();
      });
    }
  }
  return {scans,setQuality};
}

export function buildWorld(scene,options={}){
  const group=new THREE.Group();group.name='拂雪 · 整座水乡私宅';scene.add(group);
  const lib=textureLibrary(options.quality||'auto'),scans=lib.scans;
  const hall=buildHall(group,scans),river=buildRiver(group,scans);
  const shell=new THREE.Group();shell.name='江南宅院 · 屋构与园林';group.add(shell);
  let seed=0xf1738bfd;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296),range=(a,b)=>a+(b-a)*rnd(),I=new Q(),UP=pos(0,1,0),colliders=[];
  const std=(name,c,rough=.92,normal=.77,opts={})=>{
    const m=scans[name];
    return new THREE.MeshStandardMaterial({map:m?.diff,normalMap:m?.normal,normalScale:new THREE.Vector2(normal,normal),roughnessMap:m?.rough,roughness:rough,metalness:0,color:c,vertexColors:true,...opts});
  };
  const timber=std('beam',0xd2c3ae,.75,.48),beam=std('beam',0x9d8a77,.79,.49),woodAccent=std('beam',0xe2c9a4,.71,.46);
  const roofUnderside=beam.clone();roofUnderside.side=THREE.DoubleSide;
  const plaster=std('plaster',0xf8f3eb,.98,.29),oldPlaster=std('moss-wall',0xeae6d8,.98,.72),floor=std('floor',0xc7b5a1,.94,.88);
  const stone=std('stone',0xb9bfb9,.98,.86),path=std('path',0xd9d9d0,.98,.92),slate=std('slate',0xaeb9bc,.94,.84,{side:THREE.DoubleSide});
  const tileCap=std('slate',0x777e81,.87,.73),grassMat=std('grass',0xa3b48e,.98,.75),soilMat=std('soil',0xc3c1ae,.99,.82);
  const rockMat=std('rock',0xa2b0ac,.98,.86),barkMat=std('bark',0xbfb3a5,.99,.88);
  const snowMat=new THREE.MeshStandardMaterial({color:0xe6eceb,roughness:.92,side:THREE.DoubleSide});
  const brass=new THREE.MeshStandardMaterial({color:0x867049,metalness:.55,roughness:.46,vertexColors:true});
  const paperTex=new THREE.TextureLoader().load(new URL('./assets/room/paper.webp',import.meta.url).href);paperTex.colorSpace=THREE.SRGBColorSpace;paperTex.wrapS=paperTex.wrapT=THREE.RepeatWrapping;
  const paper=new THREE.MeshStandardMaterial({map:paperTex,color:0xf0dfbc,emissive:0xeed9ad,emissiveMap:paperTex,emissiveIntensity:.18,roughness:.97,side:THREE.DoubleSide,vertexColors:true});
  const silk=new THREE.MeshStandardMaterial({map:paperTex,color:0xe9c78e,emissive:0xffb25b,emissiveIntensity:.025,roughness:.91,side:THREE.DoubleSide,vertexColors:true});
  // Geometry is merged by material in spatial zones (not one world-wide batch),
  // so the engine can cull whole buildings, gardens and distant terraces.
  const buckets=new Map(),p=new V(),n=new V(),seasonSnow=[],staticLOD=[],terrainLOD=[];let zone='hall-exterior',detailTier='both';
  const sceneNormal=new V();
  function collider(x,y,z,w,h,d){colliders.push(new THREE.Box3(pos(x-w/2,y-h/2,z-d/2),pos(x+w/2,y+h/2,z+d/2)));}
  function append(geo,loc,mat,opt={}){
    // The rolled wall caps alone used to have a single sphere covering both
    // riverbanks. Four strips keep most of that micro-detail out of a lateral
    // view without fragmenting other material batches into hundreds of draws.
    const sector=zone==='estate-walls'&&mat===tileCap?(loc.x<-12?'W':loc.x>8?'E':loc.z<0?'N':'S'):'';
    const casts=opt.cast!==false,lod=opt.lod||detailTier,key=zone+sector+'-'+mat.uuid+'-'+casts+'-'+lod;let b=buckets.get(key);if(!b){b={p:[],n:[],uv:[],c:[],i:[],mat,casts,zone,lod};buckets.set(key,b);}
    const P=geo.attributes.position,N=geo.attributes.normal,U=geo.attributes.uv,ind=geo.index,off=b.p.length/3,q=opt.q||I;
    const tint=opt.tint??1,t=Array.isArray(tint)?tint:[tint,tint,tint],scale=opt.scale??1;
    for(let j=0;j<P.count;j++){
      p.fromBufferAttribute(P,j);const [x,y,z]=[p.x,p.y,p.z];n.fromBufferAttribute(N,j);
      const ax=Math.abs(n.x),ay=Math.abs(n.y),az=Math.abs(n.z);
      p.applyQuaternion(q).add(loc);n.applyQuaternion(q);b.p.push(p.x,p.y,p.z);b.n.push(n.x,n.y,n.z);
      let u,v;
      if(opt.kind==='uv'){u=U?U.getX(j):0;v=U?U.getY(j):0;}
      else if(opt.kind==='wood'){
        const axis=opt.axis||'y';
        if(axis==='x'){u=(ay>az?z:y)*3.6;v=x*.63;}
        else if(axis==='z'){u=(ax>ay?y:x)*3.6;v=z*.63;}
        else {u=(ax>az?z:x)*3.6;v=y*.63;}
      }else if(opt.kind==='terrain'){u=p.x/scale;v=p.z/scale;}
      else {u=(ax>az?p.z:p.x)/scale;v=(ay>=ax&&ay>=az?p.z:p.y)/scale;}
      b.uv.push(u,v);b.c.push(t[0],t[1],t[2]);
    }
    if(ind)for(let j=0;j<ind.count;j++)b.i.push(off+ind.getX(j));else for(let j=0;j<P.count;j++)b.i.push(off+j);
    geo.dispose();
  }
  const box=(x,y,z,w,h,d,m,o={})=>append(new THREE.BoxGeometry(w,h,d),pos(x,y,z),m,o);
  function pole(x,y,z,w,h,d,m=timber,axis='y',t=1,solid=false){
    const g=new THREE.BoxGeometry(w,h,d);append(g,pos(x,y,z),m,{kind:'wood',axis,tint:t});
    if(solid)collider(x,y,z,w,h,d);
  }
  function rod(a,b,r,mat,r2=r,tint=1,solid=false,sides=8){
    a=new V(...a);b=new V(...b);const d=b.clone().sub(a),len=d.length();if(len<.001)return;
    append(new THREE.CylinderGeometry(r2,r,len,sides),a.clone().lerp(b,.5),mat,{kind:'wood',q:new Q().setFromUnitVectors(UP,d.normalize()),tint,lod:detailTier==='both'&&!solid&&Math.max(r,r2)<.0105?'high':detailTier});
    if(solid)collider(a.x,a.y+len*.5,a.z,r*2,len,r*2);
  }
  function curved(points,r0,r1,m,tint=1){for(let i=1;i<points.length;i++)rod(points[i-1],points[i],THREE.MathUtils.lerp(r0,r1,(i-1)/(points.length-1)),m,THREE.MathUtils.lerp(r0,r1,i/(points.length-1)),tint,false,10);}
  function ground(x,z,w,d,m=grassMat,y=-.02,scale=2){
    const geo=new THREE.PlaneGeometry(w,d);geo.rotateX(-Math.PI/2);append(geo,pos(x,y,z),m,{kind:'terrain',scale,cast:false});
  }
  // Building wall spans with actual openings, no fake transparent wall.
  // axis x means parallel to x, at fixed z; axis z means parallel to z, at fixed x.
  const wallBase=(axis,f,a,b,h0,h1,mat=plaster,solid=true,th=.11)=>{
    if(b-a<.005||h1-h0<.005)return;
    if(axis==='x'){box((a+b)/2,(h0+h1)/2,f,b-a,h1-h0,th,mat,{scale:1.0});if(solid)collider((a+b)/2,(h0+h1)/2,f,b-a,h1-h0,th);}
    else {box(f,(h0+h1)/2,(a+b)/2,th,h1-h0,b-a,mat,{scale:1.0});if(solid)collider(f,(h0+h1)/2,(a+b)/2,th,h1-h0,b-a);}
  };
  const openings=(axis,f,a,b,ceiling,holes=[],material=plaster)=>{
    holes=[...holes].sort((x,y)=>x.a-y.a);let lo=a;
    for(const hole of holes){wallBase(axis,f,lo,hole.a,0,ceiling,material);wallBase(axis,f,hole.a,hole.b,0,hole.bottom,material);wallBase(axis,f,hole.a,hole.b,hole.top,ceiling,material);lo=hole.b;}
    wallBase(axis,f,lo,b,0,ceiling,material);
  };
  // Joinery of actual lattice windows: raised sill, divided sash, narrow step
  // rails, fine paper panels on the outermost bays only. Open air elsewhere.
  function lattice(axis,f,a,b,bot,top,n=3){
    const ww=b-a,cc=(a+b)/2,H=top-bot;
    // Half-lap mortise carpentry has distinct front/back depths at each hierarchy.
    // Crossings are never rendered as two competing coplanar surface polygons.
    const vertical=(s,y,w,h,m=beam)=>{const dep=w>=.075?.106:w>=.045?.086:w>=.025?.069:.053;
      w=Math.max(.015,w);if(axis==='x')pole(s,y,f,w,h,dep,m,'y');else pole(f,y,s,dep,h,w,m,'y');};
    const horizontal=(s,y,w,h,m=beam)=>{const dep=h>=.080?.112:h>=.054?.091:h>=.025?.077:h>=.017?.061:.043;
      h=Math.max(.016,h);if(axis==='x')pole(s,y,f,w,h,dep,m,'x');else pole(f,y,s,dep,h,w,m,'z');};
    for(const q of [a,b])vertical(q,(bot+top)/2,.085,H+.08,timber);
    horizontal(cc,top,ww+.13,.10,timber);horizontal(cc,bot,ww+.16,.11,timber);
    for(let k=1;k<n;k++)vertical(a+ww*k/n,(bot+top)/2,.055,H,beam);
    for(let j=0;j<n;j++){
      const lo=a+ww*j/n+.039,hi=a+ww*(j+1)/n-.039,w=hi-lo,mid=(hi+lo)/2;
      for(const q of [lo,hi])vertical(q,(bot+top)/2,.028,H-.12,woodAccent);
      for(let k=1;k<=2;k++)vertical(lo+w*k/3,(bot+top)/2,.016,H-.15,beam);
      for(const h of [bot+.25,bot+H*.51,top-.20])horizontal(mid,h,w,.018,beam);
      for(let k=0;k<3;k++){
        let x=lo+w*(k+.5)/3;for(const h of [bot+.13,top-.10]){
          horizontal(x,h-.036,w/5.5,.012,woodAccent);horizontal(x,h+.036,w/5.5,.012,woodAccent);
          vertical(x-w/11,h,.012,.076,woodAccent);vertical(x+w/11,h,.012,.076,woodAccent);
        }
      }
      if(j===0||j===n-1){const g=new THREE.PlaneGeometry(w,H-.12);const q=axis==='x'?I:new Q().setFromAxisAngle(UP,Math.PI/2);append(g,axis==='x'?pos(mid,(bot+top)/2,f+.007):pos(f+.007,(bot+top)/2,mid),paper,{kind:'uv',q,cast:false});}
    }
    // The lower sill is a real collision barrier even where lattice appears open.
    if(axis==='x')collider(cc,bot+.025,f,ww,.085,.15);else collider(f,bot+.025,cc,.15,.085,ww);
  }
  function doorway(axis,f,a,b,h,open=true){
    if(axis==='x'){
      for(const x of[a,b])pole(x,h*.5,f,.091,h,.135,beam,'y');
      pole((a+b)/2,h+.02,f,b-a+.15,.11,.14,beam,'x');
      pole((a+b)/2,.021,f,b-a+.12,.045,.16,timber,'x');
    }else{
      for(const z of[a,b])pole(f,h*.5,z,.135,h,.091,beam,'y');
      pole(f,h+.02,(a+b)/2,.14,.11,b-a+.15,beam,'z');
      pole(f,.021,(a+b)/2,.16,.045,b-a+.12,timber,'z');
    }
  }
  function plinth(x0,x1,z0,z1){
    // Floor exterior plinth elevates joinery above damp courtyard by only a small threshold.
    box((x0+x1)/2,-.075,(z0+z1)/2,x1-x0+.06,.115,z1-z0+.06,stone,{scale:1.8,cast:false});
  }
  function floorSurface(x0,x1,z0,z1,m=floor){
    ground((x0+x1)/2,(z0+z1)/2,x1-x0,z1-z0,m,.002,2.0);
  }
  // Roofs are 3D curved tile channels with roof-normal/roughness from real slate.
  // Ridge along x; rafters and tile endcaps are physical geometry.
  function roof(cx,cz,w,d,eave,rise,over=.50){
    const W=w/2+over,D=d/2+over;
    const y=(t,k)=>eave+rise*Math.pow(1-t,1.31)+.095*Math.pow(t,8)+.23*Math.pow(Math.abs(k),9)*t*t*t;
    const segments=Math.ceil(W*2/.115)*4,steps=28;
    for(const side of[-1,1]){
      const a=[],uv=[],ix=[];
      for(let j=0;j<=steps;j++){const t=j/steps;for(let i=0;i<=segments;i++){
        const k=2*i/segments-1,roll=[0,.018,.030,.018][i%4],course=.008*Math.cos(t*Math.PI*2*10);
        a.push(cx+k*W,y(t,k)+roll+course,cz+side*t*D);uv.push((k*.5+.5)*(W*2/1.5),t*D/1.5);
        if(j&&i){const n=j*(segments+1)+i,v=n-segments-1;if(side>0)ix.push(n,v,v-1,n,v-1,n-1);else ix.push(n,v-1,v,n,n-1,v-1);}
      }}
      const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(a,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(ix);geo.computeVertexNormals();
      append(geo,pos(0,0,0),slate,{kind:'uv',lod:'high'});
      // Low retains the same full roof shape and three-dimensional roof roll.
      // The actual wooden underside is a lightweight, continuous physical deck.
      const lp=[],lu=[],li=[],LS=13,LK=Math.max(28,Math.round(W*2/.21)*2);
      for(let j=0;j<=LS;j++){const t=j/LS;for(let i=0;i<=LK;i++){const k=2*i/LK-1;lp.push(cx+k*W,y(t,k)+(i%2?.015:.001),cz+side*t*D);lu.push((k*.5+.5)*(W*2/1.5),t*D/1.5);if(j&&i){const n=j*(LK+1)+i,v=n-LK-1;if(side>0)li.push(n,v,v-1,n,v-1,n-1);else li.push(n,v-1,v,n,n-1,v-1);}}}
      const lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.Float32BufferAttribute(lp,3));lg.setAttribute('uv',new THREE.Float32BufferAttribute(lu,2));lg.setIndex(li);lg.computeVertexNormals();
      const lining=lg.clone();lining.translate(0,-.061,0);append(lining,pos(0,0,0),roofUnderside,{kind:'uv'});append(lg,pos(0,0,0),slate,{kind:'uv',lod:'low'});
      const pa=[],pi=[],K=72,L=24;
      for(let j=0;j<=L;j++){const t=j/L;for(let i=0;i<=K;i++){
        const k=2*i/K-1;pa.push(cx+k*W,y(t,k)+.046,cz+side*t*D);
        if(j&&i){const ni=j*(K+1)+i,pr=ni-K-1;const cover=.58+.28*Math.sin(k*13.8+t*13.)+.23*Math.cos(k*21.4-t*17.0)+.10*Math.sin(t*49.+k*27.);if(cover>.30&&t<.94){if(side>0)pi.push(ni,pr,pr-1,ni,pr-1,ni-1);else pi.push(ni,pr-1,pr,ni,ni-1,pr-1);}}
      }}
      const sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.Float32BufferAttribute(pa,3));sg.setIndex(pi);sg.computeVertexNormals();
      const snowRoof=new THREE.Mesh(sg,snowMat);snowRoof.visible=false;snowRoof.receiveShadow=true;shell.add(snowRoof);seasonSnow.push(snowRoof);
      for(let x=cx-W+.055;x<cx+W;x+=.115){
        const k=(x-cx)/W,h=y(1,k);
        detailTier=Math.round((x-cx)/.115)%3===0?'both':'high';rod([x,h+.014,cz+side*(D-.09)],[x,h+.011,cz+side*(D+.014)],.033,tileCap,.034,range(.85,1.08),false,8);detailTier='both';
        if(Math.round((x-cx)/.115)%3===0)rod([x,h-.112,cz+side*(D-.45)],[x,h-.016,cz+side*(D+.015)],.035,beam,.026,.94);
      }
      for(const sg of[-1,1]){let curve=[];for(let j=0;j<=12;j++){let t=j/12;curve.push([cx+sg*W,y(t,sg)+.060,cz+side*t*D]);}curved(curve,.069,.048,tileCap);}
      pole(cx,eave-.14,cz+side*(d/2+.13),w+.25,.225,.17,beam,'x',.94);
    }
    let ridge=[];for(let i=0;i<=24;i++){let k=i/12-1;ridge.push([cx+k*W,eave+rise+.096+.17*Math.pow(Math.abs(k),10),cz]);}curved(ridge,.086,.074,tileCap);
    for(const side of[-1,1])curved([[cx+side*(W-.18),eave+rise+.16,cz],[cx+side*W,eave+rise+.25,cz],[cx+side*(W+.13),eave+rise+.36,cz],[cx+side*(W+.21),eave+rise+.47,cz]],.067,.019,tileCap);
  }
  function ceiling(x0,x1,z0,z1,h){
    pole((x0+x1)/2,h+.064,(z0+z1)/2,x1-x0+.08,.049,z1-z0+.08,beam,'z',.78);
    for(let x=x0+.13;x<x1;x+=.29)pole(x,h,(z0+z1)/2,.286,.059,z1-z0,timber,'z',range(.94,1.06));
    for(let z=z0+.32;z<z1;z+=1.03)pole((x0+x1)/2,h-.15,z,x1-x0,.16,.16,beam,'x',.96);
    pole((x0+x1)/2,h-.25,z0+.13,x1-x0,.17,.18,beam,'x');
    pole((x0+x1)/2,h-.25,z1-.13,x1-x0,.17,.18,beam,'x');
  }
  function decorPost(x,z,h=2.6){
    box(x,.065,z,.26,.13,.26,stone,{scale:1.5});pole(x,h*.5+.07,z,.155,h-.13,.155,timber,'y',.97,true);
    for(let j=0;j<3;j++)pole(x,h-.14+j*.06,z,.21+j*.06,.071,.17+j*.061,beam,'x');
  }
  const warmFixtures=[];
  function lantern(x,y,z,wall=false,light=true){
    const baseY=y-.01;
    const g=new THREE.LatheGeometry([new THREE.Vector2(.018,-.14),new THREE.Vector2(.095,-.09),new THREE.Vector2(.119,-.015),new THREE.Vector2(.105,.074),new THREE.Vector2(.024,.137)],24);
    append(g,pos(x,y,z),silk,{kind:'uv',cast:false});
    for(const v of[-.13,.13])rod([x-.10,y+v,z],[x+.10,y+v,z],.020,beam,.020,.88);
    for(let i=0;i<10;i++){const a=i*2*Math.PI/10,dx=Math.cos(a),dz=Math.sin(a);curved([[x+.020*dx,y-.132,z+.020*dz],[x+.097*dx,y-.083,z+.097*dz],[x+.120*dx,y-.015,z+.120*dz],[x+.105*dx,y+.074,z+.105*dz],[x+.025*dx,y+.135,z+.025*dz]],.004,.003,beam,.88);}
    rod([x,y+.14,z],[x,y+.29,z],.009,brass,.009);
    if(light){const l=new THREE.PointLight(0xffb774,0,4.0,2);l.position.set(x,y-.035,z);shell.add(l);warmFixtures.push(l);}
  }
  // Hall is original room but has real doorways and exterior roof now.
  zone='hall-facade';roof(0,0,8.8,6.4,3.51,1.44,.61);
  // Hall walls collision exact openings; western windows have solid sill/door-free wall.
  collider(0,1.75,-3.245,8.85,3.50,.10);
  for(const [a,b] of [[-4.43,-1.92],[-.35,4.43]])collider((a+b)/2,1.75,3.245,b-a,3.5,.10);
  collider(-4.445,1.75,0,.10,3.50,6.44);
  for(const [a,b] of [[-3.22,-2.09],[-1.11,3.22]])collider(4.445,1.75,(a+b)/2,.1,3.5,b-a);
  for(const x of [-4.2,0,4.2]){decorPost(x,3.43,3.13);decorPost(x,-3.43,3.13);}
  // Traditionally inward-opened panel leaves. They leave the exterior door jambs
  // and both physical inscriptions completely readable from the courtyard.
  for(const [x,sg] of [[-1.89,-1],[-.38,1]]){
    const z=2.835;pole(x,1.15,z,.068,2.28,.71,timber,'y',.93,true);
    for(const zz of[z-.30,z+.30])pole(x-sg*.034,1.15,zz,.031,2.16,.048,beam,'y');
    for(const yy of [.27,1.10,1.89])pole(x-sg*.036,yy,z,.035,.07,.61,beam,'z');
    rod([x-sg*.046,1.18,z+.21],[x-sg*.08,1.18,z+.21],.023,brass,.022);
  }
  ground(-1.14,3.82,2.4,1.25,path,.016,2);
  // Small actual lintel on courtyard entrance makes the open door read as a portal.
  doorway('x',3.20,-1.92,-.35,2.49);
  for(const [a,b] of [[-3.83,-2.37],[.31,1.94],[2.34,3.91]]){
    lattice('x',3.21,a,b,.89,2.61,3);
    pole((a+b)/2,.50,3.27,b-a+.12,.46,.075,timber,'x',.94);
    pole((a+b)/2,.30,3.32,b-a+.10,.045,.05,beam,'x',.92);
    pole((a+b)/2,.71,3.32,b-a+.10,.045,.05,beam,'x',.92);
    for(const x of [a+.075,b-.075])pole(x,.505,3.32,.04,.42,.055,beam,'y',.92);
  }
  lantern(-2.27,2.38,3.39,true,true);lantern(.01,2.38,3.39,true,true);
  // 唐·刘禹锡《陋室铭》。面向门（由 +z 看向 -z）时，右联在世界 +x。
  // 传统竖排自上而下，右「斯是陋室」左「惟吾德馨」，以哑金书写在陈木面。
  function entranceCouplet(x,side,text){
    const y=1.416,z=3.322,w=.245,h=1.62;
    pole(x,y,z,w,h,.056,beam,'y',.72);
    // Fine raised wooden border is geometry, with separate depth from the inscription.
    for(const q of[-1,1])pole(x+q*.111,y,z+.031,.022,h,.026,woodAccent,'y',.66);
    for(const q of[-1,1])pole(x,y+q*(h/2-.013),z+.031,w,.026,.026,woodAccent,'x',.66);
    const tx=new THREE.TextureLoader().load(new URL('./assets/world/entrance-couplet-'+side+'.webp',import.meta.url).href);
    tx.colorSpace=THREE.SRGBColorSpace;tx.anisotropy=8;tx.generateMipmaps=true;tx.minFilter=THREE.LinearMipmapLinearFilter;tx.magFilter=THREE.LinearFilter;
    const mat=new THREE.MeshStandardMaterial({map:tx,roughness:.71,metalness:.025,color:0xffffff});
    const m=new THREE.Mesh(new THREE.PlaneGeometry(.203,1.548),mat);m.name='正门楹联 · '+text;m.position.set(x,y,z+.033);m.castShadow=false;m.receiveShadow=true;
    m.userData={inscription:text,traditionalSide:side,reading:'top-to-bottom'};shell.add(m);
  }
  entranceCouplet(-.22,'right','斯是陋室');entranceCouplet(-2.15,'left','惟吾德馨');

  // Bedroom: deliberately lower ceiling, quiet windows and deep texture scale.
  zone='private-study';const A=ROOM.study;plinth(A.x0,A.x1,A.z0,A.z1);floorSurface(A.x0,A.x1,A.z0,A.z1);
  openings('x',-3.20,4.40,9.43,2.86,[],plaster);
  openings('x',1.50,4.40,9.43,2.86,[{a:5.81,b:8.03,bottom:.81,top:2.33}],plaster);
  openings('z',9.40,-3.20,1.50,2.86,[{a:-.45,b:.93,bottom:.86,top:2.28}],plaster);
  // Shared west wall is provided by the hall: do not duplicate the real passage.
  lattice('x',1.50,5.81,8.03,.81,2.33,4);lattice('z',9.40,-.45,.93,.86,2.28,3);
  doorway('z',4.43,-2.09,-1.11,2.12);
  for(const [x,z] of [[4.52,-3.09],[9.30,-3.09],[9.30,1.39],[4.52,1.39]])decorPost(x,z,2.80);
  pole(9.30,.095,-.84,.047,.174,4.53,beam,'z',.91);
  for(const [a,b] of [[-3.12,-2.09],[-1.11,1.42]])pole(4.50,.095,(a+b)/2,.047,.174,b-a,beam,'z',.91);
  for(const z of [-3.12,1.42])pole(6.90,.095,z,4.82,.174,.047,beam,'x',.91);
  ceiling(4.4,9.4,-3.2,1.50,2.87);roof(6.90,-.85,5.0,4.70,2.94,1.05,.48);
  // A sheltered south walk outside the private windows and delicate flower rail.
  ground(6.9,1.91,5.06,.82,path,-.007,2);
  pole(6.9,.11,2.30,4.95,.16,.10,stone,'x');
  for(const x of [4.66,9.12])pole(x,1.20,2.26,.115,2.40,.115,timber,'y',.94,true);
  lantern(5.54,2.25,-2.83,true,true);lantern(8.90,2.05,.84,true,true);
  // Kitchen, separate small annex, full head-height south entry and real windows.
  zone='kitchen-architecture';const K=ROOM.kitchen;plinth(K.x0,K.x1,K.z0,K.z1);floorSurface(K.x0,K.x1,K.z0,K.z1,path);
  openings('x',4.00,5.2,9.2,2.88,[],plaster);
  openings('x',7.60,5.2,9.2,2.88,[{a:6.62,b:7.78,bottom:0,top:2.18}],plaster);
  openings('z',5.20,4.0,7.60,2.88,[{a:5.05,b:6.55,bottom:1.02,top:2.24}],plaster);
  openings('z',9.20,4.0,7.60,2.88,[{a:5.22,b:6.44,bottom:1.09,top:2.24}],plaster);
  lattice('z',5.20,5.05,6.55,1.02,2.24,3);lattice('z',9.20,5.22,6.44,1.09,2.24,2);
  doorway('x',7.60,6.62,7.78,2.18);
  for(const [x,z] of [[5.35,4.14],[8.99,4.14],[5.35,7.46],[8.99,7.46]])decorPost(x,z,2.82);
  ceiling(5.2,9.2,4.0,7.6,2.90);roof(7.2,5.80,4.0,3.6,2.97,.88,.49);
  // Small blackened ceramic smoke cap for the traditional stove.
  box(8.23,3.83,4.62,.46,1.02,.46,oldPlaster,{scale:.9});box(8.23,4.36,4.62,.63,.15,.62,tileCap,{scale:.8});box(8.23,4.47,4.62,.48,.10,.47,stone,{scale:.6});
  lantern(7.20,2.36,6.90,false,true);lantern(8.01,2.40,7.86,true,true);
  // Earth and flagstone are actual ground geometry (~31m garden depth).
  zone='east-terrain';ground((DIM.maxX-5.42)/2,2.7,DIM.maxX+5.42,29.4,grassMat,-.023,3.0);
  zone='west-terrain';ground((DIM.minX-19.15)/2,2.7,Math.abs(DIM.minX+19.15),29.4,grassMat,-.023,3.0);
  zone='courtyard-paths';
  // Paved forecourt, staggered path strips, and actual flagstone edging.
  ground(.04,5.52,7.75,4.44,path,-.009,2.0);ground(-1.13,3.68,2.04,1.12,path,-.008,2.0);
  ground(-3.70,5.20,3.46,1.48,path,-.007,2.0);
  ground(-4.99,2.69,.85,29.25,path,-.004,2.0);
  ground(.10,12.56,1.28,9.47,path,-.008,2.0);
  ground(4.18,10.31,1.22,10.48,path,-.009,2.0);
  ground(7.20,8.32,4.03,1.52,path,-.007,2.0);
  ground(4.79,2.91,1.04,3.12,path,-.008,2.0);
  ground(10.45,.70,1.20,14.3,path,-.010,2.0);
  ground(1.08,-5.05,7.55,1.26,path,-.009,2.0);
  ground(4.06,-6.40,1.36,5.3,path,-.008,2.0);
  ground(-3.30,-6.49,1.80,4.16,path,-.008,2.0);
  ground(-21.38,5.20,4.48,1.43,path,-.007,2.0);
  ground(-20.08,-.15,1.85,12.4,path,-.009,2.0);
  ground(-21.0,9.85,3.65,2.0,path,-.01,2.0);
  // Irregular weathered coping stones line the court without crossing doorways.
  for(let x=-3.62;x<3.88;x+=.38){const d=.36+range(-.04,.04);box(x,.015,7.75,d,.049,.20,stone,{scale:.74,tint:range(.86,1.04),cast:false});}
  for(let z=4.1;z<7.75;z+=.42)for(const x of [-3.90,3.93])box(x,.018,z,.19,.045,.405,stone,{scale:.70,tint:range(.88,1.07),cast:false});
  // Farm and animal modules have flat real soil substrate and enough safe room.
  ground(.05,12.0,7.50,6.80,soilMat,-.016,1.3);
  ground(7.7,12.75,5.40,5.50,soilMat,-.016,1.3);
  // Retained raised earth garden beds, not generic empty lawn.
  ground(-1.55,-9.00,6.20,4.16,soilMat,-.020,1.3);
  ground(7.0,-7.15,4.4,5.1,grassMat,-.018,2.4);
  ground(-24.9,-3.5,5.6,19.5,grassMat,-.021,2.5);
  // Perimeter walls (whitewashed grey masonry, mossed base, real dark rolled cap).
  function gardenWall(axis,f,a,b,h=1.63,gap=null){
    const sections=gap?[[a,gap[0]],[gap[1],b]]:[[a,b]];
    for(const [lo,hi] of sections){
      if(hi-lo<.1)continue;wallBase(axis,f,lo,hi,0,h,oldPlaster,true,.20);
      wallBase(axis,f,lo,hi,0,.25,stone,false,.25);
      if(axis==='x')pole((lo+hi)/2,h+.035,f,hi-lo,.13,.34,tileCap,'x',.98);
      else pole(f,h+.035,(lo+hi)/2,.34,.13,hi-lo,tileCap,'z',.98);
      for(let s=lo+.04;s<hi;s+=.125){
        if(axis==='x')rod([s,h+.11,f-.20],[s,h+.11,f+.20],.038,tileCap,.038,range(.88,1.07),false,7);
        else rod([f-.20,h+.11,s],[f+.20,h+.11,s],.038,tileCap,.038,range(.88,1.07),false,7);
      }
      for(let s=lo+.1;s<hi;s+=2.1){
        if(axis==='x')box(s,h*.48,f,.29,h*.96,.26,plaster,{scale:.95});else box(f,h*.48,s,.26,h*.96,.29,plaster,{scale:.95});
      }
    }
  }
  zone='estate-walls';gardenWall('z',12.05,-12.0,17.42,1.95);
  gardenWall('x',-11.93,-5.33,12.06,1.92);
  gardenWall('x',17.35,-5.34,12.06,1.83,[-1.21,1.19]);
  gardenWall('z',-28.65,-12.0,17.4,1.7);
  gardenWall('x',-11.93,-28.65,-19.26,1.55);
  gardenWall('x',17.35,-28.65,-19.26,1.63);
  // Formal gate at the south courtyard boundary; there is a genuine open portal.
  for(const x of[-1.27,1.25]){box(x,.13,17.30,.53,.26,.55,stone,{scale:1});pole(x,1.32,17.30,.24,2.4,.25,timber,'y',.93,true);}
  pole(0,2.48,17.30,3.0,.28,.28,beam,'x');roof(0,17.30,3.25,.82,2.80,.65,.35);
  lantern(-.94,2.25,16.98,false,true);lantern(.94,2.25,16.98,false,true);
  // Short garden walls and framed openings introduce quiet depth and enclosure.
  gardenWall('x',-5.82,-2.8,3.2,1.48,[-.66,.72]);
  gardenWall('z',10.80,-8.6,-3.9,1.37,[-6.6,-5.30]);
  // The canal bends out of the navigable estate; its distant shore is real
  // earth/stone geometry, so there can be no blank white ground seam at the horizon.
  zone='far-canal-shore';ground(-8.65,-18.1,41.2,9.3,grassMat,-.021,3.2);
  ground(-8.65,23.2,41.2,7.8,grassMat,-.021,3.2);
  box(-12.28,-.935,-13.50,13.80,1.93,.45,stone,{scale:1.9});
  box(-12.28,-.015,-13.28,13.86,.14,.40,stone,{scale:1.25});
  box(-12.28,-.97,19.32,13.90,1.96,.46,stone,{scale:1.8});
  // A long modest covered water corridor on the far bank. Recessed whitewashed
  // walls, carved wooden posts, weathered slate and open windows form real depth.
  roof(-12.5,-14.93,9.2,1.85,2.48,.70,.43);
  box(-12.5,.02,-14.85,9.14,.12,2.10,path,{scale:2.0,cast:false});
  for(let x=-16.95;x<-7.95;x+=1.49){
    decorPost(x,-13.98,2.41);decorPost(x,-15.85,2.41);
    pole(x,.655,-14.03,.09,.09,.09,beam,'y');
  }
  gardenWall('x',-16.14,-17.2,-7.75,1.81);
  for(let x=-16.25;x<-8.10;x+=1.58){
    pole(x,.65,-13.99,1.40,.075,.095,timber,'x');
    for(let i=0;i<5;i++)pole(x-.54+i*.27,.33,-13.99,.033,.59,.032,beam,'y');
  }
  // Asymmetric stepping rock and a moored, curved wooden sampan establish scale
  // in the foreground. Hull is actual concave wooden geometry, absent human models.
  const boatX=-8.72,boatZ=-1.6,B=1.38,L=3.58;
  {
    const p=[],uv=[],ix=[],N=28,M=10;
    for(let i=0;i<=N;i++){const t=i/N,k=2*t-1,wid=B*.5*Math.pow(Math.max(.0005,1-k*k),.56),z=boatZ+k*L*.5;
      for(let j=0;j<=M;j++){let u=2*j/M-1;const side=Math.abs(u),bottom=-.79+.08*Math.pow(Math.abs(k),5),y=bottom+.51*Math.pow(side,1.40)+.14*Math.pow(Math.abs(k),6);
        p.push(boatX+u*wid,y,z);uv.push(u*.8,k*1.8);
        if(i&&j){const a=i*(M+1)+j,b=a-M-1;ix.push(a,a-1,b-1,a,b-1,b);}
      }}
    const hullMat=timber.clone();hullMat.side=THREE.DoubleSide;const hull=new THREE.BufferGeometry();hull.setAttribute('position',new THREE.Float32BufferAttribute(p,3));hull.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));hull.setIndex(ix);hull.computeVertexNormals();append(hull,pos(0,0,0),hullMat,{kind:'uv'});
    for(const sg of[-1,1]){
      const line=[];for(let i=0;i<=20;i++){const k=i/10-1,wid=B*.5*Math.pow(Math.max(.0005,1-k*k),.56);line.push([boatX+sg*wid,-.28+.21*Math.pow(Math.abs(k),5),boatZ+k*L/2]);}curved(line,.030,.027,beam,.96);
    }
    for(let z=boatZ-L*.36;z<boatZ+L*.36;z+=.13){
      const k=(z-boatZ)/(L/2),w=B*.74*Math.pow(Math.max(.002,1-k*k),.61);
      pole(boatX,-.444,z,w,.035,.125,timber,'x',range(.83,1.07));
    }
    for(const z of [boatZ-.52,boatZ+.61])pole(boatX,-.29,z,B*.80,.06,.235,beam,'x',.94);
    rod([boatX-.35,-.23,boatZ+.43],[boatX+.51,-.24,boatZ-1.12],.025,timber,.020,.88);
    const rope=new THREE.MeshStandardMaterial({color:0xa09171,roughness:1,vertexColors:true});
    curved([[boatX+.52,-.26,boatZ+.72],[-7.50,-.43,boatZ+.85],[-6.58,-.45,boatZ+1.05],[-5.56,-.08,boatZ+1.18]],.012,.012,rope,.9);
    box(-5.34,.17,boatZ+1.18,.16,.37,.16,stone,{scale:.65});
  }
  // Porches, planted pot pedestals and viewing bench area.
  zone='garden-details';
  function irregularRock(x,y,z,r,shape=[1,1,1],solid=false){
    const g=new THREE.IcosahedronGeometry(r,2),P=g.attributes.position;
    for(let i=0;i<P.count;i++){const xx=P.getX(i),yy=P.getY(i),zz=P.getZ(i);const f=1+.17*Math.sin(xx*9+yy*5+zz*7)+.065*Math.cos(xx*24-zz*19);P.setXYZ(i,xx*f*shape[0],yy*f*shape[1],zz*f*shape[2]);}g.computeVertexNormals();
    append(g,pos(x,y,z),rockMat,{kind:'terrain',scale:2.70,tint:range(.78,1.12)});
    if(solid)collider(x,y,z,r*1.3*shape[0],r*1.6*shape[1],r*1.3*shape[2]);
  }
  for(const [cx,cz,s] of [[-2.65,-8.45,1.2],[3.48,-8.64,1.15],[8.50,-5.60,.95],[-23.7,-5.55,1.2],[-24.35,8.75,1.15],[-3.45,4.42,.56],[3.75,6.40,.52]]){
    for(let i=0;i<9;i++){const r=range(.16,.40)*s;irregularRock(cx+range(-.70,.70)*s,.10+r*.50,cz+range(-.65,.65)*s,r,[range(.7,1.15),range(.6,1.75),range(.68,1.2)],i<3);}
    irregularRock(cx,.63*s,cz,.42*s,[.80,1.75,.94],true);
  }
  // Charming pots (lathed, not upright cylinders), ornamental stands and flowering plants.
  const clay=new THREE.MeshStandardMaterial({color:0x655b49,roughness:.87,vertexColors:true});
  const glaze=new THREE.MeshStandardMaterial({color:0x829b91,roughness:.35,metalness:.015,vertexColors:true});
  const pots=[];
  function pot(x,z,r=.22,h=.32,m=clay){
    const pr=[[.55,0],[.62,.055],[.88,.22],[1,.65],[1.03,.85],[.99,.94],[1.05,.98],[1.05,1.02],[.90,1.02],[.88,.88],[.82,.74],[.63,.24]];
    const geo=new THREE.LatheGeometry(pr.map(([a,b])=>new THREE.Vector2(a*r,b*h)),24);append(geo,pos(x,.002,z),m,{kind:'uv'});box(x,h*.80,z,r*1.55,.06,r*1.55,soilMat,{scale:1.3});pots.push({x,z,y:h});collider(x,h/2,z,r*1.9,h,r*1.9);
  }
  for(const [x,z,r,h] of [[-2.79,3.91,.22,.36],[.40,3.88,.19,.31],[5.30,2.06,.25,.37],[8.48,2.04,.22,.32],[4.65,7.85,.21,.33],[9.67,7.94,.23,.35],[-22.1,6.0,.25,.38],[-23.1,-3.3,.27,.42]])pot(x,z,r,h,rnd()>.50?glaze:clay);
  // Outdoor tea bench and viewing low rail, always solid surfaces.
  for(const [cx,cz,dir] of [[-23.72,4.10,'z'],[2.60,-7.65,'x']]){
    if(dir==='z'){pole(cx,.45,cz,.44,.075,1.55,timber,'z',.98,true);for(const z of[cz-.59,cz+.59])for(const x of[cx-.17,cx+.17])pole(x,.21,z,.078,.41,.078,beam,'y',.96);}
    else {pole(cx,.45,cz,1.55,.075,.44,timber,'x',.98,true);for(const x of[cx-.59,cx+.59])for(const z of[cz-.17,cz+.17])pole(x,.21,z,.078,.41,.078,beam,'y',.96);}
  }
  // Dense biological silhouettes, with physical curved branches and pointed leaves.
  // Seasonal species use independent instance groups; no flat vegetation billboard.
  const leaves=[],leafMat=new THREE.MeshStandardMaterial({color:0xffffff,side:THREE.DoubleSide,roughness:.78});
  const leafGeo=(()=>{
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,-.30,.25,.033,0,.26,.087,.30,.25,.033,-.20,.64,.026,0,.65,.060,.20,.64,.026,0,1,-.03],3));
    geo.setIndex([0,1,2,0,2,3,1,4,5,1,5,2,2,5,6,2,6,3,4,7,5,5,7,6]);geo.computeVertexNormals();return geo;
  })();
  let leafTime={value:0};leafMat.onBeforeCompile=sh=>{
    sh.uniforms.timeGarden=leafTime;sh.vertexShader='uniform float timeGarden;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n#ifdef USE_INSTANCING\n transformed.z+=.065*transformed.y*sin(timeGarden*1.65+instanceMatrix[3].x*3.1+instanceMatrix[3].z*2.3);\n#endif');
  };
  const obj=new THREE.Object3D(),c0=new THREE.Color(),c1=new THREE.Color(),buds=[];
  function instanceLeaves(spec,species,kind='leaf'){
    if(!spec.length)return;for(let i=spec.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[spec[i],spec[j]]=[spec[j],spec[i]];}
    const mesh=new THREE.InstancedMesh(leafGeo,leafMat,spec.length);
    for(let i=0;i<spec.length;i++){
      const [a,b,width,k]=spec[i],d=b.clone().sub(a);obj.position.copy(a);obj.quaternion.setFromUnitVectors(UP,d.clone().normalize());obj.rotateY(range(-1.4,1.4));
      obj.scale.set(width,d.length(),width);obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix);
    }
    mesh.computeBoundingSphere();mesh.receiveShadow=true;mesh.castShadow=kind==='canopy';shell.add(mesh);leaves.push({mesh,species,spec,kind});
  }
  // Clip tree growth to the exterior, not the camera: real walls/eaves and every
  // leaf's endpoints are tested so foliage can frame a window but cannot penetrate it.
  function occupiedByHouse(p,extra=.18){
    if(p.y<=-.05||p.y>=4.45)return false;
    for(const r of roomList)if(p.x>=r.x0-extra&&p.x<=r.x1+extra&&p.z>=r.z0-extra&&p.z<=r.z1+extra)return true;
    return false;
  }
  function twigClear(a,b){for(let i=0;i<=8;i++){const p=a.clone().lerp(b,i/8);if(occupiedByHouse(p,.20))return false;}return true;}
  function leafyTree(x,z,H=3.5,species='leaf',dense=1){
    zone=x<-19?'west-tree-'+Math.round(z/5):'east-tree-'+Math.round(z/5);
    let spec=[],flowers=[];
    const root=pos(x,-.02,z),lean=pos(range(-.27,.27),0,range(-.27,.27));
    const trunk=[[x,-.02,z],[x+lean.x*.18,H*.29,z+lean.z*.18],[x+lean.x*.58,H*.56,z+lean.z*.58],[x+lean.x,H*.83,z+lean.z],[x+lean.x*1.1,H,z+lean.z*1.1]];
    curved(trunk,H*.045,H*.009,barkMat,range(.89,1.09));
    collider(x,.58,z,H*.09,1.6,H*.09);
    const branchN=species==='pine'?12:13;
    for(let j=0;j<branchN;j++){
      const angle=j*2.399+range(-.4,.4),height=H*(.40+j/branchN*.51),rad=(.68-j/branchN*.30)*H*range(.72,1.02);
      const a=pos(x+lean.x*height/H,height,z+lean.z*height/H),b=a.clone().add(pos(Math.cos(angle)*rad,range(.04,.22)*H,Math.sin(angle)*rad));
      if(species==='pine')b.y=a.y+range(-.08,.12)*H;
      const mid=a.clone().lerp(b,.52);mid.y+=(species==='pine'?.035:.11)*H;
      if(!twigClear(a,mid)||!twigClear(mid,b))continue;
      curved([a.toArray(),mid.toArray(),b.toArray()],H*.017,H*.0031,barkMat,range(.88,1.14));
      for(let k=0;k<4;k++){
        const az=angle+(k-1.5)*.81,t=range(.43,1.03),r2=H*range(.13,.26)*(species==='pine'?1.25:.92);
        const p=mid.clone().lerp(b,t),tip=p.clone().add(pos(Math.cos(az)*r2,range(.01,.12)*H,Math.sin(az)*r2));
        if(!twigClear(p,tip))continue;
        curved([p.toArray(),p.clone().lerp(tip,.5).add(pos(0,.08,0)).toArray(),tip.toArray()],H*.0058,H*.0014,barkMat,.92);
        const clusterR=H*(species==='pine'?.24:.20),count=Math.round((species==='pine'?82:68)*dense);
        for(let i=0;i<count;i++){
          const theta=range(0,Math.PI*2),u=range(-1,1),rr=Math.cbrt(rnd())*clusterR,rad=rr*Math.sqrt(1-u*u);
          const s=tip.clone().add(pos(Math.cos(theta)*rad,u*rr*(species==='pine'?.24:.68),Math.sin(theta)*rad));
          const len=H*range(species==='pine'?.035:.027,species==='pine'?.075:.059),ang=range(0,Math.PI*2);
          const tail=s.clone().add(pos(Math.cos(ang)*len,range(-.38,.53)*len,Math.sin(ang)*len));
          if(occupiedByHouse(s,.30)||occupiedByHouse(tail,.30))continue;
          spec.push([s,tail,len*(species==='pine'?.43:.62),rnd()]);
          if(species==='flower'&&i%7===0)flowers.push(s);
        }
      }
    }
    instanceLeaves(spec,species,'canopy');
    if(flowers.length){
      const petalGeom=new THREE.SphereGeometry(.034,6,4),mat=new THREE.MeshStandardMaterial({color:0xf0d5ce,roughness:.86});
      const m=new THREE.InstancedMesh(petalGeom,mat,flowers.length*3);let k=0;
      for(const p of flowers)for(let i=0;i<3;i++){const a=i*Math.PI*2/3;obj.position.copy(p).add(pos(Math.cos(a)*.021,range(-.012,.012),Math.sin(a)*.021));obj.rotation.set(range(-.55,.55),a,range(-.45,.45));obj.scale.set(1,.59,1.10);obj.updateMatrix();m.setMatrixAt(k++,obj.matrix);}
      m.computeBoundingSphere();shell.add(m);buds.push(m);
    }
  }
  // Plant near private windows for a sense of personal space, and layer taller
  // canopies behind the river pavilion and courtyard walls rather than a flat lawn.
  leafyTree(11.35,.48,3.68,'flower',1.15);
  leafyTree(8.90,3.16,2.40,'flower',1.06);
  leafyTree(-2.18,-8.85,4.10,'pine',1.03);
  leafyTree(3.17,-8.08,3.8,'flower',.95);
  leafyTree(8.45,-7.64,4.0,'leaf',.91);
  leafyTree(-23.2,-4.35,4.7,'pine',1.18);
  leafyTree(-25.95,-1.70,5.35,'pine',1.09);
  leafyTree(-22.1,1.1,4.2,'leaf',.83);
  leafyTree(-25.7,8.2,4.4,'flower',.92);
  leafyTree(-27.3,13.4,4.8,'pine',.80);
  leafyTree(-23.5,-9.1,4.1,'flower',.91);
  leafyTree(-18.4,-15.7,4.8,'pine',.75);leafyTree(-8.1,-15.0,4.5,'flower',.78);leafyTree(-13.6,-17.7,5.2,'pine',.68);
  // Small window-side shrub and real potted foliage. Delicate stems and leaves.
  const shrub=[];
  for(const {x,z,y} of pots){
    for(let j=0;j<12;j++){
      let a=j*2.399,H=range(.18,.52),r=range(.06,.24),start=pos(x,y-.025,z),tip=start.clone().add(pos(Math.cos(a)*r,H,Math.sin(a)*r));
      rod(start.toArray(),tip.toArray(),.006,barkMat,.002,1.0);
      for(let k=0;k<5;k++){
        let p=start.clone().lerp(tip,.27+k*.16),ang=a+(k%2?1:-1)*.95,len=range(.055,.118);
        shrub.push([p,p.clone().add(pos(Math.cos(ang)*len,.038,Math.sin(ang)*len)),len*.78,rnd()]);
      }
    }
  }
  for(const [cx,cz,r] of [[-3.3,-7.9,.48],[-1.9,-8.5,.65],[3.83,-7.6,.56],[11.2,-.9,.55],[9.0,2.7,.38],[-24.1,-4.6,.83],[-22.7,7.8,.67],[-23.3,1.8,.63]]){
    for(let i=0;i<190;i++){let a=range(0,Math.PI*2),rr=Math.sqrt(rnd())*r,x=cx+Math.cos(a)*rr,z=cz+Math.sin(a)*rr,y=.03+range(.10,.53)*(1.1-rr/r*.52),len=range(.045,.14);const p=pos(x,y,z);shrub.push([p,p.clone().add(pos(Math.cos(a+.4)*len,.02,Math.sin(a+.4)*len)),len*.93,rnd()]);}
  }
  instanceLeaves(shrub,'evergreen');
  // Thousands of real grass/reed blades in irregular clumps, avoiding traffic,
  // the cultivation plots, animal pen, and all room floors.
  const grassBlade=new THREE.BufferGeometry(),gv=[],gi=[];
  for(let i=0;i<7;i++){
    const angle=i*2.399,r=range(.012,.05),h=range(.14,.29),w=range(.008,.015),dx=Math.cos(angle),dz=Math.sin(angle);
    const b=gv.length/3;
    gv.push(dx*r-w*dz,0,dz*r+w*dx,dx*r+w*dz,0,dz*r-w*dx,dx*(r+.035)-w*.65*dz,h*.49,dz*(r+.035)+w*.65*dx,dx*(r+.035)+w*.65*dz,h*.49,dz*(r+.035)-w*.65*dx,dx*(r+.065),h,dz*(r+.065));gi.push(b,b+1,b+3,b,b+3,b+2,b+2,b+3,b+4);
  }
  grassBlade.setAttribute('position',new THREE.Float32BufferAttribute(gv,3));grassBlade.setIndex(gi);grassBlade.computeVertexNormals();
  const grassLeaves=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.95,side:THREE.DoubleSide});
  const blades=[],grassGroups=[];
  function grassPatch(cx,cz,rx,rz,count,scale=1){
    const spec=[];for(let i=0;i<count;i++){let a=range(0,Math.PI*2),r=Math.sqrt(rnd()),x=cx+Math.cos(a)*r*rx,z=cz+Math.sin(a)*r*rz;
      if(rnd()<.24+.11*Math.sin(x*4+z))continue;spec.push([x,z,range(.52,1.27)*scale,rnd()]);
    }
    const mesh=new THREE.InstancedMesh(grassBlade,grassLeaves,spec.length);
    for(let i=0;i<spec.length;i++){const [x,z,s]=spec[i];obj.position.set(x,-.016,z);obj.rotation.set(0,range(-Math.PI,Math.PI),0);obj.scale.set(s,s*range(.66,1.16),s);obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix);}
    mesh.computeBoundingSphere();mesh.receiveShadow=true;shell.add(mesh);grassGroups.push({mesh,spec});
  }
  grassPatch(-3.3,-8.7,1.3,2.2,950,1.14);grassPatch(1.5,-9.6,2.0,1.65,900,.88);
  grassPatch(7.25,-7.4,2.15,2.50,1600,1.02);grassPatch(11.05,2.21,.54,3.5,520,.88);
  grassPatch(-24.75,-4.65,3.25,3.14,2400,1.0);grassPatch(-24.9,9.9,3.1,3.6,2400,.98);
  grassPatch(-27.0,1.7,1.1,3.0,1000,.82);
  grassPatch(-19.48,1.85,.47,2.6,700,1.30);grassPatch(-19.59,10.6,.55,2.7,660,1.12);
  grassPatch(-11.95,-13.8,5.5,.60,1800,1.52);
  // Actual distant rolling terrain beyond perimeter walls, never a projected photo.
  // Low-angle silhouettes make the misty Jiangnan hills visible above the roof.
  zone='landscape-background';const hillsMat=new THREE.MeshStandardMaterial({color:0x7d9185,roughness:1,vertexColors:true,metalness:0});
  function gridIndex(cols,rows,step){
    const xx=[],yy=[],i=[];for(let x=0;x<cols;x+=step)xx.push(x);xx.push(cols);for(let y=0;y<rows;y+=step)yy.push(y);yy.push(rows);
    for(let y=0;y<yy.length-1;y++)for(let x=0;x<xx.length-1;x++){let a=yy[y]*(cols+1)+xx[x],b=yy[y+1]*(cols+1)+xx[x],c=yy[y+1]*(cols+1)+xx[x+1],d=yy[y]*(cols+1)+xx[x+1];i.push(a,b,d,b,c,d);}
    return new THREE.BufferAttribute(new Uint32Array(i),1);
  }
  function terrainMesh(geom,material,cx,cy,cz,cols,rows,name){
    const mesh=new THREE.Mesh(geom,material);mesh.position.set(cx,cy,cz);mesh.name=name;mesh.castShadow=false;mesh.receiveShadow=false;geom.computeBoundingSphere();mesh.userData.fullIndex=geom.index;mesh.userData.mediumIndex=gridIndex(cols,rows,2);mesh.userData.lowIndex=gridIndex(cols,rows,4);terrainLOD.push(mesh);shell.add(mesh);return mesh;
  }
  function distantHill(cx,cz,w,d,rise,phase){
    const geom=new THREE.PlaneGeometry(w,d,64,52);geom.rotateX(-Math.PI/2);const a=geom.attributes.position;
    for(let i=0;i<a.count;i++){let x=a.getX(i),z=a.getZ(i),nx=x/(w/2),nz=z/(d/2),envelope=Math.max(0,Math.pow(Math.max(0,1-nx*nx),1.55)*Math.pow(Math.max(0,1-nz*nz),1.23));let y=envelope*rise*(.61+.21*Math.sin(x*.185+phase)+.19*Math.cos(z*.22-x*.118+phase)+.12*Math.sin(z*.43+x*.17)+.055*Math.cos(z*.81-x*.67)+.031*Math.sin(z*1.3+x*.82));a.setY(i,y-.30);}
    geom.computeVertexNormals();const c=new Float32Array(a.count*3);c.fill(.86);geom.setAttribute('color',new THREE.BufferAttribute(c,3));terrainMesh(geom,hillsMat,cx,-.18,cz,64,52,'近山 · 实体地形');
  }
  distantHill(-46.0,-4.4,34,61,8.7,1.24);distantHill(-64.0,4.0,35,78,13.5,2.63);
  distantHill(-9.0,-29.0,47,28,6.1,3.10);distantHill(9.8,-29.4,29,27,8.5,4.04);
  distantHill(-16.2,35.4,54,35,8.6,2.10);distantHill(26.7,1.0,28,57,7.4,4.13);
  // Three distant *geometric* mountain ridges, separate from the lower
  // foothills. These use vertex colour, not a landscape texture or photo plane.
  // Profiles are many distinct peaks and valleys with a full sloping ground mesh;
  // every viewpoint, even across the river, sees the actual same 3-dimensional land.
  function mountainRange(cx,cz,w,d,peaks,phase,az,baseColor){
    const g=new THREE.PlaneGeometry(w,d,94,80);g.rotateX(-Math.PI/2);
    const P=g.attributes.position,colors=new Float32Array(P.count*3);
    const forest=new THREE.Color(baseColor),summit=new THREE.Color(0x84929a),valley=new THREE.Color(0x61776d);
    let maxPeak=Math.max(...peaks.map(v=>v[2]));
    for(let i=0;i<P.count;i++){
      const x=P.getX(i),z=P.getZ(i),u=x/(w*.5),v=z/(d*.5);
      const edge=Math.pow(Math.max(0,1-Math.pow(Math.abs(u),3)),1.02)*Math.pow(Math.max(0,1-Math.pow(Math.abs(v),3)),1.22);
      const a=u*Math.cos(az)-v*Math.sin(az),b=u*Math.sin(az)+v*Math.cos(az);
      let top=0,secondary=0;
      for(const [px,pz,h,rx,rz] of peaks){
        const dx=(a-px)/(rx*1.48),dz=(b-pz)/(rz*1.25);const m=h*Math.exp(-.81*Math.pow(dx*dx+dz*dz,1.07));
        if(m>top){secondary=top;top=m;}else secondary=Math.max(m,secondary);
      }
      // Long erosion channels ripple downhill; variation is metre-scaled geometry
      // rather than a visual brush that could look like a flat projected mountain.
      const ridged=.057*Math.sin(a*8+b*5+phase)+.028*Math.sin(a*15-b*10+phase*2)+.012*Math.cos(a*36+b*23+phase);
      const shoulder=.48+.19*Math.cos(a*4.1+b*3.9+phase)+.13*Math.sin(b*5.6-phase*.5);
      const y=edge*Math.max(0,(top+secondary*.35)*(1+ridged)+2.45*shoulder)-.75;
      P.setY(i,y);
      const c=forest.clone().lerp(summit,clamp(y/(maxPeak*1.2),0,.76)).lerp(valley,Math.max(0,-ridged)*.8);
      c.multiplyScalar(.90+.12*Math.sin(a*14+b*10+phase)*Math.cos(b*14));
      colors[i*3]=c.r;colors[i*3+1]=c.g;colors[i*3+2]=c.b;
    }
    g.setAttribute('color',new THREE.BufferAttribute(colors,3));g.computeVertexNormals();
    const material=new THREE.MeshStandardMaterial({vertexColors:true,color:0xffffff,roughness:1,metalness:0,fog:true});
    terrainMesh(g,material,cx,-.42,cz,94,80,'远山 · 实体山脊');
  }
  mountainRange(-77,-5,45,79,[[-.08,-.68,13.5,.40,.31],[.13,-.23,17.0,.48,.33],[-.04,.22,15.1,.45,.34],[.10,.64,13.2,.37,.30]],1.4,.055,0x6d8389);
  mountainRange(-51,-53,46,39,[[-.57,-.04,11.9,.37,.44],[-.10,.10,16.2,.43,.42],[.41,-.06,14.2,.42,.40]],2.67,.14,0x71868a);
  mountainRange(-9,-65,68,40,[[-.65,.03,11.4,.32,.39],[-.18,-.05,15.5,.38,.49],[.32,.09,13.9,.35,.41],[.68,.02,10.5,.28,.38]],3.47,-.08,0x798c8f);
  // Close the two previously open flanks with real muted multi-peak ranges.
  // Both ends of the stream and both shore directions have distant mountain
  // silhouettes; no sky/terrain photograph or image plane is introduced.
  mountainRange(60,-40,43,52,[[-.55,-.30,11.8,.40,.38],[-.10,.04,16.1,.47,.43],[.38,.35,13.7,.38,.36]],2.14,.27,0x6f8588);
  mountainRange(66,22,43,66,[[-.12,-.60,12.0,.44,.29],[.04,-.08,16.5,.42,.36],[-.11,.46,14.0,.38,.30]],4.08,-.14,0x73878c);
  mountainRange(-16,65,70,37,[[-.63,-.08,11.7,.31,.46],[-.20,.02,16.2,.36,.49],[.27,.02,14.1,.39,.41],[.70,-.06,11.1,.27,.35]],.89,.08,0x71888a);


  // Snow drifts accumulate at edges of paths, over stone, and on bare garden ground.
  for(const [cx,cz,rx,rz,count] of [[-3.2,-8.45,1.4,2.0,20],[7.3,-7.4,2.2,2.1,29],[-24.8,-3.7,3.1,3.0,36],[-24.4,10.2,3.0,3.1,36],[11.05,3.1,.50,3.3,14]]){
    const p=[],i=[],n=[];
    for(let k=0;k<count;k++){
      const x=cx+range(-rx,rx),z=cz+range(-rz,rz),R=range(.15,.58),N=14,id=p.length/3;
      p.push(x,.005,z);n.push(0,1,0);
      for(let j=0;j<=N;j++){const a=j/N*Math.PI*2,r=R*(.72+range(.08,.38));p.push(x+Math.cos(a)*r,.004+range(0,.004),z+Math.sin(a)*r);n.push(0,1,0);if(j)i.push(id,id+j+1,id+j);}
    }
    const gg=new THREE.BufferGeometry();gg.setAttribute('position',new THREE.Float32BufferAttribute(p,3));gg.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));gg.setIndex(i);
    const m=new THREE.Mesh(gg,new THREE.MeshStandardMaterial({color:0xe5ebe9,roughness:.95}));m.visible=false;shell.add(m);seasonSnow.push(m);
  }
  // Flush static batches only when every architecturally detailed mesh is present.
  for(const b of buckets.values()){
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(b.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(b.n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(b.uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(b.c,3));g.setIndex(b.i);g.computeBoundingSphere();
    const mesh=new THREE.Mesh(g,b.mat);mesh.name=b.zone;mesh.castShadow=b.casts;mesh.receiveShadow=true;mesh.userData.lod=b.lod;mesh.userData.baseCast=b.casts;mesh.matrixAutoUpdate=false;mesh.updateMatrix();shell.add(mesh);staticLOD.push(mesh);
  }
  buckets.clear(); // typed GPU buffers now own the data, not the builder's JS arrays
  // Additional exact rail/post collision volumes for waterfront pavilion; bridge
  // and boardwalk are handled by the analytic union of their physical decks.
  for(const x of[-15.28,-12.93])for(const z of[-6.91,-3.09])collider(x,1.02,z,.19,2.1,.19);
  for(const x of[-21.87,-19.53])for(const z of[6.106,9.694])collider(x,1.03,z,.19,2.1,.19);
  collider(-12.93,.35,-5,.12,.72,3.82);
  for(const [a,b] of [[-6.91,-5.68],[-4.32,-3.09]])collider(-15.27,.35,(a+b)/2,.12,.72,b-a);
  for(const z of[-6.91,-3.09])for(const x of[-15.06,-13.14])collider(x,.35,z,.51,.66,.12);
  const bounds={...DIM},rect=(x,z,x0,x1,z0,z1)=>x>=x0&&x<=x1&&z>=z0&&z<=z1;
  const bridgeZ=5.20,bridgeX0=-19.24,bridgeX1=-5.42,bridgeHalf=.72;
  const onBridge=(x,z)=>rect(x,z,bridgeX0-.04,bridgeX1+.04,bridgeZ-bridgeHalf,bridgeZ+bridgeHalf);
  const onPier=(x,z)=>rect(x,z,-19.32,-15.37,-5.72,-4.28);
  const onPavilion=(x,z)=>rect(x,z,-15.74,-12.46,-7.56,-2.44);
  function rawWalkable(x,z){
    if(!rect(x,z,bounds.minX,bounds.maxX,bounds.minZ,bounds.maxZ))return false;
    return x>=-5.42||x<=-19.15||onBridge(x,z)||onPier(x,z)||onPavilion(x,z);
  }
  const rimX=[],rimZ=[];
  for(let k=0;k<12;k++){rimX.push(Math.cos(k*Math.PI/6));rimZ.push(Math.sin(k*Math.PI/6));}
  function canWalk(x,z,r=.19){
    if(!rawWalkable(x,z))return false;
    // Joint union before radius tests, so crossing connected deck-to-shore seams
    // never introduces a false gap. Sampling the perimeter is geometrically stable.
    for(let k=0;k<12;k++){
      if(!rawWalkable(x+rimX[k]*r,z+rimZ[k]*r))return false;
    }return true;
  }
  function heightAt(x,z){
    if(!rawWalkable(x,z))return NaN;
    if(onBridge(x,z)){const t=clamp((bridgeX1-x)/(bridgeX1-bridgeX0),0,1);return -.02+1.52*Math.sin(Math.PI*t)**1.16;}
    if(onPier(x,z)||onPavilion(x,z))return -.001;
    for(const a of roomList)if(rect(x,z,a.x0,a.x1,a.z0,a.z1))return .002;
    return -.018;
  }
  // Season/weather change does not rebuild any geometry or recolour thousands
  // of instances. Four immutable instance-colour buffers are built exactly once.
  const paletteNames=['spring','summer','autumn','winter'];
  const lowLeaf=new THREE.BufferGeometry();lowLeaf.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,-.31,.51,0,.31,.51,0,0,1,-.022],3));lowLeaf.setIndex([0,1,2,1,3,2]);lowLeaf.computeVertexNormals();
  const mediumLeaf=new THREE.BufferGeometry();mediumLeaf.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,-.29,.35,0,0,.39,.053,.29,.35,0,0,1,-.026],3));mediumLeaf.setIndex([0,1,2,0,2,3,1,4,2,2,4,3]);mediumLeaf.computeVertexNormals();
  const lowGrass=new THREE.BufferGeometry(),va=[],ia=[];
  for(let j=0;j<3;j++){const a=j*2.399,c=Math.cos(a),d=Math.sin(a),b=va.length/3;va.push(-.013*d,0,.013*c,.013*d,0,-.013*c,c*.060,.24+(j%2)*.04,d*.060);ia.push(b,b+1,b+2);}
  lowGrass.setAttribute('position',new THREE.Float32BufferAttribute(va,3));lowGrass.setIndex(ia);lowGrass.computeVertexNormals();
  const paletteMix=new THREE.Color(),paletteA=new THREE.Color(),paletteB=new THREE.Color();
  function buildPalette({mesh,species,spec},grass=false){
    const originalGeometry=mesh.geometry,sets=[];
    for(const season of paletteNames){
      const evergreen=species==='pine'||species==='evergreen';let lo,hi;
      if(grass){lo=season==='winter'?0x7c8067:season==='autumn'?0x8b9560:0x586e40;hi=season==='winter'?0xb0b49b:0xb1b978;}
      else if(evergreen){lo=season==='winter'?0x384d36:0x365631;hi=season==='winter'?0x6d7f61:0x799651;}
      else if(season==='autumn'){lo=0x8d5433;hi=0xe5bf71;}
      else if(season==='summer'){lo=0x416438;hi=0x819c61;}
      else{lo=0x46683f;hi=0x8da768;}
      paletteA.set(lo);paletteB.set(hi);const data=new Float32Array(spec.length*3);
      for(let i=0;i<spec.length;i++){const f=spec[i][3];paletteMix.copy(paletteA).lerp(paletteB,f);if(!grass)paletteMix.multiplyScalar(.74+.26*f);const j=i*3;data[j]=paletteMix.r;data[j+1]=paletteMix.g;data[j+2]=paletteMix.b;}
      sets.push(new THREE.InstancedBufferAttribute(data,3));
    }
    mesh.userData.palette=sets;mesh.userData.fullGeo=originalGeometry;mesh.userData.fullCount=spec.length;mesh.userData.grass=grass;
  }
  // Do not retain a second JS object graph of endpoints for every blade after
  // its matrices and four compact season buffers exist.
  for(const d of leaves){buildPalette(d);d.spec=null;}
  for(const d of grassGroups){buildPalette(d,true);d.spec=null;}
  const simplePetal=new THREE.OctahedronGeometry(.034);
  const normals=simplePetal.attributes.normal;
  for(let i=0;i<normals.count;i++){p.fromBufferAttribute(simplePetal.attributes.position,i).normalize();normals.setXYZ(i,p.x,p.y,p.z);}
  for(const m of buds){m.userData.fullCount=m.count;m.userData.fullGeo=m.geometry;m.userData.isBud=true;}
  const start=performance.now()/1000;
  let state={hour:10,season:'spring',weather:'clear',light:1,lampOn:0},qualityMode='',adaptiveReduced=false,adaptiveGoodSince=0,lastSeason='',lastSnow=null,lastGrass=null,lastLamp=-1,envChanges=0,qualityChanges=0,viewDirty=true,visibilityPasses=0;
  function setEnvironment(next={}){
    state={...state,...next};hall.userData.setEnvironment?.(state);river.setEnvironment(state);
    const season=paletteNames.includes(state.season)?state.season:'spring',snow=season==='winter'||state.weather==='snow',night=Number.isFinite(+state.lampOn)?clamp(+state.lampOn,0,1):0;
    // Indoor lamp uniforms are cheap; no need to adjust every point light if unchanged.
    if(Math.abs(night-lastLamp)>.001){lastLamp=night;paper.emissiveIntensity=.07+(1-night)*.18;silk.emissiveIntensity=.022+1.60*night;for(const m of warmFixtures)m.intensity=2.15*night;}
    if(snow!==lastSnow){lastSnow=snow;for(const m of seasonSnow)m.visible=snow;}
    const grassShow=!(state.weather==='snow'&&season==='winter');
    if(grassShow!==lastGrass){viewDirty=true;lastGrass=grassShow;for(const {mesh} of grassGroups)mesh.visible=grassShow;}
    if(season!==lastSeason||snow!==lastTerrainSnow){
      lastTerrainSnow=snow;grassMat.color.set(snow?0xc5c3af:season==='autumn'?0xaea381:season==='summer'?0x92a980:0xa0b28a);
    }
    if(season===lastSeason)return {...state};viewDirty=true;lastSeason=season;envChanges++;
    const index=paletteNames.indexOf(season);
    for(const b of buds)b.visible=season==='spring';
    for(const {mesh,species} of leaves){mesh.userData.seasonVisible=species==='pine'||species==='evergreen'||season!=='winter';mesh.visible=mesh.userData.seasonVisible;mesh.instanceColor=mesh.userData.palette[index];}
    for(const {mesh} of grassGroups){mesh.instanceColor=mesh.userData.palette[index];}
    return {...state};
  }
  let lastTerrainSnow=null,lastArea='',lastX=Infinity,lastZ=Infinity,westBlocked=false;
  const dirCamera=new V(),westStructure=staticLOD.filter(m=>/^(west-tree|west-terrain)/.test(m.name)||m.name==='far-canal-shore');
  const isInside=(c,r)=>c.x>r.x0+.06&&c.x<r.x1-.06&&c.z>r.z0+.06&&c.z<r.z1-.06&&c.y<3.35;
  // One cheap portal check while turning; ordinary frustum rejection still runs at
  // display cadence inside Three for both the main and reflected cameras. Do NOT
  // bake main-camera visibility into shadow/reflect render lists.
  function farPatch(mesh,dist2,metres,cheap){
    // Count distance to the near edge of the patch rather than its centre.
    // Keep a one-metre return band so geometry does not chatter near a boundary.
    const edge=metres+mesh.boundingSphere.radius+(cheap?-1:0);
    return dist2>edge*edge;
  }
  function visibility(camera){
    if(!camera)return;
    const c=camera.position,low=qualityMode==='low'||(qualityMode==='auto'&&adaptiveReduced),balanced=qualityMode==='auto'&&!low;
    let inside='',cover=false;
    if(low){
      camera.getWorldDirection(dirCamera);
      inside=isInside(c,ROOM.study)?'study':isInside(c,ROOM.hall)?'hall':isInside(c,ROOM.kitchen)?'kitchen':'outside';
      const sameArea=inside===lastArea&&!viewDirty;
      // A small reveal/occlude band prevents tiny touch jitter at one angle
      // from repeatedly submitting or dropping a complete bank of trees.
      const riverMargin=sameArea?(river.group.visible?.045:-.045):0;
      let show=true;
      if(inside==='study')show=c.x<5.70&&dirCamera.x<-.28+riverMargin;
      else if(inside==='hall')show=dirCamera.x<.20+riverMargin;
      else if(inside==='kitchen')show=dirCamera.x<-.22+riverMargin;
      else if(c.x>-.8)show=dirCamera.x<=.33+riverMargin;
      else if(c.x<-22)show=dirCamera.x>=-.33-riverMargin;
      river.group.visible=show;
      cover=inside==='study'&&dirCamera.x>-.42+(sameArea?(westBlocked?-.045:.045):0);
    }
    const portalChange=cover!==westBlocked,dx=c.x-lastX,dz=c.z-lastZ;
    if(!viewDirty&&!portalChange&&inside===lastArea&&dx*dx+dz*dz<.36)return;
    lastX=c.x;lastZ=c.z;lastArea=inside;westBlocked=cover;viewDirty=false;visibilityPasses++;
    for(const m of westStructure)m.visible=m.userData.tierVisible&&!cover;
    for(const {mesh} of leaves){
      const bs=mesh.boundingSphere;
      if(!bs)continue;
      const dx=bs.center.x-c.x,dz=bs.center.z-c.z,dist2=dx*dx+dz*dz;
      if(!low&&!balanced){
        const far=farPatch(mesh,dist2,qualityMode==='ultra'?28:15,mesh.geometry===mediumLeaf);
        mesh.geometry=far?mediumLeaf:mesh.userData.fullGeo;
      }
      const f=low?(dist2>400?.28:dist2>120?.40:.57):balanced?(dist2>500?.52:.78):1;
      mesh.count=Math.max(1,Math.ceil(mesh.userData.fullCount*f));
      mesh.visible=mesh.userData.seasonVisible!==false&&!(cover&&bs.center.x<-8);
    }
    for(const mesh of buds){
      if(!mesh.visible)continue;
      const bs=mesh.boundingSphere,dx=bs.center.x-c.x,dz=bs.center.z-c.z;
      mesh.geometry=low||farPatch(mesh,dx*dx+dz*dz,qualityMode==='ultra'?13:balanced?4:8,mesh.geometry===simplePetal)?simplePetal:mesh.userData.fullGeo;
    }
    for(const {mesh} of grassGroups){
      const bs=mesh.boundingSphere;
      if(!bs)continue;
      const dx=bs.center.x-c.x,dz=bs.center.z-c.z,dist2=dx*dx+dz*dz;
      if(!low&&!balanced){
        const far=farPatch(mesh,dist2,qualityMode==='ultra'?32:18,mesh.geometry===lowGrass);
        mesh.geometry=far?lowGrass:mesh.userData.fullGeo;
      }
      mesh.count=Math.max(1,Math.ceil(mesh.userData.fullCount*(low?(dist2>180?.16:.35):balanced?.62:1)));
      mesh.visible=!!lastGrass&&!(low&&(dist2>1050||(cover&&bs.center.x<-5)));
    }
  }
  // Runtime adaptive load does not issue texture loads. Use hysteresis so a slow
  // few frames do not flip geometry or cause an oscillation when the user turns.
  function applyGeometryLOD(){
    const low=qualityMode==='low'||(qualityMode==='auto'&&adaptiveReduced),coarse=low||qualityMode==='auto';viewDirty=true;
    for(const m of staticLOD){m.visible=m.userData.tierVisible=m.userData.lod==='both'||(coarse?m.userData.lod==='low':m.userData.lod==='high');m.castShadow=m.userData.baseCast&&(!low||m.name==='private-study'||m.name==='kitchen-architecture'||m.name==='hall-facade');}
    for(const m of terrainLOD)m.geometry.setIndex(low?m.userData.lowIndex:coarse?m.userData.mediumIndex:m.userData.fullIndex);
    for(const {mesh,kind} of leaves){mesh.geometry=low?lowLeaf:coarse?mediumLeaf:mesh.userData.fullGeo;mesh.count=Math.ceil(mesh.userData.fullCount*(low?.47:coarse?.73:1));mesh.castShadow=!coarse&&kind==='canopy';}
    for(const {mesh} of grassGroups){mesh.geometry=coarse?lowGrass:mesh.userData.fullGeo;mesh.count=Math.ceil(mesh.userData.fullCount*(low?.35:coarse?.61:1));}
    for(const m of buds)m.count=Math.ceil(m.userData.fullCount*(low?.42:coarse?.75:1));
    if(!low)river.group.visible=true;
    river.setAdaptiveLoad?.(adaptiveReduced);
  }
  function setAdaptiveLoad(scale){
    if(qualityMode!=='auto'||!Number.isFinite(+scale))return;
    const q=+scale,now=performance.now();
    if(q<.73&&!adaptiveReduced){adaptiveReduced=true;adaptiveGoodSince=0;applyGeometryLOD();}
    else if(adaptiveReduced&&q>.87){
      if(!adaptiveGoodSince)adaptiveGoodSince=now;
      else if(now-adaptiveGoodSince>1600){adaptiveReduced=false;adaptiveGoodSince=0;applyGeometryLOD();}
    }else if(q<=.87)adaptiveGoodSince=0;
  }
  function update(dt=.016,camera,renderer){
    const time=performance.now()/1000-start;
    if(qualityMode==='auto'){const scale=renderer?.userData?.fxPerfScale??camera?.userData?.fxPerfScale;setAdaptiveLoad(scale);}
    leafTime.value=time*(state.weather==='rain'?1.7:1.0);river.update(dt,camera);visibility(camera);
  }
  function setQuality(q='auto'){
    if(!['auto','low','high','ultra'].includes(q))q='auto';if(q===qualityMode)return;
    qualityMode=q;adaptiveReduced=false;adaptiveGoodSince=0;qualityChanges++;lib.setQuality(q);river.setQuality?.(q);applyGeometryLOD();
  }
  function getDiagnostics(){
    const d={quality:qualityMode,effectiveLOD:qualityMode==='auto'?(adaptiveReduced?'low-adaptive':'balanced'):qualityMode,adaptiveReduced,environmentPaletteSwitches:envChanges,qualityChanges,visibilityPasses,palettePrebuilt:true,trianglesVisible:0,instancesVisible:0,objectsVisible:0,river:river.getDiagnostics?.()};
    function count(n,visible=true){visible=visible&&n.visible;if(!visible)return;if(n.isMesh){d.objectsVisible++;const g=n.geometry,t=(g.index?.count||g.attributes.position.count)/3,k=n.isInstancedMesh?n.count:1;d.trianglesVisible+=t*k;if(n.isInstancedMesh)d.instancesVisible+=k;}for(const c of n.children)count(c,visible);}
    count(group);return d;
  }
  // Only this immutable scenery subtree is frozen, never gameplay objects or the
  // parent scene. Bone-less foliage, stream normals and weather move in shaders.
  group.updateWorldMatrix(true,true);
  group.traverse(o=>{if(o.isMesh){o.matrixAutoUpdate=false;}});
  const api={group,hall,river,colliders,bounds,heightAt,canWalk,landmarks,setEnvironment,update,setQuality,setAdaptiveLoad,getDiagnostics,
    spawn:{position:[...landmarks.home.position],target:[...landmarks.home.target]},
    geometry:{rooms:ROOM,water:{x:[-19.15,-5.42],y:-.60},bridge:{x:[bridgeX0,bridgeX1],z:[bridgeZ-bridgeHalf,bridgeZ+bridgeHalf]},pier:{x:[-19.32,-15.37],z:[-5.72,-4.28]},actual3D:true}};
  group.userData={setEnvironment,update,setQuality,setAdaptiveLoad,getDiagnostics,bounds,heightAt,canWalk,landmarks,geometry:api.geometry};setEnvironment(state);setQuality(options.quality||'auto');return api;
}
export default buildWorld;
