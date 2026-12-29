import * as THREE from 'three';

// A compact Radiance RGBE parser for the locally bundled, standard -Y +X
// Poly Haven files. No network/CDN script dependencies in the published room.
export function decodeRadiance(buffer){
  const bytes=buffer instanceof Uint8Array?buffer:new Uint8Array(buffer);
  let p=0;
  function line(){const a=p;while(p<bytes.length&&bytes[p]!==10)p++;const s=new TextDecoder().decode(bytes.subarray(a,p)).replace(/\r$/,'');p++;return s;}
  if(!/^#\?(RADIANCE|RGBE)/.test(line()))throw Error('Not a Radiance RGBE image');
  let format='',row;
  while((row=line())!==''&&p<bytes.length){if(row.startsWith('FORMAT='))format=row.slice(7);}
  const m=line().trim().match(/^-Y\s+(\d+)\s+\+X\s+(\d+)$/);
  if(!m||format!=='32-bit_rle_rgbe')throw Error('Unsupported HDR layout');
  const height=Number(m[1]),width=Number(m[2]);if(width<8||width>16384||height<4||height>8192)throw Error('Invalid HDR resolution');
  const out=new Float32Array(width*height*3),scan=new Uint8Array(width*4);
  for(let y=0;y<height;y++){
    if(p+4>bytes.length)throw Error('Truncated HDR');
    const a=bytes[p++],b=bytes[p++],c=bytes[p++],d=bytes[p++];
    if(a!==2||b!==2||((c<<8)|d)!==width){
      // The declared assets use scanline RLE; allow ordinary raw uncompressed rows.
      p-=4;if(p+width*4>bytes.length)throw Error('Truncated flat HDR');
      for(let x=0;x<width;x++)for(let k=0;k<4;k++)scan[k*width+x]=bytes[p++];
    }else for(let k=0;k<4;k++){
      let x=0;
      while(x<width){
        if(p>=bytes.length)throw Error('Truncated HDR scanline');
        const n=bytes[p++];
        if(n>128){
          const count=n-128;if(!count||x+count>width||p>=bytes.length)throw Error('Invalid HDR run');
          scan.fill(bytes[p++],k*width+x,k*width+x+count);x+=count;
        }else{
          if(!n||x+n>width||p+n>bytes.length)throw Error('Invalid HDR literal');
          scan.set(bytes.subarray(p,p+n),k*width+x);x+=n;p+=n;
        }
      }
    }
    for(let x=0;x<width;x++){
      const i=(y*width+x)*3,e=scan[3*width+x],f=e?Math.pow(2,e-136):0;
      out[i]=scan[x]*f;out[i+1]=scan[width+x]*f;out[i+2]=scan[2*width+x]*f;
    }
  }
  return {width,height,data:out};
}
const L=(r,g,b)=>.2126*r+.7152*g+.0722*b;
const configs={day:{base:.67,cap:92,exposure:1},cloudy:{base:.62,cap:25,exposure:1},dusk:{base:.22,cap:55,exposure:1},night:{base:.022,cap:14,exposure:1}};
export function measureRadiance(hdr){
  const {width:w,height:h,data:a}=hdr,values=[];
  let best=-1,bx=0,by=0;
  for(let y=0;y<Math.floor(h*.5);y++)for(let x=0;x<w;x++){
    const p=(y*w+x)*3,l=L(a[p],a[p+1],a[p+2]);
    if(l>best){best=l;bx=x;by=y;}
    if(y>h*.09&&y<h*.44&&x%8===0&&y%8===0&&l>1e-12)values.push(l);
  }
  values.sort((x,y)=>x-y);
  const med=values[Math.floor(values.length*.5)]||.2;
  return {median:med,peak:best,peakAz:((bx+.5)/w-.5)*2*Math.PI,peakAltitude:(.5-(by+.5)/h)*Math.PI};
}
const texFrom=(encoded,w,h)=>{
  const t=new THREE.DataTexture(encoded,w,h,THREE.RGBAFormat,THREE.HalfFloatType);
  t.mapping=THREE.EquirectangularReflectionMapping;t.colorSpace=THREE.LinearSRGBColorSpace;t.flipY=true;
  t.minFilter=t.magFilter=THREE.LinearFilter;t.wrapS=THREE.RepeatWrapping;t.needsUpdate=true;
  return t;
};
export function normalizedTextures(hdr,profile){
  const p=configs[profile]||configs.day,{width:w,height:h,data:a}=hdr,measure=measureRadiance(hdr);
  const scale=p.base/Math.max(1e-8,measure.median),half=THREE.DataUtils.toHalfFloat;
  const skyBits=new Uint16Array(w*h*4);
  for(let i=0;i<w*h;i++){
    const at=i*3,j=i*4,l=L(a[at],a[at+1],a[at+2])*scale,f=l>p.cap?p.cap/l:1;
    skyBits[j]=half(Math.min(65000,a[at]*scale*f));
    skyBits[j+1]=half(Math.min(65000,a[at+1]*scale*f));
    skyBits[j+2]=half(Math.min(65000,a[at+2]*scale*f));skyBits[j+3]=half(1);
  }
  // Real photographed radiance supplies soft reflections. Remove extremes above
  // approximately 3× reference white so the explicit moving sun is not counted
  // twice as image-based fill. Average each small source block, not nearest-neighbour.
  const ew=Math.min(512,w),eh=ew>>1,probeBits=new Uint16Array(ew*eh*4);
  for(let y=0;y<eh;y++)for(let x=0;x<ew;x++){
    let r=0,g=0,b=0,n=0;const x0=Math.floor(x*w/ew),x1=Math.floor((x+1)*w/ew),y0=Math.floor(y*h/eh),y1=Math.floor((y+1)*h/eh);
    for(let sy=y0;sy<y1;sy++)for(let sx=x0;sx<x1;sx++){
      const k=(sy*w+sx)*3,lum=L(a[k],a[k+1],a[k+2])*scale;
      const clip=profile==='night'?.12:profile==='dusk'?1.1:3.5;
      const f=lum>clip?clip/lum:1;r+=a[k]*scale*f;g+=a[k+1]*scale*f;b+=a[k+2]*scale*f;n++;
    }
    const k=(y*ew+x)*4;probeBits[k]=half(r/n);probeBits[k+1]=half(g/n);probeBits[k+2]=half(b/n);probeBits[k+3]=half(1);
  }
  return {sky:texFrom(skyBits,w,h),probe:texFrom(probeBits,ew,eh),measure,scale};
}

export function createSkyEnvironment(renderer,scene,{onReady=()=>{},maxCache=3,enableProbes=true}={}){
  const cache=new Map(),inflight=new Map();
  let disposed=false,state=null,current=null,requested='',reason='尚未载入真实天空',serial=0;
  const mat=new THREE.ShaderMaterial({
    side:THREE.BackSide,depthWrite:false,depthTest:true,toneMapped:false,
    uniforms:{sunDir:{value:new THREE.Vector3(-.62,.48,.58).normalize()},moonDir:{value:new THREE.Vector3(-.2,.73,.62).normalize()},
      day:{value:1},solarAltitude:{value:.5},weather:{value:0},coverage:{value:.23},mist:{value:0},clock:{value:0}},
    vertexShader:`
      varying vec3 vDirection;
      void main(){vDirection=position;vec4 p=projectionMatrix*viewMatrix*vec4(cameraPosition+position,1.);gl_Position=p.xyww;}`,
    fragmentShader:`
      uniform vec3 sunDir,moonDir;
      uniform float day,solarAltitude,weather,coverage,mist,clock;
      varying vec3 vDirection;
      const float PI=3.141592653589793;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123);}
      float noise2(vec2 p){
        vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),u.x),u.y);
      }
      float fbm(vec2 p){
        float n=0.,a=.52;mat2 r=mat2(.81,-.59,.59,.81);
        for(int i=0;i<6;i++){n+=a*noise2(p);p=r*p*2.08+vec2(19.8,7.4);a*=.47;}return n;
      }
      float cloudAt(vec2 p,float threshold){
        float n=fbm(p);return smoothstep(threshold-.095,threshold+.105,n);
      }
      float stars(vec3 d){
        vec2 q=vec2(atan(d.z,d.x)/(2.*PI)+.5,asin(clamp(d.y,-1.,1.))/PI+.5)*vec2(960.,510.);
        vec2 cell=floor(q),pos=fract(q)-.5;
        float h=hash(cell),size=.045+.075*hash(cell+12.6);
        float spark=(1.-smoothstep(size,size+.08,length(pos)))*smoothstep(.997,.9993,h);
        return spark*(.24+.76*hash(cell-7.2));
      }
      void main(){
        vec3 d=normalize(vDirection);float y=max(0.,d.y),mu=clamp(dot(d,sunDir),0.,1.);
        // Analytic sky scattering: longer air paths brighten/desaturate the horizon.
        // Aerosols create a forward lobe around the sun; its angular size and position
        // follow the seasonal solar direction used by the actual shadow light.
        float warm=1.-smoothstep(.035,.50,solarAltitude);
        float twi=smoothstep(-.15,.16,solarAltitude),night=1.-twi;
        vec3 blue=vec3(.16,.33,.66),pale=vec3(.77,.86,.99);
        vec3 duskZenith=vec3(.075,.155,.32),duskHorizon=vec3(.83,.43,.24);
        vec3 horizon=mix(pale,duskHorizon,warm*.72*(1.-weather));
        vec3 zenith=mix(blue,duskZenith,warm*.58);
        vec3 sky=mix(horizon,zenith,pow(y,.58));
        sky+=pow(mu,10.)*vec3(.31,.23,.13)*(1.-weather)*(.58+warm*.7);
        sky*=.56+.44*day;
        sky=mix(sky,vec3(.52,.60,.69),weather*.52);
        vec3 nightSky=mix(vec3(.017,.025,.043),vec3(.004,.008,.019),pow(y,.53));
        sky=mix(nightSky,sky,twi);
        // Cloud density projected onto a very high atmospheric layer. Shape and
        // lithering are generated from directional value-noise, never a photo.
        vec2 plane=d.xz/(y+.18);
        vec2 cp=plane*1.57+vec2(clock*.006,clock*.003);
        float threshold=mix(.61,.27,coverage);
        float clouds=cloudAt(cp,threshold)*smoothstep(-.06,.11,d.y);
        float sunSide=cloudAt(cp+sunDir.xz*.105,threshold);
        float localLight=clamp(.62+(clouds-sunSide)*1.7+.25*mu,0.,1.);
        vec3 cloudDay=mix(vec3(.47,.51,.58),vec3(1.16,1.15,1.10),localLight);
        cloudDay=mix(cloudDay,vec3(.88,.47,.25),warm*.24*(1.-weather));
        cloudDay=mix(cloudDay,vec3(.31,.38,.44),weather*.56);
        vec3 cloudNight=vec3(.025,.030,.047)*(.72+.55*localLight);
        sky=mix(sky,mix(cloudNight,cloudDay,twi),clouds*.91);
        const float sunAngular=.00465;
        float disk=smoothstep(cos(sunAngular*1.36),cos(sunAngular*.68),mu);
        sky+=vec3(29.,19.,8.)*disk*(1.-clouds)*(1.-weather)*smoothstep(-.015,.055,solarAltitude);
        float moonCos=clamp(dot(d,moonDir),0.,1.);
        float moon=smoothstep(cos(.0057),cos(.0040),moonCos);
        sky+=night*(1.-clouds)*(vec3(.10,.15,.25)*pow(moonCos,380.)+vec3(2.5,2.8,3.4)*moon);
        sky+=night*night*(1.-clouds)*(1.-weather)*stars(d)*vec3(.68,.78,1.0)*.74;
        // Actual rolling hills and river geometry occult this horizon; below it
        // only neutral atmospheric haze is drawn, never an image of landscape.
        float haze=exp(-abs(d.y)*5.8),weight=clamp(mist*haze,0.,.85);
        vec3 hazeColor=mix(vec3(.019,.028,.047),vec3(.68,.74,.80),twi);
        sky=mix(sky,hazeColor,weight);
        if(d.y<0.)sky=mix(sky,hazeColor,smoothstep(0.,.12,-d.y));
        gl_FragColor=vec4(max(sky,0.),1.);
        #include <colorspace_fragment>
      }`,
  });
  const geometry=new THREE.SphereGeometry(72,48,32),dome=new THREE.Mesh(geometry,mat);
  dome.name='程序大气 · 太阳云月';dome.visible=true;dome.frustumCulled=false;dome.renderOrder=-1000;
  dome.userData.ignorePick=true;dome.userData.pickThrough=true;scene.add(dome);
  function prune(){
    while(cache.size>Math.max(2,maxCache)){
      const oldest=Array.from(cache.entries()).filter(([k])=>k!==current&&k!==requested).sort((a,b)=>a[1].used-b[1].used)[0];
      if(!oldest)return;cache.delete(oldest[0]);oldest[1].pmrem?.dispose();
    }
  }
  async function load(key){
    if(cache.has(key)){const o=cache.get(key);o.used=performance.now();return o;}
    if(inflight.has(key))return inflight.get(key);
    const task=(async()=>{
      const response=await fetch(new URL('./assets/engine/'+key+'.hdr',import.meta.url));
      if(!response.ok)throw Error('天空资源 '+response.status);
      const image=decodeRadiance(await response.arrayBuffer()),tex=normalizedTextures(image,key);
      if(disposed){tex.sky.dispose();tex.probe.dispose();return null;}
      let pmrem=null,generator=null;
      try{if(enableProbes){generator=new THREE.PMREMGenerator(renderer);pmrem=generator.fromEquirectangular(tex.probe);}}
      catch{/* The linear visible sky still works if a driver cannot create its probe. */}
      finally{generator?.dispose();tex.probe.dispose();}
      tex.sky.dispose();const item={pmrem,measure:tex.measure,used:performance.now()};
      cache.set(key,item);prune();return item;
    })();
    inflight.set(key,task);
    try{return await task;}finally{inflight.delete(key);}
  }
  function profile(s){return s.lampOn>.57?'night':s.weather!=='clear'?'cloudy':s.sunAltitude<.34?'dusk':'day';}
  let orientation=0;
  function updateVisible(s){
    const A=Number(s.sunAltitude)||0,P=Number(s.sunAzimuth)||0;
    mat.uniforms.sunDir.value.set(Math.cos(A)*Math.cos(P),Math.sin(A),Math.cos(A)*Math.sin(P)).normalize();
    const m=.19+s.hour*.21,mo=.54+.25*Math.sin(s.hour*.21);
    mat.uniforms.moonDir.value.set(Math.cos(m)*Math.cos(mo),Math.sin(mo),Math.sin(m)*Math.cos(mo)).normalize();
    mat.uniforms.day.value=clampValue(s.light??1);
    mat.uniforms.solarAltitude.value=A;
    const mode=s.weather||'clear';
    mat.uniforms.weather.value={clear:0,cloudy:.63,rain:.95,snow:.80,fog:.85}[mode]??0;
    mat.uniforms.coverage.value={clear:.23,cloudy:.83,rain:1,snow:.93,fog:.87}[mode]??.23;
    mat.uniforms.mist.value={clear:.07,cloudy:.17,rain:.37,snow:.38,fog:.78}[mode]??0;
    dome.visible=true;
  }
  const clampValue=x=>Math.min(1,Math.max(0,x));
  function applyItem(key,item,s){
    if(!item||disposed||key!==requested)return;
    current=key;item.used=performance.now();
    const targetAz=Number(s.sunAzimuth)||0,source=item.measure,clear=key==='day'||key==='dusk';
    orientation=clear?source.peakAz-targetAz:key==='night'?.13+s.hour*.072:0;
    reason='程序可见天空 · CC0真实HDRI反射';prune();
  }
  async function setEnvironment(s){
    if(disposed)return;
    state={...s};updateVisible(state);const key=profile(state),token=++serial;requested=key;
    if(cache.has(key)){applyItem(key,cache.get(key),state);return;}
    reason='正在载入 '+key+' HDRI';
    try{const item=await load(key);if(disposed||token!==serial)return;applyItem(key,item,state);onReady();}
    catch(e){if(token===serial){reason=String(e?.message||e);onReady();}}
  }
  function getReflection(){
    const item=cache.get(current);
    return item?.pmrem?{texture:item.pmrem.texture,rotation:orientation,profile:current}:null;
  }
  function diagnostics(){return {profile:current,requested,ready:dome.visible,realProbe:!!getReflection(),reason,visibleSky:'procedural scattering/clouds/sun/moon',resolution:getReflection()?2048:0,cache:cache.size};}
  function dispose(){disposed=true;serial++;scene.remove(dome);geometry.dispose();mat.dispose();
    for(const item of cache.values()){item.pmrem?.dispose();}cache.clear();}
  return {setEnvironment,update:dt=>{mat.uniforms.clock.value+=Math.min(.2,dt||0)},getReflection,diagnostics,dispose,dome};
}

// Per-zone interior geometry capture, optional for the explicit high/ultra profiles.
// This is a local reflection probe, not path-traced global illumination.
export function createInteriorProbes(renderer,scene,{onReady=()=>{},maxCache=3}={}){
  const cache=new Map(),cubeCam=new THREE.CubeCamera(.10,42,new THREE.WebGLCubeRenderTarget(16,{type:THREE.HalfFloatType}));
  let timer=null,request='',disposed=false,baking=false,lastReady='',lastError='';
  function lookup(key){const p=cache.get(key);if(p){p.used=performance.now();return p.target.texture;}return null;}
  function bake(opt){
    if(disposed)return;
    const {key,position,baseline,mainCamera,quality}=opt;
    if(request!==key||cache.has(key)||baking)return;
    baking=true;
    let rt=null,generator=null,result=null;
    const oldEnv=scene.environment,oldIntensity=scene.environmentIntensity,oldRot=scene.environmentRotation.clone();
    const oldTarget=renderer.getRenderTarget(),oldAuto=renderer.shadowMap.autoUpdate,oldPending=renderer.shadowMap.needsUpdate,oldCam=mainCamera?.visible;
    const oldProbe=renderer.userData?.fxProbe;
    try{
      const resolution=quality==='ultra'?384:256;
      rt=new THREE.WebGLCubeRenderTarget(resolution,{type:THREE.HalfFloatType,format:THREE.RGBAFormat,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,colorSpace:THREE.LinearSRGBColorSpace});
      cubeCam.renderTarget.dispose();cubeCam.renderTarget=rt;
      cubeCam.position.set(...position);
      scene.environment=baseline;scene.environmentIntensity=.62;scene.environmentRotation.set(0,0,0);
      if(mainCamera)mainCamera.visible=false;
      renderer.userData.fxProbe=true;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=false;
      cubeCam.update(renderer,scene);
      generator=new THREE.PMREMGenerator(renderer);result=generator.fromCubemap(rt.texture);
      cache.set(key,{target:result,used:performance.now()});lastReady=key;onReady();
      if(cache.size>maxCache){const old=[...cache.entries()].filter(([k])=>k!==key).sort((a,b)=>a[1].used-b[1].used)[0];if(old){cache.delete(old[0]);old[1].target.dispose();}}
    }catch(e){lastError=String(e?.message||e);result?.dispose();}
    finally{
      generator?.dispose();rt?.dispose();renderer.setRenderTarget(oldTarget);renderer.shadowMap.autoUpdate=oldAuto;
      renderer.shadowMap.needsUpdate=oldPending;renderer.userData.fxProbe=oldProbe;
      scene.environment=oldEnv;scene.environmentIntensity=oldIntensity;scene.environmentRotation.copy(oldRot);
      if(mainCamera)mainCamera.visible=oldCam;baking=false;
    }
  }
  function schedule(opt){
    if(disposed)return;
    if(cache.has(opt.key)||request===opt.key)return;
    request=opt.key;clearTimeout(timer);timer=setTimeout(()=>bake(opt),1100);
  }
  function cancel(){clearTimeout(timer);timer=null;request='';}
  function dispose(){disposed=true;cancel();for(const p of cache.values())p.target.dispose();cache.clear();cubeCam.renderTarget?.dispose();}
  return {lookup,schedule,cancel,dispose,diagnostics:()=>({baking,cache:cache.size,lastReady,error:lastError})};
}
