import * as THREE from 'three';
import {works} from './assets/books/catalog.js?v=4';

// No text is fetched from third parties at runtime. Public-domain transcriptions are lazy-loaded.
const ASSET=new URL('./assets/books/',import.meta.url), CSS=new URL('./reader.css',import.meta.url);
const W=.237,H=.323,T=.028, DESK=new THREE.Vector3(-.55,.835,-.65), UP=new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI/2,0,-.055,'XYZ'));
const font='"Songti SC","Songti TC","Noto Serif CJK SC","STSong","PMingLiU",serif';
const safeStore={get(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
const byId=new Map(works.map(w=>[w.id,w])), fileCache=new Map();
function getFile(path){if(!fileCache.has(path)){const p=fetch(new URL(path,ASSET)).then(r=>{if(!r.ok)throw Error('无法打开底本');return r.json()}).catch(e=>{fileCache.delete(path);throw e});fileCache.set(path,p)}return fileCache.get(path)}
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v)), ink='#2d2a22';
function rand(seed){return()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}}
function canvas(w,h){return Object.assign(document.createElement('canvas'),{width:w,height:h})}
function vertical(c,s,x,y,fs,gap=1.06,color=ink){c.fillStyle=color;c.font=`${fs}px ${font}`;c.textAlign='center';c.textBaseline='top';for(const ch of s){c.fillText(ch,x,y);y+=fs*gap}}
function texture(c){const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t}
function coverAtlas(w,index){
 const s=canvas(768,768),c=s.getContext('2d'),rng=rand(1711+index*193);
 c.fillStyle=w.tone;c.fillRect(0,0,768,768);
 for(let j=0;j<650;j++){c.strokeStyle=j%2?'rgba(255,250,225,.065)':'rgba(13,15,12,.095)';c.beginPath();c.moveTo(0,j);c.lineTo(768,j+(rng()-.5)*2);c.stroke()}
 for(let i=0;i<740;i+=2){c.strokeStyle='rgba(248,233,208,.04)';c.beginPath();c.moveTo(i,0);c.lineTo(i+.5,659);c.stroke()}
 for(let i=0;i<6000;i++){c.fillStyle=rng()>.4?'rgba(234,219,178,.14)':'rgba(8,20,20,.13)';c.fillRect(rng()*735,rng()*650,.7+rng()*2,.5+rng()*1.8)}
 // Primary cover: 4-hole thread binding and hand-mounted bibliographic title slip.
 c.shadowColor='rgba(12,13,10,.58)';c.shadowBlur=4;c.shadowOffsetX=1;c.shadowOffsetY=2;c.fillStyle='#dbc9a5';c.fillRect(43,47,84,463);c.shadowBlur=0;c.shadowOffsetX=c.shadowOffsetY=0;
 c.fillStyle='#ecdfbb';c.fillRect(45,48,80,459);
 c.strokeStyle='#796c52';c.lineWidth=1.5;c.strokeRect(48,51,73,451);c.strokeRect(52,55,65,443);
 vertical(c,w.title,84,95,48,1.10,'#25231d');vertical(c,'拂雪藏',83,403,19,1.17,'#555343');
 c.strokeStyle='#906152';c.lineWidth=1.6;c.strokeRect(72,463,23,23);vertical(c,'雪',83.5,465,18,1,'#945042');
 c.strokeStyle='rgba(31,35,28,.52)';c.lineWidth=2;c.strokeRect(5,5,407,608);
 for(const y of [57,224,408,557]){c.fillStyle='#252620';c.beginPath();c.ellipse(377,y,4,4.7,0,0,7);c.fill();c.strokeStyle='#514f3e';c.lineWidth=5;c.beginPath();c.moveTo(377,y+1);c.lineTo(413,y+2);c.stroke();c.strokeStyle='#cfc39b';c.lineWidth=2.2;c.beginPath();c.moveTo(377,y);c.lineTo(415,y+.7);c.stroke()}
 c.strokeStyle='#d2c6a1';c.lineWidth=2.5;c.beginPath();c.moveTo(378,57);c.lineTo(378,556);c.stroke();
 // Cut edges: irregular bamboo-paper leaves with fine physical grain.
 c.fillStyle='#cdbe98';c.fillRect(0,643,768,125);
 for(let j=644;j<768;j++){const a=.05+rng()*.3;c.strokeStyle=rng()>.46?`rgba(97,78,52,${a})`:`rgba(251,243,209,${a})`;c.lineWidth=.6+rng();c.beginPath();c.moveTo(0,j);c.bezierCurveTo(180,j+rng()*1.7,490,j-1,768,j+rng());c.stroke()}
 // Narrow band used on decorative volumes' spines.
 c.fillStyle='#ddd0ab';c.fillRect(563,139,80,270);c.lineWidth=2;c.strokeStyle='#72634d';c.strokeRect(566,143,74,262);vertical(c,w.title,603,157,33,1.08);
 return texture(s);
}
const geoCache=new Map();
function closedGeo(){
 if(geoCache.has('book'))return geoCache.get('book');
 const g=new THREE.BoxGeometry(1,1,1),uv=g.attributes.uv;
 // Atlas regions: +X sewn leading edge, -X fore edge, ±Y paper ends, +Z title cover, -Z plain back.
 const rects=[[426,5,25,610],[4,647,756,118],[5,649,753,115],[5,649,753,115],[2,2,413,614],[422,5,115,607]];
 for(let f=0;f<6;f++){const [x,y,w,h]=rects[f];for(let k=0;k<4;k++){const j=f*4+k,u=uv.getX(j),v=uv.getY(j); if(f===1)uv.setXY(j,(x+(1-v)*w)/768,1-(y+u*h)/768);else uv.setXY(j,(x+u*w)/768,1-(y+(1-v)*h)/768)}}
 g.clearGroups();geoCache.set('book',g);return g
}

