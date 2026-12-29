/**
 * 拂雪 — timber, joinery and furnishings.
 * Dimensions are in metres. Static geometry is batched per material so the
 * profiled edges, chair rails and tiny brass fittings don't cost a draw each.
 */
import * as THREE from 'three';

const A = new URL('./assets/furniture/', import.meta.url).href;
const TAU = Math.PI * 2;
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const X=V(1,0,0), Y=V(0,1,0), Z=V(0,0,1);

// V3 only: true visible seat/rail meshes carry rest metadata, not a large
// invisible bounding pick proxy obscuring adjacent books or furniture.
export const HALL_REST_POSES={
 'sit-hall':{mode:'sit',position:[-.18,1.17,.47],target:[-.43,.91,-.65],exitPosition:[-.81,1.55,.60],exitTarget:[-.18,.90,-.70],fov:58},
 'sit-daybed':{mode:'sit',position:[-3.80,1.15,.42],target:[-2.15,1.25,.18],exitPosition:[-2.92,1.55,.42],exitTarget:[-3.80,.56,.42],fov:58}
};
export function buildFurniture(scene) {
  const group=new THREE.Group(); group.name='文房陈设 · 榫卯木作';scene.add(group);
  const buckets=new Map(), colliders=[], textures=[];let meshOwner=group;
  const loader=new THREE.TextureLoader();
  function tex(file,colour=true,repeat=true) {
    const t=loader.load(A+file); if (colour) t.colorSpace=THREE.SRGBColorSpace;
    if(repeat)t.wrapS=t.wrapT=THREE.RepeatWrapping;
    t.anisotropy=4; textures.push(t);return t;
  }
  const timberMap=tex('pearwood.jpg'), timberN=tex('pearwood-normal.jpg',false), timberR=tex('pearwood-rough.jpg',false);
  const std=(name,opts)=>{const m=new THREE.MeshStandardMaterial(opts);m.name=name;return m};
  // Dry tea-brown, hand-rubbed wood instead of orange lacquer: use actual
  // roughness variation, minute open pores, and softly worn exposed profiles.
  function wood(name,tint,rough=.81){return std(name,{color:tint,map:timberMap,normalMap:timberN,roughnessMap:timberR,normalScale:new THREE.Vector2(.22,.22),roughness:rough,metalness:0,vertexColors:true});}
  const huang=wood('黄花梨·陈年擦蜡',0xf0eee8,.82), light=wood('心材板面',0xf8f5ef,.76);
  const shadowWood=wood('深色檀木线',0xc4b9ae,.88), shelfwood=wood('老楠木柜',0xdbd4cb,.89);
  const ebony=wood('乌木',0x7d746b,.84), interior=wood('柜背阴面',0xc1bab0,.98), bark=wood('老梅皮',0x82786e,.98);
  const woven=std('棕藤软屉',{map:tex('woven.jpg'),color:0xcfc6b6,roughness:.85});
  const brass=std('熟黄铜',{color:0xaa8751,metalness:.72,roughness:.41});
  const celadon=std('青瓷',{color:0x92afa2,roughness:.2,metalness:.03});
  const clay=std('瓷胎圈足',{color:0xc3b9a3,roughness:.57});
  const inkstone=std('端石',{color:0x403d3b,roughness:.42,metalness:.075});
  const rockmat=std('太湖石·灰青',{color:0x837e70,roughness:.75,vertexColors:true});
  const hair=std('狼毫',{color:0x6b4a32,roughness:.95});
  const paper=std('素笺',{color:0xc8bc9e,roughness:.98});
  const bud=std('白梅',{color:0xe6dfc7,roughness:.81});
  const budcore=std('花萼',{color:0x8b5947,roughness:.75});
  const feltMap=tex('felt.jpg');
  const matfelt=std('书毡·墨青',{color:0x5b635d,map:feltMap,roughness:.98});
  const matband=std('织边',{color:0x81795f,map:feltMap,roughness:.94});
  const materials=[huang,light,shadowWood,shelfwood,ebony,interior,bark,woven,brass,celadon,clay,inkstone,rockmat,hair,paper,bud,budcore,matfelt,matband];
  let parentM=new THREE.Matrix4();const q0=new THREE.Quaternion(),one=V(1,1,1),tmp=new THREE.Vector3(),tmpN=V();
  let seq=0;
  const rot=(rx=0,ry=0,rz=0)=>new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz));
  function at(x,y,z,a,work) {const prev=parentM;parentM=prev.clone().multiply(new THREE.Matrix4().compose(V(x,y,z),rot(0,a,0),one));work();parentM=prev;}
  function restAt(id,label,x,y,z,a,work){
    const old=meshOwner,g=new THREE.Group();g.name=label;g.userData.interact={type:'life',id,label,restPose:HALL_REST_POSES[id]};group.add(g);meshOwner=g;
    at(x,y,z,a,work);meshOwner=old;
  }

  function add(g,m,position=V(),q=q0,scale=one,uvScale=null,uvOffset=null) {
    let by=buckets.get(meshOwner);if(!by)buckets.set(meshOwner,by=new Map());
    if(!by.has(m))by.set(m,{p:[],n:[],u:[],c:[],i:[]});
    const b=by.get(m), start=b.p.length/3;
    const world=parentM.clone().multiply(new THREE.Matrix4().compose(position,q,scale)),normal=new THREE.Matrix3().getNormalMatrix(world);
    const a=g.attributes,isTimber=m.map===timberMap;
    const phase=++seq*.61803398875, pieceTone=.94+.082*(phase%1);
    if(isTimber&&!uvOffset)uvOffset=[phase%1,(phase*.471)%1];
    if(!a.normal)g.computeVertexNormals();
    for(let i=0;i<a.position.count;i++){
      tmp.fromBufferAttribute(a.position,i).applyMatrix4(world);b.p.push(tmp.x,tmp.y,tmp.z);
      tmpN.fromBufferAttribute(a.normal,i).applyMatrix3(normal).normalize();b.n.push(tmpN.x,tmpN.y,tmpN.z);
      b.u.push((a.uv?a.uv.getX(i):0)*(uvScale?.[0]??1)+(uvOffset?.[0]??0),(a.uv?a.uv.getY(i):0)*(uvScale?.[1]??1)+(uvOffset?.[1]??0));
      if(isTimber){
        const nnx=Math.abs(a.normal.getX(i)),nny=Math.abs(a.normal.getY(i)),nnz=Math.abs(a.normal.getZ(i));
        const curved=1-Math.max(nnx,nny,nnz);
        const top=Math.max(0,tmpN.y),under=Math.max(0,-tmpN.y);
        // Slightly paler burnish at exposed radiused edges, dark on undersides
        // and close to the floor; factors are intentionally small and linear.
        const wear=1+.18*curved+.025*top-.11*under;
        const nearFloor=.86+.14*Math.min(1,Math.max(0,tmp.y)/.09);
        const tone=pieceTone*wear*nearFloor;
        b.c.push(tone,tone*.996,tone*.991);
      }else if(m.vertexColors){if(a.color)b.c.push(a.color.getX(i),a.color.getY(i),a.color.getZ(i));else b.c.push(1,1,1);}
    }
    if(g.index){for(let i=0;i<g.index.count;i++)b.i.push(start+g.index.getX(i));}
    else for(let i=0;i<a.position.count;i++)b.i.push(start+i);
  }
  // Softly radiused true silhouettes and polished edges, with grain wrapping
  // lengthwise around rails. UVs use physical scale rather than box-face UVs.
  function boxG(w,h,d,r,grain='auto'){
    const dims=[w,h,d],half=dims.map(v=>v/2);
    if(grain==='auto')grain=['x','y','z'][dims.indexOf(Math.max(...dims))];
    const axis={x:0,y:1,z:2}[grain];r=Math.min(Math.min(...dims)*.28,r);
    const seg=r>.001?5:1;
    const g=new THREE.BoxGeometry(w,h,d,seg,seg,seg),p=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv;
    for(let i=0;i<p.count;i++){
      let xyz=[p.getX(i),p.getY(i),p.getZ(i)],face=[n.getX(i),n.getY(i),n.getZ(i)].findIndex(v=>Math.abs(v)>.9);
      if(seg===5){
        xyz=xyz.map((v,j)=>{const k=Math.round((v/dims[j]+.5)*5),H=half[j];return [-H,-H+.42*r,-H+r,H-r,H-.42*r,H][k]});
        const c=xyz.map((v,j)=>Math.max(-half[j]+r,Math.min(half[j]-r,v))),d0=V(xyz[0]-c[0],xyz[1]-c[1],xyz[2]-c[2]).normalize();
        p.setXYZ(i,c[0]+r*d0.x,c[1]+r*d0.y,c[2]+r*d0.z);n.setXYZ(i,d0.x,d0.y,d0.z);
      }
      const ai=axis===face?(axis+1)%3:axis,bi=[0,1,2].find(k=>k!==ai&&k!==face)??(ai+1)%3;
      u.setXY(i,xyz[ai]/1.53,xyz[bi]/.54);
    }
    return g;
  }
  const boxes=new Map();
  function box(x,y,z,w,h,d,m,r=.004,grain='auto',q=q0){
    const key=[w,h,d,r,grain].join('/');let g=boxes.get(key);
    if(!g){g=boxG(w,h,d,r,grain);boxes.set(key,g)}
    add(g,m,V(x,y,z),q,one,m===woven?[14,5]:(m.map===feltMap?[7,5]:null));
  }
  function rod(a,b,r0,r1,m,segments=10,shape='round') {
    const start=V(...a),end=V(...b),delta=end.clone().sub(start),len=delta.length();
    if(len<1e-5)return;
    const q=new THREE.Quaternion().setFromUnitVectors(Y,delta.divideScalar(len));
    let g;
    if(shape==='square'){g=new THREE.CylinderGeometry(r1*Math.SQRT2,r0*Math.SQRT2,len,4,1,false,Math.PI/4);g=g.toNonIndexed();g.computeVertexNormals();}
    else g=new THREE.CylinderGeometry(r1,r0,len,segments);
    if(m.map===timberMap){
      // Cylinder v is axial, so turn the grain to run along the leg, not
      // around it; profiles avoid the stretched 'candy stripe' look.
      const u=g.attributes.uv, p=g.attributes.position, n=g.attributes.normal;
      for(let i=0;i<u.count;i++){
        const U=u.getX(i),W=u.getY(i);
        if(Math.abs(n.getY(i))>.97)u.setXY(i,p.getX(i)/1.53,p.getZ(i)/.54);
        else u.setXY(i,W*len/1.53,U*TAU*(r0+r1)/2/.54);
      }
      add(g,m,start.add(end).multiplyScalar(.5),q);
    }else add(g,m,start.add(end).multiplyScalar(.5),q,one,[1,len/.5]);
    g.dispose();
  }
  function ringTube(points,r,m,segs=22,sides=9) {
    const c=new THREE.CatmullRomCurve3(points.map(p=>V(...p)),false,'centripetal');
    const g=new THREE.TubeGeometry(c,segs,r,sides,false);add(g,m,V(),q0,one,m.map===timberMap?[c.getLength()/1.53,TAU*r/.54]:[c.getLength()/.8,.22]);g.dispose();
  }
  function turned(x,y,z,profile,m,segments=40){
    const g=new THREE.LatheGeometry(profile.map(([rr,yy])=>new THREE.Vector2(rr,yy)),segments);
    add(g,m,V(x,y,z));g.dispose();
  }
  function sph(x,y,z,sx,sy,sz,m,q=q0) {
    const g=new THREE.SphereGeometry(1,12,8);add(g,m,V(x,y,z),q,V(sx,sy,sz));g.dispose();
  }
  function collar(x,y,z,w,d,m){box(x,y,z,w,.014,d,m,.003);}
  function apron(x,y,z,length,m,angle=0){
    const L=length/2,s=new THREE.Shape();
    s.moveTo(-L,0);s.lineTo(L,0);s.lineTo(L,-.145);
    s.bezierCurveTo(L-.035,-.145,L-.052,-.087,L-.093,-.084);
    s.bezierCurveTo(L-.139,-.079,L-.155,-.085,L-.188,-.057);
    s.bezierCurveTo(L-.202,-.044,L-.231,-.047,L-.249,-.048);
    s.lineTo(-L+.249,-.048);
    s.bezierCurveTo(-L+.231,-.047,-L+.202,-.044,-L+.188,-.057);
    s.bezierCurveTo(-L+.155,-.085,-L+.139,-.079,-L+.093,-.084);
    s.bezierCurveTo(-L+.052,-.087,-L+.035,-.145,-L,-.145);
    s.closePath();const g=new THREE.ExtrudeGeometry(s,{depth:.032,bevelEnabled:true,bevelThickness:.002,bevelSize:.002,bevelSegments:2,steps:1,curveSegments:3});
    g.translate(0,0,-.016);add(g,m,V(x,y,z),rot(0,angle,0),one,[1/1.53,1/.54]);g.dispose();
  }
  const collider=(x,z,w,d,h)=>colliders.push(new THREE.Box3(V(x-w/2,0,z-d/2),V(x+w/2,h,z+d/2)));
  // Ming rail-and-panel writing table with subtly splayed legs and horse-hoof feet.
  at(0,0,-.70,0,()=>{
    box(0,.756,0,2.382,.038,1.128,shadowWood,.008);
    box(0,.772,-.536,2.4,.052,.078,huang,.007,'x');
    box(0,.772,.536,2.4,.052,.078,huang,.007,'x');
    for(const sx of [-1,1])box(sx*1.157,.772,0,.086,.052,1.00,huang,.006,'z');
    // Three independently milled planks, a narrow natural reveal at joints.
    for(let i=0;i<3;i++)box(0,.7815,(i-1)*.3317,2.236,.037,.3312,light,.0014,'x');
    for(const sx of [-1,1])for(const sz of [-1,1]){
      const xx=sx*1.047,zz=sz*.43;
      rod([xx+sx*.027,.076,zz+sz*.015],[xx,.742,zz],.030,.041,huang,4,'square');
      box(xx+sx*.020,.045,zz+sz*.012,.079,.089,.080,huang,.012);
      collar(xx+sx*.014,.093,zz+sz*.012,.071,.069,shadowWood);
      box(xx,.704,zz,.098,.066,.09,huang,.006);
    }
    for(const s of [-1,1]){
      apron(0,.731,s*.432,2.095,huang);
      apron(s*1.050,.731,0,.863,huang,Math.PI/2);
      box(0,.716,s*.453,2.063,.016,.014,light,.002);
      rod([s*1.068,.269,-.439],[s*1.068,.269,.439],.023,.023,huang);
      rod([s*1.068,.202,-.439],[s*1.068,.202,.439],.014,.014,huang);
    }
    rod([-1.057,.222,-.27],[1.057,.222,-.27],.021,.021,shadowWood);
    // Low-profile woollen writing mat, distinct from the wood while leaving a clear tea area.
    box(-.45,.7998,.052,1.26,.0019,.76,matband,.0005,'x');
    box(-.45,.8009,.052,1.24,.0010,.742,matfelt,.0003,'x');
    // Qing-style bamboo brush pot & three writing brushes at far left rear.
    const bx=-.973,bz=-.395;
    turned(bx,.801,bz,[[.031,0],[.043,.004],[.046,.011],[.044,.137],[.045,.144],[.038,.145],[.036,.133],[.036,.034],[0,.031]],light,32);
    turned(bx,.801,bz,[[.045,.005],[.046,.012],[.046,.018],[.044,.020]],shadowWood,28);
    for(const [dx,dz,lean,ly] of [[-.01,.003,-.052,.31],[.016,.005,.066,.272],[.0,-.014,.022,.327]]){
      const x=bx+dx,z=bz+dz,b=[x+lean,.801+ly,z-.015];
      rod([x,.842,z],b,.0037,.0048,light,9);
      rod(b,[b[0]+lean*.09,b[1]+.013,b[2]],.0053,.005,ebony,9);
    }
    // A small carved ink slab away from the reader and tea tray.
    box(-.805,.810,-.407,.188,.017,.123,inkstone,.009);
    sph(-.838,.819,-.408,.047,.003,.036,ebony);
    box(-.779,.8197,-.407,.064,.004,.075,inkstone,.0018);
  });
  collider(0,-.70,2.40,1.15,.81);
  // Continuous horseshoe crestrail with a separately curved, pierced splat.
  restAt('sit-hall','圈椅 · 坐下',-.18,0,.49,-.105,()=>{
    for(const sx of [-1,1])for(const sz of [-1,1]){
      rod([sx*.240,.011,sz*.226],[sx*.213,.467,sz*.198],.018,.024,huang,12);
      sph(sx*.240,.016,sz*.226,.021,.011,.021,shadowWood);
    }
    for(const s of [-1,1]){
      rod([s*.228,.205,-.215],[s*.228,.205,.215],.012,.012,huang);
      rod([-.226,s===-1?.175:.232,s*.214],[.226,s===-1?.175:.232,s*.214],.014,.014,huang);
      box(0,.427,s*.236,.54,.067,.038,huang,.009);
      box(s*.252,.427,0,.038,.067,.453,huang,.009);
    }
    box(0,.453,0,.472,.015,.438,woven,.004);
    for(const s of [-1,1]){
      rod([s*.213,.434,s*.0+.191],[s*.206,.914,.237],.021,.018,huang);
      ringTube([[s*.228,.448,-.19],[s*.240,.543,-.178],[s*.251,.643,-.177],[s*.277,.709,-.193]],.018,huang,12);
      ringTube([[s*.214,.457,.042],[s*.222,.625,.061],[s*.244,.803,.098]],.013,huang,11);
    }
    ringTube([[-.282,.699,-.207],[-.289,.725,-.158],[-.282,.773,-.039],[-.263,.837,.091],[-.220,.913,.193],[-.124,.952,.236],[0,.962,.245],[.124,.952,.236],[.220,.913,.193],[.263,.837,.091],[.282,.773,-.039],[.289,.725,-.158],[.282,.699,-.207]],.024,huang,59,12);
    // Pierced back in three curved components, no opaque rectangular board.
    for(const s of [-1,1])ringTube([[s*.061,.456,.189],[s*.043,.565,.164],[s*.057,.675,.169],[s*.066,.813,.197],[s*.059,.946,.24]],.015,huang,20,9);
    for(const [cy,cz,wid] of [[.49,.179,.115],[.612,.163,.088],[.799,.194,.132],[.899,.222,.128]])box(0,cy,cz,wid,.022,.024,huang,.006);
    ringTube([[0,.639,.165],[-.026,.686,.17],[0,.74,.18],[.027,.69,.171],[0,.639,.165]],.0075,light,17,7);
  });
  collider(-.18,.49,.59,.54,1.0);
  // Deep-backed open book cabinet; only outer stiles at shelf fronts so a
  // selectable folio may occupy any x position within the full clear span.
  const sc=2.45,sz=-2.88;
  at(sc,0,sz,0,()=>{
    for(const x of [-1.48,0,1.48])for(const z of [-.177,.181])box(x,.108,z,.072,.216,.072,shelfwood,.009,'y');
    box(0,.131,0,3.066,.055,.438,shelfwood,.010);
    box(0,.224,0,3.02,.147,.407,interior,.002);
    for(let j=0;j<4;j++){
      const cx=(j-1.5)*.736;
      box(cx,.239,.204,.722,.156,.024,shelfwood,.006);
      box(cx,.237,.221,.635,.089,.011,shadowWood,.004);
      box(cx,.237,.228,.614,.070,.010,shelfwood,.004);
      sph(cx,.241,.238,.018,.016,.0038,brass);
      const g=new THREE.TorusGeometry(.012,.0026,6,16);
      add(g,brass,V(cx,.232,.244),rot(.15,0,0));g.dispose();
    }
    // Shadowed individual backboards are set behind the folios, not through them.
    for(let i=0;i<9;i++)box((i-4)*.334,1.490,-.204,.332,2.24,.028,interior,.002,'y');
    for(const x of [-1.508,1.508]){
      box(x,1.405,-.182,.076,2.635,.074,shelfwood,.008,'y');
      box(x,1.405,.188,.076,2.635,.071,shelfwood,.008,'y');
      for(const y of [.37,.93,1.49,2.05,2.61]){
        box(x,y-.016,0,.066,.04,.41,shelfwood,.004,'z');
      }
      // Fine diagonal lattice on the SIDE panels, open to angled views.
      for(let level=0;level<4;level++){
        const base=.371+level*.56;
        for(const s of [-1,1]){
          rod([x,base+.02,s*.12],[x,base+.254,-s*.12],.008,.008,shelfwood,4,'square');
          rod([x,base+.254,-s*.12],[x,base+.49,s*.12],.008,.008,shelfwood,4,'square');
        }
      }
    }
    for(const yy of [.36,.92,1.48,2.04,2.60]){
      box(0,yy-.018,0,3.02,.036,.447,shelfwood,.004,'x');
      box(0,yy-.031,.219,3.04,.039,.019,shadowWood,.004,'x');
      box(0,yy-.017,.229,3.045,.009,.011,shelfwood,.003,'x');
    }
    // Rear uprights support broad shelves, front remains clear.
    for(const x of [-.49,.51])box(x,1.49,-.161,.049,2.248,.049,shelfwood,.004,'y');
    box(0,2.635,0,3.125,.079,.475,shelfwood,.010,'x');
    box(0,2.680,0,3.164,.028,.494,shadowWood,.006,'x');
    // Single archival textile box, spare lower-left bay agreed with book designer.
    box(-1.210,.423,-.018,.371,.125,.250,woven,.005);
    box(-1.210,.489,-.018,.386,.019,.257,shadowWood,.004);
    box(-1.210,.454,.112,.081,.036,.003,brass,.0008);
  });
  collider(sc,sz,3.17,.50,2.70);
  // Thin black-lacquer couplet tablets flank the central hanging scroll.
  function tablet(x,file){
    box(x,1.88,-3.117,.176,1.293,.034,ebony,.006,'y');
    const m=std('书斋联',{map:tex(file,true,false),roughness:.58,metalness:.035});
    materials.push(m);const g=new THREE.PlaneGeometry(.164,1.247);
    add(g,m,V(x,1.88,-3.098));g.dispose();
  }
  tablet(-2.455,'couplet-l.jpg');tablet(-.945,'couplet-r.jpg');
  // Narrow altar table: larger objects live here, leaving the working desk usable.
  at(-1.70,0,-2.78,0,()=>{
    box(0,.844,0,2.12,.059,.444,huang,.008,'x');
    box(0,.811,0,2.065,.020,.42,shadowWood,.004,'x');
    for(const sx of [-1,1])for(const sz2 of [-1,1]){
      rod([sx*.912,.025,sz2*.145],[sx*.89,.821,sz2*.141],.022,.030,huang,4,'square');
      box(sx*.912,.022,sz2*.145,.065,.044,.056,shadowWood,.005);
    }
    for(const s of [-1,1]){
      apron(0,.806,s*.151,1.78,huang);
      rod([s*.905,.238,-.142],[s*.905,.238,.142],.014,.014,huang,10);
    }
    box(0,.249,0,1.80,.029,.299,huang,.005,'x');
    // Ruyi-ended everted flanges on the altar table.
    for(const s of [-1,1]) {
      ringTube([[s*1.017,.86,-.202],[s*1.046,.863,-.202],[s*1.065,.882,-.202],[s*1.07,.903,-.202]],.014,huang,9,8);
      box(s*1.058,.877,0,.03,.053,.415,huang,.007,'z');
    }
    // Stone's fitted dark carved stand, subtly stepped.
    box(-.57,.900,.012,.404,.049,.217,ebony,.012);
    box(-.57,.928,.011,.367,.027,.188,shadowWood,.009);
    for(const sx of [-1,1])for(const sz2 of [-1,1])box(-.57+sx*.173,.876,sz2*.082,.045,.027,.046,ebony,.007);
    const stone=scholarStone();add(stone,rockmat,V(-.57,.936,.010),rot(0,-.14,-.047),V(.211,.216,.195));stone.dispose();
    // Open-mouthed Longquan-style celadon vase with foot, shoulders and turned lip.
    const vx=.644,vy=.873,vz=.002;
    turned(vx,vy,vz,[[0,.002],[.049,.002],[.062,.005],[.063,.015],[.058,.019]],clay);
    turned(vx,vy,vz,[[.053,.014],[.064,.025],[.072,.049],[.085,.100],[.095,.156],[.093,.199],[.082,.233],[.058,.262],[.037,.278],[.032,.299],[.033,.339],[.039,.353],[.043,.357],[.042,.362],[.036,.364],[.032,.356],[.026,.339],[.026,.304],[.031,.284],[.047,.267],[.050,.255]],celadon,56);
    // Arc of plum: varying twig radii, forks, buds and five-petaled blooms.
    const lines=[
      [[0,0,0],[-.023,.146,.008],[-.102,.260,.024],[-.137,.370,.005],[-.248,.460,.014]],
      [[-.100,.254,.022],[-.187,.298,.040],[-.268,.330,.047]],
      [[-.136,.364,.005],[-.088,.439,-.012],[-.096,.520,-.023]],
      [[.007,0,0],[.050,.123,-.004],[.061,.251,-.025],[.139,.326,-.042],[.157,.403,-.065]],
      [[.061,.248,-.025],[.023,.285,.016],[.011,.343,.028]],
      [[.139,.326,-.042],[.200,.351,-.033],[.248,.406,-.042]]
    ];
    const by=1.206;
    for(const [i,ln] of lines.entries()){
      for(let j=0;j<ln.length-1;j++){
        const p=ln[j],e=ln[j+1],r0=(i===0||i===3?.0051:.0031)*(1-j/ln.length*.75),r1=r0*.66;
        rod([vx+p[0],by+p[1],vz+p[2]],[vx+e[0],by+e[1],vz+e[2]],r0,r1,bark,7);
        if(j>0 || i%2===1){
          const bx2=vx+(p[0]+e[0])*.5,by2=by+(p[1]+e[1])*.5,bz2=vz+(p[2]+e[2])*.5;
          sph(bx2,by2,bz2,.005,.006,.005,budcore);
          for(let k=0;k<5;k++){const ang=k*TAU/5+j*.77+i*.31;sph(bx2+.006*Math.cos(ang),by2+.006*Math.sin(ang),bz2+.002,.0046,.0055,.0034,bud,rot(0,0,ang));}
        }
      }
    }
  });collider(-1.70,-2.78,2.16,.456,.91);

  // Window-side daybed with a woven panel and restrained cloud-scroll back.
  restAt('sit-daybed','窗下榻 · 坐下',-3.80,0,.42,Math.PI/2,()=>{
    const w=1.77,d=.68;
    box(0,.400,0,w,.066,d,huang,.011,'x');
    box(0,.431,0,w-.12,.021,d-.083,woven,.005,'x');
    for(const sx of [-1,1])for(const sz2 of [-1,1]){
      rod([sx*.823,.049,sz2*.278],[sx*.811,.382,sz2*.277],.026,.034,huang,4,'square');
      box(sx*.826,.031,sz2*.278,.079,.063,.068,shadowWood,.009);
    }
    apron(0,.377,.279,1.61,huang);apron(0,.377,-.279,1.61,huang);
    for(const sx of [-1,1]){
      box(sx*.847,.487,-.03,.046,.122,.613,huang,.008,'z');
      box(sx*.847,.552,-.03,.058,.023,.634,light,.007,'z');
    }
    box(0,.525,-.311,1.709,.157,.041,huang,.009,'x');
    box(0,.614,-.311,1.722,.023,.052,light,.008,'x');
    for(let k=-3;k<=3;k++)box(k*.219,.527,-.284,.193,.110,.014,shelfwood,.007);
    // Woven headrest, a porcelain-inspired curved form atop a small stand.
    box(-.565,.454,.004,.296,.033,.274,shadowWood,.008);
    sph(-.565,.500,.004,.158,.052,.128,matfelt);
  });collider(-3.8,.42,.71,1.80,.63);

  // Tiny, neutral contact penumbras at support points, not broad artificial
  // drop-shadow ovals. They are also present when shadow maps are disabled.
  if(typeof document!=='undefined'){
    const cv=document.createElement('canvas');cv.width=cv.height=64;
    const ctx=cv.getContext('2d');
    const grad=ctx.createRadialGradient(32,32,1,32,32,31.5);grad.addColorStop(0,'rgba(38,34,29,0.40)');grad.addColorStop(.37,'rgba(38,34,29,0.18)');grad.addColorStop(1,'rgba(38,34,29,0)');ctx.fillStyle=grad;ctx.fillRect(0,0,64,64);
    const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;textures.push(t);
    const m=new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,color:0xaba6a0,polygonOffset:true,polygonOffsetFactor:-1});
    m.name='柔和接触阴影';materials.push(m);
    function contact(x,y,z,w,d){const g=new THREE.PlaneGeometry(w,d);add(g,m,V(x,y,z),rot(-Math.PI/2,0,0));g.dispose();}
    at(0,0,-.70,0,()=>{
      for(const sx of [-1,1])for(const zz of [-1,1])contact(sx*1.073,.0026,zz*.446,.17,.155);
      contact(-.973,.8012,-.395,.119,.112);
      contact(-.805,.8011,-.407,.225,.157);
    });
    at(-.18,0,.49,-.105,()=>{for(const sx of [-1,1])for(const zz of [-1,1])contact(sx*.240,.0026,zz*.226,.116,.108);});
    at(sc,0,sz,0,()=>{for(const x of [-1.48,0,1.48])for(const z of [-.177,.181])contact(x,.0026,z,.17,.15);});
    at(-1.70,0,-2.78,0,()=>{
      for(const sx of [-1,1])for(const zz of [-1,1])contact(sx*.912,.0026,zz*.145,.15,.135);
      // Scholar's stone stand and vessel base on the altar table.
      contact(-.57,.874,.012,.45,.246);contact(.644,.874,.002,.174,.163);
    });
    at(-3.8,0,.42,Math.PI/2,()=>{for(const sx of [-1,1])for(const zz of [-1,1])contact(sx*.826,.0026,zz*.278,.175,.15);});
  }
  for(const [owner,by] of buckets)for(const [m,b] of by){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(b.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(b.n,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(b.u,2));if(b.c.length)g.setAttribute('color',new THREE.Float32BufferAttribute(b.c,3));
    g.setIndex(b.i);g.computeBoundingBox();g.computeBoundingSphere();
    const mesh=new THREE.Mesh(g,m);mesh.name=m.name;mesh.castShadow=!m.transparent;mesh.receiveShadow=!m.transparent;owner.add(mesh);
  }
  for(const g of boxes.values())g.dispose();
  return {group,colliders,restPoses:HALL_REST_POSES,dispose(){scene.remove(group);group.traverse(c=>{if(c.isMesh)c.geometry.dispose()});for(const m of materials)m.dispose();for(const t of textures)t.dispose();}};
}

