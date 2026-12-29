// 拂雪 · 一灯夜游。A real, local, inverse-square point source.
// No body/hand avatar and no universal screen tint or ambient substitute.
import * as THREE from 'three';
const clamp=THREE.MathUtils.clamp;
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const B=V(),Y=V(0,1,0);
const HOME=[8.86,.610,-1.31],REACH=2.35;
function lathe(profile,material,segments=72){const g=new THREE.LatheGeometry(profile.map(([x,y])=>new THREE.Vector2(x,y)),segments);return new THREE.Mesh(g,material);}
function radiance(r,g,b){return new THREE.Color().setRGB(r,g,b,THREE.LinearSRGBColorSpace);}
export function createCandle(scene,camera,renderer,{onChange=()=>{},home=HOME,canGround=()=>true,heightAt=()=>0}={}){
  const root=new THREE.Group();root.name='随身铜烛台';root.position.fromArray(home);root.userData.interact={type:'candle',id:'carried-candle',label:'随身烛台',description:'铜盏承蜡，烛焰可随身照亮夜路。轻点拿起或点熄；长按手中烛台准备放下。'};
  scene.add(root);
  const metal=new THREE.MeshStandardMaterial({color:0x8a6135,metalness:.68,roughness:.43});
  const patina=new THREE.MeshStandardMaterial({color:0x5c452d,metalness:.78,roughness:.51});
  const waxGlowCanvas=document.createElement('canvas');waxGlowCanvas.width=8;waxGlowCanvas.height=128;
  const waxGlowCtx=waxGlowCanvas.getContext('2d');
  if(waxGlowCtx){const g=waxGlowCtx.createLinearGradient(0,0,0,128);g.addColorStop(0,'rgb(240,172,92)');g.addColorStop(.17,'rgb(143,86,38)');g.addColorStop(.55,'rgb(49,26,10)');g.addColorStop(1,'rgb(14,7,3)');waxGlowCtx.fillStyle=g;waxGlowCtx.fillRect(0,0,8,128);}
  const waxGlow=new THREE.CanvasTexture(waxGlowCanvas);waxGlow.colorSpace=THREE.SRGBColorSpace;
  const wax=new THREE.MeshPhysicalMaterial({color:0xe8d4aa,roughness:.81,metalness:0,clearcoat:.11,clearcoatRoughness:.72,
    emissive:0xffbd7b,emissiveMap:waxGlow,emissiveIntensity:0});
  const dark=new THREE.MeshStandardMaterial({color:0x292017,roughness:.94});
  const materials=[metal,patina,wax,dark],geo=[];
  function add(m){geo.push(m.geometry);m.castShadow=true;m.receiveShadow=true;root.add(m);return m;}
  // Thin turned copper saucer, rounded bead, stepped foot and wax-catching cup.
  add(lathe([[0,0],[.036,0],[.051,.0025],[.064,.007],[.071,.011],[.075,.018],[.075,.023],[.071,.026],[.067,.025],[.065,.019],[.051,.015],[.032,.015],[0,.015]],metal));
  add(lathe([[.013,.015],[.023,.017],[.028,.024],[.022,.032],[.013,.038],[.0095,.052],[.013,.061],[.023,.069],[.029,.071],[.031,.076],[.028,.080],[.021,.08],[.018,.075],[.016,.073]],patina));
  // A small side loop is part of the actual portable holder, not a HUD symbol.
  const ring=new THREE.Mesh(new THREE.TorusGeometry(.028,.0044,12,48),metal);
  ring.rotation.x=Math.PI/2.9;ring.position.set(.073,.045,0);add(ring);
  const stem=add(lathe([[.013,.074],[.016,.077],[.017,.093],[.016,.145],[.0153,.199],[.0142,.247],[.0138,.266],[.0124,.273],[.0105,.275],[.0085,.271],[0,.270]],wax,64));
  for(let i=0;i<5;i++){
    const a=i*2.1,drip=new THREE.Mesh(new THREE.SphereGeometry(.0045,12,16),wax);drip.scale.set(.48,2.0+i*.6,.56);drip.position.set(Math.cos(a)*.0149,.251-i*.015,Math.sin(a)*.0149);add(drip);
  }
  const wickCurve=new THREE.QuadraticBezierCurve3(V(0,.271,0),V(.001,.280,0),V(.003,.284,0));
  add(new THREE.Mesh(new THREE.TubeGeometry(wickCurve,12,.0013,8,false),dark));
  const puddle=add(lathe([[0,.271],[.008,.271],[.010,.272],[.009,.273],[0,.272]],wax,40));
  // Nested, self-luminous flame volume: pale hot interior, translucent warm envelope,
  // a dim blue base at the wick. It renders linear values >1 in the HDR buffer.
  const flameRoot=new THREE.Group();flameRoot.position.set(.002,.280,0);root.add(flameRoot);
  const flameMat=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,side:THREE.DoubleSide,toneMapped:false,
    uniforms:{pulse:{value:1}},
    vertexShader:`varying vec3 loc;varying vec3 normalView;varying vec3 viewPos;
      void main(){loc=position;vec4 p=modelViewMatrix*vec4(position,1.);viewPos=p.xyz;normalView=normalize(normalMatrix*normal);gl_Position=projectionMatrix*p;}`,
    fragmentShader:`uniform float pulse;varying vec3 loc;varying vec3 normalView;varying vec3 viewPos;
      void main(){
        float h=clamp(loc.y/.055,0.,1.),f=abs(dot(normalize(normalView),normalize(-viewPos)));
        vec3 amber=vec3(5.2,.71,.045),core=vec3(13.0,7.9,2.7),blue=vec3(.16,.31,.80);
        vec3 c=mix(amber,core,smoothstep(.09,.38,h)*(1.-smoothstep(.68,1.,h))*(.48+.52*f));
        c=mix(blue,c,smoothstep(.015,.15,h));
        float a=(.34+.60*f)*smoothstep(.0,.08,h)*(1.-smoothstep(.76,1.,h));
        gl_FragColor=vec4(c*pulse,a);
        #include <colorspace_fragment>
      }`,
  });
  materials.push(flameMat);
  const flame=lathe([[0,0],[.0045,.003],[.008,.011],[.0102,.019],[.0092,.029],[.0064,.038],[.0033,.047],[0,.055]],flameMat,42);
  geo.push(flame.geometry);flame.castShadow=false;flame.receiveShadow=false;flameRoot.add(flame);
  const emberMat=new THREE.MeshBasicMaterial({color:radiance(2.6,.44,.07),toneMapped:false});
  materials.push(emberMat);const ember=new THREE.Mesh(new THREE.SphereGeometry(.0022,12,10),emberMat);geo.push(ember.geometry);
  ember.position.set(.003,.282,0);root.add(ember);
  // Roughly 1.35 candela, warm near ~1900–2100 K after exposure/white balance.
  // Three PointLight intensity is candela; decay 2 is the inverse-square law.
  const light=new THREE.PointLight(0xffb774,0,7.2,2);
  light.name='单烛 · 局部物理光';light.position.set(0,.305,0);root.add(light);
  light.castShadow=false;light.visible=true;light.shadow.autoUpdate=false;
  light.shadow.mapSize.set(512,512);light.shadow.camera.near=.025;light.shadow.camera.far=7.2;
  light.shadow.camera.updateProjectionMatrix();light.shadow.normalBias=.0024;light.shadow.bias=-.00021;light.shadow.radius=1.3;
  let held=false,lit=false,placing=false,touched=false,night=false,quality='auto',coarse=false,elapsed=0,lastShadow=-1000,needsShadow=true;
  let boxes=[],prev=V(Infinity,Infinity,Infinity),lastLight=V(),heldPos=V(),heldInitialized=false;
  const viewRay=new THREE.Raycaster(),ndc=new THREE.Vector2();
  function state(){
    return {held,carried:held,lit,placing,touched,position:root.position.toArray(),distance:root.position.distanceTo(camera.position),
      intensity:light.intensity,castsShadow:light.castShadow&&lit,shadowSize:light.shadow.mapSize.x,
      home:[...home]};
  }
  const emit=()=>{onChange(state());return state();};
  function mark(){if(!light.castShadow)return;needsShadow=true;light.shadow.needsUpdate=true;renderer.shadowMap.needsUpdate=true;}
  function setLit(value,{manual=true}={}){
    if(manual)touched=true;lit=!!value;flameRoot.visible=lit;ember.visible=lit;light.visible=true;light.castShadow=lit&&(quality==='high'||quality==='ultra');
    light.intensity=lit?1.35:0;wax.emissiveIntensity=lit?.27:0;
    if(lit)mark();else{light.shadow.needsUpdate=false;needsShadow=false;}
    return emit();
  }
  function setNight(active){
    const was=night;night=!!active;
    // Once the owner has lit/extinguished it, automatic time changes respect that choice.
    if(night&&!was&&!touched)setLit(true,{manual:false});
    else if(!night&&was&&!touched)setLit(false,{manual:false});
  }
  function setQuality(q,isCoarse=false){
    coarse=!!isCoarse;quality=q;light.castShadow=lit&&(quality==='high'||quality==='ultra');
    if(!light.castShadow){light.shadow.map?.dispose();light.shadow.map=null;light.shadow.needsUpdate=false;needsShadow=false;}
    const size=quality==='ultra'?(coarse?640:896):quality==='high'?512:quality==='low'?256:384;
    if(light.shadow.mapSize.x!==size){light.shadow.map?.dispose();light.shadow.map=null;light.shadow.mapSize.set(size,size);}if(light.castShadow)mark();
  }
  function setOccluders(list=[]){boxes=list.filter(b=>b?.min&&b?.max).map(b=>new THREE.Box3(V(b.min.x,b.min.y,b.min.z),V(b.max.x,b.max.y,b.max.z)));}
  function canReach(){return held||root.position.distanceTo(camera.position)<=REACH;}
  function pick(){
    if(held)return state();if(!canReach())return null;
    held=true;placing=false;heldInitialized=false;root.userData.interact.label='手中铜烛台';mark();return emit();
  }
  function beginPlacement(){if(!held)return null;placing=true;root.userData.interact.label='请选择平稳的落点';return emit();}
  function cancelPlacement(){if(!placing)return state();placing=false;root.userData.interact.label='手中铜烛台';return emit();}
  function placeAt(point,verified=false){
    let q=point?.isVector3?point.clone():Array.isArray(point)?V(...point):V(point?.x,point?.y,point?.z);
    if(!held||!Number.isFinite(q.x)||!Number.isFinite(q.y)||!Number.isFinite(q.z)||q.distanceTo(camera.position)>REACH+.25)return false;
    if(!verified){
      if(!canGround(q.x,q.z,q.y))return false;
      scene.updateMatrixWorld(true);const supportRay=new THREE.Raycaster(q.clone().addScaledVector(Y,.065),V(0,-1,0),0,.13);
      const candidates=[];scene.traverseVisible(o=>{if(!o.isMesh||o.userData.ignorePick||o.userData.pickThrough)return;for(let a=o;a;a=a.parent)if(a===root)return;candidates.push(o);});
      const h=supportRay.intersectObjects(candidates,false)[0];
      if(!h?.face||h.face.normal.clone().applyMatrix3(new THREE.Matrix3().getNormalMatrix(h.object.matrixWorld)).normalize().y<.77)return false;
      q=h.point.clone().addScaledVector(Y,.0025);
    }
    held=false;placing=false;heldInitialized=false;root.position.copy(q);root.rotation.set(0,0,0);root.userData.interact.label='随身烛台';mark();emit();return true;
  }
  function supportAt(x,y){
    const r=renderer.domElement.getBoundingClientRect();if(!r.width||!r.height)return null;
    ndc.set((x-r.left)/r.width*2-1,-(y-r.top)/r.height*2+1);camera.updateMatrixWorld(true);
    viewRay.setFromCamera(ndc,camera);viewRay.near=.12;viewRay.far=REACH+.25;
    const list=[],box=new THREE.Box3(),hitPoint=V();scene.traverseVisible(o=>{
      if(!o.isMesh||o.userData.ignorePick||o.userData.pickThrough)return;
      for(let p=o;p;p=p.parent)if(p===root)return;
      if(o.material?.transparent&&o.material?.opacity<.65)return;
      if(o.isInstancedMesh){if(!o.boundingBox)o.computeBoundingBox();if(o.boundingBox)box.copy(o.boundingBox).applyMatrix4(o.matrixWorld);else{list.push(o);return;}}
      else{if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();if(!o.geometry.boundingBox){list.push(o);return;}box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);}
      if(box.distanceToPoint(viewRay.ray.origin)>viewRay.far)return;
      if(viewRay.ray.intersectBox(box,hitPoint)&&hitPoint.distanceTo(viewRay.ray.origin)<=viewRay.far)list.push(o);
    });
    const hits=viewRay.intersectObjects(list,false),nm=new THREE.Matrix3(),normal=V();
    for(const hit of hits){
      if(!hit.face)continue;nm.getNormalMatrix(hit.object.matrixWorld);normal.copy(hit.face.normal).applyMatrix3(nm).normalize();
      // Surface must be a top-facing real 3D support, not a picture, wall or water.
      if(normal.y<.77||!canGround(hit.point.x,hit.point.z,hit.point.y))return null;
      return hit.point.clone().addScaledVector(Y,.0025);
    }
    return null;
  }
  function placeFromRay(x,y,explicit=false){
    if(!held||(!placing&&!explicit))return false;const p=supportAt(x,y);return p?placeAt(p,true):false;
  }
  function tryPlaceFurniture(x,y){
    if(!held||placing)return false;const p=supportAt(x,y);
    if(!p)return false;
    const y0=heightAt(p.x,p.z);
    // Single-tap table/bench/shelf is natural; a ground tap stays free to navigate.
    return Number.isFinite(y0)&&p.y-y0>=.24?placeAt(p,true):false;
  }
  function centerPlace(){
    const r=renderer.domElement.getBoundingClientRect();if(!held)return null;
    if(placeFromRay(r.left+r.width*.5,r.top+r.height*.57,true))return state();
    return beginPlacement();
  }
  function interact(long=false){
    if(held){if(long)return beginPlacement();if(placing)return cancelPlacement();return setLit(!lit);}
    if(long&&canReach())return setLit(!lit);
    return pick();
  }
  function carry(dt){
    camera.updateMatrixWorld(true);
    const q=V(.26,-.30,-.68).applyQuaternion(camera.quaternion).add(camera.position);
    // A ray against nearby solid boxes limits the outward reach at walls or a table.
    // The candle itself never passes through a jamb during close-up exploration.
    const a=V(.13,-.24,-.15).applyQuaternion(camera.quaternion).add(camera.position),direction=q.clone().sub(a),len=direction.length();
    if(len>.001){
      const ray=new THREE.Ray(a,direction.clone().multiplyScalar(1/len)),hit=V();
      let max=len;
      for(const original of boxes){
        if(original.max.x<Math.min(a.x,q.x)-.08||original.min.x>Math.max(a.x,q.x)+.08||original.max.z<Math.min(a.z,q.z)-.08||original.min.z>Math.max(a.z,q.z)+.08||original.max.y<Math.min(a.y,q.y)-.04||original.min.y>Math.max(a.y,q.y)+.04||original.containsPoint(a))continue;
        const d=ray.intersectBox(original,hit);if(d)max=Math.min(max,Math.max(.10,hit.distanceTo(a)-.078));
      }
      q.copy(a).addScaledVector(direction,max/len);
    }
    if(!heldInitialized){heldPos.copy(q);heldInitialized=true;}
    else heldPos.lerp(q,1-Math.exp(-22*dt));
    root.position.copy(heldPos);root.rotation.set(0,camera.rotation.y*.16,0);
  }
  function update(dt){
    dt=clamp(Number(dt)||.016,0,.16);elapsed+=dt;
    if(held)carry(dt);
    if(!lit)return;
    // Quiet aperiodic-looking smooth movement, no strobing or artificial flashes.
    const f=1+.023*Math.sin(elapsed*8.9)+.019*Math.sin(elapsed*13.2+1.3)+.012*Math.sin(elapsed*19.7+.7);
    light.intensity=1.35*f;wax.emissiveIntensity=.27*f;
    flameMat.uniforms.pulse.value=1+(f-1)*1.4;
    flameRoot.rotation.z=.075*Math.sin(elapsed*7.2)+.04*Math.sin(elapsed*11.7+1.1);
    flameRoot.rotation.x=.052*Math.sin(elapsed*6.1+.6);
    flame.scale.set(1+.035*Math.sin(elapsed*9.2),f,1+.026*Math.sin(elapsed*11.1));
    light.getWorldPosition(lastLight);
    const interval=renderer.userData?.fxMoving?(quality==='ultra'?.35:.48):(quality==='ultra'?.20:.28);
    if(light.castShadow&&(needsShadow||elapsed-lastShadow>interval&&prev.distanceToSquared(lastLight)>.045*.045)){
      prev.copy(lastLight);lastShadow=elapsed;needsShadow=false;light.shadow.needsUpdate=true;renderer.shadowMap.needsUpdate=true;
    }
  }
  function reset(){held=false;placing=false;touched=false;heldInitialized=false;root.position.fromArray(home);root.rotation.set(0,0,0);setLit(night,{manual:false});return emit();}
  function dispose(){scene.remove(root);light.shadow.map?.dispose();for(const g of geo)g.dispose();for(const m of materials)m.dispose();waxGlow.dispose();}
  setLit(false,{manual:false});setQuality('auto');
  return {root,light,getState:state,setLit,toggle:()=>setLit(!lit),setNight,setQuality,setOccluders,
    canReach,pick,interact,beginPlacement,cancelPlacement,placeAt,placeFromRay,tryPlaceFurniture,centerPlace,invalidate:mark,update,reset,dispose};
}
