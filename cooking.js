/**
 * 拂雪·灶间 / 江南隐居 (V3 standalone module)
 * All geometry and canvas textures are original procedural work.
 * Meter units, local Y-up, entry from +Z. Integrator places surrounding room.
 */
import * as THREE from 'three';

const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
const deep=(x)=>JSON.parse(JSON.stringify(x));
function seeded(seed=9017){return ()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};}
const rand=seeded(182114);

function roundedBox(w,h,d,b=.012){
  b=Math.min(b,w*.19,h*.19,d*.19);
  if(b<.001)return new THREE.BoxGeometry(w,h,d);
  const a=w/2-b,c=h/2-b,r=b;
  const s=new THREE.Shape();
  s.moveTo(-a,-c);s.lineTo(a,-c);s.lineTo(a,c);s.lineTo(-a,c);s.closePath();
  const g=new THREE.ExtrudeGeometry(s,{depth:Math.max(.0001,d-2*r),bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:r,bevelThickness:r,curveSegments:1});
  g.translate(0,0,-d/2+r);
  return g;
}
function canvasTex(size,paint){
  const c=document.createElement('canvas');c.width=c.height=size;
  const ctx=c.getContext('2d');paint(ctx,size);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;t.wrapS=t.wrapT=THREE.RepeatWrapping;return t;
}
function woodTexture(base=[112,76,45],seed=216){
  return canvasTex(512,(ctx,n)=>{
    const r=seeded(seed),img=ctx.createImageData(n,n), knots=[[.19,.27,.08],[.75,.63,.09],[.38,.85,.052]];
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const u=x/n,v=y/n;
      let bend=.009*Math.sin(17*v+u*5)+.004*Math.sin(63*v+u*3);
      for(const [kx,ky,kr] of knots){const dx=u-kx,dy=(v-ky)*.40,dist=Math.hypot(dx,dy);bend+=.035*Math.exp(-dist*dist/(kr*kr))*Math.sign(dx);}
      const grain=Math.sin((u+bend)*Math.PI*145)+.45*Math.sin((u+bend*.6)*Math.PI*379)+.24*Math.sin((u+bend)*Math.PI*813);
      const streak=8*Math.sin((u+bend*.8)*24)+7*Math.sin(u*9+v*1.6);
      const k=(y*n+x)*4,noise=(r()-.5)*11;
      let tint=streak+grain*4+noise;
      for(const [kx,ky,kr] of knots){const d=Math.hypot(u-kx,(v-ky)*.40);tint-=16*Math.exp(-d*d/(kr*.48)**2);}
      for(let i=0;i<3;i++)img.data[k+i]=clamp(base[i]+tint*(i===2?.65:1),0,255);
      img.data[k+3]=255;
    }
    ctx.putImageData(img,0,0);
    for(let i=0;i<78;i++){
      const x=r()*n,y=r()*n,l=12+r()*n*.36;
      ctx.strokeStyle=i%4===0?'rgba(210,179,126,.10)':'rgba(27,17,10,.13)';ctx.lineWidth=.35+r()*1.2;
      ctx.beginPath();ctx.moveTo(x,y);ctx.bezierCurveTo(x-4,y+l*.35,x+4,y+l*.7,x+Math.sin(i)*5,y+l);ctx.stroke();
    }
  });
}
function mottledTexture(base,seed,rough=12){
  return canvasTex(256,(ctx,n)=>{
    const r=seeded(seed),img=ctx.createImageData(n,n);
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const a=Math.sin(x*.042+y*.031)+.6*Math.sin(x*.097-y*.053)+.3*Math.sin((x+y)*.20);
      const noise=(r()-.5)*rough*1.1+a*rough*.54;
      const k=(y*n+x)*4;
      for(let i=0;i<3;i++)img.data[k+i]=clamp(base[i]+noise,0,255);img.data[k+3]=255;
    }ctx.putImageData(img,0,0);
    for(let i=0;i<160;i++){ctx.fillStyle=i%3===0?'rgba(255,249,228,.08)':'rgba(30,20,12,.09)';ctx.beginPath();ctx.ellipse(r()*n,r()*n,r()*2+.3,r()*1.1+.3,r()*6.28,0,6.28);ctx.fill();}
  });
}
function wovenTex(){
  return canvasTex(256,(ctx,n)=>{
    ctx.fillStyle='#7e5831';ctx.fillRect(0,0,n,n);
    for(let i=0;i<32;i++)for(let j=0;j<32;j++){
      const x=i*8,y=j*8,g=ctx.createLinearGradient(x,y,x+8,y+8);
      g.addColorStop(0,'#704921');g.addColorStop(.3,'#caa873');g.addColorStop(.67,'#ac8149');g.addColorStop(1,'#745125');
      ctx.fillStyle=g;
      if((i+j)%2===0)ctx.fillRect(x-.2,y+1,8.4,6);
      else ctx.fillRect(x+1,y-.2,6,8.4);
    }
  });
}
function endgrainTex(){
  return canvasTex(512,(ctx,n)=>{
    const r=seeded(783),img=ctx.createImageData(n,n);
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const dx=(x/n-.46),dy=(y/n-.53),rr=Math.hypot(dx,dy),a=Math.atan2(dy,dx);
      const bent=rr+.016*Math.sin(a*3)+.008*Math.cos(a*7+rr*21)+.004*Math.sin(a*13);
      const ring=Math.sin(bent*142)+.48*Math.sin(bent*267)+.22*Math.sin(bent*419);
      const weather=7*Math.sin(a*2+rr*12)+(r()-.5)*10;
      const edge=rr>.41?Math.max(0,(rr-.41)*150):0;
      const col=[192,155,105],i=(y*n+x)*4;
      for(let c=0;c<3;c++)img.data[i+c]=clamp(col[c]+ring*7+weather-edge,0,255);
      img.data[i+3]=255;
    }ctx.putImageData(img,0,0);
    for(const a of [.8,2.75,4.21,5.48]){const cx=n*.46,cy=n*.53,rad=n*(.40+r()*.03);ctx.beginPath();ctx.moveTo(cx+Math.cos(a)*rad,cy+Math.sin(a)*rad);ctx.lineTo(cx+Math.cos(a+.015)*rad*.64,cy+Math.sin(a+.015)*rad*.64);ctx.strokeStyle='#735235a8';ctx.lineWidth=1.5;ctx.stroke();}
  });
}
function barkTex(){
  return canvasTex(512,(ctx,n)=>{
    const r=seeded(4948),img=ctx.createImageData(n,n);
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const u=x/n,v=y/n,shift=.016*Math.sin(v*17+u*11)+.006*Math.sin(v*48+u*3);
      const a=Math.sin((u+shift)*257)+.31*Math.sin((u+shift)*658)+.5*Math.sin((u+shift)*81);
      const grooves=Math.min(0,a)*18+Math.max(0,a)*6+(r()-.5)*15+7*Math.sin(u*16+v*2);
      const k=(y*n+x)*4;img.data[k]=clamp(90+grooves,0,255);img.data[k+1]=clamp(67+grooves,0,255);img.data[k+2]=clamp(46+grooves*.72,0,255);img.data[k+3]=255;
    }ctx.putImageData(img,0,0);
    for(let i=0;i<65;i++){const x=r()*n,y=r()*n,l=r()*180+30;ctx.strokeStyle='rgba(28,19,14,.25)';ctx.lineWidth=.8+r()*2;ctx.beginPath();ctx.moveTo(x,y);ctx.bezierCurveTo(x+4,y+l*.31,x-5,y+l*.65,x+r()*9-4,y+l);ctx.stroke();}
  });
}
function seamTex(){
  return canvasTex(256,(ctx,n)=>{
    const r=seeded(87);ctx.fillStyle='#d2c5a5';ctx.fillRect(0,0,n,n);
    for(let i=0;i<n;i+=3){ctx.strokeStyle=i%6?'#8e7e65':'#e8d8b7';ctx.globalAlpha=.19;ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,n);ctx.stroke();}
    for(let i=0;i<n;i+=3){ctx.strokeStyle=i%6?'#958570':'#e5d7bc';ctx.beginPath();ctx.moveTo(0,i);ctx.lineTo(n,i);ctx.stroke();}
    ctx.globalAlpha=1;
    for(let i=0;i<200;i++){ctx.fillStyle='rgba(77,52,29,.075)';ctx.fillRect(r()*n,r()*n,1.8,2);}
  });
}
function labelTex(text,red=false){
  return canvasTex(256,(ctx,n)=>{
    const r=seeded(619);
    ctx.fillStyle=red?'#a8573b':'#dcd0aa';ctx.fillRect(0,0,n,n);
    ctx.strokeStyle=red?'#6c2f23':'#8b744d';ctx.lineWidth=4;ctx.strokeRect(10,10,n-20,n-20);
    for(let i=0;i<170;i++){ctx.fillStyle=red?'rgba(73,20,15,.08)':'rgba(91,64,25,.075)';ctx.fillRect(r()*n,r()*n,1+r()*4,1+r()*4);}
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=red?'#e7d5b0':'#403b2f';
    ctx.font='bold 89px "Songti SC","Noto Serif CJK SC","Noto Serif SC",serif';
    ctx.fillText(text.charAt(0),128,81);if(text.length>1)ctx.fillText(text.charAt(1),128,169);
  });
}
function smokeTex(){return canvasTex(128,(ctx,n)=>{const r=ctx.createRadialGradient(64,64,2,64,64,64);r.addColorStop(0,'rgba(222,224,211,.32)');r.addColorStop(.25,'rgba(225,222,213,.19)');r.addColorStop(.58,'rgba(225,222,213,.085)');r.addColorStop(1,'rgba(225,222,213,0)');ctx.fillStyle=r;ctx.fillRect(0,0,n,n);});}
function mesh(parent,g,m,x=0,y=0,z=0,rx=0,ry=0,rz=0){
  const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.rotation.set(rx,ry,rz);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;
}
function box(p,m,w,h,d,x,y,z,r=.007,rx=0,ry=0,rz=0){return mesh(p,roundedBox(w,h,d,r),m,x,y,z,rx,ry,rz);}
function cylinder(p,m,rt,rb,h,x,y,z,n=20,rx=0,ry=0,rz=0){return mesh(p,new THREE.CylinderGeometry(rt,rb,h,n),m,x,y,z,rx,ry,rz);}
function ellipsoid(p,m,sx,sy,sz,x,y,z,n=12,rx=0,ry=0,rz=0){const o=mesh(p,new THREE.SphereGeometry(1,n,Math.max(6,n/2)),m,x,y,z,rx,ry,rz);o.scale.set(sx,sy,sz);return o;}
function lathe(p,m,points,x=0,y=0,z=0,n=36){return mesh(p,new THREE.LatheGeometry(points.map(v=>new THREE.Vector2(v[0],v[1])),n),m,x,y,z);}
function torus(p,m,R,r,x,y,z,rx=Math.PI/2,ry=0,rz=0,n=32){return mesh(p,new THREE.TorusGeometry(R,r,7,n),m,x,y,z,rx,ry,rz);}
function tube(p,m,pts,r,n=14){const cv=new THREE.CatmullRomCurve3(pts.map(a=>V(...a)));return mesh(p,new THREE.TubeGeometry(cv,n,r,6,false),m);}
function between(p,m,a,b,r1,r2=r1,n=12){const v=V(...a),q=V(...b),d=q.clone().sub(v);const o=cylinder(p,m,r2,r1,d.length(),0,0,0,n);o.position.copy(v.add(q).multiplyScalar(.5));o.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());return o;}
function group(p,x=0,y=0,z=0){const o=new THREE.Group();p.add(o);o.position.set(x,y,z);return o;}
function markStation(o,id,label){o.userData.interact={type:'cooking',id,label};o.traverse(child=>{if(child.isMesh)child.userData.interact=o.userData.interact;});return o;}
/** Merge static primitives per material in one station to reduce draw calls. */
function mergeStatic(parent){
  parent.updateMatrixWorld(true);
  const inv=new THREE.Matrix4().copy(parent.matrixWorld).invert(),buckets=new Map();
  const flattened=[];
  parent.traverse(o=>{
    if(!o.isMesh||Array.isArray(o.material)||o.userData.dynamic)return;
    if(!buckets.has(o.material))buckets.set(o.material,{p:[],n:[],uv:[],count:0});
    const b=buckets.get(o.material),g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv,o.matrixWorld));
    if(!g.attributes.normal)g.computeVertexNormals();
    b.p.push(g.attributes.position.array);b.n.push(g.attributes.normal.array);
    b.uv.push(g.attributes.uv?.array||new Float32Array(g.attributes.position.count*2));b.count+=g.attributes.position.count;
    flattened.push(o);g.dispose();
  });
  for(const o of flattened){o.removeFromParent();o.geometry.dispose();}
  for(const [m,b] of buckets){
    const p=new Float32Array(b.count*3),n=new Float32Array(b.count*3),uv=new Float32Array(b.count*2);
    let k=0;for(let i=0;i<b.p.length;i++){p.set(b.p[i],k*3);n.set(b.n[i],k*3);uv.set(b.uv[i],k*2);k+=b.p[i].length/3;}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('normal',new THREE.BufferAttribute(n,3));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.computeBoundingSphere();const baked=mesh(parent,g,m);
    // The geometry is baked in station space; food and tools move by their parent pivots.
    baked.updateMatrix();baked.matrixAutoUpdate=false;
  }
}
export function buildKitchen(scene,{origin=[0,0,0],rotation=0}={}){
  const root=group(scene);
  if(origin?.isVector3)root.position.copy(origin);else if(Array.isArray(origin))root.position.set(...origin);else if(origin&&Number.isFinite(origin.x))root.position.set(origin.x,origin.y||0,origin.z||0);
  root.rotation.y=Number.isFinite(rotation)?rotation:0;root.name='江南灶间';
  const textures=[],mats=[],materials={},assetLoads=[];
  let disposed=false;
  function mat(id,color,roughness=.65,metalness=0,map=null,bump=0,other={}){
    if(map){textures.push(map);}
    const m=new THREE.MeshStandardMaterial({color,roughness,metalness,map,bumpMap:bump?map:null,bumpScale:bump,...other});mats.push(m);materials[id]=m;return m;
  }
  const wood=mat('wood',0xffffff,.7,0,woodTexture([112,76,47],44),.010);
  const warm=mat('warm',0xffffff,.62,0,woodTexture([155,109,65],109),.008);
  const wetWood=mat('wetWood',0xffffff,.53,0,woodTexture([79,52,32],245),.007);
  const paleWood=mat('pale',0xffffff,.73,0,woodTexture([185,157,107],76),.005);
  const dark=mat('dark',0x35261d,.92);
  const bark=mat('firewood-bark',0xffffff,.94,0,barkTex(),.011);
  const endgrain=mat('firewood-end',0xffffff,.87,0,endgrainTex(),.004);
  const plaster=mat('plaster',0xffffff,.92,0,mottledTexture([198,191,169],427,12),.016);
  const slate=mat('slate',0xffffff,.85,0,mottledTexture([81,88,84],257,9),.006);
  const brick=mat('brick',0xffffff,.93,0,mottledTexture([113,93,74],13,12),.013);
  const iron=mat('iron',0xffffff,.48,.64,mottledTexture([47,49,47],792,8),.002);
  const insideIron=mat('insideIron',0x252b2c,.38,.50);
  const steel=mat('steel',0xffffff,.38,.72,mottledTexture([136,140,137],119,5),.002);
  const brass=mat('brass',0x927047,.5,.59);
  const darkHole=mat('hole',0x171613,.93);
  const coal=mat('coal',0x29231e,.92);
  const ember=mat('ember',0x352822,.75,.05,null,0,{emissive:0xff4214,emissiveIntensity:.08});
  const rope=mat('rope',0x9c7b4c,.91);
  const stoneware=mat('stoneware',0xffffff,.42,.02,mottledTexture([111,75,49],42,21),.008);
  const brownGlaze=mat('glaze',0xffffff,.32,.05,mottledTexture([81,53,35],787,18),.006);
  const ochreGlaze=mat('ochre',0xffffff,.37,.04,mottledTexture([152,113,72],95,18),.005);
  const celadon=mat('celadon',0xffffff,.25,.02,mottledTexture([158,172,150],114,5),.001);
  const cream=mat('porcelain',0xe2d9c5,.27,0);
  const cloth=mat('cloth',0xffffff,.92,0,seamTex(),.006,{side:THREE.DoubleSide});
  const wicker=mat('wicker',0xffffff,.85,0,wovenTex(),.011);
  const green=mat('green',0x5b7839,.83);
  const lightGreen=mat('leaf',0x8a9c57,.83);
  const leafDeep=mat('leaf-deep',0x456833,.77,0,null,0,{side:THREE.DoubleSide});
  const leafSoft=mat('leaf-soft',0x8f9d5f,.83,0,null,0,{side:THREE.DoubleSide});
  function leafRibbon(p,m,x,y,z,angle,length,width,curl){
    const pos=[],idx=[],uv=[],N=14,M=6;
    for(let a=0;a<=N;a++)for(let b=0;b<=M;b++){
      const t=a/N,u=b/M*2-1,sin=Math.sin(Math.PI*t);
      const wid=width*(.12+.88*Math.pow(sin,.85));
      const cross=u*wid,along=t*length;
      const yy=y+.021*Math.sin(t*Math.PI*.85)+curl*t*t+.009*(1-u*u)*sin+.003*Math.sin(t*21+u*3)*Math.abs(u)*sin;
      pos.push(x+Math.cos(angle)*cross+Math.sin(angle)*along,yy,z-Math.sin(angle)*cross+Math.cos(angle)*along);uv.push((u+1)/2,t);
      if(a<N&&b<M){const j=a*(M+1)+b;idx.push(j,j+M+1,j+1,j+1,j+M+1,j+M+2);}
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();mesh(p,g,m);
    tube(p,lightGreen,[[x,y+.004,z],[x+Math.sin(angle)*length*.38,y+.02,z+Math.cos(angle)*length*.38],[x+Math.sin(angle)*length*.75,y+.025+curl*.5,z+Math.cos(angle)*length*.75]],.0018,7);
  }
  const white=mat('stalk',0xd3d2ab,.82);
  const ochre=mat('root',0xb98f52,.75);
  const seedMat=mat('grain',0xd8cda7,.91);
  const fireMat=mat('flame',0xf78524,.8,0,null,0,{emissive:0xff7612,emissiveIntensity:.7,transparent:true,opacity:.83});

  // Real 2K CC0 photographed material scans; immediate original fallback while loading.
  // Use correct linear-space normal/roughness maps and sRGB albedo.
  const loader=new THREE.TextureLoader();
  function scanMaterial(asset,albedo,targets,normalStrength=.45){
    const base=new URL('./assets/cooking/',import.meta.url);
    const load=(kind,srgb)=>new Promise(resolve=>{
      const url=new URL(asset+'_'+kind+'_2k.jpg',base).href;
      loader.load(url,t=>{if(disposed){t.dispose();resolve(null);return;} t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;textures.push(t);resolve(t);},undefined,()=>resolve(null));
    });
    const promise=Promise.all([load(albedo,true),load('nor_gl',false),load('rough',false)]).then(([color,norm,rough])=>{
      if(disposed)return false;
      if(!color)return false;
      for(const [m,tint,keepAlbedo] of targets){
        if(!keepAlbedo){m.map=color;m.color.set(tint);}m.bumpMap=null;
        if(norm){m.normalMap=norm;m.normalScale.setScalar(normalStrength);}
        if(rough){m.roughnessMap=rough;m.roughness=1;}
        m.needsUpdate=true;
      }return true;
    });assetLoads.push(promise);
  }
  scanMaterial('wood_table_worn','diff',[[wood,0xd7c6b1],[warm,0xead3b3],[paleWood,0xffffff,true]],.48);
  scanMaterial('fine_grained_wood','col',[[wetWood,0xd7c0a4]],.53);
  scanMaterial('white_plaster_02','diff',[[plaster,0xfffbef]],.42);
  const stations={},colliderSpecs=[];
  // Workbench, smooth age-worn elm grain, joinery exposed on apron.
  const board=group(root,-.95,0,-.76);stations.board=board;
  for(const x of [-.62,.62])for(const z of [-.28,.28]){
    box(board,wood,.094,.77,.094,x,.405,z,.006);
    box(board,dark,.105,.025,.105,x,.03,z,.005);
  }
  for(const z of [-.29,.29])box(board,wetWood,1.32,.15,.07,0,.672,z,.012);
  for(const x of [-.63,.63])box(board,wetWood,.075,.12,.57,x,.68,0,.008);
  box(board,wood,1.47,.075,.76,0,.805,0,.012);
  for(const x of [-.49,.49])box(board,warm,.010,.003,.72,x,.844,0,.001);
  box(board,wetWood,1.34,.055,.60,0,.245,-.012,.007);
  // Shelf grain basket and small ceramic bowls.
  function basket(p,x,y,z,r=.16,h=.13,fill=null){
    const b=group(p,x,y,z);
    lathe(b,wicker,[[0,.014],[r*.67,.014],[r*.90,.06],[r,h],[r-.012,h],[r*.82,.06],[r*.64,.027],[0,.027]],0,0,0,32);
    torus(b,rope,r-.005,.012,0,h,0);torus(b,rope,r*.68,.009,0,.025,0);
    if(fill==='grain')for(let i=0;i<45;i++){
      const a=rand()*Math.PI*2,rr=Math.sqrt(rand())*r*.76;ellipsoid(b,seedMat,.014,.008,.010,Math.cos(a)*rr,h*.69+rand()*.018,Math.sin(a)*rr,8,0,rand()*6,0);
    }
    return b;
  }
  basket(board,-.42,.275,0,.18,.14,'grain');basket(board,.20,.275,.015,.17,.15);
  function bowl(p,m,x,y,z,r=.12,depth=.058){
    const b=group(p,x,y,z);lathe(b,m,[[0,0],[r*.38,0],[r*.53,.010],[r*.83,depth*.58],[r,depth],[r-.008,depth],[r*.78,depth*.56],[r*.42,.012],[0,.012]],0,0,0,32);
    torus(b,m,r*.38,.006,0,.003,0);return b;
  }
  bowl(board,celadon,.39,.275,0,.12,.059);bowl(board,cream,.40,.333,0,.106,.05);
  // Solid chopping board, opposed end grain and shallow cut traces.
  const slab=group(board,-.21,.844,.006);
  box(slab,paleWood,.71,.056,.47,0,.028,0,.022);
  box(slab,paleWood,.67,.009,.43,0,.056,0,.014);
  const scratches=mat('scratches',0x977248,.94);
  for(let i=0;i<14;i++){
    const x=(rand()-.5)*.47,z=(rand()-.5)*.28,l=.06+rand()*.19;
    box(slab,scratches,.0016,.0009,l,x,.062,z,.0001,0,(rand()-.5)*.42,0);
  }
  // Chinese cleaver: bevel/edge, riveted tang and hardwood grip.
  const cleaver=group(slab,-.1,.063,.04);cleaver.rotation.y=.27;
  box(cleaver,steel,.235,.124,.009,-.02,.008,0,.003,Math.PI/2,0,0);
  box(cleaver,steel,.238,.002,.013,-.02,.008,.059,.0007);
  box(cleaver,wetWood,.135,.035,.035,.155,.022,.002,.010);
  for(const x of [.116,.185])cylinder(cleaver,brass,.005,.005,.036,x,.022,.002,10,0,0,0);
  // Leafy scallion and bok choy on prep tray.
  const veg=group(board,.425,.845,-.12);veg.rotation.y=-.2;
  const vb=basket(veg,0,0,0,.19,.075);
  for(let i=0;i<7;i++){
    const x=(rand()-.5)*.15,z=(rand()-.5)*.13,a=(i/7)*Math.PI*2+(rand()-.5)*.55;
    between(vb,white,[x,.050,z],[x+Math.sin(a)*.048,.084,z+Math.cos(a)*.048],.010,.005,10);
    leafRibbon(vb,i%2?leafDeep:leafSoft,x+Math.sin(a)*.025,.073,z+Math.cos(a)*.025,a,.095+rand()*.036,.029+rand()*.007,.009+rand()*.022);
    leafRibbon(vb,i%2?leafSoft:leafDeep,x,.069,z,a+.62,.088,.025,-.005+rand()*.014);
  }
  bowl(board,celadon,.48,.845,.19,.092,.047);
  // Small wooden mixing spoon.
  between(board,warm,[.16,.895,.26],[.41,.891,.14],.010,.008,10);
  ellipsoid(board,warm,.053,.012,.033,.435,.887,.129,12,0,-.43,0);
  cleaver.traverse(o=>{if(o.isMesh)o.userData.dynamic=true;});
  mergeStatic(board);markStation(board,'board','案板 · 切配');colliderSpecs.push({x:-.95,z:-.76,w:1.5,d:.79,h:.85});
  // Masonry stove, clean upper slab, firebox has depth (not a painted black hole).
  const stove=group(root,.81,0,-.85);stations.hearth=stove;
  const sw=1.63,sd=.89;
  box(stove,brick,sw,.09,sd,0,.055,0,.017);
  box(stove,plaster,sw,.58,.26,0,.385,-.31,.018);
  box(stove,plaster,.30,.58,.67,-.665,.383,.055,.02);
  box(stove,plaster,.24,.58,.67,.696,.383,.055,.02);
  box(stove,plaster,.18,.58,.67,.09,.383,.055,.013);
  box(stove,plaster,sw,.18,sd,0,.646,0,.02);
  // recessed firebox floor, rear; raised smoke-worn brick arches in facade.
  for(const cx of [-.30,.43]){
    box(stove,darkHole,.51,.42,.018,cx,.305,-.162,.004);
    box(stove,brick,.49,.065,.55,cx,.123,.10,.007);
    const radius=.205;
    for(let i=0;i<11;i++){
      const a=i*Math.PI/11+.012,b=(i+1)*Math.PI/11-.012,inner=.163,outer=.263;
      const sh=new THREE.Shape();
      sh.moveTo(Math.cos(a)*inner,Math.sin(a)*inner);
      sh.lineTo(Math.cos(a)*outer,Math.sin(a)*outer);
      sh.lineTo(Math.cos(b)*outer,Math.sin(b)*outer);
      sh.lineTo(Math.cos(b)*inner,Math.sin(b)*inner);
      sh.closePath();
      const geo=new THREE.ExtrudeGeometry(sh,{depth:.055,bevelEnabled:true,bevelSize:.0025,bevelThickness:.0025,bevelSegments:1,curveSegments:1});
      mesh(stove,geo,brick,cx,.323,.368);
    }
    box(stove,brick,.052,.20,.055,cx-radius,.22,.391,.004);
    box(stove,brick,.052,.20,.055,cx+radius,.22,.391,.004);
    for(let j=0;j<5;j++){
      const x=cx+(j-2)*.077,zz=.14+(j%2)*.065;
      between(stove,j%2?coal:wetWood,[x,.18,zz-.075],[x+.04,.18,zz+.12],.032,.026,9);
      ellipsoid(stove,ember,.043,.024,.040,x,.201,zz+.05,10);
    }
  }
  const sootMap=canvasTex(256,(ctx,n)=>{
    const r=seeded(626);
    for(let i=0;i<24;i++){
      const x=n*(.23+r()*.54),y=n*(.38+r()*.56),rr=n*(.07+r()*.15);
      const g=ctx.createRadialGradient(x,y,1,x,y,rr);
      g.addColorStop(0,'rgba(33,27,20,.14)');g.addColorStop(.55,'rgba(33,27,20,.065)');g.addColorStop(1,'rgba(33,27,20,0)');
      ctx.fillStyle=g;ctx.fillRect(0,0,n,n);
    }
  });
  textures.push(sootMap);
  const sootMaterial=new THREE.MeshBasicMaterial({map:sootMap,transparent:true,depthWrite:false,opacity:.69,polygonOffset:true,polygonOffsetFactor:-2});mats.push(sootMaterial);
  for(const x of [-.30,.43]){const o=mesh(stove,new THREE.PlaneGeometry(.53,.20),sootMaterial,x,.619,.446);o.castShadow=false;o.receiveShadow=false;o.userData.dynamic=true;}
  box(stove,slate,1.69,.08,.95,0,.777,0,.026);
  // Dark inset top iron rings; two cookware items on burners.
  for(const [cx,z,r] of [[-.31,-.018,.343],[.43,-.018,.233]]){
    cylinder(stove,darkHole,r+.015,r+.015,.014,cx,.824,z,40);
    torus(stove,iron,r+.019,.018,cx,.836,z,Math.PI/2,0,0,42);
  }
  // Wok hollow profile with heavy iron rim, wooden handle and helper loop.
  const wok=group(stove,-.31,.815,-.018);
  const wr=.322,wh=.165;
  lathe(wok,iron,[[0,-.018],[.065,-.018],[.130,-.005],[.205,.038],[.270,.102],[wr,wh],[wr-.002,wh+.009],[wr-.012,wh+.006],[.263,.096],[.196,.038],[.124,.004],[.06,-.007],[0,-.007]],0,0,0,44);
  torus(wok,insideIron,wr-.003,.008,0,wh+.002,0,Math.PI/2,0,0,44);
  tube(wok,iron,[[.29,.13,0],[.36,.14,0],[.40,.162,.012],[.43,.171,.014]],.014,10);
  between(wok,wetWood,[.423,.169,.014],[.65,.200,.025],.028,.031,14);
  tube(wok,iron,[[-.29,.132,-.035],[-.39,.177,-.057],[-.41,.187,.02],[-.34,.158,.068],[-.29,.138,.045]],.013,18);
  // Subtle original model oil sheen at bottom, no liquid outside vessel.
  const oil=mat('oil',0x68563a,.23,.12);
  lathe(wok,oil,[[0,.0008],[.042,.0010],[.091,.006],[.112,.012],[.112,.015],[0,.008]],0,0,0,32);
  // Lidded clay rice pot, flattened shoulder and raised wooden handle.
  const pot=group(stove,.43,.825,-.018);
  lathe(pot,stoneware,[[0,0],[.10,0],[.165,.025],[.197,.080],[.200,.185],[.175,.235],[.144,.257],[.138,.263],[.128,.253],[.163,.225],[.188,.184],[.188,.075],[.147,.028],[0,.015]],0,0,0,40);
  torus(pot,brownGlaze,.142,.009,0,.261,0);
  lathe(pot,brownGlaze,[[0,.315],[.045,.312],[.11,.289],[.149,.274],[.153,.262],[.141,.259],[.08,.285],[0,.297]],0,0,0,40);
  cylinder(pot,wetWood,.030,.039,.025,0,.326,0,14);
  for(const x of [-1,1])tube(pot,brownGlaze,[[x*.18,.12,-.025],[x*.233,.14,-.033],[x*.245,.18,0],[x*.216,.19,.028],[x*.183,.17,.024]],.014,14);
  // Ladle resting safely along far edge.
  between(stove,wetWood,[-.61,.91,-.38],[.17,.96,-.35],.011,.010,12);
  const ladle=group(stove,.20,.956,-.35);ladle.rotation.z=-.1;
  lathe(ladle,steel,[[0,0],[.039,.004],[.063,.022],[.073,.046],[.069,.05],[.059,.023],[.035,.008],[0,.005]],0,0,0,22);
  mergeStatic(stove);markStation(stove,'hearth','灶台 · 掌勺');colliderSpecs.push({x:.81,z:-.85,w:1.71,d:.96,h:.87});
  // Dynamic fire and vapour, separate from merged pickable stove.
  const live=group(root,.81,0,-.85);
  live.userData.dynamic=true;
  const flames=[];
  for(let i=0;i<8;i++){const o=ellipsoid(live,fireMat,.017+rand()*.016,.04+rand()*.035,.025,-.3+(rand()-.5)*.26,.22+rand()*.04,.18+rand()*.10,10,0,0,(rand()-.5)*.26);o.visible=false;o.userData.dynamic=true;flames.push(o);}
  const steamMap=smokeTex();textures.push(steamMap);const puffs=[];
  for(let i=0;i<11;i++){
    const sm=new THREE.SpriteMaterial({map:steamMap,transparent:true,opacity:.0,depthWrite:false,blending:THREE.NormalBlending});mats.push(sm);
    const sp=new THREE.Sprite(sm);sp.position.set(-.31,.98,-.018);sp.scale.setScalar(.1);sp.visible=false;live.add(sp);puffs.push({sp,phase:i/11,off:rand()*6.28});
  }
  // Narrow pantry against left side, aged lacquer shelving and ceramic jars.
  const pantry=group(root,-1.60,0,.48);stations.pantry=pantry;
  for(const x of [-.17,.17])for(const z of [-.39,.39])box(pantry,wetWood,.055,1.61,.055,x,.825,z,.005);
  for(const y of [.24,.75,1.22,1.61])box(pantry,wood,.45,.061,.91,0,y,0,.009);
  box(pantry,wood,.047,1.32,.88,-.206,.905,0,.004);
  function ceramicJar(p,x,y,z,r=.15,h=.35,m=stoneware,label='米',clothTop=true,interactive=false){
    const jar=group(p,x,y,z);
    lathe(jar,m,[[0,0],[r*.56,0],[r*.78,h*.06],[r*.95,h*.26],[r,h*.48],[r*.90,h*.72],[r*.66,h*.85],[r*.58,h*.93],[r*.58,h*.99],[r*.50,h*.99],[r*.50,h*.90],[r*.59,h*.84],[r*.83,h*.71],[r*.93,h*.49],[r*.85,h*.24],[r*.66,h*.09],[0,h*.04]],0,0,0,40);
    torus(jar,m,r*.58,.013,0,h*.965,0,Math.PI/2,0,0,36);
    torus(jar,m,r*.62,.006,0,h*.085,0,Math.PI/2,0,0,36);
    const lidPivot=interactive?group(jar,0,h*.99,0):null,lid=lidPivot?group(lidPivot,0,-h*.99,0):jar;
    if(clothTop){
      cylinder(lid,cloth,r*.73,r*.69,.045,0,h*.99,0,30);
      // Soft irregular hanging cloth skirt.
      const geo=new THREE.BufferGeometry(),p=[],uv=[],n=32;
      for(let i=0;i<n;i++)for(const [a,t] of [[i,0],[i+1,0],[i+1,1],[i,0],[i+1,1],[i,1]]){
        const th=a/n*Math.PI*2,rad=r*(t?.72+.055*Math.sin(th*7):.68);
        p.push(Math.cos(th)*rad,h*(t?.89+.014*Math.sin(th*5):1.035),Math.sin(th)*rad);uv.push(a/n,t);
      }
      geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.computeVertexNormals();mesh(lid,geo,cloth);
      torus(lid,rope,r*.683,.006,0,h*.942,0,Math.PI/2,0,0,30);
      tube(lid,rope,[[0,h*.942,r*.67],[.024,h*.925,r*.71],[.037,h*.877,r*.71]],.004,8);
      tube(lid,rope,[[0,h*.942,r*.67],[-.027,h*.921,r*.70],[-.030,h*.895,r*.70]],.004,8);
    }else{
      cylinder(lid,brownGlaze,r*.61,r*.62,.025,0,h*1.02,0,24);
      cylinder(lid,brownGlaze,.025,.030,.022,0,h*1.035,0,12);
    }
    if(lidPivot){lidPivot.traverse(o=>{if(o.isMesh)o.userData.dynamic=true;});jar.userData.lidPivot=lidPivot;}
    if(label){
      const lm=mat('label'+label+rand(),0xffffff,.94,0,labelTex(label,label==='酒'),.001,{side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1});
      const lab=mesh(jar,new THREE.PlaneGeometry(r*.72,r*.70),lm,0,h*.50,r*.997,0,0,.03);
    }
    return jar;
  }
  ceramicJar(pantry,0,.27,-.22,.145,.26,ochreGlaze,'米',true);
  ceramicJar(pantry,0,.27,.20,.143,.30,stoneware,'豆',true);
  basket(pantry,.008,.78,-.21,.16,.13,'grain');
  ceramicJar(pantry,.014,.78,.20,.13,.25,brownGlaze,'盐',false);
  bowl(pantry,cream,.01,1.253,-.25,.13,.06);bowl(pantry,celadon,.02,1.313,-.25,.115,.05);
  ceramicJar(pantry,.015,1.253,.20,.115,.25,ochreGlaze,'茶',false);
  mergeStatic(pantry);markStation(pantry,'pantry','食材架 · 取用');colliderSpecs.push({x:-1.60,z:.48,w:.48,d:.94,h:1.66});
  // Three sealed earthenware wine jars, fictional in-game brewing inventory.
  const jars=group(root,1.45,0,.42);stations.jar=jars;
  box(jars,slate,.71,.08,.96,0,.05,0,.014);
  const jarPositions=[[-.13,.09,-.25,.208,.46],[-.12,.09,.23,.19,.39],[.18,.09,0,.166,.34]];
  const physicalJars=[];
  for(let i=0;i<jarPositions.length;i++){
    const [x,y,z,r,h]=jarPositions[i];const o=ceramicJar(jars,x,y,z,r,h,i===0?brownGlaze:i===1?ochreGlaze:stoneware,'酒',true,true);
    o.rotation.y=(i-1)*.14;physicalJars.push({root:o,lid:o.userData.lidPivot,x:1.45+x,y,z:.42+z,r,h,open:0,target:0,baseY:h*.99});
  }
  // A tiny bamboo scoop and empty celadon drinking bowl.
  bowl(jars,celadon,.16,.09,.31,.093,.046);
  mergeStatic(jars);markStation(jars,'jar','陶坛 · 酒札');colliderSpecs.push({x:1.45,z:.42,w:.74,d:.98,h:.57});
  // Stacked firewood beside stove, cut end and bark.
  const woodpile=group(root,.97,0,-.19);
  for(let row=0;row<3;row++)for(let j=0;j<4-row;j++){
    const x=(j-(3-row)/2)*.095;const y=.055+row*.072;const z=.02+(rand()-.5)*.06;
    between(woodpile,bark,[x,y,z-.12],[x+.02,y,z+.13],.042,.039,15);
    cylinder(woodpile,endgrain,.038,.038,.009,x+.02,y,z+.137,18,Math.PI/2,0,0);
  }
  mergeStatic(woodpile);

  // Working kitchen utensils on the rear wall: actual hanging holes and wood rack.
  const wallRack=group(root,.42,1.36,-1.48);
  box(wallRack,wetWood,.89,.092,.055,0,0,0,.008);
  for(const x of [-.34,-.12,.13,.35]){
    cylinder(wallRack,brass,.009,.009,.07,x,-.006,.047,10,Math.PI/2,0,0);
    ellipsoid(wallRack,brass,.016,.015,.014,x,-.006,.082,12);
  }
  // Bamboo spatula, scoop, strainer and ladle.
  for(const [x,len,a] of [[-.34,.36,-.07],[-.12,.29,.035],[.13,.34,-.04]]){
    const tool=group(wallRack,x,-.018,.10);tool.rotation.z=a;
    torus(tool,rope,.013,.003,0,.003,0,0,0,0,14);
    between(tool,warm,[0,-.006,0],[0,-len*.72,0],.011,.014,12);
    if(x<0){
      ellipsoid(tool,paleWood,.053,.081,.012,0,-len*.86,0,16,0,0,.02);
      if(x>-.2)box(tool,warm,.07,.018,.022,0,-len*.90,.014,.003);
    }else{
      const scoop=group(tool,0,-len*.86,.004);scoop.rotation.x=Math.PI/2;
      lathe(scoop,steel,[[0,0],[.032,.003],[.053,.025],[.060,.044],[.056,.046],[.049,.025],[.026,.008],[0,.006]],0,0,0,30);
    }
  }
  const sieve=group(wallRack,.35,-.22,.10);sieve.rotation.x=Math.PI/2;
  lathe(sieve,wicker,[[0,.006],[.115,.006],[.139,.022],[.145,.035],[.134,.039],[.115,.018],[0,.014]],0,0,0,36);
  torus(sieve,rope,.140,.007,0,.035,0,Math.PI/2,0,0,36);
  tube(wallRack,rope,[[.35,-.012,.088],[.37,-.054,.10],[.35,-.085,.113]],.003,9);
  mergeStatic(wallRack);

  // Real 3D worktable gameplay, not drawn UI replicas. Reusable meshes show
  // selected produce, prep cuts, iron wok contents, served dish and the physical jar seal.
  const interactionRoot=group(root),shelfFoods=group(interactionRoot),boardFoods=group(interactionRoot),wokFoods=group(interactionRoot),plateFoods=group(interactionRoot),grainShelf=group(interactionRoot),dragRoot=group(interactionRoot);
  interactionRoot.name='庖厨 · 可操作食材';
  const prepCenter=V(-1.16,.918,-.754),wokCenter=V(.50,1.00,-.868),plateCenter=V(-.47,.895,-.57),grainCenter=V(.90,.34,.87);
  const foodTemplates=new Map(),foodMaterials=[];
  const foodMat=(color,rough=.72)=>{const m=new THREE.MeshStandardMaterial({color,roughness:rough});mats.push(m);foodMaterials.push(m);return m};
  const eggTan=foodMat(0xd4b38a,.51),eggWhite=foodMat(0xe6dbc3,.49),yolk=foodMat(0xdfa43d,.60);
  const fruitOrange=foodMat(0xb47b32,.72),fruitPale=foodMat(0xd6bb86,.78),rootPurple=foodMat(0x8f5445,.77),rootFlesh=foodMat(0xdfbd8d,.76);
  const fishSkin=foodMat(0x879b92,.43),fishFin=foodMat(0x627c70,.68),fishEye=foodMat(0x252822,.4),mushCap=foodMat(0x907455,.8),grainIvory=foodMat(0xe4d2a7,.85);
  const mixLeaf=foodMat(0x6f8f45,.75),mixPale=foodMat(0xc3ce91,.79),virtualSeal=foodMat(0xa64332,.85);
  function template(id,cut=false){
    const key=id+'|'+(cut?'cut':'whole');if(foodTemplates.has(key))return foodTemplates.get(key);
    const g=new THREE.Group(),r=seeded(912+id.charCodeAt(0)*17+(cut?87:0));
    if(id==='rice'||id==='wheat'){
      if(!cut)bowl(g,celadon,0,0,0,.055,.023);
      for(let i=0;i<31;i++){const a=r()*Math.PI*2,rr=Math.sqrt(r())*.039;ellipsoid(g,grainIvory,.006,.004,.003,Math.cos(a)*rr,(cut?.004:.016)+r()*.008,Math.sin(a)*rr,8,0,r()*6,0);}
    }else if(id==='egg'){
      if(!cut)ellipsoid(g,eggTan,.031,.040,.029,0,.040,0,18,0,0,.16);
      else {ellipsoid(g,eggWhite,.030,.014,.024,0,.013,0,16);ellipsoid(g,yolk,.013,.013,.013,0,.022,0,12);}
    }else if(id==='bokchoy'||id==='cabbage'||id==='scallion'||id==='tea'){
      if(cut){for(let i=0;i<7;i++){const a=r()*6.28,rr=r()*.028;ellipsoid(g,i%2?mixLeaf:mixPale,.017,.006,.011,Math.cos(a)*rr,.008+r()*.005,Math.sin(a)*rr,10,0,a,0);}}
      else {for(let i=0;i<6;i++){const a=i*Math.PI/3;between(g,white,[0,.012,0],[Math.sin(a)*.023,.043,Math.cos(a)*.023],.004,.003,8);ellipsoid(g,i%2?mixLeaf:green,.017,.009,.027,Math.sin(a)*.030,.046+Math.sin(i)*.007,Math.cos(a)*.030,12,.22,a,.25);}}
    }else if(id==='bambooShoot'){
      for(let i=0;i<(cut?3:1);i++){const x=(i-1)*.023*(cut?1:0);const c=group(g,x,0,0);if(cut)ellipsoid(c,fruitPale,.019,.009,.016,0,.01,0,12,0,r()*6,0);else{lathe(c,fruitPale,[[0,0],[.029,0],[.027,.029],[.018,.065],[.008,.090],[0,.112]],0,0,0,18);for(let j=0;j<4;j++)torus(c,ochre,.025-j*.005,.0025,0,.020+j*.021,0,Math.PI/2,0,0,18);}}
    }else if(id==='lotusRoot'){
      for(let i=0;i<(cut?3:1);i++){const x=(i-1)*.028*(cut?1:0);const o=cylinder(g,fruitPale,.029,.029,cut?.012:.070,x,cut?.008:.034,0,24,0,0,cut?0:.35);if(cut)for(let j=0;j<6;j++){const a=j*Math.PI/3;cylinder(g,ochre,.0043,.0043,.0007,x+Math.cos(a)*.017,.015,Math.sin(a)*.017,8);}}
    }else if(id==='pumpkin'){
      if(cut){for(let i=0;i<5;i++)box(g,fruitOrange,.022,.018,.025,(i%3-1)*.023,.010,(Math.floor(i/3)-.5)*.030,.003,0,r(),0);}
      else {for(let i=0;i<7;i++){const a=i/7*6.28;ellipsoid(g,fruitOrange,.029,.035,.030,Math.cos(a)*.013,.035,Math.sin(a)*.013,12,0,a,0);}cylinder(g,green,.007,.009,.014,0,.073,0,10);}
    }else if(id==='mushroom'){
      for(let i=0;i<(cut?4:2);i++){let x=(i-(cut?1.5:.5))*.020;ellipsoid(g,fruitPale,.008,.018,.008,x,.018,0,10);ellipsoid(g,mushCap,.021,.013,.019,x,.034,0,12);}
    }else if(id==='sweetPotato'||id==='carrot'){
      for(let i=0;i<(cut?4:1);i++){const x=(i-1.5)*.023*(cut?1:0);ellipsoid(g,cut?rootFlesh:id==='carrot'?fruitOrange:rootPurple,cut?.016:.030,cut?.011:.026,cut?.015:.052,x,.027,0,14,0,.22,0);}
    }else if(id==='fish'){
      // Non-graphic whole fish or clean cooking portions.
      if(cut){for(let i=0;i<3;i++)ellipsoid(g,rootFlesh,.022,.008,.017,(i-1)*.029,.009,0,12,0,.18,0);}
      else{ellipsoid(g,fishSkin,.026,.023,.064,0,.025,0,18);ellipsoid(g,fishFin,.043,.010,.020,0,.024,-.065,14);ellipsoid(g,fishFin,.007,.026,.023,0,.040,.002,12);for(const x of [-.023,.023])ellipsoid(g,fishEye,.003,.004,.004,x,.030,.046,8);}
    }else ellipsoid(g,fruitPale,.030,.030,.030,0,.030,0,16);
    mergeStatic(g);g.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=true;}});foodTemplates.set(key,g);return g;
  }
  function cloneFood(parent,id,cut,x,y,z,scale=1,ry=0){
    const o=template(id,cut).clone(true);o.position.set(x,y,z);o.rotation.y=ry;o.scale.setScalar(scale);parent.add(o);return o;
  }
  // Ingredient slips are small real celadon/wood bowls along the front bench edge.
  const ingredientAnchors=[V(-1.50,.851,-.448),V(-1.23,.851,-.448),V(-.91,.851,-.448)];
  const inputBowlTemplate=new THREE.Group();bowl(inputBowlTemplate,cream,0,0,0,.065,.028);mergeStatic(inputBowlTemplate);
  const serveDish=group(interactionRoot); // the existing celadon bowl on the bench is the actual vessel
  const grainStool=group(interactionRoot,.90,0,.87);
  for(const x of[-.105,.105])for(const z of[-.105,.105])box(grainStool,wood,.038,.30,.038,x,.155,z,.004);
  box(grainStool,wood,.27,.045,.27,0,.314,0,.008);mergeStatic(grainStool);
  cloneFood(grainShelf,'rice',false,grainCenter.x,grainCenter.y,grainCenter.z,1.2);
  grainStool.visible=grainShelf.visible=false;
  const mixingSpoon=group(wokFoods);
  lathe(mixingSpoon,warm,[[0,0],[.027,.003],[.041,.015],[.044,.029],[.038,.026],[.029,.008],[0,.005]],0,0,0,20);
  between(mixingSpoon,wetWood,[0,.017,0],[0,.14,.19],.011,.008,10);
  mergeStatic(mixingSpoon);mixingSpoon.visible=false;
  const wokContents=group(wokFoods);
  const potLiquidMat=new THREE.MeshStandardMaterial({color:0x74654a,roughness:.24,transparent:true,opacity:.58,depthWrite:false});mats.push(potLiquidMat);
  const liquid=cylinder(wokFoods,potLiquidMat,.176,.176,.010,wokCenter.x,.873,wokCenter.z,32);liquid.visible=false;liquid.castShadow=false;
  const plateContents=group(plateFoods);
  let physicalActive=false,physicalStation='hearth',foodSignature='',activeRecipe=null,ingredientHits=[],boardFoodCount=0,stirAngle=0,chopPulse=0,dragKind='',dragIndex=-1;
  const baseKnifeY=cleaver.position.y,baseKnifeRot=cleaver.rotation.x;
  let modelStats={frames:0,idleSkips:0,farSkips:0,animated:0,rebuilds:0,rayTests:0};
  const planeScratch=new THREE.Vector3(),invRoot=new THREE.Matrix4(),localRay=new THREE.Ray(),hitLocal=new THREE.Vector3();
  const targetBox=(x,y,z,w,h,d)=>new THREE.Box3(V(x-w/2,y-h/2,z-d/2),V(x+w/2,y+h/2,z+d/2));
  const boardHit=targetBox(prepCenter.x,.903,prepCenter.z,.73,.18,.49),wokHit=targetBox(wokCenter.x,.957,wokCenter.z,.65,.29,.65),plateHit=targetBox(plateCenter.x,.91,plateCenter.z,.23,.17,.23);
  const fireHit=targetBox(.50,.37,-.423,.58,.56,.22),grainHit=targetBox(grainCenter.x,grainCenter.y+.05,grainCenter.z,.23,.16,.24);
  const jarHits=physicalJars.map(j=>targetBox(j.x,j.y+j.h*.48,j.z,j.r*2.12,j.h+.12,j.r*2.12));
  function fillFood(parent,recipe,loaded,cut,center,scale,spread,maxItems=10){
    const list=[];for(const i of recipe?.ingredients||[]){for(let n=0;n<Math.min(i.qty,loaded?.[i.id]??i.qty);n++)list.push(i.id);}
    const total=Math.min(maxItems,list.length);
    for(let i=0;i<total;i++){const angle=i*Math.PI*2/Math.max(1,total),r=total<=1?0:spread*(.70+.15*Math.sin(i*4));cloneFood(parent,list[i],cut,center.x+Math.cos(angle)*r,center.y,center.z+Math.sin(angle)*r,scale,angle);}
    return total;
  }
  function setPhysicalActive(value,station='hearth'){
    physicalActive=!!value;physicalStation=station;
    shelfFoods.visible=physicalActive&&station!=='jar';grainShelf.visible=grainStool.visible=physicalActive&&station==='jar';
    serveDish.visible=physicalActive&&station!=='jar';
    if(!physicalActive){dragRoot.clear();dragRoot.visible=false;for(const j of physicalJars)j.target=0;}
  }
  function refreshPhysical(snapshot){
    const cook=snapshot?.session,r=recipeMap.get(cook?.recipeId),phase=cook?.phase||'empty';
    const needed=r?.ingredients.reduce((n,i)=>n+i.qty*i.chop,0)||0,cutStage=!!cook?.cut&&(needed===0||cook.cut>=needed*.45);
    const signature=JSON.stringify([cook?.recipeId,phase,cook?.loaded,cutStage,cook?.grade,cook?.result?.itemId]);
    activeRecipe=r||null;
    if(signature===foodSignature)return;foodSignature=signature;modelStats.rebuilds++;
    shelfFoods.clear();boardFoods.clear();wokContents.clear();plateContents.clear();ingredientHits=[];boardFoodCount=0;
    shelfFoods.visible=physicalActive&&physicalStation!=='jar';mixingSpoon.visible=phase==='heat';liquid.visible=phase==='heat'||phase==='ready';
    if(r&&phase==='prep'){
      for(let i=0;i<r.ingredients.length;i++){
        const req=r.ingredients[i],anchor=ingredientAnchors[i]||ingredientAnchors[0],remaining=req.qty-(cook.loaded?.[req.id]||0);
        if(remaining<=0)continue;
        const spot=group(shelfFoods,anchor.x,anchor.y,anchor.z);spot.add(inputBowlTemplate.clone(true));
        cloneFood(spot,req.id,false,0,.025,0,.80,.43);
        ingredientHits.push({id:req.id,box:targetBox(anchor.x,anchor.y+.064,anchor.z,.158,.16,.145)});
      }
      const cutNeed=r.ingredients.reduce((n,i)=>n+i.qty*i.chop,0),cut=cook.cut>0&&(cutNeed===0||cook.cut>=cutNeed*.45);
      boardFoodCount=fillFood(boardFoods,r,Object.fromEntries(r.ingredients.map(i=>[i.id,cook.loaded?.[i.id]||0])),cut,prepCenter,cut?.82:1.12,.105);
    }
    if(r&&(phase==='heat'||phase==='ready')){fillFood(wokContents,r,null,true,V(0,.0,0),.88,.113);wokContents.position.set(wokCenter.x,.874,wokCenter.z);}
    if(r&&phase==='served'&&cook.result){fillFood(plateContents,r,null,true,V(plateCenter.x,plateCenter.y-.012,plateCenter.z),.68,.043);}
  }
  function localize(ray){root.updateWorldMatrix(true,false);invRoot.copy(root.matrixWorld).invert();return localRay.copy(ray).applyMatrix4(invRoot);}
  function hitTest(ray,mode='cook'){
    const local=localize(ray);modelStats.rayTests++;
    let candidates=[];
    if(mode==='jar'){candidates=jarHits.map((box,index)=>({action:'jar',index,box,priority:2}));candidates.push({action:'jarToken',box:grainHit,priority:3});}
    else{
      if(physicalActive)for(const hit of ingredientHits)candidates.push({action:'ingredient',id:hit.id,box:hit.box,priority:5});
      candidates.push({action:'board',box:boardHit,priority:3},{action:'wok',box:wokHit,priority:3},{action:'plate',box:plateHit,priority:3},{action:'fire',box:fireHit,priority:1});
    }
    let best=null;for(const c of candidates){const hit=local.intersectBox(c.box,hitLocal);if(!hit)continue;const dist=hit.distanceTo(local.origin);if(!best||dist<best.distance-.04||(Math.abs(dist-best.distance)<.04&&c.priority>best.priority))best={...c,distance:dist,point:hit.clone()};}return best;
  }
  function planePoint(ray,y=.96){const l=localize(ray);return l.intersectPlane(new THREE.Plane(V(0,1,0),-y),planeScratch)?.clone()||null;}
  function moveDrag(ray){if(!dragRoot.visible)return;const p=planePoint(ray,physicalStation==='jar'?.67:1.01);if(p)dragRoot.position.set(clamp(p.x,-1.75,1.8),p.y+.05,clamp(p.z,-1.45,1.3));}
  function beginDrag(type,id,ray){
    dragRoot.clear();dragRoot.visible=true;dragKind=type;dragIndex=Number(id)||0;
    if(type==='ingredient')cloneFood(dragRoot,id,false,0,0,0,1.35);
    else if(type==='jarToken')cloneFood(dragRoot,'rice',false,0,0,0,1.30);
    else if(type==='transfer'||type==='serve'){const b=inputBowlTemplate.clone(true);b.scale.setScalar(1.35);dragRoot.add(b);fillFood(dragRoot,activeRecipe,null,true,V(0,.032,0),.66,.055);}
    moveDrag(ray);
  }
  function endDrag(){dragRoot.visible=false;dragRoot.clear();dragKind='';dragIndex=-1;}
  function animateChop(){chopPulse=.24;}
  function animateStir(a){if(Number.isFinite(a))stirAngle=a;else stirAngle+=.42;}
  function setJarOpen(i,opened){const jar=physicalJars[i];if(!jar)return false;jar.target=opened?1:0;return true;}
  function jarOpened(i){return !!physicalJars[i]&&physicalJars[i].target>.5;}
  function getPhysicalHints(mode='cook',phase='prep'){
    root.updateWorldMatrix(true,false);const list=[];
    const add=(action,box,id=null,index=null)=>{const p=box.getCenter(new THREE.Vector3());p.y=box.max.y+.015;list.push({action,id,index,position:p.applyMatrix4(root.matrixWorld).toArray()})};
    if(mode==='jar'){add('jarToken',grainHit);jarHits.forEach((box,i)=>add('jar',box,null,i));}
    else if(phase==='prep'){for(const h of ingredientHits)add('ingredient',h.box,h.id);add('board',boardHit);add('wok',wokHit);}
    else if(phase==='heat'){add('wok',wokHit);add('fire',fireHit);}
    else if(phase==='ready'){add('wok',wokHit);add('plate',plateHit);}
    else if(phase==='served')add('plate',plateHit);
    return list;
  }
  function getPhysicalPose(mode='cook'){
    root.updateWorldMatrix(true,false);
    const p=mode==='jar'?V(1.03,1.37,1.54):V(-.30,2.06,1.65),t=mode==='jar'?V(1.27,.37,.45):V(-.38,.73,-.72);
    return {position:p.applyMatrix4(root.matrixWorld).toArray(),target:t.applyMatrix4(root.matrixWorld).toArray()};
  }
  root.updateMatrixWorld(true);
  const colliders=colliderSpecs.map(s=>new THREE.Box3(V(s.x-s.w/2,0,s.z-s.d/2),V(s.x+s.w/2,s.h,s.z+s.d/2)).applyMatrix4(root.matrixWorld));
  let state=null,t=0,visualHeat=0,lastVisualHeat=-1,visualAccum=0;
  live.visible=false;
  function setCookingState(snapshot){
    state=snapshot||null;const cook=state?.session||state?.cook;
    visualHeat=cook?.phase==='heat'?clamp(Number(cook.heat)||0):0;
    if(Math.abs(visualHeat-lastVisualHeat)>.002){
      lastVisualHeat=visualHeat;ember.emissiveIntensity=.035+visualHeat*.7;
      live.visible=visualHeat>.19;for(const o of flames)o.visible=visualHeat>.23;for(const {sp}of puffs)sp.visible=visualHeat>.19;
    }
    refreshPhysical(state);
  }
  function update(dt=.016,env={},camera=null){
    modelStats.frames++;dt=clamp(Number(dt)||0,0,.175);t+=dt;
    const inRange=!camera||root.position.distanceToSquared(camera.position)<11**2;
    if(!inRange){if(live.visible)live.visible=false;modelStats.farSkips++;return;}
    const jarMoving=physicalJars.some(j=>Math.abs(j.target-j.open)>.012);
    if(visualHeat<=.19&&!jarMoving&&chopPulse<=0&&!physicalActive){modelStats.idleSkips++;return;}
    visualAccum+=dt;if(visualAccum<1/26)return;const step=visualAccum;visualAccum=0;modelStats.animated++;
    if(visualHeat>.19){
      live.visible=true;ember.emissiveIntensity=.035+visualHeat*(.7+.15*Math.sin(t*9.2));
      for(let i=0;i<flames.length;i++){const o=flames[i];if(!o.visible)continue;const f=.65+.32*Math.sin(t*11+i*1.7);o.scale.y=(.06+visualHeat*.08)*f;o.scale.x=.022+visualHeat*.012;}
      for(const {sp,phase,off}of puffs){if(!sp.visible)continue;const u=(t*.36+phase)%1;sp.position.set(-.31+.09*Math.sin(off+u*3)*u,1.008+u*.43,-.018+.09*Math.cos(off)*u);sp.scale.setScalar(.09+u*.29);sp.material.opacity=visualHeat*.31*Math.sin(Math.PI*u);}
    }
    if(chopPulse>0){chopPulse=Math.max(0,chopPulse-step);const q=chopPulse/.24;cleaver.position.y=baseKnifeY+Math.sin(q*Math.PI)*.10;cleaver.rotation.x=baseKnifeRot+Math.sin(q*Math.PI)*-.26;}else if(Math.abs(cleaver.position.y-baseKnifeY)>.001){cleaver.position.y=baseKnifeY;cleaver.rotation.x=baseKnifeRot;}
    if(mixingSpoon.visible){mixingSpoon.position.set(wokCenter.x+Math.cos(stirAngle)*.09,.883,wokCenter.z+Math.sin(stirAngle)*.09);mixingSpoon.rotation.y=-stirAngle+Math.PI/2;wokContents.rotation.y=stirAngle*.65;}
    for(const j of physicalJars){if(Math.abs(j.target-j.open)>.002){j.open=THREE.MathUtils.damp(j.open,j.target,10,step);if(Math.abs(j.target-j.open)<.008)j.open=j.target;j.lid.position.y=j.baseY+j.open*.085;j.lid.position.x=j.open*j.r*.38;j.lid.rotation.z=j.open*-.76;}}
  }
  return {root,group:root,colliders,stations,update,setCookingState,ready:Promise.all(assetLoads),
    physical:{setActive:setPhysicalActive,hitTest,planePoint,beginDrag,moveDrag,endDrag,animateChop,animateStir,setJarOpen,jarOpened,getPose:getPhysicalPose,getHints:getPhysicalHints,getDiagnostics:()=>({...modelStats,boardFoodCount,visible:physicalActive,ingredientTargets:ingredientHits.length,jarOpen:physicalJars.map(j=>j.open),wokContents:wokContents.children.length,plated:plateContents.children.length})},
    dispose(){disposed=true;root.removeFromParent();const seen=new Set();root.traverse(o=>{if(o.isMesh&&!seen.has(o.geometry)){seen.add(o.geometry);o.geometry.dispose();}});for(const t of foodTemplates.values())t.traverse(o=>{if(o.isMesh&&!seen.has(o.geometry)){seen.add(o.geometry);o.geometry.dispose();}});for(const m of mats)m.dispose();for(const tex of textures)tex.dispose();}};

}

