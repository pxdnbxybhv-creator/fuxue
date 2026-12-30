import * as THREE from 'three';
import {createStudio} from './studio.js?v=5';
import { createEngine } from './engine.js?v=5';
import {buildWorld} from './new-world.js?v=5';
import {buildPrivateStudy} from './private-study.js?v=5';
import {buildFarmAndPets} from './farm-and-pets.js?v=5';
import {buildKitchen,createCooking,KITCHEN_ITEMS,COOK_RECIPES} from './cooking.js?v=5';
import {createLife} from './life.js?v=5';
import {buildFishing} from './fishing.js?v=5';
import {buildFishJar} from './fish-jar.js?v=5';
import { buildFurniture } from './furniture.js?v=5';
import { buildTea } from './tea.js?v=5';
import { buildBooks } from './books.js?v=5';

const $ = (id) => document.getElementById(id);
const stage=$('stage'),panel=$('panel'),panelBody=$('panel-body'),startup=$('startup');
const presets={
  room:{name:'入室',position:[2.13,1.54,2.78],target:[-.76,1.06,-1.19],desc:'从门前看书案、窗影与远处的书架。'},
  desk:{name:'书案',position:[-.6,1.36,.57],target:[-.36,.85,-.74],desc:'在案边坐定，抬头可见窗光。'},
  tea:{name:'茶席',position:[.93,1.13,-.19],target:[.65,.875,-.67],desc:'近看釉色、壶身和盏中的茶汤。'},
  shelf:{name:'书架',position:[2.38,1.46,-1.46],target:[2.4,1.33,-2.8],desc:'走近藏书，点选书脊即可取阅。'},
  qin:{name:'琴席',position:[-2.48,1.43,-1.55],target:[-3.67,.83,-1.61],desc:'临窗抚琴。'},
  go:{name:'棋席',position:[-1.45,1.48,1.92],target:[-2.65,.72,2.23],desc:'十九路枰前，黑白对坐。'},
  calligraphy:{name:'书席',position:[2.50,1.42,.91],target:[3.72,.78,.91],desc:'取笔，落墨于纸。'},
  painting:{name:'画席',position:[2.50,1.42,1.89],target:[3.72,.78,1.89],desc:'留一幅案头小画。'},
  window:{name:'窗下',position:[-3.30,1.62,.15],target:[-8.7,.65,-.50],desc:'循光向西，细看窗格与墙面的纹理。'}
};
let lastInteraction=null,world,privateHome,farm,cooking,kitchen,life,fishing,fishJar,environment={},candle,engine,books,tea,room,arts,activities,qin,sound,placement,ready=false,panelMode='',noteTimer,readerOpen=false,quality='auto',hdr='auto',adaptive=true,fallback=false;
let prevFocus=null,lastCandleSave='';const issues=[],errors=[],overlays=new Set();
function candleStatus(v){if(!v)return;const bar=$('candle-tools');bar.hidden=!v.held||studio.isImmersive();$('candle-light').textContent=v.lit?'熄烛':'点烛';$('candle-place').textContent=v.placing?'取消放置':'选处放下';if(v.message)notify(v.message);
 if(life&&ready&&!v.held&&v.position?.every(Number.isFinite)){const next={lit:!!v.lit,touched:!!v.touched,position:v.position.map(x=>Math.round(x*10000)/10000)},key=JSON.stringify(next);if(key!==lastCandleSave){lastCandleSave=key;life.setSnapshot('candle',next)}}
}
$('candle-light').onclick=()=>engine?.candle?.toggle();$('candle-place').onclick=()=>{const c=engine?.candle;if(!c)return;if(c.getState().placing)c.cancelPlacement();else{c.beginPlacement();notify('点近处平坦的桌面或地面放下烛台。')}};
const SL={spring:'春',summer:'夏',autumn:'秋',winter:'冬'};
const landDescriptions={hall:'青花茶具、四艺和藏书都在会客厅。',courtyard:'穿过石铺的前庭。',kitchen:'去灶间切配、烹调，或查看陶坛。',farm:'从菜畦间的小径过去，照看四时作物。',animals:'去看鸡、鸭和猫。',bridge:'沿真实坡面跨上石桥。',river:'走到东岸临水处。',pavilion:'循石桥和木栈道去水榭。',westGarden:'过河逛西园。',backGarden:'走到屋后的花木间。'};
const aptLabel=id=>KITCHEN_ITEMS[id]?.name||({soybean:'黄豆',teaLeaf:'新茶',riceWine:'封藏酒札'}[id])||COOK_RECIPES.find(r=>r.output===id)?.name||(id.startsWith('seed-')?aptLabel(id.slice(5))+'种':id);
function seeDay(){if(!life)return;
 const s=life.getState();openPanel('daybook','居中手记','<p class="day-stamp"></p><dl class="help-table"><div><dt>起居</dt><dd>点床榻只躺下休息；点「小憩」只会恢复精神，时辰仍随北京自然时间；菜蔬与陶坛随真实自然日生长、熟成。生活日期和季节按北京时间自然变化；手动时令只改变光景，不快进种养。</dd></div><div><dt>过日子</dt><dd>可沿院门走到菜圃、禽舍，去河边持竿垂钓、庭前养鱼或进灶间做饭。点眼前的物件即可动手。</dd></div></dl><h3>米柜与种匣</h3><div class="pantry-list"></div><h3>近日日记</h3><ol class="diary-lines"></ol>',body=>{body.querySelector('.day-stamp').textContent=s.date+' · '+SL[s.season]+' · 居此第'+s.day+'日　精神 '+s.energy+' / 100';const bag=body.querySelector('.pantry-list');for(const [id,n] of Object.entries(s.inventory).sort((a,b)=>Number(a[0].startsWith('seed-'))-Number(b[0].startsWith('seed-')))){const e=document.createElement('span');e.textContent=aptLabel(id)+' ×'+n;bag.append(e)}const notes=body.querySelector('ol');for(const o of [...s.journal].reverse()){const li=document.createElement('li');li.textContent='第'+o.day+'日 · '+o.text;notes.append(li)}})}
