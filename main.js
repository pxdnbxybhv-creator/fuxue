import * as THREE from 'three';
import {createStudio} from './studio.js';
import { createEngine } from './engine.js';
import { buildRoom } from './room.js';
import { buildFurniture } from './furniture.js';
import { buildTea } from './tea.js';
import { buildBooks } from './books.js';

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
let engine,books,tea,room,arts,activities,qin,sound,placement,ready=false,panelMode='',noteTimer,readerOpen=false,quality='auto',hdr='auto',fallback=false;
let prevFocus=null;const issues=[],errors=[],overlays=new Set();
const studio=createStudio({get:()=>({engine,books,room,arts,activities,qin,sound}),openPanel,closePanel,visit,notify,canImmerse:()=>ready&&!fallback&&!overlays.size});
const sv=(name)=>'<svg aria-hidden="true"><use href="#i-'+name+'"/></svg>';
const button=(caption,handler,cls='action-button')=>{let b=document.createElement('button');b.type='button';b.className=cls;b.textContent=caption;b.addEventListener('click',handler);return b;};
function notify(message,timeout=3600){clearTimeout(noteTimer);const el=$('note');el.textContent=message;el.classList.add('show');noteTimer=setTimeout(()=>el.classList.remove('show'),timeout);}
let menuOpen=false;
const setMenu=(on)=>{menuOpen=!!on;$('room-tray').hidden=!menuOpen;$('room-menu').setAttribute('aria-expanded',String(menuOpen));$('room-menu').setAttribute('aria-label',menuOpen?'合起书房手记':'打开书房手记');};
$('room-menu').onclick=()=>setMenu(!menuOpen);
$('room-tray').addEventListener('click',e=>{if(e.target.closest('button'))setMenu(false)},true);
window.addEventListener('pointerdown',e=>{if(menuOpen&&!e.target.closest('#room-tray,#room-menu'))setMenu(false)},true);
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&menuOpen){setMenu(false);$('room-menu').focus({preventScroll:true})}},true);
function unblock(){engine?.setInputEnabled?.(!panel.open&&!overlays.size&&!fallback);}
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
function dispatch(meta,obj,hit){if(!ready||!meta||panel.open||overlays.size)return;if(placement?.dispatch?.(meta,obj,hit))return;if(studio.isImmersive())return;if(meta.type==='activity'){studio.openArt(meta.id);return;}if(meta.type==='book'){books?.interact(meta.id??obj);return;}if(meta.type==='tea'){details(meta);}}
function help(){openPanel('help','书房游法','<dl class="help-table"><div><dt>环顾</dt><dd>在画面空处按住拖动，转动视线。</dd></div><div><dt>移步</dt><dd>触屏在左侧拖动移步，右侧拖动环顾，可用两指同时操作；双击空地可绕家具移步。电脑用 WASD 或方向键。点「移步」可直达一处。</dd></div><div><dt>取书</dt><dd>点书架上的书脊，或点「藏书」。拿着书时点空案面或隔板自由摆放，可转向、展卷、归架。</dd></div><div><dt>观茶</dt><dd>点壶、盏或茶承拿起，点空闲案面／隔板放下。拿着时可转向、赏鉴或放回。</dd></div><div><dt>四艺</dt><dd>可点室内器物，也可点「四艺」抚琴、对弈、习字或作画。</dd></div><div><dt>四时</dt><dd>点「时令」换时间、天气、季节，并启用流水与鸟鸣。</dd></div><div><dt>净屏</dt><dd>点右上「净屏」。Esc、三指轻触或双指长按一秒可退出。</dd></div></dl>');}
function displayCopy(d={}){return d.nativeHDR?'浏览器报告已启用扩展动态范围输出。实际亮度取决于系统、显示器和当前亮度。':d.HDRScene?'场景以高动态范围计算，当前经色调映射输出至标准动态范围。':'使用当前浏览器兼容的色彩输出。';}
function settings(){
  const renderInfo=displayCopy(engine?.getDiagnostics?.());
  openPanel('settings','画面设置','<p class="muted">画质</p><div id="quality-list" class="segment"></div><p class="muted">HDR 输出</p><div id="hdr-list" class="segment"></div><p class="muted" id="hdr-blurb"></p><button id="fullscreen-toggle" class="row-action">'+sv('expand')+'<span>全屏观看</span>'+sv('arrow')+'</button><button id="restore" class="row-action"><span>回到门前</span>'+sv('arrow')+'</button>',()=>{
    $('hdr-blurb').textContent=renderInfo;
    for(const [key,txt] of [['auto','自动'],['high','精细'],['ultra','极致'],['low','省电']]){
      const el=button(txt,()=>{quality=key;engine?.setQuality?.(key);room?.userData?.setFloorQuality?.(key);try{localStorage.setItem('fuxue.quality',key)}catch{};settings();});el.setAttribute('aria-pressed',String(quality===key));$('quality-list').append(el);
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
for(const type of ['reader','activity','qin'])document.addEventListener('fuxue:'+type,e=>{if(e.detail?.open)overlays.add(type);else overlays.delete(type);readerOpen=overlays.has('reader');document.body.classList.toggle('reader-open',overlays.size>0);unblock();});
function hideStartup(){startup.classList.add('hidden');setTimeout(()=>startup.hidden=true,490);}
function fail(error){fallback=true;errors.push(String(error?.message??error));console.warn('拂雪：三维场景未就绪。',error);$('fallback').hidden=false;[$('views'),$('tea'),$('settings'),$('arts'),$('environment'),$('immerse')].forEach(b=>b.disabled=true);hideStartup();}
THREE.DefaultLoadingManager.onError=(url)=>{issues.push(url);console.warn('资源未载入：',url);};
async function init(){
  try{
    engine=await createEngine({container:stage,onInteract:dispatch,onStatus:({type,value})=>{if(type==='display'&&panel.open&&panelMode==='settings'&&$('hdr-blurb'))$('hdr-blurb').textContent=displayCopy(value);if(type==='context')notify(value==='lost'?'图形显示暂时中断，正在恢复。藏书仍可打开。':'三维画面已恢复。');}});
    const {scene}=engine;
    engine.goTo(presets.room.position,presets.room.target,0);
    room=await buildRoom(scene);const f=await buildFurniture(scene);
    const [props,workshop,acoustic,instrument]=await Promise.all([import('./arts-furniture.js'),import('./activities.js'),import('./audio.js'),import('./qin.js')]);
    arts=await props.buildArtsFurniture(scene);sound=acoustic.createSoundscape();
    qin=instrument.createQin({sound,onPluck:i=>arts?.pluckQin?.(i)});
    activities=workshop.createActivities({onGoChange:stones=>{arts?.setGoStones?.(stones);engine?.invalidate?.(true)},onArtwork:(id,src)=>{arts?.setArtwork?.(id,src);engine?.invalidate?.()}});
    engine.setColliders?.([...(Array.isArray(f)?f:(f?.colliders??[])),...(arts?.colliders??[])]);
    tea=await buildTea(scene);books=await buildBooks(scene);
    const {createPlacement}=await import('./placement.js');placement=createPlacement({scene,engine,books,tea,arts,notify,onInspectTea:details});
    quality=engine.getRecommendedQuality?.()||'auto';
    try{const q=localStorage.getItem('fuxue.quality'),h=localStorage.getItem('fuxue.hdr');if(['auto','high','ultra','low'].includes(q)){quality=q}if(['auto','off'].includes(h)){hdr=h;engine.setHDR?.(h)}}catch{}
    engine.setQuality?.(quality);room?.userData?.setFloorQuality?.(quality);
    ready=true;studio.ready();engine.start((dt,camera)=>{books.update?.(dt,camera??engine.camera);tea?.update?.(dt);room?.userData?.update?.(dt,camera??engine.camera);arts?.update?.(dt);placement?.update?.(dt,camera??engine.camera);});
    requestAnimationFrame(()=>requestAnimationFrame(()=>{hideStartup();let first=true;try{first=!sessionStorage.getItem('fuxue.entered');sessionStorage.setItem('fuxue.entered','1')}catch{}if(first)notify('拖动环顾，点器物使用。左上印章里有手记。',4300);}));
  }catch(err){
    if(!books)try{books=await buildBooks(new THREE.Scene())}catch(e){errors.push(String(e))}
    fail(err);
  }
}
if(new URLSearchParams(location.search).get('inspect')==='1'){
  Object.defineProperty(window,'__fuxue',{get:()=>({engine,books,tea,room,arts,activities,qin,sound,placement,studio,ready,panelMode,menuOpen,readerOpen,fallback,issues:[...issues],errors:[...errors],presets,visit,settings})});
}
init();