/* ---------- Game rules: pure, deterministic, shared-inventory friendly ---------- */
export const KITCHEN_ITEMS=Object.freeze({
  rice:{name:'稻米',aliases:['rice','paddy','grain','稻米','稻谷','大米']},
  egg:{name:'鸡蛋',aliases:['egg','eggs','chickenEgg','chicken_egg','鸡蛋']},
  bokchoy:{name:'青菜',aliases:['bokchoy','bokChoy','bok_choy','greens','qingcai','qingCai','vegetable','青菜','小白菜']},
  cabbage:{name:'白菜',aliases:['cabbage','chinese_cabbage','白菜','大白菜']},
  bambooShoot:{name:'春笋',aliases:['bambooShoot','bamboo_shoot','bamboo','bamboo_shoots','竹笋','春笋']},
  lotusRoot:{name:'莲藕',aliases:['lotusRoot','lotus_root','lotus','藕','莲藕']},
  pumpkin:{name:'南瓜',aliases:['pumpkin','squash','南瓜']},
  mushroom:{name:'鲜菇',aliases:['mushroom','mushrooms','fungus','鲜菇','蘑菇']},
  sweetPotato:{name:'番薯',aliases:['sweetPotato','sweet_potato','sweetpotato','sweet-potato','potato','红薯','番薯']},
  wheat:{name:'小麦',aliases:['wheat','flour','麦','小麦']},
  scallion:{name:'小葱',aliases:['scallion','springOnion','green_onion','onion','葱','小葱']},
  carrot:{name:'胡萝卜',aliases:['carrot','radish','萝卜','胡萝卜']},
  fish:{name:'河鱼',aliases:['fish','carp','crucian','riverFish','鱼','河鱼']},
  tofu:{name:'豆腐',aliases:['tofu','soybean','soy','bean','豆腐','黄豆']},
  tea:{name:'新茶',aliases:['tea','teaLeaf','tea_leaf','茶叶','茶']},
});
const ing=(id,qty,chop=0)=>({id,qty,chop});
export const COOK_RECIPES=Object.freeze([
  {id:'cai-dan-tang',name:'青菜蛋汤',season:['spring','summer','autumn','winter'],ingredients:[ing('bokchoy',2,2),ing('egg',1,0)],time:13,heat:[.33,.61],stir:2,output:'meal-greens-egg',effects:{energy:20,mood:4},description:'青菜清嫩，蛋花暖汤，四季案头常备。'},
  {id:'sun-fan',name:'春笋炊饭',season:['spring'],ingredients:[ing('rice',2),ing('bambooShoot',1,5)],time:17,heat:[.31,.58],stir:2,output:'meal-bamboo-rice',effects:{energy:32,mood:7},description:'新笋与稻米，春日鲜味入饭。'},
  {id:'ou-zhou',name:'莲藕粥',season:['summer','autumn'],ingredients:[ing('rice',1),ing('lotusRoot',2,3)],time:16,heat:[.27,.52],stir:3,output:'meal-lotus-porridge',effects:{energy:24,mood:6},description:'池塘新藕，温润清香。'},
  {id:'nan-gua-fan',name:'南瓜焖饭',season:['autumn'],ingredients:[ing('rice',1),ing('pumpkin',2,3)],time:16,heat:[.36,.62],stir:2,output:'meal-pumpkin-rice',effects:{energy:30,mood:8},description:'秋收的金黄落在一碗软糯稻米里。'},
  {id:'jun-cai-geng',name:'菌菇菜羹',season:['autumn','winter'],ingredients:[ing('mushroom',2,2),ing('cabbage',1,3)],time:15,heat:[.30,.54],stir:3,output:'meal-mushroom-soup',effects:{energy:25,mood:7,warmth:8},description:'鲜菇松软，菜羹温热。'},
  {id:'shu-fan',name:'番薯饭',season:['autumn','winter'],ingredients:[ing('rice',1),ing('sweetPotato',2,3)],time:17,heat:[.36,.60],stir:2,output:'meal-sweetpotato-rice',effects:{energy:34,mood:6,warmth:7},description:'田间秋实，冬时一碗暖饭。'},
  {id:'cong-mian',name:'葱油拌面',season:['spring','summer','autumn','winter'],ingredients:[ing('wheat',2,0),ing('scallion',1,4)],time:13,heat:[.40,.67],stir:4,output:'meal-scallion-noodles',effects:{energy:28,mood:5},description:'青葱一束，拌匀便是寻常江南滋味。'},
  {id:'yu-tang',name:'江南鱼汤',season:['spring','summer','autumn','winter'],ingredients:[ing('fish',1,2),ing('bokchoy',1,2)],time:16,heat:[.32,.57],stir:2,output:'meal-riverfish-soup',effects:{energy:32,mood:6,warmth:6},description:'河鲜与时蔬，清鲜的家常汤。'},
  {id:'qing-cai',name:'清炒时蔬',season:['spring','summer','autumn','winter'],ingredients:[ing('bokchoy',2,3)],time:11,heat:[.46,.70],stir:4,output:'meal-seasonal-greens',effects:{energy:15,mood:5},description:'地里摘来的鲜嫩青菜。'},
  {id:'dan-fan',name:'蛋香米饭',season:['spring','summer','autumn','winter'],ingredients:[ing('rice',1),ing('egg',1)],time:11,heat:[.40,.66],stir:4,output:'meal-egg-rice',effects:{energy:23,mood:4},description:'一碗温暖稻米和鸡蛋。'},
  {id:'bo-cai-fan',name:'田园菜饭',season:['spring','summer','autumn','winter'],ingredients:[ing('rice',1),ing('carrot',1,3)],time:15,heat:[.35,.61],stir:3,output:'meal-garden-rice',effects:{energy:24,mood:6},description:'新收的蔬菜配温软稻米。'}
]);
const recipeMap=new Map(COOK_RECIPES.map(r=>[r.id,r]));
const SEASON_LABEL={spring:'春日',summer:'盛夏',autumn:'清秋',winter:'寒冬'};
const defInv={rice:10,egg:5,bokchoy:8,cabbage:5,bambooShoot:3,lotusRoot:3,pumpkin:3,mushroom:4,sweetPotato:4,wheat:6,scallion:3,carrot:3,fish:2,tofu:2,tea:2};
const newSession=r=>({recipeId:r.id,phase:'prep',loaded:{},cut:0,heat:0,progress:0,scorch:0,stirred:0,elapsed:0,season:'spring',grade:null});
const blankJar=()=>({state:'empty',startDay:0,readyDay:0,season:'spring',name:''});
const isObject=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
function inventoryObject(state){return state?.inventory instanceof Map?Object.fromEntries(state.inventory):isObject(state?.inventory)?state.inventory:{};}
const numberQty=n=>Math.max(0,Math.floor(Number(typeof n==='object'?(n?.qty??n?.quantity??n?.amount):n)||0));
function itemIds(id,inv,itemAliases){
  // Canonical crops remain distinct where the shared inventory explicitly has them.
  // Aliases only adapt alternate schema names; never silently add bok choy to cabbage.
  if(Object.prototype.hasOwnProperty.call(inv,id))return [id];
  const aliases=itemAliases[id]??KITCHEN_ITEMS[id]?.aliases??[id];
  return [...new Set(Array.isArray(aliases)?aliases:[aliases])].filter(k=>Object.prototype.hasOwnProperty.call(inv,k));
}
function normalizeSeason(v){return Object.keys(SEASON_LABEL).includes(v)?v:'spring';}
/**
 * createCookingGame is headless (no DOM and no WebGL needed); the UI below wraps it.
 * getState() => {day (monotone game-day index), season, inventory:{id:quantity}}.
 * consume({existingItemIds:counts}) must atomically modify the shared inventory and return
 * true. add({id:qty}, meta) returns true/undefined on success, false on rejection.
 * No item is debited until it physically enters the pot / a virtual jar is sealed.
 */
