/** 拂雪 III · 私榻書房. Real metre scale, scanned CC0 PBR maps, handcrafted soft goods. */
import * as THREE from 'three';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),Q=()=>new THREE.Quaternion(),ID=Q(),Y=V(0,1,0),ONE=V(1,1,1),TAU=Math.PI*2;
const rot=(x=0,y=0,z=0)=>Q().setFromEuler(new THREE.Euler(x,y,z));
const A=new URL('./assets/private-study/',import.meta.url);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
// Eye-space poses inside real furniture support soft seated/reclined
// navigation. Walking resumes at separate, collision-free floor locations.
export const PRIVATE_REST_POSES={
 sleep:{mode:'lie',position:[8.79,.84,-2.34],target:[7.45,1.58,-2.07],exitPosition:[7.40,1.55,-1.28],exitTarget:[8.12,.70,-2.38],fov:60},
 'sit-private':{mode:'sit',position:[6.88,1.175,.19],target:[6.90,.93,1.00],exitPosition:[6.28,1.55,.26],exitTarget:[6.90,.86,.99],fov:58}
};
export function buildPrivateStudy(scene){
 const root=new THREE.Group();root.name='拂雪 · 私人寢讀書房';scene.add(root);
 const batches=new Map(),matList=[],texList=[],geoList=[],colliders=[],placementSurfaces=[];
 let seed=0x5c64add7;const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296),loader=new THREE.TextureLoader();
 function tex(name,colour=true,tile=true){const t=loader.load(new URL(name,A).href);if(colour)t.colorSpace=THREE.SRGBColorSpace;if(tile)t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;texList.push(t);return t}
 function mat(name,o,P=THREE.MeshStandardMaterial){const m=new P({...o,vertexColors:o.vertexColors??true});m.name=name;matList.push(m);return m}
 const wd=tex('wood-soft.webp'),wn=tex('wood-norm.webp',false),wa=tex('wood-arm.webp',false);
 const ld=tex('linen-diff.webp'),ln=tex('linen-norm.webp',false),la=tex('linen-arm.webp',false),natural=tex('linen-natural.webp'),quiltMap=tex('linen-quilt.webp');
 const wood=(name,color,rough=.91,normal=.56)=>mat(name,{map:wd,normalMap:wn,normalScale:new THREE.Vector2(normal,normal),roughnessMap:wa,aoMap:wa,aoMapIntensity:.48,roughness:rough,color});
 const elm=wood('實拍 · 陳舊榆木',0xf4efe4,.93,.54),dark=wood('實拍 · 暗木榫卯',0xcabfae,.97,.55),trim=wood('實拍 · 摩挲溫潤邊材',0xfff4e5,.79,.43),inside=wood('實拍 · 木柜背板',0xbdb3a2,.99,.65);
 function cloth(name,map,color,sheen=.65){return mat(name,{map,normalMap:ln,normalScale:new THREE.Vector2(.43,.43),roughnessMap:la,aoMap:la,aoMapIntensity:.43,color,roughness:.96,sheen,sheenColor:0xe4decd,sheenRoughness:.87,side:THREE.DoubleSide},THREE.MeshPhysicalMaterial)}
 const ticking=cloth('未漂白本色細麻褥',natural,0xfffdf4,.64);
 const cotton=cloth('被面 · 洗舊青灰亞麻',quiltMap,0xf5f2eb,.78);
 const foldCloth=cloth('翻折被裏 · 素麻',natural,0xe9e3d2,.78);
 const seam=cloth('細密手縫滾邊',natural,0xc3b69e,.65);
 const blueSeam=cloth('青灰被邊',quiltMap,0xc1c6bb,.67);
 
 const rugMat=cloth('床前編織小毯',natural,0xb7ae96,.58);
 const robeMat=cloth('掛巾 · 灰青布',ld,0x9b9b89,.69);
 const sole=mat('布履·磨舊底',{color:0x484439,roughness:.98,normalMap:ln,normalScale:new THREE.Vector2(.14,.14),roughnessMap:la});
 const black=mat('黯色墨硯',{color:0x393734,roughness:.57});
 const brass=mat('磨舊黃銅',{color:0x98805b,metalness:.65,roughness:.43});
 const clay=mat('未施釉圈足',{color:0xc1a990,roughness:.85});
 const celadon=mat('私房青瓷茶具',{color:0x92aba2,roughness:.28,metalness:0,clearcoat:.3,clearcoatRoughness:.26},THREE.MeshPhysicalMaterial);
 const porcelain=mat('米白瓷',{color:0xe1d8c4,roughness:.31,clearcoat:.21},THREE.MeshPhysicalMaterial);
 const tea=mat('盞中茶湯',{color:0x977343,roughness:.17,transparent:false,clearcoat:.4,clearcoatRoughness:.14},THREE.MeshPhysicalMaterial);
 const earth=mat('松潤盆土',{color:0x43392b,roughness:1});
 const leaf=mat('蘭草 · 葉面微光',{roughness:.49,side:THREE.DoubleSide,metalness:0,clearcoat:.07},THREE.MeshPhysicalMaterial);
 const leafStem=mat('蘭草葉筋',{color:0x63774c,roughness:.74});
 const pages=mat('書頁毛邊',{map:tex('pageedge.webp'),roughness:.97,color:0xf0e7d3});
 const cover=mat('縫線書套',{map:tex('covers.webp',true,false),roughness:.93});
 const pageLeft=mat('唐陋室銘 · 左頁',{map:tex('book-left.webp',true,false),roughness:.96,color:0xfffff5,side:THREE.DoubleSide});
 const pageRight=mat('唐陋室銘 · 右頁',{map:tex('book-right.webp',true,false),roughness:.96,color:0xfffff5,side:THREE.DoubleSide});
 const waxMat=mat('天然蜂蠟 · 微熔',{color:0xf0d8a3,roughness:.59,clearcoat:.055,sheen:.35,sheenColor:0xe5c99a,sheenRoughness:.88},THREE.MeshPhysicalMaterial);
 const wickMat=mat('炭化燭芯',{color:0x4f3f31,roughness:1});
 const flameCore=mat('燭焰內芯',{color:0xffecba,emissive:0xffcc78,emissiveIntensity:1.5,roughness:.83});
 const artMat=mat('葉欣 · 白鶴山 (1654–55)',{map:tex('white-crane.webp',true,false),color:0xfff9eb,roughness:.97});
 const shade=mat('薄麻燈罩',{map:natural,color:0xfbdfad,roughness:.96,emissive:0xffb16b,emissiveIntensity:.015,side:THREE.DoubleSide});
 const flame=mat('夜燈芯',{color:0xf6bd71,emissive:0xff9b48,emissiveIntensity:.04,roughness:.91});
 let shadow=scene.getObjectByName('柔和接触阴影')?.material;
 if(!shadow&&typeof document!=='undefined'){
   const cv=document.createElement('canvas');cv.width=cv.height=96;const c=cv.getContext('2d');const g=c.createRadialGradient(48,48,1,48,48,48);g.addColorStop(0,'rgba(35,30,25,.40)');g.addColorStop(.40,'rgba(35,30,25,.18)');g.addColorStop(1,'rgba(35,30,25,0)');c.fillStyle=g;c.fillRect(0,0,96,96);const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;texList.push(t);shadow=mat('私房接觸影',{map:t,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,vertexColors:false},THREE.MeshBasicMaterial);
 }
 function group(name,x=0,y=0,z=0,ry=0,parent=root,interact=null){const g=new THREE.Group();g.name=name;g.position.set(x,y,z);g.rotation.y=ry;if(interact)g.userData.interact=interact;parent.add(g);return g}
 const M=new THREE.Matrix4(),N=new THREE.Matrix3(),p=V(),n=V();
 function add(g,geom,m,pos=V(),q=ID,scale=ONE,opt={}){
   let by=batches.get(g);if(!by)batches.set(g,by=new Map());let b=by.get(m);if(!b)by.set(m,b={p:[],n:[],u:[],c:[],i:[]});
   const at=geom.attributes;if(!at.normal)geom.computeVertexNormals();const start=b.p.length/3;
   M.compose(pos,q,scale);N.getNormalMatrix(M);const off=opt.off||[random(),random()];
   const tone=opt.tone??(.94+.10*random()),col=new THREE.Color(opt.color??0xffffff),grain=opt.grain?{x:0,y:1,z:2}[opt.grain]:null;
   for(let i=0;i<at.position.count;i++){
     p.fromBufferAttribute(at.position,i);n.fromBufferAttribute(at.normal,i);const xyz=[p.x,p.y,p.z],ns=[Math.abs(n.x),Math.abs(n.y),Math.abs(n.z)],face=ns.indexOf(Math.max(...ns));
     p.applyMatrix4(M);n.applyMatrix3(N).normalize();b.p.push(p.x,p.y,p.z);b.n.push(n.x,n.y,n.z);
     let u=at.uv?.getX(i)||0,v=at.uv?.getY(i)||0;
     if(m.map===wd&&grain!==null){
       const ai=face===grain?(grain+1)%3:grain,bi=[0,1,2].find(k=>k!==ai&&k!==face)??(ai+1)%3;
       // Scan grain runs vertically in source. We run it continuously along
       // each structural member, not horizontally around every leg.
       u=xyz[bi]/.60;v=xyz[ai]/.82;
     }
     if(opt.uv){u*=opt.uv[0];v*=opt.uv[1]}
     if(opt.atlas!==undefined){u=(u+opt.atlas)/6}
     if(m.map?.wrapS===THREE.RepeatWrapping){u+=off[0];v+=off[1]}
     b.u.push(u,v);
     if(m.vertexColors){const wear=m.map===wd?1+.115*(1-Math.max(...ns))+.018*Math.max(0,n.y)-.06*Math.max(0,-n.y):1;
       const attr=at.color;if(attr)b.c.push(attr.getX(i)*col.r*tone*wear,attr.getY(i)*col.g*tone*wear,attr.getZ(i)*col.b*tone*wear);
       else b.c.push(col.r*tone*wear,col.g*tone*wear,col.b*tone*wear);
     }
   }
   if(geom.index)for(let i=0;i<geom.index.count;i++)b.i.push(start+geom.index.getX(i));else for(let i=0;i<at.position.count;i++)b.i.push(start+i);
   geom.dispose();
 }
 function bevelBox(w,h,d,r){
   r=Math.min(r,Math.min(w,h,d)*.27);if(r<=.00018)return new THREE.BoxGeometry(w,h,d);
   const D=[w,h,d],H=D.map(a=>a/2),g=new THREE.BoxGeometry(w,h,d,5,5,5),p=g.attributes.position,n=g.attributes.normal;
   for(let i=0;i<p.count;i++){const v=[p.getX(i),p.getY(i),p.getZ(i)].map((u,j)=>[-H[j],-H[j]+r*.38,-H[j]+r,H[j]-r,H[j]-r*.38,H[j]][Math.round((u/D[j]+.5)*5)]);
     const b=v.map((x,j)=>clamp(x,-H[j]+r,H[j]-r)),d0=V(v[0]-b[0],v[1]-b[1],v[2]-b[2]).normalize();
     p.setXYZ(i,b[0]+r*d0.x,b[1]+r*d0.y,b[2]+r*d0.z);n.setXYZ(i,d0.x,d0.y,d0.z);
   }return g;
 }
 function box(g,x,y,z,w,h,d,m,r=.003,grain='x',opt={}){add(g,bevelBox(w,h,d,r),m,V(x,y,z),ID,ONE,{grain,...opt})}
 function rod(g,a,b,r0,r1,m,seg=14,opt={}){
   a=V(...a);b=V(...b);const d=b.clone().sub(a),l=d.length();if(l<.00002)return;
   const geo=new THREE.CylinderGeometry(r1,r0,l,seg),uv=geo.attributes.uv;
   if(m.map===wd)for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*TAU*(r0+r1)/2/.6,uv.getY(i)*l/.82);
   add(g,geo,m,a.add(b).multiplyScalar(.5),Q().setFromUnitVectors(Y,d.normalize()),ONE,opt);
 }
 function turn(g,x,y,z,h,m,seg=48,opt={}){add(g,new THREE.LatheGeometry(h.map(v=>new THREE.Vector2(...v)),seg),m,V(x,y,z),ID,ONE,opt)}
 function ball(g,x,y,z,sx,sy,sz,m,opt={}){add(g,new THREE.SphereGeometry(1,20,14),m,V(x,y,z),ID,V(sx,sy,sz),opt)}
 function path(g,pts,r,m,seg=30,sides=8,opt={}){
   const c=new THREE.CatmullRomCurve3(pts.map(v=>Array.isArray(v)?V(...v):v),false,'centripetal');
   add(g,new THREE.TubeGeometry(c,seg,r,sides,false),m,V(),ID,ONE,opt);
 }
 function contact(g,x,y,z,w,d){if(!shadow)return;add(g,new THREE.PlaneGeometry(w,d),shadow,V(x,y,z),rot(-Math.PI/2,0,0))}
 function surface(id,label,x,y,z,width,depth,yaw=0,occupied=[]){placementSurfaces.push({id,label,center:[x,y,z],width,depth,yaw,occupied})}
 function collider(g,w,d,h,dx=0,dz=0){
   root.updateMatrixWorld(true);const center=V(dx,0,dz).applyMatrix4(g.matrixWorld),a=g.getWorldQuaternion(Q()),axis=V(1,0,0).applyQuaternion(a),zaxis=V(0,0,1).applyQuaternion(a);
   const W=Math.abs(axis.x)*w+Math.abs(zaxis.x)*d,D=Math.abs(axis.z)*w+Math.abs(zaxis.z)*d;
   colliders.push(new THREE.Box3(V(center.x-W/2,0,center.z-D/2),V(center.x+W/2,h,center.z+D/2)));
 }
 /* A closed, inflated cloth shell. Upper and lower surfaces share seam
    topology. Fine geometric wrinkles remain visible at every camera angle. */
 function shell(NX,NZ,top,bottom,uv=(u,v)=>[u,v]){
   const P=[],U=[],I=[],C=[],row=NZ+1,count=(NX+1)*row;
   for(let layer=0;layer<2;layer++)for(let i=0;i<=NX;i++)for(let j=0;j<=NZ;j++){
     const s=i/NX,t=j/NZ,q=(layer?bottom:top)(s,t);P.push(q.x,q.y,q.z);U.push(...uv(s,t));
     const f=.975+.025*Math.sin(s*11.2+t*4.1)*Math.sin(t*13.4-s*7.4);C.push(f,f,f);
   }
   for(let k=0;k<2;k++)for(let i=0;i<NX;i++)for(let j=0;j<NZ;j++){
     const a=k*count+i*row+j,b=a+row;if(!k)I.push(a,a+1,b,b,a+1,b+1);else I.push(a,b,a+1,b,b+1,a+1);
   }
   const edges=[];for(let j=0;j<NZ;j++)edges.push([j,j+1]);for(let i=0;i<NX;i++)edges.push([i*row+NZ,(i+1)*row+NZ]);
   for(let j=NZ;j>0;j--)edges.push([NX*row+j,NX*row+j-1]);for(let i=NX;i>0;i--)edges.push([i*row,(i-1)*row]);
   for(const [a,b] of edges)I.push(a,a+count,b,b,a+count,b+count);
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.setIndex(I);g.computeVertexNormals();return g;
 }
 // -------------------------------------------------- private bed
 const B=[8.12,0,-2.38],bed=group('私榻 · 可休息',...B,0,root,{type:'life',id:'sleep',label:'躺下休息',restPose:PRIVATE_REST_POSES.sleep});
 // Hand-rubbed frame, low mattress deck, mortise rails and an intimate raised
 // headboard. No overscaled canopy; the little room retains breathing space.
 for(const sx of [-1,1])for(const sz of [-1,1]){
   const xx=sx*.984,zz=sz*.548,H=sx===1?.925:.455;
   box(bed,xx,H/2,zz,.074,H,.074,elm,.010,'y');
   box(bed,xx,.062,zz,.084,.124,.084,dark,.006,'y');
   box(bed,xx,.347,zz,.095,.07,.095,trim,.006,'y');
   contact(bed,xx,.003,zz,.165,.16);
   if(sx===1){ball(bed,xx,H+.016,zz,.044,.030,.044,trim);box(bed,xx,H-.014,zz,.088,.022,.088,dark,.005)}
 }
 for(const sz of [-1,1]){
   box(bed,0,.313,sz*.547,2.018,.154,.059,elm,.008,'x');
   box(bed,0,.390,sz*.558,2.034,.034,.08,trim,.004,'x');
   box(bed,0,.246,sz*.549,2.018,.020,.043,dark,.003,'x');
   rod(bed,[-.946,.164,sz*.553],[.947,.164,sz*.553],.018,.018,dark,13);
 }
 for(const sx of [-1,1]){
   box(bed,sx*.988,.334,0,.067,.126,1.10,elm,.007,'z');
   box(bed,sx*.995,.405,0,.084,.031,1.12,trim,.005,'z');
 }
 // Fourteen slats underneath, visible through the narrow side gap.
 for(let j=0;j<14;j++)box(bed,-.914+j*.140,.398,0,.055,.022,1.04,inside,.002,'z');
 for(const yy of [.524,.788,.868])box(bed,.985,yy,0,.057,yy===.868?.045:.043,1.075,yy===.868?trim:elm,.006,'z');
 // Restrained, asymmetrically worn lattice-and-board headrest.
 for(const zz of [-.41,-.205,0,.205,.41]){
    box(bed,.956,.674,zz,.039,.267,.033,elm,.004,'y');
    box(bed,.972,.659,zz,.028,.198,.163,inside,.003,'y');
    box(bed,.947,.662,zz,.011,.163,.137,elm,.003,'y',{tone:.93+random()*.065});
 }
 box(bed,.957,.835,0,.045,.048,.744,elm,.006,'z');
 for(const sz of [-1,1])path(bed,[[.959,.827,sz*.36],[.955,.812,sz*.414],[.952,.80,sz*.46]],.012,trim,12,10);
 // Fitted mattress with piping and two subtly tufted mattress surface dips.
 const mattressTop=(s,t)=>{const u=(s-.5)*2,v=(t-.5)*2,edge=Math.pow(Math.abs(u),12)+Math.pow(Math.abs(v),12);
   const x=1.005*u*(1-.025*Math.pow(Math.abs(v),10)),z=.548*v*(1-.035*Math.pow(Math.abs(u),10)),y=.527-.017*clamp(edge,0,1)+.004*Math.sin(s*TAU*1.7)*Math.cos(t*TAU*2.2)-.008*Math.exp(-((u-.40)**2+(v-.05)**2)/.12);
   return V(x,y,z)};
 const mattressBottom=(s,t)=>{const p=mattressTop(s,t);return V(p.x*.994,.408+.011*(Math.pow(Math.abs(2*s-1),9)+Math.pow(Math.abs(2*t-1),9)),p.z*.994)};
 add(bed,shell(58,38,mattressTop,mattressBottom,(s,t)=>[s*2.01/.27,t*1.096/.27]),ticking,V(),ID,ONE,{tone:1});
 const rim=[];for(let i=0;i<=36;i++)rim.push(mattressTop(i/36,0));for(let j=1;j<=25;j++)rim.push(mattressTop(1,j/25));for(let i=35;i>=0;i--)rim.push(mattressTop(i/36,1));for(let j=24;j>=0;j--)rim.push(mattressTop(0,j/25));path(bed,rim.map(v=>v.clone().add(V(0,-.003,0))),.0025,seam,160,8,{tone:1});
 // Loose bedcover: non-planar folds and gravitational side/foot drape,
 // thickness throughout, fine PBR linen weave and real stitched hem.
 function quiltPoint(s,t){
   const a=2*t-1,x0=-1.053+1.53*s+.025*Math.sin(t*TAU*1.3+s*3)*Math.pow(s,3)+Math.pow(s,6)*(.067*Math.exp(-Math.pow((t-.75)/.16,2))-.039*Math.exp(-Math.pow((t-.26)/.14,2))),
     z0=.705*a+.027*Math.sin(s*TAU*1.65+t*1.9),side=Math.max(0,Math.abs(z0)-.545)/.19,foot=Math.max(0,-1.0-x0)/.10;
   const x=x0< -1.0?-1.0-.077*Math.sin(Math.min(1,foot)*Math.PI/2):x0,z=Math.abs(z0)>.545?Math.sign(z0)*(.545+.084*Math.sin(Math.min(1,side)*Math.PI/2)):z0;
   const tEdge=Math.pow(Math.abs(a),4),w=1-.41*tEdge;
   let wrinkle=.014*Math.sin(19*s+2.7*Math.sin(t*8))*Math.sin(t*Math.PI)*w;
   wrinkle+=.018*Math.sin(t*27+s*4.6)*Math.exp(-Math.pow((s-.75)/.25,2))*w;
   wrinkle+=.035*Math.exp(-Math.pow((s-.65)/.16,2)-Math.pow((t-.34)/.18,2))+.028*Math.exp(-Math.pow((s-.31)/.13,2)-Math.pow((t-.70)/.14,2));
   wrinkle+=.0045*Math.sin(s*21+2*Math.sin(s*7)+t*13)*Math.sin(s*Math.PI)*Math.pow(Math.abs(a),5);
   // Uneven settling at a pulled corner and a diagonal ridge from use.
   wrinkle+=.042*Math.exp(-Math.pow((t-.53+.21*(s-.47))/.080,2))*Math.exp(-Math.pow((s-.52)/.31,2));
   wrinkle-=.010*Math.exp(-Math.pow((t-.46+.21*(s-.47))/.047,2))*Math.exp(-Math.pow((s-.50)/.30,2));
   wrinkle+=.013*Math.sin(19*t+s*5.5)*Math.exp(-Math.pow((s-.81)/.11,2))*w;
   for(const q of [.15,.42,.69,.85])wrinkle-=.0026*Math.exp(-Math.pow((t-q)/.015,2));
   const hang=.182+.031*Math.sin(s*5.0+.8)+.036*Math.exp(-Math.pow((s-.15)/.21,2));
   const y=.576+wrinkle-hang*Math.pow(clamp(side,0,1.1),1.25)-.123*Math.pow(clamp(foot,0,1),1.15);
   return V(x,y,z);
 }
 function quiltBottom(s,t){const q=quiltPoint(s,t);const e=clamp(9*Math.min(s,1-s,t,1-t),0,1);return V(q.x*.998,q.y-(.015+.025*e+.007*e*Math.sin(s*TAU)*Math.sin(t*Math.PI)),q.z*.998)}
 add(bed,shell(85,60,quiltPoint,quiltBottom,(s,t)=>[s*1.53/.27,t*1.40/.27]),cotton,V(),ID,ONE,{tone:1.04});
 const hem=[];for(let i=0;i<=64;i++)hem.push(quiltPoint(i/64,0));for(let j=1;j<=48;j++)hem.push(quiltPoint(1,j/48));for(let i=63;i>=0;i--)hem.push(quiltPoint(i/64,1));for(let j=47;j>=0;j--)hem.push(quiltPoint(0,j/48));
 path(bed,hem.map(v=>v.clone().add(V(0,-.008,0))),.0034,blueSeam,232,10,{tone:1.01});
 // Seam channels are sewn into the cloth geometry itself. Separate subpixel
 // thread tubes shimmer in oblique views; the fine PBR weave and real
 // padded channels retain the authentic texture without false glitter.
 // A turned-back natural linen collar, lifting and bunching irregularly at
 // the head of the cover. Both surfaces remain attached to the cover.
 // This turned edge follows the same parameterisation as the underlying
 // blanket. Lower surface always lies above the blue quilt, even over its
 // deepest wrinkles; no cream material may clip through the quilt.
 const turnTop=(s,t)=>{const p=quiltPoint(.83+.17*s,t),w=Math.sin(s*Math.PI);return V(p.x,p.y+.006+.024*w+.006*w*Math.sin(t*17+s*6),p.z)};
 const turnBottom=(s,t)=>{const p=quiltPoint(.83+.17*s,t);return V(p.x,p.y+.0016+.003*Math.sin(s*Math.PI),p.z)};
 add(bed,shell(22,56,turnTop,turnBottom,(s,t)=>[s*.29/.27,t*1.40/.27]),foldCloth,V(),ID,ONE,{tone:1.02});
 const collar=[];for(let i=0;i<=70;i++)collar.push(turnTop(0,i/70));path(bed,collar,.0026,seam,72,8,{tone:1.00});
 // Slightly crushed pillow, with the natural central depression, side-seam,
 // and tiny edge gathers caused by stuffing. Not an inflated box.
 const pgroup=group('枕上有淺凹',.719,0,.023,-.105,bed);
 function pillowTop(s,t){const u=2*s-1,v=2*t-1,e=Math.pow(Math.abs(u),2.6)+Math.pow(Math.abs(v),2.6),b=Math.pow(Math.max(0,1-u*u),.66)*Math.pow(Math.max(0,1-v*v),.66);
   const x=.208*u*(1-.085*Math.pow(Math.abs(v),8)),z=.335*v*(1-.09*Math.pow(Math.abs(u),8));
   const depression=.025*Math.exp(-Math.pow((u+.08)/.48,2)-Math.pow((v-.09)/.51,2)),gather=.0045*Math.sin(v*43+u*9)*Math.pow(Math.abs(u),6);
   return V(x,.551+.085*Math.pow(b,.66)-depression+gather,z)}
 function pillowUnder(s,t){const p=pillowTop(s,t);return V(p.x,.532+.011*(Math.pow(Math.abs(2*s-1),6)+Math.pow(Math.abs(2*t-1),6)),p.z)}
 add(pgroup,shell(50,58,pillowTop,pillowUnder,(s,t)=>[s*.416/.27,t*.67/.27]),ticking,V(),ID,ONE,{tone:1.05});
 const pRim=[];for(let i=0;i<=26;i++)pRim.push(pillowTop(i/26,0));for(let j=1;j<=34;j++)pRim.push(pillowTop(1,j/34));for(let i=25;i>=0;i--)pRim.push(pillowTop(i/26,1));for(let j=33;j>=0;j--)pRim.push(pillowTop(0,j/34));path(pgroup,pRim.map(v=>v.add(V(0,-.014,0))),.0020,seam,118,8,{tone:1.03});
 collider(bed,2.12,1.24,.96);
 // One cherished real period album leaf, not a roomful of ornaments.
 // The Met Open Access image is verified public domain, object 36090.
 const picture=group('案主印藏 · 葉欣白鶴山',8.02,1.56,-3.117,0);
 box(picture,0,0,0,.792,.642,.028,elm,.004,'x');
 box(picture,0,0,.017,.739,.588,.008,foldCloth,.001,'x',{uv:[2.7,2.2],tone:.94});
 add(picture,new THREE.PlaneGeometry(.686,.538),artMat,V(0,0,.023),ID,ONE,{tone:1.08,off:[0,0]});
 for(const sy of [-1,1])box(picture,0,sy*.308,.023,.790,.025,.022,trim,.004,'x');
 for(const sx of [-1,1])box(picture,sx*.382,0,.023,.025,.594,.022,trim,.004,'y');
 path(picture,[[-.286,.315,-.002],[0,.402,-.015],[.286,.315,-.002]],.00145,blueSeam,30,6,{tone:.70});
 ball(picture,0,.406,-.010,.007,.007,.004,brass);
 // -------------------------------------------------- bedside table, robe and bedside mat
 function cabinet(g,w,h,d,drawers=2){
   box(g,0,h-.022,0,w,.044,d,trim,.007,'x');box(g,0,.115,0,w-.022,.038,d-.024,dark,.004,'x');
   for(const s of [-1,1]){
     box(g,s*(w/2-.023),(h+.13)/2,0,.041,h-.13,d-.025,elm,.004,'y');box(g,s*(w/2-.023),.068,0,.058,.136,d-.035,elm,.006,'y');
     contact(g,s*(w/2-.025),.003,d*.31,.13,.16);contact(g,s*(w/2-.025),.003,-d*.31,.13,.16);
   }
   box(g,0,(h+.12)/2,-d/2+.025,w-.07,h-.15,.040,inside,.003,'y');
   const step=(h-.18)/drawers;
   for(let k=0;k<drawers;k++){
     const cy=.15+step*(k+.5);
     box(g,0,cy,d/2-.022,w-.105,step-.012,.034,elm,.005,'x');
     box(g,0,cy,d/2-.001,w-.155,step-.059,.010,trim,.003,'x');
     ball(g,0,cy,d/2+.010,.016,.015,.0061,brass);
     const r=new THREE.TorusGeometry(.016,.003,9,24);add(g,r,brass,V(0,cy-.015,d/2+.019),rot(.16,0,0));
   }
 }
 // Distinct small practical oil lights. Their real light anchors are handed
 // to the environment engine; the shade emission is animated by the same state.
 function lamp(g,x,y,z,s=1){
   function T(p,m,seg=48){turn(g,x,y,z,p.map(([r,h])=>[r*s,h*s]),m,seg)}
   // Turned antique bronze drip tray, hollow cup and wax stick with a melted
   // uneven rim, pooled wax, drips and a genuinely separate blackened wick.
   T([[0,0],[.056,0],[.065,.005],[.063,.012],[.046,.018],[.022,.024],[.018,.033],[.025,.048],[.030,.055],[.058,.063],[.062,.070],[.057,.074],[.036,.072],[.023,.069],[.023,.086],[.027,.091],[.024,.098],[.020,.097]],brass);
   T([[0,.089],[.020,.089],[.023,.096],[.022,.110],[.022,.216],[.022,.239],[.020,.243],[.016,.239],[.012,.232],[.007,.231],[0,.231]],waxMat,58);
   for(const [a,len]of [[.35,.047],[2.6,.080],[4.51,.033]]){
     const xx=x+.0215*s*Math.cos(a),zz=z+.0215*s*Math.sin(a);
     path(g,[[xx,y+.238*s,zz],[x+.0235*s*Math.cos(a+.1),y+(.238-len*.6)*s,z+.0235*s*Math.sin(a+.1)],[x+.023*s*Math.cos(a+.18),y+(.238-len)*s,z+.023*s*Math.sin(a+.18)]],.0027*s,waxMat,16,9,{tone:1.03});
     ball(g,x+.023*s*Math.cos(a+.18),y+(.238-len)*s,z+.023*s*Math.sin(a+.18),.0032*s,.0061*s,.0032*s,waxMat);
   }
   ball(g,x+.022*s,y+.074*s,z-.014*s,.013*s,.003*s,.009*s,waxMat);
   path(g,[[x,y+.231*s,z],[x-.0015*s,y+.243*s,z+.001*s],[x+.001*s,y+.248*s,z+.003*s]],.0013*s,wickMat,12,7);
   T([[0,.244],[.0045,.247],[.0066,.256],[.0051,.267],[.0028,.276],[0,.292]],flame,28);
   T([[0,.245],[.0026,.249],[.0033,.256],[.0014,.264],[0,.269]],flameCore,24);
   contact(g,x,y+.0007,z,.15*s,.14*s);
 }
 const night=group('小小床頭櫃',8.86,0,-1.31,-Math.PI/2);
 cabinet(night,.48,.61,.43,2);
 // The unique movable wax candle starts on this clear bedside tabletop.
 // It is created and carried by the navigation/lighting module, not duplicated here.
 // A small ivory pouch and one used cloth folded imperfectly beside the lamp.
 const pouch=group('香囊小袋',-.115,0,.12,-.13,night);
 const bagTop=(u,v)=>V((u-.5)*.116*(1-.1*Math.pow(Math.abs(2*v-1),6)),.617+.027*Math.sin(u*Math.PI)*Math.sin(v*Math.PI), (v-.5)*.085);
 const bagBot=(u,v)=>{let p=bagTop(u,v);return V(p.x,.612,p.z)};
 add(pouch,shell(18,15,bagTop,bagBot,(u,v)=>[u*.116/.27,v*.085/.27]),foldCloth,V(),ID,ONE,{tone:.93});
 path(pouch,[[-.02,.634,-.033],[.02,.635,-.035],[.047,.626,-.046],[.066,.619,-.039]],.0018,blueSeam,18);
 collider(night,.48,.43,.625);
 surface('private-nightstand','私房床頭幾',8.86,.610,-1.31,.48,.43,-Math.PI/2,[{offset:[0,0],radius:.07},{offset:[-.115,.12],radius:.07}]);
 // A narrow lived-in bed-side runner; turned fringe, very low silhouette and
 // subtly irregular handwoven edge. A pair of soft house slippers.
 const rug=group('床前粗麻毯',7.87,0,-1.235,.04);
 const rugTop=(u,v)=>V((u-.5)*1.59+.004*Math.sin(v*23),(0.006+.0015*Math.sin(u*9)*Math.sin(v*13)+.008*Math.exp(-Math.pow((u-.98)/.03,2))*Math.sin(v*Math.PI)),(v-.5)*.63+.003*Math.sin(u*27));
 const rugBot=(u,v)=>{const p=rugTop(u,v);return V(p.x,.0015,p.z)};
 const rugGeo=shell(60,52,rugTop,rugBot,(u,v)=>[u*1.59/.27,v*.63/.27]),rc=rugGeo.attributes.color,ru=rugGeo.attributes.uv;
 for(let i=0;i<rc.count;i++){const t=ru.getY(i)*.27/.63,d=Math.min(t,1-t),f=Math.abs(d-.072)<.014?.70:Math.abs(d-.115)<.009?.82:1;rc.setXYZ(i,rc.getX(i)*f,rc.getY(i)*f,rc.getZ(i)*(f*.99));}
 add(rug,rugGeo,rugMat,V(),ID,ONE,{tone:.94});
 for(const e of [0,1]){const a=[];for(let i=0;i<=36;i++)a.push(rugTop(e,i/36).add(V(0,.0015,0)));path(rug,a,.002,seam,36,6,{tone:.91});
    for(let i=0;i<42;i++){const p=rugTop(e,i/41),sign=e?1:-1;path(rug,[p,p.clone().add(V(sign*.018,.0004,.0008*Math.sin(i))),p.clone().add(V(sign*(.026+.008*random()),-.002,.002*Math.sin(i*4)))],.0007,seam,6,5,{tone:.86+.12*random()})}}
 const shoes=group('日常布拖鞋',7.62,0,-1.165,.10);
 function slipper(parent,x,z,angle){
   const g=group('室內布履',x,0,z,angle,parent);
   const sh=new THREE.Shape();sh.moveTo(-.040,-.113);sh.bezierCurveTo(-.055,-.064,-.052,.058,-.039,.108);sh.bezierCurveTo(-.022,.134,.027,.132,.045,.096);sh.bezierCurveTo(.055,.047,.053,-.052,.037,-.113);sh.quadraticCurveTo(0,-.124,-.04,-.113);
   let geo=new THREE.ExtrudeGeometry(sh,{depth:.009,bevelEnabled:true,bevelThickness:.003,bevelSize:.003,bevelSegments:3,curveSegments:16});
   add(g,geo,sole,V(0,.010,0),rot(-Math.PI/2,0,0));
   geo=new THREE.ShapeGeometry(sh,20);add(g,geo,foldCloth,V(0,.023,0),rot(-Math.PI/2,0,0),ONE,{uv:[.4,.8],tone:.90});
   const P=[],U=[],Ix=[],NX=24,NZ=30;
   for(let i=0;i<=NX;i++)for(let j=0;j<=NZ;j++){
     const u=(i/NX-.5)*2,t=j/NZ,z=-.113+.139*t,w=.049*(.44+.56*Math.sin(Math.PI*Math.min(.99,.22+.68*t)));
     const y=.020+.049*Math.pow(Math.max(0,1-u*u),.61)*Math.sin(Math.PI*clamp(.05+.78*t,0,1))+.004*Math.sin(t*17+u*5);
     P.push(u*w,y,z);U.push(i/NX*.36,t*.51)
   }
   for(let i=0;i<NX;i++)for(let j=0;j<NZ;j++){const a=i*(NZ+1)+j,b=a+NZ+1;Ix.push(a,a+1,b,b,a+1,b+1)}
   geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(P,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));geo.setIndex(Ix);geo.computeVertexNormals();add(g,geo,robeMat,V(),ID,ONE,{tone:.88});contact(g,0,.008,0,.13,.27);
 }
 slipper(shoes,-.077,-.01,-.16);slipper(shoes,.072,.043,.13);
 // ----------------------------------------------- modest personal bookcase
 const shelf=group('小藏書櫃 · 日常用',5.65,0,-2.875,0);
 const SW=1.52,SD=.35;
 for(const sx of [-1,1]){
    box(shelf,sx*.727,.974,0,.073,1.882,.348,elm,.008,'y');
    box(shelf,sx*.728,.083,0,.08,.166,.356,dark,.007,'y');contact(shelf,sx*.728,.003,.121,.16,.14);contact(shelf,sx*.728,.003,-.12,.16,.15);
 }
 // Continuous substrate behind the individual back boards: their true
 // 3 mm join grooves remain, but no white plaster can leak through an open
 // side gap or between stacked boards when grazing the cabinet.
 box(shelf,0,1.065,-.171,1.415,1.59,.017,inside,.001,'y',{tone:.91});
 for(let i=0;i<6;i++)box(shelf,(i-2.5)*.223,1.065,-.154,.220,1.57,.027,inside,.002,'y');
 box(shelf,0,.213,0,1.396,.22,.316,inside,.004,'x');
 for(const sx of [-1,1]){box(shelf,sx*.348,.220,.164,.68,.179,.032,elm,.004,'x');box(shelf,sx*.348,.220,.182,.59,.120,.010,trim,.004,'x');const q=new THREE.TorusGeometry(.016,.0026,8,24);add(shelf,q,brass,V(sx*.348,.235,.196),rot(.16,0,0))}
 const levels=[.40,.88,1.35,1.83];
 for(const y of levels){box(shelf,0,y-.020,0,1.40,.040,.34,elm,.004,'x');box(shelf,0,y-.020,.172,1.435,.024,.017,trim,.003,'x')}
 box(shelf,0,1.892,0,1.555,.083,.382,elm,.008,'x');box(shelf,0,1.944,0,1.574,.026,.393,dark,.005,'x');
 // Quiet, incomplete shelves: books look handled, with empty places for
 // volumes the visitor actually brings from the public collection.
 function upright(g,x,y,z,which,tilt=0,h=.236,w=.152){
   const b=group('線裝冊 · 靜物',x,y+h/2,z,0,g);b.rotation.z=tilt;
   box(b,0,0,-.010,w-.006,h-.006,.020,pages,.001,'y',{uv:[1.1,.6]});box(b,0,0,.005,w+.004,h+.004,.006,foldCloth,.001,'y',{tone:.74});
   add(b,new THREE.PlaneGeometry(w+.002,h+.002),cover,V(0,0,.009),ID,ONE,{atlas:which,tone:.98,off:[0,0]});
   for(const t of [-.35,-.12,.15,.37])rod(b,[w*.47,h*t,-.022],[w*.49,h*t,.012],.0008,.0008,seam,6,{tone:1.08});
 }
 upright(shelf,-.49,.885,.117,2,-.035,.224,.149);upright(shelf,-.282,.885,.123,4,.06,.247,.165);
 upright(shelf,.11,1.355,.126,0,-.075,.238,.165);upright(shelf,.33,1.355,.125,1,.035,.234,.154);
 function stack(g,x,y,z,n,k=0){
   for(let i=0;i<n;i++){
     const b=group('疊冊',x+(random()-.5)*.045,y+i*.026,z+(random()-.5)*.027,(random()-.5)*.13,g);
     const w=.188+random()*.026,d=.246+random()*.026;
     box(b,0,.010,0,w,.018,d,pages,.001,'x',{uv:[1.2,.7]});box(b,0,.022,0,w+.005,.005,d+.006,foldCloth,.001,'x',{tone:.78});
     add(b,new THREE.PlaneGeometry(w+.002,d+.002),cover,V(0,.0255,0),rot(-Math.PI/2,0,0),ONE,{atlas:(k+i)%6,tone:.97,off:[0,0]});
   }
 }
 stack(shelf,-.54,.403,-.006,5,0);stack(shelf,.38,.403,.016,3,3);stack(shelf,.38,.884,.020,3,1);stack(shelf,-.42,1.355,.001,2,5);
 // Hand-woven cloth-bound box on the lower open shelf, with visible seams.
 box(shelf,-.03,.487,-.009,.237,.168,.251,rugMat,.008,'x',{uv:[.85,.72],tone:.83});
 box(shelf,-.03,.571,-.009,.257,.021,.265,trim,.004,'x');
 rod(shelf,[-.03,.49,.126],[-.03,.513,.126],.008,.008,brass,15);
 collider(shelf,1.57,.39,1.96);
 surface('private-shelf-40','私房下層書架',5.65,.40,-2.875,1.39,.322,0,[{offset:[-.54,0],width:.25,depth:.28},{offset:[.38,.016],width:.25,depth:.28},{offset:[-.03,-.009],width:.26,depth:.27}]);
 surface('private-shelf-88','私房中層書架',5.65,.88,-2.875,1.39,.322,0,[{offset:[-.49,.117],width:.17,depth:.04},{offset:[-.282,.123],width:.18,depth:.04},{offset:[.38,.02],width:.25,depth:.28}]);
 surface('private-shelf-135','私房上層書架',5.65,1.35,-2.875,1.39,.322,0,[{offset:[.11,.126],width:.18,depth:.04},{offset:[.33,.125],width:.17,depth:.04},{offset:[-.42,.001],width:.26,depth:.27}]);
 surface('private-shelf-top','私房櫃頂',5.65,1.957,-2.875,1.54,.373,0);
 // ------------------------------------------------- compact writing desk
 const desk=group('南窗小書案',6.90,0,.99,0);
 const W=1.42,D=.65,T=.76;
 box(desk,0,T-.025,0,W,.05,D,elm,.010,'x');
 box(desk,0,T-.051,0,W-.024,.014,D-.025,trim,.004,'x');
 for(const sx of [-1,1])for(const sz of [-1,1]){
    const xx=sx*(W/2-.081),zz=sz*(D/2-.073);
    rod(desk,[xx+sx*.013,.064,zz+sz*.012],[xx,T-.069,zz],.023,.035,elm,4);box(desk,xx+sx*.012,.038,zz+sz*.010,.061,.076,.057,dark,.007,'y');box(desk,xx,.674,zz,.082,.065,.073,trim,.006,'y');
    contact(desk,xx+sx*.012,.003,zz+sz*.010,.145,.14);
 }
 for(const sz of [-1,1]){box(desk,0,.653,sz*(D/2-.071),W-.157,.102,.036,elm,.006,'x');box(desk,0,.600,sz*(D/2-.073),W-.172,.014,.025,trim,.003,'x')}
 for(const sx of [-1,1]){box(desk,sx*.635,.652,0,.039,.100,D-.142,elm,.005,'z');rod(desk,[sx*.632,.206,-.249],[sx*.632,.206,.249],.015,.015,dark)}
 // Two shallow use-worn drawers on the near side (negative z) and a lip.
 for(const sx of [-1,1]){
    const xx=sx*.306;
    box(desk,xx,.650,-.274,.588,.084,.024,elm,.004,'x');box(desk,xx,.650,-.289,.526,.057,.011,dark,.003,'x');
    box(desk,xx,.650,-.296,.498,.041,.009,elm,.002,'x');
    const r=new THREE.TorusGeometry(.013,.0026,9,20);add(desk,r,brass,V(xx,.640,-.309),rot(-.12,0,0));
 }
 // Worn desk pad deliberately small rather than a perfect showroom cloth.
 const padTop=(s,t)=>V((s-.5)*.58-.035,.7618+.0012*Math.sin(s*8)*Math.sin(t*7),(t-.5)*.40-.090);
 const padBottom=(s,t)=>{const p=padTop(s,t);return V(p.x,.7598,p.z)};
 add(desk,shell(26,20,padTop,padBottom,(s,t)=>[s*.58/.27,t*.40/.27]),robeMat,V(),ID,ONE,{tone:.73});
 // Half-read clothbound book: real pages arch at the sewn spine and curve
 // near a turned-up outer corner; exact historical 陋室銘 in visible text.
 const open=group('半讀陋室銘',-.027,.764,-.072,Math.PI+.055,desk);
 box(open,0,.006,0,.422,.012,.281,robeMat,.003,'x',{uv:[1.1,.9],tone:.83});
 const pageShape=(side)=>{const P=[],U=[],Ix=[],NX=32,NZ=34;
   for(let i=0;i<=NX;i++)for(let j=0;j<=NZ;j++){
     const t=i/NX,v=j/NZ,x=side*(.009+.198*t),z=(v-.5)*.265;
     const y=.0223+.023*Math.exp(-t*8)+.004*Math.sin(Math.PI*t)+.009*Math.pow(t,5)*Math.pow(1-v,5)+.0007*Math.sin(11*v+13*t);
     P.push(x,y,z);U.push(side>0?t:1-t,1-v);
   }
   for(let i=0;i<NX;i++)for(let j=0;j<NZ;j++){const a=i*(NZ+1)+j,b=a+NZ+1;if(side===1)Ix.push(a,a+1,b,b,a+1,b+1);else Ix.push(a,b,a+1,b,b+1,a+1)}
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(Ix);g.computeVertexNormals();return g};
 for(const s of [-1,1]){
   box(open,s*.107,.014,0,.202,.013,.268,pages,.002,'x',{uv:[1.1,.8]});
   add(open,pageShape(s),s===1?pageRight:pageLeft,V(),ID,ONE,{tone:1.01,off:[0,0]});
 }
 path(open,[[0,.039,-.133],[0,.040,0],[0,.039,.133]],.0017,seam,14,7,{tone:.84});
 // Silk ribbon bookmark resting at an angle, not a perfect perpendicular.
 path(open,[[.058,.025,.09],[.061,.025,.132],[.081,.019,.17],[.09,.013,.188]],.0031,blueSeam,18,6,{tone:.68});
 // A real ceramic cup with inner wall and tea, a lid set beside it and a pen.
 const cupX=.465,cupZ=-.018;
 turn(desk,cupX,T,cupZ,[[0,.002],[.022,.002],[.027,.006],[.029,.014],[.037,.028],[.039,.055],[.036,.068],[.032,.072],[.029,.07],[.032,.059],[.032,.039],[.025,.019],[.013,.012],[0,.011]],celadon,56,{tone:1.02});
 turn(desk,cupX,T,cupZ,[[.030,.045],[.028,.046],[0,.046]],tea,44,{tone:1.02});
 turn(desk,cupX,T,cupZ,[[.024,0],[.030,.003],[.030,.010],[.026,.014]],clay,36,{tone:1.02});
 turn(desk,.549,T,.048,[[0,0],[.025,.003],[.039,.010],[.041,.013],[.031,.018],[.010,.024],[.012,.031],[.008,.034],[0,.034]],celadon,42);
 contact(desk,cupX,T+.0006,cupZ,.103,.101);
 // Long, slender brush and small stone rest to one side of the book.
 const pen=group('隨手放下的筆',-.392,0,-.043,.19,desk);
 rod(pen,[-.082,.769,0],[.068,.769,0],.0037,.0041,trim,12);
 rod(pen,[.068,.769,0],[.088,.769,0],.0045,.0044,black,12);
 rod(pen,[.088,.769,0],[.118,.769,0],.005,.0009,black,12);
 box(desk,-.470,.766,.078,.102,.010,.039,black,.003,'x');
 lamp(desk,-.59,T,.110,1.0);
 // Orchid in a weathered Longquan-style pot, individual leaf shapes,
 // curvature, longitudinal veins and living asymmetry. No polygon billboard.
 const orchid=group('窗下一盆蘭',.565,T,.192,0,desk);
 turn(orchid,0,0,0,[[0,.001],[.039,.001],[.045,.008],[.052,.014],[.059,.029],[.068,.077],[.069,.098],[.064,.108],[.058,.108],[.057,.102],[.060,.091],[.050,.046],[.040,.019],[0,.017]],celadon,60,{tone:.88});
 turn(orchid,0,0,0,[[.058,.083],[.053,.086],[0,.086]],earth,46,{tone:.88});
 for(let i=0;i<13;i++)ball(orchid,(random()-.5)*.075,.086+random()*.003,(random()-.5)*.075,.004+random()*.003,.003,.004,earth,{color:0x8b7a60,tone:1});
 for(let k=0;k<18;k++){
    const a=k*2.399963+random()*.35,L=.18+random()*.235,sway=.075+random()*.15,H=.17+random()*.18,wide=.007+random()*.009;
    const geoP=[],geoU=[],geoIx=[],geoC=[],NN=32,SS=6,dir=V(Math.cos(a),0,Math.sin(a)),right=V(-dir.z,0,dir.x),veins=[];
    function cp(t){return V(dir.x*(.007+sway*t*t),.087+H*Math.sin(t*Math.PI*.72)+.022*t,dir.z*(.007+sway*t*t))}
    for(let i=0;i<=NN;i++){const t=i/NN,c=cp(t),w=wide*Math.pow(Math.sin(Math.PI*t),.77)*(1-.36*t);veins.push(c.clone().add(V(0,.001,0)));
      for(let j=0;j<=SS;j++){const u=(j/SS-.5)*2,p=c.clone().addScaledVector(right,w*u).add(V(0,.005*(1-u*u)*Math.sin(t*Math.PI),0));geoP.push(...p.toArray());geoU.push(i/NN,j/SS);
       const col=new THREE.Color(k%4===0?0x576b43:k%3===0?0x638449:0x435f3d),f=.90+.1*Math.sin(t*2.2)+.06*(1-Math.abs(u));geoC.push(col.r*f,col.g*f,col.b*f);
      }
    }
    for(let i=0;i<NN;i++)for(let j=0;j<SS;j++){const a=i*(SS+1)+j,b=a+SS+1;geoIx.push(a,a+1,b,b,a+1,b+1)}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(geoP,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(geoU,2));g.setAttribute('color',new THREE.Float32BufferAttribute(geoC,3));g.setIndex(geoIx);g.computeVertexNormals();add(orchid,g,leaf,V(),ID,ONE,{tone:1});path(orchid,veins,.00052,leafStem,32,5,{tone:.96});
 }
 contact(desk,.565,T+.0008,.192,.17,.16);
 collider(desk,W,D,.77);
 surface('private-desk','私房南窗小書案',6.90,T,.99,W,D,0,[{offset:[-.59,.11],radius:.074},{offset:[-.027,-.072],width:.43,depth:.29},{offset:[.465,-.018],radius:.055},{offset:[.565,.192],radius:.077}]);
 // Chair is modest, casually angled away from a half-read book.
 const chair=group('未推回的讀書椅',6.91,0,.181,Math.PI-.19,root,{type:'life',id:'sit-private',label:'坐下读书',restPose:PRIVATE_REST_POSES['sit-private']});
 for(const sx of [-1,1])for(const sz of [-1,1]){
   rod(chair,[sx*.198,.013,sz*.188],[sx*.176,.437,sz*.168],.016,.024,elm,14);
   contact(chair,sx*.198,.003,sz*.188,.10,.10);
 }
 for(const sz of [-1,1]){rod(chair,[-.19,.184,sz*.18],[.19,.184,sz*.18],.011,.011,trim);box(chair,0,.422,sz*.183,.444,.052,.046,elm,.006,'x')}
 for(const sx of [-1,1]){rod(chair,[sx*.19,.191,-.18],[sx*.19,.191,.18],.011,.011,trim);box(chair,sx*.204,.422,0,.037,.052,.38,elm,.006,'z')}
 box(chair,0,.441,0,.392,.031,.356,trim,.006,'x');
 const cushTop=(u,v)=>V((u-.5)*.383,.461+.014*Math.sin(u*Math.PI)*Math.sin(v*Math.PI)-.006*Math.exp(-Math.pow((u-.57)/.27,2)-Math.pow((v-.45)/.28,2)),(v-.5)*.339);
 const cushBottom=(u,v)=>{const p=cushTop(u,v);return V(p.x,.448,p.z)};
 add(chair,shell(32,24,cushTop,cushBottom,(u,v)=>[u*.383/.27,v*.339/.27]),robeMat,V(),ID,ONE,{tone:.84});
 for(const sx of [-1,1])path(chair,[[sx*.178,.426,.163],[sx*.177,.585,.183],[sx*.181,.748,.217],[sx*.182,.871,.236]],.020,elm,32,11);
 path(chair,[[-.212,.853,.235],[-.139,.882,.25],[0,.890,.254],[.139,.881,.25],[.212,.853,.235]],.022,trim,36,12);
 for(const x of [-.107,0,.105])path(chair,[[x,.457,.164],[x*.88,.591,.173],[x,.737,.209],[x,.866,.248]],.012,elm,26,10);
 box(chair,0,.684,.203,.253,.027,.035,elm,.005,'x');
 collider(chair,.46,.45,.92);
 // A simple wall peg rail and casually draped robe on western wall away
 // from the connecting door; an inhabitation detail, not ornament display.
 const hooks=group('牆側掛布巾',4.485,0,.25,Math.PI/2);
 box(hooks,0,1.61,0,.49,.073,.046,elm,.008,'x');
 for(const p of [-.175,0,.175]){rod(hooks,[p,1.61,.023],[p,1.622,.072],.008,.010,dark,13);ball(hooks,p,1.622,.074,.015,.012,.013,trim)}
 const coatTop=(s,t)=>{const u=(s-.5)*2,x=u*(.16+.075*t)+.025*Math.sin(t*4),y=1.63-.76*t+.017*Math.sin(u*9)*t,z=.048+.055*(1-u*u)+.033*Math.sin(u*8+t*4)+.025*t;
   return V(x,y,z)};
 const coatBack=(s,t)=>{const p=coatTop(s,t);return V(p.x,p.y,p.z-.009)};
 // Our generic shell makes y-vertical folds here, so both faces use double-sided linen.
 add(hooks,shell(38,47,coatTop,coatBack,(s,t)=>[s*.45/.27,t*.76/.27]),robeMat,V(),ID,ONE,{tone:.68});
 const seamLine=[];for(let i=0;i<=45;i++)seamLine.push(coatTop(.52,i/45).add(V(0,0,.002)));path(hooks,seamLine,.0011,seam,48,6,{tone:.77});
 // ------------------------------------------------- end batch, metadata
 // Flatten joint-local detail into each furniture's parent material batch.
 // This keeps scanned maps and every stitch/crease while reducing CPU draw
 // calls, retaining the sleep interaction ancestor and all navigation boxes.
 root.updateMatrixWorld(true);
 const merged=new Map(),mx=new THREE.Matrix4(),nm=new THREE.Matrix3();
 for(const [g,by] of batches){
   let owner=g;while(owner.parent&&owner.parent!==root)owner=owner.parent;
   let dst=merged.get(owner);if(!dst)merged.set(owner,dst=new Map());
   mx.copy(owner.matrixWorld).invert().multiply(g.matrixWorld);nm.getNormalMatrix(mx);
   for(const [m,b] of by){
     let d=dst.get(m);if(!d)dst.set(m,d={p:[],n:[],u:[],c:[],i:[]});
     const base=d.p.length/3;
     for(let i=0;i<b.p.length;i+=3){p.fromArray(b.p,i).applyMatrix4(mx);n.fromArray(b.n,i).applyMatrix3(nm).normalize();d.p.push(p.x,p.y,p.z);d.n.push(n.x,n.y,n.z)}
     for(const u of b.u)d.u.push(u);for(const c of b.c)d.c.push(c);for(const i of b.i)d.i.push(base+i);
   }
 }
 batches.clear();
 for(const [g,by] of merged)for(const [m,b] of by){
   const geom=new THREE.BufferGeometry();geom.setAttribute('position',new THREE.Float32BufferAttribute(b.p,3));geom.setAttribute('normal',new THREE.Float32BufferAttribute(b.n,3));geom.setAttribute('uv',new THREE.Float32BufferAttribute(b.u,2));if(m.vertexColors)geom.setAttribute('color',new THREE.Float32BufferAttribute(b.c,3));geom.setIndex(b.i);geom.computeBoundingBox();geom.computeBoundingSphere();geoList.push(geom);
   const mesh=new THREE.Mesh(geom,m);mesh.name=m.name;mesh.castShadow=!m.transparent&&m!==shade&&m!==flame&&m!==flameCore;mesh.receiveShadow=!m.transparent;g.add(mesh);
 }
 const stations={
   study:{name:'私房',position:[5.10,1.55,-1.60],target:[7.82,1.02,-.55]},
   privateDesk:{name:'窗下書案',position:[6.30,1.45,-.13],target:[6.90,.80,.99]},
   bed:{name:'寢榻',position:[6.50,1.45,-1.04],target:[8.12,.61,-2.38]},
   sleep:{name:'休息',position:[7.15,1.35,-1.00],target:[8.12,.61,-2.38]},
   privateShelf:{name:'私房藏書',position:[5.65,1.47,-1.63],target:[5.65,1.20,-2.875]}
 };
 const lampAnchors=[[6.31,1.018,1.10]],movableCandleStart=[8.86,.610,-1.31];
 const flameMeshes=[];root.traverse(m=>{if(m.isMesh&&(m.material===flame||m.material===flameCore))flameMeshes.push(m)});
 function setLampIntensity(v){const n=clamp(Number(v)||0,0,1);shade.emissiveIntensity=.015+n*.98;flame.emissiveIntensity=.14+n*3.4;flameCore.emissiveIntensity=.15+n*4.2;for(const m of flameMeshes)m.visible=n>.045}
 setLampIntensity(0);
 return {group:root,colliders,placementSurfaces,stations,restPoses:PRIVATE_REST_POSES,lampAnchors,movableCandleStart,getPlacementSurfaces:()=>placementSurfaces,setLampIntensity,setEnvironment(state){setLampIntensity(state?.lampOn??0)},dispose(){scene.remove(root);for(const g of geoList)g.dispose();for(const m of matList)m.dispose();for(const t of texList)t.dispose()}};
}