// Faded silk, bamboo-paper edges, and covered fascicle cases. These atlases
// deliberately avoid bright uniform paper; slightly darkened cuts catch less light.
function stockAtlas(w,index,wrapped){
 const s=canvas(512,512),c=s.getContext('2d'),rng=rand(6589+index*703);
 const silk=['#354645','#554a43','#716448','#4a494b','#405359','#655441'][index];
 c.fillStyle=silk;c.fillRect(0,0,512,512);
 let glaze=c.createLinearGradient(0,0,512,340);glaze.addColorStop(0,'#0916125e');glaze.addColorStop(.32,'#c5b99722');glaze.addColorStop(.62,'#e8ddc117');glaze.addColorStop(1,'#14161263');c.fillStyle=glaze;c.fillRect(0,0,512,360);
 for(let y=1;y<355;y+=1.5){c.strokeStyle=y%3?'#dcd0b618':'#17151232';c.beginPath();c.moveTo(0,y);c.lineTo(512,y+(rng()-.5)*1.3);c.stroke()}
 for(let x=1;x<512;x+=2){c.fillStyle=x%4?'#0306071c':'#d3c6a41a';c.fillRect(x,0,.65,359)}
 // A few localized, worn threads around corners and the fore edge.
 for(let k=0;k<380;k++){const side=k%4,x=side===0?3+rng()*13:side===1?301-rng()*13:rng()*306,y=side===2?3+rng()*15:side===3?348-rng()*15:rng()*350;
  c.fillStyle=rng()>.53?'#d5b88e39':'#211a1642';c.fillRect(x,y,.8+rng()*2.6,1+rng()*3)}
 c.strokeStyle='#14181276';c.lineWidth=2.2;c.strokeRect(5,5,297,338);
 c.fillStyle='#b3a484';c.fillRect(25,23,56,wrapped?137:167);c.strokeStyle='#635844';c.lineWidth=1.2;c.strokeRect(28,26,50,wrapped?131:161);vertical(c,w.title,53,36,wrapped?24:26,1.09,'#353029');
 c.fillStyle='#7c463b';c.strokeStyle='#843f34';c.strokeRect(42,wrapped?136:167,23,23);vertical(c,'雪',53,wrapped?139:170,19,1,'#8b4837');
 if(!wrapped){for(let y of [36,118,235,319]){c.fillStyle='#111b19';c.fillRect(283,y-2,4,6);c.strokeStyle='#a99b77';c.lineWidth=1.4;c.beginPath();c.moveTo(285,y);c.lineTo(306,y+1);c.stroke()}c.strokeStyle='#b4ab83';c.beginPath();c.moveTo(284,36);c.lineTo(284,319);c.stroke()}
 else{c.strokeStyle='#252f2b';c.lineWidth=4;c.strokeRect(12,9,282,331);c.strokeStyle='#948567';c.lineWidth=1;c.strokeRect(17,14,272,322)}
 // Age is in the cut of the actual text block, not an overlay on the cloth.
 const age=['#a18c67','#8b7a5b','#b0a17e','#9e8b67','#95846a','#ab9677'][index];
 let p=c.createLinearGradient(0,365,0,438);p.addColorStop(0,'#5d4d36');p.addColorStop(.15,age);p.addColorStop(.50,age);p.addColorStop(.88,age);p.addColorStop(1,'#6c5740');c.fillStyle=p;c.fillRect(0,365,512,73);
 for(let k=0;k<52;k++){let y=368+k*1.27+(rng()-.5)*.7;c.strokeStyle=rng()>.68?'#e0cfa538':'#634c3741';c.lineWidth=.4+rng()*.48;c.beginPath();c.moveTo(0,y);c.bezierCurveTo(126,y+.8+rng(),371,y-1-rng(),512,y+(rng()-.5));c.stroke()}
 for(let k=0;k<96;k++){let x=rng()*512,y=369+rng()*63,r=rng()*3.7+.5;c.fillStyle='rgba(87,56,23,'+(rng()*.12+.04)+')';c.beginPath();c.ellipse(x,y,r*1.9,r*.65,rng()-.5,0,Math.PI*2);c.fill()}
 c.fillStyle='#54463234';c.fillRect(0,365,8,73);c.fillRect(505,365,7,73);
 // Silk-wrapped horizontal ends carry small hand-written identification slips.
 let sp=c.createLinearGradient(0,443,0,510);sp.addColorStop(0,'#1d2420');sp.addColorStop(.25,silk);sp.addColorStop(.76,silk);sp.addColorStop(1,'#1c2625');c.fillStyle=sp;c.fillRect(0,443,512,67);
 for(let y=446;y<509;y+=2){c.fillStyle='#c7b9a01a';c.fillRect(0,y,512,1)}
 c.fillStyle='#ab9b7c';c.fillRect(46,455,130,41);c.strokeStyle='#665a47';c.strokeRect(48,457,126,37);c.fillStyle='#332e25';c.font='25px '+font;c.textAlign='center';c.textBaseline='middle';c.fillText(w.title,109,475);
 c.strokeStyle='#a79b7a';c.lineWidth=1.6;c.beginPath();c.moveTo(198,448);c.lineTo(198,505);c.stroke();
 for(let x of [14,503]){c.fillStyle='#c1a97731';c.fillRect(x,444,5,62)}
 return texture(s)
}
function stockGeo(wrapped){
 const key='stock'+wrapped;if(geoCache.has(key))return geoCache.get(key);
 const pos=[],nor=[],uv=[];
 const page=[3,367,506,68],end=[3,445,506,62],slip=[2,2,305,346],plain=[312,4,194,347],band=[318,79,185,24];
 // Body is inset from both cloth covers, leaving the slight lips found on
 // real stitched volumes. The front shows either paper or the old silk case.
 function part(sx,sy,sz,z,cover){
  const base=new THREE.BoxGeometry(sx,sy,sz),a=base.attributes.uv;
  const rect=cover?[band,band,band,band,slip,plain]:[wrapped?end:page,page,page,wrapped?end:page,plain,plain];
  for(let f=0;f<6;f++)for(let k=0;k<4;k++){
   const j=f*4+k,U=a.getX(j),V=a.getY(j),[x,y,w,h]=rect[f],swap=f<2&&!cover;
   a.setXY(j,(x+(swap?V:U)*w)/512,1-(y+(swap?U:1-V)*h)/512)
  }
  const g=base.toNonIndexed(),p=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv;
  for(let i=0;i<p.count;i++){pos.push(p.getX(i),p.getY(i),p.getZ(i)+z);nor.push(n.getX(i),n.getY(i),n.getZ(i));uv.push(u.getX(i),u.getY(i))}
  base.dispose();g.dispose()
 }
 part(.976,.98,.82,0,false);part(1,1,.09,.455,true);part(1,1,.09,-.455,true);
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeBoundingBox();g.computeBoundingSphere();geoCache.set(key,g);return g
}