export function createCookingGame(options={}){
  const aliases=options.itemAliases||{};
  let fallback={day:1,season:'spring',inventory:{...defInv},energy:62,mood:55};
  const supplied=typeof options.getState==='function';
  const getState=()=>supplied?(options.getState()||{}):fallback;
  const read=()=>inventoryObject(getState());
  const clock=()=>options.getClock?.()||getState();
  const season=()=>normalizeSeason(clock().season);
  const day=()=>Math.max(0,Math.floor(Number(clock().day)||0));
  const consume=typeof options.consume==='function'?options.consume:(costs=>{
    if(supplied)return false;
    for(const [id,n] of Object.entries(costs))if(numberQty(fallback.inventory[id])<n)return false;
    for(const [id,n] of Object.entries(costs))fallback.inventory[id]=numberQty(fallback.inventory[id])-n;
    return true;
  });
  const add=typeof options.add==='function'?options.add:((items)=>{
    if(supplied)return false;
    for(const [id,n] of Object.entries(items))fallback.inventory[id]=numberQty(fallback.inventory[id])+n;return true;
  });
  const canAdvance=!supplied; // integrated V4 calendar follows real Beijing days only
  const advancement=typeof options.advanceDays==='function'?options.advanceDays:(n=>{if(!supplied){fallback.day+=n;return true;}return false;});
  let state={version:1,session:null,jars:[blankJar(),blankJar(),blankJar()],stats:{dishes:0,brews:0},revision:0};
  let message='择一味当季食事，将食材拖上案板。',onChange=options.onChange;
  let busy=false;
  const out=(ok,msg,event)=>{message=msg||message;if(event)try{options.onEvent?.({...event,message});}catch(e){console.warn('灶间事件',e);}return {ok,message};};
  function changed(event){state.revision++;try{onChange?.(getSnapshot(),event);}catch(e){console.warn('灶间保存回调',e);}}
  function getSnapshot(){return deep(state);}
  function inventoryCount(id,inv=read()){return itemIds(id,inv,aliases).reduce((n,k)=>n+numberQty(inv[k]),0);}
  function costsFor(ingredients){
    const inv=read(),cost={},remaining=Object.fromEntries(Object.entries(inv).map(([k,n])=>[k,numberQty(n)]));
    for(const req of ingredients){
      let n=req.qty;
      for(const id of itemIds(req.id,inv,aliases)){
        const k=Math.min(n,remaining[id]||0);if(k){cost[id]=(cost[id]||0)+k;remaining[id]-=k;n-=k;}if(n===0)break;
      }
      if(n)return null;
    }return cost;
  }
  function getRecipes(){
    const s=season();return COOK_RECIPES.map(r=>({...r,inSeason:r.season.includes(s),available:!!costsFor(r.ingredients),missing:r.ingredients.filter(i=>inventoryCount(i.id)<i.qty).map(i=>({id:i.id,have:inventoryCount(i.id),need:i.qty}))}))
      .sort((a,b)=>Number(b.available)-Number(a.available)||Number(b.inSeason)-Number(a.inSeason));
  }
  const recipe=()=>recipeMap.get(state.session?.recipeId)||null;
  const cutNeed=()=>recipe()?.ingredients.reduce((n,i)=>n+i.qty*i.chop,0)||0;
  const loadedAll=()=>!!state.session&&!!recipe()&&recipe().ingredients.every(i=>(state.session.loaded[i.id]||0)>=i.qty);
  const prepared=()=>loadedAll()&&state.session.cut>=cutNeed();
  function chooseRecipe(id){
    if(busy)return out(false,'请稍候。');
    const r=recipeMap.get(String(id));if(!r)return out(false,'这页食谱还未收录。');
    if(state.session&&['heat','ready'].includes(state.session.phase))return out(false,'灶上这道菜尚未盛出。');
    state.session=newSession(r);state.session.season=season();changed({type:'recipe',id:r.id});
    return out(true,'择取食材，拖至案板。');
  }
  function addIngredient(id,target='board'){
    if(busy||state.session?.phase!=='prep')return out(false,'先在菜谱中选一道菜。');
    const r=recipe(),req=r.ingredients.find(i=>i.id===id);if(!req)return out(false,'这道菜不需要此食材。');
    const count=state.session.loaded[id]||0;
    if(count>=req.qty)return out(false,KITCHEN_ITEMS[id].name+'已经够了。');
    if(count>=inventoryCount(id))return out(false,'收成不足：'+KITCHEN_ITEMS[id].name+'。');
    if(target==='pot'&&req.chop>0)return out(false,'先放上案板切配，再将食材送入锅中。');
    state.session.loaded[id]=count+1;
    changed({type:'ingredient',id});
    return out(true,loadedAll()?(cutNeed()>state.session.cut?'食材齐备，轻轻切配。':'食材齐备，将案板上的食盘拖至灶上。'):'已取 '+KITCHEN_ITEMS[id].name+'。');
  }
  function removeIngredient(id){
    if(state.session?.phase!=='prep'||!state.session.loaded[id])return out(false,'案板上没有此食材。');
    state.session.loaded[id]--;state.session.cut=0;
    changed({type:'remove-ingredient',id});return out(true,'食材放回粮架。');
  }
  function chop(strokes=1){
    if(state.session?.phase!=='prep'||!loadedAll())return out(false,'食材备齐以后才可切配。');
    const need=cutNeed();if(need===0)return out(false,'这道菜无需切配。');
    if(state.session.cut>=need)return out(false,'切配已好，送入灶锅吧。');
    state.session.cut=Math.min(need,state.session.cut+Math.max(1,Math.min(5,Math.floor(Number(strokes)||1))));
    changed({type:'chop'});
    return out(true,state.session.cut>=need?'切配完成。把食盘拖入锅内。':'笃、笃，切配 '+state.session.cut+'/'+need+'。');
  }
  function startCooking(){
    if(busy||state.session?.phase!=='prep')return out(false,'灶台尚未备好。');
    if(!prepared())return out(false,loadedAll()?'还有食材未切好。':'先取齐食材。');
    const costs=costsFor(recipe().ingredients);
    if(!costs)return out(false,'粮架存量有变，先补齐收成。');
    busy=true;let ok=false;
    try{ok=consume(costs)===true;}catch{}finally{busy=false;}
    if(!ok)return out(false,'食材未能取出，请查看储物。');
    const r=recipe(),s=state.session;s.phase='heat';s.heat=(r.heat[0]+r.heat[1])/2;s.progress=0;s.scorch=0;s.stirred=0;s.elapsed=0;
    changed({type:'cook-start',id:r.id,costs});return out(true,'食材入锅。调好火候，沿锅内画圈翻动。',{type:'cook-start',id:r.id,costs});
  }
  function setHeat(v){
    if(state.session?.phase!=='heat')return out(false,'食材入锅后可调整火候。');
    const x=Number(v);if(!Number.isFinite(x))return out(false,'火候不变。');
    const level=clamp(x);if(Math.abs(level-state.session.heat)>.005){state.session.heat=level;changed({type:'heat'});}
    return out(true,state.session.heat<.12?'暂收灶火，慢慢来。':state.session.heat>.82?'火力偏旺，多留心翻动。':'火候已调。');
  }
  function stir(amount=1){
    if(state.session?.phase!=='heat')return out(false,'锅中尚无在烹食物。');
    const s=state.session,n=clamp(Number(amount)||0,.05,2);
    s.stirred=Math.min(28,s.stirred+n);s.scorch=Math.max(0,s.scorch-n*.065);
    return out(true,'锅中食材徐徐翻动。');
  }
  function advanceCook(dt){
    if(state.session?.phase!=='heat')return false;
    dt=clamp(Number(dt)||0,0,2);if(!dt)return false;
    const s=state.session,r=recipe(),h=s.heat, lo=r.heat[0],hi=r.heat[1];
    if(h>.08){
      const rate=h<lo?.38+(h/lo)*.45:h<=hi?1.02:1.08+(h-hi)*.70;
      s.progress=clamp(s.progress+dt*rate/r.time);
      s.elapsed+=dt;
      if(h>hi+.07)s.scorch=clamp(s.scorch+dt*(h-hi-.05)*.18);
      else s.scorch=clamp(s.scorch-dt*.008);
    }
    if(s.scorch>.97){
      s.phase='ready';s.grade='焦了';s.heat=0;changed({type:'overcook',id:r.id});message='火气太旺，菜有些焦。仍可盛入碗中。';return true;
    }
    if(s.progress>=1){
      const q=(s.scorch<.16?1:s.scorch<.40?.72:.3)*Math.min(1,(.2+s.stirred)/(r.stir+.2));
      s.grade=q>.83?'上佳':q>.48?'可口':s.scorch>.5?'略焦':'家常';
      s.phase='ready';s.heat=0;changed({type:'cook-ready',id:r.id,grade:s.grade});message='菜已熟，趁热盛入碗吧。';return true;
    }
    return true;
  }
  function serve(){
    if(busy||state.session?.phase!=='ready')return out(false,'菜还未熟。');
    const s=state.session,r=recipe(),mult=s.grade==='上佳'?1.16:s.grade==='焦了'?.40:s.grade==='略焦'?.68:1;
    const seasonal=r.season.includes(s.season)&&r.season.length<4?1.10:1;
    const effects=Object.fromEntries(Object.entries(r.effects).map(([k,n])=>[k,Math.max(0,Math.round(n*mult*seasonal))]));
    const itemId=options.outputIds?.[r.output]||r.output,meta={type:'meal',recipeId:r.id,name:r.name,grade:s.grade,effects,season:s.season};
    busy=true;let ok=false;try{ok=add({[itemId]:1},meta)!==false;}catch{}finally{busy=false;}
    if(!ok)return out(false,'食盒未能收下，稍后再试。');
    s.phase='served';s.result={itemId,...meta};state.stats.dishes++;
    changed({...meta,type:'meal-made',itemId});return out(true,r.name+' · '+s.grade+'，已收入食盒。',{...meta,type:'meal-made',itemId});
  }
  function eatLast(){
    const s=state.session;if(busy||s?.phase!=='served'||!s.result)return out(false,'食盒里尚无这份菜。');
    const hasEffectHandler=typeof options.applyEffects==='function'||!supplied||typeof options.onEvent==='function';
    if(!hasEffectHandler)return out(false,'请在总食盒中享用。');
    const id=s.result.itemId;if(numberQty(read()[id])<1)return out(false,'这份菜已被取用。');
    busy=true;let ok=false;try{ok=consume({[id]:1})===true;}catch{}finally{busy=false;}
    if(!ok)return out(false,'这碗菜暂未能取用。');
    const fx=s.result.effects;
    if(!supplied){fallback.energy=Math.min(100,fallback.energy+(fx.energy||0));fallback.mood=Math.min(100,fallback.mood+(fx.mood||0));}
    try{options.applyEffects?.(fx,s.result);}catch(e){console.warn('食事效果回调',e);}
    s.result=null;changed({type:'meal-eaten',id,effects:fx});
    return out(true,'一餐温饱。体力 +'+(fx.energy||0)+'，心情 +'+(fx.mood||0)+'。',{type:'meal-eaten',itemId:id,effects:fx});
  }
  function resetPrep(){
    if(state.session&&['heat','ready'].includes(state.session.phase))return out(false,'先完成灶上的菜。');
    state.session=null;changed({type:'reset'});return out(true,'案面已清净。');
  }
  // Fictional hidden valley brewing: arbitrary inventory points and calendar progress.
  // These are game-only operations (no actual fermentation ingredients/conditions recipe).
  const jarCost=options.jarCost||[{id:'rice',qty:2}];
  function syncJars(){
    let n=0;
    const d=state.jars.some(j=>j.state==='sealed')?day():-1;for(const j of state.jars)if(j.state==='sealed'&&d>=j.readyDay){j.state='ready';n++;}
    if(n){changed({type:'jar-ready',count:n});message='酒札已满历日，可收取陶坛里的游戏物品。';}
    return n;
  }
  function sealJar(index){
    syncJars();const j=state.jars[index];
    if(busy||!j||j.state!=='empty')return out(false,'这只陶坛正在占用。');
    const costs=costsFor(jarCost);
    if(!costs)return out(false,'游戏谷物点数不足，收获后再来。');
    busy=true;let ok=false;try{ok=consume(costs)===true;}catch{}finally{busy=false;}
    if(!ok)return out(false,'谷物点数未能扣除。');
    const s=season(),names={spring:'春风酒札',summer:'荷风酒札',autumn:'桂月酒札',winter:'雪夜酒札'};
    Object.assign(j,{state:'sealed',startDay:day(),readyDay:day()+3,season:s,name:names[s]});
    changed({type:'jar-sealed',index,costs});return out(true,'酒札已封。按北京时间自然历日，三日后可收取。',{type:'jar-sealed',index});
  }
  function collectJar(index){
    syncJars();const j=state.jars[index];
    if(busy||!j||j.state!=='ready')return out(false,'未到北京时间自然换日后的历日，坛中酒札仍在等待。');
    const id=options.outputIds?.riceWine||'riceWine',meta={type:'virtual-brew',name:j.name,season:j.season};
    busy=true;let ok=false;try{ok=add({[id]:1},meta)!==false;}catch{}finally{busy=false;}
    if(!ok)return out(false,'储物架暂未能收下。');
    state.jars[index]=blankJar();state.stats.brews++;changed({type:'jar-collected',index,itemId:id});
    return out(true,meta.name+'，已收入储物，可作为节日陈设。',{...meta,type:'jar-collected',itemId:id});
  }
  async function nextDay(){
    if(!canAdvance){options.syncCalendar?.();syncJars();return out(false,'按北京时间自然换日，明日继续。');}
    const before=day();let ok=false;try{ok=await advancement(1)!==false;}catch{};
    if(!ok)return out(false,'今日未能翻页。');
    syncJars();return out(day()>before,'日历已翻页。');
  }
  function loadSnapshot(snapshot){
    if(!isObject(snapshot))return false;
    let s=null;
    const old=snapshot.session,r=recipeMap.get(old?.recipeId);
    if(r&&['prep','heat','ready','served'].includes(old.phase)){
      s=newSession(r);s.phase=old.phase;
      for(const i of r.ingredients)s.loaded[i.id]=clamp(Math.floor(Number(old.loaded?.[i.id])||0),0,i.qty);
      s.cut=clamp(Math.floor(Number(old.cut)||0),0,r.ingredients.reduce((a,i)=>a+i.qty*i.chop,0));
      for(const k of ['heat','progress','scorch'])s[k]=clamp(Number(old[k])||0);
      s.stirred=clamp(Number(old.stirred)||0,0,28);s.elapsed=clamp(Number(old.elapsed)||0,0,3600);s.season=normalizeSeason(old.season);
      s.grade=['上佳','可口','家常','略焦','焦了'].includes(old.grade)?old.grade:null;
      if(old.phase==='served'&&isObject(old.result)&&typeof old.result.itemId==='string'&&old.result.itemId.length<100){
        s.result={itemId:old.result.itemId,name:r.name,recipeId:r.id,grade:s.grade,effects:Object.fromEntries(Object.keys(r.effects).map(k=>[k,clamp(Number(old.result.effects?.[k])||0,0,100)])),type:'meal'};
      }
    }
    state={version:1,session:s,jars:[0,1,2].map(i=>{
      const j=snapshot.jars?.[i];if(!j||!['sealed','ready'].includes(j.state))return blankJar();
      const start=Math.max(0,Math.floor(Number(j.startDay)||0));const finish=Math.max(start,Math.floor(Number(j.readyDay)||start+3));return {state:j.state,startDay:start,readyDay:finish,season:normalizeSeason(j.season),name:String(j.name||'酒札').slice(0,22)};
    }),stats:{dishes:Math.max(0,Math.floor(Number(snapshot.stats?.dishes)||0)),brews:Math.max(0,Math.floor(Number(snapshot.stats?.brews)||0))},revision:Math.max(0,Math.floor(Number(snapshot.revision)||0))};
    syncJars();return true;
  }
  function view(){
    const r=recipe(),s=state.session,c=clock(),inv=read();
    return {snapshot:getSnapshot(),season:normalizeSeason(c.season),day:Math.max(0,Math.floor(c.day||0)),date:c.date||null,message,recipe:r,current:s?deep(s):null,cutNeed:cutNeed(),loadedAll:loadedAll(),prepared:prepared(),inventory:Object.fromEntries(Object.keys(KITCHEN_ITEMS).map(k=>[k,inventoryCount(k,inv)])),jarCost:deep(jarCost),jarCanSeal:!!costsFor(jarCost),canAdvance};
  }
  return {getSnapshot,loadSnapshot,getRecipes,view,liveView:()=>({current:state.session?{phase:state.session.phase,heat:state.session.heat,progress:state.session.progress,scorch:state.session.scorch,stirred:state.session.stirred}:null,recipe:recipe()}),chooseRecipe,addIngredient,removeIngredient,chop,startCooking,setHeat,stir,advanceCook,serve,eatLast,resetPrep,sealJar,collectJar,syncJars,nextDay,inventoryCount,
    getState:()=>deep(getState()),canAdvance,
    // A coordinator may persist any in-progress actions at a save point.
    flush(){changed({type:'flush'});return getSnapshot();}};
}

