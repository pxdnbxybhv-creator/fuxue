// 拂雪 V3 · 江南四时，a quiet first-person camera across the estate.
// Scene coordinates and all velocities are in metres and seconds.
import * as THREE from 'three';
import { createPaintClock, createScaleGovernor, MOTION_HZ } from './frame-pacing.js?v=5';
import { createWorldNavigation } from './world-navigation.js?v=5';
import { createSkyEnvironment } from './sky-environment.js?v=5';
import { createCandle } from './candle.js?v=5';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const EYE = 1.58, BODY = .19, STEP=1/60;
const roomBounds={minX:-4.18,maxX:4.18,minZ:-2.98,maxZ:2.98};
const damp=(x,y,k,dt)=>x+(y-x)*(1-Math.exp(-k*dt));
const ORIGIN = [0, EYE, 2.25], SUBJECT = [0, 1.15, -1.10];
const fullscreenVertex = `
varying vec2 tex;
void main() {
  tex = position.xy * .5 + .5;
  gl_Position = vec4(position.xy,0.,1.);
}`;
// Open-domain linear scene data stays in RGBA16F until this last display pass.
// The transfer below uses an encoded 4x reference-white range only as a bridge
// between GL and WebGPU. No CPU frame readback, no wide-gamut-as-HDR shortcut.
const displayFragment = `
precision highp float;
uniform sampler2D image; uniform sampler2D eyeDepth; uniform vec2 invProjection; uniform vec2 clipRange; uniform vec2 texelSize; uniform float aaStrength; uniform float contact; uniform float contactSamples; uniform float hdrBridge; uniform float sceneExposure;
varying vec2 tex;
vec3 srgb(vec3 c) {
  return mix(12.92*c, 1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(vec3(.0031308),c));
}
// A metric, fixed-radius contact term: unlike a vignette or depth-edge filter,
// front-facing planar surfaces stay unchanged. Eight stable local depth taps.
vec3 pointAt(vec2 uv) {
  float z=texture2D(eyeDepth,uv).r;
  float d=clipRange.x*clipRange.y/(clipRange.y-(clipRange.y-clipRange.x)*z);
  return vec3((uv*2.-1.)*invProjection*d,-d);
}
float localContact() {
  if(contact<.01)return 1.;
  vec3 p=pointAt(tex),nx=dFdx(p),ny=dFdy(p);
  // A depth discontinuity is a silhouette, not a planar contact normal. Suppress
  // the unstable derivative there rather than painting a false dark/white outline.
  if(max(length(nx),length(ny))>max(.082,-p.z*.035))return 1.;
  vec3 n=cross(nx,ny);n*=inversesqrt(max(1.e-16,dot(n,n)));
  float occ=0.;
  for(int i=0;i<16;i++){
    float t=float(i); if(t>=contactSamples)break;
    float a=t*2.39996+.74;
    float radius=.023+t*.145/max(7.,contactSamples-1.);
    vec2 shift=vec2(cos(a),sin(a))*radius/(invProjection*(-2.*p.z));
    vec3 v=pointAt(clamp(tex+shift,vec2(.001),vec2(.999)))-p;
    float dist=length(v);
    float horizon=dot(v,n)/max(dist,.0001);
    occ+=smoothstep(.10,.72,horizon)*(1.-smoothstep(.065,.24,dist));
  }
  return 1.-min(.33,occ*.64/contactSamples)*contact;
}
float edgeLuma(vec3 c){
  c=max(c*sceneExposure,0.);
  vec3 f=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);
  return sqrt(dot(f,vec3(.2126,.7152,.0722)));
}
// A spatial, contrast gated diagonal resolve after MSAA; only strong staircase
// edges are filtered along their tangent. It doesn't blur flat textures, UI,
// or history across frames, and preserves linear radiance until display mapping.
vec3 resolveEdges(vec2 uv){
  vec3 m=texture2D(image,uv).rgb;
  if(aaStrength<.02)return m;
  vec3 a=texture2D(image,uv+texelSize*vec2(-1.,1.)).rgb,b=texture2D(image,uv+texelSize).rgb;
  vec3 c=texture2D(image,uv-texelSize).rgb,d=texture2D(image,uv+texelSize*vec2(1.,-1.)).rgb;
  float lm=edgeLuma(m),la=edgeLuma(a),lb=edgeLuma(b),lc=edgeLuma(c),ld=edgeLuma(d);
  float lo=min(lm,min(min(la,lb),min(lc,ld))),hi=max(lm,max(max(la,lb),max(lc,ld))),contrast=hi-lo;
  if(contrast<max(.058,hi*.148))return m;
  vec2 dir=vec2(-((la+lb)-(lc+ld)),(la+lc)-(lb+ld));
  float mag=max(max(abs(dir.x),abs(dir.y)),.001);
  if(mag<.018)return m;
  dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+max(.012,(la+lb+lc+ld)*.022)),vec2(-3.25),vec2(3.25))*texelSize;
  vec3 inner=.5*(texture2D(image,uv+dir*.26).rgb+texture2D(image,uv-dir*.26).rgb);
  vec3 outer=inner*.62+.19*(texture2D(image,uv+dir*.60).rgb+texture2D(image,uv-dir*.60).rgb);
  float l=edgeLuma(outer);
  vec3 resolved=(l<lo||l>hi)?inner:outer;
  float weight=aaStrength*smoothstep(max(.058,hi*.148),max(.20,hi*.30),contrast);
  return mix(m,resolved,weight);
}
void main(){
  vec3 c = max(resolveEdges(tex) * sceneExposure * localContact(), 0.);
  // Filmic shoulder, with a little of the broad window highlights retained for EDR.
  vec3 film = clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);
  vec3 h = max(c-vec3(1.0),0.);
  vec3 extended = film + 3.*h/(h+vec3(4.));
  if (hdrBridge > .5) gl_FragColor = vec4(srgb(extended*.25),1.);
  else gl_FragColor = vec4(srgb(film),1.);
}`;
const hdrShader = `
@group(0) @binding(0) var frame: texture_2d<f32>;
@vertex fn vert(@builtin(vertex_index) i:u32)->@builtin(position) vec4<f32>{
 let p = array<vec2<f32>,3>(vec2f(-1.,-1.),vec2f(3.,-1.),vec2f(-1.,3.));
 return vec4f(p[i],0.,1.);
}
fn eotf(x:vec3f)->vec3f{
 return select(x/12.92,pow((x+vec3f(.055))/1.055,vec3f(2.4)),x>vec3f(.04045));
}
fn oetf(x:vec3f)->vec3f{
 return select(12.92*x,1.055*pow(x,vec3f(1./2.4))-vec3f(.055),x>vec3f(.0031308));
}
@fragment fn frag(@builtin(position) p:vec4f)->@location(0) vec4f{
 let c = eotf(textureLoad(frame,vec2i(p.xy),0).rgb)*4.;
 return vec4f(oetf(c),1.);
}`;

const vec = (v, fallback) => v?.isVector3 ? v.clone() :
 Array.isArray(v) && v.length>=3 && v.slice(0,3).every(Number.isFinite) ? new THREE.Vector3(...v) : new THREE.Vector3(...fallback);

// Indoor irradiance is prefiltered offline alongside the CC0 sky probes.
// Neither shader convolution nor a cube camera is instantiated on the device.
// Three's shader loops count *visible* lights even at intensity zero. Keep stable
// numbers of actual nearby sources, copying physical candela, direction and decay.
// No full-city lighting loop or shader recompile just because a time slider moved.
function createLightBudget(scene){
  const root=new THREE.Group();root.name='附近光源 · 固定着色预算';scene.add(root);
  const pointSlots=[],spotSlots=[],sources=[],p=[],s=[];let profile='',stamp=-Infinity,pointCount=0,spotCount=0,assignments=0,lampDirty=false;
  const byScore=(a,b)=>b.score-a.score;
  const cameraP=new THREE.Vector3(),eyeLast=new THREE.Vector3(Infinity,Infinity,Infinity);
  for(let i=0;i<8;i++){
    const l=new THREE.PointLight(0xffffff,0,1,2);l.userData.fxSlot=true;l.visible=false;root.add(l);pointSlots.push(l);
  }
  for(let i=0;i<5;i++){
    const l=new THREE.SpotLight(0xffffff,0,1,.8,1,2);l.userData.fxSlot=true;l.visible=false;root.add(l,l.target);spotSlots.push(l);
  }
  function refresh(){
    // Restore previous logical visibility only while scanning; module states still
    // own source intensities. The carried candle is a dedicated real source.
    for(const o of sources)o.light.visible=o.original;
    // getWorldPosition resolves each fixture's ancestor chain. Updating every
    // prop and descendant of the entire estate here is unnecessary.
    sources.length=0;
    scene.traverse(o=>{
      if((!o.isPointLight&&!o.isSpotLight)||o.userData.fxSlot||o.name?.includes('单烛'))return;
      const position=new THREE.Vector3(),target=new THREE.Vector3();o.getWorldPosition(position);if(o.isSpotLight)o.target.getWorldPosition(target);
      sources.push({light:o,original:o.visible,position,target,score:0});o.visible=false;
    });
    stamp=-Infinity;
  }
  function setQuality(q){
    profile=q;const counts={low:[2,2],auto:[3,3],high:[5,4],ultra:[8,5]}[q]||[3,3];
    pointCount=counts[0];spotCount=counts[1];
    pointSlots.forEach((x,i)=>x.visible=i<pointCount);spotSlots.forEach((x,i)=>x.visible=i<spotCount);
    stamp=-Infinity;
  }
  function update(camera,zoneAt,force=false){
    const now=performance.now();cameraP.copy(camera.position);
    const distance=eyeLast.distanceToSquared(cameraP),age=now-stamp;
    // World-space fixtures are independent of the viewer's yaw. While turning
    // in place only poll infrequently for externally animated lamps; meaningful
    // scene, quality and cooking changes request a fresh assignment explicitly.
    if(!force&&distance<4&&(age<150||(distance<.30*.30&&!lampDirty&&age<850)))return;
    assignments++;lampDirty=false;stamp=now;eyeLast.copy(cameraP);const zone=zoneAt(cameraP.x,cameraP.z);
    p.length=s.length=0;
    for(const o of sources){
      const l=o.light;if(l.intensity<.0003)continue;
      // Logical sources may be grouped under an invisible, culled outbuilding.
      let parent=l.parent,ok=true;while(parent){if(parent.visible===false){ok=false;break;}parent=parent.parent;}if(!ok)continue;
      l.getWorldPosition(o.position);if(l.isSpotLight)l.target.getWorldPosition(o.target);
      const d=o.position.distanceToSquared(cameraP),range=l.distance||13;
      if(d>(range+4)**2)continue;
      const same=zoneAt(o.position.x,o.position.z)===zone;
      o.score=l.intensity/(d+.45)*(same?1:.22);
      (l.isSpotLight?s:p).push(o);
    }
    p.sort(byScore);s.sort(byScore);
    function copy(list,slots,count){
      for(let i=0;i<count;i++){
        const slot=slots[i],o=list[i];if(!o){slot.intensity=0;continue;}
        const l=o.light;slot.position.copy(o.position);slot.color.copy(l.color);slot.intensity=l.intensity;slot.decay=l.decay;slot.distance=l.distance;
        if(slot.isSpotLight){slot.angle=l.angle;slot.penumbra=l.penumbra;slot.target.position.copy(o.target);}
      }
    }
    copy(p,pointSlots,pointCount);copy(s,spotSlots,spotCount);
  }
  function dispose(){root.removeFromParent();for(const o of sources)o.light.visible=o.original;sources.length=0;}
  return {refresh,setQuality,update,markChanged:()=>{lampDirty=true;},dispose,diagnostics:()=>({logical:sources.length,pointSlots:pointCount,spotSlots:spotCount,profile,assignments})};
}

