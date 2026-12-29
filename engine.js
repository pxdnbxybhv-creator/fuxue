// 拂雪 · 江南四时，a quiet first-person camera.
// Scene coordinates and all velocities are in metres and seconds.
import * as THREE from 'three';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const EYE = 1.58, BODY = .19, STEP=1/100;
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
uniform sampler2D image; uniform sampler2D eyeDepth; uniform vec2 invProjection; uniform float contact; uniform float contactSamples; uniform float hdrBridge; uniform float sceneExposure;
varying vec2 tex;
vec3 srgb(vec3 c) {
  return mix(12.92*c, 1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(vec3(.0031308),c));
}
// A metric, fixed-radius contact term: unlike a vignette or depth-edge filter,
// front-facing planar surfaces stay unchanged. Eight stable local depth taps.
vec3 pointAt(vec2 uv) {
  float z=texture2D(eyeDepth,uv).r;
  float d=.035*45./(45.-(45.-.035)*z);
  return vec3((uv*2.-1.)*invProjection*d,-d);
}
float localContact() {
  if(contact<.01)return 1.;
  vec3 p=pointAt(tex),nx=dFdx(p),ny=dFdy(p);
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
void main(){
  vec3 c = max(texture2D(image,tex).rgb * sceneExposure * localContact(), 0.);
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

// Equirectangular lighting is generated analytically like a studio capture:
// a broad papered side window, a narrow upper clerestory and warm timber bounce.
// All pixels are original, in linear radiance; porcelain sees a real prefiltered reflection.
function chamberEnvironment(renderer, mode='day') {
  const lamp=mode==='night', dusk=mode==='dusk', overcast=mode==='cloudy';
  const w=256, h=128, data=new Uint16Array(w*h*4), half=THREE.DataUtils.toHalfFloat;
  for(let j=0;j<h;j++) {
    const lat=((j+.5)/h-.5)*Math.PI, y=Math.sin(lat), latCos=Math.cos(lat);
    for(let i=0;i<w;i++) {
      const phi=((i+.5)/w-.5)*2*Math.PI, x=Math.cos(phi)*latCos,z=Math.sin(phi)*latCos;
      const wall=.17+.15*Math.max(y,0), sky=.12*Math.max(y,0);
      const aperture = x<-.38 ? Math.exp(-1.4*Math.pow(Math.abs((y-.29)/.41),6)-1.2*Math.pow(Math.abs((z-.04)/.68),6)) : 0;
      const mullion = .72 + .28 * Math.min(1,Math.abs(Math.sin((z+.07)*14))*5);
      const daylight=aperture*mullion*(lamp?.035:dusk?.94:overcast?1.25:2.9);
      const warmGlow=lamp ? 1.15*Math.exp(-3.8*((x+.20)**2+(z-.89)**2+(y-.48)**2))+
        .65*Math.exp(-8*((x+.34)**2+(z+.36)**2+(y-.08)**2)):0;
      const warm=dusk?[1.34,.85,.57]:[.93,.99,1.08];
      const ambient=lamp?.23:dusk?.57:overcast?.95:1;
      const bounce=.10*Math.max(-y,0);
      const n=(j*w+i)*4;
      data[n]=half((wall+sky+bounce*1.6)*ambient+daylight*warm[0]+warmGlow);
      data[n+1]=half((wall*.89+sky+bounce*.95)*ambient+daylight*warm[1]+warmGlow*.65);
      data[n+2]=half((wall*.74+sky*1.25+bounce*.55)*ambient+daylight*warm[2]+warmGlow*.29);
      data[n+3]=half(1);
    }
  }
  const tex=new THREE.DataTexture(data,w,h,THREE.RGBAFormat,THREE.HalfFloatType);
  tex.mapping=THREE.EquirectangularReflectionMapping; tex.colorSpace=THREE.LinearSRGBColorSpace;
  tex.needsUpdate=true;
  const pmrem=new THREE.PMREMGenerator(renderer);
  try{
    const env=pmrem.fromEquirectangular(tex);
    return env;
  }finally{tex.dispose();pmrem.dispose();}
}

function makeLights(scene, renderer, coarse) {
  // Overcast sky is the broad fill. A lower winter sun makes the primary cast shadows.
  const sky=new THREE.HemisphereLight(0xe9eef1,0x8e725b,.86);
  const sun=new THREE.DirectionalLight(0xffead1,2.25);
  sun.position.set(-7.1,3.65,.85); sun.target.position.set(.10,.75,-.86);
  sun.castShadow=true; sun.shadow.mapSize.set(coarse?1024:1536,coarse?1024:1536);
  Object.assign(sun.shadow.camera,{left:-5.1,right:5.1,top:4.5,bottom:-4.3,near:.1,far:19});
  sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias=.0055; sun.shadow.bias=-.000075; sun.shadow.radius=1.8;
  // Translucent paper produces a broad local fill that falls away into the shelves.
  // Two lights outside the walls approximate its elongated opening, without extra shadow maps.
  const wallBounce=new THREE.PointLight(0xffeee0,7.0,14,2),upperBounce=new THREE.PointLight(0xeaf2ff,6.0,14,2);
  wallBounce.position.set(-5.55,1.90,1.15);upperBounce.position.set(-5.35,2.45,-1.45);
  const ceilingBounce=new THREE.DirectionalLight(0xc7d8e5,.27);
  ceilingBounce.position.set(2.1,2.80,-.6); ceilingBounce.target.position.set(.2,.8,.4);
  scene.add(sky,sun,sun.target,wallBounce,upperBounce,ceilingBounce,ceilingBounce.target);
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false; renderer.shadowMap.needsUpdate=true;
  const lamps=new THREE.Group();lamps.name='夜读灯光';
  const nightFill=new THREE.HemisphereLight(0x9eb3cf,0x32271a,0);
  const wick=(x,y,z,c)=>{const l=new THREE.PointLight(c,0,7.5,2);l.position.set(x,y,z);lamps.add(l);return l;};
  const wallLampA=wick(-.42,2.44,2.87,0xffc186),wallLampB=wick(-3.18,2.44,2.87,0xffc186);
  // Coordinates correspond to the paper shade on the study table (if present).
  const deskLamp=wick(-1.07,1.072,-.965,0xffd39e),artLamp=wick(4.006,.955,1.37,0xffc98b);
  scene.add(lamps,nightFill);
  return {sun,sky,wallBounce,upperBounce,ceilingBounce,nightFill,wallLampA,wallLampB,deskLamp,artLamp};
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
  const limit=coarse?680:1000,positions=new Float32Array(limit*6),flakes=new Float32Array(limit*3);
  const particles=Array.from({length:limit},(_,i)=>({x:-4.86-Math.random()*13,y:Math.random()*5.65-.4,z:Math.random()*18-9,p:Math.random()*7,s:.8+Math.random()*.5}));
  const rainGeo=new THREE.BufferGeometry();rainGeo.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));
  const rainMat=new THREE.LineBasicMaterial({color:0xbed2df,transparent:true,opacity:.31,depthWrite:false});
  const rain=new THREE.LineSegments(rainGeo,rainMat);rain.frustumCulled=false;rain.visible=false;rain.renderOrder=2;
  const c=document.createElement('canvas');c.width=c.height=32;const ctx=c.getContext('2d');
  if(ctx){const a=ctx.createRadialGradient(16,16,0,16,16,15.8);a.addColorStop(0,'rgba(255,255,255,.95)');a.addColorStop(.45,'rgba(255,255,255,.83)');a.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=a;ctx.fillRect(0,0,32,32);}
  const dust=new THREE.CanvasTexture(c);
  const snowGeo=new THREE.BufferGeometry();snowGeo.setAttribute('position',new THREE.BufferAttribute(flakes,3).setUsage(THREE.DynamicDrawUsage));
  const snowMat=new THREE.PointsMaterial({color:0xfcf7f0,map:dust,size:.034,transparent:true,opacity:.88,alphaTest:.04,depthWrite:false,sizeAttenuation:true});
  const snow=new THREE.Points(snowGeo,snowMat);snow.visible=false;snow.frustumCulled=false;snow.renderOrder=3;
  scene.add(rain,snow);
  let t=0;
  function update(dt,env,high,enabled){
    rain.visible=env.weather==='rain';snow.visible=env.weather==='snow';
    if(!rain.visible&&!snow.visible)return;
    t+=dt;
    const count=enabled?(high?limit:Math.floor(limit*.70)):Math.floor(limit*.37);
    rainGeo.setDrawRange(0,count*2);snowGeo.setDrawRange(0,count);
    const dim=.42+.58*env.light;
    rainMat.opacity=.36*dim;snowMat.opacity=.89*dim;
    for(let i=0;i<count;i++){
      const p=particles[i];
      p.y-=dt*(rain.visible?7.2: .65)*p.s;
      p.x+=dt*(rain.visible?.68:.27+.14*Math.sin(t+p.p));
      p.z+=dt*(rain.visible?.33:.14*Math.cos(t*.8+p.p));
      if(p.y<-.58||p.x>-4.76||p.z>9.3){p.y=4.2+Math.random()*1.5;p.x=-4.86-Math.random()*13;p.z=Math.random()*18-9;}
      if(rain.visible){
        const j=i*6,len=.13*p.s;
        positions[j]=p.x;positions[j+1]=p.y;positions[j+2]=p.z;
        positions[j+3]=p.x-.014;positions[j+4]=p.y+len;positions[j+5]=p.z-.007;
      }else{
        const j=i*3;flakes[j]=p.x;flakes[j+1]=p.y;flakes[j+2]=p.z;
      }
    }
    if(rain.visible)rainGeo.attributes.position.needsUpdate=true;
    else snowGeo.attributes.position.needsUpdate=true;
  }
  return {update,dispose:()=>{scene.remove(rain,snow);rainGeo.dispose();snowGeo.dispose();rainMat.dispose();snowMat.dispose();dust.dispose();}};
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
    renderer=new THREE.WebGLRenderer({canvas:glCanvas,alpha:false,antialias:true,depth:true,stencil:false,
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
  const scene=new THREE.Scene();scene.background=new THREE.Color(0xaaa697);
  const camera=new THREE.PerspectiveCamera(55,1,.035,45);camera.rotation.order='YXZ';scene.add(camera);
  camera.position.set(...ORIGIN);camera.lookAt(...SUBJECT);
  const lights=makeLights(scene,renderer,coarse), {sun}=lights;
  const precipitation=buildPrecipitation(scene,coarse);
  let envState={hour:15.5,weather:'clear',season:'winter',light:1},environmentKey='';
  const environments=new Map();
  let maxMSAA=0,ultraMSAA=0,floatRT=null,postMaterial=null,postScene=null,postCamera=null,postGeometry=null;
  if(gl.getExtension('EXT_color_buffer_float')){
    try{
      // Check a real framebuffer: the extension alone is not proof every attachment works.
      floatRT=new THREE.WebGLRenderTarget(8,8,{type:THREE.HalfFloatType,format:THREE.RGBAFormat,
        colorSpace:THREE.LinearSRGBColorSpace,depthBuffer:true,stencilBuffer:false,
        minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:false});
      floatRT.depthTexture=new THREE.DepthTexture(8,8,THREE.UnsignedIntType);
      {
        const a=Array.from(gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES)||[]);
        const b=Array.from(gl.getInternalformatParameter(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,gl.SAMPLES)||[]);
        if(a.some(v=>v>=2)&&b.some(v=>v>=2))floatRT.samples=2;
        ultraMSAA=a.some(v=>v>=4)&&b.some(v=>v>=4)&&!coarse?4:floatRT.samples;
      }
      renderer.setRenderTarget(floatRT);
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE && floatRT.samples){
        // Some mobile drivers support half-floats but not their multisample/depth combination.
        renderer.setRenderTarget(null);floatRT.dispose();floatRT.samples=0;renderer.setRenderTarget(floatRT);
      }
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('FBO');
      maxMSAA=floatRT.samples;if(!maxMSAA)ultraMSAA=0;
      renderer.setRenderTarget(null);
      postGeometry=new THREE.BufferGeometry();postGeometry.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
      postMaterial=new THREE.ShaderMaterial({depthTest:false, depthWrite:false,toneMapped:false,
        uniforms:{image:{value:floatRT.texture},eyeDepth:{value:floatRT.depthTexture},invProjection:{value:new THREE.Vector2(1,1)},contact:{value:1},contactSamples:{value:8},hdrBridge:{value:0},sceneExposure:{value:exposure}},
        vertexShader:fullscreenVertex,fragmentShader:displayFragment});
      postScene=new THREE.Scene();const tri=new THREE.Mesh(postGeometry,postMaterial);tri.frustumCulled=false;
      postScene.add(tri);postCamera=new THREE.Camera();
    }catch{renderer.setRenderTarget(null);floatRT?.dispose();floatRT=null;}
  }


  let running=false,disposed=false,enabled=true,immersive=false,lost=false,frameId=0,lastTime=0,lastPaint=0,awakeUntil=0;
  let onFrame=null,dirty=true,quality='auto',autoScale=1,ratio=1,w=0,h=0,frames=0,shadowDue=0;
  let hdrOpt='auto',hdrToken=0,bridge=null,bridgeReason='';
  let renderStats={drawCalls:0,triangles:0},obstacles=[],transition=null,pointed=null;
  let placementHandler=null;
  // The walking body lives in metres, separate from the displayed,
  // sub-step-interpolated eye and its independent look target.
  const body=camera.position.clone(),prevBody=body.clone(),vel=new THREE.Vector2();
  let yaw=camera.rotation.y,pitch=camera.rotation.x,acc=0,phase=0,bob=0,escape=null,path=[],lastTap=null;
  let navArea={...roomBounds},groundHeight=()=>0,canWalk=null,customRoute=null;
  const navOptions={lookSensitivity:1,walkSpeed:1.82,headBob:!reducedMotion.matches,moveZone:.43};
  const pointers=new Map();let moveId=null,lookId=null;
  const syncBody=()=>{body.copy(camera.position);body.y-=bob;prevBody.copy(body);
    yaw=camera.rotation.y;pitch=camera.rotation.x;vel.set(0,0);acc=0;bob=0;escape=null;path=[];};
  const cancelTransition=()=>{if(transition){transition=null;syncBody();}};

  const held=new Set(),sticks=new THREE.Vector2(),ray=new THREE.Raycaster(),ndc=new THREE.Vector2();
  const observers=[],listen=(target,type,fn,opts)=>{target.addEventListener(type,fn,opts);observers.push(()=>target.removeEventListener(type,fn,opts));};
  const signal=(kind,value)=>onStatus?.({type:kind,value});
  const wake=(ms=1100,shadow=false)=>{dirty=true;awakeUntil=Math.max(awakeUntil,performance.now()+ms);
    if(shadow){renderer.shadowMap.needsUpdate=true;shadowDue=performance.now()+480;}};
  const hover=makeElement('div','fx-object-hint',{'aria-hidden':'true'});hover.hidden=true;
  const nav=makeElement('div','fx-stick',{'aria-label':'触屏行走：按住并朝要走的方向拖动','role':'group'});
  const disc=makeElement('span','fx-stick-ring'), dot=makeElement('span','fx-stick-nub');
  nav.setAttribute('aria-hidden','true');
  disc.append(dot);nav.append(disc);parent.append(nav,hover);

  function getRecommendedQuality(){
    if(softwareGPU||!floatRT||maxMSAA<2||textureLimit<4096)return 'auto';
    // This is a capability recommendation, not an iPad model or benchmark guess.
    if(reportedGPU&&textureLimit>=8192&&devicePixelRatio>=1.5)return 'ultra';
    return 'high';
  }
  function getDiagnostics(){
    return {mode:bridge?.valid?'HDR extended':floatRT?'HDR → SDR':'SDR',HDRScene:!!floatRT,
      nativeHDR:!!bridge?.valid,hdrDisplay:hdrScreen.matches,webgpu:!!navigator.gpu,hdrReason:bridgeReason,
      quality,recommendedQuality:getRecommendedQuality(),textureLimit,softwareGPU,environment:{...envState},immersive,nav:{position:body.toArray(),velocity:[vel.x,vel.y],look:[yaw,pitch],moving:vel.length()>.02,route:path.length,options:{...navOptions}},shadowResolution:sun.shadow.mapSize.x,msaa:floatRT?.samples||0,contactShading:!!postMaterial&&quality!=='low',pixelRatio:ratio,width:glCanvas.width,height:glCanvas.height,frames,
      ...renderStats,shadows:renderer.shadowMap.enabled,renderer:'WebGL2'};
  }
  function syncSize(){
    const rect=parent.getBoundingClientRect();
    const W=Math.max(1,Math.round(rect.width)),H=Math.max(1,Math.round(rect.height));
    const cap=quality==='ultra'?(coarse?2.8:3):quality==='high'?2:quality==='low'?1:(coarse?1.55:1.65);
    const pxBudget=quality==='ultra'?(coarse?5000000:8600000):quality==='high'?(coarse?4200000:4800000):quality==='low'?1000000:2300000;
    const next=Math.min(devicePixelRatio||1,cap,Math.sqrt(pxBudget/(W*H)),textureLimit/W,textureLimit/H)*(quality==='auto'?autoScale:1);
    const samples=quality==='low'?0:quality==='ultra'&&W*H*next*next<=5500000?ultraMSAA:maxMSAA;
    if(W===w&&H===h&&Math.abs(next-ratio)<.01){applySamples(samples);return;}
    w=W;h=H;ratio=next;renderer.setPixelRatio(next);renderer.setSize(w,h,false);
    camera.aspect=w/h;camera.fov=camera.aspect<.82?62:55;camera.updateProjectionMatrix();
    if(postMaterial){postMaterial.uniforms.invProjection.value.set(1/camera.projectionMatrix.elements[0],1/camera.projectionMatrix.elements[5]);}
    floatRT?.setSize(glCanvas.width,glCanvas.height);applySamples(samples);
    if(bridge){bridge.canvas.width=glCanvas.width;bridge.canvas.height=glCanvas.height;}
    wake();
  }
  function setEnvironment(next={}){
    const hour=Number.isFinite(Number(next.hour))&&next.hour!==null&&next.hour!==undefined?clamp(Number(next.hour),0,24):envState.hour;
    const season=SEASON[next.season]?next.season:envState.season;
    const weather=WEATHERS.includes(next.weather)?next.weather:next.weather==='cloud'?'cloudy':envState.weather;
    const solar=solarClock(hour,season);
    const skyGlow=clamp((solar.up+.105)/.39,0,1),day=skyGlow*skyGlow*(3-2*skyGlow);
    const twilight=clamp((solar.up+.115)/.45,0,1);
    const diffuse={clear:1,cloudy:.76,rain:.55,snow:.83,fog:.63}[weather];
    const direct={clear:1,cloudy:.21,rain:.065,snow:.11,fog:.045}[weather];
    const lamp=1-clamp((solar.up+.06)/.30,0,1),lampOn=lamp*lamp*(3-2*lamp);
    envState={hour,weather,season,light:day,lampOn};
    // Interpolate physically meaningful light groups. The sun uses the actual westward
    // solar component; non-west-facing hours receive mostly soft window illumination.
    const west=Math.max(.035,solar.west);
    const dir=new THREE.Vector3(-west,Math.max(.10,solar.up),solar.south*.82).normalize();
    sun.position.copy(sun.target.position).addScaledVector(dir,11);
    const warm=clamp((.48-solar.up)/.45,0,1);
    sun.color.set(0xfff5e9).lerp(new THREE.Color(0xffbc83),warm*.86);
    sun.intensity=2.65*direct*day*clamp(west*2,0,1);
    lights.sky.color.set(SEASON[season].temperature).lerp(new THREE.Color(0xd6dae8),weather==='clear'?.08:.52);
    lights.sky.intensity=.77*day*diffuse;
    lights.sky.groundColor.set(season==='summer'?0x85836e:season==='winter'?0x8f7866:0x8c8067);
    lights.wallBounce.color.set(0xffeee0).lerp(new THREE.Color(0xb9c9e0),weather==='clear'?.09:.64);
    lights.upperBounce.color.set(weather==='clear'?0xeaf2ff:0xd9e2ef);
    lights.wallBounce.intensity=7.0*day*diffuse;lights.upperBounce.intensity=6.2*day*diffuse;
    lights.ceilingBounce.intensity=.23*day*diffuse+.02;
    lights.nightFill.intensity=.095*lampOn;
    lights.wallLampA.intensity=3.25*lampOn;lights.wallLampB.intensity=3.45*lampOn;
    lights.deskLamp.intensity=1.65*lampOn;lights.artLamp.intensity=.85*lampOn;
    // Luminous surfaces are managed by the room/furniture modules; no artificial
    // bloom mask or full-screen tint is used for morning/evening.
    const skyColor=new THREE.Color(weather==='clear'?0xb7cbdc:weather==='snow'?0xd7dce0:weather==='fog'?0xb6c1c5:0x9eafbd);
    skyColor.lerp(new THREE.Color(0xe6a28c),weather==='clear'?warm*day*.44:0);
    const duskColor=new THREE.Color(0x354963).lerp(skyColor,twilight);
    const nightColor=new THREE.Color(0x10192b);
    scene.background.copy(nightColor).lerp(duskColor,clamp((solar.up+.20)/.27,0,1));
    const fogColor=new THREE.Color().copy(scene.background);
    const fogFar={clear:47,cloudy:31,rain:19,snow:23,fog:15.5}[weather];
    const fogNear={clear:19,cloudy:16,rain:10.5,snow:10.2,fog:9.3}[weather];
    scene.fog=new THREE.Fog(fogColor,fogNear,fogFar);
    // Low-frequency irradiance is switched at a few meaningful weather/lighting
    // ranges. Prefilter once per range, then reuse; slider scrubbing doesn't rebuild
    // the expensive cube map every fraction of an hour.
    const key=lampOn>.50?'night':weather!=='clear'?'cloudy':solar.up<.42?'dusk':'day';
    if(floatRT&&environmentKey!==key){
      try{
        if(!environments.has(key))environments.set(key,chamberEnvironment(renderer,key));
        scene.environment=environments.get(key).texture;environmentKey=key;
      }catch{/* Direct PBR light works if PMREM creation is unavailable. */}
    }
    scene.environmentIntensity=key==='night'?(.35+.14*day):(.32+.46*day*diffuse);
    const exp=exposure*(.94+.23*lampOn+(weather==='rain'?.07:0));
    renderer.toneMappingExposure=exp;
    if(postMaterial)postMaterial.uniforms.sceneExposure.value=exp;
    precipitation.update(0,envState,quality==='ultra'||quality==='high',quality!=='low');
    wake(1800,true);signal('environment',getDiagnostics());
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
    if(hdrOpt==='off'||!floatRT||!hdrScreen.matches||!navigator.gpu){
      bridgeReason=hdrOpt==='off'?'已选择兼容输出':!hdrScreen.matches?'屏幕未报告高动态范围':'当前浏览器未提供可验证的 HDR 画布';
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
    obstacles=(Array.isArray(boxes)?boxes:boxes?.colliders||[]).filter(b=>b?.min&&b?.max);
  }
  function setWalkable(spec={}){
    const b=spec.bounds||spec;navArea={...roomBounds};
    for(const k of Object.keys(roomBounds))if(Number.isFinite(b[k]))navArea[k]=b[k];
    if(navArea.minX>=navArea.maxX||navArea.minZ>=navArea.maxZ)navArea={...roomBounds};
    groundHeight=typeof spec.heightAt==='function'?spec.heightAt:()=>0;
    canWalk=typeof spec.canWalk==='function'?spec.canWalk:null;
    customRoute=typeof spec.route==='function'?spec.route:null;
    path=[];escape=null;
  }
  function setNavigationOptions(opt={}){
    if(Number.isFinite(opt.lookSensitivity))navOptions.lookSensitivity=clamp(opt.lookSensitivity,.35,2.6);
    if(Number.isFinite(opt.walkSpeed))navOptions.walkSpeed=clamp(opt.walkSpeed,.7,3.6);
    if(Number.isFinite(opt.moveZone))navOptions.moveZone=clamp(opt.moveZone,.30,.60);
    if(typeof opt.headBob==='boolean')navOptions.headBob=opt.headBob;
    return {...navOptions};
  }
  const limitX=x=>clamp(x,navArea.minX,navArea.maxX),limitZ=z=>clamp(z,navArea.minZ,navArea.maxZ);
  const floorAt=(x,z)=>{const v=groundHeight(x,z);return Number.isFinite(v)?v:0;};
  function blocked(x,z){
    if(x<navArea.minX||x>navArea.maxX||z<navArea.minZ||z>navArea.maxZ)return true;
    if(canWalk&&!canWalk(x,z,BODY))return true;
    const floor=floorAt(x,z);
    for(const b of obstacles){
      if(b.max.y<floor+.09||b.min.y>floor+1.79)continue;
      const nx=clamp(x,b.min.x,b.max.x),nz=clamp(z,b.min.z,b.max.z);
      if((nx-x)**2+(nz-z)**2<BODY*BODY)return true;
    }return false;
  }
  setColliders(colliders);
  function findEscape(dx,dz){
    for(let r=.055;r<2.1;r+=.055){
      let p=null,score=-Infinity;
      for(let i=0;i<24;i++){
        const a=i*Math.PI/12,x=limitX(body.x+Math.cos(a)*r),z=limitZ(body.z+Math.sin(a)*r);
        if(blocked(x,z))continue;
        const k=(x-body.x)*dx+(z-body.z)*dz;
        if(k>score){score=k;p=new THREE.Vector2(x,z);}
      }
      if(p)return p;
    }return null;
  }
  function stepMotion(dx,dz,dt){
    // A preset may put the eye above a tabletop. Begin stepping away continuously
    // rather than teleporting out of the nearest collider.
    if(!escape&&(Math.abs(dx)+Math.abs(dz)>.001)&&blocked(body.x,body.z))escape=findEscape(dx,dz);
    if(escape){
      const vx=escape.x-body.x,vz=escape.y-body.z,left=Math.hypot(vx,vz);
      if(left<.008||!blocked(body.x,body.z)){escape=null;return;}
      const q=Math.min(1,dt*1.28/Math.max(.001,left));
      body.x=limitX(body.x+vx*q);body.z=limitZ(body.z+vz*q);return;
    }
    const x=limitX(body.x+dx),z=limitZ(body.z+dz);
    if(!blocked(x,z)){body.x=x;body.z=z;return;}
    // Release the normal component and preserve tangential velocity: natural
    // wall/furniture slides, including diagonal approaches and narrow corners.
    if(Math.abs(dx)>=Math.abs(dz)){
      if(!blocked(x,body.z))body.x=x;else vel.x=0;
      if(!blocked(body.x,z))body.z=z;else vel.y=0;
    }else{
      if(!blocked(body.x,z))body.z=z;else vel.y=0;
      if(!blocked(x,body.z))body.x=x;else vel.x=0;
    }
  }
  function goTo(v,target,time=.72){
    if(v&&!v.isVector3&&!Array.isArray(v)&&typeof v==='object'){
      time=v.duration??time;target=v.target??v.lookAt;v=v.position;
    }
    const to=vec(v,ORIGIN);to.x=limitX(to.x);to.z=limitZ(to.z);
    to.y=clamp(to.y,floorAt(to.x,to.z)+.65,floorAt(to.x,to.z)+2.20);
    const destination=vec(target,SUBJECT);
    const ghost=new THREE.PerspectiveCamera();ghost.up.copy(camera.up);ghost.position.copy(to);ghost.lookAt(destination);
    const seconds=reducedMotion.matches?0:clamp(Number.isFinite(time)?time:.72,0,4);
    vel.set(0,0);path=[];escape=null;acc=0;bob=0;
    if(!seconds){camera.position.copy(to);camera.quaternion.copy(ghost.quaternion);transition=null;syncBody();}
    else transition={from:camera.position.clone(),to,qa:camera.quaternion.clone(),qb:ghost.quaternion.clone(),elapsed:0,duration:seconds};
    wake(seconds*1000+300);
  }
  function hideStick(){sticks.set(0,0);dot.style.transform='';nav.removeAttribute('data-active');nav.style.left='';nav.style.top='';nav.style.bottom='';nav.style.transform='';}
  function clearInputs(){
    held.clear();pointers.clear();moveId=lookId=null;hideStick();vel.set(0,0);path=[];escape=null;lastTap=null;acc=0;
    if(!transition)syncBody();
  }
  function setInputEnabled(value){enabled=!!value;clearInputs();nav.hidden=!enabled;hover.hidden=true;wake(600,true);}
  function setImmersive(value){
    immersive=!!value;hover.hidden=true;parent.classList.toggle('fx-immersive',immersive);
    glCanvas.classList.remove('fx-can-pick');clearInputs();
    glCanvas.setAttribute('aria-label',immersive?'拂雪沉浸模式；左侧任意处拖动行走，右侧滑动环顾。按 Escape 或使用退出手势返回控件。':'拂雪三维书房。左侧拖动行走，右侧拖动环顾，双指可同时操作；电脑 WASD 移步。点藏书取阅。');
    wake();
  }
  const isTextFocus=e=>e.target?.closest?.('input,textarea,select,button,a,dialog,[contenteditable="true"],[role="dialog"]');
  const pickables=[];
  function pickAt(x,y){
    const r=glCanvas.getBoundingClientRect();
    if(!r.width||!r.height)return null;
    camera.updateMatrixWorld(true);ndc.set((x-r.left)/r.width*2-1,-(y-r.top)/r.height*2+1);ray.setFromCamera(ndc,camera);
    ray.near=.02;ray.far=12;pickables.length=0;
    scene.traverseVisible(o=>{if(o.isMesh&&!o.userData.pickThrough&&!o.userData.ignorePick)pickables.push(o);});
    const hits=ray.intersectObjects(pickables,false);
    for(const hit of hits){
      const ob=hit.object;
      if(ob.material?.visible===false||ob.material?.transparent&&ob.material?.opacity<.07)continue;
      let node=ob;
      while(node&&!node.userData.interact)node=node.parent;
      if(node)return {meta:node.userData.interact,object:node,hit};
      // Opaque environment blocks selection behind it.
      return null;
    }
    return null;
  }
  function directPath(fromX,fromZ,toX,toZ){
    const n=Math.max(1,Math.ceil(Math.hypot(toX-fromX,toZ-fromZ)/.09));
    for(let i=1;i<=n;i++)if(blocked(fromX+(toX-fromX)*i/n,fromZ+(toZ-fromZ)*i/n))return false;
    return true;
  }
  // Small indoor navigation grid, original implementation. Paths use the same
  // body collider and can't cross a narrow diagonal gap even if a ray can see it.
  function pathTo(x,z){
    if(customRoute){const way=customRoute(body.x,body.z,x,z);return Array.isArray(way)?way.map(p=>new THREE.Vector2(...p)):[];}
    x=limitX(x);z=limitZ(z);
    if(blocked(x,z))return [];
    if(directPath(body.x,body.z,x,z))return [new THREE.Vector2(x,z)];
    const unit=.245,nx=Math.ceil((navArea.maxX-navArea.minX)/unit),nz=Math.ceil((navArea.maxZ-navArea.minZ)/unit);
    if(nx*nz>8000)return [];
    const at=i=>[limitX(navArea.minX+(i%nx+.5)*unit),limitZ(navArea.minZ+(Math.floor(i/nx)+.5)*unit)];
    const idx=(a,b)=>clamp(Math.floor((a-navArea.minX)/unit),0,nx-1)+nx*clamp(Math.floor((b-navArea.minZ)/unit),0,nz-1);
    let start=idx(body.x,body.z),end=idx(x,z);
    if(blocked(...at(start)))return [];
    const dist=(i,j)=>Math.hypot((i%nx)-(j%nx),Math.floor(i/nx)-Math.floor(j/nx));
    const g=new Float32Array(nx*nz).fill(Infinity),parent=new Int32Array(nx*nz).fill(-1),closed=new Uint8Array(nx*nz);
    const open=[start];g[start]=0;let best=start;
    while(open.length){
      let k=0,v=Infinity;
      for(let n=0;n<open.length;n++){const h=g[open[n]]+dist(open[n],end);if(h<v){v=h;k=n;}}
      const q=open.splice(k,1)[0];if(closed[q])continue;closed[q]=1;
      if(dist(q,end)<dist(best,end))best=q;if(q===end)break;
      const a=q%nx,b=Math.floor(q/nx),p=at(q);
      for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
        if(!dx&&!dz||a+dx<0||a+dx>=nx||b+dz<0||b+dz>=nz)continue;
        const n=(a+dx)+nx*(b+dz),point=at(n);
        if(closed[n]||!directPath(...p,...point))continue;
        const val=g[q]+Math.hypot(dx,dz);if(val<g[n]){g[n]=val;parent[n]=q;open.push(n);}
      }
    }
    if(best!==end||parent[best]<0)return [];
    const trail=[];for(let i=end;i!==start&&i>=0;i=parent[i])trail.unshift(at(i));trail.push([x,z]);
    let origin=[body.x,body.z],result=[];
    for(let i=0;i<trail.length;){
      let j=trail.length-1;while(j>i&&!directPath(...origin,...trail[j]))j--;
      if(!directPath(...origin,...trail[j]))return [];
      origin=trail[j];result.push(new THREE.Vector2(...origin));i=j+1;
    }
    return result;
  }
  function groundTap(x,y){
    const r=glCanvas.getBoundingClientRect();
    camera.updateMatrixWorld(true);ndc.set((x-r.left)/r.width*2-1,-(y-r.top)/r.height*2+1);ray.setFromCamera(ndc,camera);ray.near=.02;ray.far=45;
    pickables.length=0;scene.traverseVisible(o=>{if(o.isMesh&&!o.userData.ignorePick&&!o.userData.pickThrough)pickables.push(o)});
    const h=ray.intersectObjects(pickables,false).find(hit=>!(hit.object.material?.transparent&&hit.object.material?.opacity<.7));
    if(!h||Math.abs(h.point.y-floorAt(h.point.x,h.point.z))>.10)return false;
    cancelTransition();const route=pathTo(h.point.x,h.point.z);
    if(!route.length)return false;path=route;wake(1800);return true;
  }
  function setPlacementHandler(handler){placementHandler=typeof handler==='function'?handler:null;}
  function select(x,y,center=false,allowRoute=true){
    if(!enabled)return;
    if(placementHandler?.(x,y,{center})===true){lastTap=null;wake(900,true);return;}
    const h=pickAt(x,y);
    if(h){lastTap=null;if(!immersive||h.meta.type==='book'||h.meta.type==='tea'){(onInteract||onPick)?.(h.meta,h.object,h.hit);wake(900,true);}return;}
    if(center||!allowRoute)return;
    const now=performance.now();
    if(lastTap&&now-lastTap.time<530&&Math.hypot(lastTap.x-x,lastTap.y-y)<28){
      lastTap=null;groundTap(x,y);
    }else lastTap={x,y,time:now};
  }
  let hoverAt=0;
  function hoverAtPoint(e){
    if(e.pointerType!=='mouse'||!enabled||immersive||e.timeStamp-hoverAt<105)return;hoverAt=e.timeStamp;
    const h=pickAt(e.clientX,e.clientY);pointed=h;
    glCanvas.classList.toggle('fx-can-pick',!!h);hover.hidden=!h;
    if(h){hover.textContent=h.meta.label||h.meta.title||(h.meta.type==='book'?'取阅此书':'细看器物');}
  }
  function updateStick(p,x,y){
    const rect=parent.getBoundingClientRect(),radius=clamp(Math.min(rect.width,rect.height)*.087,40,68);
    let dx=x-p.cx,dy=y-p.cy,dist=Math.hypot(dx,dy);
    if(dist>radius*1.18){const excess=1-radius*1.18/dist;p.cx+=dx*excess;p.cy+=dy*excess;dx=x-p.cx;dy=y-p.cy;dist=Math.hypot(dx,dy);}
    const n=clamp((dist-radius*.11)/(radius*.89),0,1),strength=n*n*(2.2-1.2*n),denom=Math.max(dist,.001);
    sticks.set(dx/denom*strength,dy/denom*strength);
    nav.dataset.active='';nav.style.left=(p.cx-rect.left)+'px';nav.style.top=(p.cy-rect.top)+'px';nav.style.bottom='auto';nav.style.transform='translate(-50%,-50%)';
    const knob=Math.min(dist,radius*.66)/denom;
    dot.style.transform='translate('+Math.round(dx*knob)+'px,'+Math.round(dy*knob)+'px)';
    wake();
  }
  function lookBy(dx,dy,mouse){
    cancelTransition();
    const r=glCanvas.getBoundingClientRect(),scale=mouse?.0034:3.45/Math.max(300,Math.min(r.width,r.height));
    const boost=mouse?1:1+Math.min(.52,Math.hypot(dx,dy)/180);
    yaw-=dx*scale*boost*navOptions.lookSensitivity;
    pitch=clamp(pitch-dy*scale*boost*navOptions.lookSensitivity*(mouse?1:.85),-1.32,1.32);
    hover.hidden=true;wake();
  }
  listen(glCanvas,'pointerdown',e=>{
    if(!enabled||e.button>2||pointers.has(e.pointerId))return;
    const mouse=e.pointerType==='mouse',r=glCanvas.getBoundingClientRect();
    if(!mouse&&e.isPrimary&&pointers.size){pointers.clear();moveId=lookId=null;hideStick();}
    const left=!mouse&&(e.clientX-r.left)/r.width<navOptions.moveZone;
    let role=left&&moveId===null?'move':lookId===null?'look':null;
    if(!role)return;
    const p={id:e.pointerId,role,mouse,x:e.clientX,y:e.clientY,cx:e.clientX,cy:e.clientY,sx:e.clientX,sy:e.clientY,drag:false,tap:true,b:e.button};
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
      p.drag=true;p.tap=false;cancelTransition();if(p.role==='move'){path=[];escape=null;}
    }
    if(p.drag){
      if(p.role==='move')updateStick(p,e.clientX,e.clientY);
      else lookBy(dx,dy,p.mouse);
    }
    p.x=e.clientX;p.y=e.clientY;
  });
  function endPointer(e,cancel){
    const p=pointers.get(e.pointerId);if(!p)return;pointers.delete(e.pointerId);
    if(moveId===e.pointerId){moveId=null;hideStick();}
    if(lookId===e.pointerId)lookId=null;
    if(!cancel&&!p.drag&&p.tap&&p.b===0)select(e.clientX,e.clientY);
    wake(400);
  }
  listen(glCanvas,'pointerup',e=>endPointer(e,false));
  listen(glCanvas,'pointercancel',e=>endPointer(e,true));listen(glCanvas,'lostpointercapture',e=>endPointer(e,true));
  // On some Safari/Chromium multitouch sequences the primary pointer's release
  // may be coalesced. Empty touch lists make the operation unambiguously over;
  // clear residual thumb state while allowing the walking body to brake smoothly.
  const releaseTouches=e=>{if(e.touches?.length)return;for(const [id,p] of pointers)if(!p.mouse)pointers.delete(id);
    moveId=null;if(!pointers.has(lookId))lookId=null;hideStick();wake(550);};
  listen(window,'touchend',releaseTouches,{capture:false,passive:true});
  listen(window,'touchcancel',releaseTouches,{capture:false,passive:true});
  listen(glCanvas,'pointerleave',()=>{hover.hidden=true;pointed=null;});
  listen(glCanvas,'contextmenu',e=>e.preventDefault());
  const keys=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyE','ShiftLeft','ShiftRight']);
  listen(window,'keydown',e=>{
    if(!enabled||e.metaKey||e.ctrlKey||e.altKey||isTextFocus(e)||!keys.has(e.code))return;
    e.preventDefault();
    if(e.code==='KeyE'){if(!e.repeat){const r=glCanvas.getBoundingClientRect();select(r.left+r.width/2,r.top+r.height/2,true,false);}return;}
    held.add(e.code);cancelTransition();path=[];wake();
  });
  listen(window,'keyup',e=>{if(held.delete(e.code))wake(450);});
  listen(window,'blur',()=>clearInputs());
  listen(document,'visibilitychange',()=>{lastTime=lastPaint=0;clearInputs();if(!document.hidden)wake();});
  listen(parent,'pointerdown',()=>wake(950,true),{capture:true,passive:true});
  listen(glCanvas,'webglcontextlost',e=>{e.preventDefault();lost=true;signal('context','lost');});
  listen(glCanvas,'webglcontextrestored',()=>{lost=false;renderer.shadowMap.needsUpdate=true;wake(1800);signal('context','restored');});
  listen(hdrScreen,'change',()=>setupHDR());
  let testedSample=-1;
  function applySamples(requested){
    if(!floatRT||floatRT.samples===requested&&testedSample===requested)return;
    testedSample=requested;floatRT.dispose();floatRT.samples=requested;
    renderer.setRenderTarget(floatRT);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){
      renderer.setRenderTarget(null);floatRT.dispose();floatRT.samples=requested===ultraMSAA?maxMSAA:0;
      renderer.setRenderTarget(floatRT);
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){
        renderer.setRenderTarget(null);floatRT.dispose();floatRT.samples=0;
      }
      if(requested===ultraMSAA)ultraMSAA=floatRT.samples;
      if(requested===maxMSAA)maxMSAA=floatRT.samples;
    }
    renderer.setRenderTarget(null);
  }
  function setQuality(v){if(!['auto','high','ultra','low'].includes(v))return;
    quality=v;
    if(postMaterial){
      postMaterial.uniforms.contact.value=v==='low'?0:v==='ultra'?1.05:1;
      postMaterial.uniforms.contactSamples.value=v==='ultra'?16:8;
    }
    renderer.userData.fxQuality=v;
    const size=v==='ultra'?(coarse?3072:4096):v==='high'?2048:v==='low'?512:(coarse?1024:1536);
    if(sun.shadow.mapSize.x!==size){sun.shadow.map?.dispose();sun.shadow.map=null;sun.shadow.mapSize.set(Math.min(size,textureLimit),Math.min(size,textureLimit));}
    autoScale=1;renderer.shadowMap.enabled=v!=='low';renderer.shadowMap.needsUpdate=true;syncSize();wake();signal('quality',getDiagnostics());
  }
  let slow=0,fast=0;
  function loop(t){
    if(!running||disposed)return;frameId=requestAnimationFrame(loop);
    if(document.hidden||lost){lastTime=0;return;}
    const elapsed=lastTime?(t-lastTime)/1000:1/60;lastTime=t;
    const dt=clamp(elapsed,0,.2);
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
      let pad;try{pad=navigator.getGamepads?.()?.find?.(p=>p?.connected&&p.mapping==='standard');}catch{}
      if(!pad){try{pad=Array.from(navigator.getGamepads?.()||[]).find(p=>p?.connected&&p.mapping==='standard');}catch{}}
      if(pad){
        const axis=(a,b)=>{const r=Math.hypot(a,b),q=clamp((r-.16)/.84,0,1)/Math.max(r,.001);return [a*q,b*q];};
        const [a,b]=axis(pad.axes[0]||0,pad.axes[1]||0),[cx,cy]=axis(pad.axes[2]||0,pad.axes[3]||0);
        side+=a;forward-=b;yaw-=cx*dt*2*navOptions.lookSensitivity;pitch=clamp(pitch-cy*dt*1.45*navOptions.lookSensitivity,-1.32,1.32);
      }
      const manual=Math.hypot(side,forward)>.003;
      if(manual)path=[];
      const input=Math.max(1,Math.hypot(side,forward)),speed=navOptions.walkSpeed*(held.has('ShiftLeft')||held.has('ShiftRight')?1.26:1);
      const eyeYaw=camera.rotation.y;
      let tx=(side*Math.cos(eyeYaw)-forward*Math.sin(eyeYaw))*speed/input;
      let tz=(-side*Math.sin(eyeYaw)-forward*Math.cos(eyeYaw))*speed/input;
      if(path.length){
        let p=path[0],dx=p.x-body.x,dz=p.y-body.z,d=Math.hypot(dx,dz);
        if(d<.085){path.shift();p=path[0];if(p){dx=p.x-body.x;dz=p.y-body.z;d=Math.hypot(dx,dz);}}
        if(p){const v=navOptions.walkSpeed*clamp(d/(path.length===1?.42:.24),.18,1);tx=dx/Math.max(d,.001)*v;tz=dz/Math.max(d,.001)*v;}
      }
      const moving0=manual||path.length>0||vel.lengthSq()>.0001||escape;
      if(moving0||Math.abs(bob)>.001)acc=Math.min(.24,acc+dt);else{acc=0;prevBody.copy(body);}
      while(acc>=STEP){
        prevBody.copy(body);
        const moving=manual||path.length>0;
        const response=moving?11.5:17.5;
        vel.x=damp(vel.x,tx,response,STEP);vel.y=damp(vel.y,tz,response,STEP);
        if(!moving&&vel.lengthSq()<.00004)vel.set(0,0);
        if(moving||vel.lengthSq()>.00004||escape){
          const beforeX=body.x,beforeZ=body.z;
          stepMotion(vel.x*STEP,vel.y*STEP,STEP);
          const traveled=Math.hypot(body.x-beforeX,body.z-beforeZ);
          body.y=damp(body.y,floorAt(body.x,body.z)+EYE,5.8,STEP);
          phase+=traveled*6.4;
          const amplitude=navOptions.headBob&&!reducedMotion.matches?Math.min(.008,vel.length()*.0045)*Math.min(1,traveled/.01):0;
          bob=damp(bob,Math.sin(phase)*amplitude,11,STEP);
        }else bob=damp(bob,0,13,STEP);
        acc-=STEP;
      }
      camera.position.copy(prevBody).lerp(body,clamp(acc/STEP,0,1));camera.position.y+=bob;
      const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
      camera.rotation.y+=wrap(yaw-camera.rotation.y)*(1-Math.exp(-24*dt));
      camera.rotation.x=damp(camera.rotation.x,pitch,22,dt);camera.rotation.z=0;
      const looking=Math.abs(wrap(yaw-camera.rotation.y))>.00035||Math.abs(pitch-camera.rotation.x)>.00035||turn!==0;
      if(moving0||looking||Math.abs(bob)>.001)wake(270);
    }
    const active=t<awakeUntil,interval=active?0:enabled?(envState.weather==='rain'||envState.weather==='snow'?1000/24:1000/16):1000/6;
    if(!dirty&&t-lastPaint<interval)return;
    if(shadowDue&&t>shadowDue){renderer.shadowMap.needsUpdate=true;shadowDue=0;}
    const frameDt=clamp((t-lastPaint||16)/1000,0,.175);lastPaint=t;dirty=false;
    onFrame?.(frameDt,camera);
    precipitation.update(frameDt,envState,quality==='ultra'||quality==='high',quality!=='low');
    if(floatRT&&postScene){
      renderer.setRenderTarget(floatRT);renderer.render(scene,camera);
      renderStats={drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles};
      renderer.setRenderTarget(null);postMaterial.uniforms.hdrBridge.value=bridge?1:0;renderer.render(postScene,postCamera);
      if(bridge)presentHDR();
    }else{renderer.render(scene,camera);renderStats={drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles};}
    frames++;
    if(quality==='auto'&&active&&frames>36&&elapsed<.28){
      // Hysteresis: never oscillate rapidly and don't score idle throttling.
      if(elapsed>.035){slow++;fast=0;}else if(elapsed<.020){fast++;slow=Math.max(0,slow-1);}
      if(slow>42&&autoScale>.65){autoScale=Math.max(.65,autoScale-.12);slow=fast=0;syncSize();}
      if(fast>260&&autoScale<1){autoScale=Math.min(1,autoScale+.05);slow=fast=0;syncSize();}
    }
  }
  const resizeObserver=new ResizeObserver(syncSize);resizeObserver.observe(parent);
  syncSize();setEnvironment(envState);
  function start(callback){
    if(typeof callback==='function')onFrame=callback;
    if(running||disposed)return;running=true;lastTime=lastPaint=0;wake(2000,true);frameId=requestAnimationFrame(loop);setupHDR();
  }
  function stop(){running=false;cancelAnimationFrame(frameId);clearInputs();}
  function setHDR(v='auto'){hdrOpt=v==='off'?'off':'auto';return setupHDR();}
  function dispose(){
    if(disposed)return;disposed=true;++hdrToken;stop();observers.forEach(fn=>fn());resizeObserver.disconnect();
    if(bridge)dropBridge('',bridge);precipitation.dispose();for(const env of environments.values())env.dispose();environments.clear();floatRT?.dispose();postGeometry?.dispose();postMaterial?.dispose();
    sun.shadow.map?.dispose();renderer.dispose();glCanvas.remove();nav.remove();hover.remove();parent.classList.remove('fx-engine');
  }
  return {scene,camera,renderer,start,stop,dispose,goTo,resetView:()=>goTo(ORIGIN,SUBJECT,.8),setQuality,setHDR,
    setInputEnabled,setImmersive,setEnvironment,getEnvironment:()=>({...envState}),setColliders,setWalkable,
    setNavigationOptions,getNavigationOptions:()=>({...navOptions}),setPlacementHandler,getRecommendedQuality,getDiagnostics,getCapabilities:getDiagnostics,
    invalidate:(shadow=false)=>wake(1000,shadow),getInputEnabled:()=>enabled};
}