/* ---------- Tactile ink-and-wood kitchen interface ---------- */
function icon(id){
  const open='<svg class="fxk-ingredient-art" viewBox="0 0 72 72" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">';
  const paths={
    rice:'<ellipse cx="36" cy="52" rx="27" ry="8" fill="#8f7956" opacity=".22"/><path d="M11 34 Q36 22 61 34 L55 53 Q36 64 17 53Z" fill="#a4a778" stroke="#6c7959" stroke-width="2"/><ellipse cx="36" cy="34" rx="25" ry="12" fill="#e8dcc0" stroke="#9eae89" stroke-width="2"/><g fill="#faf0cf" stroke="#c7b28b" stroke-width=".8"><ellipse cx="23" cy="31" rx="4" ry="2" transform="rotate(-30 23 31)"/><ellipse cx="35" cy="27" rx="5" ry="2"/><ellipse cx="44" cy="32" rx="4" ry="2" transform="rotate(22 44 32)"/><ellipse cx="31" cy="37" rx="4" ry="2"/><ellipse cx="49" cy="39" rx="4" ry="2"/><ellipse cx="17" cy="36" rx="4" ry="2"/></g>',
    egg:'<ellipse cx="37" cy="57" rx="23" ry="6" fill="#8f7956" opacity=".2"/><path d="M18 52 C5 41 20 13 32 14 C43 14 53 43 41 53C34 59 24 59 18 52Z" fill="#d9aa76" stroke="#a4774d" stroke-width="1.4"/><path d="M35 53C25 37 43 8 52 19C60 28 69 49 58 55C49 60 40 59 35 53Z" fill="#e8d1ac" stroke="#ac946e" stroke-width="1.2"/><path d="M27 21Q19 36 23 40" fill="none" stroke="#ffe8bf" stroke-width="3" opacity=".6"/>',
    bokchoy:'<ellipse cx="37" cy="58" rx="25" ry="5" fill="#8f7956" opacity=".17"/><path d="M32 56C13 36 1 19 15 12C27 8 35 38 38 55" fill="#587942" stroke="#3d5835" stroke-width="1.4"/><path d="M36 56C32 39 19 14 33 6C50 1 45 38 42 56" fill="#799c52" stroke="#4c713f" stroke-width="1.5"/><path d="M40 56C47 29 49 12 61 15C76 20 53 47 47 56" fill="#4b7047" stroke="#35583a" stroke-width="1.4"/><path d="M14 20Q29 40 35 57M33 12Q36 39 39 57M59 22Q47 43 44 57" fill="none" stroke="#d0d4a3" stroke-width="4" stroke-linecap="round"/><path d="M29 51Q39 57 48 53L44 61H33Z" fill="#e0d8b5"/>',
    cabbage:'<ellipse cx="36" cy="57" rx="25" ry="7" fill="#8f7956" opacity=".18"/><path d="M14 49Q4 30 16 19Q28 5 40 12Q58 6 64 28Q70 48 54 57Q30 66 14 49Z" fill="#86a16a" stroke="#587745" stroke-width="1.5"/><path d="M18 22Q29 28 33 53M42 17Q33 29 35 55M58 25Q45 33 42 53M12 36Q27 35 31 53M62 41Q51 39 45 55" fill="none" stroke="#c5cfa6" stroke-width="2.8"/><path d="M24 17Q35 25 36 43Q39 22 50 18" fill="none" stroke="#50733d" stroke-width="1.3"/>',
    bambooShoot:'<ellipse cx="35" cy="60" rx="27" ry="6" fill="#8f7956" opacity=".2"/><path d="M10 57Q18 30 32 7Q46 29 55 58Q33 67 10 57Z" fill="#b99455" stroke="#78613b" stroke-width="1.5"/><path d="M18 51L42 18M13 59L49 39M24 35L51 54" stroke="#ead4a3" stroke-width="3.5" fill="none"/><path d="M45 56Q48 38 57 24Q64 37 68 57Q56 62 45 56Z" fill="#d6b47e" stroke="#947248" stroke-width="1.3"/><path d="M49 48L62 34M47 56L65 45" stroke="#806b46" stroke-width="2"/>',
    lotusRoot:'<ellipse cx="37" cy="58" rx="27" ry="6" fill="#8f7956" opacity=".19"/><ellipse cx="23" cy="36" rx="17" ry="23" transform="rotate(-22 23 36)" fill="#ceb08a" stroke="#967656" stroke-width="1.4"/><ellipse cx="43" cy="41" rx="23" ry="19" fill="#eee0b9" stroke="#ae8c61" stroke-width="2"/><g fill="#b28c69" stroke="#c5a77c"><ellipse cx="43" cy="27" rx="4" ry="4"/><ellipse cx="55" cy="32" rx="4" ry="4"/><ellipse cx="57" cy="44" rx="4" ry="4"/><ellipse cx="45" cy="52" rx="4" ry="4"/><ellipse cx="33" cy="49" rx="4" ry="4"/><ellipse cx="30" cy="38" rx="4" ry="4"/><ellipse cx="42" cy="40" rx="3" ry="3"/></g>',
    pumpkin:'<ellipse cx="35" cy="58" rx="29" ry="6" fill="#8f7956" opacity=".2"/><path d="M35 21Q31 12 39 9L42 15L40 24" fill="#68805a" stroke="#53673e" stroke-width="2"/><g fill="#cb8a40" stroke="#a56d30" stroke-width="1.4"><ellipse cx="35" cy="39" rx="28" ry="21"/><ellipse cx="21" cy="39" rx="14" ry="21" fill="#dca550"/><ellipse cx="49" cy="39" rx="14" ry="21" fill="#db9d43"/><ellipse cx="35" cy="39" rx="13" ry="22" fill="#e6ae59"/></g>',
    mushroom:'<ellipse cx="36" cy="60" rx="24" ry="5" fill="#8f7956" opacity=".2"/><path d="M21 36L18 57Q28 63 36 56L32 34" fill="#ded0b1" stroke="#a28d6a" stroke-width="1.5"/><path d="M7 35Q7 17 25 12Q46 13 50 36Q28 43 7 35Z" fill="#a57a4e" stroke="#725336" stroke-width="1.6"/><path d="M40 43L39 58Q47 63 54 57L52 41" fill="#e7d9bd" stroke="#9c8462"/><path d="M32 43Q37 24 51 25Q64 27 68 44Q52 49 32 43Z" fill="#b88b5c" stroke="#79583b" stroke-width="1.5"/><path d="M15 28Q27 21 42 28M40 37Q51 31 60 37" stroke="#e1c39b" stroke-width="2" fill="none"/>',
    sweetPotato:'<ellipse cx="38" cy="57" rx="28" ry="6" fill="#8f7956" opacity=".2"/><path d="M10 49Q7 34 23 25Q46 11 58 23Q70 40 50 53Q27 63 10 49Z" fill="#96665b" stroke="#704c46" stroke-width="1.8"/><path d="M17 47Q20 25 48 23" fill="none" stroke="#ba8f79" stroke-width="3"/><ellipse cx="51" cy="43" rx="15" ry="17" fill="#e3bb7b" stroke="#a47667" stroke-width="3"/>',
    wheat:'<ellipse cx="35" cy="63" rx="20" ry="4" fill="#8f7956" opacity=".18"/><g stroke="#96813d" stroke-width="2" fill="#d3ad60"><path d="M18 61Q28 30 24 7M38 61Q39 30 47 8M30 61Q33 26 35 4" fill="none"/><path d="M20 16q-14 2-7 11l10 3q3-5-3-14M29 23q13-9 14 1l-11 9M29 12q-13-6-10 6l10 4M36 17q-11-7-10 5l8 5M43 15q12-7 13 3l-12 9M43 27q-12-9-12 2l8 8M24 38q-13-7-11 6l11 6M46 38q13-7 14 3l-12 8"/></g>',
    scallion:'<ellipse cx="36" cy="61" rx="24" ry="4" fill="#8f7956" opacity=".15"/><path d="M17 57Q26 37 40 8M24 58Q26 34 31 6M30 59Q42 33 54 16M38 59Q44 35 58 27" fill="none" stroke="#537848" stroke-width="8" stroke-linecap="round"/><path d="M17 57L29 34M24 58L28 34M30 59L40 39M38 59L44 43" fill="none" stroke="#d9dab7" stroke-width="8" stroke-linecap="round"/><path d="M17 61L13 65M24 62L24 66M31 62L28 67M38 62L37 67" stroke="#ad9674" stroke-width="1.1"/>',
    carrot:'<ellipse cx="37" cy="58" rx="24" ry="5" fill="#8f7956" opacity=".17"/><path d="M46 25Q47 8 37 6Q31 14 43 22Q57 2 61 10Q60 20 49 26Z" fill="#63834d" stroke="#4d6d41" stroke-width="1.4"/><path d="M39 21Q54 18 63 31Q48 51 12 61Q15 43 39 21Z" fill="#ce9355" stroke="#a96935" stroke-width="1.6"/><path d="M38 28L46 34M30 39L39 44M21 48L25 51" stroke="#edc790" stroke-width="2.1"/>',
    fish:'<ellipse cx="35" cy="54" rx="29" ry="6" fill="#8f7956" opacity=".2"/><path d="M51 36L67 22L65 44L69 55L51 48" fill="#829b90" stroke="#506c66" stroke-width="1.2"/><path d="M8 40Q21 17 43 25Q59 31 57 40Q48 58 24 54Q10 51 8 40Z" fill="#aebeb3" stroke="#61786f" stroke-width="1.7"/><path d="M25 27L29 17L43 25M25 53L34 61L43 54" fill="#6e9287" stroke="#58756c"/><circle cx="19" cy="37" r="3.1" fill="#273f3a"/><path d="M29 30Q35 34 29 38M39 30Q45 34 39 38M32 41Q38 45 32 49M45 39Q51 43 45 47" stroke="#74938a" stroke-width="1.2" fill="none"/>',
    tofu:'<ellipse cx="36" cy="57" rx="27" ry="6" fill="#8f7956" opacity=".2"/><path d="M13 27L41 17L60 31L32 43Z" fill="#e4d9c0" stroke="#b7a88a"/><path d="M13 27L13 49L32 61L32 43Z" fill="#bfb79f" stroke="#9e947d"/><path d="M32 43L60 31L60 51L32 61Z" fill="#d5cab0" stroke="#a89a7e"/>',
    tea:'<ellipse cx="36" cy="55" rx="23" ry="6" fill="#8f7956" opacity=".18"/><path d="M35 55Q25 30 13 17Q43 15 39 41Q51 18 64 19Q59 44 35 55Z" fill="#678652" stroke="#496943" stroke-width="1.4"/><path d="M35 55Q30 31 16 21M36 53L60 24" fill="none" stroke="#afb681" stroke-width="1.8"/>'
  };
  return open+(paths[id]||paths.rice)+'</svg>';
}
const escapeText=(s)=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const plateSvg='<svg class="fxk-plate-art" viewBox="0 0 140 120" aria-hidden="true"><ellipse cx="70" cy="87" rx="56" ry="10" fill="#372a1d" opacity=".2"/><ellipse cx="70" cy="60" rx="62" ry="49" fill="#789b8c" stroke="#4f7167" stroke-width="2"/><ellipse cx="70" cy="58" rx="55" ry="42" fill="#e0dfc6" stroke="#abb7a0" stroke-width="2"/><ellipse cx="70" cy="58" rx="43" ry="31" fill="#c4cdb3" stroke="#718c76" stroke-width="3"/><ellipse cx="70" cy="58" rx="39" ry="28" fill="#d5d8bd"/></svg>';
const jarSvg='<svg class="fxk-jar-art" viewBox="0 0 160 190" aria-hidden="true"><ellipse cx="80" cy="171" rx="57" ry="12" fill="#392b1e" opacity=".21"/><path d="M52 45Q34 54 22 87Q9 132 36 161Q80 184 124 161Q151 132 138 87Q126 54 108 45Z" fill="#95653d" stroke="#5b432c" stroke-width="2"/><path d="M53 49Q35 71 31 109Q27 149 54 160" fill="none" stroke="#d6a471" stroke-width="5" opacity=".55"/><path d="M21 102Q79 123 139 102M30 146Q80 165 130 145" fill="none" stroke="#674a32" stroke-width="2" opacity=".5"/><path d="M47 24Q80 17 113 24L121 49L112 58L101 50L90 57L79 49L66 58L51 50L39 55Z" fill="#d4c1a1" stroke="#9b886c" stroke-width="1.2"/><path d="M43 43Q80 49 117 43" fill="none" stroke="#937847" stroke-width="5"/><path d="M80 45L93 62L83 57L74 68" stroke="#95794c" stroke-width="3" fill="none"/><path d="M62 87L104 94L98 138L56 131Z" fill="#a84c39" stroke="#72362c" stroke-width="1.5"/><text x="80" y="120" text-anchor="middle" font-family="Songti SC, serif" font-size="28" fill="#ead9b2">酒</text></svg>';
const cleaverArt='<svg class="fxk-cleaver-art" viewBox="0 0 145 78" aria-hidden="true"><ellipse cx="58" cy="54" rx="50" ry="12" fill="#2b241a" opacity=".19"/><path d="M8 10L95 10L98 52Q60 59 8 54Z" fill="#bfc3bd" stroke="#737d77" stroke-width="1.5"/><path d="M8 51Q58 56 98 49L98 55Q60 62 8 57Z" fill="#e5e8da" stroke="#95a096"/><path d="M96 22L135 20Q143 26 138 35L96 36Z" fill="#6a482e" stroke="#3c2d22" stroke-width="1.5"/><circle cx="110" cy="28" r="2.5" fill="#ac9359"/><circle cx="131" cy="27" r="2.5" fill="#ac9359"/><path d="M16 17L88 17" stroke="#f5f7e7" stroke-width="1.6" opacity=".7"/></svg>';
const steamArt='<div class="fxk-steam" aria-hidden="true"><i></i><i></i><i></i></div>';

