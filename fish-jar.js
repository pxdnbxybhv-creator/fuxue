/** 拂雪 IV · 庭前养鱼缸。真实中空青釉陶缸、小型淡水鱼、独立养护记录。
 * No reflection/refraction render targets. Only visible/nearby fish update,
 * in one per-species instanced batch for bodies and one for their tail fins.
 */
import * as THREE from 'three';
const A=new URL('./assets/fish-jar/',import.meta.url);
export const FISH_JAR_CAPACITY=8;
export const FISH_JAR_POSITION=[3.14,0,3.98];
const TAU=Math.PI*2,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const SPECIES={
 crucian:{name:'鲫鱼',height:.171,wide:.078,top:0x485343,side:0xb6a977,belly:0xcec9ab,fin:0x77755a,tail:.105},
 carp:{name:'鲤鱼',height:.148,wide:.088,top:0x464d36,side:0xb49a61,belly:0xd4c29f,fin:0x935c40,tail:.112},
 perch:{name:'河鲈',height:.147,wide:.071,top:0x414f39,side:0x9caa78,belly:0xd4d0b1,fin:0x997343,tail:.097,bars:true},
 bream:{name:'鳊鱼',height:.189,wide:.060,top:0x53665c,side:0xb5c4bd,belly:0xe4e1cd,fin:0x77847a,tail:.116},
 minnow:{name:'白条',height:.091,wide:.057,top:0x47645c,side:0xb8d1c6,belly:0xe1e3d4,fin:0x8c9d94,tail:.087,stripe:true},
 grasscarp:{name:'草鱼',height:.111,wide:.075,top:0x465844,side:0xa4b29a,belly:0xd7d7c1,fin:0x7a8872,tail:.103}
};
const TEXT={
 capacity:'缸中至多养八尾活鱼，给它们留出游动余地。',
 empty:'一缸清水，候溪边新钓。钓鱼收竿时选「带回鱼缸」，便可在这里观察活鱼。',
 nofood:'今日已经投过鱼食了，少量投喂更合适。',
 nowater:'今日已经添过清水。'
};
const hash=s=>{let x=2166136261;for(let i=0;i<s.length;i++)x=Math.imul(x^s.charCodeAt(i),16777619);return (x>>>0)/4294967296};
const str=(v,n=80)=>typeof v==='string'?v.slice(0,n):'';
const finite=(v,d,a,b)=>Number.isFinite(+v)?clamp(+v,a,b):d;
function fishRecord(c){
 if(!c||typeof c!=='object'||typeof c.id!=='string'||!c.id.trim()||c.id.length>100)return null;
 const species=str(c.species,32)||'crucian',sp=SPECIES[species]||SPECIES.crucian;
 return {id:c.id,species,name:str(c.name,24)||sp.name,length:finite(c.length,16,2,150),weight:finite(c.weight,80,1,100000),caughtDay:Math.floor(finite(c.caughtDay,1,0,99999999)),spot:str(c.spot,48),quality:str(c.quality,32)||'鲜活'};
}
const dateStr=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)?v:null;
const dayNum=v=>Number.isInteger(v)&&v>=0?v:null;
function normalizeSnapshot(data){
 const list=[],ids=new Set();
 for(const q of (Array.isArray(data?.fish)?data.fish:[])){
   if(list.length>=FISH_JAR_CAPACITY)break;const f=fishRecord(q);if(!f||ids.has(f.id))continue;
   ids.add(f.id);list.push(f);
 }
 return {version:1,fish:list,fedDay:dayNum(data?.fedDay),waterDay:dayNum(data?.waterDay),fedDate:dateStr(data?.fedDate),waterDate:dateStr(data?.waterDate)};
}
/** Explicit real Beijing calendar fallback if life service isn't ready yet.
 * Never use the visual lighting slider as a game-day source.
 */
const beijingFormatter=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'});
function beijingClock(life){
 let clock;try{clock=life?.getClock?.()}catch{}
 if(dateStr(clock?.date)&&Number.isInteger(clock?.day))return {date:clock.date,day:clock.day};
 const parts=beijingFormatter.formatToParts(new Date());
 const get=k=>parts.find(x=>x.type===k)?.value;
 const ownDate=get('year')+'-'+get('month')+'-'+get('day'),date=dateStr(clock?.date)||ownDate;
 const day=Number.isInteger(clock?.day)?clock.day:Math.floor(Date.parse(date+'T00:00:00Z')/86400000);
 return {date,day};
}
const sameDay=(s,key,clock)=>s[key+'Date']===clock.date||(!s[key+'Date']&&s[key+'Day']===clock.day);
const clone=s=>JSON.parse(JSON.stringify(s));

