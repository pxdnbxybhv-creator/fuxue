// 拂雪 · 桌上清供 | Original procedural geometry and decoration.
import * as THREE from 'three';

const T = THREE, PI = Math.PI, TAU = PI * 2;
const xyz = (x,y,z=0) => new T.Vector3(x,y,z);
const clamp = (x,a,b) => Math.max(a,Math.min(b,x));
const group = (name,parent) => { const g=new T.Group(); g.name=name; if(parent)parent.add(g);return g; };
const standard = (color, roughness=.5, props={}) => new T.MeshStandardMaterial({color,roughness,...props});
function random(seed) { let a=seed|0; return () => {a=(Math.imul(1664525,a)+1013904223)|0;return (a>>>0)/4294967296;}; }
function surface(w,h) {
  const c=typeof document!=='undefined'?document.createElement('canvas'):typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(w,h):null;
  if(!c)return null;c.width=w;c.height=h;return c;
}
function tex(c, repeat=false) {
  if(!c)return null;const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;
  if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping;
  t.anisotropy=2;return t;
}
function wash(cx,col,a=1){cx.globalAlpha=a;cx.fillStyle=col;cx.strokeStyle=col;}
function porcelainMap(seed,small=false){
  const W=small?512:1024,H=small?256:512,c=surface(W,H);if(!c)return null;
  const x=c.getContext('2d'); const rnd=random(seed); x.scale(W/1024,H/512);
  x.fillStyle='#e2e9df';x.fillRect(0,0,1024,512);
  // Quiet speckling beneath the transparent glaze; never use unrelated brand artwork.
  for(let k=0;k<5600;k++){wash(x,rnd()<.45?'#adada1':'#f9fbef',rnd()*.1);const s=rnd()*1.7+.3;x.fillRect(rnd()*1024,rnd()*512,s,s*.7);}
  const inks=['#163a65','#285783','#46748e','#2f5886','#537d9a'];
  const cobalt=()=>inks[Math.floor(rnd()*inks.length)];
  function strokePath(col,a,w,cb){x.beginPath();cb();x.globalAlpha=a;x.strokeStyle=col;x.lineWidth=w;x.lineCap='round';x.lineJoin='round';x.stroke();}
  // Three distinct hand-built folded branches on the round body. Curves are
  // drawn with ragged ink edges and open-white petals, not tiled stock decals.
  function twig(ax,ay,bx,by,width,dir){
    const mx=(ax+bx)/2+dir*(8+rnd()*10),my=(ay+by)/2+dir*(rnd()*13);
    strokePath('#233f65',.85,width,()=>{x.moveTo(ax,ay);x.quadraticCurveTo(mx,my,bx,by);});
    strokePath('#6383a1',.68,Math.max(.7,width*.28),()=>{x.moveTo(ax-1,ay);x.quadraticCurveTo(mx-1,my,bx,by);});
  }
  function bud(px,py,scale){
    x.save();x.translate(px,py);x.rotate(rnd()*PI);x.scale(scale*(small?1.10:1.46),scale*(small?1.10:1.46));
    if(rnd()<.24){wash(x,cobalt(),.86);x.beginPath();x.ellipse(0,0,2.6,4.8,-.2,0,TAU);x.fill();}
    else{
      for(let n=0;n<5;n++){x.save();x.rotate(n*TAU/5);wash(x,n%3===1?'#a4bbc0':'#e9eddf',.97);x.beginPath();x.ellipse(0,-4.3,3.4+rnd(),4.1+rnd(),0,0,TAU);x.fill();x.strokeStyle=cobalt();x.globalAlpha=.88;x.lineWidth=1.45;x.stroke();x.restore();}
      wash(x,'#2a4b70',.87);x.beginPath();x.arc(0,0,1.45,0,TAU);x.fill();
      for(let i=0;i<5;i++){const a=rnd()*TAU,rr=1.8+rnd()*1.6;x.fillRect(Math.cos(a)*rr,Math.sin(a)*rr,1.1,1.1);}
    }x.restore();
  }
  const repeats=small?4:3,span=1024/repeats;
  for(let n=-1;n<=repeats;n++){
    const sx=n*span+9,sy=small?359:382;let px=sx,py=sy;
    const points=[[.12,-22],[.27,-52],[.40,-74],[.51,-124],[.66,-148],[.80,-187],[.91,-204]];
    for(let j=0;j<points.length;j++){const endX=sx+span*points[j][0],endY=sy+points[j][1]+(n%2)*9;
      twig(px,py,endX,endY,Math.max(1.3,12-j*1.47),j%2?-1:1);
      if(j>0){const d=(j%2?1:-1), bx=px+14+rnd()*17,by=py+d*(18+rnd()*23);twig(px,py,bx,by,Math.max(1,3.2-j*.28),d);bud(bx,by,.62+rnd()*.5);
        if(j>2){twig(bx-7,by-d*6,bx+17,by+d*10,1.2,-d);bud(bx+16,by+d*10,.5+rnd()*.35);}
      }if(j>2&&j%2===0)bud(px,py,1.02);px=endX;py=endY;
    }
  }
  const bands=small?[[36,3],[47,1.1],[411,3],[423,1.2]]:[[75,3],[84,1.4],[422,2],[435,4]];
  for(const [yy,ww] of bands){strokePath('#315b7d',.87,ww,()=>{x.moveTo(0,yy);for(let xx=0;xx<=1024;xx+=8)x.lineTo(xx,yy+.5*Math.sin(xx*TAU/128));});}
  x.globalAlpha=1;return tex(c);
}
function woodMap(seed){
  const c=surface(512,256);if(!c)return null;const x=c.getContext('2d'),rnd=random(seed);
  x.fillStyle='#785337';x.fillRect(0,0,512,256);
  for(let n=0;n<420;n++){const y=rnd()*256,p=rnd()*TAU,amp=1+rnd()*5;
    x.strokeStyle=n%4===0?'#d5a36e':'#3d241b';x.globalAlpha=.05+rnd()*.16;x.lineWidth=.4+rnd()*1.5;x.beginPath();
    for(let i=0;i<=512;i+=4){const v=y+amp*Math.sin(i*TAU/512+p)+amp*.35*Math.sin(i*TAU/128+p);if(i===0)x.moveTo(i,v);else x.lineTo(i,v);}x.stroke();}
  x.globalAlpha=1;return tex(c,true);
}
function mesh(parent,geo,mat,x=0,y=0,z=0) {
  const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
}
function box(parent,x,y,z,w,h,d,mat){return mesh(parent,new T.BoxGeometry(w,h,d),mat,x,y,z);}
function axialLathe(points,segments=64,uvY=false) {
  const geom=new T.LatheGeometry(points.map(([r,y])=>new T.Vector2(r,y)),segments);
  if(uvY){const uv=geom.attributes.uv,ys=points.map(p=>p[1]);const lo=Math.min(...ys),hi=Math.max(...ys);
    for(let i=0;i<uv.count;i++)uv.setY(i,(ys[i%ys.length]-lo)/(hi-lo||1));uv.needsUpdate=true;}
  return geom;
}
function lathe(parent,points,mat,segments=64,uvY=false){return mesh(parent,axialLathe(points,segments,uvY),mat);}
function band(parent,r,y,thick,mat) {
  const m=mesh(parent,new T.TorusGeometry(r,thick,6,64),mat,0,y,0);m.rotation.x=PI/2;return m;
}
// A tube swept in the XY plane. Both ends have actual rims; the pouring
// channel has a continuous hollow bore, so looking into it does not reveal a cap.
function swept(parent,pts,radii,widths,mat,{length=26,rings=20,wall=0,open=false}={}) {
  const curve=new T.CatmullRomCurve3(pts.map(p=>xyz(...p)),false,'centripetal');
  const pos=[],idx=[],uv=[];const interp=(arr,t)=>{let f=t*(arr.length-1),i=Math.min(arr.length-2,Math.floor(f));return T.MathUtils.lerp(arr[i],arr[i+1],f-i);};
  const layers=wall>0?2:1, row=rings+1;
  for(let layer=0;layer<layers;layer++)for(let i=0;i<=length;i++){
    const t=i/length,p=curve.getPoint(t),v=curve.getTangent(t).normalize(),n=xyz(-v.y,v.x,0).normalize(),side=new T.Vector3().crossVectors(v,n).normalize();
    const r=interp(radii,t)-layer*wall,w=interp(widths,t)-layer*wall;
    for(let j=0;j<=rings;j++){const ang=j*TAU/rings;const a=p.clone().addScaledVector(n,r*Math.cos(ang)).addScaledVector(side,w*Math.sin(ang));pos.push(a.x,a.y,a.z);uv.push(j/rings,t);}
  }
  const slab=(length+1)*row;
  for(let layer=0;layer<layers;layer++)for(let i=0;i<length;i++)for(let j=0;j<rings;j++){const a=layer*slab+i*row+j,b=a+1,c=a+row,d=c+1;if(!layer)idx.push(a,b,c,b,d,c);else idx.push(a,c,b,b,c,d);}
  if(layers===2){for(let j=0;j<rings;j++){let a=length*row+j,b=a+1,c=a+slab,d=b+slab;idx.push(a,b,c,b,d,c);a=j;b=a+1;c=a+slab;d=b+slab;idx.push(a,c,b,b,c,d);}}
  else if(!open){for(let i=0;i<2;i++){const base=i*length*row;const p=curve.getPoint(i),mid=pos.length/3;pos.push(p.x,p.y,p.z);uv.push(.5,i);for(let j=0;j<rings;j++){if(i)idx.push(base+j,base+j+1,mid);else idx.push(base+j+1,base+j,mid);}}}
  const g=new T.BufferGeometry();g.setIndex(idx);g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
  return mesh(parent,g,mat);
}
function pillRect(w,d,r){
  const x=-w/2,y=-d/2,x2=w/2,y2=d/2,s=new T.Shape();s.moveTo(x+r,y);s.lineTo(x2-r,y);s.quadraticCurveTo(x2,y,x2,y+r);s.lineTo(x2,y2-r);s.quadraticCurveTo(x2,y2,x2-r,y2);s.lineTo(x+r,y2);s.quadraticCurveTo(x,y2,x,y2-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);return s;
}
function board(parent,w,d,h,r,y,mat,bevel=.0015){
  const g=new T.ExtrudeGeometry(pillRect(w,d,r),{depth:h,steps:1,bevelEnabled:!!bevel,bevelSegments:2,bevelSize:bevel,bevelThickness:bevel,curveSegments:5});
  g.rotateX(-PI/2); // flat face in XZ, top at y+h
  // Avoid stretching a single 0.5m texture over just a few UV texels.
  const pos=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv;
  for(let i=0;i<u.count;i++)if(Math.abs(n.getY(i))>.65)u.setXY(i,pos.getX(i)/w+.5,pos.getZ(i)/d+.5);
  return mesh(parent,g,mat,0,y,0);
}
// Static batching within each individually selectable object. One draw per
// material per vessel, not one draw per lip/rim/utensil/wood strip.
function pack(g) {
  const by=new Map();
  for(const m of [...g.children])if(m.isMesh && !Array.isArray(m.material)){
    m.updateMatrix();const list=by.get(m.material)||[];list.push(m);by.set(m.material,list);
  }
  for(const [mat,ms] of by){
    if(ms.length<2)continue;let count=0,ic=0;for(const m of ms){const b=m.geometry;count+=b.attributes.position.count;ic+=b.index?.count??b.attributes.position.count;}
    const pp=new Float32Array(count*3),nn=new Float32Array(count*3),tt=new Float32Array(count*2),ii=count<65536?new Uint16Array(ic):new Uint32Array(ic);
    let o=0,k=0;const p=new T.Vector3(),n=new T.Vector3(),norm=new T.Matrix3();
    for(const m of ms){const b=m.geometry,pa=b.attributes.position,na=b.attributes.normal,ta=b.attributes.uv;norm.getNormalMatrix(m.matrix);
      for(let i=0;i<pa.count;i++){p.fromBufferAttribute(pa,i).applyMatrix4(m.matrix).toArray(pp,(o+i)*3);if(na)n.fromBufferAttribute(na,i).applyNormalMatrix(norm).toArray(nn,(o+i)*3);if(ta){tt[(o+i)*2]=ta.getX(i);tt[(o+i)*2+1]=ta.getY(i);}}
      for(let j=0;j<(b.index?.count??pa.count);j++)ii[k++]=o+(b.index?b.index.getX(j):j);
      o+=pa.count;g.remove(m);b.dispose();
    }
    const b=new T.BufferGeometry();b.setAttribute('position',new T.BufferAttribute(pp,3));b.setAttribute('normal',new T.BufferAttribute(nn,3));b.setAttribute('uv',new T.BufferAttribute(tt,2));b.setIndex(new T.BufferAttribute(ii,1));mesh(g,b,mat);
  }
}
function ident(g,id,label,detail) {const data={type:'tea',id,title:label,label,description:detail};g.userData.interact=data;g.traverse(o=>{if(o.isMesh)o.userData.interact=data;});}
function liquid(parent,r,y,mat) {
  // Small, visibly curved meniscus; not a bright flat decal pretending to be tea.
  return lathe(parent,[[r,y+.0012],[r*.983,y+.0002],[r*.935,y],[r*.71,y-.00012],[r*.35,y-.00012],[0,y-.00012]],mat,64);
}
function teapot(parent,m) {
  const g=group('雪梅 · 青花梨式壶',parent);
  // Exterior, neck and inner edge are one turned porcelain shell.
  lathe(g,[[0,.002],[.036,.002],[.04,.0028],[.041,.006],[.039,.009],[.047,.012],[.057,.018],[.067,.029],[.075,.044],[.078,.055],[.078,.063],[.076,.074],[.071,.086],[.063,.097],[.053,.107],[.043,.114],[.04,.119],[.0405,.122],[.0395,.123],[.035,.123],[.034,.119],[.033,.112]],m.pattern,80,true);
  // Thrower's lid: overhanging lip, dome, finial and thumb vent.
  lathe(g,[[.034,.1175],[.039,.1205],[.042,.121],[.0427,.1228],[.041,.125],[.034,.127],[.029,.13],[.022,.134],[.011,.1375],[.004,.138],[0,.138]],m.glaze);
  band(g,.0406,.124,.00075,m.cobalt);band(g,.0379,.007,.00065,m.biscuit);
  lathe(g,[[0,.137],[.006,.1375],[.0067,.1394],[.0051,.142],[.0058,.144],[.0085,.146],[.009,.149],[.007,.152],[.004,.1536],[0,.154]],m.glaze,40);
  const v=lathe(g,[[.0011,.0001],[0,.0001]],m.black,12);v.position.set(.0184,.136,.004);v.rotation.z=-.18;
  swept(g,[[.060,.060,0],[.085,.066,0],[.105,.077,0],[.123,.100,0],[.139,.120,0],[.154,.133,0]],
    [.025,.024,.019,.014,.011,.0093],[.022,.021,.016,.012,.0105,.0093],m.glaze,{length:30,rings:24,wall:.0022});
  swept(g,[[-.051,.102,0],[-.078,.112,0],[-.100,.115,0],[-.122,.107,0],[-.130,.087,0],[-.126,.065,0],[-.114,.045,0],[-.088,.035,0],[-.064,.037,0]],
    [.012,.008,.007,.0067,.0065,.0065,.007,.008,.012],[.015,.010,.009,.0085,.0085,.0085,.009,.010,.014],m.glaze,{length:38,rings:16});
  pack(g);ident(g,'qinghua-pot','雪梅青花壶','折枝梅以浓淡钴蓝绕过梨形壶身；一道细细的子母线把壶盖与壶口相扣。');return g;
}
function cup(parent,m,id,filled) {
  const g=group('薄胎青花盏 '+id,parent);
  // Saucer has a concave well, rolled edge, and a raised foot.
  lathe(g,[[0,.001],[.019,.001],[.0205,.002],[.02,.0032],[.029,.0037],[.039,.0049],[.048,.007],[.052,.0098],[.0525,.0108],[.0522,.012],[.05,.0125],[.043,.0105],[.033,.0077],[.023,.0061],[.018,.006],[0,.006]],m.glaze,64);
  band(g,.049,.0118,.0004,m.cobalt);
  // Inside is smooth plain glaze, not an outside motif printed through the cup.
  const cy=.006;
  const p=lathe(g,[[0,0],[.016,0],[.018,.0006],[.019,.0024],[.018,.004],[.023,.006],[.028,.012],[.032,.020],[.0352,.031],[.037,.039],[.0385,.044],[.039,.046],[.0387,.0468],[.0374,.047]],m.cupPaint,64,true);p.position.y=cy;
  const inside=lathe(g,[[.0374,.047],[.0367,.0456],[.0347,.038],[.033,.029],[.029,.019],[.024,.0115],[.017,.0073],[.009,.0067],[0,.0066]],m.glaze,64);inside.position.y=cy;
  if(filled){
    const liquidMesh=liquid(g,.0348,cy+.0365,m.tea),geo=liquidMesh.geometry;
    // Light traverses a shorter path near the white ceramic wall, so the
    // liquor reads as amber at the edge, chestnut in its deeper centre.
    const pos=geo.attributes.position,colors=new Float32Array(pos.count*3);
    const deep=new T.Color(0x6a3817),shallow=new T.Color(0xbe8840),v=new T.Color();
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),z=pos.getZ(i),q=Math.min(1,Math.hypot(x,z)/.0348);
      v.copy(deep).lerp(shallow,.13+.65*Math.pow(q,7)+.04*(x/.035)*q).toArray(colors,3*i);
    }
    geo.setAttribute('color',new T.BufferAttribute(colors,3));
  }
  band(g,.0378,cy+.0441,.00045,m.cobalt);pack(g);
  ident(g,id,filled?'七分茶 · 青花盏':'留白 · 青花盏',filled?'杯中七分茶，琥珀色茶汤在釉面边缘凝成一圈细亮的水线。':'薄胎小盏尚空，可看见内壁的白釉和露出的圈足。');return g;
}
function contactMat(){
  const c=surface(64,64);if(!c)return null;const x=c.getContext('2d'),gr=x.createRadialGradient(32,32,0,32,32,31.8);gr.addColorStop(0,'rgba(30,17,11,0.37)');gr.addColorStop(.48,'rgba(32,17,10,0.24)');gr.addColorStop(.8,'rgba(34,18,10,0.10)');gr.addColorStop(1,'rgba(33,17,7,0)');x.fillStyle=gr;x.fillRect(0,0,64,64);
  return new T.MeshBasicMaterial({map:tex(c),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
}
function touchShadow(parent,m,x,z,w,d,y){if(!m)return;const s=mesh(parent,new T.PlaneGeometry(w,d),m,x,y,z);s.rotation.x=-PI/2;s.castShadow=s.receiveShadow=false;s.renderOrder=2;s.userData.ignorePick=true;s.userData.pickThrough=true;}
function spindleBetween(parent,a,b,r1,r2,mat,sides=18){
  const d=b.clone().sub(a),m=mesh(parent,new T.CylinderGeometry(r2,r1,d.length(),sides,1),mat);
  m.quaternion.setFromUnitVectors(xyz(0,1,0),d.normalize());m.position.copy(a).add(b).multiplyScalar(.5);return m;
}
function brushAndStone(root,m) {
  const set=group('墨池与山形笔架',root);set.position.set(.025,.801,-1.086);set.rotation.y=.075;
  const stone=group('端石研',set);stone.position.x=.014;
  // A carved asymmetric oval well. Darker recessed ink with a polished rim.
  const s=lathe(stone,[[0,.001],[.05,.001],[.056,.005],[.058,.012],[.057,.020],[.055,.024],[.046,.025],[.041,.022],[.038,.016],[.031,.012],[0,.012]],m.inkstone,56);
  s.scale.set(1.58,1,1);const puddle=liquid(stone,.037,.0157,m.ink);puddle.scale.set(1.58,1,1);
  const ink=box(stone,-.019,.032,.009,.081,.012,.018,m.inkstick);ink.rotation.y=.28;
  for(let i=0;i<3;i++){const x=-.039+i*.013;const inset=box(stone,x,.0385,.008-(i-1)*.003,.006,.0004,.0021,m.brass);inset.rotation.y=.35;}
  pack(stone);ident(stone,'inkstone','墨池','石砚浅池留着墨光，旁边齐放着一方松烟墨。');
  // A freestanding porcelain mountain rest for the two real-scale writing brushes.
  const rest=group('山形青瓷笔架',set);rest.position.set(-.118,0,.110);
  const sh=new T.Shape();sh.moveTo(-.05,0);sh.quadraticCurveTo(-.052,.006,-.047,.009);sh.bezierCurveTo(-.041,.012,-.040,.027,-.035,.026);sh.bezierCurveTo(-.030,.025,-.032,.012,-.023,.011);sh.bezierCurveTo(-.011,.009,-.011,.044,-.004,.042);sh.bezierCurveTo(.004,.042,.005,.015,.014,.014);sh.bezierCurveTo(.023,.013,.023,.029,.031,.027);sh.bezierCurveTo(.039,.026,.041,.012,.049,.008);sh.quadraticCurveTo(.053,.005,.048,0);sh.lineTo(-.05,0);
  const rg=new T.ExtrudeGeometry(sh,{depth:.008,bevelEnabled:true,bevelSegments:2,bevelSize:.002,bevelThickness:.002,curveSegments:5});mesh(rest,rg,m.celadon);rest.rotation.y=.19;
  const brushes=group('紫毫与兼毫',set);
  function brush(x0,y0,z0,dir,shaft,col){
    const d=xyz(...dir).normalize();let pos=xyz(x0,y0,z0),along=n=>pos.clone().addScaledVector(d,n);
    spindleBetween(brushes,pos,along(shaft),.0034,.0043,col);spindleBetween(brushes,along(.010),along(.012),.0037,.0037,m.brass);
    spindleBetween(brushes,along(shaft),along(shaft+.013),.0054,.0055,m.inkstick);spindleBetween(brushes,along(shaft+.0125),along(shaft+.014),.0058,.0058,m.brass);
    spindleBetween(brushes,along(shaft+.014),along(shaft+.022),.0051,.0062,m.hair);spindleBetween(brushes,along(shaft+.022),along(shaft+.047),.0062,.00035,m.hair);
  }
  brush(-.149,.007,-.033,[.12,.09,1],.191,m.bamboo);brush(-.126,.007,-.047,[.22,.082,1],.174,m.rosewood);pack(brushes);return set;
}
export function buildTea(scene){
  const root=group('拂雪 · 清供茶席',scene);
  const plain={color:0xe0e8dc,roughness:.22,clearcoat:.75,clearcoatRoughness:.135,metalness:0,ior:1.5};
  const paintMap=porcelainMap(89123),cupMap=porcelainMap(27,true),grain=woodMap(723);
  const m={
    glaze:new T.MeshPhysicalMaterial(plain),
    pattern:new T.MeshPhysicalMaterial({...plain,color:paintMap?0xffffff:0xe1e6da,...(paintMap?{map:paintMap}:{})}),
    cupPaint:new T.MeshPhysicalMaterial({...plain,color:cupMap?0xffffff:0xe1e6da,...(cupMap?{map:cupMap}:{})}),
    cobalt:standard(0x204b6c,.28),biscuit:standard(0xa79176,.72),black:standard(0x1a2426,.65),
    tea:new T.MeshPhysicalMaterial({color:0xffffff,vertexColors:true,roughness:.075,clearcoat:.8,clearcoatRoughness:.035,ior:1.333,metalness:0}),
    wood:standard(grain?0xffffff:0x785135,.39,grain?{map:grain}:{}), dark:standard(0x3a261b,.47), rosewood:standard(0x5b3528,.37),
    brass:standard(0xac8750,.37,{metalness:.65}),bamboo:standard(0xad8652,.43),
    inkstone:standard(0x404144,.275),inkstick:standard(0x262426,.66),ink:new T.MeshPhysicalMaterial({color:0x15181a,roughness:.13,clearcoat:.75}),
    celadon:new T.MeshPhysicalMaterial({color:0x9bac91,roughness:.26,clearcoat:.66,clearcoatRoughness:.14}), hair:standard(0x443832,.82)
  };
  const ao=contactMat();
  const service=group('青花茶席',root);service.position.set(.65,.801,-.67);service.rotation.y=-.075;
  const tray=group('竹纹木承 · 茶盘',service);board(tray,.625,.344,.011,.018,.004,m.dark,.001);
  board(tray,.63,.35,.009,.020,.013,m.wood,.00155);
  // The removable lattice board is raised over a black-lined drip reservoir.
  board(tray,.589,.311,.002,.010,.022,m.dark,.0005);
  for(let n=0;n<16;n++){
    const slat=box(tray,0,.0263,-.143+n*.019,.583,.006,.0163,m.wood),uv=slat.geometry.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*.9+.085*n,uv.getY(i)*.104+n*.079);
  }
  for(const z of [-.164,.164])box(tray,0,.030,z,.615,.017,.011,m.rosewood);
  for(const x of [-.306,.306])box(tray,x,.0295,0,.011,.016,.327,m.rosewood);
  for(const x of [-.291,.291])for(const z of [-.154,.154]){const m0=mesh(tray,new T.CylinderGeometry(.0022,.0022,.0009,12),m.brass,x,.0298,z);m0.castShadow=false;}
  pack(tray);touchShadow(tray,ao,0,.006,.74,.46,.0002);ident(tray,'tea-tray','木承茶盘','窄格板下藏一道浅浅的承水槽，深木框用四枚小铜钉收边。');
  const surf=.0294;
  const pot=teapot(tray,m);pot.position.set(-.101,surf,-.017);pot.rotation.y=-.34;
  const a=cup(tray,m,'tea-cup',true);a.position.set(.146,surf,.071);a.rotation.y=-.9;
  const b=cup(tray,m,'empty-cup',false);b.position.set(.188,surf,-.061);b.rotation.y=.82;
  // Delicate bamboo tea pick resting crosswise on the rear edge; intentionally
  // separated from the brush station behind/left of this service.
  touchShadow(pot,ao,0,-.002,.19,.14,.0005);touchShadow(a,ao,0,0,.124,.116,.0005);touchShadow(b,ao,0,0,.124,.116,.0005);
  const pick=group('竹茶则',tray);pick.position.set(-.092,surf+.005,-.112);pick.rotation.y=.05;
  spindleBetween(pick,xyz(-.112,0,0),xyz(.071,.001,0),.002,.0037,m.bamboo);
  spindleBetween(pick,xyz(.071,.001,0),xyz(.096,.002,0),.0037,.001,m.bamboo);pack(pick);
  brushAndStone(root,m);
  // Movable containers preserve their child vessels and shadows. Dimensions
  // are conservative world metre bounds around each actual base origin.
  // Handles, ceramic surfaces and their contact shadows never move relative
  // to the vessel. Only the separately carriable group transforms stay live.
  const movable=new Set([tray,pot,a,b]);
  root.traverse(o=>{if(o===root||movable.has(o))return;o.updateMatrix();o.matrixAutoUpdate=false;});
  root.getPlacementItems=()=>[
   {type:'tea',id:'tea-tray',object:tray,width:.634,depth:.354,height:.039,base:0,top:.0294,container:true},
   {type:'tea',id:'qinghua-pot',object:pot,width:.32,depth:.169,height:.157,base:0},
   {type:'tea',id:'tea-cup',object:a,width:.107,depth:.107,height:.055,base:0},
   {type:'tea',id:'empty-cup',object:b,width:.107,depth:.107,height:.055,base:0}
  ].map(v=>({...v,label:v.object.userData.interact?.label||v.id}));
  root.userData.focus={point:[.65,.875,-.67],eye:[.93,1.13,-.19]};
  return root;
}