function planePage(side){
 const nx=14,ny=2,vs=[],ns=[],uv=[],ix=[];
 for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){const t=i/nx;const x=side*W*t,z=.0008+.007*Math.sin(Math.PI*t)-.006*t;vs.push(x,H*(j/ny-.5),z);ns.push(-side*(.007*Math.PI*Math.cos(Math.PI*t)-.006)/W,0,1);uv.push(side<0?1-t:t,j/ny)}
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i,b=a+1,c=a+nx+1,d=c+1;if(side===1)ix.push(a,b,d,a,d,c);else ix.push(a,d,b,a,c,d)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vs,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(ns,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeBoundingSphere();return g;
}
function paperTexture(w,heading,text,start,page,right){
 const s=canvas(480,650),c=s.getContext('2d'),rng=rand(right?977:778);
 const g=c.createLinearGradient(0,0,480,0);g.addColorStop(0,right?'#b5a27a':'#e6d7ab');g.addColorStop(.15,'#eadbb3');g.addColorStop(.75,'#e9d9b1');g.addColorStop(1,right?'#d5c39b':'#bea980');c.fillStyle=g;c.fillRect(0,0,480,650);
 for(let i=0;i<4000;i++){c.fillStyle='rgba(111,86,49,.09)';c.fillRect(rng()*480,rng()*650,1+rng()*3,.7)}
 c.strokeStyle='#8a7453';c.lineWidth=2;c.strokeRect(35,50,408,545);c.strokeRect(39,54,400,537);c.strokeStyle='#b2a080';c.lineWidth=.8;
 for(let i=0;i<=8;i++){c.beginPath();c.moveTo(61+i*47,54);c.lineTo(61+i*47,591);c.stroke()}
 const chars=Array.from(text),n=17;for(let i=0;i<8;i++)vertical(c,chars.slice(start+i*n,start+(i+1)*n).join(''),417-i*47,69,24,1.22);
 c.font='16px '+font;c.fillStyle='#584c39';c.textAlign='center';c.fillText(w.title+'　'+heading.slice(0,9),240,34);c.font='14px '+font;c.fillText('拂雪書房　·　'+page,240,623);return texture(s)
}
function element(tag,cls,txt){const e=document.createElement(tag);e.className=cls||'';if(txt!==undefined)e.textContent=txt;return e}
function sheetUI(){
 const root=element('div','fxb-root');root.innerHTML=`
 <div class="fxb-browse" hidden><section role="dialog" aria-modal="true" aria-label="书架藏书"><div class="fxb-heading"><div><p>拂 雪 書 房 ・ 藏 書</p><h2>架上六種</h2></div><button data-act="dismiss" aria-label="关闭书目">合目 ×</button></div><div class="fxb-catalog"></div><small>点击书名取出 · 读到的位置保存在本机</small></section></div>
 <aside class="fxb-bar" hidden aria-label="手中或书案上的书"><span class="fxb-bar-id"></span><button data-act="read">展卷</button><button data-act="place"></button><button data-act="return">归架</button></aside>
 <div class="fxb-reader" hidden><section class="fxb-chamber" role="dialog" aria-modal="true" aria-label="古籍阅读"><header class="fxb-head"><div class="fxb-brand">拂雪藏書</div><strong class="fxb-title"></strong><span class="fxb-mode"></span><button data-act="close" aria-label="合卷并返回书房">合卷 ×</button></header>
 <div class="fxb-spread"><article class="fxb-leaf fxb-left"><div class="fxb-running"></div><div class="fxb-paper"></div><div class="fxb-folio"></div></article><article class="fxb-leaf fxb-right"><div class="fxb-running"></div><div class="fxb-paper"></div><div class="fxb-folio"></div></article></div>
 <footer class="fxb-tools"><button data-act="prev" aria-label="前一页">上一页</button><label>目录 <select aria-label="跳转篇章"></select></label><span class="fxb-counter" aria-live="polite"></span><a class="fxb-source" target="_blank" rel="noreferrer">底本 ↗</a><button data-act="next" aria-label="后一页">下一页</button></footer>
 </section></div>`;
 document.body.append(root);return root;
}
export function buildBooks(scene){
 if(!document.querySelector('link[data-fuxue-books]')){const l=document.createElement('link');l.rel='stylesheet';l.href=CSS.href;l.dataset.fuxueBooks='';document.head.append(l)}
 const root=sheetUI(),qs=s=>root.querySelector(s),reader=qs('.fxb-reader'),browse=qs('.fxb-browse'),bar=qs('.fxb-bar'),spread=qs('.fxb-spread'),chapterSel=qs('select'),catalog=qs('.fxb-catalog');
 const group=new THREE.Group();group.name='拂雪·藏书';scene.add(group);
 const materials=works.map((w,i)=>new THREE.MeshStandardMaterial({map:coverAtlas(w,i),roughness:.84,metalness:0})), geometry=closedGeo();
 const floating=new THREE.Group();floating.name='取出的线装书';scene.add(floating);floating.visible=false;
 const shelfMeshes=new Map(), origins=new Map(), bookPoses=safeStore.get('fuxue.books.placement.v2',{}),open=new THREE.Group();let quickPlace=null;floating.add(open);
 const shade=new THREE.MeshStandardMaterial({color:0xcdbc94,roughness:1}),strip=new THREE.MeshStandardMaterial({color:0x4d5b59,roughness:.9});
 const leaves=[], faces=[];
 for(const s of [-1,1]){
  const cover=new THREE.Mesh(new THREE.BoxGeometry(W+.009,H+.006,.005),strip);cover.position.set(s*W*.5,0,-.028);open.add(cover);
  const block=new THREE.Mesh(new THREE.BoxGeometry(W-.002,H-.004,.018),shade);block.position.set(s*W*.5,0,-.015);open.add(block);
  const mat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.94,side:THREE.DoubleSide});const pg=new THREE.Mesh(planePage(s),mat);open.add(pg);leaves.push(pg);faces.push(mat)
 }
 const hinge=new THREE.Group();open.add(hinge);const flip=new THREE.Mesh(planePage(1),new THREE.MeshStandardMaterial({color:0xf0e1bd,roughness:.9,side:THREE.DoubleSide}));hinge.add(flip);hinge.visible=false;
 const shelfY=[.92,.92,.92,1.48,1.48,1.48],shelfX=[1.31,2.30,3.35,1.31,2.30,3.35];
 for(let i=0;i<works.length;i++){
  const w=works[i],m=new THREE.Mesh(geometry,materials[i]);m.scale.set(W,H,T);m.position.set(shelfX[i],shelfY[i]+H*.51,-2.694);m.rotation.set(-.095,(i%3-1)*.047,((i*17)%5-2)*.018);m.name='取阅《'+w.title+'》';m.userData.interact={type:'book',id:w.id,label:'取阅《'+w.title+'》'};m.castShadow=true;m.receiveShadow=true;group.add(m);shelfMeshes.set(w.id,m);origins.set(w.id,{position:m.position.clone(),quaternion:m.quaternion.clone()});
  const r=element('button','fxb-catalog-entry');r.type='button';r.dataset.book=w.id;r.style.setProperty('--cloth',w.tone);const icon=element('i','fxb-cover-chip',w.title),txt=element('span'),title=element('strong','',w.title),desc=element('small','',w.author+' · '+w.scope);txt.append(title,desc);r.append(icon,txt);catalog.append(r)
 }

 // Rare books tend to be kept horizontally. Deliberately leave breathing
 // space in the cabinet; no piles intersect the cabinet's crown moulding.
 const wrapped=works.map((w,i)=>i===0||i===3||i===5);
 const stockMaterials=works.map((w,i)=>new THREE.MeshStandardMaterial({map:stockAtlas(w,i,wrapped[i]),roughness:.95,metalness:0,color:0xeee9dc}));
 const rgen=rand(599),arr=works.map(()=>[]),matrix=new THREE.Object3D(),tint=new THREE.Color();
 // [centre, volume count, title/cover, width, depth, base yaw in radians].
 // The lower-left space is reserved for the archival chest; positions of all
 // six separately displayed, readable books remain untouched.
 const stacks=[
  [[1.92,3,2,.32,.235,.065],[2.46,6,1,.37,.258,-.025],[3.10,4,4,.31,.24,.11],[3.67,8,0,.27,.287,-.08]],
  [[1.78,4,4,.32,.223,.06],[2.79,2,3,.39,.266,-.055],[3.74,3,2,.215,.194,.115]],
  [[1.77,2,5,.29,.285,-.10],[2.78,5,1,.36,.252,.047],[3.72,1,0,.22,.283,-.03]],
  [[1.31,5,3,.37,.253,.10],[1.87,8,2,.32,.25,-.035],[2.47,3,0,.34,.285,-.075],[3.19,5,5,.39,.256,.085],[3.73,4,4,.22,.208,.015]]
 ];
 for(const [row,y] of [.36,.92,1.48,2.04].entries())for(const [x,n,id,w,h,yaw] of stacks[row]){
  let base=y+.001,stackZ=-2.84+(rgen()-.5)*.052;
  for(let k=0;k<n;k++){
   const book=wrapped[id]&&k===0&&n>=2?id:(k===n-1&&n>=5?(id+2)%works.length:id);
   let ww=w+(rgen()-.5)*.022,hh=h+(rgen()-.5)*.018,th=wrapped[book]?(n===1?.073:.035+rgen()*.025):.014+rgen()*.016;
   if(k===n-1){ww*=.94+rgen()*.08;hh*=.92+rgen()*.09}
   const offsetX=(rgen()-.5)*(k===n-1?.05:.026),offsetZ=(rgen()-.5)*(k===n-1?.045:.027);base+=th/2;
   matrix.position.set(x+offsetX,base,stackZ+offsetZ);matrix.rotation.set(-Math.PI/2,yaw+(rgen()-.5)*.13,0,'YXZ');matrix.scale.set(ww,hh,th);matrix.updateMatrix();
   tint.setHex([0xeee1b9,0xf1ead9,0xe1d8c3,0xd0c2aa,0xbeb69b,0xebe4d7][Math.floor(rgen()*6)]);
   arr[book].push([matrix.matrix.clone(),tint.clone()]);base+=th/2+.0009
  }
 }
 arr.forEach((a,i)=>{if(!a.length)return;let mesh=new THREE.InstancedMesh(stockGeo(wrapped[i]),stockMaterials[i],a.length);a.forEach(([m,c],j)=>{mesh.setMatrixAt(j,m);mesh.setColorAt(j,c)});mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;mesh.receiveShadow=true;mesh.castShadow=true;mesh.name='线装函本 '+works[i].title;mesh.userData.interact={type:'book',id:works[i].id,label:'取阅《'+works[i].title+'》'};group.add(mesh)});
 let active=null,mode='shelf',reading=false,browsing=false,text='',chars=[],ch=0,offset=0,ready=false,ticket=0,error=false,flipTime=0,flipDir=1,showToken=0,lastFocus=null;
 const layout={rows:12,cols:7,count:2,get size(){return this.rows*this.cols*this.count}},saved=safeStore.get('fuxue.books.progress.v1',{});
 const pos=new THREE.Vector3(),q=new THREE.Quaternion(),localQuat=new THREE.Quaternion().setFromEuler(new THREE.Euler(-.44,-.08,.035)),eye=new THREE.Vector3();

 const groundQuat=new THREE.Quaternion(),yawEuler=new THREE.Euler(-Math.PI/2,0,0,'YXZ');
 const validPose=p=>p&&['x','y','z','yaw'].every(k=>Number.isFinite(p[k]))&&Math.abs(p.x)<70&&Math.abs(p.z)<70&&p.y>=0&&p.y<8;
 function orient(yaw){yawEuler.y=yaw;return groundQuat.setFromEuler(yawEuler)}
 function applyClosed(id){const m=shelfMeshes.get(id),o=origins.get(id),p=bookPoses[id];if(!m||!o)return;if(validPose(p)){m.position.set(p.x,p.y+T/2+.001,p.z);m.quaternion.copy(orient(p.yaw))}else{m.position.copy(o.position);m.quaternion.copy(o.quaternion)}}
 for(const id of shelfMeshes.keys()){if(bookPoses[id]&&!validPose(bookPoses[id]))delete bookPoses[id];applyClosed(id)}
 function savePoses(){safeStore.set('fuxue.books.placement.v2',bookPoses)}
 function deactivate(restoreShelf=false){if(!active)return false;if(reading)closeReader(false);storeMark();++ticket;const id=active.id;if(restoreShelf){delete bookPoses[id];savePoses()}applyClosed(id);shelfMeshes.get(id).visible=true;floating.visible=false;delete floating.userData.interact;active=null;mode='shelf';ready=false;hinge.visible=false;refreshBar();notify();return true}
 function placeAt(p){if(!active||!validPose(p))return false;if(reading)closeReader(false);const pose={x:p.x,y:p.y,z:p.z,yaw:p.yaw,surface:String(p.surface||'custom'),label:String(p.label||'桌上'),closed:!!p.closed};bookPoses[active.id]=pose;savePoses();mode='desk';applyClosed(active.id);
  const m=shelfMeshes.get(active.id);m.visible=pose.closed;floating.visible=!pose.closed;if(floating.visible){floating.position.set(pose.x,pose.y+.035,pose.z);floating.quaternion.copy(orient(pose.yaw));floating.scale.setScalar(1)}refreshBar();notify();return true}
 function pickup(id){if(!byId.has(id))return false;if(active?.id===id){if(reading)closeReader(false);if(browsing)dismiss(false);if(mode==='hand')return true;const m=shelfMeshes.get(id);floating.visible=true;m.visible=false;mode='hand';refreshBar();notify();return true}return select(id)}
 function cancelPickup(){if(!active)return false;const p=bookPoses[active.id];if(mode==='hand'&&validPose(p))return placeAt(p);return deactivate(false)}
 function movableBooks(){return works.map(w=>{const m=shelfMeshes.get(w.id),isActive=active?.id===w.id,held=isActive&&mode==='hand',open=isActive&&mode==='desk'&&floating.visible;return {type:'book',id:w.id,label:w.title,object:(held||open)?floating:m,held,open,pose:bookPoses[w.id]||null,width:open?W*2+.012:W,depth:H,height:open?.036:T}})}
 function notify(){document.dispatchEvent(new CustomEvent('fuxue:reader',{detail:{open:reading||browsing,mode,id:active?.id??null}}))}
 function identify(obj){if(typeof obj==='string')return obj;if(obj?.id&&typeof obj.id==='string'&&byId.has(obj.id))return obj.id;while(obj){if(obj.userData?.interact?.type==='book')return obj.userData.interact.id;obj=obj.parent}return null}
 function storeMark(){if(active&&ready){saved[active.id]={ch,offset};safeStore.set('fuxue.books.progress.v1',saved)}}
 function restoreFocus(){const e=lastFocus;lastFocus=null;if(e?.isConnected)e.focus?.({preventScroll:true})}
 function refreshBar(){floating.userData.ignorePick=mode==='hand';floating.traverse(o=>{if(o.isMesh)o.userData.ignorePick=mode==='hand'});bar.hidden=(!active||reading||browsing);if(!active)return;qs('.fxb-bar-id').textContent=(mode==='desk'?(bookPoses[active.id]?.label||'案上'):'手中')+' · '+active.title;qs('[data-act=place]').textContent=mode==='desk'?'取到手中':'置于案上'}
 function texturePages(){
  if(!active)return;
  // Use the actual characters of the current folio, even when outside the zoomed reader.
  const t=ready?text:active.first, loc=ready?offset:0, k=active.chapters[ch]?.h||'', take=Math.max(1,Math.min(136,layout.rows*layout.cols));
  [1,0].forEach((mi,i)=>{const m=faces[mi];m.map?.dispose();m.map=paperTexture(active,k,t,loc+i*take,1+Math.floor(loc/take)+i,i===0);m.needsUpdate=true});
  strip.color.set(active.tone);
 }
 async function loadChapter(nextCh,mark=0,atEnd=false){
  const w=active;if(!w)return;const currentTicket=++ticket;ch=clamp(nextCh,0,w.chapters.length-1);offset=Number.isFinite(mark)?Math.max(0,mark):0;ready=false;error=false;text='';chars=[];const info=w.chapters[ch];if(reading)paint();
  try{const file=await getFile(info.f);if(ticket!==currentTicket||active!==w)return;const v=file[info.n];if(typeof v!=='string'||!v.length)throw Error('空白章节');text=v;chars=Array.from(v);ready=true;offset=atEnd?Math.max(0,(Math.ceil(chars.length/layout.size)-1)*layout.size):clamp(offset,0,Math.max(0,chars.length-1));if(reading)paint();texturePages();storeMark()}
  catch{if(ticket!==currentTicket||active!==w)return;error=true;if(reading)paint()}
 }
 function select(id){
  const w=byId.get(id);if(!w)return false;if(reading)closeReader(false);if(browsing)dismiss(false);
  if(active?.id===id){read();return true}
  storeMark();if(active)deactivate(false);active=w;mode='hand';floating.userData.interact={type:'book',id,label:'展读《'+w.title+'》'};const m=shelfMeshes.get(id);m.visible=false;floating.position.copy(m.position);floating.quaternion.copy(m.quaternion);floating.scale.setScalar(.52);floating.visible=true;
  const a=saved[w.id]||{},v=Number.isInteger(a.ch)?clamp(a.ch,0,w.chapters.length-1):0;ch=v;ready=false;offset=0;texturePages();loadChapter(v,a.offset||0);
  refreshBar();notify();return true
 }

 function place(dest){
  if(!active)return false;if(dest==='held')dest='hand';if(dest==='shelve'||dest==='return')dest='shelf';if(!['shelf','hand','desk'].includes(dest))return false;
  if(reading)closeReader(false);
  if(dest==='shelf')return deactivate(true);
  if(dest==='hand')return pickup(active.id);
  if(quickPlace)return quickPlace();
  return placeAt({x:DESK.x,y:.800,z:DESK.z,yaw:-.055,surface:'desk',label:'书案',closed:false})
 }
 function setOptions(){chapterSel.replaceChildren();active.chapters.forEach((c,i)=>{const opt=element('option','',c.h);opt.value=i;chapterSel.append(opt)})}
 function dimensions(){
  const ref=qs('.fxb-right .fxb-paper');if(!ref.clientWidth||!ref.clientHeight)return;
  const fs=parseFloat(getComputedStyle(ref).fontSize)||19;
  layout.count=getComputedStyle(qs('.fxb-left')).display==='none'?1:2;
  layout.cols=Math.max(2,Math.floor((ref.clientWidth-10)/(fs*1.7)));layout.rows=Math.max(4,Math.floor((ref.clientHeight-8)/(fs*1.19)));
 }
 function renderLeaf(n,article,heading){
  const paper=article.querySelector('.fxb-paper'),status=article.querySelector('.fxb-running');status.textContent=active.title+'　／　'+heading;paper.replaceChildren();
  if(!ready){if(n===0)paper.append(element('span','fxb-wait',error?'正文未能载入。请检查网络后重新展卷。':'正在展卷…'));article.querySelector('.fxb-folio').textContent='';return}
  const cap=layout.cols*layout.rows, start=offset+n*cap, fragment=document.createDocumentFragment();for(let i=0;i<layout.cols;i++){
   const begin=start+i*layout.rows;if(begin>=chars.length)break;
   const column=element('span','fxb-column',chars.slice(begin,begin+layout.rows).join(''));fragment.append(column)
  }
  paper.append(fragment);article.querySelector('.fxb-folio').textContent=start<chars.length?'拂雪書房　·　'+(1+Math.floor(start/cap)):'';
 }
 function paint(){
  if(!reading||!active)return;dimensions();const h=active.chapters[ch].h,pg=Math.floor(offset/layout.size)+1,total=Math.max(1,Math.ceil(chars.length/layout.size));chapterSel.value=ch;
  qs('.fxb-title').textContent=active.title;qs('.fxb-mode').textContent=mode==='desk'?'案头展读':'手中展读';qs('.fxb-source').href=active.source;qs('.fxb-source').title='查看《'+active.title+'》数字底本';
  renderLeaf(0,qs('.fxb-right'),h);renderLeaf(1,qs('.fxb-left'),h);qs('.fxb-counter').textContent=ready?'本篇 '+pg+' / '+total:'';
  qs('[data-act=prev]').disabled=!ready||(ch===0&&offset===0);qs('[data-act=next]').disabled=!ready||(ch===active.chapters.length-1&&offset+layout.size>=chars.length);
 }
 function read(){
  if(!active)return;lastFocus=document.activeElement;if(browsing)dismiss(false);reading=true;reader.hidden=false;refreshBar();setOptions();paint();if(error)loadChapter(ch,offset);showToken++;const st=showToken;requestAnimationFrame(()=>{if(reading&&st===showToken){paint();qs('[data-act=close]').focus({preventScroll:true})}});notify()
 }
 function closeReader(focus=true){if(!reading)return;reading=false;reader.hidden=true;showToken++;storeMark();refreshBar();if(focus)restoreFocus();notify()}
 function shelf(){if(reading)closeReader(false);if(browsing){dismiss();return}lastFocus=document.activeElement;browsing=true;browse.hidden=false;refreshBar();catalog.querySelector('button')?.focus({preventScroll:true});notify()}
 function dismiss(focus=true){browsing=false;browse.hidden=true;refreshBar();if(focus)restoreFocus();notify()}
 function turn(dir){
  if(!active||!ready||!reading)return false;let anchor=offset+dir*layout.size;
  if(dir<0&&anchor<0&&offset>0){anchor=0}
  if(anchor>=chars.length||anchor<0){const other=ch+dir;if(other<0||other>=active.chapters.length)return false;loadChapter(other,0,dir<0)}
  else{offset=anchor;paint();texturePages();storeMark()}
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){flipDir=dir;flipTime=.45;hinge.visible=true;spread.classList.remove('fxb-turn-next','fxb-turn-prev');void spread.offsetWidth;spread.classList.add(dir>0?'fxb-turn-next':'fxb-turn-prev')}return true
 }
 root.addEventListener('click',e=>{const b=e.target.closest('button');if(b?.dataset.book){select(b.dataset.book);return}if(!b){if(e.target===browse)dismiss();return}
  switch(b.dataset.act){case'close':closeReader();break;case'prev':turn(-1);break;case'next':turn(1);break;case'place':place(mode==='desk'?'hand':'desk');break;case'return':place('shelf');break;case'read':read();break;case'dismiss':dismiss();break}
 });
 chapterSel.addEventListener('change',()=>loadChapter(+chapterSel.value,0));
 function key(e){
  if(!reading&&!browsing)return;
  if(e.key==='Tab'){const dlg=reading?reader:browse;const els=[...dlg.querySelectorAll('button:not(:disabled),select,a[href]')].filter(x=>x.offsetParent!==null);if(!els.length)return;
   if(e.shiftKey&&document.activeElement===els[0]){e.preventDefault();els.at(-1).focus()}else if(!e.shiftKey&&document.activeElement===els.at(-1)){e.preventDefault();els[0].focus()}return}
  if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();if(reading)closeReader();else dismiss();return}
  if(!reading||e.target===chapterSel||e.altKey||e.ctrlKey||e.metaKey)return;let d=0;if(['ArrowLeft','PageDown'].includes(e.key))d=1;if(['ArrowRight','PageUp'].includes(e.key))d=-1;if(d){e.preventDefault();e.stopImmediatePropagation();turn(d)}
 }
 window.addEventListener('keydown',key,true);
 let touch=null;spread.addEventListener('touchstart',e=>{if(e.touches.length===1)touch=[e.touches[0].clientX,e.touches[0].clientY]}, {passive:true});spread.addEventListener('touchend',e=>{if(!touch)return;const t=e.changedTouches[0],dx=t.clientX-touch[0],dy=t.clientY-touch[1];if(Math.abs(dx)>38&&Math.abs(dx)>Math.abs(dy)*1.35)turn(dx>0?1:-1);touch=null},{passive:true});
 let debounce=0;const resize=()=>{cancelAnimationFrame(debounce);debounce=requestAnimationFrame(()=>{if(reading){paint();texturePages()}})};window.addEventListener('resize',resize);
 function update(dt,camera){
  if(!active||!camera||!floating.visible)return;const damp=1-Math.exp(-Math.max(.005,Math.min(dt||.016,.15))*12);
  if(mode==='hand'){pos.set(.068,-.158,-.56);camera.localToWorld(pos);camera.getWorldQuaternion(q);q.multiply(localQuat)}else{const a=bookPoses[active.id];if(validPose(a)){pos.set(a.x,a.y+.035,a.z);q.copy(orient(a.yaw))}else{pos.copy(DESK);q.copy(UP)}}
  floating.position.lerp(pos,damp);floating.quaternion.slerp(q,damp);const scale=mode==='hand'?.72:1;floating.scale.lerp(eye.setScalar(scale),damp);
  if(flipTime>0){flipTime=Math.max(0,flipTime-(dt||.016));hinge.rotation.y=(flipDir>0?1:-1)*(1-flipTime/.45)*Math.PI;hinge.visible=flipTime>0}
 }
 return {available:works.map(({id,title,author,scope,kind})=>({id,title,author,scope,kind})),interact:o=>select(identify(o)),select,place,shelf,read,close:()=>{if(reading)closeReader();if(browsing)dismiss()},next:()=>turn(1),prev:()=>turn(-1),isReading:()=>reading||browsing,update,pickup,placeAt,cancelPickup,deactivate,movableBooks,setQuickPlacement:fn=>{quickPlace=typeof fn==='function'?fn:null},getState:()=>({id:active?.id??null,mode,reading,browsing,ch,offset,ready,placement:active?bookPoses[active.id]||null:null,bookCount:works.length,count:layout.count,pageSize:layout.size}),group,
 dispose(){window.removeEventListener('keydown',key,true);window.removeEventListener('resize',resize);cancelAnimationFrame(debounce);root.remove();scene.remove(floating,group);faces.forEach(m=>{m.map?.dispose();m.dispose()});[...materials,...stockMaterials].forEach(m=>{m.map?.dispose();m.dispose()})}}
}
