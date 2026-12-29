import * as THREE from 'three';

// V4: Radiance source panorama decoding, PMREM convolution and CubeUV packing
// happen once in our build process. The device merely uploads already filtered
// half-float texels. No runtime cubemap renderer, HDR decoder or PMREM generator.
let manifestPromise=null;
function getManifest(){
  if(!manifestPromise)manifestPromise=fetch(new URL('./assets/engine/prefiltered/manifest.json',import.meta.url))
    .then(r=>{if(!r.ok)throw Error('预过滤反射清单 '+r.status);return r.json()})
    .catch(e=>{manifestPromise=null;throw e});
  return manifestPromise;
}
function makePrefiltered(data,meta){
  if(data.byteLength!==meta.width*meta.height*8)throw Error('预过滤反射尺寸不符');
  const tex=new THREE.DataTexture(new Uint16Array(data),meta.width,meta.height,THREE.RGBAFormat,THREE.HalfFloatType);
  tex.mapping=THREE.CubeUVReflectionMapping;tex.colorSpace=THREE.LinearSRGBColorSpace;
  tex.flipY=false;tex.generateMipmaps=false;tex.minFilter=tex.magFilter=THREE.LinearFilter;tex.needsUpdate=true;
  return tex;
}

export function createSkyEnvironment(renderer,scene,{onReady=()=>{},maxCache=3,enableProbes=true}={}){
  const cache=new Map(),inflight=new Map();
  let disposed=false,state=null,current=null,requested='',reason='程序大气',serial=0,timer=null,probeEnabled=!!enableProbes,quality='auto';
  const mat=new THREE.ShaderMaterial({
    side:THREE.BackSide,depthWrite:false,depthTest:true,toneMapped:false,
    uniforms:{sunDir:{value:new THREE.Vector3(-.62,.48,.58).normalize()},moonDir:{value:new THREE.Vector3(-.2,.73,.62).normalize()},
      day:{value:1},solarAltitude:{value:.5},weather:{value:0},coverage:{value:.23},mist:{value:0},clock:{value:0},detail:{value:.55}},
    vertexShader:`
      varying vec3 vDirection;
      void main(){vDirection=position;vec4 p=projectionMatrix*viewMatrix*vec4(cameraPosition+position,1.);gl_Position=p.xyww;}`,
    fragmentShader:`
      uniform vec3 sunDir,moonDir;
      uniform float day,solarAltitude,weather,coverage,mist,clock,detail;
      varying vec3 vDirection;
      const float PI=3.141592653589793;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123);}
      float noise2(vec2 p){
        vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),u.x),u.y);
      }
      float fbm(vec2 p){
        float n=0.,a=.52;mat2 r=mat2(.81,-.59,.59,.81);
        for(int i=0;i<6;i++){if(float(i)>=2.+detail*4.)break;n+=a*noise2(p);p=r*p*2.08+vec2(19.8,7.4);a*=.47;}return n;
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
        float sunSide=detail>.66?cloudAt(cp+sunDir.xz*.105,threshold):clouds;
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
  dome.name='程序大气 · 太阳云月';dome.visible=true;dome.frustumCulled=false;// Opaque depth is already populated: reject covered sky pixels before
  // running atmospheric/cloud shading. Especially important inside houses.
  dome.renderOrder=10000;
  dome.userData.ignorePick=true;dome.userData.pickThrough=true;scene.add(dome);
  function prune(){/* A finite set of eight prefiltered textures; no LRU thrash. */}
  async function load(key){
    if(cache.has(key))return cache.get(key);
    if(inflight.has(key))return inflight.get(key);
    const task=(async()=>{
      const manifest=await getManifest(),meta=manifest.maps?.[key];if(!meta)throw Error('缺少 '+key+' 反射');
      const response=await fetch(new URL('./assets/engine/prefiltered/'+meta.file,import.meta.url));
      if(!response.ok)throw Error('预过滤纹理 '+response.status);
      let data=await response.arrayBuffer();
      if(meta.compressed&&typeof DecompressionStream!=='undefined'){
        data=await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
      }
      const texture=makePrefiltered(data,meta);if(disposed){texture.dispose();return null;}
      const item={texture,measure:{peakAz:meta.peakAz||0,peakAltitude:meta.peakAltitude||0},used:performance.now()};cache.set(key,item);return item;
    })();
    inflight.set(key,task);try{return await task;}finally{inflight.delete(key);}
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
    if(!item||disposed||key!==requested||!probeEnabled)return;
    current=key;item.used=performance.now();
    const targetAz=Number(s.sunAzimuth)||0,source=item.measure,clear=key==='day'||key==='dusk';
    orientation=clear?source.peakAz-targetAz:key==='night'?.13+s.hour*.072:0;
    reason='程序天空 · 已预过滤 CC0 反射';
  }
  function schedule(){
    clearTimeout(timer);if(!probeEnabled||!state||disposed){reason='省电直出 · 无反射卷积';return;}
    const key=requested,token=++serial;
    if(cache.has('outdoor-'+key)&&cache.has('indoor-'+key)){applyItem(key,cache.get('outdoor-'+key),state);return;}
    reason='等待时辰选择稳定';
    timer=setTimeout(async()=>{
      try{
        reason='读取已预过滤反射纹理';
        const [outdoor,indoor]=await Promise.all([load('outdoor-'+key),load('indoor-'+key)]);
        if(disposed||token!==serial||!probeEnabled)return;
        applyItem(key,outdoor,state);if(indoor||outdoor)onReady();
      }catch(e){if(token===serial){reason=String(e?.message||e);onReady();}}
    },420);
  }
  function setEnvironment(s){
    if(disposed)return;
    state={...s};updateVisible(state);const key=profile(state);
    if(key!==requested){requested=key;schedule();}
    else if(cache.has('outdoor-'+key))applyItem(key,cache.get('outdoor-'+key),state);
  }
  function setProbeEnabled(v){
    if(probeEnabled===!!v)return;probeEnabled=!!v;++serial;clearTimeout(timer);
    if(probeEnabled)schedule();else{reason='省电直出 · 无反射卷积';onReady();}
  }
  function setQuality(q){quality=q;mat.uniforms.detail.value={low:.08,auto:.34,high:.76,ultra:1}[q]??.34;setProbeEnabled(q!=='low');}
  function getReflection(){
    if(!probeEnabled)return null;
    const item=cache.get('outdoor-'+current)||cache.get('outdoor-'+requested);
    return item?{texture:item.texture,rotation:orientation,profile:current}:null;
  }
  function getIndoorReflection(key){
    if(!probeEnabled)return null;
    const item=cache.get('indoor-'+key)||cache.get('indoor-'+current)||cache.get('indoor-day');
    return item?{texture:item.texture,rotation:0,profile:key}:null;
  }
  function diagnostics(){return {profile:current,requested,ready:dome.visible,realProbe:!!getReflection(),reason,visibleSky:'procedural scattering/clouds/sun/moon',probeMode:probeEnabled?'offline-prefiltered':'disabled',cache:cache.size,quality};}
  function dispose(){disposed=true;++serial;clearTimeout(timer);scene.remove(dome);geometry.dispose();mat.dispose();
    for(const item of cache.values())item.texture.dispose();cache.clear();}
  return {setEnvironment,setProbeEnabled,setQuality,update:dt=>{mat.uniforms.clock.value+=Math.min(.2,dt||0)},getReflection,getIndoorReflection,diagnostics,dispose,dome};
}

