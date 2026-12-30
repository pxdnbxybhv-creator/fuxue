// 拂雪 · walkable waterside garden geometry, independent of the indoor room.
// No scenic image backdrop: pavilion, stone banks,
// bridge, railing, branches and leaves are actual 3D models; moving water has a real submerged bed, directional current and quality-scaled reflections.
import * as THREE from 'three';

export function buildRiver(parent,maps={}){
  const g=new THREE.Group();g.name='江南 · 水榭庭院';parent.add(g);
  const V=THREE.Vector3,Q=THREE.Quaternion,C=THREE.Color,U=new V(0,1,0);let seed=0x750cfe1d;
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const range=(a,b)=>a+(b-a)*rnd(),color=v=>new C(v),saturate=v=>Math.max(0,Math.min(1,v));
  const tex=(t,rx,ry)=>{if(!t)return undefined;let x=t.clone();x.wrapS=x.wrapT=THREE.RepeatWrapping;x.repeat.set(rx,ry);x.needsUpdate=true;return x;};
  const standard=(c,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:.83,...o});
  const physical=(id,c,rx=1,ry=1,options={})=>{
    const p=maps[id]||{};return standard(c,{map:tex(p.diff,rx,ry),normalMap:tex(p.normal,rx,ry),normalScale:new THREE.Vector2(.9,.9),roughnessMap:tex(p.rough,rx,ry),roughness:.94,...options});
  };
  const wood=physical('beam',0xd9cbbb,1,1.2,{roughness:.72});
  const beam=physical('beam',0xa89b88,1,1.2,{roughness:.78});
  const roofLining=beam.clone();roofLining.side=THREE.DoubleSide;
  const gray=physical('stone',0xd2d3cc,1.4,1.4);
  const pale=physical('moss-wall',0xe0ddd6,1.4,1.4);
  const coping=physical('slate',0x91999b,1,1);
  const soil=physical('grass',0xa5ad98,7,6);
  const rock=physical('rock',0xa3a9a8,1,1);
  const snow=standard(0xe4e8e8,{roughness:.88});
  const lamp=standard(0xe1c18c,{emissive:0xffb65f,emissiveIntensity:0,roughness:.85});
  const roofmat=physical('slate',0xb3bcbe,6,4,{side:THREE.DoubleSide});
  const darkRoof=physical('slate',0x949b9c,1,2);
  const bark=physical('bark',0xc4b7a1,1,1,{roughness:1});
  // Use static merged geometry for the built fabric, fewer than 26 draw calls.
  const batches=new Map(),p=new V(),n=new V(),I=new Q(),snowMeshes=[],lodMeshes=[];let detailTier="both";
  function add(geo,pos,mat,q=I,tint=1,casts=true){
    let px=pos.x,pz=pos.z;
    if(Math.abs(px)+Math.abs(pz)<.001&&geo.attributes.position.count>32){geo.computeBoundingBox();px=(geo.boundingBox.min.x+geo.boundingBox.max.x)*.5;pz=(geo.boundingBox.min.z+geo.boundingBox.max.z)*.5;}
    const cell=Math.floor((px+30)/12)+"_"+Math.floor((pz+18)/12),key=mat.uuid+'_'+cell+'_'+detailTier+'_'+casts;
    let k=batches.get(key);if(!k){k={p:[],n:[],uv:[],c:[],i:[],mat,casts,lod:detailTier};batches.set(key,k);}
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
    const old=detailTier;if(detailTier==='both'&&Math.max(r1,r2)<.0105)detailTier='high';add(new THREE.CylinderGeometry(r2,r1,len,s,1),a.lerp(b,.5),mat,new Q().setFromUnitVectors(U,d.normalize()),t);detailTier=old;
  }
  function curved(a,r1,r2,mat,t=1){for(let i=1;i<a.length;i++){let h=(i-1)/(a.length-1),e=i/(a.length-1);tube(a[i-1],a[i],THREE.MathUtils.lerp(r1,r2,h),THREE.MathUtils.lerp(r1,r2,e),mat,t);}}
  function sphere(x,y,z,r,mat,sx=1,sy=1,sz=1,t=1){const h=new THREE.IcosahedronGeometry(r,1);h.scale(sx,sy,sz);const a=h.attributes.position;for(let i=0;i<a.count;i++){let u=a.getX(i),v=a.getY(i),w=a.getZ(i),f=1+.09*Math.sin(u*8+v*12+w*6)+.05*Math.sin(v*37+w*19);a.setXYZ(i,u*f,v*f,w*f);}h.computeVertexNormals();add(h,new V(x,y,z),mat,I,t);}
  // River retaining walls and walkable coping; ground terrain is owned by the
  // estate so every geometry surface matches its actual locomotion height.
  box(-5.49,-.35,2.6,.16,.70,36.0,gray,.84);
  box(-5.44,-.075,2.6,.31,.105,36.,coping,.96);
  box(-19.15,-.35,2.6,.18,.70,36.,gray,.88);
  box(-19.15,-.075,2.6,.31,.105,36.,gray,.95);
  // Retaining walls extend below the new clear shallow bed: no sky visible under the footings.
  box(-5.49,-.85,2.6,.175,.54,36.,gray,.68);
  box(-19.15,-.85,2.6,.185,.54,36.,gray,.70);
  // Moist embankment and fragmented Taihu rock clusters.
  for(const [cx,cz] of [[-5.52,-4.8],[-5.52,8.8],[-19.0,-3],[-19.0,2.7]]){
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
      const gap=x===xL&&cx>-17?.68:0;
      const spans=gap>0?[[zL,cz-gap],[cz+gap,zR]]:[[zL,zR]];
      for(const [a,b] of spans){
        box(x,deck+.18,(a+b)/2,.07,.06,b-a,beam,.91);box(x,deck+.66,(a+b)/2,.10,.085,b-a,wood,1.04);
        for(let z=a+.10;z<b;z+=.17)box(x,deck+.43,z,.033,.42,.034,beam,range(.83,1.06));
      }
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
      let r=new THREE.BufferGeometry();r.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));r.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));r.setIndex(ind);r.computeVertexNormals();
      detailTier='high';add(r,new V(),roofmat);detailTier='both';
      const gp=[],gu=[],gi=[],L=12,K=Math.max(20,Math.round(D*2/.19)*2);
      for(let a=0;a<=L;a++)for(let b=0;b<=K;b++){const t=a/L,k=b/K*2-1;gp.push(cx+si*t*W,profile(t,k)+(b%2?.014:.002),cz+k*D);gu.push(b/K,t);if(a&&b){const ii=a*(K+1)+b,jj=ii-(K+1);if(si===1)gi.push(ii,jj-1,jj,ii,ii-1,jj-1);else gi.push(ii,jj,jj-1,ii,jj-1,ii-1);}}
      const low=new THREE.BufferGeometry();low.setAttribute('position',new THREE.Float32BufferAttribute(gp,3));low.setAttribute('uv',new THREE.Float32BufferAttribute(gu,2));low.setIndex(gi);low.computeVertexNormals();
      const lining=low.clone();lining.translate(0,-.060,0);add(lining,new V(),roofLining);detailTier='low';add(low,new V(),roofmat);detailTier='both';
      // Round eave mouths, repeating but non-uniform, plus visible underside rafters.
      for(let z=cz-D+.05;z<cz+D;z+=.09){
        const k=(z-cz)/D,y=profile(1,k);
        detailTier=Math.round((z-cz)/.09)%3===0?'both':'high';tube([cx+si*W*.94,y+.012,z],[cx+si*W*1.012,y+.013,z],.026,.029,darkRoof,range(.86,1.11),7);detailTier='both';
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
  pavilion(-14.1,-5.0,3.0,4.9,-.02,2.45,1.06);
  pavilion(-20.7,7.9,3.0,4.6,-.02,2.51,.91);
  // Real covered waterside pier reaches west bank, no visually disconnected island.
  for(let x=-19.32;x<-15.42;x+=.162)box(x,-.024,-5.0,.157,.045,1.41,wood,range(.9,1.03));
  for(const z of [-5.78,-4.22]){
    box(-17.40,.545,z,4.04,.075,.10,wood,.92);
    for(let x=-19.2;x<-15.5;x+=.73){
      box(x,.22,z,.075,.56,.075,beam,1);
      box(x,-.37,z,.17,.65,.17,gray,.9);
    }
  }
  // Lateral white garden wall behind the waterside pavilion and its subtle tile coping.
  for(let z=-13;z<-7.25;z+=.77){
    box(-18.71,.71,z,.19,1.50,.77,pale,range(.91,1.02));
    box(-18.72,-.02,z,.27,.29,.78,gray,.85);
    const y=1.51+Math.sin((z+12)*.61)*.11;
    box(-18.71,y,z,.30,.10,.78,darkRoof,range(.90,1.09));
    for(let a=0;a<7;a++)tube([-18.87,y+.07,z-.35+a*.11],[-18.55,y+.07,z-.35+a*.11],.033,.033,darkRoof,range(.84,1.03),7);
  }
  // A modest real arched stone footbridge spanning a narrower off-axis canal.
  const bx0=-5.42,bx1=-19.24,bz=5.2,bb=1.44;
  const sy=t=>-.02+1.52*Math.sin(Math.PI*t)**1.16;
  const by=t=>-.60+1.63*Math.sin(Math.PI*t)**.77;
  const pts=[],uv=[],ix=[];
  for(let i=0;i<29;i++){
    const a=i/28,x=THREE.MathUtils.lerp(bx0,bx1,a),y=sy(a),bottom=by(a);
    for(const z of [bz-bb/2,bz+bb/2])pts.push(x,y,z,x,bottom,z);
    uv.push(a*9,.8,a*9,0,a*9,.8,a*9,0);
    if(i){let j=i*4,k=j-4;ix.push(k,k+2,j+2,k,j+2,j,k+1,j+1,j+3,k+1,j+3,k+3,k,j,j+1,k,j+1,k+1,k+2,k+3,j+3,k+2,j+3,j+2);}
  }
  const arch=new THREE.BufferGeometry();arch.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));arch.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));arch.setIndex(ix);arch.computeVertexNormals();add(arch,new V(),gray);
  for(let i=0;i<43;i++){let t=(i+.5)/43,x=THREE.MathUtils.lerp(bx0,bx1,t);box(x,sy(t)+.026,bz,Math.abs(bx1-bx0)/43-.008,.071,bb+.035,gray,range(.87,1.06));}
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
  const plants=[],flowers=[],evergreen=[],deciduous=[],budGeo=new THREE.SphereGeometry(.021,5,4),budLite=new THREE.OctahedronGeometry(.021),petal=standard(0xf5d8d3,{roughness:.89});
  const temp=new THREE.Object3D(),qleaf=new Q(),eul=new THREE.Euler();
  function leafMesh(spec,category){
    if(!spec.length)return;for(let i=spec.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[spec[i],spec[j]]=[spec[j],spec[i]];}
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
  willow(-4.82,-5.9,1.20);willow(-20.12,-.67,1.36);willow(-20.0,9.35,1.12);willow(-4.66,8.30,.98);
  // A spring plum, leafless in winter, blossoms rendered as clustered tiny petals.
  const plum=[],buds=[];
  {const x=-2.8,z=-5.15,h=1.95;curved([[x,-.13,z],[x+.06,.43,z+.04],[x-.17,.96,z+.13],[x-.39,1.55,z+.1],[x-.38,h,z-.03]],.105,.014,bark,.78);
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
  for(const [cx,cz,n] of [[-4.72,-7.25,9],[-21.25,-6.9,19],[-20.5,3.85,15],[-3.3,7.14,9]]){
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
  // Snow patches on real land at banks.
  for(let j=0;j<24;j++){
    const x=(j%2?-5.11:-19.53)+range(-.18,.18),z=range(-11.6,17.0),m=new THREE.Mesh(new THREE.CircleGeometry(range(.10,.27),13),snow);
    m.rotateX(-Math.PI/2);m.position.set(x,.002,z);m.scale.y=range(.5,1.5);m.visible=false;g.add(m);snowMeshes.push(m);
  }
  for(const b of batches.values()){
    let h=new THREE.BufferGeometry();h.setAttribute('position',new THREE.Float32BufferAttribute(b.p,3));h.setAttribute('normal',new THREE.Float32BufferAttribute(b.n,3));h.setAttribute('uv',new THREE.Float32BufferAttribute(b.uv,2));h.setAttribute('color',new THREE.Float32BufferAttribute(b.c,3));h.setIndex(b.i);h.computeBoundingSphere();
    b.mat.vertexColors=true;const mesh=new THREE.Mesh(h,b.mat);mesh.receiveShadow=true;mesh.castShadow=b.casts;mesh.userData.lod=b.lod;mesh.userData.baseCast=b.casts;g.add(mesh);lodMeshes.push(mesh);
  }
  batches.clear();
  // A genuine shallow-to-deep sculpted riverbed beneath the optical surface.
  // Bed slope, submerged cobbles and stones are rendered real geometry; the water
  // transmits the actual bottom near the viewer. No screenshot is used.
  const waterY=-.60,bankA=-19.15,bankB=-5.42,waterZ1=-15.4,waterZ2=20.6;
  const nowSeconds=()=>performance.now()/1000.0;
  const timeOrigin=nowSeconds(),flowTime={value:0},causticDay={value:1},causticWeather={value:0};
  function channelDepth(x,z){
    const shore=Math.max(0,Math.min(x-bankA,bankB-x));
    const t=Math.min(1,shore/3.15),d=t*t*(3-2*t);
    return .19+1.22*d+.08*Math.sin(z*1.06+x*.9)*Math.min(1,t*2.5)+.055*Math.cos(z*2.18-x*.7)*d;
  }
  const causticMaterial=(base,scan)=>{
    const m=new THREE.MeshStandardMaterial({color:base,map:scan,roughness:.96,metalness:0,vertexColors:true});
    // A time-dependent two-frequency caustic field is evaluated on the actual
    // submerged surfaces, travelling downstream with the surface wave fronts.
    m.onBeforeCompile=sh=>{
      sh.uniforms.fxFlowTime=flowTime;sh.uniforms.fxCausticDay=causticDay;sh.uniforms.fxCausticWeather=causticWeather;
      sh.vertexShader='varying vec3 fxBedWorld;\n'+sh.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvec4 fxBP=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nfxBP=instanceMatrix*fxBP;\n#endif\nfxBedWorld=(modelMatrix*fxBP).xyz;');
      sh.fragmentShader='varying vec3 fxBedWorld;uniform float fxFlowTime,fxCausticDay,fxCausticWeather;\n'+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        vec2 fp=fxBedWorld.xz-vec2(.058,.37)*fxFlowTime;
        float ca=sin(13.4*fp.x+7.8*fp.y+1.8*sin(fp.y*3.2+fxFlowTime*.61));
        float cb=sin(8.1*fp.x-14.5*fp.y+1.35*cos(fp.x*3.9-fxFlowTime*.38));
        float fb=pow(clamp(1.-abs(ca),0.,1.),3.)*pow(clamp(1.-abs(cb),0.,1.),2.);
        float bright=.16+.50*fb;
        float shallow=exp(-max(.0,-.6-fxBedWorld.y)*1.4);
        diffuseColor.rgb*=.91+bright*shallow*fxCausticDay*(1.-fxCausticWeather*.70);
      `);
    };return m;
  };
  const bedMap=maps.rock?.diff,stoneMap=maps.rock?.diff;
  const bedMat=causticMaterial(0xc8bb95,bedMap),pebbleMat=causticMaterial(0xb0aba0,stoneMap);pebbleMat.vertexColors=false;
  const bedGeo=new THREE.PlaneGeometry(bankB-bankA,waterZ2-waterZ1,46,92);bedGeo.rotateX(-Math.PI/2);
  const bp=bedGeo.attributes.position,bu=bedGeo.attributes.uv,bc=new Float32Array(bp.count*3),bedC=new C();
  for(let i=0;i<bp.count;i++){
    const x=bp.getX(i)+(bankA+bankB)*.5,z=bp.getZ(i)+(waterZ1+waterZ2)*.5;
    const shore=Math.min(x-bankA,bankB-x);
    bp.setXYZ(i,x,waterY-channelDepth(x,z),z);bu.setXY(i,x*.62,z*.62);
    const tone=.83+.13*Math.sin(x*2.9+z*1.4)*Math.cos(z*2.1-x*.48),sand=.8+.16*Math.min(1,shore/2.8);
    bedC.setRGB(tone*sand,tone*(sand+.025),tone*(sand+.05));bc.set([bedC.r,bedC.g,bedC.b],i*3);
  }
  bedGeo.setAttribute('color',new THREE.BufferAttribute(bc,3));bedGeo.computeVertexNormals();bedGeo.computeBoundingSphere();
  const bed=new THREE.Mesh(bedGeo,bedMat);bed.name='清溪 · 实体卵石河床';bed.receiveShadow=false;bed.castShadow=false;g.add(bed);
  const pebSpec=[];
  for(let i=0;i<790;i++){
    const west=i%2===0,x=west?bankA+.15+range(0,2.8):bankB-.15-range(0,2.8),z=range(waterZ1+.25,waterZ2-.25);
    const r=range(.045,.15)*(rnd()>.91?1.9:1),y=waterY-channelDepth(x,z)+r*.17;
    pebSpec.push([x,y,z,r,range(.55,1.40),range(.42,.74),range(.64,1.27),range(-Math.PI,Math.PI),rnd()]);
  }
  const pebbleGeom=new THREE.IcosahedronGeometry(1,1),pebbleLite=new THREE.IcosahedronGeometry(1,0),pebbles=new THREE.InstancedMesh(pebbleGeom,pebbleMat,pebSpec.length),PObj=new THREE.Object3D(),PC=new C();
  // The coarser rounded stones remain true 3-D pebbles (20 vs 80 faces). Using
  // radial normals preserves the soft highlights on small, submerged stones.
  pebbleLite.setAttribute('normal',pebbleLite.attributes.position.clone());
  // Fill instance colours before first render.
  for(let i=0;i<pebSpec.length;i++){const [x,y,z,r,sx,sy,sz,rot,f]=pebSpec[i];PObj.position.set(x,y,z);PObj.rotation.set(0,rot,.12*Math.sin(rot));PObj.scale.set(r*sx,r*sy,r*sz);PObj.updateMatrix();pebbles.setMatrixAt(i,PObj.matrix);PC.set(0x8e8b7b).lerp(new C(0xd4c9b0),f);pebbles.setColorAt(i,PC);}
  const allPebbles=pebSpec.length;pebSpec.length=0;
  pebbles.instanceColor.needsUpdate=true;pebbles.computeBoundingSphere();pebbles.castShadow=false;pebbles.receiveShadow=false;g.add(pebbles);
  // Low uses a real transparent flowing surface and analytic sky reflection with
  // zero nested renders. High/ultra add a cached planar image of actual geometry.
  const neutral=new THREE.DataTexture(new Uint8Array([110,140,158,255]),1,1,THREE.RGBAFormat);neutral.needsUpdate=true;neutral.colorSpace=THREE.LinearSRGBColorSpace;
  const rt=new THREE.WebGLRenderTarget(512,288,{type:THREE.HalfFloatType,depthBuffer:true,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});rt.texture.colorSpace=THREE.LinearSRGBColorSpace;rt.texture.generateMipmaps=false;
  const reflet={mirror:{value:neutral},reflectionMatrix:{value:new THREE.Matrix4()},t:flowTime,weather:{value:0},day:{value:1},season:{value:0},valid:{value:0},low:{value:0}};
  const waterMat=new THREE.ShaderMaterial({toneMapped:false,transparent:true,depthWrite:false,depthTest:true,uniforms:reflet,side:THREE.FrontSide,
    vertexShader:`varying vec3 w;varying vec4 rp;uniform mat4 reflectionMatrix;void main(){vec4 a=modelMatrix*vec4(position,1.);w=a.xyz;rp=reflectionMatrix*a;gl_Position=projectionMatrix*viewMatrix*a;}`,
    fragmentShader:`
    varying vec3 w;varying vec4 rp;uniform sampler2D mirror;uniform float t,weather,day,season,valid,low;
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    vec2 surfaceSlope(vec2 p){
      vec2 adv=p-vec2(.058,.37)*t; // metres/sec, coherent downstream translation
      if(low>.5){
        float a=dot(adv,vec2(2.9,6.7))+1.16*sin(adv.x*.87+adv.y*.43);
        float b=dot(adv,vec2(-4.4,12.3))-.8*sin(adv.x*.52-adv.y*.81);
        vec2 ca=cos(vec2(a,b));
        return vec2(dot(ca,vec2(.018,.012)),dot(ca,vec2(.024,-.016)))*(.82+weather*1.16);
      }
      float warp=1.76*sin(adv.x*.87+adv.y*.43)+1.18*sin(adv.x*.52-adv.y*.81);
      float a=dot(adv,vec2(2.9,6.7))+warp+1.15*sin(adv.x*1.41+adv.y*.23);
      float b=dot(adv,vec2(-4.4,12.3))-warp*.76+1.04*sin(adv.x*2.1-adv.y*1.02);
      float c=dot(adv,vec2(13.5,20.4))+.68*sin(adv.x*5.4+adv.y*2.7);
      vec2 n=vec2(.018*cos(a)+.012*cos(b)+.005*cos(c), .024*cos(a)-.016*cos(b)+.008*cos(c));
      return n*(.82+weather*1.16);
    }
    void main(){
      vec2 p=w.xz,adv=p-vec2(.058,.37)*t;vec3 V=normalize(cameraPosition-w);
      vec2 n=surfaceSlope(p);
      if(weather>.70&&low<.5){
        vec2 id=floor(p*2.35),d=fract(p*2.35)-vec2(hash(id+4.),hash(id-6.));
        float age=fract(t*.76+hash(id)),r=length(d),z=r-age;
        n+=normalize(d+1.e-4)*sin(z*22.)*exp(-z*z*32.)*(1.-age)*.022*weather;
      }
      vec3 N=normalize(vec3(n.x,1.,n.y));vec3 R=reflect(-V,N);
      float ndv=max(.035,dot(N,V)),F=.021+.979*pow(1.-ndv,5.);
      // Real depth profile of the geometric bottom. Fresnel + Beer-Lambert transmission.
      float shore=max(0.,min(w.x+19.15,-5.42-w.x)),qz=smoothstep(0.,3.15,shore);
      float depth=.19+1.22*qz+.08*sin(w.z*1.06+w.x*.9)*min(1.,shore/1.575)+.055*cos(w.z*2.18-w.x*.7)*qz;
      float travel=depth/max(.27,sqrt(.43+.57*ndv*ndv));
      float trans=exp(-travel*(.43+weather*.10));
      vec3 tint=mix(vec3(.052,.151,.118),vec3(.025,.096,.079),qz);
      tint*=mix(.14,1.,day);
      float skyElev=clamp(R.y,0.,1.);
      vec3 sky=mix(vec3(.22,.36,.37),vec3(.43,.58,.65),sqrt(skyElev))*mix(.065,1.,day);
      float reflectedBank=1.-smoothstep(.11,.59,skyElev);
      sky=mix(sky,vec3(.10,.19,.16)*mix(.08,1.,day),reflectedBank*.41);
      sky=mix(sky,vec3(.25,.37,.39)*mix(.08,1.,day),weather*.72);
      vec3 ref=sky;
      if(valid>.01){
        vec2 uv=rp.xy/max(.01,rp.w)+n*.19;
        float edge=smoothstep(0.,.045,uv.x)*smoothstep(0.,.045,uv.y)*(1.-smoothstep(.955,1.,uv.x))*(1.-smoothstep(.955,1.,uv.y));
        ref=mix(sky,texture2D(mirror,clamp(uv,vec2(.002),vec2(.998))).rgb,valid*edge*.94);
      }
      // Moving thin glints are advected with the creek, rather than a static wobbled reflection.
      float line=sin(adv.y*9.1+1.6*sin(adv.x*3.8+adv.y*.54)+adv.x*2.14+1.4*sin(adv.x*1.06-adv.y*.73));
      float broken=.5+.5*sin(adv.x*5.4-adv.y*2.65+.91*sin(adv.x*7.1+adv.y*.41));
      float width=max(.045,fwidth(line)*1.28);float crest=smoothstep(.92-width,.99,line)*smoothstep(.40,.91,broken);
      vec3 sunDir=normalize(vec3(-.72,.41,.51));float glint=pow(max(0.,dot(R,sunDir)),94.)*day;
      float shallow=1.-smoothstep(.25,2.0,shore);
      // The subtle surface contribution remains legible at idle and in low mode.
      vec3 sparkle=vec3(.48,.66,.60)*crest*(.036+.032*shallow)*day*(1.-.4*weather);
      sparkle+=vec3(.92,.86,.70)*glint*.13*(1.-weather*.78);
      float opaquePart=(1.-F)*(1.-trans);float alpha=clamp(F+opaquePart+.055,.045,.97);
      vec3 radiance=(F*ref*.95+opaquePart*tint+sparkle)/max(.075,alpha);
      gl_FragColor=vec4(max(radiance,vec3(0.)),alpha);
      #include <colorspace_fragment>
    }`});
  const water=new THREE.Mesh(new THREE.PlaneGeometry(bankB-bankA,waterZ2-waterZ1),waterMat);water.name='清溪 · 方向流动透明水面';water.rotation.x=-Math.PI/2;water.position.set((bankA+bankB)*.5,waterY,(waterZ1+waterZ2)*.5);water.renderOrder=1;g.add(water);
  const refCam=new THREE.PerspectiveCamera(),reflectMatrix=reflet.reflectionMatrix.value,reflectPlane=new THREE.Plane(),clip=new THREE.Vector4(),q=new THREE.Vector4(),dir=new V(),focus=new V();
  const bias=new THREE.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);
  let last=-1e6,reflectOK=true,dirty=true,checkedRT=false,hasMirror=false,qualityMode='auto',adaptiveReduced=false,passes=0,skipped=0,lastCost=0;
  const lastPosition=new V(1e3,1e3,1e3),lastRotation=new Q(),waterPlanePoint=new V(0,waterY+.006,0);
  // The sampled pose is separate from the last mirror capture. Comparing motion
  // to that old capture would prevent recapture forever after a long walk.
  const observedPosition=new V(),observedRotation=new Q();let hasPose=false,settleUntil=0;
  let movingMirrorSkips=0;
  function applyLOD(){
    const small=qualityMode==='low'||(qualityMode==='auto'&&adaptiveReduced),coarse=small||qualityMode==='auto';
    reflet.low.value=small?1:0;
    if(small){reflet.valid.value=0;reflet.mirror.value=neutral;}
    dirty=true;
    for(const m of lodMeshes){m.visible=m.userData.lod==='both'||(coarse?m.userData.lod==='low':m.userData.lod==='high');m.castShadow=!small&&m.userData.baseCast;}
    pebbles.geometry=coarse?pebbleLite:pebbleGeom;pebbles.count=small?Math.floor(allPebbles*.48):coarse?Math.floor(allPebbles*.72):allPebbles;
    setPlantQuality(small?'low':qualityMode);
  }
  function setQuality(q='auto'){qualityMode=q;adaptiveReduced=false;applyLOD();}
  function setAdaptiveLoad(value){const flag=!!value;if(adaptiveReduced===flag)return;adaptiveReduced=flag;applyLOD();}
  water.onBeforeRender=(renderer,scene,camera)=>{
    const quality=renderer.userData?.fxQuality||qualityMode,low=quality==='low'||(quality==='auto'&&(adaptiveReduced||Number(renderer.userData?.fxPerfScale??1)<.73));
    reflet.low.value=low?1:0;
    if(low){reflet.valid.value=0;reflet.mirror.value=neutral;skipped++;return;}
    if(renderer.userData?.fxProbe||!reflectOK||!camera.isPerspectiveCamera||camera.position.y<=waterY+.045)return;
    const now=nowSeconds(),flag=renderer.userData?.fxMoving;
    const changed=hasPose&&(observedPosition.distanceToSquared(camera.position)>.000025||1-Math.abs(observedRotation.dot(camera.quaternion))>.000002);
    observedPosition.copy(camera.position);observedRotation.copy(camera.quaternion);hasPose=true;
    // Without an engine motion flag (e.g. direct Three integration), detect an
    // actual pose change and wait for a short rest, not an entire permission tick.
    if(flag===true||changed)settleUntil=now+.24;
    const motion=flag===true||now<settleUntil;
    const dp=lastPosition.distanceToSquared(camera.position),dq=1-Math.abs(lastRotation.dot(camera.quaternion));
    const valid=hasMirror&&dp<9.&&dq<.15;
    reflet.valid.value=valid?1:0;reflet.mirror.value=valid?rt.texture:neutral;
    if(motion){skipped++;movingMirrorSkips++;return;}
    camera.getWorldDirection(dir);const cx=camera.position.x;
    if(cx>-5.42&&dir.x>-.15||cx<-19.15&&dir.x<.15||cx>1.0&&dir.x>-.59)return;
    const perf=Number(renderer.userData?.fxPerfScale??1);
    // Never issue a recursive scene draw on a navigation frame (all tiers).
    // At rest refresh for changed lighting/pose, or occasionally for moving
    // subjects. Waves, caustics and the analytic sky continue independently.
    const wait=quality==='auto'?2.1:1.35;
    if(now-last<wait||hasMirror&&!dirty&&dp<.004&&dq<.0001&&now-last<4.){skipped++;return;}
    if(!checkedRT){checkedRT=true;if(!renderer.extensions.has('EXT_color_buffer_float'))rt.texture.type=THREE.UnsignedByteType;}
    const size=quality==='ultra'?1024:quality==='high'?768:perf<.85?384:512;
    if(rt.width!==size){rt.setSize(size,Math.round(size*9/16));hasMirror=false;}
    last=now;dirty=false;lastPosition.copy(camera.position);lastRotation.copy(camera.quaternion);
    let target=renderer.getRenderTarget(),xr=renderer.xr.enabled,shadow=renderer.shadowMap.autoUpdate;
    const st=performance.now();
    try{
      camera.getWorldPosition(refCam.position);refCam.position.y=2*waterY-refCam.position.y;focus.copy(camera.position).add(dir);focus.y=2*waterY-focus.y;
      refCam.up.set(0,-1,0);refCam.lookAt(focus);refCam.near=camera.near;refCam.far=camera.far;refCam.projectionMatrix.copy(camera.projectionMatrix);refCam.updateMatrixWorld();
      reflectPlane.setFromNormalAndCoplanarPoint(U,waterPlanePoint).applyMatrix4(refCam.matrixWorldInverse);
      clip.set(reflectPlane.normal.x,reflectPlane.normal.y,reflectPlane.normal.z,reflectPlane.constant);
      const p=refCam.projectionMatrix.elements;q.set((Math.sign(clip.x)+p[8])/p[0],(Math.sign(clip.y)+p[9])/p[5],-1,(1+p[10])/p[14]);clip.multiplyScalar(2/clip.dot(q));p[2]=clip.x;p[6]=clip.y;p[10]=clip.z+1-.002;p[14]=clip.w;
      refCam.projectionMatrixInverse.copy(refCam.projectionMatrix).invert();reflectMatrix.copy(bias).multiply(refCam.projectionMatrix).multiply(refCam.matrixWorldInverse);
      water.visible=false;renderer.xr.enabled=false;renderer.shadowMap.autoUpdate=false;renderer.setRenderTarget(rt);renderer.state.buffers.depth.setMask(true);renderer.clear();renderer.render(scene,refCam);
      reflet.valid.value=1;reflet.mirror.value=rt.texture;hasMirror=true;passes++;
    }catch(err){reflectOK=false;reflet.valid.value=0;reflet.mirror.value=neutral;console.warn('拂雪 · 倒影已切换兼容模式。',err?.message);}
    finally{water.visible=true;renderer.xr.enabled=xr;renderer.shadowMap.autoUpdate=shadow;renderer.setRenderTarget(target);lastCost=performance.now()-st;}
  };
  let state={hour:10,weather:'clear',season:'spring'},lastSeason='',lastSnow=null,lastDay=-1,lastWeather='',wind=1;
  const seasons=['spring','summer','autumn','winter'],colorA=new C(),colorB=new C(),colorMix=new C();
  // Season colours are immutable per-species instance buffers generated once;
  // slider scrubbing never performs thousands of setColorAt allocations.
  const lowLeaf=new THREE.BufferGeometry();lowLeaf.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,-.25,.50,0,.25,.50,0,0,1,0],3));lowLeaf.setIndex([0,1,2,1,3,2]);lowLeaf.computeVertexNormals();
  const mediumLeaf=new THREE.BufferGeometry();mediumLeaf.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,-.27,.34,0,0,.39,.05,.27,.34,0,0,1,-.025],3));mediumLeaf.setIndex([0,1,2,0,2,3,1,4,2,2,4,3]);mediumLeaf.computeVertexNormals();
  function cacheColors(m,category){
    const spec=m.userData.spec,arr=[];
    for(let index=0;index<4;index++){
      let lo,hi;if(category==='bamboo'){lo=index===3?0x4c593c:0x53663c;hi=index===3?0x82906a:0x879550;}
      else if(index===0){lo=0x667f42;hi=0xaab46f;}else if(index===1){lo=0x405d36;hi=0x789452;}else{lo=0x92633e;hi=0xe0be69;}
      const buf=new Float32Array(spec.length*3);colorA.set(lo);colorB.set(hi);
      for(let i=0;i<spec.length;i++){const f=spec[i][3];colorMix.copy(colorA).lerp(colorB,f).multiplyScalar(.72+.27*f);const j=i*3;buf[j]=colorMix.r;buf[j+1]=colorMix.g;buf[j+2]=colorMix.b;}
      arr.push(new THREE.InstancedBufferAttribute(buf,3));
    }m.userData.colorCache=arr;m.userData.fullGeo=m.geometry;m.userData.fullCount=spec.length;delete m.userData.spec;
  }
  for(const {m,category} of plants)cacheColors(m,category);
  function setPlantQuality(q){
    const low=q==='low',medium=q==='auto';
    for(const {m} of plants){m.geometry=low?lowLeaf:medium?mediumLeaf:m.userData.fullGeo;m.count=Math.ceil(m.userData.fullCount*(low?.62:medium?.78:1));}
    for(const m of flowers){if(!m.userData.maxCount)m.userData.maxCount=m.count;m.geometry=low||medium?budLite:budGeo;m.count=Math.ceil(m.userData.maxCount*(low?.48:medium?.72:1));}
  }
  function setEnvironment(e={}){
    const prevHour=state.hour;Object.assign(state,e);const hour=Number.isFinite(+state.hour)?+state.hour:10,h=(24+hour%24)%24,sun=Math.max(0,Math.sin(Math.PI*(h-6)/12));
    const day=Number.isFinite(+state.light)?Math.max(.025,Math.min(1,+state.light)):.09+.91*Math.pow(sun,.53),weather={clear:0,cloudy:.43,rain:1,snow:.62,fog:.88}[state.weather]??0,index=Math.max(0,seasons.indexOf(state.season)),snowing=index===3||state.weather==='snow';
    if(Math.abs(day-lastDay)>.035||state.weather!==lastWeather||Math.abs(hour-prevHour)>.40){dirty=true;lastDay=day;lastWeather=state.weather;}
    reflet.day.value=day;reflet.weather.value=weather;reflet.season.value=index;causticDay.value=day;causticWeather.value=weather;wind=1+weather*.9;
    lamp.emissiveIntensity=.025+1.5*(Number.isFinite(+state.lampOn)?Math.max(0,Math.min(1,+state.lampOn)):Math.pow(1-sun,3));
    if(snowing!==lastSnow){lastSnow=snowing;for(const m of snowMeshes)m.visible=snowing;}
    if(lastSeason!==state.season){
      lastSeason=state.season;dirty=true;soil.color.set(index===3?0x9ea69e:index===2?0xab9e7e:index===1?0x859770:0x9ba489);
      for(const {m,category} of plants){m.visible=category==='bamboo'||(index!==3&&(category!=='plum'||index!==0));m.instanceColor=m.userData.colorCache[index];}
      for(const m of flowers)m.visible=index===0;
    }return {...state};
  }
  // The 36 m channel's bounding sphere reaches into the east study. Its actual
  // box does not. Reject the three layers together without splitting draw calls.
  // Only the water stack is gated here. Riverbank buildings, plants, lights and
  // shadow casters stay visible to every shadow/reflection camera independently.
  water.updateMatrix();water.geometry.computeBoundingBox();bedGeo.computeBoundingBox();pebbles.computeBoundingBox();
  const channelBox=water.geometry.boundingBox.clone().applyMatrix4(water.matrix).union(bedGeo.boundingBox).union(pebbles.boundingBox).expandByScalar(.05);
  const waterFrustum=new THREE.Frustum(),viewProjection=new THREE.Matrix4(),previousView=new THREE.Matrix4();
  let hasView=false;
  function update(dt=.016,camera){
    const t=nowSeconds()-timeOrigin;flowTime.value=t;leafTime.value=t*wind;
    if(!camera?.isPerspectiveCamera)return;
    camera.updateWorldMatrix(true,false);g.updateWorldMatrix(true,false);
    viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(g.matrixWorld);
    if(hasView&&previousView.equals(viewProjection))return;
    hasView=true;previousView.copy(viewProjection);
    waterFrustum.setFromProjectionMatrix(viewProjection,camera.coordinateSystem,camera.reversedDepth);
    const show=waterFrustum.intersectsBox(channelBox);
    water.visible=bed.visible=pebbles.visible=show;
  }
  function getDiagnostics(){return {flowMetresPerSecond:.374,phase:flowTime.value,bed:true,pebbles:pebbles.count,quality:qualityMode,adaptiveReduced,reflectionPasses:passes,skippedReflection:skipped,movingMirrorSkips,lastReflectionCPUms:Math.round(lastCost*10)/10,reflectionSize:[rt.width,rt.height],reflectionValid:!!reflet.valid.value};}
  setEnvironment();setQuality('auto');
  g.userData={setEnvironment,update,setQuality,setAdaptiveLoad,getDiagnostics,walkable:{nearBank:{x:[-5.42,-4.36],z:[-12,17.4],y:-.02},bridge:{x:[bx1,bx0],z:[bz-bb/2,bz+bb/2]},pavilions:[{x:-14.1,z:-5},{x:-20.7,z:7.9}],outerBank:{x:[-28.8,-19.15],z:[-12,17.4]},water:{y:waterY,x:[-19.15,-5.42],z:[-15.4,20.6]}},animation:'directional real-time transparent current and actual submerged bed'};
  return {group:g,setEnvironment,update,setQuality,setAdaptiveLoad,getDiagnostics,water,bed,pebbles};
}