function makeLights(scene, renderer, coarse) {
  // Overcast sky is the broad fill. A lower winter sun makes the primary cast shadows.
  const sky=new THREE.HemisphereLight(0xe9eef1,0x8e725b,.86);
  const sun=new THREE.DirectionalLight(0xffead1,2.25);
  sun.position.set(-7.1,3.65,.85); sun.target.position.set(.10,.75,-.86);
  sun.castShadow=true;sun.shadow.autoUpdate=false;sun.shadow.needsUpdate=true; sun.shadow.mapSize.set(coarse?1024:1536,coarse?1024:1536);
  Object.assign(sun.shadow.camera,{left:-5.1,right:5.1,top:4.5,bottom:-4.3,near:.1,far:19});
  sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias=.0055; sun.shadow.bias=-.000075; sun.shadow.radius=1.8;
  // Translucent paper produces a broad local fill that falls away into the shelves.
  // Two lights outside the walls approximate its elongated opening, without extra shadow maps.
  // Diffuse skylight is local to the actual openings, not a full-room brightening.
  const aperture=(color,p,t,power,dist)=>{
    const l=new THREE.SpotLight(color,power,dist,Math.PI*.405,1,2);l.position.set(...p);l.target.position.set(...t);scene.add(l.target);return l;
  };
  // Broad, inward-only diffuse sky transmission. The source is on the room side
  // of the window and never throws a false orange bulb highlight back at the sash.
  const wallBounce=aperture(0xfff0df,[-4.13,1.92,1.15],[-.55,.92,1.0],2.7,6.4);
  const upperBounce=aperture(0xeaf2ff,[-4.12,2.08,-1.45],[-.55,1.0,-1.20],2.5,6.4);
  const bedroomBounce=aperture(0xf4eee2,[6.90,1.75,1.30],[6.85,.84,-1.20],2.3,5.0);
  const eastBounce=aperture(0xeaf2ff,[9.22,1.72,.24],[6.8,.9,.10],1.8,4.6);
  const kitchenBounce=aperture(0xf2f4e8,[5.40,1.75,5.80],[7.65,.84,5.80],1.7,4.8);
  const ceilingBounce=new THREE.DirectionalLight(0xc7d8e5,.27);
  ceilingBounce.position.set(2.1,2.80,-.6); ceilingBounce.target.position.set(.2,.8,.4);
  scene.add(sky,sun,sun.target,wallBounce,upperBounce,bedroomBounce,eastBounce,kitchenBounce,ceilingBounce,ceilingBounce.target);
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false; renderer.shadowMap.needsUpdate=true;
  const lamps=new THREE.Group();lamps.name='庄园灯火';
  const nightFill=new THREE.HemisphereLight(0x9eb3cf,0x32271a,0);
  const wick=(x,y,z,c)=>{const l=new THREE.PointLight(c,0,7.5,2);l.position.set(x,y,z);lamps.add(l);return l;};
  const wallLampA=wick(-.42,2.44,2.87,0xffc186),wallLampB=wick(-3.18,2.44,2.87,0xffc186);
  // Coordinates correspond to the paper shade on the study table (if present).
  const deskLamp=wick(-1.07,1.072,-.965,0xffd39e),artLamp=wick(4.006,.955,1.37,0xffc98b);
  const readLamp=wick(6.31,1.015,1.10,0xffb774);
  const stoveLamp=wick(7.71,.29,5.15,0xff9939);stoveLamp.distance=2.2;
  const moon=new THREE.DirectionalLight(0xb5c8ed,0);moon.position.set(-18,25,12);scene.add(moon);
  scene.add(lamps,nightFill);
  return {sun,sky,wallBounce,upperBounce,bedroomBounce,eastBounce,kitchenBounce,ceilingBounce,nightFill,wallLampA,wallLampB,deskLamp,artLamp,readLamp,stoveLamp,moon};
}

// Hour angle/season approximate a latitude of 31° N. Windows face west (-X).
// Morning sun does not unrealistically pass through the opposite solid wall.
const SEASON={spring:{declination:8,temperature:0xeff2f3},summer:{declination:22,temperature:0xf9f7e7},
  autumn:{declination:-4,temperature:0xf7e8d7},winter:{declination:-21,temperature:0xf0f5ff}};
const WEATHERS=['clear','cloudy','rain','snow','fog'];
function solarClock(hour,season){
  const phi=31*Math.PI/180,dec=SEASON[season].declination*Math.PI/180,H=(hour-12)*Math.PI/12;
  return {west:Math.cos(dec)*Math.sin(H),up:Math.sin(phi)*Math.sin(dec)+Math.cos(phi)*Math.cos(dec)*Math.cos(H),
    south:Math.sin(phi)*Math.cos(dec)*Math.cos(H)-Math.cos(phi)*Math.sin(dec)};
}

function buildPrecipitation(scene,coarse){
  const limit=coarse?1450:2200,positions=new Float32Array(limit*6),flakes=new Float32Array(limit*3);
  const particles=Array.from({length:limit},(_,i)=>({x:-4.86-Math.random()*13,y:Math.random()*5.65-.4,z:Math.random()*18-9,p:Math.random()*7,s:.8+Math.random()*.5}));
  const rainGeo=new THREE.BufferGeometry();rainGeo.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));
  const rainMat=new THREE.LineBasicMaterial({color:0xbed2df,transparent:true,opacity:.31,depthWrite:false});
  const rain=new THREE.LineSegments(rainGeo,rainMat);rain.frustumCulled=false;rain.visible=false;rain.renderOrder=2;
  const c=document.createElement('canvas');c.width=c.height=32;const ctx=c.getContext('2d');
  if(ctx){const a=ctx.createRadialGradient(16,16,0,16,16,15.8);a.addColorStop(0,'rgba(255,255,255,.95)');a.addColorStop(.45,'rgba(255,255,255,.83)');a.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=a;ctx.fillRect(0,0,32,32);}
  const dust=new THREE.CanvasTexture(c);
  const snowGeo=new THREE.BufferGeometry();snowGeo.setAttribute('position',new THREE.BufferAttribute(flakes,3).setUsage(THREE.DynamicDrawUsage));
  const snowMat=new THREE.PointsMaterial({color:0xfcf7f0,map:dust,size:.045,transparent:true,opacity:.88,alphaTest:.04,depthWrite:false,sizeAttenuation:true});
  const snow=new THREE.Points(snowGeo,snowMat);snow.visible=false;snow.frustumCulled=false;snow.renderOrder=3;
  scene.add(rain,snow);
  let t=0,initialized=false;let shelter=(x,z)=>x>-4.4&&x<4.4&&z>-3.2&&z<3.2;
  let terrain=()=>NaN;
  function setWorld(spec){
    if(typeof spec?.isSheltered==='function')shelter=spec.isSheltered;
    else shelter=(x,z)=>(x>-4.4&&x<4.4&&z>-3.2&&z<3.2)||(x>4.4&&x<9.4&&z>-3.2&&z<1.5)||(x>5.4&&x<9&&z>4.0&&z<7.65);
    if(typeof spec?.heightAt==='function')terrain=spec.heightAt;
  }
  function update(dt,env,high,enabled,eye){
    rain.visible=env.weather==='rain';snow.visible=env.weather==='snow';
    if(!rain.visible&&!snow.visible)return;
    t+=dt;
    const count=enabled?(high?limit:Math.floor(limit*.70)):Math.floor(limit*.37);
    rainGeo.setDrawRange(0,count*2);snowGeo.setDrawRange(0,count);
    const dim=.42+.58*env.light;
    rainMat.opacity=.45*dim;rainMat.color.set(env.light>.35?0x93a9b9:0xd2e1ee);snowMat.opacity=.89*dim;
    const cx=eye?.x||0,cz=eye?.z||0,r=high?12:10;
    const respawn=(p,initial=false)=>{
      p.x=cx+(Math.random()*2-1)*r;p.z=cz+(Math.random()*2-1)*r;
      const h=terrain(p.x,p.z),base=Number.isFinite(h)?h:-.6;
      p.y=base+(initial?Math.random()*6:.85*Math.random()+5.3);
      if(shelter(p.x,p.z)&&p.y<3.7)p.y=4.0+Math.random()*2.1;
    };
    if(!initialized){for(const p of particles)respawn(p,true);initialized=true;}
    for(let i=0;i<count;i++){
      const p=particles[i];
      p.y-=dt*(rain.visible?7.2: .65)*p.s;
      p.x+=dt*(rain.visible?.68:.27+.14*Math.sin(t+p.p));
      p.z+=dt*(rain.visible?.33:.14*Math.cos(t*.8+p.p));
      const surf=terrain(p.x,p.z),minimum=Number.isFinite(surf)?surf:-.6;
      if(p.y<minimum||Math.abs(p.x-cx)>r+1||Math.abs(p.z-cz)>r+1||(shelter(p.x,p.z)&&p.y<3.65))respawn(p);
      if(rain.visible){
        const j=i*6,len=.16*p.s;
        positions[j]=p.x;positions[j+1]=p.y;positions[j+2]=p.z;
        positions[j+3]=p.x-.014;positions[j+4]=p.y+len;positions[j+5]=p.z-.007;
      }else{
        const j=i*3;flakes[j]=p.x;flakes[j+1]=p.y;flakes[j+2]=p.z;
      }
    }
    if(rain.visible)rainGeo.attributes.position.needsUpdate=true;
    else snowGeo.attributes.position.needsUpdate=true;
  }
  return {update,setWorld,dispose:()=>{scene.remove(rain,snow);rainGeo.dispose();snowGeo.dispose();rainMat.dispose();snowMat.dispose();dust.dispose();}};
}

function makeElement(tag,cls,attrs={}) {
  const el=document.createElement(tag);el.className=cls;
  for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);
  return el;
}