function createCookingOverlay(options={}){
  let game,open=false,tab='cook',station='hearth',selected=null,drag=null,gesture=null,raf=0,lastFrame=0,lastUI=0,lastSave=0,previousFocus=null;
  let queuedRender=false,lastStirAngle=0,stirVisual=0,flashTimer=0,selectedJar=null;
  const notify=(result)=>{if(result?.message){status.textContent=result.message;status.classList.toggle('fxk-alert',!result.ok);}return result;};
  const out=(fn,...a)=>{const r=fn(...a);notify(r);render();return r;};
  const modelPush=()=>{try{options.onState?.(game?.getSnapshot());}catch(e){console.warn('厨房模型同步',e);}};
  game=createCookingGame({...options,onChange:(snap,event)=>{
    try{options.onChange?.(snap,event);options.onState?.(snap);}catch(e){console.warn('厨房状态同步',e);}
  }});
  const dialog=document.createElement('dialog');dialog.className='fxk-dialog';dialog.setAttribute('aria-label','江南灶间');
  dialog.innerHTML=`
  <div class="fxk-shell">
    <header class="fxk-header">
      <div class="fxk-brand"><span class="fxk-seal" aria-hidden="true">灶</span><div><span class="fxk-overline">拂雪 · 江南隐居</span><h2>江南灶间 <small>人间烟火</small></h2></div></div>
      <div class="fxk-day"><span data-season></span><strong data-day></strong></div>
      <button class="fxk-close" type="button">回庭院 <span>×</span></button>
    </header>
    <nav class="fxk-tabs" aria-label="厨房与酒坛"><button data-tab="cook" aria-pressed="true">灶间 · 炊食</button><button data-tab="jar" aria-pressed="false">酒坛 · 日历</button></nav>
    <div class="fxk-cook-page">
      <aside class="fxk-cookbook"><div class="fxk-aside-title"><span>食谱</span><small>四时宜食</small></div><div class="fxk-recipes"></div><p class="fxk-folio-note">顺四时，食当季。一味家常便足。</p></aside>
      <section class="fxk-work" aria-label="厨房操作台">
        <div class="fxk-recipe-title"><div><span class="fxk-overline">今日食事</span><h3 data-recipe-name></h3></div><div data-recipe-desc class="fxk-recipe-desc"></div></div>
        <div class="fxk-ingredient-tray"><span class="fxk-tray-title">粮架 <small>将食材拖到案板</small></span><div class="fxk-ingredients"></div></div>
        <div class="fxk-counter">
          <div class="fxk-prep" data-drop="board" role="group" aria-label="案板，放入食材和切配" tabindex="0">
            <span class="fxk-step-label">壹 · 切配</span><div class="fxk-cutting"><div class="fxk-prep-content"></div><div class="fxk-cleaver">${cleaverArt}</div><button class="fxk-transfer" type="button" data-drag="transfer" hidden><span>食盘</span><small>拖入锅</small></button></div>
            <div class="fxk-step-footer"><span data-prep-hint>将食材拖入案板</span><button type="button" data-action="chop">切配</button></div>
          </div>
          <div class="fxk-wok-area" data-drop="pot" role="group" aria-label="铁锅，拖入备好的食材，沿锅画圈翻炒" tabindex="0">
            <span class="fxk-step-label">贰 · 掌勺</span>
            <div class="fxk-wok"><div class="fxk-wok-inner"><div class="fxk-wok-food"></div>${steamArt}</div><div class="fxk-wok-handle"></div><div class="fxk-wok-spoon"></div><button class="fxk-serve-drag" type="button" data-drag="serve" hidden>盛出菜肴</button></div>
            <div class="fxk-pot-hint" data-pot-hint>待食盘入锅</div>
            <div class="fxk-firebar">
              <div class="fxk-dial" role="slider" tabindex="0" aria-label="拖动调节火候" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><div class="fxk-dial-knob"><i></i></div><small>火候</small></div>
              <div class="fxk-heat-info"><span data-heat-text>未点火</span><div class="fxk-gauge"><i class="fxk-gauge-fill"></i></div><span data-cook-progress>待料</span></div>
              <button type="button" data-action="stir">翻动</button>
            </div>
          </div>
          <div class="fxk-plate-zone" data-drop="plate" role="group" aria-label="盛菜碗" tabindex="0">
            <span class="fxk-step-label">叁 · 入碗</span><div class="fxk-plate">${plateSvg}<div class="fxk-plated-food"></div></div>
            <div class="fxk-plate-caption" data-plate-caption>趁热盛出</div><button type="button" data-action="serve">起锅盛碗</button>
          </div>
        </div>
        <div class="fxk-work-footer"><span data-effect></span><button type="button" data-action="start">送入灶锅</button><button type="button" data-action="eat" hidden>享用这碗</button></div>
      </section>
    </div>
    <section class="fxk-jar-page" hidden aria-label="虚拟酒坛游戏">
      <div class="fxk-jar-intro"><div><span class="fxk-overline">酒札 · 游戏日历</span><h3>封坛候时</h3><p>把谷物札拖给空坛，盖上酒札，按北京时间自然历日，三日后取回一份季节收藏。</p></div><button class="fxk-grain-token" data-drag="jarToken" type="button">${icon('rice')}<span>谷物札</span><small data-jar-cost></small></button></div>
      <div class="fxk-jars"></div><div class="fxk-jar-bottom"><span>按北京时间自然换日，明日继续。仅为虚构游戏道具。</span><button data-action="day" type="button">自然换日</button></div>
    </section>
    <footer class="fxk-status" role="status" aria-live="polite"></footer>
  </div>`;
  document.body.append(dialog);
  const $=s=>dialog.querySelector(s),status=$('.fxk-status');
  const board=$('.fxk-prep'),pot=$('.fxk-wok-area'),dial=$('.fxk-dial'),counter=$('.fxk-counter');
  function emit(value){document.dispatchEvent(new CustomEvent('fuxue:cooking',{detail:{open:value,id:'cooking',station}}));}
  function getGradeArt(r){
    if(!r)return '';
    return r.ingredients.map((i,n)=>'<span style="--i:'+n+'">'+icon(i.id)+'</span>').join('');
  }
  function tag(tabName){
    tab=tabName==='jar'?'jar':'cook';selected=null;
    $('.fxk-cook-page').hidden=tab!=='cook';$('.fxk-jar-page').hidden=tab!=='jar';
    for(const b of dialog.querySelectorAll('[data-tab]'))b.setAttribute('aria-pressed',String(b.dataset.tab===tab));render();
  }
  function renderRecipes(view){
    const pane=$('.fxk-recipes'),current=view.current?.recipeId,scroll=pane.scrollTop;
    pane.innerHTML=game.getRecipes().map(r=>{
      const disabled=view.current&&['heat','ready'].includes(view.current.phase)&&r.id!==current;
      return '<button type="button" data-recipe="'+r.id+'" aria-pressed="'+String(r.id===current)+'" '+(disabled?'disabled':'')+' class="fxk-recipe '+(!r.available?'fxk-recipe-unavailable':'')+'"><span><strong>'+r.name+'</strong><small>'+r.ingredients.map(i=>KITCHEN_ITEMS[i.id].name).join(' · ')+'</small></span><i>'+(r.inSeason&&r.season.length<4?'当令':r.available?'可做':'缺料')+'</i></button>';
    }).join('');pane.scrollTop=scroll;
  }
  function renderPrep(view){
    const r=view.recipe,s=view.current;
    if(!r||!s){
      $('.fxk-ingredients').innerHTML='<span class="fxk-empty-copy">先在左边翻一页食谱。</span>';
      $('.fxk-prep-content').innerHTML='<span class="fxk-empty-board">案板</span>';
      $('[data-recipe-name]').textContent='择一味家常';$('[data-recipe-desc]').textContent='';$('[data-effect]').textContent='';return;
    }
    $('[data-recipe-name]').textContent=r.name;
    $('[data-recipe-desc]').textContent=r.description;
    const ingredients=$('.fxk-ingredients');
    ingredients.innerHTML=r.ingredients.map(i=>{
      const have=view.inventory[i.id]||0,loaded=s.loaded[i.id]||0,disabled=s.phase!=='prep'||loaded>=i.qty||have<=loaded;
      return '<button type="button" data-drag="ingredient" data-ingredient="'+i.id+'" class="fxk-ingredient '+(selected===i.id?'selected':'')+'" '+(disabled?'disabled':'')+' aria-label="取 '+KITCHEN_ITEMS[i.id].name+'，已备 '+loaded+'，需要 '+i.qty+'，储物 '+have+'">'+icon(i.id)+'<strong>'+KITCHEN_ITEMS[i.id].name+'</strong><small>案上 '+loaded+'/'+i.qty+' · 余 '+have+'</small></button>';
    }).join('');
    const show=s.phase==='prep'&&r.ingredients.some(i=>s.loaded[i.id]>0),pieces=[];
    if(show)for(const i of r.ingredients)for(let k=0;k<(s.loaded[i.id]||0);k++)pieces.push('<button type="button" class="fxk-board-piece" data-remove="'+i.id+'" aria-label="退回 '+KITCHEN_ITEMS[i.id].name+'" style="--p:'+pieces.length+'">'+icon(i.id)+'</button>');
    $('.fxk-prep-content').innerHTML=show?pieces.join(''):'<span class="fxk-empty-board">'+(s.phase==='prep'?'案板':'案面已清')+'</span>';
    board.classList.toggle('chopped',view.prepared&&s.phase==='prep');
    const transfer=$('.fxk-transfer');transfer.hidden=!(view.prepared&&s.phase==='prep');
    $('[data-prep-hint]').textContent=s.phase==='prep'?(!view.loadedAll?'拖入食材，齐备后切配':view.prepared?'食盘已备，拖入锅':('划动切配 '+s.cut+'/'+view.cutNeed)):'切配完成';
    $('[data-action="chop"]').disabled=s.phase!=='prep'||!view.loadedAll||view.prepared;
    $('[data-action="start"]').disabled=s.phase!=='prep'||!view.prepared;
    $('[data-effect]').textContent='食事 · 体力 +'+r.effects.energy+'　心情 +'+r.effects.mood+(r.season.includes(view.season)&&r.season.length<4?'　当令加成':'');
    const eat=$('[data-action="eat"]');eat.hidden=!(s.phase==='served'&&s.result);eat.disabled=!s.result;
    const serve=$('[data-action="serve"]');serve.disabled=s.phase!=='ready';
    $('.fxk-serve-drag').hidden=s.phase!=='ready';
    $('[data-action="stir"]').disabled=s.phase!=='heat';
    $('.fxk-wok-food').innerHTML=['heat','ready'].includes(s.phase)?getGradeArt(r):'';
    $('.fxk-plated-food').innerHTML=s.phase==='served'?getGradeArt(r):'';
    $('[data-plate-caption]').textContent=s.phase==='served'?r.name+' · '+(s.grade||'家常'):'趁热盛出';
  }
  function renderCookLive(view){
    const s=view.current,r=view.recipe,h=s?.heat||0;
    const progress=clamp(s?.progress||0),scorch=clamp(s?.scorch||0);
    dial.style.setProperty('--heat-angle',((h-.5)*260)+'deg');
    dial.setAttribute('aria-valuenow',String(Math.round(h*100)));
    dial.setAttribute('aria-disabled',String(s?.phase!=='heat'));
    $('.fxk-wok-area').classList.toggle('cooking',s?.phase==='heat'&&h>.15);
    $('.fxk-wok-food').style.transform='translate(-50%,-50%) rotate('+stirVisual+'deg)';
    $('.fxk-wok-area').style.setProperty('--fxk-heat',h);
    $('.fxk-wok-area').style.setProperty('--fxk-scorch',scorch);
    $('.fxk-gauge-fill').style.width=(progress*100)+'%';
    $('.fxk-gauge').classList.toggle('hot',scorch>.35);
    $('[data-heat-text]').textContent=s?.phase==='heat'?(h<.12?'灶火已收':h<(r?.heat?.[0]??.3)?'微火':h>(r?.heat?.[1]??.65)?'旺火':'文火适中'):s?.phase==='ready'?'已熟':'未点火';
    $('[data-cook-progress]').textContent=s?.phase==='heat'?'熟度 '+Math.round(progress*100)+'%'+(scorch>.3?' · 留心火气':''):s?.phase==='ready'?'可盛出':s?.phase==='served'?'已盛碗':'待料';
    $('[data-pot-hint]').textContent=s?.phase==='heat'?'沿锅画圈翻动':s?.phase==='ready'?'已熟，拖至碗里':s?.phase==='served'?'灶面已收':'待食盘入锅';
  }
  function renderJars(view){
    $('[data-jar-cost]').textContent=view.jarCost.map(i=>KITCHEN_ITEMS[i.id].name+' '+i.qty+' 格').join(' · ');
    const token=$('.fxk-grain-token');token.disabled=!view.jarCanSeal;token.classList.toggle('selected',selected==='jarToken');
    $('.fxk-jars').innerHTML=view.snapshot.jars.map((j,i)=>{
      const rem=Math.max(0,j.readyDay-view.day),progress=j.state==='empty'?0:j.state==='ready'?100:Math.round(clamp(1-rem/Math.max(1,j.readyDay-j.startDay))*100);
      return '<div class="fxk-jar-slot '+j.state+'" data-drop="jar" data-jar="'+i+'" tabindex="0" aria-label="陶坛 '+(i+1)+'"><span class="fxk-jar-number">第 '+(i+1)+' 坛</span>'+jarSvg+'<strong>'+escapeText(j.state==='empty'?'空坛待札':j.name)+'</strong><small>'+(j.state==='empty'?'拖谷物札至此':j.state==='ready'?'游戏历日已满':'尚待 '+rem+' 自然日')+'</small><div class="fxk-jar-progress"><i style="width:'+progress+'%"></i></div><button type="button" data-action="'+(j.state==='ready'?'jar-collect':'jar-seal')+'" data-jar="'+i+'" '+(j.state==='sealed'||(j.state==='empty'&&!view.jarCanSeal)?'disabled':'')+'>'+(j.state==='ready'?'收取酒札':j.state==='sealed'?'静候历日':'封上酒札')+'</button></div>';
    }).join('');
    $('[data-action="day"]').hidden=!view.canAdvance;
  }
  function render(){
    if(!open)return;
    const view=game.view();
    dialog.dataset.season=view.season;
    $('[data-season]').textContent=SEASON_LABEL[view.season];$('[data-day]').textContent='第 '+view.day+' 日';
    if(tab==='cook'){
      renderRecipes(view);renderPrep(view);renderCookLive(view);
    }else renderJars(view);
    status.textContent=view.message;status.classList.remove('fxk-alert');
  }
  function flashCut(){
    board.classList.remove('cut-hit');void board.offsetWidth;board.classList.add('cut-hit');
    clearTimeout(flashTimer);flashTimer=setTimeout(()=>board.classList.remove('cut-hit'),210);
  }
  function doChop(){const r=game.chop(1);if(r.ok)flashCut();notify(r);render();return r;}
  function doStir(n=.5){const r=game.stir(n);if(r.ok){stirVisual+=n*54;renderCookLive(game.view());}notify(r);return r;}
  function dropAction(type,id,target){
    if(type==='ingredient'&&target&&['board','pot'].includes(target.dataset.drop))return out(game.addIngredient,id,target.dataset.drop);
    if(type==='transfer'&&target?.dataset.drop==='pot')return out(game.startCooking);
    if(type==='serve'&&target?.dataset.drop==='plate')return out(game.serve);
    if(type==='jarToken'&&target?.dataset.drop==='jar')return out(game.sealJar,Number(target.dataset.jar));
    return null;
  }
  function clearDropHighlight(){for(const el of dialog.querySelectorAll('.fxk-over'))el.classList.remove('fxk-over');}
  function startDrag(e,el){
    if(el.disabled)return;
    if(!open||drag)return;
    const type=el.dataset.drag;const id=el.dataset.ingredient||null;
    e.preventDefault();e.stopPropagation();
    // Capture on stable dialog, not an ingredient element that may be re-rendered.
    try{dialog.setPointerCapture(e.pointerId);}catch{}
    drag={pid:e.pointerId,type,id,x:e.clientX,y:e.clientY,ghost:null,moved:false};
  }
  function updateDrag(e){
    if(!drag||drag.pid!==e.pointerId)return false;
    e.preventDefault();const d=drag;
    if(!d.moved&&Math.hypot(e.clientX-d.x,e.clientY-d.y)>9){
      d.moved=true;const g=document.createElement('div');g.className='fxk-ghost';
      g.innerHTML=d.type==='ingredient'?icon(d.id):d.type==='jarToken'?icon('rice'):plateSvg;
      d.ghost=g;dialog.append(g);dialog.classList.add('dragging');
    }
    if(d.moved){
      d.ghost.style.transform='translate('+(e.clientX-36)+'px,'+(e.clientY-36)+'px)';
      clearDropHighlight();const el=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-drop]');
      if(el&&dialog.contains(el))el.classList.add('fxk-over');
    }return true;
  }
  function cancelDrag(){if(!drag)return;drag.ghost?.remove();drag=null;clearDropHighlight();dialog.classList.remove('dragging');}
  function endDrag(e,cancel=false){
    if(!drag||drag.pid!==e.pointerId)return false;
    const d=drag;const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-drop]');
    cancelDrag();if(cancel)return true;
    if(d.moved&&target&&dialog.contains(target)){dropAction(d.type,d.id,target);selected=null;render();}
    else if(!d.moved){
      if(d.type==='ingredient'){selected=d.id;render();status.textContent='选中 '+KITCHEN_ITEMS[d.id].name+'。点案板放入，或拖拽。';}
      if(d.type==='jarToken'){selected='jarToken';render();status.textContent='选中谷物札，点空坛或拖入。';}
      if(d.type==='transfer')out(game.startCooking);
      if(d.type==='serve')out(game.serve);
    }
    e.preventDefault();return true;
  }
  function dialValue(e){
    const r=dial.getBoundingClientRect(),x=e.clientX-(r.x+r.width/2),y=e.clientY-(r.y+r.width*.43);
    let a=Math.atan2(x,-y)*180/Math.PI;
    a=clamp(a,-130,130);return (a+130)/260;
  }
  function angleAt(e){
    const r=$('.fxk-wok-inner').getBoundingClientRect();return Math.atan2(e.clientY-(r.y+r.height/2),e.clientX-(r.x+r.width/2));
  }
  dialog.addEventListener('pointerdown',e=>{
    if(e.pointerType==='mouse'&&e.button!==0)return;
    const d=e.target.closest('[data-drag]');if(d){startDrag(e,d);return;}
    const cur=game.view().current;
    if(e.target.closest('.fxk-dial')&&cur?.phase==='heat'){
      e.preventDefault();gesture={type:'dial',id:e.pointerId};try{dialog.setPointerCapture(e.pointerId);}catch{}
      notify(game.setHeat(dialValue(e)));renderCookLive(game.view());return;
    }
    if(e.target.closest('.fxk-cutting')&&cur?.phase==='prep'&&!selected&&!e.target.closest('button')){
      if(!game.view().loadedAll)return;e.preventDefault();gesture={type:'chop',id:e.pointerId,x:e.clientX,y:e.clientY,acc:0,count:0};try{dialog.setPointerCapture(e.pointerId);}catch{};return;
    }
    if(e.target.closest('.fxk-wok-inner')&&cur?.phase==='heat'){
      e.preventDefault();gesture={type:'stir',id:e.pointerId,x:e.clientX,y:e.clientY,count:0};lastStirAngle=angleAt(e);try{dialog.setPointerCapture(e.pointerId);}catch{};
    }
  });
  dialog.addEventListener('pointermove',e=>{
    if(updateDrag(e))return;
    if(!gesture||gesture.id!==e.pointerId)return;e.preventDefault();
    const g=gesture;
    if(g.type==='dial'){const next=dialValue(e);if(Math.abs(next-(game.view().current?.heat||0))>.014){notify(game.setHeat(next));renderCookLive(game.view());}}
    if(g.type==='chop'){
      g.acc+=Math.hypot(e.clientX-g.x,e.clientY-g.y);g.x=e.clientX;g.y=e.clientY;
      if(g.acc>33){g.acc=0;g.count++;doChop();}
    }
    if(g.type==='stir'){
      const a=angleAt(e);let d=a-lastStirAngle;d=Math.atan2(Math.sin(d),Math.cos(d));
      const distance=Math.hypot(e.clientX-g.x,e.clientY-g.y);g.x=e.clientX;g.y=e.clientY;lastStirAngle=a;
      if(distance>2&&Math.abs(d)>.025){g.count++;stirVisual+=d*180/Math.PI;game.stir(Math.abs(d)/Math.PI*.66);renderCookLive(game.view());}
    }
  });
  function finishGesture(e,cancel=false){
    if(endDrag(e,cancel))return;
    if(!gesture||gesture.id!==e.pointerId)return;const g=gesture;gesture=null;
    if(!cancel&&g.type==='chop'&&!g.count)doChop();
    if(!cancel&&g.type==='stir'&&!g.count)doStir(.4);
    if(!cancel)e.preventDefault();
  }
  dialog.addEventListener('pointerup',e=>finishGesture(e));
  dialog.addEventListener('pointercancel',e=>finishGesture(e,true));
  dialog.addEventListener('lostpointercapture',e=>finishGesture(e,true));
  // Click operates as an alternative for accessibility; pointer drag remains first class.
  dialog.addEventListener('click',e=>{
    const el=e.target.closest('button');
    if(el){
      if(el.disabled)return;
      if(el.classList.contains('fxk-close'))return close();
      if(el.dataset.tab)return tag(el.dataset.tab);
      if(el.dataset.recipe){selected=null;out(game.chooseRecipe,el.dataset.recipe);return;}
      if(el.dataset.remove){if(selected&&selected!=='jarToken'){out(game.addIngredient,selected,'board');selected=null;render();}else out(game.removeIngredient,el.dataset.remove);return;}
      if(el.dataset.drag){
        if(e.detail!==0)return; // physical pointer already handled above
        if(el.dataset.drag==='ingredient'){selected=el.dataset.ingredient;render();return;}
        if(el.dataset.drag==='transfer')return out(game.startCooking);
        if(el.dataset.drag==='serve')return out(game.serve);
        if(el.dataset.drag==='jarToken'){selected='jarToken';render();return;}
      }
      const act=el.dataset.action;
      if(act==='chop')return doChop();
      if(act==='stir')return doStir(.75);
      if(act==='start')return out(game.startCooking);
      if(act==='serve')return out(game.serve);
      if(act==='eat')return out(game.eatLast);
      if(act==='jar-seal'){selected=null;return out(game.sealJar,Number(el.dataset.jar));}
      if(act==='jar-collect')return out(game.collectJar,Number(el.dataset.jar));
      if(act==='day'){game.nextDay().then(r=>{notify(r);render();});return;}
    }
    const t=e.target.closest('[data-drop]');
    if(t&&selected){
      if(selected==='jarToken'&&t.dataset.drop==='jar'){out(game.sealJar,Number(t.dataset.jar));selected=null;render();}
      else if(t.dataset.drop==='board'||t.dataset.drop==='pot'){out(game.addIngredient,selected,t.dataset.drop);selected=null;render();}
    }
  });
  dialog.addEventListener('keydown',e=>{
    if(e.target===dial&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault();const v=game.view().current?.heat||0;notify(game.setHeat(v+(['ArrowUp','ArrowRight'].includes(e.key)?.06:-.06)));renderCookLive(game.view());
    }
    if(e.key==='Enter'&&e.target?.dataset?.drop&&selected){
      e.preventDefault();const t=e.target;
      if(selected==='jarToken'&&t.dataset.drop==='jar')out(game.sealJar,Number(t.dataset.jar));
      else if(t.dataset.drop==='board'||t.dataset.drop==='pot')out(game.addIngredient,selected,t.dataset.drop);
      selected=null;render();
    }
  });
  function frame(ts){
    if(!open)return;
    const dt=lastFrame?clamp((ts-lastFrame)/1000,0,.10):0;lastFrame=ts;
    const before=game.liveView().current?.phase;
    if(ts-lastSave>1000)game.syncJars();
    if(tab==='cook'&&before==='heat')game.advanceCook(dt);
    const next=game.liveView();
    if(before!==next.current?.phase){render();modelPush();}
    else if(ts-lastUI>100&&tab==='cook'){renderCookLive(next);lastUI=ts;}
    if(ts-lastSave>1250){if(next.current?.phase==='heat'){modelPush();try{options.onChange?.(game.getSnapshot(),{type:'cooking-progress'});}catch{}}lastSave=ts;}
    raf=requestAnimationFrame(frame);
  }
  function openStation(id='hearth'){
    station=['board','hearth','jar','pantry'].includes(id)?id:'hearth';
    if(open){tag(station==='jar'?'jar':'cook');return true;}
    previousFocus=document.activeElement;
    open=true;lastFrame=0;lastUI=0;lastSave=0;game.syncJars();
    if(!game.view().current){const list=game.getRecipes();game.chooseRecipe((list.find(r=>r.available&&r.inSeason)||list[0])?.id);}
    try{dialog.showModal();}catch{dialog.setAttribute('open','');}
    tag(station==='jar'?'jar':'cook');emit(true);modelPush();raf=requestAnimationFrame(frame);$('.fxk-close').focus({preventScroll:true});return true;
  }
  function close(){
    if(!open)return;
    if(typeof dialog.close==='function'&&dialog.open)dialog.close();
    else{dialog.removeAttribute('open');closed();}
  }
  function closed(){
    if(!open)return;
    open=false;cancelAnimationFrame(raf);cancelDrag();gesture=null;selected=null;game.flush();emit(false);modelPush();
    previousFocus?.focus?.({preventScroll:true});try{options.onClose?.(station,game.getSnapshot());}catch{}
  }
  dialog.addEventListener('close',closed);
  let outsideDown=false;
  function outside(e){if(e.target!==dialog)return false;const r=$('.fxk-shell').getBoundingClientRect();return e.clientX<r.x||e.clientX>r.right||e.clientY<r.y||e.clientY>r.bottom;}
  dialog.addEventListener('pointerdown',e=>outsideDown=outside(e));
  dialog.addEventListener('pointercancel',()=>outsideDown=false);
  dialog.addEventListener('click',e=>{if(outsideDown&&outside(e))close();outsideDown=false;});
  if(options.snapshot)game.loadSnapshot(options.snapshot);
  return {
    open:openStation,close,isOpen:()=>open,element:dialog,game,
    getSnapshot:game.getSnapshot,
    loadSnapshot(s){const ok=game.loadSnapshot(s);render();modelPush();return ok;},
    getRecipes:game.getRecipes,
    tick(dt=0){const ready=game.syncJars();if(ready&&open)render();return ready;},
    update(){if(open)render();modelPush();},
    dispose(){close();dialog.remove();}
  };
}