/** Small local helpers for actual three-dimensional fish shape. */
function fishGeometry(spec,tailOnly=false){
 const P=[],U=[],C=[],I=[];
 function append(g,col,position=V(),scale=V(1,1,1),quat=new THREE.Quaternion()){
   const a=g.attributes,base=P.length/3,c=new THREE.Color(col),matrix=new THREE.Matrix4().compose(position,quat,scale);
   for(let i=0;i<a.position.count;i++){const p=V().fromBufferAttribute(a.position,i).applyMatrix4(matrix);P.push(p.x,p.y,p.z);U.push(.987,.978);C.push(c.r,c.g,c.b)}
   if(g.index)for(let i=0;i<g.index.count;i++)I.push(base+g.index.getX(i));else for(let i=0;i<a.position.count;i++)I.push(base+i);g.dispose();
 }
 function vertex(p,co,u=.987,v=.978){const n=P.length/3;P.push(...p);U.push(u,v);C.push(co.r,co.g,co.b);return n}
 function fan(root,edge,col){
   const base=new THREE.Color(col).multiplyScalar(.81),tip=new THREE.Color(col).lerp(new THREE.Color(0xd1cfb4),.20);
   const r=vertex(root,base);
   let last=null;
   for(let k=0;k<edge.length;k++){
     const q=edge[k],c=tip.clone().multiplyScalar(.91+.095*Math.sin(k*2.7)),i=vertex(q,c);
     if(last!==null)I.push(r,last,i);last=i;
   }
 }
 const fin=new THREE.Color(spec.fin);
 if(tailOnly){
   const h=spec.tail;
   // Double forked caudal fin, distinct fleshy roots and soft outer lobes.
   fan([0,0,0],[[-.015,h*.26,.001],[-.095,h*.75,.004],[-.176,h,.002],[-.164,h*.78,-.001],[-.111,h*.23,-.002],[-.083,0,0]],fin);
   fan([0,0,0],[[-.083,0,0],[-.117,-h*.23,.001],[-.175,-h*.86,.003],[-.181,-h,.001],[-.101,-h*.66,-.002],[-.015,-h*.25,0]],fin);
   for(const sign of [-1,1])for(let k=0;k<5;k++){
     const a=V(-.006,sign*.008,0),b=V(-.095-.081*k/5,sign*h*(.22+.14*k),.001);
     const d=b.clone().sub(a),g=new THREE.CylinderGeometry(.00085,.0015,d.length(),4);
     append(g,fin.clone().multiplyScalar(.77),a.clone().add(b).multiplyScalar(.5),V(1,1,1),new THREE.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize()));
   }
 }else{
   // Unit length x: nose points +x; tail root -0.39. Longitudinal profile
   // from narrow peduncle through rounded flanks to a blunt/small snout.
   const profile=[[0,.12,.18],[.09,.22,.28],[.18,.50,.48],[.32,.86,.83],[.47,1,1],[.62,.94,.95],[.74,.78,.81],[.84,.60,.68],[.94,.42,.47],[1,.05,.09]];
   function m(t,k){for(let i=1;i<profile.length;i++){if(t<=profile[i][0]){const a=profile[i-1],b=profile[i],x=THREE.MathUtils.smoothstep(t,a[0],b[0]);return THREE.MathUtils.lerp(a[k],b[k],x)}}return profile.at(-1)[k]}
   const N=29,R=16,dorsal=new THREE.Color(spec.top),lateral=new THREE.Color(spec.side),belly=new THREE.Color(spec.belly);
   for(let i=0;i<=N;i++){
     const t=i/N,x=-.39+.89*t,h=spec.height*m(t,1),w=spec.wide*m(t,2),cy=.014*Math.sin(t*Math.PI)*(spec.height/.15);
     for(let j=0;j<=R;j++){
       const theta=TAU*j/R,cs=Math.cos(theta),sn=Math.sin(theta);
       const c=cs>0?lateral.clone().lerp(dorsal,Math.pow(cs,.78)*.93):lateral.clone().lerp(belly,Math.pow(-cs,1.15)*.70);
       if(spec.bars&&t>.18&&t<.83){const bar=Math.pow(Math.max(0,Math.sin(t*TAU*6.1+.22*cs)),7)*.32*Math.max(.18,1+cs);c.multiplyScalar(1-bar)}
       if(spec.stripe)c.multiplyScalar(1-.27*Math.exp(-Math.pow((cs-.2)/.13,2)));
       const gill=Math.exp(-Math.pow((t-.792)/.017,2))*.12*Math.pow(Math.abs(sn),1.4);c.multiplyScalar(1-gill);
       vertex([x,cy+h*cs,w*sn],c,t,j/R);
     }
   }
   for(let i=0;i<N;i++)for(let j=0;j<R;j++){const a=i*(R+1)+j,b=a+R+1;I.push(a,a+1,b,b,a+1,b+1)}
   for(const [k,sg] of [[0,-1],[N,1]]){const c=vertex([k? .5:-.39,0,0],lateral,k/N,.5);for(let j=0;j<R;j++){const a=k*(R+1)+j;I.push(c,sg<0?a+1:a,sg<0?a:a+1)}}
   const h=spec.height;
   // Dorsal fin lies over the arch, short anal and pelvic fins under it;
   // paired pectoral fins extend down/out beside the gill, giving true volume.
   fan([.00,h*.87,0],[[-.16,h*.70,.002],[-.09,h*1.19,.003],[.038,h*1.40,0],[.105,h*1.25,-.002],[.17,h*.90,0]],fin);
   fan([-.12,-h*.72,0],[[-.26,-h*.42,0],[-.21,-h*.88,.002],[-.10,-h*1.06,0],[.024,-h*.79,-.001]],fin);
   for(const s of [-1,1]){
     const w=spec.wide;
     fan([.252,-.035,s*w*.83],[[.14,-.075,s*w*1.13],[.018,-.109,s*w*1.41],[.073,-.074,s*w*1.47],[.186,-.024,s*w*1.32]],fin);
     fan([-.03,-h*.82,s*w*.34],[[-.113,-h*1.08,s*w*.57],[-.175,-h*.93,s*w*.82],[-.065,-h*.69,s*w*.65]],fin);
     append(new THREE.SphereGeometry(1,10,8),new THREE.Color(0x9f9766),V(.373,.042,s*w*.76),V(.021,.021,.014));
     append(new THREE.SphereGeometry(1,9,7),new THREE.Color(0x242a26),V(.377,.043,s*w*.89),V(.0135,.014,.0085));
     append(new THREE.SphereGeometry(1,6,5),new THREE.Color(0xdde0cf),V(.381,.050,s*w*.955),V(.004,.004,.0022));
     // Carp's tactile barbels are tiny curved moustaches, not stylised eyes.
     if(spec===SPECIES.carp){
       const pts=[V(.479,-.008,s*w*.4),V(.495,-.017,s*w*.58),V(.475,-.043,s*w*.83)];
       append(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),6,.0022,4,false),new THREE.Color(0x9c8b61));
     }
   }
   append(new THREE.SphereGeometry(1,8,6),new THREE.Color(0x655a44),V(.489,-.006,0),V(.012,.007,.016));
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.setIndex(I);g.computeVertexNormals();g.computeBoundingSphere();return g;
}

