// 拂雪 · walkable waterside garden geometry, independent of the indoor room.
// Image is only a distant atmospheric backdrop. Near pavilion, stone banks,
// bridge, railing, branches and leaves are actual 3D models; water is a planar mirror.
import * as THREE from 'three';

export function buildWatertown(parent,maps={}){
  const g=new THREE.Group();g.name='江南 · 水榭庭院';parent.add(g);
  const V=THREE.Vector3,Q=THREE.Quaternion,C=THREE.Color,U=new V(0,1,0);let seed=0x750cfe1d;
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const range=(a,b)=>a+(b-a)*rnd(),color=v=>new C(v),saturate=v=>Math.max(0,Math.min(1,v));
  const tex=(t,rx,ry)=>{if(!t)return undefined;let x=t.clone();x.wrapS=x.wrapT=THREE.RepeatWrapping;x.repeat.set(rx,ry);x.needsUpdate=true;return x;};
  const standard=(c,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:.83,...o});
  const wood=standard(0xc9c6bd,{map:tex(maps.wood,1,1.3),bumpMap:tex(maps.woodHeight,1,1.3),bumpScale:.002,roughness:.78});
  const beam=standard(0xa49a88,{map:tex(maps.wood,1,1.2),bumpMap:tex(maps.woodHeight,1,1.2),bumpScale:.0016});
  const gray=standard(0xc7cdc7,{map:tex(maps.tile,1.5,1.5),roughness:.96});
  const pale=standard(0xcfcac0,{map:tex(maps.plaster,1.3,1.3),roughness:.97});
  const coping=standard(0x484d4c,{map:tex(maps.tile,1,1),roughness:.80});
  const soil=standard(0x717669,{map:tex(maps.tile,4,4),roughness:1});
  const rock=standard(0x858779,{map:tex(maps.tile,1.5,1.5),roughness:.99});
  const snow=standard(0xe4e8e8,{roughness:.88});
  const lamp=standard(0xe1c18c,{emissive:0xffb65f,emissiveIntensity:0,roughness:.85});
  const roofmat=standard(0x899195,{map:tex(maps.tile,7,4),roughness:.88,side:THREE.DoubleSide});
  const darkRoof=standard(0x787f84,{map:tex(maps.tile,1,2),roughness:.92});
  const bark=standard(0x625948,{map:tex(maps.wood,1.7,1),bumpMap:tex(maps.woodHeight,1,1),bumpScale:.005,roughness:1});
  // Use static merged geometry for the built fabric, fewer than 26 draw calls.
  const batches=new Map(),p=new V(),n=new V(),I=new Q(),snowMeshes=[];
  function add(geo,pos,mat,q=I,tint=1,casts=false){
    let k=batches.get(mat);if(!k){k={p:[],n:[],uv:[],c:[],i:[],mat,casts};batches.set(mat,k);}
    const a=geo.attributes.position,b=geo.attributes.normal,c=geo.attributes.uv,e=geo.index,off=k.p.length/3,t=typeof tint==='number'?[tint,tint,tint]:tint;
    for(let j=0;j<a.count;j++){
      p.fromBufferAttribute(a,j).applyQuaternion(q).add(pos);n.fromBufferAttribute(b,j).applyQuaternion(q);
      k.p.push(p.x,p.y,p.z);k.n.push(n.x,n.y,n.z);k.uv.push(c?c.getX(j):0,c?c.getY(j):0);k.c.push(...t);
    }
    if(e)for(let j=0;j<e.count;j++)k.i.push(off+e.getX(j));else for(let j=0;j<a.count;j++)k.i.push(off+j);
    geo.dispose();
  }
  const box=(x,y,z,w,h,d,m,t=1)=>add(new THREE.BoxGeometry(w,h,d),new V(x,y,z),m,I,t);
  function tube(a,b,r1,r2,mat,t=1,s=8){
    a=new V(...a);b=new V(...b);let d=b.clone().sub(a),len=d.length();if(len<.001)return;
    add(new THREE.CylinderGeometry(r2,r1,len,s,1),a.lerp(b,.5),mat,new Q().setFromUnitVectors(U,d.normalize()),t);
  }
  function curved(a,r1,r2,mat,t=1){for(let i=1;i<a.length;i++){let h=(i-1)/(a.length-1),e=i/(a.length-1);tube(a[i-1],a[i],THREE.MathUtils.lerp(r1,r2,h),THREE.MathUtils.lerp(r1,r2,e),mat,t);}}
  function sphere(x,y,z,r,mat,sx=1,sy=1,sz=1,t=1){const h=new THREE.IcosahedronGeometry(r,1);h.scale(sx,sy,sz);const a=h.attributes.position;for(let i=0;i<a.count;i++){let u=a.getX(i),v=a.getY(i),w=a.getZ(i),f=1+.09*Math.sin(u*8+v*12+w*6)+.05*Math.sin(v*37+w*19);a.setXYZ(i,u*f,v*f,w*f);}h.computeVertexNormals();add(h,new V(x,y,z),mat,I,t);}
  // Banks and paths are already solid measured surfaces for future outdoor exploration.
  box(-4.96,-.34,0,1.15,.38,24.7,gray,1);
  box(-5.49,-.45,0,.18,.42,24.7,gray,.69);
  box(-5.46,-.142,0,.25,.085,24.7,coping,.94);
  for(let z=-12;z<12;z+=.53)box(-4.96,-.118,z,1.03,.042,.521,gray,range(.91,1.06));
  box(-21.5,-.32,0,4.8,.36,27.,soil,.98);
  box(-19.15,-.32,0,.18,.50,27.,gray,.84);
  box(-19.1,-.057,0,.31,.105,27.,gray,.95);
  // Moist embankment and fragmented Taihu rock clusters.
  for(const [cx,cz] of [[-6,-4.8],[-6,4.8],[-18.8,-3],[-18.7,2.7]]){
    for(let j=0;j<8;j++)sphere(cx+range(-.31,.35),-.37+range(-.08,.23),cz+range(-.8,.8),range(.12,.41),rock,range(.6,1.3),range(.60,1.3),range(.5,1.30),range(.66,1.14));
  }
  // Pavilion: actual black-tiled curved roof with tile channels, layered eave,
  // lantern and fanned braces. x local across the roof; z along the ridge.
  function pavilion(cx,cz,w,d,deck,h,rise){
    const xL=cx-w*.39,xR=cx+w*.39,zL=cz-d*.39,zR=cz+d*.39;
    box(cx,deck-.14,cz,w+.21,.26,d+.23,gray,.98);
    for(let z=cz-d*.5;z<cz+d*.5;z+=.165)box(cx,deck-.002,z,w-.09,.044,.162,wood,range(.83,1.02));
    // Square stone piers disappear naturally behind the water.
    for(const x of [xL,xR])for(const z of [zL,zR]){
      box(x,deck-.52,z,.35,.81,.35,gray,.83);box(x,deck+.068,z,.26,.13,.26,gray,1);
      tube([x,deck+.11,z],[x,h-.1,z],.085,.079,wood,range(.88,1.06),12);
      for(let j=0;j<3;j++){
        const y=h-.33+j*.076,sz=.20+j*.07;
        box(x,y,z,sz,.07,.23+j*.054,beam,.95);
        if(j)box(x,y+.028,z,.19,.035,.42+j*.04,wood,.92);
      }
      for(const sign of [-1,1]){
        const start=[x, h-.49,z],end=[x+sign*.27,h-.175,z];
        tube(start,end,.033,.038,beam,.94);
        tube([x,h-.47,z],[x,h-.19,z+sign*.27],.028,.04,beam,.89);
      }
    }
    for(const x of[xL,xR]){
      box(x,h-.12,cz,.17,.18,d*.95,beam,.92);
      box(x,h-.27,cz,.10,.055,d*.91,wood,1.03);
    }
    for(const z of[zL,zR]){
      box(cx,h-.12,z,w*.95,.18,.17,beam,.92);
      box(cx,h-.27,z,w*.91,.055,.10,wood,.9);
    }
    // Delicate low rails and alternated panels.
    for(const x of [xL,xR]){
      box(x,deck+.18,cz,.07,.06,d*.79,beam,.91);
      box(x,deck+.66,cz,.10,.085,d*.81,wood,1.04);
      for(let z=zL+.10;z<zR;z+=.17)box(x,deck+.43,z,.033,.42,.034,beam,range(.83,1.06));
    }
    for(const z of [zL,zR])for(const x of [cx-w*.32,cx+w*.32])box(x,deck+.64,z,w*.17,.070,.10,wood,.92);
    const W=w*.60,D=d*.62,near=deck+.04;
    function profile(t,k){ // rise high near ridge, with kicked upper corners at eaves.
      const end=Math.max(0,(Math.abs(k)-.78)/.22),eave=t*t*t;
      return h+rise*Math.pow(1-t,1.18)+.10*Math.pow(t,8)+.24*end*end*eave+.040*Math.pow(Math.abs(k),5);
    }
    // Profiling actual tile waves rather than a single colored plane.
    for(const si of [-1,1]){
      let pos=[],uv=[],ind=[],steps=24,along=Math.round(D*2/.09)*4;
      for(let a=0;a<=steps;a++){let t=a/steps;for(let b=0;b<=along;b++){
        const k=b/along*2-1,z=cz+k*D,x=cx+si*t*W;
        const row=b%4,roll=row===0?0.002:row===1?.028:row===2?.038:.019;
        const course=.009*Math.cos(t*2*Math.PI*8);
        pos.push(x,profile(t,k)+roll+course,z);uv.push(k*.5+.5,t);
        if(a&&b){const ii=a*(along+1)+b,jj=ii-(along+1);if(si===1)ind.push(ii,jj-1,jj,ii,ii-1,jj-1);else ind.push(ii,jj,jj-1,ii,jj-1,ii-1);}
      }}
      let r=new THREE.BufferGeometry();r.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));r.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));r.setIndex(ind);r.computeVertexNormals();add(r,new V(),roofmat);
      // Round eave mouths, repeating but non-uniform, plus visible underside rafters.
      for(let z=cz-D+.05;z<cz+D;z+=.09){
        const k=(z-cz)/D,y=profile(1,k);
        tube([cx+si*W*.94,y+.012,z],[cx+si*W*1.012,y+.013,z],.026,.029,darkRoof,range(.86,1.11),7);
        if(Math.round((z-cz)/.09)%3===0)tube([cx+si*W*.73,y-.14,z],[cx+si*W*.99,y-.038,z],.028,.018,beam,.78);
      }
      for(const end of [-1,1]){const pts=[];for(let j=0;j<=10;j++){let t=j/10;pts.push([cx+si*t*W,profile(t,end)+.055,cz+end*D]);}
        curved(pts,.055,.048,darkRoof,.94);}
      // Patchy snow panels on roof slopes. Snow load is controlled by the season.
      const sp=[],suv=[],sidx=[];
      for(let i=0;i<12;i++)for(let j=0;j<15;j++){
        if(rnd()<.32+(i%3===0?.13:0))continue;
        let t0=i/12+.007,t1=(i+1)/12-.007,k0=-1+j*2/15+.014,k1=-1+(j+1)*2/15-.014;
        const b=sp.length/3;
        for(const [t,k] of [[t0,k0],[t1,k0],[t1,k1],[t0,k1]]){sp.push(cx+si*t*W,profile(t,k)+.048,cz+k*D);suv.push(t,k*.5+.5);}
        sidx.push(b,b+1,b+2,b,b+2,b+3);
      }
      let sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.Float32BufferAttribute(sp,3));sg.setAttribute('uv',new THREE.Float32BufferAttribute(suv,2));sg.setIndex(sidx);sg.computeVertexNormals();const sm=new THREE.Mesh(sg,snow);sm.visible=false;sm.material.side=THREE.DoubleSide;g.add(sm);snowMeshes.push(sm);
    }
    const ridge=[];for(let j=0;j<=20;j++){let k=-1+j*.1;ridge.push([cx,h+rise+.09+.10*Math.pow(Math.abs(k),8),cz+k*D]);}curved(ridge,.069,.068,darkRoof,1);
    for(const sg of [-1,1]){const zz=cz+sg*D;curved([[cx,h+rise+.10,zz-sg*.16],[cx,h+rise+.16,zz],[cx,h+rise+.27,zz+sg*.12],[cx,h+rise+.35,zz+sg*.22]],.062,.016,darkRoof,1);}
    // Quiet hanging lantern from the beam, no overly bright day tint.
    const lx=cx+w*.35,lz=cz;
    tube([lx,h-.17,lz],[lx,h-.34,lz],.009,.009,beam,.86);
    let lan=new THREE.LatheGeometry([new THREE.Vector2(.013,-.13),new THREE.Vector2(.080,-.08),new THREE.Vector2(.10,0),new THREE.Vector2(.08,.085),new THREE.Vector2(.021,.13)],16);add(lan,new V(lx,h-.49,lz),lamp);
    for(let a=0;a<8;a++){let angle=a*Math.PI/4;const x=lx+Math.cos(angle)*.094,z=lz+Math.sin(angle)*.094;tube([x,h-.55,z],[x,h-.43,z],.003,.003,beam,.8);}
  }
  pavilion(-14.1,-5.0,3.0,4.9,-.05,2.34,1.06);
  pavilion(-20.7,6.8,3.0,4.6,-.02,2.51,.91);
  // Lateral white garden wall behind the waterside pavilion and its subtle tile coping.
  for(let z=-13;z<-7.25;z+=.77){
    box(-18.71,.71,z,.19,1.50,.77,pale,range(.91,1.02));
    box(-18.72,-.02,z,.27,.29,.78,gray,.85);
    const y=1.51+Math.sin((z+12)*.61)*.11;
    box(-18.71,y,z,.30,.10,.78,darkRoof,range(.90,1.09));
    for(let a=0;a<7;a++)tube([-18.87,y+.07,z-.35+a*.11],[-18.55,y+.07,z-.35+a*.11],.033,.033,darkRoof,range(.84,1.03),7);
  }
  // A modest real arched stone footbridge spanning a narrower off-axis canal.
  const bx0=-5.53,bx1=-14.0,bz=5.2,bb=1.33;
  const sy=t=>-.11+.98*Math.sin(Math.PI*t)**1.08;
  const by=t=>-.54+.94*Math.sin(Math.PI*t)**.77;
  const pts=[],uv=[],ix=[];
  for(let i=0;i<29;i++){
    const a=i/28,x=THREE.MathUtils.lerp(bx0,bx1,a),y=sy(a),bottom=by(a);
    for(const z of [bz-bb/2,bz+bb/2])pts.push(x,y,z,x,bottom,z);
    uv.push(a*9,.8,a*9,0,a*9,.8,a*9,0);
    if(i){let j=i*4,k=j-4;ix.push(k,k+2,j+2,k,j+2,j,k+1,j+1,j+3,k+1,j+3,k+3,k,j,j+1,k,j+1,k+1,k+2,k+3,j+3,k+2,j+3,j+2);}
  }
  const arch=new THREE.BufferGeometry();arch.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));arch.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));arch.setIndex(ix);arch.computeVertexNormals();add(arch,new V(),gray);
  for(let i=0;i<24;i++){let t=(i+.5)/24,x=THREE.MathUtils.lerp(bx0,bx1,t);box(x,sy(t)+.026,bz,Math.abs(bx1-bx0)/24-.008,.071,bb+.035,gray,range(.87,1.06));}
  for(const sg of [-1,1]){
    const z=bz+sg*(bb*.5+.016),rail=[];
    for(let i=0;i<=14;i++){let t=i/14,x=THREE.MathUtils.lerp(bx0,bx1,t),y=sy(t);rail.push([x,y+.54,z]);if(i%2===0)box(x,y+.25,z,.082,.47,.092,gray,range(.88,1.05));}
    curved(rail,.045,.045,coping,.91);
  }
  // Near trees consist of curved trunk and branch geometry plus independently
  // instanced pointed leaves. No foliage billboards or crossed flat cards.
  const leafGeo=(()=>{const a=new THREE.BufferGeometry();a.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,-.27,.25,.045,0,.24,.10,.27,.25,.045,-.14,.73,.03,0,.70,.064,.14,.73,.03,0,1,-.04],3));a.setIndex([0,1,2,0,2,3,1,4,5,1,5,2,2,5,6,2,6,3,4,7,5,5,7,6]);a.computeVertexNormals();return a;})();
  const foliage=standard(0xffffff,{side:THREE.DoubleSide,roughness:.84});
  let leafTime={value:0};
  foliage.onBeforeCompile=sh=>{sh.uniforms.leafTime=leafTime;sh.vertexShader='uniform float leafTime;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n#ifdef USE_INSTANCING\n transformed.z+=0.10*transformed.y*sin(leafTime*1.8+instanceMatrix[3].x*4.0+instanceMatrix[3].z*3.0);\n#endif');};
  const plants=[],flowers=[],evergreen=[],deciduous=[],budGeo=new THREE.SphereGeometry(.021,5,4),petal=standard(0xf5d8d3,{roughness:.89});
  const temp=new THREE.Object3D(),qleaf=new Q(),eul=new THREE.Euler();
  function leafMesh(spec,category){
    if(!spec.length)return;
    const m=new THREE.InstancedMesh(leafGeo,foliage,spec.length);
    for(let i=0;i<spec.length;i++){
      const [a,b,width,tone]=spec[i];let d=b.clone().sub(a),len=d.length();
      temp.position.copy(a);temp.quaternion.setFromUnitVectors(U,d.normalize());eul.set(0,range(-.8,.8),0);qleaf.setFromEuler(eul);temp.quaternion.multiply(qleaf);
      temp.scale.set(width,len,width);temp.updateMatrix();m.setMatrixAt(i,temp.matrix);spec[i].push(tone);
    }
    m.userData.spec=spec;m.castShadow=false;m.receiveShadow=true;m.computeBoundingSphere();g.add(m);plants.push({m,category});return m;
  }
  function willow(x,z,scale=1){
    const h=2.8*scale,root=-.24,leaves=[],branches=[];
    let trunk=[[x,root,z],[x+.08*scale,.22*scale,z-.10*scale],[x+.13*scale,1.01*scale,z-.04*scale],[x+.03*scale,1.75*scale,z+.03*scale],[x-.10*scale,h*.92,z+.14*scale],[x-.15*scale,h,z+.17*scale]];
    curved(trunk,.14*scale,.034*scale,bark,1.04);
    for(let j=0;j<13;j++){
      let a=j*2.399+range(-.5,.5),cp=new V(x+range(-.08,.08),1.27*scale+range(.03,1.12)*scale,z+range(-.10,.1)),lx=Math.cos(a)*range(.49,1.13)*scale,lz=Math.sin(a)*range(.45,1.07)*scale;
      let tip=new V(x+lx,cp.y+range(.43,.83)*scale,z+lz),mid=cp.clone().lerp(tip,.48);mid.y+=.28*scale;
      curved([cp.toArray(),mid.toArray(),tip.toArray()],.052*scale,.009*scale,bark,.94);
      for(let k=0;k<7;k++){
        const u=range(.50,1.05),mid2=mid.clone().lerp(tip,u*.92).add(new V(range(-.17,.17)*scale,.04*scale,range(-.17,.17)*scale));
        const a2=range(.07,.23)*scale,rz=range(-.15,.15)*scale,rx=range(-.15,.15)*scale,drop=range(.48,1.20)*scale;
        const cpts=[];for(let i=0;i<=7;i++){let t=i/7;cpts.push([mid2.x+rx*t+Math.sin(t*2.8)*a2,mid2.y-drop*t*t,mid2.z+rz*t]);}
        curved(cpts,.008*scale,.0015*scale,bark,.80);
        for(let i=0;i<20;i++){
          let t=.06+i/20*.94,start=new V(mid2.x+rx*t+Math.sin(t*2.8)*a2,mid2.y-drop*t*t,mid2.z+rz*t);let side=i%2?1:-1;
          const tail=start.clone().add(new V(side*range(.04,.095)*scale,-range(.055,.135)*scale,range(-.08,.08)*scale));
          leaves.push([start,tail,range(.042,.082)*scale,rnd()]);
        }
      }
    }leafMesh(leaves,'willow');
  }
  willow(-12.0,1.94,1.1);willow(-17.8,-.67,.86);
  // A spring plum, leafless in winter, blossoms rendered as clustered tiny petals.
  const plum=[],buds=[];
  {const x=-6.8,z=-3.05,h=1.95;curved([[x,-.13,z],[x+.06,.43,z+.04],[x-.17,.96,z+.13],[x-.39,1.55,z+.1],[x-.38,h,z-.03]],.105,.014,bark,.78);
    for(let i=0;i<12;i++){
      const a=i*2.399,h0=.66+i*.090,root=new V(x-.14,h0,z+.06),tip=root.clone().add(new V(Math.cos(a)*range(.33,.72),range(.32,.72),Math.sin(a)*range(.32,.72)));
      const mid=root.clone().lerp(tip,.47);mid.y+=.09;
      curved([root.toArray(),mid.toArray(),tip.toArray()],.026,.004,bark,.88);
      for(let k=0;k<6;k++){
        let t=.31+k*.117,p=mid.clone().lerp(tip,t),q=p.clone().add(new V(range(-.13,.13),range(.10,.21),range(-.12,.13)));
        tube(p.toArray(),q.toArray(),.0043,.0015,bark,.84);
        for(let j=0;j<4;j++){const s=p.clone().lerp(q,j*.29);plum.push([s,s.clone().add(new V(range(-.065,.065),range(-.03,.075),range(-.08,.08))),.071,rnd()]);buds.push(s.clone());}
      }
    }leafMesh(plum,'plum');
    const m=new THREE.InstancedMesh(budGeo,petal,buds.length*4);let n=0;
    for(const p of buds)for(let i=0;i<4;i++){let a=i*1.57;temp.position.copy(p).add(new V(Math.cos(a)*.015,rnd()*.011,Math.sin(a)*.015));temp.rotation.set(0,0,0);temp.scale.set(1,.58,1);temp.updateMatrix();m.setMatrixAt(n++,temp.matrix);}m.computeBoundingSphere();g.add(m);flowers.push(m);
  }
  // Evergreen bamboo remains through the four seasons. Thin black-green culms.
  for(const [cx,cz,n] of [[-6.25,2.94,9],[-17.2,-6.9,15],[-17.0,3.85,11]]){
    const bamboo=[],culm=standard(0x596b42,{roughness:.87});
    for(let j=0;j<n;j++){
      const x=cx+range(-.38,.38),z=cz+range(-.42,.42),H=range(1.6,3.08);
      let a=[x,-.17,z];for(let k=1;k<=9;k++){
        let t=k/9,b=[x+Math.sin(t)*.19,H*t-.17,z+.16*t*t];tube(a,b,.0105,.0105*(1-t*.45),culm,.91,6);a=b;
        if(k<=3)continue;
        for(let sgn of [-1,1]){
          let p=new V(...b),q=p.clone().add(new V(range(-.14,.14),range(.05,.25),sgn*range(.13,.44)));tube(p.toArray(),q.toArray(),.0032,.0014,culm,.92,5);
          for(let i=0;i<6;i++){let u=.15+i*.15,mid=p.clone().lerp(q,u);bamboo.push([mid,mid.clone().add(new V(range(-.08,.08),-range(.034,.12),sgn*range(.065,.16))),range(.07,.11),rnd()]);}
        }
      }
    }leafMesh(bamboo,'bamboo');
  }
  // Snow follows the season at specific ground/stone surfaces, not a palette shift.
  for(let j=0;j<24;j++){
    const x=-4.96+range(-.39,.39),z=range(-11,11),m=new THREE.Mesh(new THREE.CircleGeometry(range(.14,.31),13),snow);
    m.rotateX(-Math.PI/2);m.position.set(x,-.093,z);m.scale.y=range(.5,1.5);m.visible=false;g.add(m);snowMeshes.push(m);
  }
  for(const b of batches.values()){
    let h=new THREE.BufferGeometry();h.setAttribute('position',new THREE.Float32BufferAttribute(b.p,3));h.setAttribute('normal',new THREE.Float32BufferAttribute(b.n,3));h.setAttribute('uv',new THREE.Float32BufferAttribute(b.uv,2));h.setAttribute('color',new THREE.Float32BufferAttribute(b.c,3));h.setIndex(b.i);h.computeBoundingSphere();
    b.mat.vertexColors=true;const mesh=new THREE.Mesh(h,b.mat);mesh.receiveShadow=true;mesh.castShadow=false;g.add(mesh);
  }
  // Distant photograph-like atmosphere only; all foreground is the above measured world.
  const scenery=new THREE.TextureLoader().load(new URL('./assets/room/water-town.webp',import.meta.url).href);scenery.colorSpace=THREE.SRGBColorSpace;scenery.anisotropy=4;
  const skyU={sceneMap:{value:scenery},day:{value:1},weather:{value:0},season:{value:0},sunWarm:{value:0}};
  const backdropMat=new THREE.ShaderMaterial({uniforms:skyU,toneMapped:false,side:THREE.DoubleSide,vertexShader:'varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`
      varying vec2 p;uniform sampler2D sceneMap;uniform float day,weather,season,sunWarm;
      void main(){vec3 c=texture2D(sceneMap,p).rgb;
        float green=smoothstep(.015,.16,c.g-min(c.r,c.b))*smoothstep(.08,.20,c.g)*(1.-smoothstep(.65,.85,c.g));
        float light=dot(c,vec3(.21,.72,.07));
        vec3 aut=vec3(light*1.23,light*.87,light*.51);
        vec3 wint=mix(vec3(light*.91,light*.94,light*.97),vec3(.77,.82,.86),.27);
        if(season>1.5&&season<2.5)c=mix(c,aut,green*.74);
        if(season>2.5)c=mix(c,wint,green*.83);
        if(season>.5&&season<1.5)c=mix(c,c*vec3(.88,1.06,.91),green*.55);
        c=mix(c,vec3(light)*vec3(.91,.98,1.02),weather*.32);
        vec3 fog=vec3(.65,.71,.75);c=mix(c,fog,weather*.11);
        c*=mix(vec3(.085,.115,.18),vec3(1.28,1.29,1.32),day);
        c*=mix(vec3(1.),vec3(1.21,1.02,.87),sunWarm*.50);
        gl_FragColor=vec4(c,1.);}
  `});
  const bg=new THREE.Mesh(new THREE.PlaneGeometry(37,24.75),backdropMat);bg.rotation.y=Math.PI/2;bg.position.set(-24.0,3.10,0);g.add(bg);
  // Reflect the actual pavilion, branches, rail and distant backdrop from a virtual
  // camera clipped to the canal plane. Reflection resolution is capped and updates
  // only while looking outside. Analytic distant reflection as robust fallback.
  const waterY=-.60,rt=new THREE.WebGLRenderTarget(768,432,{type:THREE.HalfFloatType,depthBuffer:true,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});
  rt.texture.colorSpace=THREE.LinearSRGBColorSpace;rt.texture.generateMipmaps=false;
  const reflet={mirror:{value:rt.texture},reflectionMatrix:{value:new THREE.Matrix4()},map:{value:scenery},t:{value:0},weather:{value:0},day:{value:1},season:{value:0},valid:{value:0}};
  const waterMat=new THREE.ShaderMaterial({toneMapped:false,uniforms:reflet,side:THREE.DoubleSide,vertexShader:`
    varying vec3 w;varying vec4 rp;uniform mat4 reflectionMatrix;void main(){vec4 a=modelMatrix*vec4(position,1.);w=a.xyz;rp=reflectionMatrix*a;gl_Position=projectionMatrix*viewMatrix*a;}`,fragmentShader:`
    varying vec3 w;varying vec4 rp;uniform sampler2D mirror,map;uniform float t,weather,day,season,valid;
    float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123);}
    vec2 ripple(vec2 p){vec2 n=vec2(0.);for(int i=0;i<4;i++){float a=float(i);float ang=.45+a*1.73;vec2 d=vec2(cos(ang),sin(ang));float f=7.0+a*7.2;float v=cos(dot(p,d)*f+t*(1.10+a*.19));n+=d*v*(.009/(1.+a*.38));}return n;}
    vec2 rain(vec2 p){vec2 grid=floor(p*2.7);vec2 n=vec2(0.);for(int i=0;i<3;i++){float a=float(i);vec2 q=grid+vec2(mod(a,2.),floor(a*.5));float k=h(q);vec2 c=q+vec2(h(q+22.03),h(q-18.21));vec2 d=p*2.7-c;float d0=length(d);float age=fract(t*.77+k);float wl=d0-age;float s=sin(wl*22.)*exp(-wl*wl*21.)*(1.-age)*smoothstep(.03,.16,d0);n+=normalize(d+1.e-5)*s*.008;}return n;}
    void main(){
      vec2 p=w.xz;vec3 V=normalize(cameraPosition-w);vec2 n=ripple(p+vec2(.025*t,-.065*t))*(.80+weather*1.5)+weather*rain(p);
      vec3 N=normalize(vec3(n.x,1.,n.y));
      float f=0.028+.97*pow(1.-clamp(dot(N,V),0.,1.),4.7);
      vec2 uv=rp.xy/max(.01,rp.w)+n*.20;
      vec3 R=reflect(-V,N);float d=(-24.-w.x)/min(-.032,R.x);
      vec2 faruv=vec2(.5-(w.z+R.z*d)/37.,.5+(w.y+R.y*d-3.10)/24.75);
      vec3 fallback=texture2D(map,clamp(faruv,vec2(.002),vec2(.998))).rgb*mix(.13,1.13,day);
      float edge=smoothstep(0.,.05,uv.x)*smoothstep(0.,.05,uv.y)*(1.-smoothstep(.95,1.,uv.x))*(1.-smoothstep(.95,1.,uv.y));
      vec3 ref=mix(fallback,texture2D(mirror,clamp(uv,vec2(.002),vec2(.998))).rgb,valid*edge);
      vec3 deep=vec3(.042,.071,.052)+.019*vec3(.7,.8,.66)*sin(p.x*2.1+p.y*.73+n.x*12.);
      deep=mix(deep,vec3(.085,.109,.095),weather*.28);
      float dark=mix(.33,1.,day);
      vec3 c=mix(deep*dark,ref*.84,clamp(f*.91+.13,0.,.97));
      float sparkle=pow(max(0.,dot(R,normalize(vec3(-.86,.35,.22)))),150.)*day*(1.-weather*.82);
      c+=sparkle*vec3(.65,.64,.59)*.14;
      gl_FragColor=vec4(c,1.);
    }`});
  const water=new THREE.Mesh(new THREE.PlaneGeometry(18.55,27),waterMat);water.name='流水 · 实时波面';water.rotation.x=-Math.PI/2;water.position.set(-14.72,waterY,0);g.add(water);
  const refCam=new THREE.PerspectiveCamera(),reflectMatrix=reflet.reflectionMatrix.value,reflectPlane=new THREE.Plane(),clip=new THREE.Vector4(),q=new THREE.Vector4(),dir=new V(),focus=new V(),vb=new THREE.Vector4(),sb=new THREE.Vector4();
  const bias=new THREE.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);
  let last=-1e6,elapsed=0,reflectOK=true,forceReflect=true,checkedRT=false;const lastPosition=new V(1e3,1e3,1e3),lastRotation=new Q();
  water.onBeforeRender=(renderer,scene,camera)=>{
    if(!reflectOK||!camera.isPerspectiveCamera||camera.position.y<=waterY+.05)return;
    camera.getWorldDirection(dir);if(dir.x>-.32||(camera.position.x>-.8&&dir.x>-.64))return;
    // Expensive nested view is deliberately throttled; wave phase advances every frame.
    const low=!renderer.shadowMap.enabled,now=performance.now()/1000.0;
    const moving=lastPosition.distanceToSquared(camera.position)>.0025||1-Math.abs(lastRotation.dot(camera.quaternion))>.00016;
    const interval=moving?(low?.25:.14):(low?1.8:.85);
    if(!forceReflect&&now-last<interval)return;last=now;forceReflect=false;
    lastPosition.copy(camera.position);lastRotation.copy(camera.quaternion);
    if(!checkedRT){checkedRT=true;if(!renderer.extensions.has('EXT_color_buffer_float'))rt.texture.type=THREE.UnsignedByteType;}
    const size=low?384:renderer.domElement.width>1800?896:768;
    if(rt.width!==size)rt.setSize(size,Math.round(size*9/16));
    let target=renderer.getRenderTarget(),xr=renderer.xr.enabled,shadow=renderer.shadowMap.autoUpdate;
    try{
      camera.getWorldPosition(refCam.position);refCam.position.y=2*waterY-refCam.position.y;focus.copy(camera.position).add(dir);focus.y=2*waterY-focus.y;
      refCam.up.set(0,-1,0);refCam.lookAt(focus);refCam.near=camera.near;refCam.far=camera.far;refCam.projectionMatrix.copy(camera.projectionMatrix);refCam.updateMatrixWorld();
      // Orient clip plane toward above-water content; clipping is only in reflected pass.
      reflectPlane.setFromNormalAndCoplanarPoint(U,new V(0,waterY+.006,0)).applyMatrix4(refCam.matrixWorldInverse);
      clip.set(reflectPlane.normal.x,reflectPlane.normal.y,reflectPlane.normal.z,reflectPlane.constant);
      const p=refCam.projectionMatrix.elements;q.set((Math.sign(clip.x)+p[8])/p[0],(Math.sign(clip.y)+p[9])/p[5],-1,(1+p[10])/p[14]);clip.multiplyScalar(2/clip.dot(q));p[2]=clip.x;p[6]=clip.y;p[10]=clip.z+1-.002;p[14]=clip.w;
      refCam.projectionMatrixInverse.copy(refCam.projectionMatrix).invert();
      reflectMatrix.copy(bias).multiply(refCam.projectionMatrix).multiply(refCam.matrixWorldInverse);
      water.visible=false;renderer.xr.enabled=false;renderer.shadowMap.autoUpdate=false;renderer.setRenderTarget(rt);renderer.state.buffers.depth.setMask(true);renderer.clear();renderer.render(scene,refCam);reflet.valid.value=1;
    }catch(err){reflectOK=false;reflet.valid.value=0;console.warn('拂雪 · 平面倒影使用兼容模式。',err?.message);}
    finally{water.visible=true;renderer.xr.enabled=xr;renderer.shadowMap.autoUpdate=shadow;renderer.setRenderTarget(target);}
  };
  // Public environment control. Every season changes actual vegetation geometry,
  // blossom visibility and snow deposition, with corresponding material variation.
  let state={hour:10,weather:'clear',season:'spring'},wind=1;
  const seasons=['spring','summer','autumn','winter'],warm=new C();
  function setEnvironment(e={}){
    Object.assign(state,e);const hour=Number.isFinite(+state.hour)?+state.hour:10,h=(24+hour%24)%24,sun=Math.max(0,Math.sin(Math.PI*(h-6)/12));
    const day=Number.isFinite(+state.light)?Math.max(.025,Math.min(1,+state.light)):.09+.91*Math.pow(sun,.53),weather={clear:0,cloudy:.43,rain:1,snow:.62,fog:.88}[state.weather]??0,index=Math.max(0,seasons.indexOf(state.season));
    skyU.day.value=day*(1-.18*weather);skyU.weather.value=weather;skyU.season.value=index;skyU.sunWarm.value=Math.pow(1-sun,1.8)*Math.min(1,day*2.5);
    reflet.day.value=day;reflet.weather.value=weather;reflet.season.value=index;wind=1+weather*.9;
    lamp.emissiveIntensity=.025+1.5*(Number.isFinite(+state.lampOn)?Math.max(0,Math.min(1,+state.lampOn)):Math.pow(1-sun,3));snowMeshes.forEach(m=>m.visible=index===3||state.weather==='snow');
    soil.color.set(index===3?0x999d96:index===2?0x88816b:index===1?0x686f57:0x717669);
    for(const {m,category} of plants){
      m.visible=category==='bamboo'||(index!==3&&(category!=='plum'||index!==0));
      let c0,c1;
      if(category==='bamboo'){c0=index===3?0x4c593c:0x53663c;c1=index===3?0x82906a:0x879550;}
      else if(index===0){c0=0x667f42;c1=0xaab46f;}
      else if(index===1){c0=0x405d36;c1=0x789452;}
      else{c0=0x92633e;c1=0xe0be69;}
      for(let i=0;i<m.count;i++){const x=m.userData.spec[i][3];warm.set(c0).lerp(new C(c1),x).multiplyScalar(.72+.27*x);m.setColorAt(i,warm);}
      if(m.instanceColor)m.instanceColor.needsUpdate=true;
    }
    for(const m of flowers)m.visible=index===0;
    forceReflect=true;return {...state};
  }
  function update(dt=.016){elapsed+=Math.min(.12,Math.max(0,dt||0));reflet.t.value=elapsed;leafTime.value=elapsed*wind;}
  setEnvironment();
  g.userData={setEnvironment,update,walkable:{nearBank:{x:[-5.42,-4.36],z:[-12,12],y:-.095},bridge:{x:[bx1,bx0],z:[bz-bb/2,bz+bb/2]},pavilions:[{x:-14.1,z:-5},{x:-20.7,z:6.8}],outerBank:{x:[-24,-19.15],z:[-13.5,13.5]},water:{y:waterY,x:[-24,-5.45],z:[-13.5,13.5]}},animation:'planar reflection and analytic water flow'};
  return {group:g,setEnvironment,update,water};
}