export function createEngine({container,onInteract,onPick,onStatus,colliders=[],exposure=.90}={}) {
  if(!container)throw new TypeError('《拂雪》缺少画面容器');
  const coarse=matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints>1;
  const hdrScreen=matchMedia('(dynamic-range: high)');
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  const parent=container; parent.classList.add('fx-engine');
  const glCanvas=makeElement('canvas','fx-world',{tabindex:'0','aria-label':'拂雪三维书房。拖动环顾，WASD 行走；对准书籍后可按 E 取阅。'});
  parent.append(glCanvas);
  let renderer;
  try {
    renderer=new THREE.WebGLRenderer({canvas:glCanvas,alpha:false,antialias:false,depth:true,stencil:false,
      powerPreference:'high-performance',preserveDrawingBuffer:false});
  }catch(e){glCanvas.remove(); throw new Error('无法建立 WebGL2 场景。请开启浏览器硬件加速，或尝试新版 Safari / Chrome。',{cause:e});}
  const gl=renderer.getContext();renderer.outputColorSpace=THREE.SRGBColorSpace;
  let softwareGPU=false,reportedGPU=false;
  try{
    const debug=gl.getExtension('WEBGL_debug_renderer_info');const label=debug&&gl.getParameter(debug.UNMASKED_RENDERER_WEBGL);
    if(label){reportedGPU=true;softwareGPU=/swiftshader|llvmpipe|softpipe|software|basic render/i.test(label);}
  }catch{/* Some browsers hide the private renderer name. */}
  const textureLimit=Math.min(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)||4096,renderer.capabilities.maxTextureSize||4096);
  renderer.userData={...(renderer.userData||{}),fxQuality:'auto'};
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=exposure;
  const scene=new THREE.Scene();scene.updateMatrix();scene.matrixAutoUpdate=false; // stationary root; children's transforms still update normally
  scene.background=new THREE.Color(0xaaa697);
  const camera=new THREE.PerspectiveCamera(50,1,.035,115);camera.rotation.order='YXZ';scene.add(camera);
  camera.position.set(...ORIGIN);camera.lookAt(...SUBJECT);
  const lights=makeLights(scene,renderer,coarse), {sun}=lights;
  const precipitation=buildPrecipitation(scene,coarse);
  let envState={hour:15.5,weather:'clear',season:'winter',light:1,nightMode:'candle',nightFactor:0,lampOn:0,diffuse:1},environmentKey='';
  let skySystem=null,candle=null;
  let solarDir=new THREE.Vector3(-.65,.55,.35),envKey='day',indoorZone='hall',outdoorActive=false;
  let shadowFocus=new THREE.Vector3(Infinity,0,0),shadowZone='',shadowHalf=0;
  let maxMSAA=0,highMSAA=0,ultraMSAA=0,supportedSamples=[0],floatRT=null,postMaterial=null,postScene=null,postCamera=null,postGeometry=null;
  const floatCapable=!!gl.getExtension('EXT_color_buffer_float');
  if(floatCapable){
    const a=Array.from(gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES)||[]);
    const b=Array.from(gl.getInternalformatParameter(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,gl.SAMPLES)||[]);
    const hardwareMax=Math.min(gl.getParameter(gl.MAX_SAMPLES)||0,Math.max(0,...a),Math.max(0,...b));
    supportedSamples=[0,2,4,8].filter(n=>n<=hardwareMax);maxMSAA=hardwareMax>=2?2:0;highMSAA=hardwareMax>=4?4:maxMSAA;ultraMSAA=hardwareMax>=8?8:highMSAA;
  }
  function createFloatPipeline(){
    if(!floatCapable||floatRT)return !!floatRT;
    try{
      floatRT=new THREE.WebGLRenderTarget(8,8,{type:THREE.HalfFloatType,format:THREE.RGBAFormat,
        colorSpace:THREE.LinearSRGBColorSpace,depthBuffer:true,stencilBuffer:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});
      floatRT.depthTexture=new THREE.DepthTexture(8,8,THREE.UnsignedIntType);
      renderer.setRenderTarget(floatRT);
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('FBO');
      renderer.setRenderTarget(null);
      if(!postMaterial){
        postGeometry=new THREE.BufferGeometry();postGeometry.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
        postMaterial=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,toneMapped:false,
          uniforms:{image:{value:floatRT.texture},eyeDepth:{value:floatRT.depthTexture},invProjection:{value:new THREE.Vector2(1,1)},clipRange:{value:new THREE.Vector2(camera.near,camera.far)},texelSize:{value:new THREE.Vector2(.001,.001)},aaStrength:{value:.55},contact:{value:1},contactSamples:{value:8},hdrBridge:{value:0},sceneExposure:{value:renderer.toneMappingExposure}},
          vertexShader:fullscreenVertex,fragmentShader:displayFragment});
        postScene=new THREE.Scene();const tri=new THREE.Mesh(postGeometry,postMaterial);tri.frustumCulled=false;postScene.add(tri);postCamera=new THREE.Camera();
      }else{postMaterial.uniforms.image.value=floatRT.texture;postMaterial.uniforms.eyeDepth.value=floatRT.depthTexture;}
      return true;
    }catch{renderer.setRenderTarget(null);floatRT?.dispose();floatRT=null;return false;}
  }


  let running=false,disposed=false,enabled=true,immersive=false,lost=false,frameId=0,lastTime=0,lastPaint=0,awakeUntil=0;
  let onFrame=null,dirty=true,quality='auto',autoScale=1,renderScale=null,aaOption='auto',anisoLevel=1,ratio=1,w=0,h=0,frames=0,shadowDue=0;
  let hdrOpt='auto',hdrToken=0,bridge=null,bridgeReason='';
  let renderStats={drawCalls:0,triangles:0},obstacles=[],transition=null,pointed=null;
  let placementHandler=null,hoverEnabled=true,overlayMode='world',balancedDirect=false;
  const lightBudget=createLightBudget(scene);
  let reflectRevision=0,appliedReflection='',lastEnvChange=0,envShadowAt=0,envCalls=0;
  let perfMoving=false,viewChangedAt=0,lastShadowFocusAt=0,adaptive=true;
  let statsPaintMs=0,statsInterval=0,statsGpuMs=0,gpuSampleAt=0,warmupSubmitMax=0,statsPaints=0,statsMotionPaints=0,reallocations=0,prepared=false;
  const paintClock=createPaintClock(),scaleGovernor=createScaleGovernor(),facing=new THREE.Vector3();
  let previousMotion=false,candleLit=false;
  let gpuQuery=null,gpuExt=null;try{gpuExt=gl.getExtension('EXT_disjoint_timer_query_webgl2');}catch{}

  // The walking body lives in metres, separate from the displayed,
  // sub-step-interpolated eye and its independent look target.
  const body=camera.position.clone(),prevBody=body.clone(),vel=new THREE.Vector2();
  let yaw=camera.rotation.y,pitch=camera.rotation.x,acc=0,phase=0,bob=0,escape=null,path=[],lastTap=null;
  let navArea={...roomBounds},groundHeight=()=>0,canWalk=null,customRoute=null,worldSpec=null;
  const worldNav=createWorldNavigation({bounds:roomBounds,bodyRadius:BODY});
  let arrival=null,pathGoal=null,stallTimer=0,replans=0,navSettling=false,restState=null;
  const navOptions={lookSensitivity:.78,walkSpeed:1.62,headBob:false,moveZone:.43,fov:50,instantStop:true};
  const pointers=new Map();let moveId=null,lookId=null;
  // The canvas fills its stage. Update CSS-pixel input metrics only on resize or
  // gesture start, never after another finger has just moved the joystick.
  const inputView={left:0,top:0,radius:40,look:0};
  function cacheInputView(r){
    const short=Math.min(r.width,r.height);
    inputView.left=r.left;inputView.top=r.top;
    inputView.radius=clamp(short*.087,40,68);inputView.look=2.8/Math.max(300,short);
  }
  let lookPending=false,stickPending=false,stickShown=false,ringX=0,ringY=0,knobX=0,knobY=0;
  function flushLook(){
    if(!lookPending)return;
    lookPending=false;camera.rotation.set(pitch,yaw,0,'YXZ');
  }
  function flushStick(){
    if(!stickPending)return;
    stickPending=false;
    if(!stickShown){stickShown=true;nav.dataset.active='';nav.style.left='0';nav.style.top='0';nav.style.bottom='auto';}
    nav.style.transform='translate3d('+ringX+'px,'+ringY+'px,0) translate(-50%,-50%)';
    dot.style.transform='translate('+knobX+'px,'+knobY+'px)';
  }
  const syncBody=()=>{body.copy(camera.position);body.y-=bob;prevBody.copy(body);
    yaw=camera.rotation.y;pitch=camera.rotation.x;vel.set(0,0);acc=0;bob=0;escape=null;path=[];arrival=null;pathGoal=null;stallTimer=0;navSettling=false;};
  const cancelTransition=()=>{if(transition){transition=null;syncBody();}};

  const held=new Set(),sticks=new THREE.Vector2(),ray=new THREE.Raycaster(),ndc=new THREE.Vector2();
  const observers=[],listen=(target,type,fn,opts)=>{target.addEventListener(type,fn,opts);observers.push(()=>target.removeEventListener(type,fn,opts));};
  const signal=(kind,value)=>onStatus?.({type:kind,value});
  const wake=(ms=1100,shadow=false)=>{dirty=true;awakeUntil=Math.max(awakeUntil,performance.now()+ms);
    if(shadow&&renderer.shadowMap.enabled){renderer.shadowMap.needsUpdate=true;if(sun.castShadow)sun.shadow.needsUpdate=true;if(candle?.getState().lit)candle.invalidate();shadowDue=performance.now()+250;}};
  const hover=makeElement('div','fx-object-hint',{'aria-hidden':'true'});hover.hidden=true;
  const nav=makeElement('div','fx-stick',{'aria-label':'触屏行走：按住并朝要走的方向拖动','role':'group'});
  const disc=makeElement('span','fx-stick-ring'), dot=makeElement('span','fx-stick-nub');
  nav.setAttribute('aria-hidden','true');
  disc.append(dot);nav.append(disc);parent.append(nav,hover);

  function getRecommendedQuality(){return 'auto';}
  function getPerformance(){return {renderPath:floatRT?(quality==='auto'?'balanced-2x-resolve':'float16+resolve'):'direct-sdr',balancedDirect,overlayMode,adaptive,scale:autoScale,
    meanSubmitMs:+statsPaintMs.toFixed(2),meanPaintIntervalMs:+statsInterval.toFixed(2),meanGpuMs:+statsGpuMs.toFixed(2),gpuSampleAgeMs:gpuSampleAt?Math.round(performance.now()-gpuSampleAt):null,warmupMaxSubmitMs:+warmupSubmitMax.toFixed(2),
    paintedFrames:statsPaints,motionFrames:statsMotionPaints,environmentChanges:envCalls,framebufferReallocations:reallocations,
    moving:perfMoving,motionTargetHz:MOTION_HZ,lightBudget:lightBudget.diagnostics()};}
  function getDiagnostics(){
    return {mode:bridge?.valid?'HDR extended':floatRT?'HDR → SDR':'SDR',HDRScene:!!floatRT,
      nativeHDR:!!bridge?.valid,hdrDisplay:hdrScreen.matches,webgpu:!!navigator.gpu,hdrReason:bridgeReason,
      quality,performance:getPerformance(),recommendedQuality:getRecommendedQuality(),textureLimit,softwareGPU,sky:skySystem?.diagnostics(),candle:candle?.getState(),reflectionProbes:{mode:'offline-prefiltered',runtimeBakes:0},zone:indoorZone,worldNavigation:worldNav.getDiagnostics(),environment:{...envState},immersive,rest:getRestState(),fov:camera.fov,nav:{position:body.toArray(),velocity:[vel.x,vel.y],look:[yaw,pitch],moving:vel.length()>.02,route:path.length,options:{...navOptions}},shadowResolution:sun.shadow.mapSize.x,msaa:floatRT?.samples||0,supportedMSAA:[...supportedSamples],spatialAA:floatRT?(postMaterial?.uniforms.aaStrength.value||0):0,renderScale:renderScale??(quality==='ultra'?1.08:1),physicalDPR:devicePixelRatio,anisotropy:anisoLevel,contactShading:!!floatRT&&!!postMaterial&&quality!=='low',pixelRatio:ratio,width:glCanvas.width,height:glCanvas.height,frames,
      ...renderStats,shadows:renderer.shadowMap.enabled,renderer:'WebGL2'};
  }
  function syncSize(){
    const rect=parent.getBoundingClientRect();cacheInputView(rect);
    const W=Math.max(1,Math.round(rect.width)),H=Math.max(1,Math.round(rect.height));
    const baseDpr=devicePixelRatio||1,superScale=renderScale??(quality==='ultra'?1.08:1);
    const cap=quality==='ultra'?baseDpr*superScale:quality==='high'?baseDpr*(renderScale??1):quality==='low'?Math.min(.92,baseDpr):Math.min(baseDpr,1.12);
    const pxBudget=quality==='ultra'?(coarse?5100000:9000000):quality==='high'?(coarse?3300000:6500000):quality==='low'?740000:1350000;
    const next=Math.min(cap,Math.sqrt(pxBudget/(W*H)),textureLimit/W,textureLimit/H)*(adaptive?autoScale:1);
    const px=W*H*next*next;
    let samples=!floatRT?0:quality==='ultra'?ultraMSAA:quality==='high'?highMSAA:quality==='auto'?maxMSAA:0;
    // On exceptionally large desktop surfaces keep the native pixel detail rather
    // than multiplying a huge HDR framebuffer beyond a practical renderbuffer.
    if(samples>4&&px>8000000)samples=highMSAA;
    if(aaOption==='off'||aaOption==='spatial')samples=0;
    else if(aaOption==='2x')samples=maxMSAA;
    else if(aaOption==='4x')samples=highMSAA;
    else if(aaOption==='8x')samples=ultraMSAA;
    const strength=quality==='auto'&&aaOption==='auto'?0:aaOption==='off'?0:aaOption==='spatial'?.90:samples>=8?.32:samples>=4?.54:samples>=2?.70:.88;
    if(postMaterial)postMaterial.uniforms.aaStrength.value=strength;
    if(W===w&&H===h&&Math.abs(next-ratio)<.01){applySamples(samples);return;}
    w=W;h=H;ratio=next;reallocations++;renderer.setPixelRatio(next);renderer.setSize(w,h,false);
    camera.aspect=w/h;camera.fov=navOptions.fov;camera.updateProjectionMatrix();
    if(postMaterial){
      postMaterial.uniforms.invProjection.value.set(1/camera.projectionMatrix.elements[0],1/camera.projectionMatrix.elements[5]);
      postMaterial.uniforms.clipRange.value.set(camera.near,camera.far);
      postMaterial.uniforms.texelSize.value.set(1/glCanvas.width,1/glCanvas.height);
    }
    floatRT?.setSize(glCanvas.width,glCanvas.height);testedSample=-1;applySamples(samples);
    if(bridge){bridge.canvas.width=glCanvas.width;bridge.canvas.height=glCanvas.height;}
    wake();
  }
  function zoneAt(x,z){
    if(worldSpec&&typeof worldSpec.zoneAt==='function'){const id=worldSpec.zoneAt(x,z);if(id==='hall'||id==='bedroom'||id==='kitchen')return id;}
    if(x>=-4.39&&x<=4.39&&z>=-3.19&&z<=3.19)return 'hall';
    if(x>=4.41&&x<=9.39&&z>=-3.19&&z<=1.49)return 'bedroom';
    if(x>=5.50&&x<=8.9&&z>=4.10&&z<=7.59)return 'kitchen';
    return 'outdoors';
  }
  const zoneCenters={hall:[0,1.5,0],bedroom:[6.9,1.45,-.85],kitchen:[7.2,1.42,5.85]};
  const aim=new THREE.Vector3(),right=new THREE.Vector3(),up=new THREE.Vector3(),vertical=new THREE.Vector3(0,1,0);
  function updateShadowFocus(force=false){
    if(!sun.castShadow||!renderer.shadowMap.enabled)return;
    const {x,z}=camera.position,zone=zoneAt(x,z),out=zone==='outdoors';
    const now=performance.now();if(!force&&zone===shadowZone&&now-lastShadowFocusAt<(perfMoving?720:300))return;
    const half=out?(quality==='ultra'?16.2:quality==='high'?13.5:11.2):zone==='hall'?7.0:6.0;
    if(!force&&zone===shadowZone&&half===shadowHalf){
      // An orthographic sun map covers all directions. Rotating the eye in place
      // must not rerasterize the estate; translate only after a small deadband.
      if(!out||(x-shadowFocus.x)**2+(z-shadowFocus.z)**2<(half*.16)**2)return;
    }
    if(out)aim.set(x,Math.max(.2,floorAt(x,z)+.5),z);else aim.fromArray(zoneCenters[zone]);
    // Snap orthographic camera to shadow-map texel centres in sun space.
    right.crossVectors(vertical,solarDir).normalize();up.crossVectors(solarDir,right).normalize();
    const texel=2*half/Math.max(512,sun.shadow.mapSize.x);
    if(right.lengthSq()>.1&&up.lengthSq()>.1){
      const r=aim.dot(right),u=aim.dot(up);aim.addScaledVector(right,Math.round(r/texel)*texel-r).addScaledVector(up,Math.round(u/texel)*texel-u);
    }
    shadowFocus.copy(aim);shadowZone=zone;shadowHalf=half;lastShadowFocusAt=now;
    sun.target.position.copy(aim);sun.position.copy(aim).addScaledVector(solarDir,35);
    Object.assign(sun.shadow.camera,{left:-half,right:half,top:half,bottom:-half,near:.3,far:83});
    sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=out?.009:.006;
    sun.shadow.needsUpdate=true;renderer.shadowMap.needsUpdate=true;
  }
  function updateReflection(force=false){
    const zone=zoneAt(camera.position.x,camera.position.z),isOutdoor=zone==='outdoors';
    const changed=zone!==indoorZone||isOutdoor!==outdoorActive;indoorZone=zone;outdoorActive=isOutdoor;
    // Environment and quality changes bump reflectRevision; the common render
    // path needs no composite string, new texture, or prefilter work.
    if(!force&&!changed&&reflectRevision===appliedReflection)return;appliedReflection=reflectRevision;
    // Static, already-prefiltered maps: no render-to-cube or GPU convolution while
    // walking, entering rooms or changing the minute. The low tier omits IBL.
    const real=quality==='low'?null:(isOutdoor?skySystem?.getReflection():skySystem?.getIndoorReflection(envKey));
    scene.environment=real?.texture||null;
    scene.environmentRotation?.set(0,isOutdoor&&real?real.rotation||0:0,0);
    if(isOutdoor){
      scene.environmentIntensity=envState.nightFactor>.6?.26:(.44+.28*envState.light);
      lights.sky.intensity=.43*envState.light*envState.diffuse;lights.ceilingBounce.intensity=0;
    }else{
      const dark=envState.nightFactor>.57&&envState.nightMode==='candle';
      scene.environmentIntensity=dark?.095:envKey==='night'?.20:(.27+.22*envState.light);
      // Economy lacks image fill, so compensate modestly using daylight at real openings.
      lights.sky.intensity=(quality==='low'?.24:.18)*envState.light*envState.diffuse;
      lights.ceilingBounce.intensity=.035*envState.light;
    }
    if(changed)wake(150,false); // Shadow focus already follows zone transitions; do not request a duplicate delayed pass.
  }
  function setEnvironment(next={}){
    const hour=Number.isFinite(Number(next.hour))&&next.hour!==null&&next.hour!==undefined?clamp(Number(next.hour),0,24):envState.hour;
    const season=SEASON[next.season]?next.season:envState.season;
    const weather=WEATHERS.includes(next.weather)?next.weather:next.weather==='cloud'?'cloudy':envState.weather;
    const nightMode=['candle','lamps'].includes(next.nightMode)?next.nightMode:envState.nightMode;
    if(envCalls&&hour===envState.hour&&season===envState.season&&weather===envState.weather&&nightMode===envState.nightMode)return {...envState};
    envCalls++;lastEnvChange=performance.now();reflectRevision++;
    const solar=solarClock(hour,season);
    const skyGlow=clamp((solar.up+.105)/.39,0,1),day=skyGlow*skyGlow*(3-2*skyGlow);
    const twilight=clamp((solar.up+.115)/.45,0,1);
    const diffuse={clear:1,cloudy:.76,rain:.55,snow:.83,fog:.63}[weather];
    const direct={clear:1,cloudy:.21,rain:.065,snow:.11,fog:.045}[weather];
    const lamp=1-clamp((solar.up+.06)/.30,0,1),nightFactor=lamp*lamp*(3-2*lamp);
    const lampOn=nightMode==='lamps'?nightFactor:0;
    envState={hour,weather,season,light:day,lampOn,nightFactor,nightMode,diffuse};
    // Interpolate physically meaningful light groups. The sun uses the actual westward
    // solar component; non-west-facing hours receive mostly soft window illumination.
    solarDir.set(-solar.west,Math.max(.025,solar.up),solar.south).normalize();sun.position.copy(sun.target.position).addScaledVector(solarDir,35);
    const sunAltitude=Math.asin(clamp(solar.up,-1,1));
    const sunAzimuth=Math.atan2(solarDir.z,solarDir.x);
    const warm=clamp((.48-solar.up)/.45,0,1);
    sun.color.set(0xfff5e9).lerp(new THREE.Color(0xffbc83),warm*.86);
    sun.intensity=2.90*direct*day*clamp((solar.up+.025)/.23,0,1);sun.castShadow=sun.intensity>.035&&quality!=='low';
    lights.sky.color.set(SEASON[season].temperature).lerp(new THREE.Color(0xd6dae8),weather==='clear'?.08:.52);
    lights.sky.intensity=.74*day*diffuse;
    lights.sky.groundColor.set(season==='summer'?0x85836e:season==='winter'?0x8f7866:0x8c8067);
    lights.wallBounce.color.set(0xffeee0).lerp(new THREE.Color(0xb9c9e0),weather==='clear'?.09:.64);
    lights.upperBounce.color.set(weather==='clear'?0xeaf2ff:0xd9e2ef);
    lights.wallBounce.intensity=2.7*day*diffuse;lights.upperBounce.intensity=2.5*day*diffuse;
    lights.bedroomBounce.intensity=2.3*day*diffuse;lights.eastBounce.intensity=1.8*day*diffuse;
    lights.kitchenBounce.intensity=1.7*day*diffuse;
    lights.ceilingBounce.intensity=.23*day*diffuse+.02;
    lights.nightFill.intensity=(nightMode==='lamps'?.034:.012)*nightFactor;
    lights.wallLampA.intensity=3.25*lampOn;lights.wallLampB.intensity=3.45*lampOn;
    lights.deskLamp.intensity=1.65*lampOn;lights.artLamp.intensity=.85*lampOn;
    lights.readLamp.intensity=1.32*lampOn;
    lights.moon.intensity=(weather==='clear'?.025:.007)*nightFactor;
    const ma=.19+hour*.21,me=.54+.25*Math.sin(hour*.21);
    lights.moon.position.set(Math.cos(ma)*Math.cos(me)*36,Math.sin(me)*36,Math.sin(ma)*Math.cos(me)*36);
    // Luminous surfaces are managed by the room/furniture modules; no artificial
    // bloom mask or full-screen tint is used for morning/evening.
    const skyColor=new THREE.Color(weather==='clear'?0xb7cbdc:weather==='snow'?0xd7dce0:weather==='fog'?0xb6c1c5:0x9eafbd);
    skyColor.lerp(new THREE.Color(0xe6a28c),weather==='clear'?warm*day*.44:0);
    const duskColor=new THREE.Color(0x354963).lerp(skyColor,twilight);
    const nightColor=new THREE.Color(0x10192b);
    scene.background.copy(nightColor).lerp(duskColor,clamp((solar.up+.20)/.27,0,1));
    const fogColor=new THREE.Color().copy(scene.background);
    const fogFar={clear:112,cloudy:64,rain:32,snow:38,fog:23.0}[weather];
    const fogNear={clear:45,cloudy:27,rain:12.2,snow:14.2,fog:10.1}[weather];
    if(!scene.fog)scene.fog=new THREE.Fog(fogColor,fogNear,fogFar);else{scene.fog.color.copy(fogColor);scene.fog.near=fogNear;scene.fog.far=fogFar;}
    // Low-frequency irradiance is switched at a few meaningful weather/lighting
    // ranges. Prefilter once per range, then reuse; slider scrubbing doesn't rebuild
    // the expensive cube map every fraction of an hour.
    const key=nightFactor>.50?'night':weather!=='clear'?'cloudy':solar.up<.42?'dusk':'day';envKey=key;
    environmentKey=key;
    skySystem?.setEnvironment({...envState,lampOn:nightFactor,sunAltitude,sunAzimuth});
    candle?.setNight(nightFactor>.64);
    // The visible sky responds immediately; the expensive shadow refresh is
    // debounced while scrubbing and performed once after the selection settles.
    envShadowAt=lastEnvChange+230;updateReflection(true);lightBudget.update(camera,zoneAt,true);
    const exp=exposure*(.94+.08*nightFactor+(weather==='rain'?.04:0));
    renderer.toneMappingExposure=exp;
    if(postMaterial)postMaterial.uniforms.sceneExposure.value=exp;
    wake(320,false);signal('environment',getDiagnostics());
    return {...envState};
  }
  function dropBridge(reason='',b=bridge){
    if(b){
      b.valid=false; b.canvas.remove(); b.texture?.destroy();
      try{b.ctx.unconfigure();}catch{};try{b.device.destroy();}catch{}
      if(bridge===b)bridge=null;
    }
    if(postMaterial)postMaterial.uniforms.hdrBridge.value=0;
    bridgeReason=reason; wake(); signal('display',getDiagnostics());
  }
  async function setupHDR(){
    const token=++hdrToken;
    if(bridge)dropBridge('');
    if(hdrOpt==='off'||!floatRT||quality==='auto'||!hdrScreen.matches||!navigator.gpu){
      bridgeReason=quality==='auto'?'自动档采用轻量抗锯齿并输出 SDR，精细档可用 HDR':!floatRT?'流畅/省电采用一次直出，精细档可用 HDR':hdrOpt==='off'?'已选择兼容输出':!hdrScreen.matches?'屏幕未报告高动态范围':'当前浏览器未提供可验证的 HDR 画布';
      signal('display',getDiagnostics());return;
    }
    let device,ctx,canvas;
    try{
      const adapter=await navigator.gpu.requestAdapter({powerPreference:'high-performance'});if(!adapter)throw Error('无 WebGPU 适配器');
      device=await adapter.requestDevice();
      if(disposed||token!==hdrToken){device.destroy();return;}
      canvas=makeElement('canvas','fx-hdr-present',{'aria-hidden':'true'});
      canvas.width=glCanvas.width;canvas.height=glCanvas.height;ctx=canvas.getContext('webgpu');if(!ctx)throw Error('无 WebGPU 画布');
      device.pushErrorScope('validation');
      ctx.configure({device,format:'rgba16float',colorSpace:'srgb',alphaMode:'opaque',toneMapping:{mode:'extended'}});
      const err=await device.popErrorScope();if(err)throw Error(err.message);
      // A getConfiguration echo is required; older browsers silently ignore unknown keys.
      const config=ctx.getConfiguration?.();if(config?.toneMapping?.mode!=='extended'||config.format!=='rgba16float')throw Error('无可验证的 extended 16F 输出');
      const module=device.createShaderModule({code:hdrShader});
      const pipe=await device.createRenderPipelineAsync({layout:'auto',vertex:{module,entryPoint:'vert'},
        fragment:{module,entryPoint:'frag',targets:[{format:'rgba16float'}]},primitive:{topology:'triangle-list'}});
      if(disposed||token!==hdrToken){ctx.unconfigure();device.destroy();return;}
      const b={canvas,ctx,device,pipe,width:0,height:0,texture:null,bind:null,valid:false,checking:false};
      bridge=b;parent.insertBefore(canvas,nav);
      device.lost.then(()=>{if(bridge===b)dropBridge('HDR 设备已断开，已切换至 SDR',b);});
      device.addEventListener('uncapturederror',()=>{if(bridge===b)dropBridge('HDR 输出不可用，已切换至 SDR',b);});
      bridgeReason='正在核验 HDR 输出';wake();
    }catch(e){
      try{ctx?.unconfigure();device?.destroy();}catch{}
      if(token===hdrToken&&!disposed)dropBridge(e.message||'不可用');
    }
  }
  function presentHDR(){
    const b=bridge;if(!b)return;
    let scoped=false;
    try{
      const {device,canvas,ctx,pipe}=b;
      if(!b.valid&&!b.checking){device.pushErrorScope('validation');scoped=true;b.checking=true;}
      if(b.width!==glCanvas.width||b.height!==glCanvas.height||!b.texture){
        b.width=glCanvas.width;b.height=glCanvas.height;canvas.width=b.width;canvas.height=b.height;
        b.texture?.destroy();b.texture=device.createTexture({size:[b.width,b.height],format:'rgba8unorm',
          usage:GPUTextureUsage.COPY_DST|GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.RENDER_ATTACHMENT});
        b.bind=device.createBindGroup({layout:pipe.getBindGroupLayout(0),entries:[{binding:0,resource:b.texture.createView()}]});
      }
      device.queue.copyExternalImageToTexture({source:glCanvas},{texture:b.texture,colorSpace:'srgb'},[b.width,b.height]);
      const enc=device.createCommandEncoder();const pass=enc.beginRenderPass({colorAttachments:[{view:ctx.getCurrentTexture().createView(),loadOp:'clear',storeOp:'store',clearValue:{r:0,g:0,b:0,a:1}}]});
      pass.setPipeline(pipe);pass.setBindGroup(0,b.bind);pass.draw(3);pass.end();device.queue.submit([enc.finish()]);
      if(scoped)device.popErrorScope().then(error=>{
        if(bridge!==b)return;
        if(error)dropBridge('HDR 表面校验未通过，已切换至 SDR',b);
        else{b.valid=true;bridgeReason='WebGPU rgba16float / extended';signal('display',getDiagnostics());}
      });
    }catch(e){if(scoped)b.device.popErrorScope().catch(()=>{});if(bridge===b)dropBridge(e.message,b);}
  }
  function setColliders(boxes){
    obstacles=(Array.isArray(boxes)?boxes:boxes?.colliders||[]).filter(b=>b?.min&&b?.max);worldNav.setColliders(obstacles);candle?.setOccluders(obstacles);
  }
  function setWalkable(spec={}){
    worldSpec=spec;const b=spec.bounds||spec;navArea={...roomBounds};
    for(const k of Object.keys(roomBounds))if(Number.isFinite(b[k]))navArea[k]=b[k];
    if(navArea.minX>=navArea.maxX||navArea.minZ>=navArea.maxZ)navArea={...roomBounds};
    groundHeight=typeof spec.heightAt==='function'?spec.heightAt:()=>0;
    canWalk=typeof spec.canWalk==='function'?spec.canWalk:null;
    customRoute=typeof spec.route==='function'?spec.route:null;
    worldNav.configure({...spec,bounds:navArea,bodyRadius:BODY,colliders:obstacles});
    precipitation.setWorld(spec);
    path=[];escape=null;arrival=null;pathGoal=null;
    const span=Math.hypot(navArea.maxX-navArea.minX,navArea.maxZ-navArea.minZ);
    camera.far=Math.max(80,Math.min(210,span*2.7));camera.updateProjectionMatrix();
    if(postMaterial)postMaterial.uniforms.clipRange.value.set(camera.near,camera.far);
    updateShadowFocus(true);wake(600,true);
  }
  function setNavigationOptions(opt={}){
    if(Number.isFinite(opt.lookSensitivity))navOptions.lookSensitivity=clamp(opt.lookSensitivity,.35,2.6);
    if(Number.isFinite(opt.walkSpeed))navOptions.walkSpeed=clamp(opt.walkSpeed,.7,3.6);
    if(Number.isFinite(opt.moveZone))navOptions.moveZone=clamp(opt.moveZone,.30,.60);
    if(typeof opt.headBob==='boolean')navOptions.headBob=opt.headBob;
    if(typeof opt.instantStop==='boolean')navOptions.instantStop=opt.instantStop;
    if(Number.isFinite(opt.fov))setFov(opt.fov);
    if(opt.reducedMotion===true)navOptions.headBob=false;
    return {...navOptions};
  }
  function setFov(value){
    if(!Number.isFinite(value))return navOptions.fov;
    navOptions.fov=clamp(value,40,65);camera.fov=navOptions.fov;camera.updateProjectionMatrix();
    if(postMaterial)postMaterial.uniforms.invProjection.value.set(1/camera.projectionMatrix.elements[0],1/camera.projectionMatrix.elements[5]);
    wake(350);return navOptions.fov;
  }
  function getRestState(){
    if(!restState)return {resting:false,mode:null,type:null};
    return {resting:true,mode:restState.mode,type:restState.mode,position:restState.position.toArray(),exitPosition:restState.exit.toArray(),arriving:!!transition};
  }
  function restSignal(){signal('rest',getRestState());}
  function applyRest(rest){
    restState=rest;path=[];arrival=null;pathGoal=null;vel.set(0,0);acc=0;bob=0;navSettling=false;
    const ghost=new THREE.PerspectiveCamera();ghost.position.copy(rest.position);ghost.lookAt(rest.target);
    if(reducedMotion.matches){transition=null;camera.position.copy(rest.position);camera.quaternion.copy(ghost.quaternion);syncBody();}
    else transition={from:camera.position.clone(),to:rest.position.clone(),qa:camera.quaternion.clone(),qb:ghost.quaternion.clone(),elapsed:0,duration:.48};
    restSignal();wake(750,true);return getRestState();
  }
  function enterRest(spec={}){
    if(!spec.position)return {resting:false,mode:null};
    const pos=vec(spec.position,body.toArray()),target=vec(spec.target??spec.lookAt,[pos.x,pos.y,pos.z-1]);
    const mode=spec.mode==='lie'||spec.type==='lie'?'lie':'sit';
    if(restState&&restState.mode===mode&&restState.position.distanceToSquared(pos)<.004)return exitRest();
    let stand=null;const requested=spec.exitPosition??spec.stand;
    if(Array.isArray(requested)){const sx=requested[0],sz=requested.length>=3?requested[2]:requested[1];const p=worldNav.sample(sx,sz);if(p.ok)stand=p;}
    if(!stand)stand=worldNav.nearestWalkable(pos.x,pos.z,{maxDistance:2.0});
    if(!stand){signal('navigation',{message:'此处没有安全的起身位置'});return getRestState();}
    if(restState)exitRest(true);
    const exit=VEC3(stand.x,stand.y+EYE,stand.z),exitTarget=vec(spec.exitTarget,[stand.x,stand.y+1.4,stand.z-1]);
    const rest={mode,position:pos,target,exit,exitTarget};
    const distance=Math.hypot(body.x-stand.x,body.z-stand.z);
    if(distance>1.6){
      const points=pathTo(stand.x,stand.z);
      if(!points.length){signal('navigation',{message:'请先走近座椅或寝榻'});return getRestState();}
      transition=null;path=points;pathGoal=[stand.x,stand.z];replans=0;stallTimer=0;arrival={rest};wake(700);return {resting:false,mode,approaching:true};
    }
    return applyRest(rest);
  }
  function exitRest(immediate=false){
    if(!restState){if(arrival?.rest){path=[];arrival=null;pathGoal=null;}return getRestState();}
    const r=restState;restState=null;arrival=null;path=[];pathGoal=null;vel.set(0,0);acc=0;bob=0;navSettling=false;
    const p=worldNav.sample(r.exit.x,r.exit.z),safe=p.ok?p:worldNav.nearestWalkable(r.exit.x,r.exit.z,{maxDistance:1.5});
    const to=safe?VEC3(safe.x,safe.y+EYE,safe.z):r.exit.clone();
    const ghost=new THREE.PerspectiveCamera();ghost.position.copy(to);ghost.lookAt(r.exitTarget);
    // Preserve the direction the viewer was facing if practical; standing up
    // shouldn't unexpectedly spin the camera or advance the household day.
    ghost.rotation.order='YXZ';ghost.rotation.y=camera.rotation.y;ghost.rotation.x=clamp(camera.rotation.x,-.62,.55);ghost.rotation.z=0;
    if(immediate===true||reducedMotion.matches){transition=null;camera.position.copy(to);camera.quaternion.copy(ghost.quaternion);syncBody();}
    else transition={from:camera.position.clone(),to,qa:camera.quaternion.clone(),qb:ghost.quaternion.clone(),elapsed:0,duration:.45};
    restSignal();wake(700,true);return getRestState();
  }
  const VEC3=(x,y,z)=>new THREE.Vector3(x,y,z);
  const limitX=x=>clamp(x,navArea.minX,navArea.maxX),limitZ=z=>clamp(z,navArea.minZ,navArea.maxZ);
  const floorAt=(x,z)=>{const v=groundHeight(x,z);return Number.isFinite(v)?v:0;};
  function blocked(x,z){return !worldNav.canOccupy(x,z);}
  setColliders(colliders);
  function findEscape(dx,dz){
    const p=worldNav.nearestWalkable(body.x,body.z,{direction:[dx,dz],maxDistance:2.25});
    return p?new THREE.Vector2(p.x,p.z):null;
  }
  function stepMotion(dx,dz,dt){
    if(!escape&&(Math.abs(dx)+Math.abs(dz)>.001)&&blocked(body.x,body.z))escape=findEscape(dx,dz);
    if(escape){
      const vx=escape.x-body.x,vz=escape.y-body.z,left=Math.hypot(vx,vz);
      if(left<.009||!blocked(body.x,body.z)){escape=null;return;}
      const f=Math.min(1,1.30*dt/Math.max(.001,left));body.x=limitX(body.x+vx*f);body.z=limitZ(body.z+vz*f);return;
    }
    const q=worldNav.sweep({x:body.x,z:body.z},dx,dz);
    if(!Number.isFinite(q.x)||!Number.isFinite(q.z)){vel.set(0,0);return;}
    body.x=q.x;body.z=q.z;if(q.hitX)vel.x=0;if(q.hitZ)vel.y=0;
  }
  function goTo(v,target,time=.72){
    if(restState)exitRest(true);
    if(v&&!v.isVector3&&!Array.isArray(v)&&typeof v==='object'){
      time=v.duration??time;target=v.target??v.lookAt;v=v.position;
    }
    const to=vec(v,ORIGIN);to.x=limitX(to.x);to.z=limitZ(to.z);
    to.y=clamp(to.y,floorAt(to.x,to.z)+.65,floorAt(to.x,to.z)+2.20);
    const destination=vec(target,SUBJECT);
    const ghost=new THREE.PerspectiveCamera();ghost.up.copy(camera.up);ghost.position.copy(to);ghost.lookAt(destination);
    const seconds=reducedMotion.matches?0:clamp(Number.isFinite(time)?time:.72,0,4);
    vel.set(0,0);path=[];escape=null;acc=0;bob=0;arrival=null;pathGoal=null;
    if(seconds>0&&worldSpec&&Math.hypot(body.x-to.x,body.z-to.z)>2.0){
      let targetPos=worldNav.sample(to.x,to.z);
      if(!targetPos.ok)targetPos=worldNav.nearestWalkable(to.x,to.z,{maxDistance:1.45});
      if(targetPos?.ok){
        const points=pathTo(targetPos.x,targetPos.z);
        if(points.length){
          transition=null;path=points;pathGoal=[targetPos.x,targetPos.z];stallTimer=0;replans=0;
          arrival={position:to.clone(),quaternion:ghost.quaternion.clone()};wake(1000);return;
        }
      }
      // Don't cross unwalkable boundaries just because a preset requested a point.
      signal('navigation',{message:'此处暂无可行走的通路'});wake();return;
    }
    if(!seconds){camera.position.copy(to);camera.quaternion.copy(ghost.quaternion);transition=null;syncBody();}
    else transition={from:camera.position.clone(),to,qa:camera.quaternion.clone(),qb:ghost.quaternion.clone(),elapsed:0,duration:seconds};
    wake(seconds*1000+300);
  }
  function hideStick(){sticks.set(0,0);stickPending=false;if(!stickShown)return;stickShown=false;dot.style.transform='';nav.removeAttribute('data-active');nav.style.left='';nav.style.top='';nav.style.bottom='';nav.style.transform='';}
  function clearInputs(){
    flushLook();held.clear();pointers.clear();moveId=lookId=null;hideStick();vel.set(0,0);path=[];escape=null;lastTap=null;acc=0;arrival=null;pathGoal=null;stallTimer=0;
    if(!transition)syncBody();
  }
  function setInputEnabled(value){enabled=!!value;clearInputs();nav.hidden=!enabled;hover.hidden=true;wake(300,true);}
  function setOverlayMode(mode='world'){overlayMode=mode==='dialog'?'dialog':'world';renderer.userData.fxOverlay=overlayMode;wake(240);}
  function setCookingState(snapshot={}){
    const state=snapshot.session||snapshot;
    const heat=Number.isFinite(state.heat)?clamp(state.heat,0,1):0;
    const intensity=['heat','ready'].includes(state.phase)?heat*.9:0;
    if(lights.stoveLamp.intensity!==intensity){lights.stoveLamp.intensity=intensity;lightBudget.markChanged();}
    wake(900);
  }
  function setImmersive(value){
    immersive=!!value;hover.hidden=true;parent.classList.toggle('fx-immersive',immersive);
    glCanvas.classList.remove('fx-can-pick');clearInputs();
    glCanvas.setAttribute('aria-label',immersive?'拂雪沉浸模式；左侧任意处拖动行走，右侧滑动环顾。按 Escape 或使用退出手势返回控件。':'拂雪三维书房。左侧拖动行走，右侧拖动环顾，双指可同时操作；电脑 WASD 移步。点藏书取阅。');
    wake();
  }
  const isTextFocus=e=>e.target?.closest?.('input,textarea,select,button,a,dialog,[contenteditable="true"],[role="dialog"]');
  const pickables=[],targets=[],pickBox=new THREE.Box3(),pickPoint=new THREE.Vector3();
  const pickSphere=new THREE.Sphere();
  function interactAncestor(o){for(let n=o;n;n=n.parent)if(n.userData?.interact)return n;return null;}
  function candidate(o,rr,far){
    if(!o.isMesh||o.userData.pickThrough||o.userData.ignorePick||o.material?.visible===false)return false;
    if(o.material?.transparent&&o.material.opacity<.07)return false;
    if(o.isInstancedMesh){
      if(!o.boundingBox)o.computeBoundingBox?.();
      if(!o.boundingBox)return true;pickBox.copy(o.boundingBox).applyMatrix4(o.matrixWorld);
    }else{
      if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
      if(!o.geometry.boundingBox)return true;pickBox.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
    }
    if(pickBox.distanceToPoint(rr.origin)>far)return false;
    const p=rr.intersectBox(pickBox,pickPoint);
    return !!p&&(p.distanceTo(rr.origin)<=far||pickBox.containsPoint(rr.origin));
  }
  function pickAt(x,y){
    const r=glCanvas.getBoundingClientRect();if(!r.width||!r.height)return null;
    camera.updateMatrixWorld(true);ndc.set((x-r.left)/r.width*2-1,-(y-r.top)/r.height*2+1);ray.setFromCamera(ndc,camera);
    ray.near=.02;ray.far=7;targets.length=0;
    // Empty look/tap: intersect only real interaction objects first. Most events
    // never need to raycast 100k triangles of background, mountains or the river.
    scene.traverseVisible(o=>{if(o.isMesh&&interactAncestor(o)&&candidate(o,ray.ray,ray.far))targets.push(o);});
    const hit=ray.intersectObjects(targets,false)[0];if(!hit)return null;
    const node=interactAncestor(hit.object);if(!node)return null;
    const far=ray.far;ray.far=Math.max(.02,hit.distance-.006);pickables.length=0;
    scene.traverseVisible(o=>{if(!interactAncestor(o)&&candidate(o,ray.ray,ray.far))pickables.push(o);});
    const occluded=ray.intersectObjects(pickables,false)[0];ray.far=far;
    if(occluded)return null;
    return {meta:node.userData.interact,object:node,hit};
  }
  function pathTo(x,z){
    if(customRoute){const way=customRoute(body.x,body.z,x,z);return Array.isArray(way)?way.map(p=>new THREE.Vector2(...p)):[];}
    return worldNav.route(body.x,body.z,x,z).map(p=>new THREE.Vector2(p[0],p[1]));
  }
  function walkTo(x,z){
    cancelTransition();const points=pathTo(x,z);if(!points.length)return false;
    path=points;pathGoal=[x,z];arrival=null;stallTimer=0;replans=0;wake(1800);return true;
  }
  function groundTap(x,y){
    const r=glCanvas.getBoundingClientRect();
    camera.updateMatrixWorld(true);ndc.set((x-r.left)/r.width*2-1,-(y-r.top)/r.height*2+1);ray.setFromCamera(ndc,camera);ray.near=.02;ray.far=Math.min(28,camera.far);
    pickables.length=0;scene.traverseVisible(o=>{if(candidate(o,ray.ray,ray.far))pickables.push(o)});
    const h=ray.intersectObjects(pickables,false).find(hit=>!(hit.object.material?.transparent&&hit.object.material?.opacity<.7));
    if(!h||Math.abs(h.point.y-floorAt(h.point.x,h.point.z))>.10)return false;
    return walkTo(h.point.x,h.point.z);
  }
  function setPlacementHandler(handler){placementHandler=typeof handler==='function'?handler:null;}
  function setHoverEnabled(value=true){hoverEnabled=!!value;if(!hoverEnabled){hover.hidden=true;pointed=null;glCanvas.classList.remove('fx-can-pick');}}

  function select(x,y,center=false,allowRoute=true,heldTime=0){
    if(!enabled)return;
    flushLook();
    if(placementHandler?.(x,y,{center})===true){lastTap=null;wake(900,true);return;}
    if(candle?.getState().placing){
      if(!candle.placeFromRay(x,y))signal('candle',{...candle.getState(),message:'请选择近处平稳的桌面或地面'});
      lastTap=null;wake(700,true);return;
    }
    const h=pickAt(x,y);
    if(!h&&candle?.tryPlaceFurniture(x,y)){lastTap=null;wake(700,true);return;}
    if(h){lastTap=null;
      if(h.meta.type==='candle'){
        if(!candle.interact(heldTime>550))signal('candle',{...candle.getState(),message:'走近烛台再拿起'});
        wake(700,true);return;
      }
      if(!immersive||h.meta.type==='book'||h.meta.type==='tea'||h.meta.type==='rest'||(h.meta.type==='life'&&(h.meta.restPose||['sleep','sit-private','sit-hall','sit-daybed'].includes(h.meta.id)))){(onInteract||onPick)?.(h.meta,h.object,h.hit);wake(900,true);}return;
    }
    if(center||!allowRoute)return;
    const now=performance.now();
    if(lastTap&&now-lastTap.time<530&&Math.hypot(lastTap.x-x,lastTap.y-y)<28){
      lastTap=null;groundTap(x,y);
    }else lastTap={x,y,time:now};
  }
  let hoverAt=0;
  function hoverAtPoint(e){
    if(!hoverEnabled||e.pointerType!=='mouse'||!enabled||immersive||perfMoving||e.timeStamp-hoverAt<220)return;hoverAt=e.timeStamp;
    const h=pickAt(e.clientX,e.clientY);pointed=h;
    glCanvas.classList.toggle('fx-can-pick',!!h);hover.hidden=!h;
    if(h){hover.textContent=h.meta.label||h.meta.title||(h.meta.type==='book'?'取阅此书':'细看器物');}
  }
  function updateStick(p,x,y){
    const radius=inputView.radius;
    let dx=x-p.cx,dy=y-p.cy,dist=Math.hypot(dx,dy);
    if(dist>radius*1.18){const excess=1-radius*1.18/dist;p.cx+=dx*excess;p.cy+=dy*excess;dx=x-p.cx;dy=y-p.cy;dist=Math.hypot(dx,dy);}
    const n=clamp((dist-radius*.11)/(radius*.89),0,1),strength=n*n*(2.2-1.2*n),denom=Math.max(dist,.001);
    sticks.set(dx/denom*strength,dy/denom*strength);
    // Keep the exact floating-stick response for every sample, but only write
    // its visuals once before a frame. Transforms don't relayout the stage.
    const knob=Math.min(dist,radius*.66)/denom;
    ringX=p.cx-inputView.left;ringY=p.cy-inputView.top;
    knobX=Math.round(dx*knob);knobY=Math.round(dy*knob);stickPending=true;
    wake();
  }
  function lookBy(dx,dy,mouse){
    if(transition&&restState)return;
    cancelTransition();
    const scale=mouse?.0029:inputView.look;
    yaw-=dx*scale*navOptions.lookSensitivity;
    pitch=clamp(pitch-dy*scale*navOptions.lookSensitivity*(mouse?1:.86),-1.39,1.39);
    lookPending=true;viewChangedAt=performance.now();
    if(!hover.hidden)hover.hidden=true;wake(170);
  }
  listen(glCanvas,'pointerdown',e=>{
    if(!enabled||e.button>2||pointers.has(e.pointerId))return;
    const mouse=e.pointerType==='mouse',r=glCanvas.getBoundingClientRect();cacheInputView(r);
    if(!mouse&&e.isPrimary&&pointers.size){pointers.clear();moveId=lookId=null;hideStick();}
    const left=!mouse&&(e.clientX-r.left)/r.width<navOptions.moveZone;
    let role=left&&moveId===null?'move':lookId===null?'look':null;
    if(!role)return;
    const p={id:e.pointerId,role,mouse,x:e.clientX,y:e.clientY,cx:e.clientX,cy:e.clientY,sx:e.clientX,sy:e.clientY,drag:false,tap:true,b:e.button,started:performance.now()};
    if(pointers.size){p.tap=false;for(const q of pointers.values())q.tap=false;}
    pointers.set(e.pointerId,p);
    if(role==='move')moveId=e.pointerId;else lookId=e.pointerId;
    glCanvas.focus({preventScroll:true});try{glCanvas.setPointerCapture?.(e.pointerId);}catch{}
    wake();e.preventDefault();
  });
  listen(glCanvas,'pointermove',e=>{
    if(!enabled)return;
    const p=pointers.get(e.pointerId);if(!p){hoverAtPoint(e);return;}
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    if(!p.drag&&Math.hypot(e.clientX-p.sx,e.clientY-p.sy)>(p.mouse?3:6)){
      p.drag=true;p.tap=false;
      if(p.role==='move'){if(restState)exitRest();else cancelTransition();path=[];escape=null;arrival=null;pathGoal=null;}
      else if(!restState)cancelTransition();
    }
    if(p.drag){
      if(p.role==='move')updateStick(p,e.clientX,e.clientY);
      else lookBy(dx,dy,p.mouse);
    }
    p.x=e.clientX;p.y=e.clientY;
  });
  function endPointer(e,cancel){
    const p=pointers.get(e.pointerId);if(!p)return;pointers.delete(e.pointerId);
    if(moveId===e.pointerId){moveId=null;hideStick();if(navOptions.instantStop&&!['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown'].some(c=>held.has(c))&&!path.length){vel.set(0,0);prevBody.copy(body);}}
    if(lookId===e.pointerId){flushLook();lookId=null;}
    if(!cancel&&!p.drag&&p.tap&&p.b===0)select(e.clientX,e.clientY,false,true,performance.now()-p.started);
    wake(400);
  }
  listen(glCanvas,'pointerup',e=>endPointer(e,false));
  listen(glCanvas,'pointercancel',e=>endPointer(e,true));listen(glCanvas,'lostpointercapture',e=>endPointer(e,true));
  // On some Safari/Chromium multitouch sequences the primary pointer's release
  // may be coalesced. Empty touch lists make the operation unambiguously over;
  // clear residual thumb state while allowing the walking body to brake smoothly.
  const releaseTouches=e=>{if(e.touches?.length)return;for(const [id,p] of pointers)if(!p.mouse)pointers.delete(id);
    moveId=null;if(!pointers.has(lookId))lookId=null;hideStick();if(navOptions.instantStop&&!['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown'].some(c=>held.has(c))&&!path.length){vel.set(0,0);prevBody.copy(body);}wake(550);};
  listen(window,'touchend',releaseTouches,{capture:false,passive:true});
  listen(window,'touchcancel',releaseTouches,{capture:false,passive:true});
  listen(glCanvas,'pointerleave',()=>{hover.hidden=true;pointed=null;});
  listen(glCanvas,'contextmenu',e=>e.preventDefault());
  const keys=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyE','KeyC','KeyL','KeyX','ShiftLeft','ShiftRight']);
  listen(window,'keydown',e=>{
    if(!enabled||e.metaKey||e.ctrlKey||e.altKey||isTextFocus(e)||!keys.has(e.code))return;
    e.preventDefault();
    if(e.code==='KeyC'||e.code==='KeyL'){if(!e.repeat&&candle?.canReach())candle.toggle();return;}
    if(e.code==='KeyX'){if(!e.repeat&&candle){candle.getState().held?candle.centerPlace():candle.pick();}return;}
    if(e.code==='KeyE'){if(!e.repeat){const r=glCanvas.getBoundingClientRect();select(r.left+r.width/2,r.top+r.height/2,true,false);}return;}
    held.add(e.code);if(restState&&['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown'].includes(e.code))exitRest();else if(!restState)cancelTransition();path=[];arrival=null;pathGoal=null;wake();
  });
  listen(window,'keyup',e=>{if(held.delete(e.code)){if(navOptions.instantStop&&!['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown'].some(c=>held.has(c))&&sticks.lengthSq()<.00001&&!path.length){vel.set(0,0);prevBody.copy(body);}wake(450);}});
  listen(window,'blur',()=>clearInputs());
  listen(document,'visibilitychange',()=>{resetClocks();clearInputs();if(!document.hidden)wake();});
  // Touching the viewport wakes rendering, not world-space shadow maps.
  // Actual object placement, carried candle and daylight still invalidate them.
  listen(parent,'pointerdown',()=>wake(950),{capture:true,passive:true});
  listen(glCanvas,'webglcontextlost',e=>{e.preventDefault();lost=true;gpuQuery=null;++hdrToken;if(bridge)dropBridge('图形设备暂时失联');signal('context','lost');});
  listen(glCanvas,'webglcontextrestored',()=>{lost=false;gpuQuery=null;try{gpuExt=gl.getExtension('EXT_disjoint_timer_query_webgl2');}catch{gpuExt=null;}
    testedSample=-1;actualSampleKey='';w=h=0;syncSize();renderer.shadowMap.needsUpdate=true;
    if(floatRT)setupHDR();wake(600);signal('context','restored');});
  listen(hdrScreen,'change',()=>setupHDR());
  let testedSample=-1,actualSampleKey='';
  function applySamples(requested){
    if(!floatRT)return;
    const key=glCanvas.width+'x'+glCanvas.height+':'+requested;
    if(actualSampleKey===key&&testedSample===requested)return;
    testedSample=requested;actualSampleKey=key;
    const options=supportedSamples.filter(n=>n<=requested).sort((a,b)=>b-a);if(!options.includes(0))options.push(0);
    let found=false;
    for(const n of options){
      renderer.setRenderTarget(null);floatRT.dispose();floatRT.samples=n;renderer.setRenderTarget(floatRT);
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE){found=true;break;}
    }
    renderer.setRenderTarget(null);
    if(!found){
      // Actual incomplete framebuffer, not a hypothetical device limit.
      floatRT.dispose();floatRT=null;if(bridge)dropBridge('浮点离屏目标不可用，兼容输出');
    }
  }
  let cachedTextures=null;function textureFidelity(refresh=false){
    const max=renderer.capabilities.getMaxAnisotropy?.()||1;
    anisoLevel=Math.max(1,Math.min(max,quality==='ultra'?16:quality==='high'?12:quality==='low'?2:8));
    if(!cachedTextures||refresh){
      const seen=new Set();scene.traverse(o=>{
        if(!o.isMesh||!o.material)return;
        for(const m of (Array.isArray(o.material)?o.material:[o.material]))for(const p of ['map','normalMap','bumpMap','roughnessMap','metalnessMap','aoMap','displacementMap']){
          const t=m[p];if(t?.isTexture&&!t.isDataTexture&&!t.isRenderTargetTexture&&t.generateMipmaps)seen.add(t);
        }
      });cachedTextures=[...seen];
    }
    // TextureLoader sets needsUpdate when an image arrives. Configure pending
    // textures now so the first turn never pays for a second scene-wide scan.
    for(const t of cachedTextures)if(t.anisotropy!==anisoLevel){t.anisotropy=anisoLevel;if(t.image)t.needsUpdate=true;}
    return anisoLevel;
  }
  function setRenderScale(v){
    renderScale=v===null||v==='auto'||v===undefined?null:clamp(Number(v)||1,.75,1.45);
    syncSize();wake();return ratio;
  }
  function setAntialiasing(v='auto'){
    aaOption=['auto','off','spatial','2x','4x','8x'].includes(v)?v:'auto';
    syncSize();wake();return floatRT?.samples||0;
  }
  function setAdaptive(value=true){if(adaptive===!!value)return adaptive;adaptive=!!value;autoScale=1;scaleGovernor.resetQuality(performance.now());syncSize();wake(350);return adaptive;}
  function setQuality(v){if(!['auto','high','ultra','low'].includes(v))return;
    const old=quality;quality=v;balancedDirect=false;scaleGovernor.resetQuality(performance.now());
    if(v==='high'||v==='ultra'||(v==='auto'&&floatCapable&&maxMSAA>=2)){
      createFloatPipeline();
    }else if(floatRT){
      ++hdrToken;if(bridge)dropBridge('流畅档单次直出');floatRT.dispose();floatRT=null;
      testedSample=-1;actualSampleKey='';
    }
    skySystem?.setQuality(v);
    lightBudget.setQuality(v);if(running)lightBudget.refresh();lightBudget.update(camera,zoneAt,true);
    if(postMaterial){
      postMaterial.uniforms.contact.value=v==='low'||v==='auto'?0:v==='ultra'?1.05:1;
      postMaterial.uniforms.contactSamples.value=v==='ultra'?16:8;
    }
    renderer.userData.fxQuality=v;
    const size=v==='ultra'?(coarse?2048:3072):v==='high'?1536:v==='low'?256:768;
    if(sun.shadow.mapSize.x!==size){sun.shadow.map?.dispose();sun.shadow.map=null;sun.shadow.mapSize.set(Math.min(size,textureLimit),Math.min(size,textureLimit));}
    autoScale=1;textureFidelity();renderer.shadowMap.enabled=v!=='low';sun.castShadow=sun.intensity>.035&&v!=='low';
    sun.shadow.needsUpdate=true;candle?.setQuality(v,coarse);reflectRevision++;
    renderer.shadowMap.needsUpdate=true;testedSample=-1;actualSampleKey='';w=h=0;syncSize();updateShadowFocus(true);updateReflection(true);
    if(running&&old!==v)setupHDR();wake(450);signal('quality',getDiagnostics());
  }
  let dynamicShadowT=0;
  function resetClocks(){lastTime=lastPaint=0;previousMotion=false;paintClock.reset();scaleGovernor.reset();}
  function loop(t){
    if(!running||disposed)return;frameId=requestAnimationFrame(loop);
    if(document.hidden||lost){if(lastTime)resetClocks();return;}
    const elapsed=lastTime?(t-lastTime)/1000:1/60;lastTime=t;
    const dt=clamp(elapsed,0,.2);
    flushLook();flushStick();
    if(transition){
      transition.elapsed+=dt;const a=clamp(transition.elapsed/transition.duration,0,1),u=a*a*(3-2*a);
      camera.position.lerpVectors(transition.from,transition.to,u);camera.quaternion.slerpQuaternions(transition.qa,transition.qb,u);
      if(a===1){transition=null;syncBody();}wake(250);
    }else if(enabled){
      const k=c=>held.has(c)?1:0;
      const turn=k('ArrowLeft')-k('ArrowRight');yaw+=turn*dt*1.65;
      let side=k('KeyD')-k('KeyA')+sticks.x,forward=k('KeyW')+k('ArrowUp')-k('KeyS')-k('ArrowDown')-sticks.y;
      // Gamepad axes are optional. Thumbstick movement and look are independent
      // here too; no cursor capturing or controller requirement.
      let pad,padLook=false;
      try{const pads=navigator.getGamepads?.();for(let i=0;pads&&i<pads.length;i++){
        if(pads[i]?.connected&&pads[i].mapping==='standard'){pad=pads[i];break;}
      }}catch{}
      if(pad){
        const axis=(a,b)=>{const r=Math.hypot(a,b),q=clamp((r-.16)/.84,0,1)/Math.max(r,.001);return [a*q,b*q];};
        const [a,b]=axis(pad.axes[0]||0,pad.axes[1]||0),[cx,cy]=axis(pad.axes[2]||0,pad.axes[3]||0);
        padLook=cx!==0||cy!==0;if(padLook)viewChangedAt=t;
        side+=a;forward-=b;yaw-=cx*dt*2*navOptions.lookSensitivity;pitch=clamp(pitch-cy*dt*1.45*navOptions.lookSensitivity,-1.32,1.32);
      }
      const manual=Math.hypot(side,forward)>.003;
      if(restState){
        if(manual)exitRest();
        else if(camera.rotation.x!==pitch||camera.rotation.y!==yaw)camera.rotation.set(pitch,yaw,0,'YXZ');
        if(manual||turn!==0||padLook)wake(270);
      }else{
      if(manual){path=[];arrival=null;pathGoal=null;stallTimer=0;}
      const input=Math.max(1,Math.hypot(side,forward)),speed=navOptions.walkSpeed*(held.has('ShiftLeft')||held.has('ShiftRight')?1.26:1);
      const eyeYaw=camera.rotation.y;
      let tx=(side*Math.cos(eyeYaw)-forward*Math.sin(eyeYaw))*speed/input;
      let tz=(-side*Math.sin(eyeYaw)-forward*Math.cos(eyeYaw))*speed/input;
      if(path.length){
        let p=path[0],dx=p.x-body.x,dz=p.y-body.z,d=Math.hypot(dx,dz);
        if(d<.080){path.shift();p=path[0];if(p){dx=p.x-body.x;dz=p.y-body.z;d=Math.hypot(dx,dz);}
          else if(arrival){
            const a=arrival;arrival=null;pathGoal=null;vel.set(0,0);
            if(a.rest)applyRest(a.rest);
            else transition={from:camera.position.clone(),to:a.position,qa:camera.quaternion.clone(),qb:a.quaternion,elapsed:0,duration:.48};
          }else pathGoal=null;
        }
        if(p){const v=navOptions.walkSpeed*clamp(d/(path.length===1?.42:.24),.18,1);tx=dx/Math.max(d,.001)*v;tz=dz/Math.max(d,.001)*v;}
      }
      let settling=vel.lengthSq()>.0001;
      if(!settling&&navSettling&&!manual&&!path.length){
        // A release can stop velocity before another physics substep. Once the
        // eye is already at floor height, clear the latch instead of probing
        // the terrain for every stationary turn until the next walk.
        settling=navSettling=Math.abs(body.y-(floorAt(body.x,body.z)+EYE))>.004;
      }
      const moving0=manual||path.length>0||settling||escape;
      if(moving0||Math.abs(bob)>.001)acc=Math.min(.24,acc+dt);else{acc=0;prevBody.copy(body);}
      while(acc>=STEP){
        prevBody.copy(body);
        const moving=manual||path.length>0;
        if(moving)navSettling=true;
        const response=moving?12.0:30.0;
        vel.x=damp(vel.x,tx,response,STEP);vel.y=damp(vel.y,tz,response,STEP);
        if(!moving&&vel.lengthSq()<.00004)vel.set(0,0);
        if(moving||vel.lengthSq()>.00004||escape||navSettling){
          const beforeX=body.x,beforeZ=body.z;
          stepMotion(vel.x*STEP,vel.y*STEP,STEP);
          const traveled=Math.hypot(body.x-beforeX,body.z-beforeZ);
          const foot=floorAt(body.x,body.z),wantY=foot+EYE;
          body.y=damp(body.y,wantY,10.4,STEP);
          body.y=clamp(body.y,foot+1.22,foot+1.85);if(!moving&&Math.abs(wantY-body.y)<.005)navSettling=false;
          if(path.length){
            stallTimer=traveled<.0004?stallTimer+STEP:Math.max(0,stallTimer-STEP*2);
            if(stallTimer>.65&&pathGoal){
              const replacement=replans++<2?pathTo(...pathGoal):[];
              if(replacement.length)path=replacement;else{path=[];arrival=null;pathGoal=null;signal('navigation',{message:'前方被挡住了'});}
              stallTimer=0;
            }
          }
          phase+=traveled*6.4;
          const amplitude=navOptions.headBob&&!reducedMotion.matches?Math.min(.008,vel.length()*.0045)*Math.min(1,traveled/.01):0;
          bob=damp(bob,Math.sin(phase)*amplitude,11,STEP);
        }else bob=damp(bob,0,13,STEP);
        acc-=STEP;
      }
      camera.position.copy(prevBody).lerp(body,clamp(acc/STEP,0,1));camera.position.y+=bob;
      const looking=turn!==0||Math.abs(yaw-camera.rotation.y)>.00001||Math.abs(pitch-camera.rotation.x)>.00001;
      if(camera.rotation.x!==pitch||camera.rotation.y!==yaw)camera.rotation.set(pitch,yaw,0,'YXZ');
      if(moving0||looking||Math.abs(bob)>.001)wake(270);
      }
    }
    // Input/simulation still runs on the display's animation clock. Drawing is
    // independently budgeted: a 120 Hz iPad is not asked to rasterize the estate
    // 120 times per second. A settled room need not render continuously.
    const moving=!!transition||!!path.length||vel.lengthSq()>.0002||sticks.lengthSq()>.0002||t-viewChangedAt<180||held.size>0;
    perfMoving=moving;renderer.userData.fxMoving=moving;renderer.userData.fxPerfScale=autoScale;camera.userData.fxPerfScale=autoScale;camera.userData.fxMoving=moving;camera.userData.fxQuality=quality;
    const zone=zoneAt(camera.position.x,camera.position.z),outside=zone==='outdoors';
    const windowVisible=zone==='hall'&&camera.getWorldDirection(facing).x<-.30;
    const animateOutside=outside||windowVisible||envState.weather==='rain'||envState.weather==='snow';
    // Quality chooses pixels, sampling and lighting, not response latency.
    // Idle work stays budgeted without holding the first turn behind an idle deadline.
    const active=moving&&overlayMode!=='dialog';
    if(!active&&previousMotion){previousMotion=false;scaleGovernor.reset();}
    const fps=overlayMode==='dialog'?(dirty?5:4):active?MOTION_HZ:
      animateOutside?(quality==='low'?17:20):candleLit?14:dirty?6:4;
    if(!paintClock.due(t,fps))return;
    if(renderer.shadowMap.enabled&&envShadowAt&&t>=envShadowAt){envShadowAt=0;updateShadowFocus(true);}
    if(shadowDue&&t>shadowDue){if(sun.castShadow){renderer.shadowMap.needsUpdate=true;sun.shadow.needsUpdate=true;}shadowDue=0;}
    const previous=lastPaint;const frameDt=clamp((t-previous||16)/1000,0,.225);lastPaint=t;dirty=false;
    const start=performance.now();
    onFrame?.(frameDt,camera);
    candle?.update(frameDt);skySystem?.update(frameDt);
    if(envState.weather==='rain'||envState.weather==='snow')precipitation.update(frameDt,envState,quality==='ultra'||quality==='high',quality!=='low',camera.position);
    updateReflection();lightBudget.update(camera,zoneAt);updateShadowFocus();
    if(outdoorActive&&sun.castShadow&&!moving&&!softwareGPU&&(quality==='high'||quality==='ultra')&&t-dynamicShadowT>1200){
      dynamicShadowT=t;sun.shadow.needsUpdate=true;renderer.shadowMap.needsUpdate=true;
    }
    // Asynchronous timer query if supported: never synchronous gl.finish/readback.
    if(gpuQuery&&gpuExt){
      try{if(gl.getQueryParameter(gpuQuery,gl.QUERY_RESULT_AVAILABLE)){
        if(!gl.getParameter(gpuExt.GPU_DISJOINT_EXT)){const ms=gl.getQueryParameter(gpuQuery,gl.QUERY_RESULT)/1e6;statsGpuMs=statsGpuMs?statsGpuMs*.68+ms*.32:ms;gpuSampleAt=performance.now();}
        gl.deleteQuery(gpuQuery);gpuQuery=null;
      }}catch{gpuQuery=null;gpuExt=null;}
    }
    let startedQuery=false;
    if(gpuExt&&!gpuQuery&&frames%6===0){try{gpuQuery=gl.createQuery();gl.beginQuery(gpuExt.TIME_ELAPSED_EXT,gpuQuery);startedQuery=true;}catch{gpuQuery=null;gpuExt=null;}}
    if(floatRT&&postScene){
      renderer.setRenderTarget(floatRT);renderer.render(scene,camera);
      renderStats={drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles};
      renderer.setRenderTarget(null);postMaterial.uniforms.hdrBridge.value=bridge?1:0;renderer.render(postScene,postCamera);
      if(bridge)presentHDR();
    }else{renderer.render(scene,camera);renderStats={drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles};}
    if(startedQuery){try{gl.endQuery(gpuExt.TIME_ELAPSED_EXT);}catch{}}
    frames++;statsPaints++;const submit=performance.now()-start;
    if(frames<=8)warmupSubmitMax=Math.max(warmupSubmitMax,submit);else statsPaintMs=statsPaintMs?statsPaintMs*.84+submit*.16:submit;
    // The first frame after idle/visibility changes is latency, not a motion
    // sample. Resize only on sustained pressure and slowly recover headroom.
    if(active){
      statsMotionPaints++;
      if(previousMotion&&previous){
        const gap=t-previous;
        statsInterval=statsInterval?statsInterval*.85+gap*.15:gap;
        if(adaptive&&frames>5){
          const gpu=gpuSampleAt&&t-gpuSampleAt<1200?statsGpuMs:0;
          const min=quality==='low'?.60:quality==='auto'?.57:quality==='high'?.60:.68;
          const action=scaleGovernor.observe(t,gap,submit,gpu,autoScale,min,
            quality==='auto'&&floatRT&&!bridge&&!balancedDirect);
          if(action==='direct'){
            balancedDirect=true;floatRT.dispose();floatRT=null;testedSample=-1;actualSampleKey='';
            wake(200);signal('display',getDiagnostics());
          }else if(action!==null){
            autoScale=action;syncSize();
          }
        }
      }
    }
    previousMotion=active;
    renderer.userData.fxFrameStats={submitMs:statsPaintMs,gpuMs:statsGpuMs,motionIntervalMs:statsInterval,pixelScale:autoScale};
  }

  const resizeObserver=new ResizeObserver(syncSize);resizeObserver.observe(parent);
  candle=createCandle(scene,camera,renderer,{
    canGround:(x,z,y)=>Number.isFinite(worldNav.heightAt(x,z)),
    heightAt:(x,z)=>worldNav.heightAt(x,z),onChange:state=>{candleLit=state.lit;renderer.shadowMap.enabled=quality!=='low';signal('candle',state);wake(240,true);}
  });
  candle.setQuality(quality,coarse);candle.setOccluders(obstacles);candleLit=!!candle.getState().lit;
  skySystem=createSkyEnvironment(renderer,scene,{enableProbes:true,onReady:()=>{reflectRevision++;updateReflection(true);wake(200,false);}});
  skySystem.setQuality(quality);lightBudget.setQuality(quality);lightBudget.refresh();
  syncSize();setEnvironment(envState);
  async function prepare({budgetMs=1000}={}){
    if(running||disposed||prepared)return {prepared:!!prepared};
    lightBudget.refresh();lightBudget.setQuality(quality);lightBudget.update(camera,zoneAt,true);textureFidelity(true);prepared=true;
    // Where genuinely parallel shader compilation is advertised, move first
    // material variant compilation off the user's first swipe and into loading.
    // Do not force synchronous shader warmups on unsupported hardware.
    if(softwareGPU||!renderer.compileAsync||!gl.getExtension('KHR_parallel_shader_compile'))return {prepared:true,parallel:false};
    // Large estates can have hundreds of material variants; even issuing all
    // asynchronous compile commands at once can monopolize a mobile main thread.
    // Cap warm-up to genuinely small scenes; let the paced render loop compile
    // visible LODs lazily in the full estate rather than stalling the loading page.
    const materials=new Set();scene.traverse(o=>{if(o.isMesh&&o.material)for(const m of (Array.isArray(o.material)?o.material:[o.material]))materials.add(m);});
    if(materials.size>72)return {prepared:true,parallel:false,reason:'large-scene-lazy'};

    const target=renderer.getRenderTarget();let timer;
    try{
      if(floatRT)renderer.setRenderTarget(floatRT);
      const task=renderer.compileAsync(scene,camera).catch(()=>false);
      await Promise.race([task,new Promise(resolve=>{timer=setTimeout(resolve,clamp(budgetMs,200,1600));})]);
      return {prepared:true,parallel:true};
    }finally{clearTimeout(timer);renderer.setRenderTarget(target);}
  }
  function start(callback){
    if(typeof callback==='function')onFrame=callback;
    if(running||disposed)return;running=true;if(!prepared){lightBudget.refresh();lightBudget.setQuality(quality);lightBudget.update(camera,zoneAt,true);textureFidelity(true);}resetClocks();wake(750,true);frameId=requestAnimationFrame(loop);setupHDR();
  }
  function stop(){running=false;cancelAnimationFrame(frameId);clearInputs();}
  function setHDR(v='auto'){hdrOpt=v==='off'?'off':'auto';return setupHDR();}
  function dispose(){
    if(disposed)return;disposed=true;++hdrToken;stop();observers.forEach(fn=>fn());resizeObserver.disconnect();
    if(bridge)dropBridge('',bridge);skySystem?.dispose();lightBudget.dispose();candle?.dispose();precipitation.dispose();floatRT?.dispose();postGeometry?.dispose();postMaterial?.dispose();
    sun.shadow.map?.dispose();renderer.dispose();glCanvas.remove();nav.remove();hover.remove();parent.classList.remove('fx-engine');
  }
  const getCandle=()=>{const s=candle.getState();return {...s,carried:s.held};};
  function setCandle(next={}){
    if(typeof next.carried==='boolean'||typeof next.held==='boolean'){
      const held=next.carried??next.held;
      if(held)candle.pick();else if(candle.getState().held){if(next.position)candle.placeAt(next.position);else candle.centerPlace();}
    }
    if(typeof next.lit==='boolean'&&candle.canReach())candle.setLit(next.lit);
    if(next.placing===true)candle.beginPlacement();else if(next.placing===false)candle.cancelPlacement();
    return getCandle();
  }
  return {scene,camera,renderer,prepare,start,stop,dispose,goTo,resetView:()=>goTo(ORIGIN,SUBJECT,.8),setQuality,setHDR,
    candle,getCandle,setCandle,enterRest,setRestPose:enterRest,exitRest,standUp:exitRest,getRestState,setFov,getFov:()=>navOptions.fov,setRenderScale,setAntialiasing,setAdaptive,getPerformance,refreshTextureFidelity:()=>textureFidelity(true),setNightMode:mode=>setEnvironment({nightMode:mode}),setInputEnabled,setImmersive,setEnvironment,setCookingState,getEnvironment:()=>({...envState}),setOverlayMode,setColliders,setWalkable,walkTo,setDynamicColliders:boxes=>worldNav.setDynamicColliders(boxes),
    setNavigationOptions,getNavigationOptions:()=>({...navOptions}),setPlacementHandler,setHoverEnabled,getRecommendedQuality,getDiagnostics,getCapabilities:getDiagnostics,
    invalidate:(shadow=false)=>wake(1000,shadow),getInputEnabled:()=>enabled};
}