/**
 * Original, small Taihu stone. Marching tetrahedra samples an eroded union of
 * asymmetric lobes; three through-passages really cut through the surface.
 * Geometry has analytic-facing finite-gradient normals, not a flat outline.
 */
function scholarStone() {
  const nx=22,ny=26,nz=14,verts=[],norm=[],cols=[],idx=[],values=[],xyz=[];
  const ell=(x,y,z,a,b,c,rx,ry,rz)=>Math.hypot((x-a)/rx,(y-b)/ry,(z-c)/rz)-1;
  function field(x,y,z){
    const w=.038*Math.sin(x*10+y*8+z*9)+.030*Math.sin(y*15-z*12+Math.cos(x*3.5)*2);
    let body=Math.min(ell(x,y,z,-.21,.77,.03,.54,.72,.39),ell(x,y,z,.14,1.32,-.03,.41,.48,.32),ell(x,y,z,-.42,.38,-.015,.48,.47,.35),ell(x,y,z,.42,1.39,.04,.34,.31,.26),ell(x,y,z,-.39,1.12,-.075,.31,.28,.30),ell(x,y,z,.02,.16,0,.54,.19,.33));
    const hole=(a,b,r,s,slope)=>1-Math.hypot((x-a-z*slope)/r,(y-b-z*.12)/s);
    body=Math.max(body,hole(-.32,.79,.151,.227,.30),hole(.10,1.286,.157,.093,-.32),hole(-.49,.407,.102,.069,.17));
    return body+w+.025*Math.cos(22*y+4*x+11*z);
  }
  const id=(i,j,k)=>(k*(ny+1)+j)*(nx+1)+i;
  for(let k=0;k<=nz;k++)for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
    const p=[-1.07+i*2.0/nx,-.096+j*2.04/ny,-.58+k*1.16/nz];xyz.push(p);values.push(field(...p));
  }
  const edges=new Map();
  function intersect(a,b){
    const key=Math.min(a,b)*xyz.length+Math.max(a,b);if(edges.has(key))return edges.get(key);
    const u=values[a]/(values[a]-values[b]),p=xyz[a].map((v,i)=>v+u*(xyz[b][i]-v));const [x,y,z]=p,e=.001;
    const n=new THREE.Vector3(field(x+e,y,z)-field(x-e,y,z),field(x,y+e,z)-field(x,y-e,z),field(x,y,z+e)-field(x,y,z-e)).normalize();
    const k=verts.length/3;verts.push(...p);norm.push(n.x,n.y,n.z);
    const grain=.92+.11*Math.sin(19*y+5*Math.sin(x*4)+z*12)+.05*Math.sin(x*33+y*16-z*29);
    cols.push(grain,grain*.979,grain*.941);edges.set(key,k);return k;
  }
  const a0=V(),b0=V(),c0=V(),nn=V();
  function tri(a,b,c){a0.fromArray(verts,a*3);b0.fromArray(verts,b*3).sub(a0);c0.fromArray(verts,c*3).sub(a0);
    nn.fromArray(norm,a*3);if(b0.cross(c0).dot(nn)>0)idx.push(a,b,c);else idx.push(a,c,b);}
  function tet(ids){
    const ins=ids.filter(i=>values[i]<0),outs=ids.filter(i=>values[i]>=0);
    if(ins.length===0||outs.length===0)return;
    if(ins.length===1||outs.length===1){const a=ins.length===1?ins[0]:outs[0],bs=ins.length===1?outs:ins;tri(...bs.map(b=>intersect(a,b)));}
    else {const [a,b]=ins,[c,d]=outs,ac=intersect(a,c),ad=intersect(a,d),bc=intersect(b,c),bd=intersect(b,d);tri(ac,ad,bc);tri(ad,bd,bc);}
  }
  const tv=[[0,1,3,7],[0,3,2,7],[0,2,6,7],[0,6,4,7],[0,4,5,7],[0,5,1,7]];
  for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    const v=[id(i,j,k),id(i+1,j,k),id(i,j+1,k),id(i+1,j+1,k),id(i,j,k+1),id(i+1,j,k+1),id(i,j+1,k+1),id(i+1,j+1,k+1)];
    if(v.every(p=>values[p]>0)||v.every(p=>values[p]<0))continue;for(const s of tv)tet(s.map(a=>v[a]));
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(norm,3));g.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));g.setIndex(idx);return g;
}
