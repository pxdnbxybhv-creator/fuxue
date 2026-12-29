/**
 * 拂雪 · 窗外声景和七弦琴
 * Browser-local Web Audio, never autoplays on first visit. Field recordings
 * bundled under assets/audio, provenance and transformations in ATTRIBUTION.md.
 * All strings are separately playable notes, not recordings of musical works.
 */
const WAVES = Object.freeze({
  stream: 'stream.mp3', brook:'brook.mp3', rain:'rain.mp3',
  night:'night.mp3', cicadas:'cicadas.mp3', wind:'wind.mp3',
  bulbul:'bird-bulbul.mp3', huamei:'bird-huamei.mp3', splashSmall:'splash-small.mp3', splashFish:'splash-fish.mp3',
  ...Object.fromEntries(Array.from({length:7},(_,i)=>['qin'+i,'qin-'+(i+1)+'.mp3']))
});
const ROOT = new URL('./assets/audio/',import.meta.url);
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const random=(a,b)=>a+Math.random()*(b-a);
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
export const QIN_NOTES = Object.freeze([
  {name:'C₂',hz:65.4064,recordedHz:63.6},
  {name:'D₂',hz:73.4162,recordedHz:71.7},
  {name:'F₂',hz:87.3071,recordedHz:85.35},
  {name:'G₂',hz:97.9989,recordedHz:95.9},
  {name:'A₂',hz:110,recordedHz:107.9},
  {name:'C₃',hz:130.8128,recordedHz:127.7},
  {name:'D₃',hz:146.8324,recordedHz:144.05}
]);
export const QIN_HUI = Object.freeze([1/8,1/6,1/5,1/4,1/3,2/5,1/2,3/5,2/3,3/4,4/5,5/6,7/8]);
const PARTIALS = [8,6,5,4,3,5,2,5,3,4,5,6,8];
function harmonicAt(position){let nearest=0;for(let i=1;i<QIN_HUI.length;i++)if(Math.abs(position-QIN_HUI[i])<Math.abs(position-QIN_HUI[nearest]))nearest=i;return PARTIALS[nearest];}
function mixFor(e) {
  const h=Number(e.hour), season=e.season, weather=e.weather;
  const day=smooth(5.1,7.1,h)*(1-smooth(17.2,20.1,h));
  const morning=Math.exp(-Math.pow((h-7.0)/2.2,2));
  const dusk=Math.exp(-Math.pow((h-17.4)/1.9,2));
  const birds=(season==='winter'?.50:season==='autumn'?.74:1)*
    (weather==='rain'?.04:weather==='snow'?.09:weather==='fog'?.43:weather==='cloudy'?.72:1)*
    day*(.38+.50*morning+.25*dusk);
  const rainy=weather==='rain', snowy=weather==='snow', fog=weather==='fog';
  return {
    stream:(season==='winter'?.25:.38)*(rainy?.46:snowy?.46:fog?.78:1),
    brook:(season==='winter'?.018:.045)*(rainy?.52:snowy?.38:1),
    rain:rainy?.54:0,
    night:(season==='summer'?.30:season==='spring'?.15:season==='autumn'?.11:0)*(1-day)*(rainy?.27:snowy?0:1),
    cicadas:season==='summer'?.14*day*(rainy?.03:snowy?0:1):0,
    wind:(snowy?.16:season==='winter'?.065:rainy?.04:fog?.025:.013),
    birds:clamp(birds)
  };
}
/** Crossfade the head and tail of a recording once, so loop points cannot click. */
function seamless(context,b,seconds=1.8){
  const rate=b.sampleRate,fade=Math.min(Math.round(rate*seconds),Math.floor(b.length/5));
  if(fade<2)return b;
  const n=b.length-fade, result=context.createBuffer(b.numberOfChannels,n,rate);
  for(let ch=0;ch<b.numberOfChannels;ch++){
    const x=b.getChannelData(ch), y=result.getChannelData(ch);
    for(let i=0;i<fade;i++){
      const t=(i+.5)/fade, w=.5-.5*Math.cos(Math.PI*t);
      y[i]=x[n+i]*(1-w)+x[i]*w;
    }
    y.set(x.subarray(fade,n),fade);
  }
  return result;
}
function roomImpulse(ctx){
  const sr=ctx.sampleRate,n=Math.ceil(sr*1.35),out=ctx.createBuffer(2,n,sr);
  for(let ch=0;ch<2;ch++){
    const a=out.getChannelData(ch);let m=0,seed=(13579+ch*19841)>>>0;
    for(let i=0;i<n;i++){
      seed=(1664525*seed+1013904223)>>>0;
      const w=seed/4294967296*2-1;
      m=m*.58+w*.42;
      const t=i/sr;
      a[i]=t>.013?m*Math.exp(-t*5.8)*Math.min(1,(t-.013)/.041)*.24:0;
    }
    for(const [t,v] of [[.019,.36],[.029,.25],[.042,.18],[.058,.11],[.079,.08]]){
      const p=Math.floor((t+ch*.003)*sr);if(p<n)a[p]+=v*(ch?-.76:1);
    }
  }
  return out;
}
/** Original single-note model. Used for immediate first touch and clean harmonics. */
function modelString(ctx,hz,index,technique){
  const sr=ctx.sampleRate,harmonic=technique==='harmonic',
    duration=harmonic?2.15:2.75,len=(duration*sr)|0;
  const b=ctx.createBuffer(1,len,sr),a=b.getChannelData(0);
  const position=.118+index*.004;
  const maxH=Math.min(harmonic?5:22,Math.floor(11500/hz));
  for(let p=1;p<=maxH;p++){
    const f=hz*p*Math.sqrt(1+(harmonic?.000015:.00003)*p*p);
    const amp=(harmonic?(p===1?1:.23*Math.pow(p,-1.55)):Math.sin(Math.PI*p*position)/Math.pow(p,.99))*
      (1+.15*Math.cos(f*.008)*Math.exp(-f/3300));
    const decay=harmonic?2.5+p*.85:2.30+Math.pow(p,1.2)*.62;
    const phase=p*.11;
    for(let i=0;i<len;i++){
      const t=i/sr;
      a[i]+=amp*Math.sin(2*Math.PI*f*t+phase)*Math.exp(-decay*t);
    }
  }
  let nSeed=(1753+index*22387)>>>0,lp=0,peak=0;
  for(let i=0;i<len;i++){
    nSeed=(1664525*nSeed+1013904223)>>>0;
    const noise=nSeed/4294967296*2-1;
    lp=lp*.53+noise*.47;
    const t=i/sr,att=Math.min(1,t/.0032),release=clamp((duration-t)/.14);
    a[i]=att*release*(a[i]+(noise-lp)*Math.exp(-t*140)*(harmonic?.016:.075));
    peak=Math.max(peak,Math.abs(a[i]));
  }
  const gain=(harmonic?.58:.69)/(peak||1);
  for(let i=0;i<len;i++)a[i]*=gain;
  return b;
}
export function createSoundscape(){
  const AC=globalThis.AudioContext||globalThis.webkitAudioContext;
  let ctx=null,master=null,limiter=null,ambient=null,birdGain=null,qinBus=null,ambFilter=null,reverb=null;
  let enabled=false,muted=false,volume=.70,disposed=false,hidden=typeof document!=='undefined'&&document.hidden;
  let env={hour:14,weather:'clear',season:'winter'},weights=mixFor(env),ctxState='cold';
  let birdTimer=null,ambientStopTimer=null,birdSerial=0,scheduledBirds=new Set(),voiceStarts=0;
  const buffers=new Map(),loading=new Map(),layers=new Map(),loopBuffers=new Map(),voices=new Map(),failed=new Set(),synthCache=new Map(),pendingLayers=new Set();
  const paramTargets=new WeakMap(),effects=new Set();
  let listenerX=NaN,listenerZ=NaN,listenerYaw=NaN,lastListenerAt=0,waterScale=1,waterPan=0,lastSplash=0,effectStarts=0;
  function layerGain(key){return (weights[key]||0)*(key==='stream'||key==='brook'?waterScale:1);}
  function layerPan(key){return key==='stream'||key==='brook'?clamp((PAN[key]||0)*.36+waterPan,-.85,.85):(PAN[key]||0);}

  const PAN={stream:-.27,brook:.16,rain:0,night:.18,cicadas:.36,wind:-.12};
  function emit(){
    if(typeof document==='undefined')return;
    document.dispatchEvent(new CustomEvent('fuxue:sound',{detail:getState()}));
  }
  function setParam(param,v,t=.15){
    if(!param||!ctx)return;
    const old=paramTargets.get(param),eps=Math.abs(v)>10?.5:.0025;
    if(old!==undefined&&Math.abs(old-v)<eps)return;
    paramTargets.set(param,v);
    const at=ctx.currentTime;
    if(typeof param.cancelAndHoldAtTime==='function')param.cancelAndHoldAtTime(at);
    else {param.cancelScheduledValues(at);param.setValueAtTime(param.value,at);}
    param.setTargetAtTime(v,at,t);
  }
  function panner(pan=0) {
    if(typeof ctx.createStereoPanner==='function'){
      const p=ctx.createStereoPanner();p.pan.value=pan;return p;
    }
    const p=ctx.createGain();p.gain.value=1;return p;
  }
  function makeContext(){
    if(disposed||!AC)return null;
    if(ctx)return ctx;
    try{
      ctx=new AC({latencyHint:'interactive'});
      master=ctx.createGain();master.gain.value=muted?0:volume;
      limiter=ctx.createDynamicsCompressor();limiter.threshold.value=-12;limiter.knee.value=15;limiter.ratio.value=3;limiter.attack.value=.004;limiter.release.value=.15;
      master.connect(limiter);limiter.connect(ctx.destination);
      ambient=ctx.createGain();ambient.gain.value=0;
      ambFilter=ctx.createBiquadFilter();ambFilter.type='lowpass';ambFilter.frequency.value=8000;ambFilter.Q.value=.17;
      ambient.connect(ambFilter);ambFilter.connect(master);
      birdGain=ctx.createGain();birdGain.gain.value=0;birdGain.connect(ambient);
      qinBus=ctx.createGain();qinBus.gain.value=.66;qinBus.connect(master);
      reverb=ctx.createConvolver();reverb.buffer=roomImpulse(ctx);
      const wet=ctx.createGain();wet.gain.value=.095;qinBus.connect(reverb);reverb.connect(wet);wet.connect(master);
      ctxState=ctx.state;
      ctx.addEventListener?.('statechange',()=>{ctxState=ctx?.state||'closed';emit();});
    }catch(e){ctxState='unavailable';ctx=null;emit();}
    return ctx;
  }
  // Creation + resume are deliberately synchronous in the user gesture stack.
  function unlock(){
    const c=makeContext();if(!c)return Promise.resolve(false);
    if(c.state==='running'){ctxState='running';return Promise.resolve(true);}
    let p;
    try{p=c.resume();}catch(e){ctxState='suspended';emit();return Promise.resolve(false);}
    // Safari can leave resume pending during an interruption. Do not freeze the UI.
    return Promise.race([Promise.resolve(p).then(()=>{ctxState=c.state;emit();return c.state==='running';},()=>false),
      new Promise(resolve=>setTimeout(()=>resolve(c.state==='running'),1600))]);
  }
  function load(key){
    if(buffers.has(key))return Promise.resolve(buffers.get(key));
    if(loading.has(key))return loading.get(key);
    if(!ctx||failed.has(key)||!WAVES[key])return Promise.resolve(null);
    const url=new URL(WAVES[key],ROOT);
    const p=fetch(url).then(r=>{if(!r.ok)throw new Error('HTTP '+r.status);return r.arrayBuffer();})
      .then(bytes=>new Promise((resolve,reject)=>{
        // WebKit releases supporting only callback-style decode also work.
        try{const q=ctx.decodeAudioData(bytes,resolve,reject);if(q?.then)q.then(resolve,reject);}catch(e){reject(e);}
      })).then(b=>{if(disposed)return null;buffers.set(key,b);emit();return b;})
      .catch(e=>{failed.add(key);console.warn('拂雪：音频未能载入',key,e?.message||e);emit();return null;})
      .finally(()=>loading.delete(key));
    loading.set(key,p);return p;
  }
  function stopLayer(key){
    const old=layers.get(key);if(!old)return;
    clearTimeout(old.timer);layers.delete(key);
    try{old.source.stop();}catch{}
    try{old.source.disconnect();old.gain.disconnect();old.pan.disconnect();}catch{}
  }
  async function updateLayer(key){
    if(!ctx||disposed)return;
    const value=enabled&&!hidden?layerGain(key):0,had=layers.get(key);
    if(had){
      const prev=had.target;
      if(Math.abs(prev-value)>.001){had.target=value;setParam(had.gain.gain,value,.75);}
      if(had.pan.pan)setParam(had.pan.pan,layerPan(key),.5);
      if(value>.0001&&had.timer){clearTimeout(had.timer);had.timer=null;}
      if(value<=.0001&&!had.timer){had.timer=setTimeout(()=>{had.timer=null;if(!enabled||hidden||!(layerGain(key)>.0001))stopLayer(key);},3800);}
      return;
    }
    if(value<=.0001||pendingLayers.has(key))return;
    pendingLayers.add(key);
    try{
      const original=loopBuffers.get(key)||await load(key);
      if(!original||disposed||!enabled||hidden||!(layerGain(key)>.0001)||layers.has(key)||!ctx)return;
      let b=loopBuffers.get(key);
      if(!b){b=seamless(ctx,original,key==='brook'?1.25:2.0);loopBuffers.set(key,b);buffers.delete(key);}
      const source=ctx.createBufferSource();source.buffer=b;source.loop=true;
      source.playbackRate.value=random(.994,1.006);
      const gain=ctx.createGain();gain.gain.value=0;
      const pan=panner(layerPan(key));source.connect(gain);gain.connect(pan);pan.connect(ambient);
      const target=layerGain(key);layers.set(key,{source,gain,pan,timer:null,target});
      source.start(0,random(0,Math.max(0,b.duration-.1)));setParam(gain.gain,target,.75);
    }finally{pendingLayers.delete(key);}
  }
  /** World-local water sound; inexpensive 4 Hz updates and no audio calls while off. */
  function setListener(position,yaw=0){
    if(disposed||!position)return;
    const x=Number(position.x??position[0]),z=Number(position.z??position[2]),a=Number(yaw)||0;
    if(!Number.isFinite(x)||!Number.isFinite(z))return;
    const now=performance.now();
    if(now-lastListenerAt<240)return;
    if(Number.isFinite(listenerX)&&Math.hypot(x-listenerX,z-listenerZ)<.35&&Math.abs(Math.sin((a-listenerYaw)/2))<.07)return;
    lastListenerAt=now;listenerX=x;listenerZ=z;listenerYaw=a;
    const nearX=clamp(x,-19.15,-5.42),distance=Math.abs(x-nearX);
    const v=nearX-x;waterScale=.27+.73*Math.exp(-Math.pow(distance/8.5,1.5));
    // Facing a water bank gives a gentle left/right image. Above the water it centres.
    waterPan=Math.abs(v)<.7?0:Math.sign(v)*Math.cos(a)*.62;
    if(ctx&&enabled&&!hidden){updateLayer('stream');updateLayer('brook');}
  }
  async function playSplash(kind){
    if(!enabled||muted||volume<=0||hidden||!ctx||ctx.state!=='running'||disposed)return false;
    const now=performance.now();if(now-lastSplash<220)return false;lastSplash=now;
    const key=kind==='cast'||kind==='bite'?'splashSmall':'splashFish';
    const b=await load(key);if(!b||disposed||!enabled||hidden||muted||ctx.state!=='running')return false;
    const src=ctx.createBufferSource(),g=ctx.createGain(),pan=panner(waterPan*.38);
    src.buffer=b;src.playbackRate.value=random(.91,1.09);g.gain.value=kind==='cast'?.44:kind==='bite'?.22:.55;
    src.connect(g);g.connect(pan);pan.connect(master);
    const rec={src,g,pan};effects.add(rec);
    src.onended=()=>{effects.delete(rec);try{src.disconnect();g.disconnect();pan.disconnect();}catch{}};
    src.start();effectStarts++;return true;
  }
  function onFishing(evt){const type=evt?.detail?.type;if(['cast','bite','land','release'].includes(type))playSplash(type);}
  function clearBirdTimer(){clearTimeout(birdTimer);birdTimer=null;++birdSerial;}
  function stopBirds(){
    clearBirdTimer();
    for(const rec of scheduledBirds){try{rec.source.stop(ctx.currentTime+.13);}catch{}}
    scheduledBirds.clear();
  }
  function nextBird(first=false){
    clearBirdTimer();
    if(!enabled||hidden||!ctx||weights.birds<.045)return;
    const serial=birdSerial;
    const delay=first?random(1.2,3.8):random(7,17)+12*(1-weights.birds);
    birdTimer=setTimeout(async()=>{
      birdTimer=null;
      if(serial!==birdSerial||!enabled||hidden||weights.birds<.045)return;
      const key=Math.random()<.57?'huamei':'bulbul',b=await load(key);
      if(serial!==birdSerial||disposed||!enabled||hidden||!b||weights.birds<.045){if(serial===birdSerial)nextBird();return;}
      const source=ctx.createBufferSource(),g=ctx.createGain(),p=panner(random(-.62,.62));
      source.buffer=b;source.playbackRate.value=random(.985,1.016);
      source.connect(g);g.connect(p);p.connect(birdGain);
      const len=Math.min(b.duration-.12,key==='huamei'?random(7,13):random(4.4,8.4));
      const ofs=random(.03,Math.max(.03,b.duration-len-.05));const t=ctx.currentTime+.025,end=t+len/source.playbackRate.value;
      g.gain.value=0;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(random(.45,.73),t+.24);g.gain.setValueAtTime(.49,Math.max(t+.26,end-.65));g.gain.linearRampToValueAtTime(0,end);
      const rec={source,g,p};scheduledBirds.add(rec);
      source.onended=()=>{scheduledBirds.delete(rec);try{source.disconnect();g.disconnect();p.disconnect();}catch{};};
      source.start(t,ofs,len);
      nextBird();
    },delay*1000);
  }
  function applyEnvironment(initial=false){
    weights=mixFor(env);
    if(!ctx||disposed)return;
    const on=enabled&&!hidden;
    setParam(ambient.gain,on?1:0,.5);
    setParam(ambFilter.frequency,env.weather==='rain'?7600:env.weather==='snow'?5500:env.weather==='fog'?6600:8100,.4);
    setParam(birdGain.gain,on&&weights.birds>.045?Math.min(1,.27+weights.birds*1.05):0,.6);
    for(const key of Object.keys(PAN))updateLayer(key);
    if(!on||weights.birds<.045){clearBirdTimer();}
    else if(initial||!birdTimer)nextBird(initial);
  }
  function onVisibility(){
    hidden=document.hidden;
    if(!ctx||disposed)return;
    if(hidden){
      setParam(ambient.gain,0,.1);stopBirds();
      clearTimeout(ambientStopTimer);
      ambientStopTimer=setTimeout(()=>{if(hidden)for(const k of [...layers.keys()])stopLayer(k);},1200);
    }else{
      clearTimeout(ambientStopTimer);
      if(enabled&&ctx.state!=='running')unlock().then(ok=>{if(ok)applyEnvironment(true);});
      applyEnvironment(true);
    }
  }
  if(typeof document!=='undefined'){document.addEventListener('visibilitychange',onVisibility);document.addEventListener('fuxue:fishing-action',onFishing);}
  function getState(){return {supported:!!AC,enabled,muted,volume,audible:!!ctx&&ctxState==='running'&&!muted&&volume>0,
    context:ctxState,environment:{...env},mix:{...weights},loaded:[...new Set([...buffers.keys(),...loopBuffers.keys()])],activeLayers:[...layers.keys()],errors:[...failed],qinNotes:voiceStarts,waterScale,waterPan,effectStarts};}
  async function setEnabled(on){
    if(disposed)return false;
    enabled=!!on;clearTimeout(ambientStopTimer);
    if(!enabled){
      if(ctx){applyEnvironment();stopBirds();}
      emit();return true;
    }
    if(!makeContext()){enabled=false;emit();return false;}
    const ready=unlock();applyEnvironment(true);load('splashSmall');load('splashFish');
    const ok=await ready;
    if(ok){if(enabled&&!hidden)applyEnvironment();}
    else if(enabled&&ctx?.state!=='running'){enabled=false;applyEnvironment();}
    emit();return ok;
  }
  function setVolume(v){if(Number.isFinite(+v))volume=clamp(+v);if(ctx)setParam(master.gain,muted?0:volume,.09);emit();return volume;}
  function setMuted(v){muted=!!v;if(ctx)setParam(master.gain,muted?0:volume,.08);emit();return muted;}
  function setEnvironment(next={}){
    const hour=next.hour!==null&&next.hour!==undefined&&Number.isFinite(+next.hour)?((+next.hour%24)+24)%24:env.hour;
    const weather=['clear','cloudy','rain','snow','fog'].includes(next.weather)?next.weather:env.weather;
    const season=['spring','summer','autumn','winter'].includes(next.season)?next.season:env.season;
    if(Math.abs(hour-env.hour)<.0001&&weather===env.weather&&season===env.season)return {...env};
    env={hour,weather,season};applyEnvironment();emit();return {...env};
  }
  function prepareQin(){
    if(!makeContext())return Promise.resolve(false);
    const p=unlock();
    // Request all seven small single-note samples after the instrument is opened.
    for(let i=0;i<7;i++)load('qin'+i);
    return p;
  }
  function releaseVoice(v){
    if(!v)return;
    const t=ctx.currentTime;
    try{v.g.gain.cancelScheduledValues(t);v.g.gain.setTargetAtTime(0,t,.016);v.s.stop(t+.09);}catch{}
  }
  function playQin(index,position=0,velocity=.72,technique='open'){
    index=Number(index);
    if(!Number.isInteger(index)||index<0||index>6||disposed||!makeContext())return false;
    unlock();load('qin'+index);
    position=Number.isFinite(+position)?clamp(+position):0;
    velocity=Number.isFinite(+velocity)?clamp(+velocity,.15,1):.72;
    if(!['open','pressed','harmonic'].includes(technique))technique='open';
    const info=QIN_NOTES[index],ratio=technique==='pressed'?1/(1-clamp(position,0,.825)):technique==='harmonic'?harmonicAt(position):1;
    let b=technique==='harmonic'?null:buffers.get('qin'+index);
    let isSample=!!b, baseRate=isSample?info.hz/info.recordedHz:1;
    if(!b){
      const cacheKey=technique==='harmonic'?index+'h'+ratio:index+'m';
      b=synthCache.get(cacheKey);
      if(!b){b=modelString(ctx,info.hz*(technique==='harmonic'?ratio:1),index,technique);synthCache.set(cacheKey,b);}
    }
    const s=ctx.createBufferSource();s.buffer=b;
    const g=ctx.createGain(),f=ctx.createBiquadFilter(),p=panner((index-3)*.024);
    f.type='lowpass';f.frequency.value=technique==='harmonic'?9500:3900+velocity*5800;f.Q.value=.10;
    const targetRate=baseRate*(technique==='harmonic'?1:ratio);
    const at=ctx.currentTime+.008;
    s.playbackRate.setValueAtTime(targetRate*(technique==='pressed'?.985:1),at);
    if(technique==='pressed')s.playbackRate.exponentialRampToValueAtTime(targetRate,at+.065);
    g.gain.value=0;g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime((.25+.64*velocity)*(technique==='harmonic'?.65:1),at+.008);
    s.connect(f);f.connect(g);g.connect(p);p.connect(qinBus);
    releaseVoice(voices.get(index));
    const v={s,g,p,f,baseRate,technique,index};voices.set(index,v);
    s.onended=()=>{if(voices.get(index)===v)voices.delete(index);try{s.disconnect();g.disconnect();f.disconnect();p.disconnect();}catch{}};
    s.start(at);
    voiceStarts++;emit();return true;
  }
  function bendQin(index,position){
    const v=voices.get(+index);if(!v||v.technique!=='pressed'||!ctx)return false;
    const ratio=1/(1-clamp(+position||0,0,.825));
    setParam(v.s.playbackRate,v.baseRate*ratio,.038);return true;
  }
  function stopQin(){for(const v of voices.values())releaseVoice(v);voices.clear();}
  function dispose(){
    if(disposed)return;disposed=true;enabled=false;
    clearTimeout(ambientStopTimer);clearBirdTimer();
    if(typeof document!=='undefined'){document.removeEventListener('visibilitychange',onVisibility);document.removeEventListener('fuxue:fishing-action',onFishing);}
    if(ctx){stopBirds();stopQin();for(const e of effects)try{e.src.stop();}catch{}effects.clear();for(const k of [...layers.keys()])stopLayer(k);ctx.close().catch(()=>{});}
    buffers.clear();loopBuffers.clear();synthCache.clear();loading.clear();ctx=null;ctxState='closed';
  }
  return {setEnabled,setVolume,setMuted,setEnvironment,setListener,playSplash,prepareQin,playQin,bendQin,stopQin,getState,dispose};
}
