import {beijingTime} from './beijing.js?v=4';
// 拂雪 · 四时与四艺。UI controls only; world, audio and each activity have independent owners.
const weatherLabels={clear:'晴',cloudy:'阴',rain:'雨',snow:'雪',fog:'雾'};
const seasonLabels={spring:'春',summer:'夏',autumn:'秋',winter:'冬'};
const arts={
 qin:['琴','抚琴','按弦、拨弦，听七弦余韵。'],
 go:['棋','对弈','十九道纵横，落子、提子与悔棋。'],
 calligraphy:['书','习字','在宣纸上写字，笔迹留在案上。'],
 painting:['画','作画','蘸墨设色，留一幅自己的作品。']
};
const el=id=>document.getElementById(id),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),
fmt=hour=>{const m=Math.round(hour*60)%1440;return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')};
const parseObj=key=>{try{return JSON.parse(localStorage.getItem(key))||{}}catch{return{}}};
const saveObj=(key,val)=>{try{localStorage.setItem(key,JSON.stringify(val))}catch{}};
export function createStudio({get,openPanel,closePanel,visit,notify,canImmerse}){
 const prior=parseObj('fuxue.season.v2'),old=parseObj('fuxue.season.v4'),oldAudio=parseObj('fuxue.sound.v2');
 let clockMode=old.mode==='manual'?'manual':'live';
 const civil=beijingTime();
 // Existing V3 manually chosen lighting is kept as a reusable preview, not lost on migration.
 let manual={hour:Number.isFinite(old.manual?.hour)?clamp(old.manual.hour,0,23.99):Number.isFinite(prior.hour)?clamp(prior.hour,0,23.99):civil.hour,season:seasonLabels[old.manual?.season]?old.manual.season:seasonLabels[prior.season]?prior.season:civil.season};
 const env={nightMode:(old.nightMode??prior.nightMode)==='candle'?'candle':'lamps',hour:clockMode==='manual'?manual.hour:civil.hour,weather:weatherLabels[old.weather??prior.weather]?old.weather??prior.weather:'clear',season:clockMode==='manual'?manual.season:civil.season};
 const saveEnvironment=()=>saveObj('fuxue.season.v4',{mode:clockMode,manual:{...manual},weather:env.weather,nightMode:env.nightMode});
 const audioState={ambience:oldAudio.ambience===true,muted:oldAudio.muted===true,volume:Number.isFinite(oldAudio.volume)?clamp(oldAudio.volume,0,1):.58};
 let immersive=false,envRaf=0,envTimer=0,persistTimer=0,holdTimer=0,soundStarted=false,appliedKey='',environmentReady=false;
 const environmentStats={requests:0,applied:0,lastMs:0,totalMs:0};
 const touchPoints=new Map();
 function applyEnvironment(force=false){
   clearTimeout(envTimer);envTimer=0;envRaf=0;
   if(!environmentReady&&!force)return;
   const {engine,room,sound,arts}=get(),v={...env},key=JSON.stringify(v);
   if(!engine)return;if(!force&&key===appliedKey){if(el('env-pending'))el('env-pending').hidden=true;return;}
   const start=performance.now();appliedKey=key;
   const active=engine.setEnvironment?.(v)||v;
   room?.userData?.setEnvironment?.(active);sound?.setEnvironment?.(active);arts?.setLampIntensity?.(Number.isFinite(active.lampOn)?active.lampOn:0);
   engine.invalidate?.(true);
   document.dispatchEvent(new CustomEvent('fuxue:environment',{detail:{...active}}));
   environmentStats.applied++;environmentStats.lastMs=performance.now()-start;environmentStats.totalMs+=environmentStats.lastMs;
   if(el('env-pending'))el('env-pending').hidden=true;
 }
 function queueEnvironment(immediate=false){
   clearTimeout(envTimer);if(envRaf){cancelAnimationFrame(envRaf);envRaf=0;}
   // Dragging a dial/typing time shows its label immediately but expensive weather/lighting changes
   // are committed once the hand pauses. A release/change event commits the final value.
   if(!environmentReady)return;
   const request=()=>{envTimer=0;envRaf=requestAnimationFrame(()=>{envRaf=0;applyEnvironment()});};
   if(immediate)request();else envTimer=setTimeout(request,160);
 }
 function setEnvironment(patch,persist=true){
   environmentStats.requests++;
   if(['candle','lamps'].includes(patch.nightMode))env.nightMode=patch.nightMode;
   if(Number.isFinite(patch.hour)) env.hour=clamp(patch.hour,0,23+59/60);
   if(Object.hasOwn(weatherLabels,patch.weather))env.weather=patch.weather;
   if(Object.hasOwn(seasonLabels,patch.season))env.season=patch.season;
   const different=JSON.stringify(env)!==appliedKey;if(different){if(el('env-pending'))el('env-pending').hidden=false;queueEnvironment(!persist)}
   if(persist){if(Number.isFinite(patch.hour)||Object.hasOwn(seasonLabels,patch.season)){clockMode='manual';manual={hour:env.hour,season:env.season}}clearTimeout(persistTimer);persistTimer=setTimeout(saveEnvironment,260);}
   updateEnvironmentUI();return {...env};
 }
 function setClockMode(mode){
   if(!['manual','live'].includes(mode))return;
   if(clockMode==='manual')manual={hour:env.hour,season:env.season};clockMode=mode;
   const t=beijingTime();setEnvironment(mode==='manual'?manual:{hour:t.hour,season:t.season},false);saveEnvironment();updateEnvironmentUI();
 }
 let clockTimer=0;
 function tickClock(){clearTimeout(clockTimer);if(document.hidden)return;const t=beijingTime();get().life?.syncCalendar?.();if(clockMode==='live'&&(env.hour!==t.hour||env.season!==t.season))setEnvironment({hour:t.hour,season:t.season},false);
   // Aligned civil minute; does not touch shaders or persistence every frame.
   clockTimer=setTimeout(tickClock,60000-Date.now()%60000+30);
 }
 window.addEventListener('pagehide',()=>{clearTimeout(clockTimer);clearTimeout(persistTimer);saveEnvironment()},{passive:true});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){clearTimeout(clockTimer)}else if(environmentReady)tickClock()},{passive:true});
 window.addEventListener('pageshow',()=>{if(environmentReady)tickClock()},{passive:true});
 function updateEnvironmentUI(){
   const t=el('env-time'),s=el('env-clock'),out=el('env-summary');
   if(t&&document.activeElement!==t)t.value=fmt(env.hour);
   if(s&&document.activeElement!==s)s.value=String(Math.round(env.hour*60));
   if(out)out.textContent=seasonLabels[env.season]+' · '+weatherLabels[env.weather]+' · '+fmt(env.hour);
   const dt=el('clock-mode-copy');if(dt)dt.textContent=clockMode==='live'?'此刻北京时间 · '+beijingTime().date+'。小时、季节随自然时光。':'手动时令已保留；只改光景，农作与酒坛仍按北京自然日。';
   for(const b of document.querySelectorAll('[data-clock-mode]'))b.setAttribute('aria-pressed',String(b.dataset.clockMode===clockMode));
   for(const b of document.querySelectorAll('[data-env-nightmode]'))b.setAttribute('aria-pressed',String(b.dataset.envNightmode===env.nightMode));
   for(const key of ['weather','season'])document.querySelectorAll('[data-env-'+key+']').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset[key==='weather'?'envWeather':'envSeason']===env[key])));
 }
 function updateAudioUI(){
   const a=el('ambience-on'),m=el('sound-mute'),v=el('sound-volume'),read=el('sound-volume-value');
   if(a){a.setAttribute('aria-pressed',String(audioState.ambience));a.textContent=audioState.ambience?'环境声已开':'开启环境声';}
   if(m){m.setAttribute('aria-pressed',String(audioState.muted));m.textContent=audioState.muted?'已总静音':'总静音';}
   if(v)v.value=String(Math.round(audioState.volume*100));if(read)read.textContent=Math.round(audioState.volume*100)+'%';
 }
 function audioLevels(){const {sound}=get();sound?.setVolume?.(audioState.volume);sound?.setMuted?.(audioState.muted);saveObj('fuxue.sound.v2',audioState);updateAudioUI();}
 async function setAmbience(value,explicit=true){
   const {sound}=get();if(!sound){if(explicit)notify('该浏览器暂不能开启环境声。');return false}
   audioState.ambience=!!value;updateAudioUI();
   try{const ok=await sound.setEnabled(audioState.ambience);if(ok===false&&audioState.ambience){audioState.ambience=false;if(explicit)notify('声音未能启动，可再点一次「开启环境声」。');}else soundStarted=audioState.ambience;}
   catch{audioState.ambience=false;if(explicit)notify('声音未能启动，请检查浏览器的音频权限。');}
   saveObj('fuxue.sound.v2',audioState);updateAudioUI();return audioState.ambience;
 }
 const segments=(key,labels)=>Object.entries(labels).map(([v,s])=>'<button type="button" data-env-'+key+'="'+v+'" aria-pressed="false">'+s+'</button>').join('');
 function environmentPanel(){
   openPanel('environment','四时调景','<fieldset class="control-block"><legend>时光</legend><div class="weather-pills"><button data-clock-mode="live">北京时间</button><button data-clock-mode="manual">手动调景</button></div><p id="clock-mode-copy" class="muted"></p></fieldset><p class="env-intro"><span>窗外此刻</span><output id="env-summary"></output></p><p id="env-pending" class="env-pending" aria-live="polite" hidden>松手即换景</p><div class="control-block"><label for="env-clock">时辰</label><div class="clock-row"><input type="range" id="env-clock" min="0" max="1439" step="1" aria-label="一日时辰"><input type="time" step="60" id="env-time" aria-label="准确时间"></div></div><fieldset class="control-block"><legend>天气</legend><div class="weather-pills">'+segments('weather',weatherLabels)+'</div></fieldset><fieldset class="control-block"><legend>季节</legend><div class="weather-pills">'+segments('season',seasonLabels)+'</div></fieldset><fieldset class="control-block"><legend>夜里</legend><div class="weather-pills"><button data-env-nightmode="candle">持烛夜游</button><button data-env-nightmode="lamps">室内点灯</button></div></fieldset><div class="control-block sounds"><div class="sound-title">庭院声音</div><p>流水与鸟鸣随时令、天气改变。声音仅在你启用后播放。</p><div class="sound-actions"><button type="button" id="ambience-on" class="action-button"></button><button type="button" id="sound-mute" class="action-button"></button></div><label for="sound-volume">总音量 <output id="sound-volume-value"></output></label><input type="range" id="sound-volume" min="0" max="100" step="1"></div>',body=>{
    body.querySelectorAll('[data-clock-mode]').forEach(b=>b.onclick=()=>setClockMode(b.dataset.clockMode));
    el('env-clock').oninput=e=>setEnvironment({hour:Number(e.target.value)/60});el('env-clock').onchange=()=>queueEnvironment(true);
    el('env-time').oninput=e=>{const [h,m]=e.target.value.split(':').map(Number);if(Number.isFinite(h)&&Number.isFinite(m))setEnvironment({hour:h+m/60});};
    el('env-time').onchange=()=>queueEnvironment(true);
    for(const k of ['weather','season'])body.querySelectorAll('[data-env-'+k+']').forEach(b=>b.onclick=()=>setEnvironment({[k]:b.getAttribute('data-env-'+k)}));
    body.querySelectorAll('[data-env-nightmode]').forEach(b=>b.onclick=()=>setEnvironment({nightMode:b.dataset.envNightmode}));
    el('ambience-on').onclick=()=>setAmbience(!audioState.ambience);
    el('sound-mute').onclick=()=>{audioState.muted=!audioState.muted;audioLevels()};
    el('sound-volume').oninput=e=>{audioState.volume=Number(e.target.value)/100;audioLevels()};
    if(el('env-pending'))el('env-pending').hidden=JSON.stringify(env)===appliedKey;updateEnvironmentUI();updateAudioUI();
   });
 }
 function openArt(id){
   if(!arts[id]||immersive)return;const {activities,qin}=get();const unit=id==='qin'?qin:activities;
   if(!unit){notify('此项文房活动还未就绪。');return}closePanel();visit(id);
   if(id==='qin')qin.open();else activities.open(id);
 }
 function artsPanel(){
   openPanel('arts','琴棋书画','<p class="panel-lead">四席各有其用。可从这里入席，也可直接点选室内器物。</p><div class="arts-grid">'+Object.entries(arts).map(([id,[mark,title,desc]])=>'<button class="art-choice" data-art="'+id+'"><i>'+mark+'</i><strong>'+title+'</strong><small>'+desc+'</small></button>').join('')+'</div>',body=>body.querySelectorAll('[data-art]').forEach(b=>b.onclick=()=>openArt(b.dataset.art)));
 }
 function setImmersive(on){
   if(on&&!canImmerse())return;if(immersive===!!on)return;
   closePanel();immersive=!!on;const {engine}=get();engine?.setImmersive?.(immersive);
   document.body.classList.toggle('is-immersive',immersive);el('shell').inert=immersive;
   if(immersive){el('note').classList.remove('show');engine?.renderer?.domElement?.focus?.({preventScroll:true});}
   else {clearTimeout(holdTimer);touchPoints.clear();notify('已回到书房控制。');}
 }
 function immersivePanel(){
   openPanel('immersive','净屏入境','<p class="object-copy">隐藏书房里的所有按钮、题字、准星和摇杆。仍可拖动环顾；左侧仍可拖动行走；右侧环顾。</p><p class="immersion-exit"><strong>如何回来</strong><br>电脑按 Esc；触屏三指轻触，或双指不动按住一秒。</p><button id="immersive-enter" class="action-button primary">进入无界面模式</button>',()=>el('immersive-enter').onclick=()=>setImmersive(true));
 }
 function recoverTouch(e){
   if(!immersive||e.pointerType==='mouse')return;
   if(e.type==='pointerdown'){
    touchPoints.set(e.pointerId,[e.clientX,e.clientY]);if(touchPoints.size>=3){e.preventDefault();setImmersive(false);return}
    if(touchPoints.size===2){clearTimeout(holdTimer);holdTimer=setTimeout(()=>{if(touchPoints.size>=2)setImmersive(false)},950)}
   }else if(e.type==='pointermove'){const p=touchPoints.get(e.pointerId);if(p&&Math.hypot(e.clientX-p[0],e.clientY-p[1])>13)clearTimeout(holdTimer);}
   else {touchPoints.delete(e.pointerId);clearTimeout(holdTimer);}
 }
 for(const ev of ['pointerdown','pointermove','pointerup','pointercancel'])window.addEventListener(ev,recoverTouch,{capture:true,passive:false});
 window.addEventListener('keydown',e=>{if(immersive&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();setImmersive(false)}},true);
 function ready(){
   el('arts').onclick=artsPanel;el('environment').onclick=environmentPanel;el('immerse').onclick=immersivePanel;environmentReady=true;applyEnvironment(true);audioLevels();tickClock();
   // Restored sound still requires a user's gesture on iPadOS. Never autoplay unrequested sound.
   if(audioState.ambience){const restore=()=>{window.removeEventListener('pointerdown',restore,true);window.removeEventListener('keydown',restore,true);if(audioState.ambience&&!soundStarted)setAmbience(true,false)};window.addEventListener('pointerdown',restore,true);window.addEventListener('keydown',restore,true);}
 }
 return {ready,environmentPanel,artsPanel,openArt,immersivePanel,setImmersive,setEnvironment,getEnvironment:()=>({...env}),getClockMode:()=>clockMode,setClockMode,getEnvironmentDiagnostics:()=>({...environmentStats,pending:!!envTimer||!!envRaf,applied:environmentStats.applied}),getAudioState:()=>({...audioState}),isImmersive:()=>immersive};
}