const restPoses={
 sleep:{mode:'lie',position:[8.79,.84,-2.34],target:[7.45,1.58,-2.07],exitPosition:[7.40,1.55,-1.28],exitTarget:[8.1,.68,-2.33]},
 'sit-private':{mode:'sit',position:[6.88,1.175,.19],target:[6.90,.93,1],exitPosition:[6.28,1.55,.26],exitTarget:[6.92,.81,1]},
 'sit-hall':{mode:'sit',position:[-.18,1.17,.47],target:[-.43,.91,-.65],exitPosition:[-.81,1.55,.60],exitTarget:[-.22,.82,-.7]},
 'sit-daybed':{mode:'sit',position:[-3.80,1.15,.42],target:[-2.15,1.25,.18],exitPosition:[-2.92,1.55,.42],exitTarget:[-3.83,.50,.42]}
};
function reflectRest(info){const rest=info&&((info.mode==='sit'||info.mode==='lie')||info.active)?info:null;$('rest-tools').hidden=!rest;$('rest-night').hidden=(rest?.mode??rest?.type)!=='lie';$('rest-caption').textContent=rest?.mode==='lie'?'卧听窗声':'闲坐'}
function settle(id,meta){const pose=meta?.restPose||restPoses[id];if(!pose||!engine?.enterRest)return false;const old=engine.getRestState?.();if(old?.mode===pose.mode){engine.exitRest();reflectRest(null);return true}engine.enterRest(pose);reflectRest(engine.getRestState?.()||pose);return true}
$('rest-stand').onclick=()=>{engine?.exitRest?.();reflectRest(null)};$('rest-night').onclick=()=>sleepHere();
function sleepHere(){openPanel('sleep','卧听窗声','<p class="object-copy">在榻上小憩片刻，恢复精神。日夜和四季与北京时间一致，睡眠不会让农作或酒坛提前熟成。</p>',body=>body.append(button('小憩片刻',()=>{life.rest();closePanel();notify('稍歇片刻，精神渐复。');},'action-button primary')))}
const studio=createStudio({get:()=>({engine,books,room,arts,activities,qin,sound,life}),openPanel,closePanel,visit,notify,canImmerse:()=>ready&&!fallback&&!overlays.size});
const sv=(name)=>'<svg aria-hidden="true"><use href="#i-'+name+'"/></svg>';
const button=(caption,handler,cls='action-button')=>{let b=document.createElement('button');b.type='button';b.className=cls;b.textContent=caption;b.addEventListener('click',handler);return b;};
function notify(message,timeout=3600){clearTimeout(noteTimer);const el=$('note');el.textContent=message;el.classList.add('show');noteTimer=setTimeout(()=>el.classList.remove('show'),timeout);}
let menuOpen=false;
const setMenu=(on)=>{menuOpen=!!on;$('room-tray').hidden=!menuOpen;$('room-menu').setAttribute('aria-expanded',String(menuOpen));$('room-menu').setAttribute('aria-label',menuOpen?'合起书房手记':'打开书房手记');};
$('room-menu').onclick=()=>setMenu(!menuOpen);
$('room-tray').addEventListener('click',e=>{if(e.target.closest('button'))setMenu(false)},true);
window.addEventListener('pointerdown',e=>{if(menuOpen&&!e.target.closest('#room-tray,#room-menu'))setMenu(false)},true);
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&menuOpen){setMenu(false);$('room-menu').focus({preventScroll:true})}},true);
function unblock(){engine?.setInputEnabled?.(!panel.open&&!overlays.size&&!fallback);engine?.setOverlayMode?.(panel.open||(overlays.size&&!overlays.has('cooking')&&!overlays.has('fishing'))?'dialog':'world');}
function openPanel(mode,title,html,bind){
  if(overlays.size||studio.isImmersive())return;
  prevFocus=document.activeElement;panelMode=mode;
  $('panel-title').textContent=title;panelBody.innerHTML=html;bind?.(panelBody);
  if(!panel.open)panel.showModal();unblock();$('panel-close').focus({preventScroll:true});
}
function closePanel(){if(panel.open)panel.close();}
panel.addEventListener('close',()=>{panelMode='';unblock();if(prevFocus?.isConnected&&!overlays.size&&!studio.isImmersive()){const focus=prevFocus.getClientRects().length?prevFocus:$('room-menu');focus.focus?.({preventScroll:true})}});
const outsidePanel=e=>{const b=panel.getBoundingClientRect();return e.target===panel&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)};
let backdropDown=false;panel.addEventListener('pointerdown',e=>backdropDown=outsidePanel(e));
// A synthetic click after a touch that opened this dialog is not a backdrop tap.
panel.addEventListener('click',e=>{if(backdropDown&&outsidePanel(e))closePanel();backdropDown=false});
panel.addEventListener('pointercancel',()=>{backdropDown=false});panel.addEventListener('close',()=>{backdropDown=false});
$('panel-close').onclick=closePanel;
function visit(key){
  const p=presets[key];if(!p||!engine)return;closePanel();
  engine.goTo(p.position,p.target,matchMedia('(prefers-reduced-motion:reduce)').matches?0:.85);
  if(key==='tea')notify('茶席 · 点选壶或盏可细看。');if(key==='shelf')notify('藏书 · 点书脊取阅，也可在手记中打开“藏书”。');
}
function views(){if(!engine||fallback)return;
  openPanel('views','移步换景',Object.entries(presets).map(([key,p],i)=>'<button class="choice" data-pose="'+key+'"><span class="num">0'+(i+1)+'</span><span><strong>'+p.name+'</strong><small>'+p.desc+'</small></span>'+sv('arrow')+'</button>').join(''),body=>{body.querySelectorAll('button').forEach(b=>b.onclick=()=>visit(b.dataset.pose));});
}
function shelf(){if(!books){notify('藏书尚未就绪，请稍候。');return;}closePanel();books.shelf();}
function details(meta){
  const labels={'pot':'青花执壶','cup':'茶盏','tray':'茶盘','saucer':'盏托'};
  let label=meta?.label??meta?.name??meta?.title??labels[meta?.id]??'茶席';
  openPanel('tea',String(label),'<p class="object-copy"></p>',body=>{body.querySelector('.object-copy').textContent=meta?.description||'冬日窗光落在瓷釉上。移步近看壶、盏、托与茶汤。';body.append(button('移至茶席',()=>visit('tea'),'action-button primary'));});
}
function dispatch(meta,obj,hit){if(new URLSearchParams(location.search).get('inspect')==='1')lastInteraction={type:meta?.type,id:meta?.id,distance:hit?.distance,input:engine?.getInputEnabled?.(),panel:panel.open,overlays:[...overlays]};if(!ready||!meta||panel.open||overlays.size)return;if(placement?.dispatch?.(meta,obj,hit))return;if((meta.type==='life'&&restPoses[meta.id])||meta.type==='rest'){if(hit?.distance>4){if(!studio.isImmersive())notify('走近榻边或椅边。');return}if(settle(meta.id,meta))return}if(studio.isImmersive())return;if(meta.type==='fishing'){fishing?.interact(meta,obj,hit);return;}if(meta.type==='fishjar'){if(hit?.distance>4.2){notify('走近水缸再照料鱼儿。');return;}fishJar?.open();return;}if(meta.type==='farm'||meta.type==='animal'){farm?.interact(meta,obj,hit);return;}if(meta.type==='cooking'){if(hit&&hit.distance>4.2){notify('走近灶台，再动手。');return;}cooking?.open(meta.id);return;}if(meta.type==='life'){if(hit&&hit.distance>4){notify('再走近一些。');return}if(meta.id==='sleep')sleepHere();if(meta.id==='creel')fishing?.open('east');return;}if(meta.type==='activity'){studio.openArt(meta.id);return;}if(meta.type==='book'){books?.interact(meta.id??obj);return;}if(meta.type==='tea'){details(meta);}}
function help(){openPanel('help','书房游法','<dl class="help-table"><div><dt>环顾</dt><dd>在画面空处按住拖动，转动视线。</dd></div><div><dt>移步</dt><dd>触屏在左侧拖动移步，右侧拖动环顾，可用两指同时操作；双击空地可绕家具移步。电脑用 WASD 或方向键。手记中的「移步」会沿可通行的路线带路。</dd></div><div><dt>取书</dt><dd>点书架上的书脊，或点「藏书」。拿着书时点空案面或隔板自由摆放，可转向、展卷、归架。</dd></div><div><dt>观茶</dt><dd>点壶、盏或茶承拿起，点空闲案面／隔板放下。拿着时可转向、赏鉴或放回。</dd></div><div><dt>烛游</dt><dd>床头铜烛台可以拿起；拿着时再点它或按 C 可点灭，点空桌面放下。也可用手记的「时令」切换夜灯。</dd></div><div><dt>四艺</dt><dd>可点室内器物，也可点「四艺」抚琴、对弈、习字或作画。</dd></div><div><dt>垂钓</dt><dd>到河岸取竹竿，实际抛线、看浮标，咬钩后控线收鱼。钓得的活鱼可放生、收进食篮或养入庭前水缸。水缸可投喂添水。</dd></div><div><dt>四时</dt><dd>点「时令」换时间、天气、季节，并启用流水与鸟鸣。</dd></div><div><dt>净屏</dt><dd>点左上手记里的「净屏」。Esc、三指轻触或双指长按一秒可退出。</dd></div></dl>');}
function displayCopy(d={}){return d.nativeHDR?'浏览器报告已启用扩展动态范围输出。实际亮度取决于系统、显示器和当前亮度。':d.HDRScene?'场景以高动态范围计算，当前经色调映射输出至标准动态范围。':'使用当前浏览器兼容的色彩输出。';}
function settings(){
  const renderInfo=displayCopy(engine?.getDiagnostics?.());
  openPanel('settings','画面设置','<p class="muted">画质</p><div id="quality-list" class="segment"></div><p id="quality-summary" class="muted"></p><button id="adaptive-quality" class="row-action"><span>随设备负荷动态调节</span></button><p class="muted">走动舒适度</p><div id="comfort-list"></div><p class="muted">HDR 输出</p><div id="hdr-list" class="segment"></div><p class="muted" id="hdr-blurb"></p><button id="fullscreen-toggle" class="row-action">'+sv('expand')+'<span>全屏观看</span>'+sv('arrow')+'</button><button id="restore" class="row-action"><span>回到门前</span>'+sv('arrow')+'</button>',()=>{
    $('hdr-blurb').textContent=renderInfo;
    const perf=engine?.getDiagnostics?.(),summary=$('quality-summary'),adapt=$('adaptive-quality');
    if(summary)summary.textContent=(quality==='low'?'省电：单次直接绘制、低精远物，水面依然流动。':quality==='auto'?'自动：走动优先流畅，安静凝望时再恢复细节。':'精细／极致保留高质量贴图、表面光照与可用抗锯齿。')+(perf?.width&&perf?.height?' 当前内部像素 '+perf.width+'×'+perf.height+'。':'');
    if(adapt){adapt.setAttribute('aria-pressed',String(adaptive));adapt.onclick=()=>{adaptive=!adaptive;engine.setAdaptive?.(adaptive);try{localStorage.setItem('fuxue.adaptive.v4',String(adaptive))}catch{};settings()}}

    const nav=engine?.getNavigationOptions?.()||{};const wrap=$('comfort-list');if(wrap){wrap.innerHTML='<label for="comfortable-fov">视野 <output id="fov-num"></output></label><input type="range" id="comfortable-fov" min="40" max="65" step="1"><label for="turn-speed">转头速度 <output id="turn-num"></output></label><input type="range" id="turn-speed" min="35" max="150" step="5"><small>默认松手即停，不自动摇晃头部。</small>';const sync=()=>{const f=+$('comfortable-fov').value,v=+$('turn-speed').value/100;$('fov-num').textContent=f+'°';$('turn-num').textContent=Math.round(v*100)+'%';engine.setNavigationOptions?.({fov:f,lookSensitivity:v,headBob:false});try{localStorage.setItem('fuxue.comfort.v3',JSON.stringify({fov:f,lookSensitivity:v}))}catch{}};$('comfortable-fov').value=String(nav.fov||50);$('turn-speed').value=String(Math.round((nav.lookSensitivity||1)*100));$('comfortable-fov').oninput=sync;$('turn-speed').oninput=sync;sync();}

    for(const [key,txt] of [['auto','自动'],['high','精细'],['ultra','极致'],['low','省电']]){
      const el=button(txt,()=>{quality=key;engine?.setQuality?.(key);world?.setQuality?.(key);fishJar?.setQuality?.(key);try{localStorage.setItem('fuxue.quality',key)}catch{};settings();});el.setAttribute('aria-pressed',String(quality===key));$('quality-list').append(el);
    }
    for(const [key,txt] of [['auto','按设备能力'],['off','标准输出']]){
      const el=button(txt,()=>{hdr=key;engine?.setHDR?.(key);try{localStorage.setItem('fuxue.hdr',key)}catch{};settings();});el.setAttribute('aria-pressed',String(hdr===key));$('hdr-list').append(el);
    }
    const full=$('fullscreen-toggle');full.hidden=!document.fullscreenEnabled; if(full.hidden)full.style.display='none';
    full.onclick=async()=>{closePanel();try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{notify('当前浏览器未允许全屏。');}};
    $('restore').onclick=()=>visit('room');
  });
}
$('fallback-books').onclick=shelf;$('reload').onclick=()=>location.reload();$('help').onclick=help;$('views').onclick=views;$('settings').onclick=settings;$('tea').onclick=()=>visit('tea');$('shelf').onclick=shelf;
$('daybook').onclick=seeDay;
for(const type of ['reader','activity','qin','farm','cooking','fishing','fishjar'])document.addEventListener('fuxue:'+type,e=>{if(e.detail?.open)overlays.add(type);else overlays.delete(type);readerOpen=overlays.has('reader');document.body.classList.toggle('reader-open',overlays.size>0);unblock();});
function hideStartup(){startup.classList.add('hidden');setTimeout(()=>startup.hidden=true,490);}
function fail(error){fallback=true;errors.push(String(error?.message??error));console.warn('拂雪：三维场景未就绪。',error);$('fallback').hidden=false;[$('views'),$('tea'),$('settings'),$('arts'),$('environment'),$('immerse')].forEach(b=>b.disabled=true);hideStartup();}
THREE.DefaultLoadingManager.onError=(url)=>{issues.push(url);console.warn('资源未载入：',url);};
async function init(){
  try{
    engine=await createEngine({container:stage,onInteract:dispatch,onStatus:({type,value})=>{if(type==='display'&&panel.open&&panelMode==='settings'&&$('hdr-blurb'))$('hdr-blurb').textContent=displayCopy(value);if(type==='rest')reflectRest(value);if(type==='candle')candleStatus(value);if(type==='navigation'&&value?.message)notify(value.message);if(type==='context')notify(value==='lost'?'图形显示暂时中断，正在恢复。藏书仍可打开。':'三维画面已恢复。');}});
    const {scene}=engine;
    quality=engine.getRecommendedQuality?.()||'auto';
    try{const q=localStorage.getItem('fuxue.quality'),h=localStorage.getItem('fuxue.hdr');if(['auto','high','ultra','low'].includes(q))quality=q;if(['auto','off'].includes(h)){hdr=h;engine.setHDR?.(h)}}catch{}
    engine.setQuality(quality);try{adaptive=localStorage.getItem('fuxue.adaptive.v4')!=='false'}catch{}engine.setAdaptive?.(adaptive);
    try{const c=JSON.parse(localStorage.getItem('fuxue.comfort.v3'));if(c&&Number.isFinite(c.fov)&&Number.isFinite(c.lookSensitivity))engine.setNavigationOptions?.({fov:Math.max(40,Math.min(65,c.fov)),lookSensitivity:Math.max(.35,Math.min(1.5,c.lookSensitivity)),headBob:false})}catch{}

    life=createLife({season:studio.getEnvironment().season,onChange:(kind,state)=>{if(kind==='day'){farm?.update(0,engine.camera,environment);cooking?.tick?.()}}});
    // Realtime season is managed by studio; a persistent manual sky is independent from the biological clock.
    world=buildWorld(scene,{quality});room=world.group;privateHome=buildPrivateStudy(scene);
    const f=buildFurniture(scene);
    const study=world.landmarks.bedroom;
    Object.assign(presets,{room:{...study,name:'小书房',desc:'落日在窗外，寝榻边一灯初上。'},...Object.fromEntries(Object.entries(world.landmarks).filter(([k])=>landDescriptions[k]).map(([k,p])=>[k,{...p,name:p.label,desc:landDescriptions[k]}]))});
    for(const [k,txt] of [['privateDesk','走近小书案，可自由放置书本和茶盏。'],['bed','寝榻休息，静躺听夜风。']])presets[k]={...privateHome.stations[k],name:k==='bed'?'寝榻':'窗下书案',desc:txt};
    // The fixed daily creel award is removed; each fish now comes from an actual rod game.
    engine.setWalkable(world);candle=engine.candle;
    kitchen=buildKitchen(scene,{origin:[7.2,0,5.8]});cooking=createCooking({...life,engine,kitchen,snapshot:life.getSnapshot('cooking'),onChange:s=>life.setSnapshot('cooking',s),onState:s=>{kitchen.setCookingState(s);engine.setCookingState?.(s)}});
    farm=await buildFarmAndPets(scene,{life,heightAt:world.heightAt,notify,snapshot:life.getSnapshot('farm'),onChange:s=>life.setSnapshot('farm',s)});
    fishJar=buildFishJar(scene,{life,notify,snapshot:life.getSnapshot('fishJar'),onChange:s=>life.setSnapshot('fishJar',s)});
    fishJar.setQuality?.(quality);
    fishing=buildFishing(scene,{engine,life,tank:fishJar,heightAt:world.heightAt,environment:()=>environment,notify,snapshot:life.getSnapshot('fishing'),onChange:s=>life.setSnapshot('fishing',s)});
    Object.assign(presets,Object.fromEntries(Object.entries(fishing.stations||{}).map(([k,v])=>[k,{...v,desc:v.desc||'走近竹竿，看水纹、抛竿与收线。'}])),Object.fromEntries(Object.entries(fishJar.stations||{}).map(([k,v])=>[k,{...v,desc:v.desc||'看活鱼游动，投喂、换水或放生。'}])));
    if(farm.assetErrors?.length)issues.push(...farm.assetErrors);
    document.addEventListener('fuxue:environment',e=>{environment=e.detail;privateHome.setEnvironment(environment)});
    engine.goTo(presets.room.position,presets.room.target,0);
    const [props,workshop,acoustic,instrument]=await Promise.all([import('./arts-furniture.js?v=5'),import('./activities.js?v=5'),import('./audio.js?v=5'),import('./qin.js?v=5')]);
    arts=await props.buildArtsFurniture(scene);sound=acoustic.createSoundscape();
    qin=instrument.createQin({sound,onPluck:i=>arts?.pluckQin?.(i)});
    activities=workshop.createActivities({onGoChange:stones=>{arts?.setGoStones?.(stones);engine?.invalidate?.(true)},onArtwork:(id,src)=>{arts?.setArtwork?.(id,src);engine?.invalidate?.()}});
    engine.setColliders?.([...(Array.isArray(f)?f:(f?.colliders??[])),...(arts?.colliders??[]),...world.colliders,...privateHome.colliders,...kitchen.colliders,...farm.colliders,...(fishJar.colliders||[])]);
    tea=await buildTea(scene);books=await buildBooks(scene);
    const {createPlacement}=await import('./placement.js?v=5');placement=createPlacement({scene,engine,books,tea,arts,notify,onInspectTea:details,surfaces:privateHome.placementSurfaces});
    const oldCandle=life.getSnapshot('candle');if(oldCandle?.position?.length===3&&oldCandle.position.every(Number.isFinite)&&Math.abs(oldCandle.position[0])<40&&Math.abs(oldCandle.position[2])<32&&oldCandle.position[1]>=-.55&&oldCandle.position[1]<4&&candle){candle.root.position.fromArray(oldCandle.position);if(oldCandle.touched)candle.setLit(oldCandle.lit);}
    studio.ready();await engine.prepare?.({budgetMs:1000});ready=true;engine.start((dt,camera)=>{books.update?.(dt,camera??engine.camera);tea?.update?.(dt);room?.userData?.update?.(dt,camera??engine.camera,engine.renderer);arts?.update?.(dt);farm?.update(dt,camera??engine.camera,environment);kitchen?.update(dt,environment,camera??engine.camera);sound?.setListener?.((camera??engine.camera).position,(camera??engine.camera).rotation.y);fishing?.update?.(dt,camera??engine.camera,environment);fishJar?.update?.(dt,camera??engine.camera,environment);placement?.update?.(dt,camera??engine.camera);});
    requestAnimationFrame(()=>requestAnimationFrame(()=>{hideStartup();let first=true;try{first=!sessionStorage.getItem('fuxue.entered');sessionStorage.setItem('fuxue.entered','1')}catch{}if(first)notify('从窗下开始。推开视线，沿门走出去；左上印章里有手记。',4300);}));
  }catch(err){
    if(!books)try{books=await buildBooks(new THREE.Scene())}catch(e){errors.push(String(e))}
    fail(err);
  }
}
if(new URLSearchParams(location.search).get('inspect')==='1'){
  Object.defineProperty(window,'__fuxue',{get:()=>({engine,books,tea,room,arts,activities,qin,sound,placement,studio,world,privateHome,kitchen,cooking,farm,life,fishing,fishJar,environment,candle,ready,lastInteraction,panelMode,menuOpen,readerOpen,fallback,issues:[...issues],errors:[...errors],presets,visit,settings})});
}
init();