export function buildFishJar(scene,options={}){
 const {life,onChange=()=>{},notify=()=>{},onOpen=()=>{},onClose=()=>{}}=options;
 const initial=options.position||FISH_JAR_POSITION;
 const position=Array.isArray(initial)&&initial.length===3&&initial.every(Number.isFinite)?initial:FISH_JAR_POSITION;
 const root=new THREE.Group();root.name='庭前鱼缸 · 清水青釉';root.position.fromArray(position);root.userData.interact={type:'fishjar',id:'courtyard-fish-jar',label:'庭前养鱼缸'};scene.add(root);
 const ownedMaterials=[],ownedTextures=[],ownedGeometry=[],loader=new THREE.TextureLoader();
 function tex(name,colour=true,repeat=false){const t=loader.load(new URL(name,A).href);if(colour)t.colorSpace=THREE.SRGBColorSpace;if(repeat)t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;ownedTextures.push(t);return t}
 function mat(name,o,kind=THREE.MeshStandardMaterial){const m=new kind(o);m.name=name;ownedMaterials.push(m);return m}
 function mesh(name,g,m,parent=root,p=V(),q=new THREE.Quaternion()){const o=new THREE.Mesh(g,m);o.name=name;o.position.copy(p);o.quaternion.copy(q);o.castShadow=!m.transparent;o.receiveShadow=true;parent.add(o);ownedGeometry.push(g);return o}
 const pottery=mat('青釉陶缸',{map:tex('celadon.webp',true,true),normalMap:tex('celadon-normal.webp',false,true),normalScale:new THREE.Vector2(.34,.34),roughnessMap:tex('celadon-rough.webp',false,true),roughness:.79,metalness:0,vertexColors:true});
 const clay=mat('无釉石陶圈足',{color:0x8c7664,roughness:.91});
 // Accurate hollow glazed jar, including fat wheel-thrown rim, inward lip,
 // foot and descending sealed inner wall. Actual clear water sits below lip.
 const prof=[[0,.013],[.295,.013],[.334,.012],[.349,.018],[.351,.038],[.345,.059],[.366,.070],[.415,.119],[.474,.222],[.513,.345],[.536,.455],[.535,.535],[.525,.589],[.505,.631],[.490,.667],[.495,.690],[.506,.701],[.506,.713],[.494,.729],[.474,.730],[.456,.725],[.448,.710],[.450,.687],[.460,.665],[.470,.626],[.483,.535],[.483,.455],[.460,.335],[.411,.222],[.340,.132],[.266,.100],[.140,.088],[0,.088]];
 const n=64,lathe=new THREE.LatheGeometry(prof.map(p=>new THREE.Vector2(...p)),n);
 const col=[],uv=lathe.attributes.uv;for(let i=0;i<lathe.attributes.position.count;i++){
   const j=i%prof.length,inner=j>=21,base=j<5,h=prof[j][1];
   const c=new THREE.Color(base?0x817a69:inner?0xd0e1d9:0xffffff);if(!inner&&!base)c.multiplyScalar(.93+.09*Math.sin(j*.22));
   if(inner&&h<.14)c.multiplyScalar(.86);col.push(c.r,c.g,c.b);
   // Texture follows the full outer height and circumference rather than
   // stretching into the tiny returned inner rim.
   uv.setXY(i,uv.getX(i)*2,h/.64+(inner?.12:0));
 }
 lathe.setAttribute('color',new THREE.Float32BufferAttribute(col,3));mesh('实心陶胎·中空水缸',lathe,pottery);
 mesh('陶足未施釉',new THREE.LatheGeometry([[.305,.012],[.337,.012],[.348,.019],[.35,.031],[.341,.043],[.328,.043]].map(p=>new THREE.Vector2(...p)),48),clay);
 // Small floor contact shadow for low settings even with shadow maps off.
 if(typeof document!=='undefined'){
   const c=document.createElement('canvas');c.width=c.height=48;const x=c.getContext('2d'),g=x.createRadialGradient(24,24,1,24,24,24);g.addColorStop(0,'rgba(35,29,22,.36)');g.addColorStop(.45,'rgba(35,29,22,.16)');g.addColorStop(1,'rgba(35,29,22,0)');x.fillStyle=g;x.fillRect(0,0,48,48);
   const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;ownedTextures.push(t);
   const m=mat('缸足接触影',{map:t,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1},THREE.MeshBasicMaterial);
   const o=mesh('柔和接触影',new THREE.PlaneGeometry(1.16,1.16),m,root,V(0,.004,0),new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI/2,0,0)));o.userData.ignorePick=true;o.castShadow=false;
 }
 // Fine sediment and a few smooth river pebbles. Only a handful of geometry
 // instances, not a simulated gravel bed or repeated nested water pass.
 const sand=mat('缸内浅灰石陶底',{color:0x73887d,map:tex('caustic.webp',true,true),roughness:.87});
 mesh('缸底',new THREE.CircleGeometry(.267,44),sand,root,V(0,.097,0),new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI/2,0,0)));
 const stoneGeo=new THREE.IcosahedronGeometry(1,1),stoneMat=mat('缸中小河卵石',{roughness:.74,color:0xffffff});
 ownedGeometry.push(stoneGeo);const stones=new THREE.InstancedMesh(stoneGeo,stoneMat,13);stones.name='沉底细卵石';stones.castShadow=false;stones.receiveShadow=true;root.add(stones);
 const o=new THREE.Object3D();for(let i=0;i<13;i++){
   const a=i*2.399963,t=.13+.10*hash('stone'+i),r=.019+.020*hash('size'+i);
   o.position.set(Math.cos(a)*t,.10+r*.34,Math.sin(a)*t);o.scale.set(r,r*.48,r*.73);o.rotation.set(.08,a,.05);o.updateMatrix();stones.setMatrixAt(i,o.matrix);
   stones.setColorAt(i,new THREE.Color([0x9b9c89,0x727b71,0xaba78d,0x838778][i%4]));
 }stones.instanceMatrix.needsUpdate=true;stones.instanceColor.needsUpdate=true;
 // A few lily pads and submerged grass, radial vein colour and a real
 // cut/notch silhouette. Keep most of the surface open for fish watching.
 const leaves=mat('水草与小睡莲',{vertexColors:true,roughness:.71,side:THREE.DoubleSide});
 const wp=[],wu=[],wc=[],wi=[];
 function vx(p,c,u=0,v=0){const j=wp.length/3;wp.push(...p);wu.push(u,v);wc.push(c.r,c.g,c.b);return j}
 function pad(cx,cz,r,angle,yy){
   const R=64,N=6,base=wp.length/3,start=.14,end=TAU-.19;
   for(let i=0;i<=N;i++)for(let j=0;j<=R;j++){
     const t=i/N,a=start+(end-start)*j/R,b=a+angle,shape=1+.023*Math.sin(a*7+.7)+.012*Math.sin(a*13);
     const x=cx+r*t*shape*Math.cos(b),z=cz+r*.91*t*shape*Math.sin(b),y=yy+.0027*t*t*Math.sin(a*4+1)-.0038*t*t;
     const c=new THREE.Color(0x56784b).lerp(new THREE.Color(0x82966a),.26+.095*Math.sin(a*3+t)+.027*Math.sin(a*23+t*9));
     c.multiplyScalar(1+.033*Math.pow(Math.max(0,Math.cos(a*9)),13)*(1-.45*t));if(t>.89)c.multiplyScalar(.94);vx([x,y,z],c,t,j/R);
   }
   for(let i=0;i<N;i++)for(let j=0;j<R;j++){const a=base+i*(R+1)+j,b=a+R+1;wi.push(a,a+1,b,b,a+1,b+1)}
 }
 pad(-.232,-.188,.113,-.6,.630);pad(-.11,-.276,.077,1.12,.632);pad(.244,.196,.093,2.15,.631);
 const stems=mat('水下草茎',{color:0x647b4b,roughness:.9});const plantTubes=[];
 for(const [x,z]of [[-.232,-.188],[-.11,-.276],[.244,.196]]){
   const c=new THREE.CatmullRomCurve3([V(x*.70,.10,z*.70),V(x*.89,.28,z*.9),V(x+.018,.49,z-.008),V(x,.626,z)]);
   plantTubes.push(mesh('睡莲茎',new THREE.TubeGeometry(c,14,.0022,5,false),stems));plantTubes.at(-1).castShadow=false;
 }
 for(let k=0;k<14;k++){
   const a=k*2.399963,xx=.235+.024*Math.cos(a),zz=-.16+.027*Math.sin(a),h=.16+.17*hash('grass'+k),R=10,start=wp.length/3;
   for(let j=0;j<=R;j++){
     const t=j/R,curve=.05*t*t,sz=.008*Math.sin(Math.PI*t),x=xx+curve*Math.cos(a),z=zz+curve*Math.sin(a),yy=.10+h*t;
     const c=new THREE.Color(0x5a774c).lerp(new THREE.Color(0x93a35d),t*.32);
     vx([x+sz*Math.cos(a+Math.PI/2),yy,z+sz*Math.sin(a+Math.PI/2)],c,0,t);
     vx([x-sz*Math.cos(a+Math.PI/2),yy,z-sz*Math.sin(a+Math.PI/2)],c,1,t);
   }
   for(let j=0;j<R;j++){const a=start+j*2;wi.push(a,a+1,a+2,a+2,a+1,a+3)}
 }
 const leafGeo=new THREE.BufferGeometry();leafGeo.setAttribute('position',new THREE.Float32BufferAttribute(wp,3));leafGeo.setAttribute('normal',new THREE.Float32BufferAttribute(new Float32Array(wp.length),3));leafGeo.setAttribute('uv',new THREE.Float32BufferAttribute(wu,2));leafGeo.setAttribute('color',new THREE.Float32BufferAttribute(wc,3));leafGeo.setIndex(wi);leafGeo.computeVertexNormals();const plant=mesh('浮萍睡莲与清水草',leafGeo,leaves);plant.castShadow=false;
 // Transparent, cheap single-layer water. Fresnel and gentle wave normals are
 // computed analytically; no transmission/reflection camera or texture copy.
 const waterUniforms={clock:{value:0},daylight:{value:1},clarity:{value:1},ripple:{value:0},vatCenter:{value:new THREE.Vector2(position[0],position[2])}};
 const waterMat=mat('清水 · 微波',{transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:waterUniforms,
   vertexShader:`varying vec3 worldPos;void main(){vec4 p=modelMatrix*vec4(position,1.);worldPos=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
   fragmentShader:`varying vec3 worldPos;uniform float clock;uniform float daylight;uniform float clarity;uniform float ripple;uniform vec2 vatCenter;
    void main(){vec2 x=worldPos.xz;float w1=sin(x.x*32.+x.y*11.+clock*1.55),w2=sin(-x.x*18.+x.y*26.-clock*1.12);
    float w3=sin(x.x*67.-x.y*17.+clock*2.1);
    vec3 n=normalize(vec3(.043*w1+.016*w3,1.,.044*w2+.011*w3));
    vec3 view=normalize(cameraPosition-worldPos);float f=pow(1.-clamp(dot(n,view),0.,1.),2.6);
    vec3 sun=normalize(vec3(-.48,.82,.31));float gleam=pow(max(0.,dot(normalize(sun+view),n)),55.)*.26*daylight;
    vec2 q=x-vatCenter;
    float ring1=sin(64.*length(q+vec2(.17,-.09))-clock*2.25);
    float ring2=sin(73.*length(q-vec2(.15,.2))-clock*2.85);
    float crests=pow(max(0.,.68*w1*w2+.32*ring1),5.);
    float smallRing=pow(max(0.,ring2),10.)*.50*exp(-2.8*length(q-vec2(.15,.20)));
    float feedRing=ripple*.048*sin(130.*length(q)-clock*8.);
    float wave=.034*(w1*w2)+.059*crests+.033*smallRing+feedRing;
    // The shallow top is transparent, but broad reflected sky and thin,
    // gently moving crests make water visibly present even from directly above.
    vec3 clearTint=vec3(.038,.132,.108);
    vec3 reflectedSky=mix(vec3(.20,.34,.35),vec3(.60,.72,.73),clamp(.54+.45*view.z+.17*w1,0.,1.));
    // Cheap analytical reflection of the real hall facade immediately
    // behind the vat. Its pale wall and broad timber lattice give the
    // transparent surface recognizable reflection cues, warped by ripples.
    // This does not sample or render the scene, and fades at other locations.
    vec3 reflectedRay=reflect(-view,n);
    float hitT=(3.25-worldPos.z)/min(reflectedRay.z,-.035);
    vec3 hit=worldPos+reflectedRay*hitT;
    float wallPresent=step(reflectedRay.z,-.035)*step(0.,hitT)*step(.08,hit.y)*step(hit.y,2.75)*step(1.2,hit.x)*step(hit.x,4.36);
    wallPresent*=1.-smoothstep(.08,.45,length(vatCenter-vec2(3.14,3.98)));
    float win=step(.83,hit.y)*step(hit.y,2.32);
    float gx=abs(fract((hit.x-1.62)/.34)-.5)*.34,gy=abs(fract((hit.y-.90)/.60)-.5)*.60;
    float lattice=win*max(1.-smoothstep(.017,.047,gx),1.-smoothstep(.016,.045,gy));
    vec3 wallReflect=mix(vec3(.59,.54,.42),vec3(.21,.14,.09),lattice*.66);
    reflectedSky=mix(reflectedSky,wallReflect,.71*wallPresent);
    float reflected=.34+.46*f+.19*crests;
    vec3 tint=mix(clearTint,reflectedSky,clamp(reflected,0.,1.))*(.48+.52*daylight);
    tint+=vec3(.31,.36,.34)*crests*.52*daylight;
    float a=clamp(.205+.24*f+.065*(1.-clarity)+gleam+wave,.15,.54);
    gl_FragColor=vec4(tint+gleam*vec3(.91,.85,.69),a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`},THREE.ShaderMaterial);
 const surface=mesh('清水宽口水面',new THREE.CircleGeometry(.468,72),waterMat,root,V(0,.624,0),new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI/2,0,0)));surface.castShadow=false;surface.receiveShadow=false;surface.renderOrder=5;
 const meniscus=mat('缸口薄水环',{color:0x9bb6a5,roughness:.26,transparent:true,opacity:.33,depthWrite:false});
 const rim=mesh('水润环边',new THREE.TorusGeometry(.465,.0039,6,70),meniscus,root,V(0,.6245,0),new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI/2,0,0)));rim.castShadow=false;rim.renderOrder=6;
 const fishMat=mat('淡水鱼 · 鳞片与鳍',{map:tex('fish-scale.webp',true,false),vertexColors:true,roughness:.54,metalness:.10,side:THREE.DoubleSide});
 const fishBatches=new Map(),fishVisuals=new Map(),matrix=new THREE.Matrix4(),tailMatrix=new THREE.Matrix4(),qBody=new THREE.Quaternion(),qTail=new THREE.Quaternion(),tailOffset=V(),unitY=V(0,1,0),scale=V(),P=V();
 // Pottery, stones and plants are stationary in vat space; swimming is
 // expressed through instance matrices, not Object3D transform churn.
 root.traverse(o=>{if(o!==root){o.updateMatrix();o.matrixAutoUpdate=false;}});
 function batch(id){
   const key=SPECIES[id]?id:'crucian';if(fishBatches.has(key))return fishBatches.get(key);
   const spec=SPECIES[key],bg=fishGeometry(spec),tg=fishGeometry(spec,true);
   ownedGeometry.push(bg,tg);
   const bodies=new THREE.InstancedMesh(bg,fishMat,FISH_JAR_CAPACITY),tails=new THREE.InstancedMesh(tg,fishMat,FISH_JAR_CAPACITY);
   for(const m of [bodies,tails]){m.count=0;m.castShadow=false;m.receiveShadow=false;m.frustumCulled=true;m.boundingSphere=new THREE.Sphere(V(0,.43,0),.59);m.boundingBox=new THREE.Box3(V(-.54,.08,-.54),V(.54,.68,.54));m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);m.updateMatrix();m.matrixAutoUpdate=false;root.add(m)}
   bodies.name=spec.name+'·鱼身';tails.name=spec.name+'·可摆动尾鳍';
   const b={bodies,tails,key,used:0};fishBatches.set(key,b);return b;
 }
 let snapshot=normalizeSnapshot(options.snapshot??life?.getSnapshot?.('fishJar')),quality='auto',opened=false,disposed=false;
 let simTime=0,acc=0,feedUntil=0,lastEnvHour=NaN,lastEnvDate='',lastWaterDate='',nearby=false,ticks=0,dialog=null,lastFocus=null,confirmRelease=null,visibleFish=true;
 let careClock=beijingClock(life),clockChecked=Date.now();const facing=V(),toward=V();
 function clockNow(force=false){const now=Date.now();if(force||now-clockChecked>3000){if(force)life?.syncCalendar?.();clockChecked=now;careClock=beijingClock(life)}return careClock}
 function visual(f){
   let v=fishVisuals.get(f.id);if(v)return v;
   const h=hash(f.id),h2=hash(f.id+'angle'),h3=hash(f.id+'size'),key=SPECIES[f.species]?f.species:'crucian';
   // Records preserve the true catch size (cm). Scale live mesh realistically
   // within the metre-wide vat rather than clip an oversized fish into clay.
   const len=clamp(f.length*.01,.075,.337),sc=len/1.07;
   const maxR=Math.max(.13,.43-len*.56);
   v={id:f.id,key,len,sc,a:h2*TAU,depth:.115+.125*h3,rad:clamp(.15+h*.15,.12,maxR),maxR,spd:(.34+.40*hash(f.id+'spd'))*(h3>.5?1:-1),phase:h*TAU};
   fishVisuals.set(f.id,v);return v;
 }
 function updateTransforms(dt=0,feed=0){
   for(const b of fishBatches.values())b.used=0;
   for(const f of snapshot.fish){
     const v=visual(f),b=batch(v.key),idx=b.used++;
     const spd=v.spd*(1+feed*.28);
     v.a+=dt*spd;
     const phase=v.phase,theta=v.a,r=clamp(v.rad+.034*Math.sin(theta*2+phase)-feed*.028,.11,v.maxR);
     const x=r*Math.cos(theta),z=r*.88*Math.sin(theta)+.023*Math.sin(theta*3+phase),y=.624-v.depth+.023*Math.sin(theta*1.3+phase)+.031*feed;
     const vx=-r*Math.sin(theta)*spd,vz=(r*.88*Math.cos(theta)+.069*Math.cos(theta*3+phase))*spd;
     const yaw=Math.atan2(-vz,vx)+.034*Math.sin(simTime*7+phase);
     qBody.setFromAxisAngle(unitY,yaw);P.set(x,y,z);scale.setScalar(v.sc);matrix.compose(P,qBody,scale);b.bodies.setMatrixAt(idx,matrix);
     // Pivot on peduncle: tail oscillates independently and continuously.
     tailOffset.set(-.39*v.sc,0,0).applyQuaternion(qBody).add(P);
     qTail.setFromAxisAngle(unitY,.29*Math.sin(simTime*(6.1+2.7*Math.abs(v.spd))+phase));qTail.premultiply(qBody);
     tailMatrix.compose(tailOffset,qTail,scale);b.tails.setMatrixAt(idx,tailMatrix);
   }
   for(const b of fishBatches.values()){const n=b.used;for(const m of [b.bodies,b.tails]){m.count=n;m.visible=n>0&&visibleFish;if(n)m.instanceMatrix.needsUpdate=true;}}
 }
 function rebuild(){const ids=new Set(snapshot.fish.map(f=>f.id));for(const id of fishVisuals.keys())if(!ids.has(id))fishVisuals.delete(id);updateTransforms(0,clamp((feedUntil-performance.now())/8000,0,1));}
 rebuild();
 function getSnapshot(){return clone(snapshot)}
 function loadSnapshot(s,{persist=false}={}){
   const next=normalizeSnapshot(s);
   // Persist first; if the host rejects the snapshot, don't expose an
   // uncommitted fish or a duplicate inventory receipt.
   if(persist){try{if(onChange(clone(next))===false)return false}catch{return false}}
   snapshot=next;lastEnvHour=NaN;rebuild();if(opened)renderDialog();return true;
 }
 function hasFish(id){return snapshot.fish.some(f=>f.id===id)}
 function canKeep(c){const f=fishRecord(c);return !!f&&(hasFish(f.id)||snapshot.fish.length<FISH_JAR_CAPACITY)}
 function snapshotWithFish(c){
   const f=fishRecord(c);if(!f||!canKeep(f))return null;
   const next=getSnapshot();if(!hasFish(f.id))next.fish.push(f);return next;
 }
 function addFish(c){
   const f=fishRecord(c);if(!f)return false;if(hasFish(f.id))return true;
   const next=snapshotWithFish(f);return !!next&&loadSnapshot(next,{persist:true});
 }
 function removeFish(id,{release=false}={}){
   const old=snapshot.fish.find(f=>f.id===id);if(!old)return false;
   const next=getSnapshot();next.fish=next.fish.filter(f=>f.id!==id);
   // Real receipt transaction first: if inventory is full or save fails,
   // preserve the fish in its jar instead of deleting it.
   if(typeof life?.settleTankRemoval==='function'){
     if(!life.settleTankRemoval(id,next,{release})){const stored=life.getSnapshot?.('fishJar');if(stored)loadSnapshot(stored,{persist:false});return false}
     loadSnapshot(life.getSnapshot?.('fishJar')??next,{persist:false});
   }else if(typeof options.onWithdraw==='function'){
     if(options.onWithdraw(old,next,{release})!==true)return false;
     loadSnapshot(next,{persist:false});
   }else{
     if(!release&&typeof life?.add==='function'&&!life.add({fish:1},{journal:'从鱼缸收取'+old.name+'一尾。'}))return false;
     if(!release&&!life?.add)return false;if(!loadSnapshot(next,{persist:true})){if(!release)life?.consume?.({fish:1});return false}
   }
   notify(release?'已将'+old.name+'放生归溪。':'已将'+old.name+'收进食材篮。');return true;
 }
 function feed(){
   const c=clockNow(true);if(!snapshot.fish.length){notify('缸中尚无鱼。');return false}
   if(sameDay(snapshot,'fed',c)){notify(TEXT.nofood);return false}
   const next=getSnapshot();next.fedDay=c.day;next.fedDate=c.date;if(!loadSnapshot(next,{persist:true})){notify('养护记录未保存，请再试一次。');return false}feedUntil=performance.now()+8000;notify('投下少许鱼食，鱼群游近水面。');return true;
 }
 function refreshWater(){
   const c=clockNow(true);if(sameDay(snapshot,'water',c)){notify(TEXT.nowater);return false}
   const next=getSnapshot();next.waterDay=c.day;next.waterDate=c.date;if(!loadSnapshot(next,{persist:true})){notify('养护记录未保存，请再试一次。');return false}notify('为鱼缸添换了清水。');return true;
 }
 function setQuality(q){quality=['low','auto','high','ultra'].includes(q)?q:'auto'}
 function setEnvironment(env={}){
   // Lighting affects water tint only; never affects care or fish-day clock.
   const hour=Number.isFinite(+env.hour)?+env.hour:12,c=clockNow();
   if(hour===lastEnvHour&&c.date===lastEnvDate&&snapshot.waterDate===lastWaterDate)return;
   lastEnvHour=hour;lastEnvDate=c.date;lastWaterDate=snapshot.waterDate;
   const lighting=Math.max(0,Math.sin(Math.PI*(hour-6)/12)),age=snapshot.waterDate?Math.max(0,(Date.parse(c.date)-Date.parse(snapshot.waterDate))/86400000):0;
   waterUniforms.daylight.value=.14+lighting*.86;waterUniforms.clarity.value=Math.max(.74,1-.025*Math.min(age,6));
 }
 function update(dt=.016,camera,env){
   if(disposed)return;
   const cp=camera?.position??camera;
   const d2=cp&&Number.isFinite(cp.x)?(cp.x-root.position.x)**2+(cp.z-root.position.z)**2:Infinity;
   let facingJar=true;if(!opened&&d2>1.65**2&&d2<64&&camera?.getWorldDirection){camera.getWorldDirection(facing);toward.set(root.position.x-cp.x,root.position.y+.48-cp.y,root.position.z-cp.z).normalize();facingJar=facing.dot(toward)>-.09}
   nearby=opened||(d2<(quality==='low'?5.5:7.5)**2&&facingJar);
   // Dynamic instance bounds cover the entire vat. Frustum culling works
   // even when fish move, and far-away fish don't spend hidden draw calls.
   const show=opened||d2<(quality==='low'?5.5:quality==='high'||quality==='ultra'?12:8)**2;
   if(show!==visibleFish){visibleFish=show;for(const b of fishBatches.values())for(const m of [b.bodies,b.tails])m.visible=visibleFish&&m.count>0}
   if(!nearby){acc=0;return}
   const frame=clamp(Number(dt)||0,0,.12);acc+=frame;
   const step=quality==='low'?.12:quality==='ultra'?.045:.075;
   if(acc<step)return;
   const elapsed=Math.min(acc,.18);acc=0;simTime+=elapsed;const feed=clamp((feedUntil-performance.now())/8000,0,1);
   if(env)setEnvironment(env);
   waterUniforms.clock.value=simTime;waterUniforms.ripple.value=feed>0?.72:0;
   if(snapshot.fish.length)updateTransforms(elapsed,feed);
   ticks++;
 }
 // A compact paper-like panel: no persistent canvas animation, no fake daily
 // timer; UI reflects actual real-clock care and real inventory receipts.
 function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
 function button(text,handler,cls='fxjar-btn'){const b=el('button',cls,text);b.type='button';b.onclick=handler;return b}
 function ensureDialog(){
   if(dialog||typeof document==='undefined')return;
   if(!document.querySelector('link[data-fx-fishjar]')){const css=document.createElement('link');css.rel='stylesheet';css.href=new URL('./fish-jar.css?v=5',import.meta.url).href;css.dataset.fxFishjar='';document.head.append(css)}
   dialog=el('dialog','fxjar');dialog.setAttribute('aria-labelledby','fxjar-title');document.body.append(dialog);
   dialog.addEventListener('cancel',e=>{e.preventDefault();close()});
   dialog.addEventListener('close',()=>{if(opened)close()});
   dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()}});
 }
 function drawActions(row,f){
   const buttons=el('div','fxjar-fish-actions');
   if(confirmRelease===f.id){
     buttons.append(el('span','fxjar-confirm','确定放生这尾鱼？'),button('确认放生',()=>{confirmRelease=null;removeFish(f.id,{release:true})},'fxjar-btn warn'),button('取消',()=>{confirmRelease=null;renderDialog()},'fxjar-btn quiet'));
   }else buttons.append(button('收取',()=>{if(!removeFish(f.id))notify('暂时无法收取，食材篮可能已满。')},'fxjar-btn quiet'),button('放生',()=>{confirmRelease=f.id;renderDialog()},'fxjar-btn quiet'));
   row.append(buttons);
 }
 function renderDialog(){
   if(!dialog||!opened)return;const c=clockNow(true);
   dialog.textContent='';
   const head=el('header','fxjar-head');head.append(el('div','fxjar-eyebrow','庭 · 一缸清波'),button('×',close,'fxjar-close'));
   const h=el('h2','fxjar-title','庭前养鱼缸');h.id='fxjar-title';head.append(h);head.append(el('p','fxjar-sub',snapshot.fish.length+' / '+FISH_JAR_CAPACITY+' 尾 · 北京 '+c.date));
   dialog.append(head);
   const bar=el('div','fxjar-care');const a=button(sameDay(snapshot,'fed',c)?'今日已喂':'投少许鱼食',feed),b=button(sameDay(snapshot,'water',c)?'今日已添水':'添换清水',refreshWater);
   a.disabled=!snapshot.fish.length||sameDay(snapshot,'fed',c);b.disabled=sameDay(snapshot,'water',c);bar.append(a,b);dialog.append(bar);
   const list=el('ul','fxjar-list');
   if(!snapshot.fish.length){const p=el('li','fxjar-empty',TEXT.empty);list.append(p)}
   else for(const f of snapshot.fish){
      const li=el('li','fxjar-fish');const main=el('div','fxjar-desc');
      const name=el('strong','',f.name);main.append(name);
      const detail=[f.length.toFixed(1)+' cm',Math.round(f.weight)+' g',f.quality].filter(Boolean);
      main.append(el('small','',detail.join(' · ')));
      li.append(main);drawActions(li,f);list.append(li);
   }
   dialog.append(list,el('p','fxjar-foot','鱼缸记录独立保存；收取才加入食材篮，放生不会重复得到鱼。每日养护以北京日期为准。'));
   if(snapshot.fish.length===FISH_JAR_CAPACITY)dialog.append(el('p','fxjar-capacity',TEXT.capacity));
 }
 function open(){
   if(disposed||opened||typeof document==='undefined')return false;ensureDialog();lastFocus=document.activeElement;opened=true;confirmRelease=null;renderDialog();
   if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');
   document.dispatchEvent(new CustomEvent('fuxue:fishjar',{detail:{open:true}}));onOpen();dialog.querySelector('.fxjar-close')?.focus({preventScroll:true});return true;
 }
 function close(){
   if(!opened)return;opened=false;confirmRelease=null;
   if(dialog?.open){if(typeof dialog.close==='function')dialog.close();else dialog.removeAttribute('open')}
   document.dispatchEvent(new CustomEvent('fuxue:fishjar',{detail:{open:false}}));onClose();if(lastFocus?.isConnected)lastFocus.focus?.({preventScroll:true});
 }
 const colliders=[new THREE.Box3(V(position[0]-.55,position[1],position[2]-.55),V(position[0]+.55,position[1]+.732,position[2]+.55))];
 const stations={fishJar:{name:'庭前鱼缸',position:[position[0],position[1]+1.48,position[2]+1.02],target:[position[0],position[1]+.47,position[2]],desc:'近看水面，观察养在缸中的鱼。'}};
 function dispose(){if(disposed)return;close();disposed=true;scene.remove(root);if(dialog)dialog.remove();for(const g of ownedGeometry)g.dispose();for(const m of ownedMaterials)m.dispose();for(const t of ownedTextures)t.dispose();for(const b of fishBatches.values()){b.bodies.dispose?.();b.tails.dispose?.()}}
 function getDiagnostics(){return {fish:snapshot.fish.length,capacity:FISH_JAR_CAPACITY,nearby,visibleFish,animationTicks:ticks,quality,instanceBatches:[...fishBatches.values()].reduce((n,b)=>n+(b.bodies.visible&&b.bodies.count?2:0),0),opened,realDate:clockNow().date}}
 return {group:root,colliders,stations,capacity:FISH_JAR_CAPACITY,hasFish,canKeep,snapshotWithFish,addFish,removeFish,feed,refreshWater,getSnapshot,loadSnapshot,open,close,isOpen:()=>opened,update,setQuality,setEnvironment,getDiagnostics,dispose};
}
