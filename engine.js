// 拂雪 · winter windowlight and a quiet first-person camera.
// Scene coordinates and all velocities are in metres and seconds.
import * as THREE from 'three';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const EYE = 1.58, BODY = .19;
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
uniform sampler2D image; uniform sampler2D eyeDepth; uniform vec2 invProjection; uniform float contact; uniform float hdrBridge; uniform float sceneExposure;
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
  for(int i=0;i<8;i++){
    float t=float(i);
    float a=t*2.39996+.74;
    float radius=.032+t*.018;
    vec2 shift=vec2(cos(a),sin(a))*radius/(invProjection*(-2.*p.z));
    vec3 v=pointAt(clamp(tex+shift,vec2(.001),vec2(.999)))-p;
    float dist=length(v);
    float horizon=dot(v,n)/max(dist,.0001);
    occ+=smoothstep(.10,.72,horizon)*(1.-smoothstep(.065,.24,dist));
  }
  return 1.-min(.33,occ*.081)*contact;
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
function chamberEnvironment(renderer, scene) {
  const w=256, h=128, data=new Uint16Array(w*h*4), half=THREE.DataUtils.toHalfFloat;
  for(let j=0;j<h;j++) {
    const lat=((j+.5)/h-.5)*Math.PI, y=Math.sin(lat), latCos=Math.cos(lat);
    for(let i=0;i<w;i++) {
      const phi=((i+.5)/w-.5)*2*Math.PI, x=Math.cos(phi)*latCos,z=Math.sin(phi)*latCos;
      const wall=.17+.15*Math.max(y,0), sky=.12*Math.max(y,0);
      const aperture = x<-.38 ? Math.exp(-1.4*Math.pow(Math.abs((y-.29)/.41),6)-1.2*Math.pow(Math.abs((z-.04)/.68),6)) : 0;
      const mullion = .72 + .28 * Math.min(1,Math.abs(Math.sin((z+.07)*14))*5);
      const daylight=aperture*mullion*2.9;
      const bounce=.10*Math.max(-y,0);
      const n=(j*w+i)*4;
      data[n]=half(wall+sky+daylight*.93+bounce*1.6);
      data[n+1]=half(wall*.89+sky+daylight*.99+bounce*.95);
      data[n+2]=half(wall*.74+sky*1.25+daylight*1.08+bounce*.55);
      data[n+3]=half(1);
    }
  }
  const tex=new THREE.DataTexture(data,w,h,THREE.RGBAFormat,THREE.HalfFloatType);
  tex.mapping=THREE.EquirectangularReflectionMapping; tex.colorSpace=THREE.LinearSRGBColorSpace;
  tex.needsUpdate=true;
  const pmrem=new THREE.PMREMGenerator(renderer);
  try{
    const env=pmrem.fromEquirectangular(tex);
    scene.environment=env.texture;
    scene.environmentIntensity=.80;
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
  return sun;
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
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=exposure;
  const scene=new THREE.Scene();scene.background=new THREE.Color(0xaaa697);
  const camera=new THREE.PerspectiveCamera(55,1,.035,45);camera.rotation.order='YXZ';scene.add(camera);
  camera.position.set(...ORIGIN);camera.lookAt(...SUBJECT);
  const sun=makeLights(scene,renderer,coarse);
  let maxMSAA=0,environment=null,floatRT=null,postMaterial=null,postScene=null,postCamera=null,postGeometry=null;
  if(gl.getExtension('EXT_color_buffer_float')){
    try{
      // Check a real framebuffer: the extension alone is not proof every attachment works.
      floatRT=new THREE.WebGLRenderTarget(8,8,{type:THREE.HalfFloatType,format:THREE.RGBAFormat,
        colorSpace:THREE.LinearSRGBColorSpace,depthBuffer:true,stencilBuffer:false,
        minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:false});
      floatRT.depthTexture=new THREE.DepthTexture(8,8,THREE.UnsignedIntType);
      {
        const samples=gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES);
        if(samples?.some(v=>v>=2))floatRT.samples=2;
      }
      renderer.setRenderTarget(floatRT);
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE && floatRT.samples){
        // Some mobile drivers support half-floats but not their multisample/depth combination.
        renderer.setRenderTarget(null);floatRT.dispose();floatRT.samples=0;renderer.setRenderTarget(floatRT);
      }
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('FBO');
      maxMSAA=floatRT.samples;
      renderer.setRenderTarget(null);
      postGeometry=new THREE.BufferGeometry();postGeometry.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
      postMaterial=new THREE.ShaderMaterial({depthTest:false, depthWrite:false,toneMapped:false,
        uniforms:{image:{value:floatRT.texture},eyeDepth:{value:floatRT.depthTexture},invProjection:{value:new THREE.Vector2(1,1)},contact:{value:1},hdrBridge:{value:0},sceneExposure:{value:exposure}},
        vertexShader:fullscreenVertex,fragmentShader:displayFragment});
      postScene=new THREE.Scene();const tri=new THREE.Mesh(postGeometry,postMaterial);tri.frustumCulled=false;
      postScene.add(tri);postCamera=new THREE.Camera();
    }catch{renderer.setRenderTarget(null);floatRT?.dispose();floatRT=null;}
  }
  if(floatRT){try{environment=chamberEnvironment(renderer,scene);}catch{/* Direct light remains available. */}}

  let running=false,disposed=false,enabled=true,lost=false,frameId=0,lastTime=0,lastPaint=0,awakeUntil=0;
  let onFrame=null,dirty=true,quality='auto',autoScale=1,ratio=1,w=0,h=0,frames=0,shadowDue=0;
  let hdrOpt='auto',hdrToken=0,bridge=null,bridgeReason='';
  let renderStats={drawCalls:0,triangles:0},obstacles=[],transition=null,pointed=null,pressed=null;
  const held=new Set(),sticks=new THREE.Vector2(),ray=new THREE.Raycaster(),ndc=new THREE.Vector2();
  const observers=[],listen=(target,type,fn,opts)=>{target.addEventListener(type,fn,opts);observers.push(()=>target.removeEventListener(type,fn,opts));};
  const signal=(kind,value)=>onStatus?.({type:kind,value});
  const wake=(ms=1100,shadow=false)=>{dirty=true;awakeUntil=Math.max(awakeUntil,performance.now()+ms);
    if(shadow){renderer.shadowMap.needsUpdate=true;shadowDue=performance.now()+480;}};
  const hover=makeElement('div','fx-object-hint',{'aria-hidden':'true'});hover.hidden=true;
  const nav=makeElement('div','fx-stick',{'aria-label':'触屏行走：按住并朝要走的方向拖动','role':'group'});
  const disc=makeElement('span','fx-stick-ring'), dot=makeElement('span','fx-stick-nub');
  disc.append(dot);nav.append(disc);parent.append(nav,hover);

  function getDiagnostics(){
    return {mode:bridge?.valid?'HDR extended':floatRT?'HDR → SDR':'SDR',HDRScene:!!floatRT,
      nativeHDR:!!bridge?.valid,hdrDisplay:hdrScreen.matches,webgpu:!!navigator.gpu,hdrReason:bridgeReason,
      quality,msaa:floatRT?.samples||0,contactShading:!!postMaterial&&quality!=='low',pixelRatio:ratio,width:glCanvas.width,height:glCanvas.height,frames,
      ...renderStats,shadows:renderer.shadowMap.enabled,renderer:'WebGL2'};
  }
  function syncSize(){
    const rect=parent.getBoundingClientRect();
    const W=Math.max(1,Math.round(rect.width)),H=Math.max(1,Math.round(rect.height));
    const cap=quality==='high'?2:quality==='low'?1:(coarse?1.55:1.65);
    const pxBudget=quality==='high'?3400000:quality==='low'?1000000:2300000;
    const next=Math.min(devicePixelRatio||1,cap,Math.sqrt(pxBudget/(W*H)))*(quality==='auto'?autoScale:1);
    if(W===w&&H===h&&Math.abs(next-ratio)<.01)return;
    w=W;h=H;ratio=next;renderer.setPixelRatio(next);renderer.setSize(w,h,false);
    camera.aspect=w/h;camera.fov=camera.aspect<.82?62:55;camera.updateProjectionMatrix();
    if(postMaterial){postMaterial.uniforms.invProjection.value.set(1/camera.projectionMatrix.elements[0],1/camera.projectionMatrix.elements[5]);}
    floatRT?.setSize(glCanvas.width,glCanvas.height);
    if(bridge){bridge.canvas.width=glCanvas.width;bridge.canvas.height=glCanvas.height;}
    wake();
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
  setColliders(colliders);
  function blocked(x,z){
    for(const b of obstacles){
      if(b.max.y<.11||b.min.y>2.00)continue;
      const nx=clamp(x,b.min.x,b.max.x),nz=clamp(z,b.min.z,b.max.z);
      if((nx-x)**2+(nz-z)**2<BODY*BODY)return true;
    }return false;
  }
  function move(dx,dz){
    const p=camera.position;
    // Detail viewpoints may lean above a tabletop. Step back into the nearest
    // reachable aisle on the first manual movement instead of trapping the eye.
    if(blocked(p.x,p.z)){
      let freed=false;
      for(let radius=.06;radius<1.65&&!freed;radius+=.06){
        let best=null,score=-Infinity;
        for(let i=0;i<24;i++){
          const a=i*Math.PI/12,tx=clamp(p.x+Math.cos(a)*radius,-4.18,4.18),tz=clamp(p.z+Math.sin(a)*radius,-2.98,2.98);
          const k=(tx-p.x)*dx+(tz-p.z)*dz;
          if(k>score&&!blocked(tx,tz)){best=[tx,tz];score=k;}
        }
        if(best){p.x=best[0];p.z=best[1];freed=true;}
      }
    }
    const x=clamp(p.x+dx,-4.18,4.18),z=clamp(p.z+dz,-2.98,2.98);
    if(!blocked(x,p.z))p.x=x;
    if(!blocked(p.x,z))p.z=z;
  }
  function goTo(v,target,time=.72){
    if(v&&!v.isVector3&&!Array.isArray(v)&&typeof v==='object'){
      time=v.duration??time;target=v.target??v.lookAt;v=v.position;
    }
    const to=vec(v,ORIGIN);to.x=clamp(to.x,-4.18,4.18);to.z=clamp(to.z,-2.98,2.98);to.y=clamp(to.y,.65,2.20);
    const destination=vec(target,SUBJECT);
    const ghost=new THREE.PerspectiveCamera();ghost.up.copy(camera.up);ghost.position.copy(to);ghost.lookAt(destination);
    const seconds=reducedMotion.matches?0:clamp(Number.isFinite(time)?time:.72,0,4);
    if(!seconds){camera.position.copy(to);camera.quaternion.copy(ghost.quaternion);transition=null;}
    else transition={from:camera.position.clone(),to,qa:camera.quaternion.clone(),qb:ghost.quaternion.clone(),elapsed:0,duration:seconds};
    wake(seconds*1000+300);
  }
  function clearInputs(){held.clear();sticks.set(0,0);dot.style.transform='';pressed=null;nav.removeAttribute('data-active');}
  function setInputEnabled(value){enabled=!!value;clearInputs();nav.hidden=!enabled;hover.hidden=true;wake(600,true);}
  const isTextFocus=e=>e.target?.closest?.('input,textarea,select,button,a,dialog,[contenteditable="true"],[role="dialog"]');
  const pickables=[];
  function pickAt(x,y){
    const r=glCanvas.getBoundingClientRect();
    if(!r.width||!r.height)return null;
    ndc.set((x-r.left)/r.width*2-1,-(y-r.top)/r.height*2+1);ray.setFromCamera(ndc,camera);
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
  function select(x,y){if(!enabled)return;const h=pickAt(x,y);if(h){(onInteract||onPick)?.(h.meta,h.object,h.hit);wake(900,true);}}
  let hoverAt=0;
  function hoverAtPoint(e){
    if(e.pointerType!=='mouse'||!enabled||e.timeStamp-hoverAt<95)return;hoverAt=e.timeStamp;
    const h=pickAt(e.clientX,e.clientY);pointed=h;
    glCanvas.classList.toggle('fx-can-pick',!!h);hover.hidden=!h;
    if(h){hover.textContent=h.meta.label||h.meta.title||(h.meta.type==='book'?'取阅此书':'细看器物');}
  }
  listen(glCanvas,'pointerdown',e=>{
    if(!enabled||pressed||e.button>2)return;
    glCanvas.focus({preventScroll:true});
    pressed={id:e.pointerId,x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,drag:false,b:e.button,ts:e.timeStamp};
    glCanvas.setPointerCapture?.(e.pointerId);wake();e.preventDefault();
  });
  listen(glCanvas,'pointermove',e=>{
    if(!enabled)return;
    if(!pressed){hoverAtPoint(e);return;}
    if(e.pointerId!==pressed.id)return;
    const dx=e.clientX-pressed.x,dy=e.clientY-pressed.y;
    if(Math.hypot(e.clientX-pressed.sx,e.clientY-pressed.sy)>(e.pointerType==='mouse'?4:8))pressed.drag=true;
    if(pressed.drag){
      transition=null;
      camera.rotation.y-=dx*(e.pointerType==='mouse'?.0032:.004);
      camera.rotation.x=clamp(camera.rotation.x-dy*(e.pointerType==='mouse'?.0032:.004),-1.25,1.25);
      camera.rotation.z=0;hover.hidden=true;wake();
    }
    pressed.x=e.clientX;pressed.y=e.clientY;
  });
  listen(glCanvas,'pointerup',e=>{
    if(pressed?.id!==e.pointerId)return;const origin=pressed;pressed=null;
    // A stationary press may be deliberate (motor accessibility, stylus or a busy GPU).
    // Movement and pointercancel distinguish intended navigation from object selection.
    if(!origin.drag&&origin.b===0)select(e.clientX,e.clientY);
  });
  listen(glCanvas,'pointercancel',()=>{pressed=null;});listen(glCanvas,'lostpointercapture',()=>{pressed=null;});
  listen(glCanvas,'pointerleave',()=>{hover.hidden=true;pointed=null;});
  listen(glCanvas,'contextmenu',e=>e.preventDefault());
  let joyId=null;
  function readStick(e){
    const r=disc.getBoundingClientRect();let x=(e.clientX-r.left-r.width/2)/(r.width*.42),y=(e.clientY-r.top-r.height/2)/(r.height*.42);
    const m=Math.max(1,Math.hypot(x,y));x/=m;y/=m;sticks.set(x,y);
    dot.style.transform='translate('+Math.round(x*r.width*.24)+'px,'+Math.round(y*r.height*.24)+'px)';
    wake();
  }
  listen(nav,'pointerdown',e=>{if(!enabled||joyId!==null)return;joyId=e.pointerId;nav.setPointerCapture(e.pointerId);
    nav.dataset.active='';transition=null;readStick(e);e.preventDefault();});
  listen(nav,'pointermove',e=>{if(e.pointerId===joyId){readStick(e);e.preventDefault();}});
  const endStick=()=>{joyId=null;sticks.set(0,0);nav.removeAttribute('data-active');dot.style.transform='';wake();};
  listen(nav,'pointerup',endStick);listen(nav,'pointercancel',endStick);listen(nav,'lostpointercapture',endStick);
  const keys=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyE']);
  listen(window,'keydown',e=>{
    if(!enabled||e.metaKey||e.ctrlKey||e.altKey||isTextFocus(e)||!keys.has(e.code))return;
    e.preventDefault();
    if(e.code==='KeyE'){if(!e.repeat){const r=glCanvas.getBoundingClientRect();select(r.left+r.width/2,r.top+r.height/2);}return;}
    held.add(e.code);transition=null;wake();
  });
  listen(window,'keyup',e=>{if(held.delete(e.code))wake();});
  listen(window,'blur',()=>{clearInputs();joyId=null;});
  listen(document,'visibilitychange',()=>{lastTime=lastPaint=0;clearInputs();if(!document.hidden)wake();});
  listen(parent,'pointerdown',()=>wake(950,true),{capture:true,passive:true});
  listen(glCanvas,'webglcontextlost',e=>{e.preventDefault();lost=true;signal('context','lost');});
  listen(glCanvas,'webglcontextrestored',()=>{lost=false;renderer.shadowMap.needsUpdate=true;wake(1800);signal('context','restored');});
  listen(hdrScreen,'change',()=>setupHDR());
  function setQuality(v){if(!['auto','high','low'].includes(v))return;
    quality=v;
    if(postMaterial)postMaterial.uniforms.contact.value=v==='low'?0:1;
    if(floatRT){const samples=v==='low'?0:maxMSAA;if(floatRT.samples!==samples){floatRT.dispose();floatRT.samples=samples;}}
    autoScale=1;renderer.shadowMap.enabled=v!=='low';renderer.shadowMap.needsUpdate=true;syncSize();wake();signal('quality',getDiagnostics());}
  let slow=0,fast=0;
  function loop(t){
    if(!running||disposed)return;frameId=requestAnimationFrame(loop);
    if(document.hidden||lost){lastTime=0;return;}
    const elapsed=lastTime?(t-lastTime)/1000:1/60;lastTime=t;
    const dt=clamp(elapsed,0,.06);
    if(transition){
      transition.elapsed+=dt;const a=clamp(transition.elapsed/transition.duration,0,1),s=a*a*(3-2*a);
      camera.position.lerpVectors(transition.from,transition.to,s);camera.quaternion.slerpQuaternions(transition.qa,transition.qb,s);
      if(a===1)transition=null;wake(300);
    }else if(enabled){
      const k=c=>held.has(c)?1:0;
      const turn=k('ArrowLeft')-k('ArrowRight');if(turn){camera.rotation.y+=turn*dt*1.45;wake();}
      let side=k('KeyD')-k('KeyA')+sticks.x,forward=k('KeyW')+k('ArrowUp')-k('KeyS')-k('ArrowDown')-sticks.y;
      if(side*side+forward*forward>.0004){
        const mag=Math.max(1,Math.hypot(side,forward)),s=dt*1.52/mag;
        camera.position.y+=(EYE-camera.position.y)*Math.min(1,dt*4);
        const yaw=camera.rotation.y;move((side*Math.cos(yaw)-forward*Math.sin(yaw))*s,(-side*Math.sin(yaw)-forward*Math.cos(yaw))*s);
        wake();
      }
    }
    const active=t<awakeUntil,interval=active?0:enabled?1000/12:1000/6;
    if(!dirty&&t-lastPaint<interval)return;
    if(shadowDue&&t>shadowDue){renderer.shadowMap.needsUpdate=true;shadowDue=0;}
    const frameDt=clamp((t-lastPaint||16)/1000,0,.175);lastPaint=t;dirty=false;
    onFrame?.(frameDt,camera);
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
  syncSize();
  function start(callback){
    if(typeof callback==='function')onFrame=callback;
    if(running||disposed)return;running=true;lastTime=lastPaint=0;wake(2000,true);frameId=requestAnimationFrame(loop);setupHDR();
  }
  function stop(){running=false;cancelAnimationFrame(frameId);clearInputs();}
  function setHDR(v='auto'){hdrOpt=v==='off'?'off':'auto';return setupHDR();}
  function dispose(){
    if(disposed)return;disposed=true;++hdrToken;stop();observers.forEach(fn=>fn());resizeObserver.disconnect();
    if(bridge)dropBridge('',bridge);environment?.dispose();floatRT?.dispose();postGeometry?.dispose();postMaterial?.dispose();
    sun.shadow.map?.dispose();renderer.dispose();glCanvas.remove();nav.remove();hover.remove();parent.classList.remove('fx-engine');
  }
  return {scene,camera,renderer,start,stop,dispose,goTo,resetView:()=>goTo(ORIGIN,SUBJECT,.8),setQuality,setHDR,
    setInputEnabled,setColliders,getDiagnostics,getCapabilities:getDiagnostics,
    invalidate:(shadow=false)=>wake(1000,shadow),getInputEnabled:()=>enabled};
}
