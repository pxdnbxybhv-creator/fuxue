// 拂雪 | 江南冬日书斋。Coordinates and dimensions in metres. Static batches preserve iPad GPU budget.
import * as THREE from 'three';
import { buildWatertown } from './exterior.js';

export function buildRoom(scene) {
  const room = new THREE.Group(); room.name = '拂雪 · 书斋建筑'; scene.add(room);
  let state = 0xc46a35; const rng=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
  const tl=new THREE.TextureLoader(), V=THREE.Vector3;
  const tex=(file,color=true,tile=true)=>{
    const t=tl.load(new URL('./assets/room/'+file,import.meta.url).href);
    if(color)t.colorSpace=THREE.SRGBColorSpace;
    if(tile)t.wrapS=t.wrapT=THREE.RepeatWrapping;
    t.anisotropy=4; return t;
  };
  const elm=tex('elm.webp'), elmH=tex('elm-height.webp',false), stone=tex('brick.webp'),stoneH=tex('brick-height.webp',false), lime=tex('lime.webp'),paper=tex('paper.webp');
  const std=(o)=>new THREE.MeshStandardMaterial({vertexColors:true,...o});
  const timber=std({map:elm,bumpMap:elmH,bumpScale:.0011,roughness:.50,metalness:.015});
  const dark=std({map:elm,bumpMap:elmH,bumpScale:.00065,color:0x987961,roughness:.46});
  const pale=std({map:elm,bumpMap:elmH,bumpScale:.0006,color:0xffe2b2,roughness:.48});
  const wall=std({map:lime,bumpMap:stoneH,bumpScale:.0009,roughness:.91});
  const frameStone=std({map:stone,bumpMap:stoneH,bumpScale:.0017,color:0xe1ddd0,roughness:.78});
  const plank=std({map:tex('floor.webp'),bumpMap:tex('floor-height.webp',false),roughnessMap:tex('floor-rough.webp',false),bumpScale:.0007,roughness:.97,metalness:0});
  const black=std({color:0x3a3530,roughness:.86}),brass=std({color:0xa88a55,roughness:.4,metalness:.68});
  const fiber=std({map:paper,color:0x7d7663,roughness:.96}),silk=std({map:paper,color:0xa69d78,roughness:.74});
  const shoji=std({map:paper,emissive:new THREE.Color(0xffecd2),emissiveMap:paper,emissiveIntensity:.33,roughness:1,side:THREE.DoubleSide});
  const batches=new Map(), temp=new V(), norm=new V(), qId=new THREE.Quaternion(), up=new V(0,1,0);
  function getBatch(mat,casts=true){let bm=batches.get(mat);if(!bm){bm=new Map();batches.set(mat,bm);}let b=bm.get(casts);if(!b){b={p:[],n:[],uv:[],c:[],ind:[],mat,casts};bm.set(casts,b);}return b;}
  // append geometry while retaining hard normals. World-space surface UVs give grains true scale.
  function put(g,pos,mat,opt={}){
    const b=getBatch(mat,opt.cast!==false),base=b.p.length/3,P=g.attributes.position,N=g.attributes.normal,U=g.attributes.uv,I=g.index;
    const q=opt.q||qId, kind=opt.kind||'generic',axis=opt.axis||'y',off=opt.off||[rng()*8,rng()*8];
    const col=Array.isArray(opt.tint)?opt.tint:[opt.tint??1,opt.tint??1,opt.tint??1];
    for(let i=0;i<P.count;i++){
      temp.fromBufferAttribute(P,i);const lx=temp.x,ly=temp.y,lz=temp.z;
      norm.fromBufferAttribute(N,i);const nx=Math.abs(norm.x),ny=Math.abs(norm.y),nz=Math.abs(norm.z);
      temp.applyQuaternion(q).add(pos);norm.applyQuaternion(q).normalize();
      const {x,y,z}=temp; b.p.push(x,y,z);b.n.push(norm.x,norm.y,norm.z);
      let u=U?U.getX(i):0,v=U?U.getY(i):0;
      if(kind==='wood'){
        if(axis==='x'){u=(ny>nz?lz:ly)*3.6;v=lx*.65;}
        else if(axis==='z'){u=(nx>ny?ly:lx)*3.6;v=lz*.65;}
        else{u=(nx>nz?lz:lx)*3.6;v=ly*.65;}
      }else if(kind==='floor'){u=lx*3.15;v=lz*.67;}else if(kind==='brick'){u=lx*1.10;v=lz*1.10;}
      else if(kind==='wall'){u=(Math.abs(norm.x)>Math.abs(norm.z)?z:x)*.72;v=y*.72;}
      else if(kind==='paper'){u=(Math.abs(norm.x)>Math.abs(norm.z)?z:x)*1.3;v=y*1.3;}
      if(kind!=='picture'){u+=off[0];v+=off[1];}b.uv.push(u,v);
      if(kind==='floor'){const [w,d,slot,flip]=opt.boardUV;const cu=.5+lx/w*.92,cv=.5+lz/d*(flip?-.94:.94);(b.scanUV??=[]).push((slot+cu)/8,cv);}
      const f=kind==='brick' ? (0.88+.12*Math.min(1,Math.max(0,Math.min(4.4-Math.abs(x),3.2-Math.abs(z)))/.7)) :kind==='wall'?0.89+.11*Math.min(1,Math.max(0,y)/.94):1;
      b.c.push(col[0]*f,col[1]*f,col[2]*f);
    }
    if(I){for(let i=0;i<I.count;i++)b.ind.push(base+I.getX(i));}else{for(let i=0;i<P.count;i++)b.ind.push(base+i);}
    g.dispose();
  }
  const box=(x,y,z,w,h,d,m,o={})=>put(new THREE.BoxGeometry(w,h,d),new V(x,y,z),m,o);
  // Linear octagonal timber with cut/chamfered corners; unlike a hard box its edges catch grazing light.
  function bevel(w,h,d,r){
    r=Math.min(r,w*.30,d*.30);const a=w/2,b=d/2,Y=h/2,pts=[[-a+r,-b],[-a,-b+r],[-a,b-r],[-a+r,b],[a-r,b],[a,b-r],[a,-b+r],[a-r,-b]];
    const p=[],uv=[],ind=[];function face(v){const o=p.length/3;for(const t of v)p.push(...t);uv.push(0,0,1,0,1,1,0,1);ind.push(o,o+1,o+2,o,o+2,o+3);}
    for(let i=0;i<8;i++){const v=pts[i],u=pts[(i+1)%8];face([[v[0],-Y,v[1]],[u[0],-Y,u[1]],[u[0],Y,u[1]],[v[0],Y,v[1]]]);}
    const id=p.length/3;for(const t of pts){p.push(t[0],Y,t[1]);uv.push(t[0],t[1]);}
    for(let i=1;i<7;i++)ind.push(id,id+i,id+i+1);
    const jd=p.length/3;for(const t of pts){p.push(t[0],-Y,t[1]);uv.push(t[0],t[1]);}
    for(let i=1;i<7;i++)ind.push(jd,jd+i+1,jd+i);
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ind);g.computeVertexNormals();return g;
  }
  function member(x,y,z,w,h,d,mat=timber,axis='y',bevelRadius=.005,tint=1,cast=true){
    let a=w,b=h,c=d,q=qId;if(axis==='x'){a=h;b=w;q=new THREE.Quaternion().setFromAxisAngle(new V(0,0,1),-Math.PI/2)}
    else if(axis==='z'){b=d;c=h;q=new THREE.Quaternion().setFromAxisAngle(new V(1,0,0),Math.PI/2)}
    put(bevel(a,b,c,bevelRadius),new V(x,y,z),mat,{kind:'wood',q,tint,cast});
  }
  function stick(a,b,wide,deep,mat=dark,tint=1){
    a=new V(...a);b=new V(...b);const d=b.clone().sub(a);
    if(d.length()<.00001)return;
    const q=new THREE.Quaternion().setFromUnitVectors(up,d.clone().normalize());
    put(bevel(wide,d.length(),deep,Math.min(wide,deep)*.12),a.clone().add(b).multiplyScalar(.5),mat,{q,kind:'wood',tint});
  }
  function paintedPlane(x,y,z,w,h,mat,ry=0,kind='picture',off=[0,0]){
    const q=new THREE.Quaternion().setFromAxisAngle(up,ry);
    put(new THREE.PlaneGeometry(w,h),new V(x,y,z),mat,{kind,q,cast:false,off});
  }
  // Hand-laid hardwood, alternating board widths with natural offset end joints,
  // tiny longitudinal gaps and eased arrises. The grain runs along the timber,
  // never over the seams; small tint differences emulate individual old planks.
  box(0,-.048,0,8.84,.081,6.45,black,{cast:false});
  function board(w,d){
    const wx=w/2,dz=d/2,be=.00165;const rings=[[-wx,-dz],[wx,-dz],[wx,dz],[-wx,dz]];
    const p=[],uv=[],ix=[];function quad(v){const k=p.length/3;for(const u of v){p.push(...u);uv.push(u[0],u[2]);}ix.push(k,k+2,k+1,k,k+3,k+2);}
    const outer=rings.map(([x,z])=>[x,-.0036,z]),inner=rings.map(([x,z])=>[x-Math.sign(x)*be,0,z-Math.sign(z)*be]);quad(inner);
    for(let i=0;i<4;i++){const j=(i+1)%4;quad([outer[i],outer[j],inner[j],inner[i]]);}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();return g;
  }
  let x=-4.40,row=0;
  while(x<4.399){
    let w=Math.min(4.40-x,.194+rng()*.094);
    if(4.40-x-w<.105)w=4.40-x;
    let z=-3.2,j=0;
    const a=0.78+(row%3)*.54+rng()*.20;
    while(z<3.199){
      let d=Math.min(3.2-z,j===0?a:1.58+rng()*1.31);
      if(3.2-z-d<.37)d=3.2-z;
      const k=.916+.17*rng(),warm=(rng()-.5)*.045;
      const wallWear=.96+.04*Math.min(1,Math.max(0,Math.min(4.4-Math.abs(x),3.2-Math.abs(z+d*.5)))/.8);
      put(board(w-.0014,d-.0015),new V(x+w/2,(rng()-.5)*.00075,z+d/2),plank,{kind:'floor',boardUV:[w,d,(row*3+j*5)%8,(row+j)%2],tint:[k*wallWear*(1+warm),k*wallWear,k*wallWear*(1-warm)],cast:false});
      z+=d;j++;
    }x+=w;row++;
  }
  // Plaster built as separate panels. Open left wall admits real light through the screen, rather than through opaque walls.
  box(0,1.75,-3.245,8.86,3.52,.092,wall,{kind:'wall',cast:false});
  box(0,1.75,3.245,8.86,3.52,.092,wall,{kind:'wall',cast:false});
  box(4.445,1.75,0,.092,3.52,6.43,wall,{kind:'wall',cast:false});
  box(-4.44,.36,0,.09,.72,6.43,wall,{kind:'wall'});
  box(-4.44,3.22,0,.09,.57,6.43,wall,{kind:'wall'});
  for(const z of [-2.994,2.994])box(-4.44,1.83,z,.09,2.23,.43,wall,{kind:'wall'});
  // Dark hanging skirting/polished stone plinths deliberately set off from wall/floor.
  for(const z of [-3.165,3.165]){box(0,.087,z,8.78,.172,.066,frameStone,{kind:'wall',cast:false});member(0,.189,z,8.8,.032,.077,dark,'x',.004,.82);}
  for(const x of [-4.365,4.365]){box(x,.088,0,.066,.174,6.4,frameStone,{kind:'wall',cast:false});member(x,.189,0,.076,.032,6.36,dark,'z',.004,.82);}
  // Posts, carved stone feet and stepped shoulder blocks. Back pockets remain clear for scroll and bookcase.
  const posts=[[-4.29,-3.09],[0,-3.10],[4.29,-3.09],[-4.29,3.09],[0,3.10],[4.29,3.09]];
  for(const [x,z]of posts){
    box(x,.088,z,.251,.176,.251,frameStone,{kind:'wall'});box(x,.183,z,.229,.023,.229,frameStone,{kind:'wall'});
    member(x,1.72,z,.175,3.05,.175,timber,'y',.015,.94+rng()*.09);
    member(x,3.165,z,.241,.103,.245,dark,'x',.008);
    member(x,3.215,z,.326,.078,.267,timber,'x',.008);
    member(x,3.265,z,.444,.075,.31,timber,'x',.009,.94);
  }
  for(const z of [-3.10,3.10]){
    member(0,3.31,z,8.79,.175,.201,timber,'x',.011);
    member(0,3.17,z,8.70,.056,.119,dark,'x',.004);
    // Stepped Chinese spandrel brackets below column heads.
    for(const x of [-4.24,0,4.24])for(const sg of [-1,1]){
      if(Math.abs(x+sg*.32)>4.31)continue;
      for(let i=0;i<4;i++)member(x+sg*(.105+.037*i),3.02+i*.036,z,.15+i*.075,.053,.112,timber,'x',.006,.94);
    }
  }
  for(const x of [-4.29,4.29]){member(x,3.33,0,.195,.19,6.36,timber,'z',.012);member(x,3.193,0,.109,.054,6.29,dark,'z',.004);}
  // Ceiling boards and exposed joined purlins, realistic grain follows every beam.
  for(let i=0;i<22;i++)box(-4.4+(i+.5)*.4,3.52,0,.397,.065,6.44,timber,{kind:'wood',axis:'z',tint:.82+rng()*.12,cast:false});
  for(const x of [-3,-1.52,0,1.52,3]){member(x,3.414,0,.139,.14,6.36,timber,'z',.009,.87);member(x,3.332,0,.101,.024,6.30,dark,'z',.004);}
  for(let i=0;i<10;i++)member(0,3.46,-2.96+i*.658,8.68,.056,.048,dark,'x',.004,.99,false);
  // Western '步步锦' lattice; two open-light bays, two fibrous paper backing panels.
  const wx=-4.33, zMin=-2.76,zMax=2.76, wy0=.78,wy1=2.94;
  member(wx,wy0,0,.246,.093,5.68,timber,'z',.008); member(wx+.012,wy0+.066,0,.118,.038,5.64,dark,'z',.004);
  member(wx,wy1,0,.153,.106,5.67,timber,'z',.009);member(wx,2.662,0,.095,.054,5.57,dark,'z',.004);
  for(let j=0;j<=4;j++){let z=zMin+j*(zMax-zMin)/4;member(wx,1.862,z,.110,2.18,j===0||j===4?.095:.071,timber,'y',.005);}
  for(let j=0;j<4;j++){
    const z0=zMin+j*1.38+.07,z1=zMin+(j+1)*1.38-.07,zc=(z0+z1)/2;
    const xb=wx-.023;
    for(const z of [z0,z1])member(xb,1.732,z,.04,1.76,.036,pale,'y',.0024,.90);
    for(const y of [.850,2.606]) member(xb,y,zc,.042,.037,z1-z0+.035,pale,'z',.0026,.92);
    if(j===0||j===3)paintedPlane(wx-.095,1.728,zc,z1-z0,1.75,shoji,Math.PI/2,'paper');
    for(let i=1;i<=3;i++){
      const z=z0+(z1-z0)*i/4;member(xb,1.728,z,.039,1.74,.022,dark,'y',.0017,1.02);
    }
    for(const y of [1.13,1.80,2.35])member(xb,y,zc,.041,.024,z1-z0,dark,'z',.0018,1.02);
    // frame-in-frame small ice-ray modules at upper/lower rail; secondary rails kept delicate.
    for(let i=0;i<4;i++){const zc2=z0+(z1-z0)*(i+.5)/4;
      for(const yc of [.985,2.48]){
        member(xb+.004,yc,zc2-.075,.035,.095,.015,dark,'y',.0016);member(xb+.004,yc,zc2+.075,.035,.095,.015,dark,'y',.0016);
        for(const yy of [yc-.045,yc+.045])member(xb+.004,yy,zc2,.035,.015,.162,dark,'z',.0014);
      }
    }
    for(let i=0;i<6;i++){const zz=z0+(z1-z0)*(i+.5)/6;member(wx-.010,2.805,zz,.052,.207,.020,timber,'y',.0018);}
    member(wx,2.81,zc,.054,.019,z1-z0,dark,'z',.0019);
    // recessed, linked wooden apron panels below the sill.
    member(wx,.465,zc,.094,.43,z1-z0+.07,timber,'z',.004,.93);
    for(const yy of [.30,.63])member(wx+.06,yy,zc,.027,.036,z1-z0-.12,dark,'z',.003);
    for(const zz of [z0+.063,z1-.063])member(wx+.06,.465,zz,.027,.33,.035,dark,'y',.003);
  }
  // Full exterior geometry sits beyond the western façade, with reflected water
  // and an atmosphere-sensitive distant Jiangnan panorama.
  const exterior=buildWatertown(room,{wood:elm,woodHeight:elmH,tile:stone,plaster:lime});
  // Antique moon-gate inspired recessed circular inset on east wall, layered carved ring & linen panel.
  const circX=4.365,circZ=.47,cy=1.83,r=.79;
  const rq=new THREE.Quaternion().setFromAxisAngle(up,-Math.PI/2);
  put(new THREE.CircleGeometry(r,84),new V(circX,cy,circZ),silk,{q:rq,kind:'paper',cast:false});
  for(const [rad,t,dx,mat] of [[r,.040,-.021,dark],[r-.059,.015,-.026,pale],[r+.049,.014,-.020,timber]])put(new THREE.TorusGeometry(rad,t,8,88),new V(circX+dx,cy,circZ),mat,{q:rq,kind:'wood',tint:.93});
  // Silk wall medallion with winter plum branch in relief. Quiet in grazing light.
  const Xc=circX-.045;
  const branch=(v,w)=>{for(let i=1;i<v.length;i++)stick([Xc,v[i-1][1]+cy,v[i-1][0]+circZ],[Xc,v[i][1]+cy,v[i][0]+circZ],w,w,dark,.74);};
  branch([[-.49,-.52],[-.29,-.27],[-.16,-.10],[0,.07],[.04,.24],[.22,.39],[.35,.51]],.021);
  branch([[-.18,-.14],[-.27,.09],[-.21,.26],[-.31,.42]],.012);
  branch([[-.02,.06],[.20,.04],[.32,.19],[.47,.25]],.014);
  const petal=std({color:0xc79585,roughness:.83});
  for(const [z,y]of [[.35,.51],[.24,.39],[-.31,.42],[-.21,.26],[.47,.25],[.33,.18],[-.22,-.1],[.05,.24],[.01,.08],[-.28,.1]]){
    for(let i=0;i<5;i++){const ang=i*2*Math.PI/5;put(new THREE.SphereGeometry(.013,6,4),new V(Xc-.012,cy+y+.010*Math.sin(ang),circZ+z+.010*Math.cos(ang)),petal,{cast:false});}
  }
  // Paired inward-facing hardwood doors on the near side of the room.
  for(const x of [-1.52,-.76]){
    const D=3.152;
    member(x,1.36,D,.747,2.47,.078,timber,'y',.009,.91);
    for(const xx of [x-.308,x+.308])member(xx,1.35,D-.055,.080,2.40,.048,dark,'y',.005,.95);
    for(const yy of [.25,.90,1.45,2.47])member(x,yy,D-.050,.626,.081,.050,dark,'x',.005,.95);
    for(const yy of [.581,1.15,1.95]){
      const ph=yy<.8?.45:yy<1.3?.326:.77;
      member(x,yy,D-.052,.507,ph,.033,timber,'y',.006,.92);
      for(const xx of [x-.233,x+.233])member(xx,yy,D-.072,.022,ph-.028,.023,pale,'y',.0026,.75);
      for(const yp of [yy-ph/2+.012,yy+ph/2-.012])member(x,yp,D-.072,.48,.021,.023,pale,'x',.0026,.75);
    }
    const k=x===-1.52?x+.25:x-.25;
    put(new THREE.CylinderGeometry(.040,.04,.013,16),new V(k,1.263,D-.088),brass,{q:new THREE.Quaternion().setFromAxisAngle(new V(1,0,0),Math.PI/2)});
    put(new THREE.TorusGeometry(.034,.006,8,24),new V(k,1.225,D-.101),brass);
  }
  for(const x of [-1.94,-.335])member(x,1.43,3.086,.085,2.69,.097,dark,'y',.006);
  member(-1.138,2.748,3.086,1.69,.135,.11,dark,'x',.007);
  // Two framed silk wall lanterns, real light sources are supplied by engine.
  const lanternPaper=std({map:paper,color:0xebd0a0,emissive:0xfbc27e,emissiveIntensity:.01,roughness:.89,side:THREE.DoubleSide});
  for(const x0 of [-3.18,-.42]){
    const y0=2.44,z0=3.00;
    member(x0,y0,3.113,.155,.32,.064,dark,'y',.008,.91);
    member(x0,y0-.15,z0,.058,.055,.218,brass,'z',.004,.88);
    member(x0,y0+.15,z0,.058,.055,.218,brass,'z',.004,.88);
    box(x0,y0,z0-.066,.217,.288,.192,lanternPaper,{kind:'paper',cast:false});
    for(const yy of [y0-.151,y0+.151]){
      member(x0,yy,z0-.066,.256,.034,.229,dark,'x',.0045,.94);
    }
    for(const xx of [x0-.110,x0+.110])for(const zz of [z0-.164,z0+.029])member(xx,y0,zz,.022,.290,.022,dark,'y',.0018);
    member(x0,y0,z0-.166,.203,.012,.016,dark,'x',.0016);
    for(const xx of [x0-.047,x0+.047])member(xx,y0,z0-.167,.010,.289,.013,dark,'y',.0012);
  }
  // Actual 12th-century public-domain landscape, re-mounted at its original painting aspect.
  const sx=-1.70,sy=1.88,sz=-3.125,pw=.791,ph=1.515;
  const painting=std({map:tex('hanlin.webp',true,false),roughness:.96});
  box(sx,sy,sz,.883,1.786,.012,silk,{kind:'paper'});
  box(sx,sy-.026,sz+.008,pw+.025,ph+.025,.008,fiber,{kind:'paper'});
  paintedPlane(sx,sy-.026,sz+.014,pw,ph,painting);
  for(const yy of [sy-1.786/2,sy+1.786/2]){
    const qx=new THREE.Quaternion().setFromAxisAngle(new V(0,0,1),-Math.PI/2), bottom=yy<sy;
    put(new THREE.CylinderGeometry(bottom?.021:.011,bottom?.021:.011,.945,14),new V(sx,yy,sz),dark,{q:qx,kind:'wood'});
    if(bottom)for(const sg of [-1,1])put(new THREE.CylinderGeometry(.023,.023,.038,16),new V(sx+sg*.483,yy,sz),frameStone,{q:qx});
  }
  for(const sg of [-1,1])stick([sx,sy+.999,sz-.014],[sx+sg*.388,sy+.897,sz-.007],.0032,.0032,fiber);
  // Bench-profile window sill, outer edge catches natural light.
  member(wx+.078,.737,0,.186,.043,5.66,pale,'z',.0055);
  for(const bm of batches.values())for(const b of bm.values()){
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(b.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(b.n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(b.uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(b.c,3));g.setIndex(b.ind);g.computeBoundingSphere();
    if(b.scanUV)g.setAttribute('uv1',new THREE.Float32BufferAttribute(b.scanUV,2));
    const mesh=new THREE.Mesh(g,b.mat);if(b.mat===plank)mesh.userData.qaSurface='floor';mesh.receiveShadow=true;mesh.castShadow=b.casts;mesh.matrixAutoUpdate=false;mesh.updateMatrix();room.add(mesh);
  }
  const baseFloor={map:plank.map,bumpMap:plank.bumpMap,roughnessMap:plank.roughnessMap};let scan=null,mode='low';
  room.userData.setFloorQuality=(q='auto')=>{
    if(q===mode)return;mode=q;
    if(q==='low'){Object.assign(plank,baseFloor,{normalMap:null,roughness:.97});plank.color.set(0xffffff);plank.needsUpdate=true;return}
    if(!scan){const fetchMap=(name,srgb)=>{const t=tl.load(new URL('./assets/floor-pbr/'+name+'.webp',import.meta.url).href);if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.channel=1;t.anisotropy=8;return t};scan={map:fetchMap('grain',true),normalMap:fetchMap('normal',false),roughnessMap:fetchMap('rough',false)}}
    Object.assign(plank,scan,{bumpMap:null,roughness:.94});plank.normalScale.set(.46,.46);plank.color.setRGB(.58,.68,.76);plank.needsUpdate=true;
  };
  room.userData.nightEmitters=[lanternPaper];
  room.userData.setEnvironment=(settings={})=>{
    exterior.setEnvironment(settings);
    if(Number.isFinite(+settings.hour)){
      const h=(24+(+settings.hour)%24)%24;
      const d=Math.max(0,Math.sin(Math.PI*(h-6)/12));
      lanternPaper.emissiveIntensity=.035+1.45*(Number.isFinite(+settings.lampOn)?Math.max(0,Math.min(1,+settings.lampOn)):Math.pow(1-d,3.5));
    }
  };
  room.userData.update=(dt)=>exterior.update(dt);
  room.userData.setEnvironment({hour:10.0,weather:'clear',season:'spring'});
  return room;
}