/**
 * V4 spatial cooking. The world itself is the workbench: recipe text is a
 * small paper slip and every primary operation targets an actual 3D prop.
 */
function createSpatialCooking(options={}){
  const {engine,kitchen}=options,physical=kitchen.physical,canvas=engine.renderer.domElement,stage=canvas.parentElement||canvas;
  const raycaster=new THREE.Raycaster(),ndc=new THREE.Vector2(),vec=new THREE.Vector3();
  let open=false,mode='cook',station='hearth',lastCamera=null,gesture=null,lastPointerAt=0,lastChangeAt=0;
  let frameId=0,lastFrame=0,lastHud=0,lastClock=0,lastPersist=0,readyAt=0,pendingSave=0,prevFocus=null,selectionOpen=false;
  let uiMessage='拨火炊烟，四时家常。',lastPhase='',lastHintKey='',selectionId=null;
  const ui=document.createElement('section');ui.className='fxk-space';ui.hidden=true;ui.setAttribute('aria-label','实景庖厨');
  ui.innerHTML=`
   <div class="fxk-space-labels" aria-hidden="true"></div>
   <div class="fxk-space-head"><span class="fxk-space-seal">庖</span><div><small>拂雪 · 人间烟火</small><h2>庖 厨</h2></div><span class="fxk-space-date"></span><button type="button" class="fxk-space-exit">归庭 ×</button></div>
   <div class="fxk-space-scroll">
    <div class="fxk-space-tabs"><button data-space-mode="cook" aria-pressed="true">掌勺</button><button data-space-mode="jar" aria-pressed="false">酒札</button></div>
    <div class="fxk-space-recipe"><label for="fxk-space-recipe-select">食谱</label><select id="fxk-space-recipe-select" aria-label="择选当季食谱"></select></div>
    <div class="fxk-space-ingredients"></div>
    <div class="fxk-space-recipe-desc"></div>
    <div class="fxk-space-gauge" hidden><span class="fxk-space-fire"><i></i><b>文火</b></span><div class="fxk-space-track"><i></i></div><span class="fxk-space-percent"></span></div>
    <div class="fxk-space-jars" hidden></div>
    <div class="fxk-space-actions"><button data-space-action="chop" hidden>切配</button><button data-space-action="transfer" hidden>入锅</button><button data-space-action="stir" hidden>翻动</button><button data-space-action="heatDown" hidden>收火</button><button data-space-action="heatUp" hidden>添火</button><button data-space-action="serve" hidden>盛碗</button><button data-space-action="eat" hidden>享用</button></div>
   </div>
   <div class="fxk-space-hint"><span class="fxk-space-smallseal">食</span><div><strong class="fxk-space-step"></strong><span class="fxk-space-status" role="status" aria-live="polite"></span></div></div>`;
  document.body.append(ui);const $=q=>ui.querySelector(q),select=$('#fxk-space-recipe-select'),labels=$('.fxk-space-labels'),status=$('.fxk-space-status');
  function wake(ms=true){engine.invalidate?.(false);}
  function notify(r){if(r?.message){uiMessage=r.message;status.textContent=uiMessage;ui.classList.toggle('fxk-space-alert',!r.ok);}return r;}
  function persist(snapshot,event){
    if(event?.type==='heat'){
      clearTimeout(pendingSave);pendingSave=setTimeout(()=>{pendingSave=0;try{options.onChange?.(game.getSnapshot(),event);}catch{}},180);
    }else{
      clearTimeout(pendingSave);pendingSave=0;try{options.onChange?.(snapshot,event);}catch(e){console.warn('庖厨存档',e);}
    }
    try{options.onState?.(snapshot);if(!options.onState)kitchen.setCookingState(snapshot);}catch{}
    wake();
  }
  const game=createCookingGame({...options,onChange:persist});
  if(options.snapshot)game.loadSnapshot(options.snapshot);
  kitchen.setCookingState(game.getSnapshot());
  function modelPush(){const v=game.getSnapshot();try{options.onState?.(v);if(!options.onState)kitchen.setCookingState(v);}catch{}}
  function event(v){document.dispatchEvent(new CustomEvent('fuxue:cooking',{detail:{open:v,id:'cooking',station,spatial:true}}));}
  function rayFor(e){
    const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return null;
    ndc.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);
    engine.camera.updateMatrixWorld(true);raycaster.setFromCamera(ndc,engine.camera);return raycaster.ray;
  }
  function setPose(destination,restore=false){
    const c=engine.camera.position,p=destination.position;
    const dist=Math.hypot(c.x-p[0],c.z-p[2]);let duration=dist>1.90?0:.34;
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)duration=0;
    engine.goTo(p,destination.target,duration);readyAt=performance.now()+duration*1000+45;
  }
  function readMode(){return game.liveView().current?.phase||'prep';}
  const copyPhase={prep:'壹 · 理菜切配',heat:'贰 · 掌火翻锅',ready:'叁 · 趁热起锅',served:'肆 · 用膳'};
  function hintCopy(view){
    const s=view.current;
    if(mode==='jar')return ['藏酿 · 观坛','轻点实际坛盖，拖动木凳上的谷物札入空坛。按北京时间自然历日等候；满三日再到坛前收取。'];
    if(!s)return ['择一味食事','在食谱中选一道菜，实际取用案头食材。'];
    if(s.phase==='prep')return [copyPhase.prep,!view.loadedAll?'拖取案沿小碗里的食材，放到中间砧板。':!view.prepared?'在砧板上反复短划，让菜刀切下。':'食材切配齐备，从砧板拖往右侧铁锅。'];
    if(s.phase==='heat')return [copyPhase.heat,'沿铁锅画圈，勺随手转；上下推拉火膛调火候，留心焦香。'];
    if(s.phase==='ready')return [copyPhase.ready,'按住锅中熟食，拖至案头右侧青瓷碗。'];
    return [copyPhase.served,s.result?'热菜已盛进实物碗中。点碗享用，或在食谱中开始下一餐。':'碗中食物已享用，可另择食谱。'];
  }
  function updateLabels(force=false){
    if(!open)return;
    const phase=readMode(),source=physical.getHints(mode,phase),key=mode+'|'+phase+'|'+source.map(h=>h.action+':'+h.id+':'+h.index).join(',');
    if(force||key!==lastHintKey){lastHintKey=key;labels.replaceChildren();for(const h of source){const el=document.createElement('span');el.className='fxk-space-worldlabel';el.dataset.kind=h.action;el.textContent=h.action==='ingredient'?KITCHEN_ITEMS[h.id]?.name||'食材':h.action==='board'?'砧板':h.action==='wok'?'铁锅':h.action==='plate'?'青瓷碗':h.action==='fire'?'火膛 ↑↓':h.action==='jarToken'?'谷物札':(['壹坛','贰坛','叁坛'][h.index]);labels.append(el);}}
    const rect=canvas.getBoundingClientRect(),cam=engine.camera;
    for(let i=0;i<source.length;i++){
      const p=source[i].position,el=labels.children[i];if(!el)continue;
      vec.fromArray(p).project(cam);const ok=vec.z>=-1&&vec.z<=1&&Math.abs(vec.x)<1.05&&Math.abs(vec.y)<1.05;
      el.style.display=ok?'':'none';if(ok)el.style.transform='translate('+Math.round(rect.x+(vec.x*.5+.5)*rect.width)+'px,'+Math.round(rect.y+(-vec.y*.5+.5)*rect.height)+'px) translate(-50%,-100%)';
    }
  }
  function updateLive(view=game.liveView()){
    const s=view.current,r=view.recipe;
    const visible=mode==='cook'&&['heat','ready'].includes(s?.phase);
    const gauge=$('.fxk-space-gauge');gauge.hidden=!visible;
    if(visible){const heat=s.heat||0,p=clamp(s.progress||0);$('.fxk-space-track i').style.width=(p*100).toFixed(1)+'%';$('.fxk-space-percent').textContent=Math.round(p*100)+'%';$('.fxk-space-fire i').style.setProperty('--fxk-heat',heat);$('.fxk-space-fire b').textContent=s.phase==='ready'?'可盛':heat<.12?'熄火':heat<r.heat[0]?'微火':heat>r.heat[1]?'旺火':'文火';gauge.classList.toggle('hot',s.scorch>.32);}
  }
  function refresh(full=true){
    if(!open)return;
    const view=game.view(),s=view.current,[step,hint]=hintCopy(view);
    $('.fxk-space-date').textContent=(SEASON_LABEL[view.season]||'四时')+' · '+(view.date||('第 '+view.day+' 日'));
    $('.fxk-space-step').textContent=step;status.textContent=uiMessage||hint;
    ui.dataset.mode=mode;ui.dataset.phase=s?.phase||'prep';
    for(const b of ui.querySelectorAll('[data-space-mode]'))b.setAttribute('aria-pressed',String(b.dataset.spaceMode===mode));
    $('.fxk-space-recipe').hidden=mode==='jar';$('.fxk-space-ingredients').hidden=mode==='jar';$('.fxk-space-recipe-desc').hidden=mode==='jar';$('.fxk-space-jars').hidden=mode!=='jar';
    if(mode==='cook'){
      if(full){select.replaceChildren();for(const r of game.getRecipes()){const op=document.createElement('option');op.value=r.id;op.textContent=r.name+(r.inSeason&&r.season.length<4?' · 当令':'')+(!r.available?' · 缺料':'');op.disabled=(!r.available&&r.id!==s?.recipeId);select.append(op);}select.disabled=['heat','ready'].includes(s?.phase);if(s?.recipeId)select.value=s.recipeId;}
      $('.fxk-space-ingredients').textContent=view.recipe?view.recipe.ingredients.map(i=>KITCHEN_ITEMS[i.id].name+' '+(s?.loaded?.[i.id]||0)+'/'+i.qty).join(' · '):'先择食谱';
      $('.fxk-space-recipe-desc').textContent=hint;
    }else{
      $('.fxk-space-jars').textContent=view.snapshot.jars.map((j,i)=>['壹','贰','叁'][i]+'坛 '+(j.state==='empty'?'空':j.state==='ready'?'可收':'待 '+Math.max(0,j.readyDay-view.day)+' 日')).join(' · ');
    }
    const available={chop:s?.phase==='prep'&&view.loadedAll&&!view.prepared,transfer:s?.phase==='prep'&&view.prepared,stir:s?.phase==='heat',heatDown:s?.phase==='heat',heatUp:s?.phase==='heat',serve:s?.phase==='ready',eat:s?.phase==='served'&&!!s.result};
    for(const b of ui.querySelectorAll('[data-space-action]'))b.hidden=mode!=='cook'||!available[b.dataset.spaceAction];
    updateLive();updateLabels(true);
  }
  function action(fn,...args){
    const r=fn(...args);notify(r);modelPush();refresh();wake();return r;
  }
  function changeMode(next){
    mode=next==='jar'?'jar':'cook';station=mode==='jar'?'jar':'hearth';physical.setActive(true,station);physical.endDrag();
    gesture=null;uiMessage=mode==='jar'?'在真实陶坛前启盖、封札。三次北京时间自然换日后可收取。':'点取实物，拖上案板并切配。';
    setPose(physical.getPose(mode));modelPush();refresh();
  }
  function close(){
    if(!open)return;
    open=false;cancelAnimationFrame(frameId);clearTimeout(pendingSave);pendingSave=0;gesture=null;physical.endDrag();physical.setActive(false);
    game.flush();modelPush();ui.hidden=true;event(false);engine.setHoverEnabled?.(true);
    if(lastCamera)setPose(lastCamera,true);
    prevFocus?.isConnected&&prevFocus.focus?.({preventScroll:true});try{options.onClose?.(station,game.getSnapshot());}catch{};
  }
  function openAt(id='hearth'){
    if(open){changeMode(id==='jar'?'jar':'cook');return true;}
    station=id==='jar'?'jar':id==='board'?'board':id==='pantry'?'pantry':'hearth';
    const cam=engine.camera,dir=new THREE.Vector3();cam.getWorldDirection(dir);
    lastCamera={position:cam.position.toArray(),target:cam.position.clone().addScaledVector(dir,2).toArray()};
    prevFocus=document.activeElement;open=true;gesture=null;lastFrame=0;lastClock=0;lastHud=0;lastPersist=0;ui.hidden=false;
    if(typeof options.syncCalendar==='function')options.syncCalendar();game.syncJars();
    if(!game.view().current){const recipes=game.getRecipes();const selected=recipes.find(r=>r.available&&r.inSeason)||recipes.find(r=>r.available)||recipes[0];if(selected)game.chooseRecipe(selected.id);}
    event(true);engine.setHoverEnabled?.(false);changeMode(station==='jar'?'jar':'cook');frameId=requestAnimationFrame(frame);return true;
  }
  function frame(ts){
    if(!open)return;
    const dt=lastFrame?clamp((ts-lastFrame)/1000,0,.12):0;lastFrame=ts;
    const before=readMode();
    if(mode==='cook'&&before==='heat'){game.advanceCook(dt);wake();}
    const after=readMode();
    if(before!==after){uiMessage=after==='ready'?'火候已足，趁热把锅中的熟食拖入青瓷碗。':game.view().message;modelPush();refresh();}
    else if(ts-lastHud>135){lastHud=ts;updateLive();updateLabels();}
    if(ts-lastClock>1000){lastClock=ts;const n=game.syncJars();if(n){modelPush();refresh();}}
    if(after==='heat'&&ts-lastPersist>1350){lastPersist=ts;try{options.onChange?.(game.getSnapshot(),{type:'cooking-progress'});}catch{}modelPush();}
    frameId=requestAnimationFrame(frame);
  }
  ui.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.classList.contains('fxk-space-exit'))return close();
    if(b.dataset.spaceMode)return changeMode(b.dataset.spaceMode);
    const act=b.dataset.spaceAction;
    if(act==='chop'){physical.animateChop();return action(game.chop,1);}
    if(act==='transfer')return action(game.startCooking);
    if(act==='stir'){physical.animateStir();return action(game.stir,.75);}
    if(act==='heatDown'||act==='heatUp')return action(game.setHeat,(game.liveView().current?.heat||0)+(act==='heatUp'?.08:-.08));
    if(act==='serve')return action(game.serve);
    if(act==='eat')return action(game.eatLast);
  });
  select.addEventListener('change',()=>action(game.chooseRecipe,select.value));
  const prevent=e=>{if(e.cancelable)e.preventDefault();e.stopImmediatePropagation();};
  function onDown(e){
    if(!open||gesture||e.pointerType==='mouse'&&e.button!==0)return;
    prevent(e);if(performance.now()<readyAt)return;
    const ray=rayFor(e);if(!ray)return;
    const hit=physical.hitTest(ray,mode);if(!hit){uiMessage='请轻点实物或把食材拖向可见的案板、锅、碗。';status.textContent=uiMessage;return;}
    const phase=readMode(),g={id:e.pointerId,action:hit.action,index:hit.index,item:hit.id,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,dist:0,steps:0,moved:false};
    if(mode==='jar'){
      if(hit.action==='jarToken'){g.kind='drag';g.drag='jarToken';physical.beginDrag('jarToken','rice',ray);}
      else if(hit.action==='jar')g.kind='jar';
      else return;
    }else if(hit.action==='ingredient'&&phase==='prep'){
      g.kind='drag';g.drag='ingredient';physical.beginDrag('ingredient',hit.id,ray);
    }else if(hit.action==='board'&&phase==='prep'){
      const v=game.view();if(v.prepared){g.kind='drag';g.drag='transfer';physical.beginDrag('transfer','',ray);}
      else if(v.loadedAll)g.kind='chop';
      else{uiMessage='先把案沿所需食材拖到砧板。';status.textContent=uiMessage;return;}
    }else if(hit.action==='wok'){
      if(phase==='heat'){g.kind='stir';const p=physical.planePoint(ray);g.angle=p?Math.atan2(p.z+.868,p.x-.50):0;}
      else if(phase==='ready'){g.kind='drag';g.drag='serve';physical.beginDrag('serve','',ray);}
      else{uiMessage='先把切配好的食材拖入铁锅。';status.textContent=uiMessage;return;}
    }else if(hit.action==='fire'&&phase==='heat'){g.kind='heat';g.heat=game.liveView().current.heat;}
    else if(hit.action==='plate'&&phase==='served')g.kind='eat';
    else{uiMessage=hintCopy(game.view())[1];status.textContent=uiMessage;return;}
    gesture=g;try{stage.setPointerCapture?.(e.pointerId);}catch{}wake();
  }
  function onMove(e){
    const g=gesture;if(!open||!g||g.id!==e.pointerId)return;prevent(e);
    const dx=e.clientX-g.lastX,dy=e.clientY-g.lastY;g.dist+=Math.hypot(dx,dy);g.moved ||= g.dist>6;g.lastX=e.clientX;g.lastY=e.clientY;
    const ray=rayFor(e);if(!ray)return;
    if(g.kind==='drag'){physical.moveDrag(ray);wake();}
    else if(g.kind==='chop'&&g.dist>(g.steps+1)*29){g.steps++;physical.animateChop();notify(game.chop(1));modelPush();refresh(false);wake();}
    else if(g.kind==='stir'){
      const p=physical.planePoint(ray);if(!p)return;const a=Math.atan2(p.z+.868,p.x-.50),d=Math.atan2(Math.sin(a-g.angle),Math.cos(a-g.angle));g.angle=a;
      if(Math.abs(d)>.018){g.steps++;physical.animateStir(a);game.stir(Math.abs(d)/Math.PI*.65);wake();}
    }else if(g.kind==='heat'){const v=clamp(g.heat+(g.y-e.clientY)/160);if(Math.abs(v-game.liveView().current.heat)>.02){notify(game.setHeat(v));modelPush();updateLive();wake();}}
  }
  function jarTap(index){
    game.syncJars();const j=game.getSnapshot().jars[index];if(!j)return;
    if(j.state==='sealed'){uiMessage='酒札尚待 '+Math.max(0,j.readyDay-game.view().day)+' 个北京时间自然日。';status.textContent=uiMessage;return;}
    const opened=physical.jarOpened(index);
    if(j.state==='ready'&&opened){const r=action(game.collectJar,index);if(r.ok)physical.setJarOpen(index,false);wake();return;}
    physical.setJarOpen(index,!opened);
    uiMessage=j.state==='ready'?'坛盖已启，再点此坛收下成熟酒札。':opened?'坛盖合上了。':'坛盖已启，将木凳上的谷物札拖入。';status.textContent=uiMessage;wake();
  }
  function onUp(e,cancel=false){
    const g=gesture;if(!g||g.id!==e.pointerId)return;gesture=null;prevent(e);try{stage.releasePointerCapture?.(e.pointerId);}catch{}
    const ray=rayFor(e),hit=ray?physical.hitTest(ray,mode):null;physical.endDrag();if(cancel){wake();return;}
    if(g.kind==='drag'){
      if(g.drag==='ingredient'&&hit?.action==='board')action(game.addIngredient,g.item,'board');
      else if(g.drag==='transfer'&&hit?.action==='wok')action(game.startCooking);
      else if(g.drag==='serve'&&hit?.action==='plate')action(game.serve);
      else if(g.drag==='jarToken'&&hit?.action==='jar'){
        if(!physical.jarOpened(hit.index)){uiMessage='先轻点坛盖启坛，再拖入谷物札。';status.textContent=uiMessage;}
        else {const r=action(game.sealJar,hit.index);if(r.ok)physical.setJarOpen(hit.index,false);}
      }else {uiMessage='还未落到相应实物上，没有扣除食材。';status.textContent=uiMessage;}
    }else if(g.kind==='chop'&&!g.steps){physical.animateChop();action(game.chop,1);}
    else if(g.kind==='stir'&&!g.steps){physical.animateStir();action(game.stir,.5);}
    else if(g.kind==='heat'&&!g.moved){const cur=game.liveView().current?.heat||0;action(game.setHeat,cur>.63?.42:cur+.12);}
    else if(g.kind==='jar'&&!g.moved)jarTap(g.index);
    else if(g.kind==='eat'&&!g.moved)action(game.eatLast);
    wake();
  }
  const pointerUp=e=>onUp(e),pointerCancel=e=>onUp(e,true);
  stage.addEventListener('pointerdown',onDown,{capture:true,passive:false});
  window.addEventListener('pointermove',onMove,{capture:true,passive:false});window.addEventListener('pointerup',pointerUp,{capture:true,passive:false});window.addEventListener('pointercancel',pointerCancel,{capture:true,passive:false});
  const key=e=>{if(open&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close();}};
  window.addEventListener('keydown',key,true);
  const resize=()=>{if(open)updateLabels(true);};window.addEventListener('resize',resize);
  return {open:openAt,close,isOpen:()=>open,element:ui,game,getSnapshot:game.getSnapshot,
    loadSnapshot(s){const ok=game.loadSnapshot(s);modelPush();if(open)refresh();return ok;},
    getRecipes:game.getRecipes,tick(){const n=game.syncJars();if(n&&open)refresh();return n;},update(){modelPush();if(open)refresh();},
    getDiagnostics:()=>({mode,open,gesture:gesture?.kind||null,...physical.getDiagnostics()}),
    dispose(){close();ui.remove();stage.removeEventListener('pointerdown',onDown,true);window.removeEventListener('pointermove',onMove,true);window.removeEventListener('pointerup',pointerUp,true);window.removeEventListener('pointercancel',pointerCancel,true);window.removeEventListener('keydown',key,true);window.removeEventListener('resize',resize);}};
}
export function createCooking(options={}){
  return options.engine?.renderer?.domElement&&options.kitchen?.physical?createSpatialCooking(options):createCookingOverlay(options);
}
