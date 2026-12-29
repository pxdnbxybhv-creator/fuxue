/** 拂雪 II：琴棋書畫。Metre-scale original, material-batched interactive artefacts. */
import * as THREE from 'three';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),Q=()=>new THREE.Quaternion();
const I=Q(),Y=V(0,1,0),one=V(1,1,1),TAU=Math.PI*2;
const qrot=(x=0,y=0,z=0)=>Q().setFromEuler(new THREE.Euler(x,y,z));
const A=new URL('./assets/arts-furniture/',import.meta.url), F=new URL('./assets/furniture/',import.meta.url);
const label={qin:'撫琴 · 七弦古琴',go:'對弈 · 十九路圍棋',calligraphy:'臨帖 · 翰墨',painting:'丹青 · 水墨'};
export function buildArtsFurniture(scene){
 const root=new THREE.Group();root.name='文士四藝 · 琴棋書畫';scene.add(root);
 const ownedTex=[],ownedMat=[],ownedGeom=[],batches=new Map(),colliders=[],surfaces=new Map();
 let seed=0x9834f3a1;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const loader=new THREE.TextureLoader();
 function tex(path,color=true,tile=true){
   const t=loader.load(path.href);if(color)t.colorSpace=THREE.SRGBColorSpace;if(tile)t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;ownedTex.push(t);return t;
 }
 function mat(name,o,type=THREE.MeshStandardMaterial){const m=new type(o);m.name=name;ownedMat.push(m);return m}
 // Share V1 maps when its furnishing is already present. No additional GPU
 // copy of the expensive maps; the new objects only use modest new swatches.
 const existing=scene.getObjectByName('黄花梨·陈年擦蜡')?.material;
 const wmap=existing?.map||tex(new URL('pearwood.jpg',F)),wn=existing?.normalMap||tex(new URL('pearwood-normal.jpg',F),false);
 const wr=existing?.roughnessMap||tex(new URL('pearwood-rough.jpg',F),false);
 const wood=(name,color,rough=.8)=>mat(name,{map:wmap,normalMap:wn,normalScale:new THREE.Vector2(.18,.18),roughnessMap:wr,color,roughness:rough,vertexColors:true});
 const timber=wood('陳年花梨木',0xeee6da),trim=wood('深茶色木線',0xc7b9a7,.84), bowl=wood('棋奩 · 木胎',0xf1e6d6,.74);
 const qinLac=mat('斷紋古琴 · 溫潤漆面',{map:tex(new URL('qin-lacquer.jpg',A)),roughness:.34,clearcoat:.24,clearcoatRoughness:.30,metalness:0,vertexColors:true},THREE.MeshPhysicalMaterial);
 const stringMat=mat('七弦 · 絲弦光澤',{color:0xd5cbb1,metalness:.06,roughness:.42});
 const pearl=mat('螺鈿琴徽',{color:0xd4ceb8,roughness:.30,metalness:.15,vertexColors:true});
 const silk=mat('絨繩與穗',{color:0x782f29,roughness:.89,vertexColors:true});
 const kaya=mat('榧木棋盤',{map:tex(new URL('kaya.jpg',A)),roughness:.53,vertexColors:true});
 const black=mat('墨 · 烏木嵌線',{color:0x272523,roughness:.67,vertexColors:true});
 const blackStone=mat('黑棋 · 烏玉',{color:0x202322,roughness:.28,metalness:.06});
 const whiteStone=mat('白棋 · 雲子',{color:0xdfddcf,roughness:.31,metalness:.015});
 const china=mat('青白釉文具',{color:0xe0e4d4,roughness:.26,metalness:.015,vertexColors:true});
 const stone=mat('老坑端硯',{color:0x47423e,roughness:.52,vertexColors:true});
 const wet=mat('濕墨',{color:0x211e1c,roughness:.16,metalness:.025,vertexColors:true});
 const pigment=mat('水色與朱砂',{roughness:.53,vertexColors:true});
 const paperMap=tex(new URL('xuan.jpg',A),true,false),gridMap=tex(new URL('xuan-grid.jpg',A),true,false);
 const paperMat=mat('熟宣紙卷',{map:paperMap,color:0xfaf7ea,roughness:.98,vertexColors:true});
 const metal=mat('沉色銅飾',{color:0x897354,roughness:.48,metalness:.58,vertexColors:true});
 const shadeMat=mat('油燈·薄絹罩',{map:paperMap,color:0xf3deb9,emissive:0xffa754,emissiveIntensity:.015,roughness:.91,side:THREE.DoubleSide,vertexColors:true});
 const flameMat=mat('油燈·燈芯',{color:0xf4ba67,emissive:0xff9038,emissiveIntensity:.04,roughness:.9});
 let shadow=scene.getObjectByName('柔和接触阴影')?.material;
 if(!shadow&&typeof document!=='undefined'){
   const c=document.createElement('canvas');c.width=c.height=64;
   const cx=c.getContext('2d'),grad=cx.createRadialGradient(32,32,1,32,32,31);grad.addColorStop(0,'rgba(28,24,20,.38)');grad.addColorStop(.38,'rgba(28,24,20,.18)');grad.addColorStop(1,'rgba(28,24,20,0)');cx.fillStyle=grad;cx.fillRect(0,0,64,64);
   const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;ownedTex.push(t);shadow=mat('細微接觸影',{map:t,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1},THREE.MeshBasicMaterial);
 }
 function station(id,x,z,angle=0,parent=root){
   const g=new THREE.Group();g.name=label[id]||id;g.position.set(x,0,z);g.rotation.y=angle;if(label[id])g.userData.interact={type:'activity',id,label:label[id]};parent.add(g);return g;
 }
 const mp=new THREE.Matrix4(),np=new THREE.Matrix3(),p=V(),n=V();
 function add(group,g,m,pos=V(),q=I,scale=one,opt={}){
   let by=batches.get(group);if(!by)batches.set(group,by=new Map());let b=by.get(m);
   if(!b)by.set(m,b={p:[],n:[],uv:[],c:[],ix:[]});const base=b.p.length/3;
   const at=g.attributes;if(!at.normal)g.computeVertexNormals();
   mp.compose(pos,q,scale);np.getNormalMatrix(mp);
   const phase=rnd(), offset=opt.off||[phase,rnd()], tone=opt.tone??(.93+.12*rnd());
   const C=new THREE.Color(opt.color??0xffffff),grain=opt.grain||null,axis=grain?{x:0,y:1,z:2}[grain]:null;
   for(let i=0;i<at.position.count;i++){
     p.fromBufferAttribute(at.position,i);n.fromBufferAttribute(at.normal,i);
     const x=p.x,y=p.y,z=p.z,nx=n.x,ny=n.y,nz=n.z;
     p.applyMatrix4(mp);n.applyMatrix3(np).normalize();b.p.push(p.x,p.y,p.z);b.n.push(n.x,n.y,n.z);
     let u=at.uv?at.uv.getX(i):0,v=at.uv?at.uv.getY(i):0;
     if(grain){const vals=[x,y,z],ns=[Math.abs(nx),Math.abs(ny),Math.abs(nz)],face=ns.indexOf(Math.max(...ns)),ai=face===axis?(axis+1)%3:axis,bi=[0,1,2].find(j=>j!==ai&&j!==face)??(ai+1)%3;u=vals[ai]/1.53;v=vals[bi]/.54;}
     if(opt.uv){u*=opt.uv[0];v*=opt.uv[1]}
     if(m.map&&m.map.wrapS===THREE.RepeatWrapping){u+=offset[0];v+=offset[1]}
     b.uv.push(u,v);
     if(m.vertexColors){const f=tone*(.92+.075*Math.max(0,n.y)+.14*(1-Math.max(Math.abs(nx),Math.abs(ny),Math.abs(nz))));b.c.push(C.r*f,C.g*f,C.b*f)}
   }
   if(g.index)for(let i=0;i<g.index.count;i++)b.ix.push(base+g.index.getX(i));else for(let i=0;i<at.position.count;i++)b.ix.push(base+i);
   g.dispose();
 }
 // Four-by-four bevel geometry: real soft profiles without hundreds of draw calls.
 function boxGeo(w,h,d,r){
   r=Math.min(r,Math.min(w,h,d)*.27);if(r<=.0002)return new THREE.BoxGeometry(w,h,d);
   const D=[w,h,d],H=D.map(v=>v/2),g=new THREE.BoxGeometry(w,h,d,3,3,3),p=g.attributes.position,n=g.attributes.normal;
   for(let i=0;i<p.count;i++){
     const vals=[p.getX(i),p.getY(i),p.getZ(i)].map((v,j)=>[-H[j],-H[j]+r,H[j]-r,H[j]][Math.round((v/D[j]+.5)*3)]);
     const c=vals.map((v,j)=>Math.min(H[j]-r,Math.max(-H[j]+r,v))),a=V(vals[0]-c[0],vals[1]-c[1],vals[2]-c[2]).normalize();
     p.setXYZ(i,c[0]+r*a.x,c[1]+r*a.y,c[2]+r*a.z);n.setXYZ(i,a.x,a.y,a.z);
   }return g;
 }
 function box(g,x,y,z,w,h,d,m,r=.003,grain='x',opt={}){add(g,boxGeo(w,h,d,r),m,V(x,y,z),I,one,{grain:m.map===wmap?grain:null,...opt})}
 function rod(g,a,b,r0,r1,m,s=10,opt={}){
   a=V(...a);b=V(...b);const d=b.clone().sub(a),l=d.length();if(l<1.e-5)return;
   const geo=new THREE.CylinderGeometry(r1,r0,l,s),u=geo.attributes.uv;
   if(m.map===wmap)for(let j=0;j<u.count;j++){const x=u.getX(j),y=u.getY(j);u.setXY(j,y*l/1.53,x*TAU*(r0+r1)/2/.54)}
   add(g,geo,m,a.clone().add(b).multiplyScalar(.5),Q().setFromUnitVectors(Y,d.normalize()),one,opt);
 }
 function ball(g,x,y,z,sx,sy,sz,m,opt={}){add(g,new THREE.SphereGeometry(1,12,8),m,V(x,y,z),I,V(sx,sy,sz),opt)}
 function turn(g,x,y,z,prof,m,segments=28,opt={}){add(g,new THREE.LatheGeometry(prof.map(v=>new THREE.Vector2(...v)),segments),m,V(x,y,z),I,one,opt)}
 function tube(g,points,r,m,segs=18,sides=7,opt={}){const c=new THREE.CatmullRomCurve3(points.map(v=>V(...v)),false,'centripetal');add(g,new THREE.TubeGeometry(c,segs,r,sides,false),m,V(),I,one,opt)}
 function contact(g,x,y,z,w,d){if(!shadow)return;add(g,new THREE.PlaneGeometry(w,d),shadow,V(x,y,z),qrot(-Math.PI/2,0,0),one,{off:[0,0]})}
 function collide(g,w,d,h,x=0,z=0){const v=V(x,0,z).applyMatrix4(g.matrixWorld);const a=Math.abs(Math.sin(g.rotation.y))>.5?[d,w]:[w,d];colliders.push(new THREE.Box3(V(v.x-a[0]/2,0,v.z-a[1]/2),V(v.x+a[0]/2,h,v.z+a[1]/2)))}
 function table(g,w,d,top,h=0.052,main=timber){
   box(g,0,top-h/2,0,w,h,d,main,.008,'x');box(g,0,top-h-.007,0,w-.044,.018,d-.035,trim,.004,'x');
   for(const sx of [-1,1])for(const sz of [-1,1]){
     const x=sx*(w/2-.087),z=sz*(d/2-.071);
     box(g,x,.038,z,.065,.075,.062,trim,.005,'y');
     rod(g,[x+sx*.009,.057,z+sz*.007],[x,top-.066,z],.030,.039,main,4);
     box(g,x,top-.092,z,.087,.065,.078,main,.005,'y');
     contact(g,x,.003,z,.137,.125);
   }
   for(const sz of [-1,1]){
    box(g,0,top-.106,sz*(d/2-.073),w-.158,.104,.031,main,.005,'x');
    box(g,0,top-.054,sz*(d/2-.054),w-.13,.013,.015,trim,.002,'x');
   }
   for(const sx of [-1,1]){
     box(g,sx*(w/2-.087),top-.104,0,.035,.094,d-.15,main,.006,'z');
     rod(g,[sx*(w/2-.079),.202,-d/2+.07],[sx*(w/2-.079),.202,d/2-.07],.014,.014,trim);
   }
   rod(g,[-w/2+.083,.225,-d/2+.12],[w/2-.083,.225,-d/2+.12],.015,.015,trim);
 }
 function stool(g,x,z,top=.40,w=.43,d=.34){
   box(g,x,top-.024,z,w,.047,d,timber,.008,'x');
   for(const sx of [-1,1])for(const sz of [-1,1]){
     const xx=x+sx*(w/2-.052),zz=z+sz*(d/2-.052);
     rod(g,[xx+sx*.014,.015,zz+sz*.012],[xx,top-.045,zz],.017,.026,timber,4);
     contact(g,xx+sx*.014,.003,zz+sz*.012,.103,.099);
   }
   for(const sz of [-1,1])rod(g,[x-w/2+.044,.146,z+sz*(d/2-.05)],[x+w/2-.044,.146,z+sz*(d/2-.05)],.011,.011,trim);
 }
 // ----- Qin: actual tapered hollow instrument silhouette, seven silk strings,
 //  thirteen inlaid hui, raised yueshan bridge and rounded dragon-gum nut. -----
 const qin=station('qin',-3.67,-1.61,Math.PI/2);
 table(qin,1.64,.62,.744,.050);stool(qin,0,.72,.40,.44,.34);
 const profile=[[0,.135],[.07,.141],[.24,.155],[.35,.151],[.48,.174],[.62,.182],[.74,.174],[.82,.198],[.95,.199],[1,.189]];
 function widthAt(t){for(let i=1;i<profile.length;i++){if(t<=profile[i][0]){const a=profile[i-1],b=profile[i],u=THREE.MathUtils.smoothstep(t,a[0],b[0]);return THREE.MathUtils.lerp(a[1],b[1],u)}}return .189}
 const qBase=.770,qLen=1.223;
 function qHeight(t){return .041+.015*t+.005*Math.sin(Math.PI*t)}
 function qTop(t,z=0){const at=Math.pow(Math.min(.995,Math.abs(z)/(widthAt(t)/2)),3.57);return qBase+qHeight(t)*(.5+.5*Math.pow(Math.max(0,1-at),.28))}
 function qBody(){
   const P=[],U=[],Ix=[],N=58,S=32;
   for(let i=0;i<=N;i++){
     const t=i/N,x=(t-.5)*qLen,w=widthAt(t),h=qHeight(t),tip=(i===0||i===N)?.96:1;
     for(let j=0;j<=S;j++){
       const a=TAU*j/S,cs=Math.cos(a),sn=Math.sin(a),z=Math.sign(sn)*Math.pow(Math.abs(sn),.56)*w*.5*tip,y=qBase+h*.5+Math.sign(cs)*Math.pow(Math.abs(cs),.56)*h*.5;
       P.push(x,y,z);U.push(t,j/S);
     }
   }
   for(let i=0;i<N;i++)for(let j=0;j<S;j++){const a=i*(S+1)+j,b=a+S+1;Ix.push(a,a+1,b,b,a+1,b+1)}
   // End caps, softly rounded edge rings.
   for(const [k,reverse] of [[0,true],[N,false]]){
     const c=P.length/3,t=k/N;P.push((t-.5)*qLen,qBase+qHeight(t)*.5,0);U.push(t,.5);
     for(let j=0;j<S;j++){const a=k*(S+1)+j;Ix.push(c,reverse?a+1:a,reverse?a:a+1)}
   }
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(Ix);g.computeVertexNormals();return g;
 }
 add(qin,qBody(),qinLac,V(),I,one,{tone:1.04,off:[0,0]});
 // Support pads under the soundbox, tail feet, small string-adjustment pegs.
 box(qin,-.365,.758,0,.084,.022,.086,trim,.004,'x');box(qin,.365,.758,0,.088,.022,.104,trim,.004,'x');
 box(qin,.553,.831,0,.013,.016,.180,trim,.003,'z');box(qin,-.554,.823,0,.015,.015,.128,trim,.003,'z');
 for(const s of [-1,1])box(qin,-.47,.758,s*.043,.040,.031,.030,trim,.005,'x');
 for(let j=0;j<7;j++){
   const z=(j-3)*.018;
   rod(qin,[.583,.755,z],[.583,.772,z],.0048,.0055,trim,9);
   ball(qin,.583,.754,z,.0064,.0046,.0064,metal);
   rod(qin,[-.582,.819,(j-3)*.015],[-.598,.79,(j-3)*.015],.00076,.00076,stringMat,6);
 }
 const harmonic=[1/8,1/6,1/5,1/4,1/3,2/5,1/2,3/5,2/3,3/4,4/5,5/6,7/8];
 for(let i=0;i<13;i++){
   const x=-.55+1.10*harmonic[i],t=x/qLen+.5,z=-widthAt(t)*.405,r=i===6?.0036:.0027;
   rod(qin,[x,qTop(t,z)-.001,z],[x,qTop(t,z)+.0012,z],r,r,pearl,18,{color:i%3===0?0xd2d2c5:0xf0e6d1});
 }
 tube(qin,[[-.59,.77,.041],[-.64,.74,.035],[-.68,.738,.018],[-.72,.714,.016],[-.753,.705,.028]],.0025,silk,25);
 for(let i=0;i<9;i++)tube(qin,[[-.749,.706,.027],[-.768,.693,.025+(.0017*i)],[-.783,.690,.019+(.003*i)]],.00065,silk,9,5,{tone:.88+rnd()*.18});
 const vibrate=new Float32Array(7),strP=[],strU=[],strI=[],strMeta=[];
 for(let k=0;k<7;k++){
   const P0=V(-.554,.831,(k-3)*.015),P1=V(.553,.842,(k-3)*.018),rad=.00062+(6-k)*.000035,N=44,S=7,base=strP.length/3;
   for(let i=0;i<=N;i++){
     const t=i/N,pt=P0.clone().lerp(P1,t);
     for(let j=0;j<=S;j++){const a=j/S*TAU;strP.push(pt.x,pt.y+rad*Math.cos(a),pt.z+rad*Math.sin(a));strU.push(t,j/S);strMeta.push(k,t)}
   }
   for(let i=0;i<N;i++)for(let j=0;j<S;j++){const a=base+i*(S+1)+j,b=a+S+1;strI.push(a,a+1,b,b,a+1,b+1)}
 }
 const strG=new THREE.BufferGeometry();strG.setAttribute('position',new THREE.Float32BufferAttribute(strP,3));strG.setAttribute('uv',new THREE.Float32BufferAttribute(strU,2));strG.setIndex(strI);strG.computeVertexNormals();strG.attributes.position.setUsage(THREE.DynamicDrawUsage);ownedGeom.push(strG);
 const strings=new THREE.Mesh(strG,stringMat);strings.name='古琴·七根可振動琴弦';strings.castShadow=false;strings.receiveShadow=true;qin.add(strings);
 function pluckQin(index){const i=Number(index);if(i>=0&&i<7)vibrate[i]=.85;}
 let dirtyStrings=false;
 function update(dt){dt=Math.min(Math.max(Number(dt)||.016,0),.05);const lively=vibrate.some(v=>v>0);if(!lively&&!dirtyStrings)return;
   const a=strG.attributes.position;
   for(let i=0;i<strMeta.length/2;i++){const k=strMeta[i*2],t=strMeta[i*2+1],life=vibrate[k],elapsed=.85-life,amp=life>0?.00125*Math.exp(-elapsed*5)*Math.sin(t*Math.PI)*Math.sin(elapsed*(k+22)*TAU):0;a.setXYZ(i,strP[i*3],strP[i*3+1]+amp,strP[i*3+2]);}
   a.needsUpdate=true;for(let i=0;i<7;i++)vibrate[i]=Math.max(0,vibrate[i]-dt);
   dirtyStrings=lively;
 }
 // ----- 19x19 Chinese Go board; precise rules, nine star points, lidded bowls. -----
 const go=station('go',-2.65,2.23,Math.PI/2);
 table(go,1.05,.94,.663,.056);stool(go,0,.78,.39,.405,.32);
 box(go,0,.703,0,.482,.064,.454,kaya,.005,'z',{uv:[.5,.5]});box(go,0,.676,0,.478,.013,.450,trim,.002,'x');
 for(const sx of [-1,1])for(const sz of [-1,1])box(go,sx*.167,.672,sz*.165,.06,.019,.05,kaya,.002);
 const gridX=.414,gridZ=.392,yGrid=.7356;
 const gridSurface=mat('十九路榧木棋面',{map:tex(new URL('kaya-grid.jpg',A),true,false),roughness:.54,vertexColors:true});
 add(go,new THREE.PlaneGeometry(.472,.444),gridSurface,V(0,yGrid,0),qrot(-Math.PI/2,0,0),one,{tone:1.10,off:[0,0]});
 // Double-convex Chinese stones with a subtle flattened middle edge.
 const bowlStoneGeo=new THREE.LatheGeometry([[0,-.0035],[.0088,-.0026],[.0105,0],[.0088,.0026],[0,.0035]].map(a=>new THREE.Vector2(...a)),12);ownedGeom.push(bowlStoneGeo);
 const stoneGeo=new THREE.LatheGeometry([[0,-.0035],[.005,-.0032],[.0088,-.0026],[.0103,-.0012],[.0105,0],[.0103,.00125],[.0088,.0026],[.005,.00315],[0,.0035]].map(a=>new THREE.Vector2(...a)),16);
 ownedGeom.push(stoneGeo);
 function stoneInstances(m,count){const mesh=new THREE.InstancedMesh(stoneGeo,m,count);mesh.count=0;mesh.name='可落子 · '+m.name;mesh.castShadow=true;mesh.receiveShadow=true;mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);go.add(mesh);return mesh}
 const darkStones=stoneInstances(blackStone,361),lightStones=stoneInstances(whiteStone,361);
 function setGoStones(stones=[]){
   let db=0,wb=0;const seen=new Set(),o=new THREE.Object3D();
   for(const it of stones){
     const row=Number(it.row),col=Number(it.col);if(!Number.isInteger(row)||!Number.isInteger(col)||row<0||row>18||col<0||col>18)continue;
     const key=row*19+col;if(seen.has(key))continue;seen.add(key);
     const white=['white','w',2].includes(it.color),mesh=white?lightStones:darkStones,k=white?wb++:db++;
     o.position.set((col/18-.5)*gridX,yGrid+.00365,(row/18-.5)*gridZ);o.rotation.set(0,(key*1.7)%TAU,0);o.scale.setScalar(.99+.015*Math.sin(key*12.31));o.updateMatrix();mesh.setMatrixAt(k,o.matrix);
   }
   darkStones.count=db;lightStones.count=wb;for(const m of [darkStones,lightStones])m.instanceMatrix.needsUpdate=true;
 }
 function bowlAt(s,m){
   const x=s*.365,z=-.037,base=.664;
   // Real open wall and inner bottom, plus detached lid with a carved lip.
   turn(go,x,base,z,[[0,.006],[.035,.006],[.047,.002],[.054,.004],[.056,.010],[.072,.022],[.090,.047],[.090,.065],[.086,.075],[.080,.080],[.077,.075],[.080,.063],[.077,.045],[.065,.025],[.041,.015],[0,.014]],bowl,40);
   const zx=.142,xl=x-s*.018;
   turn(go,xl,base,zx,[[0,.005],[.034,.004],[.059,.002],[.085,.005],[.092,.009],[.092,.014],[.079,.021],[.058,.031],[.026,.036],[.012,.04],[.014,.052],[.010,.055],[0,.055]],bowl,38);
   for(let i=0;i<47;i++){
     const a=rnd()*TAU,rr=Math.sqrt(rnd())*.060,xx=x+Math.cos(a)*rr,zz=z+Math.sin(a)*rr;
     // bowl pile raised toward centre; no plastic sphere silhouette.
     const yy=base+.039+.023*(1-rr/.060)+rnd()*.008;
     add(go,bowlStoneGeo.clone(),m,V(xx,yy,zz),qrot((rnd()-.5)*.55,rnd()*TAU,(rnd()-.5)*.55),V(1,1,1));
   }
   contact(go,x,.6647,z,.192,.19);contact(go,xl,.6647,zx,.192,.187);
 }
 bowlAt(-1,blackStone);bowlAt(1,whiteStone);
 // ----- Ink and painting desk: two reachable paper surfaces and genuine tools. -----
 const artTable=station('長書畫案',3.72,1.37,-Math.PI/2);table(artTable,2.24,.78,.770,.052);stool(artTable,-.03,.76,.41,.48,.34);
 const cal=station('calligraphy',-.46,0,0,artTable),paint=station('painting',.52,0,0,artTable);
 function sheet(g,id,w,d,map){
   const y=.7731,m=mat(id==='calligraphy'?'米字格熟宣':'水墨畫宣紙',{map,roughness:.98,color:0xfffdf8,side:THREE.DoubleSide});
   const geom=new THREE.PlaneGeometry(w,d,16,16),p=geom.attributes.position;
   for(let i=0;i<p.count;i++){const u=p.getX(i)/(w*.5),v=p.getY(i)/(d*.5),curl=.0018*Math.pow(Math.abs(u*v),6);p.setZ(i,curl+.0007*Math.sin(u*11+v*3))}
   const s=new THREE.Mesh(geom,m);s.position.set(0,y,.035);s.rotation.x=-Math.PI/2;s.receiveShadow=true;
   s.name='可作畫 · '+label[id];s.userData.interact={type:'activity',id,label:label[id]};g.add(s);ownedGeom.push(geom);surfaces.set(id,{mesh:s,mat:m,base:map,w,d,canvas:null,dynamic:null,last:null});
   // Tiny shadow and overlapping second sheet edge, not a thick board.
   box(g,-.007,.771,.040,w,.0015,d,paperMat,.0003,'x',{tone:.97});
   for(const side of [-1,1])box(g,side*(w/2-.029),y+.008,.163,.026,.014,.16,metal,.003);
 }
 sheet(cal,'calligraphy',.414,.546,gridMap);sheet(paint,'painting',.726,.465,paperMap);
 // Inkstone with actual raised lips and black well, dropper and brush rack.
 function inkstone(g,x,z,w=.145,d=.092){
   box(g,x,.782,z,w,.024,d,stone,.007);
   box(g,x-.022,.796,z,w*.56,.005,d*.70,wet,.002);
   for(const s of [-1,1])box(g,x,.798,z+s*(d/2-.007),w-.016,.007,.011,stone,.002);
   for(const s of [-1,1])box(g,x+s*(w/2-.008),.798,z,.012,.007,d-.017,stone,.002);
   ball(g,x-.034,.799,z,w*.19,.0015,d*.24,wet);
   contact(g,x,.7707,z,w*1.16,d*1.25);
 }
 function brush(g,x,y,z,len=.226,angle=0,scale=1){
   // Handle in bamboo, horn ferrule and tapered wolf-hair nib.
   const a=V(x,y,z),dir=V(Math.cos(angle),0,Math.sin(angle));
   const b=a.clone().addScaledVector(dir,len*.77),c=b.clone().addScaledVector(dir,len*.065),d=a.clone().addScaledVector(dir,len*1.06);
   rod(g,a.toArray(),b.toArray(),.0042*scale,.0047*scale,bowl,9);
   rod(g,b.toArray(),c.toArray(),.0050*scale,.0053*scale,black,9);
   rod(g,c.toArray(),c.clone().lerp(d,.45).toArray(),.0053*scale,.0060*scale,stone,10);
   rod(g,c.clone().lerp(d,.45).toArray(),d.toArray(),.0060*scale,.00045*scale,black,10);
   ball(g,a.x,a.y,a.z,.0042*scale,.0048*scale,.0042*scale,trim);
 }
 function brushRest(g,x,z){
   box(g,x,.778,z,.130,.014,.045,china,.004);
   for(let i=0;i<4;i++){const xx=x+(i-1.5)*.029;ball(g,xx,.797,z,.020,.023+(i===1?.006:0),.019,china,{tone:.96+i*.01})}
 }
 inkstone(cal,-.33,-.235);brushRest(cal,.358,-.235);
 brush(cal,.292,.801,-.275,.222,1.18);brush(cal,.36,.801,-.294,.198,1.57,.87);
 turn(cal,-.317,.770,-.105,[[0,0],[.018,.002],[.027,.007],[.031,.02],[.026,.037],[.012,.04],[.009,.052],[.011,.055],[.008,.055],[.005,.049],[.007,.037],[0,.036]],china,24);
 // Ink stick with antique gold dot in a small cradle.
 box(cal,-.35,.778,.223,.030,.014,.096,black,.004,'z');
 for(let i=0;i<3;i++)rod(cal,[-.35,.787,.202+i*.019],[-.35,.7874,.202+i*.019],.0029,.0029,metal,12);
 // Painting implements: three porcelain mixing cups, pale water, deep mineral
 // ink, and a pair of brushes beside a rolled second sheet tied with silk.
 inkstone(paint,.445,-.23,.127,.082);brushRest(paint,-.36,-.25);
 brush(paint,-.416,.801,-.278,.225,.89,1.05);brush(paint,-.335,.801,-.279,.193,1.63,.82);
 const pigmentColors=[0x5c6a5b,0x76554a,0x536276];
 for(let k=0;k<3;k++){
   const x=.455,z=-.095+k*.094;
   turn(paint,x,.771,z,[[0,0],[.021,0],[.029,.004],[.037,.012],[.039,.023],[.036,.025],[.033,.022],[.032,.015],[.022,.009],[0,.008]],china,29);
   turn(paint,x,.771,z,[[.031,.014],[.030,.015],[0,.015]],pigment,24,{color:pigmentColors[k],tone:1.05});
 }
 const roll=V(.412,.795,.20);rod(paint,[roll.x,roll.y,roll.z-.082],[roll.x,roll.y,roll.z+.082],.022,.022,paperMat,28);
 rod(paint,[roll.x,roll.y,roll.z-.085],[roll.x,roll.y,roll.z+.085],.008,.008,trim,18);
 rod(paint,[roll.x,roll.y,roll.z-.004],[roll.x,roll.y,roll.z+.004],.023,.023,silk,24);
 // A small ancient paper lantern/low oil reading lamp at the far corner of the
 // reading desk, and the same style at the joint of the two visual arts.
 function lantern(g,x,y,z,scale=1){
   const s=scale,baseY=y;
   function T(prof,m,segments=24){turn(g,x,baseY,z,prof.map(([r,h])=>[r*s,h*s]),m,segments)}
   T([[0,0],[.064,.001],[.073,.006],[.073,.013],[.060,.023],[.041,.026],[.038,.034],[0,.036]],metal);
   T([[.018,.034],[.025,.05],[.023,.086],[.033,.097],[.049,.10],[.051,.109],[.049,.114],[.034,.116]],trim);
   const r=.067*s,y0=y+.116*s,y1=y+.347*s;
   // Hand-made hexagonal silk panels, dark slender ribs and curved crown.
   for(let j=0;j<6;j++){
     const a=TAU*j/6,b=TAU*(j+1)/6,c=TAU*(j+.5)/6;
     const P=[V(x+r*Math.cos(a),y0,z+r*Math.sin(a)),V(x+r*Math.cos(b),y0,z+r*Math.sin(b)),
       V(x+.84*r*Math.cos(b),y1,z+.84*r*Math.sin(b)),V(x+.84*r*Math.cos(a),y1,z+.84*r*Math.sin(a))];
     const geom=new THREE.BufferGeometry();geom.setAttribute('position',new THREE.Float32BufferAttribute(P.flatMap(p=>p.toArray()),3));
     geom.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));geom.setIndex([0,1,2,0,2,3]);geom.computeVertexNormals();add(g,geom,shadeMat,V(),I,one,{tone:.94+.06*rnd()});
     rod(g,P[0].toArray(),P[3].toArray(),.0027*s,.0024*s,trim,8);
     rod(g,P[0].toArray(),P[1].toArray(),.0036*s,.0036*s,trim,8);rod(g,P[3].toArray(),P[2].toArray(),.0036*s,.0036*s,trim,8);
   }
   T([[.053,.346],[.060,.353],[.061,.359],[.041,.369],[.023,.379],[.014,.381],[.008,.392],[0,.393]],trim);
   ball(g,x,y+.215*s,z,.012*s,.027*s,.012*s,flameMat);
   contact(g,x,y+.0010,z,.168*s,.164*s);
 }
 const lamps=station('案頭夜燈',0,0,0);
 lantern(lamps,-1.07,.8008,-.965,.91);lantern(artTable,0,.771,-.19,.78);
 function setLampIntensity(value){
   const n=THREE.MathUtils.clamp(Number(value)||0,0,1);shadeMat.emissiveIntensity=.015+.95*n;flameMat.emissiveIntensity=.04+1.7*n;
 }
 // Draw an updated calligraphy/painting canvas onto the physical paper. The
 // underlying fibres remain through transparent ink; opaque artwork exports
 // keep their original paper colours and aspect ratio.
 function setArtwork(id,source){
   const s=surfaces.get(id);if(!s||!source||typeof document==='undefined')return false;
   const commit=img=>{
     const w=768,h=Math.round(w*s.d/s.w);if(!s.canvas){s.canvas=document.createElement('canvas');s.canvas.width=w;s.canvas.height=h;s.dynamic=new THREE.CanvasTexture(s.canvas);s.dynamic.colorSpace=THREE.SRGBColorSpace;s.dynamic.anisotropy=4;s.mat.map=s.dynamic;s.mat.needsUpdate=true;ownedTex.push(s.dynamic)}
     const ctx=s.canvas.getContext('2d');ctx.globalCompositeOperation='source-over';ctx.fillStyle='#e9dec6';ctx.fillRect(0,0,w,h);
     if(s.base.image?.width)ctx.drawImage(s.base.image,0,0,w,h);
     const iw=img.naturalWidth||img.width||w,ih=img.naturalHeight||img.height||h,r=Math.min(w/iw,h/ih),dw=iw*r,dh=ih*r;ctx.drawImage(img,(w-dw)*.5,(h-dh)*.5,dw,dh);s.dynamic.needsUpdate=true;return true;
   };
   if(typeof source==='string'){
     const im=new Image();const marker=s.last=Symbol();im.onload=()=>{if(s.last===marker)commit(im)};im.src=source;return true;
   }
   try{s.last=null;return commit(source)}catch{return false;}
 }
 root.updateMatrixWorld(true);
 collide(qin,1.64,.62,.75);collide(qin,.45,.36,.41,0,.72);
 collide(go,1.05,.94,.74);collide(go,.42,.34,.40,0,.78);
 collide(artTable,2.24,.78,.78);collide(artTable,.50,.36,.42,-.03,.76);
 // Merge all static detail by station and material. Interactive ancestors stay
 // distinct for raycasting while leg carvings, rims & fittings cost one draw.
 for(const [g,by] of batches)for(const [m,b] of by){
   const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(b.p,3));geo.setAttribute('normal',new THREE.Float32BufferAttribute(b.n,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(b.uv,2));if(m.vertexColors)geo.setAttribute('color',new THREE.Float32BufferAttribute(b.c,3));geo.setIndex(b.ix);geo.computeBoundingBox();geo.computeBoundingSphere();ownedGeom.push(geo);
   const mesh=new THREE.Mesh(geo,m);mesh.name=m.name;mesh.castShadow=!m.transparent&&m!==shadeMat;mesh.receiveShadow=!m.transparent;g.add(mesh);
 }
 const stations={
   qin:{name:'撫琴',position:[-2.48,1.43,-1.55],target:[-3.67,.83,-1.61]},
   go:{name:'對弈',position:[-1.45,1.48,1.92],target:[-2.65,.72,2.23]},
   calligraphy:{name:'臨帖',position:[2.50,1.42,.91],target:[3.72,.78,.91]},
   painting:{name:'丹青',position:[2.50,1.42,1.89],target:[3.72,.78,1.89]}
 };
 return {group:root,colliders,stations,setGoStones,setArtwork,pluckQin,update,setLampIntensity, setEnvironment(state){setLampIntensity(state?.lampOn??0)},dispose(){scene.remove(root);for(const g of ownedGeom)g.dispose();for(const m of ownedMat)m.dispose();for(const t of ownedTex)t.dispose()}};
}
