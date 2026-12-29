import { QIN_NOTES, QIN_HUI } from './audio.js?v=4';

/** Accessible touch/keyboard guqin overlay. No music plays until touched. */
export function createQin({sound,onPluck}={}){
  const names=['一','二','三','四','五','六','七'];
  const pitches=['C₂','D₂','F₂','G₂','A₂','C₃','D₃'];
  const modeCopy={
    open:['散音','左手不按弦。拨动任意一弦，听木腔清幽的余韵。'],
    pressed:['按音','点弦上的不同位置可发不同音高；沿弦左右滑动，聆听绰注吟猱的音高变化。'],
    harmonic:['泛音','在琴徽附近轻触弦面，可取清亮的自然泛音。选择的位置会就近对应琴徽泛音。']
  };
  const dialog=document.createElement('dialog');dialog.className='fxq-dialog';dialog.setAttribute('aria-label','抚琴');
  dialog.innerHTML=`
    <div class="fxq-shell">
      <header class="fxq-header">
        <div class="fxq-heading"><span aria-hidden="true" class="fxq-seal">琴</span><div><div class="fxq-kicker">拂雪 · 四艺</div><h2>抚琴 <small>七弦</small></h2></div></div>
        <button type="button" aria-label="退出抚琴，返回书房" class="fxq-close">归室 <span aria-hidden="true">×</span></button>
      </header>
      <div class="fxq-description"><div><strong>正调</strong>　<span>七弦 · 十三徽</span></div><span class="fxq-pitch-copy">C　D　F　G　A　C　D</span></div>
      <div class="fxq-play">
        <div class="fxq-jaw fxq-jaw-left" aria-hidden="true"></div>
        <div class="fxq-jaw fxq-jaw-right" aria-hidden="true"></div>
        <div class="fxq-hui" aria-hidden="true">${QIN_HUI.map((p,i)=>`<span style="left:${p*100}%"><i></i><small>${13-i}</small></span>`).join('')}</div>
        <div class="fxq-strings" aria-label="古琴七根可演奏的弦" role="group">
          ${QIN_NOTES.map((n,i)=>`<button type="button" class="fxq-string" data-string="${i}" aria-label="${names[i]}弦，${pitches[i]}，键盘 ${i+1}" style="--fxq-weight:${1.75-i*.17}px"><span class="fxq-string-name"><b>${names[i]}</b><small>${i+1}</small></span><i class="fxq-wire" aria-hidden="true"></i><span class="fxq-string-note">${n.name}</span><i class="fxq-touch" aria-hidden="true"></i></button>`).join('')}
          <div class="fxq-position-marker" aria-hidden="true"></div>
        </div>
        <span class="fxq-bridge-caption">龙龈</span><span class="fxq-bridge-caption right">岳山</span>
      </div>
      <div class="fxq-techniques" role="group" aria-label="演奏指法">
        ${Object.entries(modeCopy).map(([id,[label]])=>`<button type="button" data-mode="${id}" aria-pressed="${id==='open'}">${label}</button>`).join('')}
      </div>
      <div class="fxq-meta"><p class="fxq-guidance">${modeCopy.open[1]}</p><div class="fxq-position" hidden><label for="fxq-finger">徽位</label><input type="range" id="fxq-finger" min="0" max="100" value="50" aria-label="左手取音位置"><output>七徽</output></div></div>
      <div class="fxq-foot"><span class="fxq-sound-note" role="status">轻触琴弦即可发声。</span><span>触屏：拨弦、扫弦　键盘：1–7</span></div>
      <p class="fxq-credit">散音采自开放许可的真实古琴单音；按音、泛音和余韵采用本地音色模型。演奏完全留在此设备。</p>
    </div>`;
  document.body.append(dialog);
  const $=s=>dialog.querySelector(s), board=$('.fxq-strings'),
    strings=[...dialog.querySelectorAll('.fxq-string')],slider=$('#fxq-finger'),
    marker=$('.fxq-position-marker'), status=$('.fxq-sound-note');
  const activePointers=new Map(), animations=new Map();
  let mode='open',position=.5,lastFocus=null,opened=false;
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
  function emit(value){document.dispatchEvent(new CustomEvent('fuxue:qin',{detail:{open:value,id:'qin'}}));}
  function setPosition(p){
    position=clamp(p);slider.value=String(Math.round(position*100));marker.style.left=(position*100)+'%';
    let h=0;for(let i=1;i<QIN_HUI.length;i++)if(Math.abs(QIN_HUI[i]-position)<Math.abs(QIN_HUI[h]-position))h=i;
    const no=13-h;
    $('.fxq-position output').textContent=Math.abs(QIN_HUI[h]-position)<.035||mode==='harmonic'?({1:'一',2:'二',3:'三',4:'四',5:'五',6:'六',7:'七',8:'八',9:'九',10:'十',11:'十一',12:'十二',13:'十三'}[no]+'徽'):'弦位 '+Math.round(position*100)+'%';
  }
  function displayMode(next){
    if(!modeCopy[next])return;
    mode=next;
    for(const b of dialog.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
    $('.fxq-guidance').textContent=modeCopy[mode][1];
    $('.fxq-position').hidden=mode==='open';
    dialog.dataset.mode=mode;setPosition(position);
  }
  function refreshAudio(){
    const state=sound?.getState?.();
    if(!state?.supported){status.textContent='当前浏览器不支持声音输出。';return;}
    if(state.muted||state.volume===0){status.textContent='音量已静音，可在书房声音设置中调整。';return;}
    if(state.context==='running')status.textContent='琴音已就绪 · 可同时拨动多根弦';
    else status.textContent='轻触琴弦即可发声。';
  }
  function flash(index,p){
    const row=strings[index];if(!row)return;
    clearTimeout(animations.get(index));
    row.classList.remove('vibrating');void row.offsetWidth;
    const touch=row.querySelector('.fxq-touch');
    touch.style.left=(clamp(p)*100)+'%';
    row.classList.add('vibrating');
    animations.set(index,setTimeout(()=>{row.classList.remove('vibrating');animations.delete(index);},670));
  }
  function pluck(index,p,velocity=.75){
    if(!opened||index<0||index>=strings.length)return;
    if(mode!=='open')setPosition(p);
    if(!sound?.playQin?.(index,p,velocity,mode)){status.textContent='当前设备无法发声。';}
    else refreshAudio();
    flash(index,p);
    try{onPluck?.(index);}catch(e){console.warn('琴弦动画',e);}
  }
  function coordinates(e){
    const r=board.getBoundingClientRect();
    const y=(e.clientY-r.top)/r.height;
    const x=(e.clientX-r.left)/r.width;
    return {index:clamp(Math.floor(y*strings.length),0,strings.length-1),p:clamp(x),inside:y>=0&&y<=1&&x>=-.08&&x<=1.08};
  }
  const velocityOf=e=>e.pointerType==='pen'&&e.pressure>0?clamp(.35+e.pressure*.65):e.pointerType==='touch'?.78:.70;
  board.addEventListener('pointerdown',e=>{
    if(e.pointerType==='mouse'&&e.button!==0)return;
    const hit=coordinates(e);if(!hit.inside)return;
    e.preventDefault();
    try{board.setPointerCapture(e.pointerId);}catch{}
    activePointers.set(e.pointerId,{...hit,last:performance.now(),x:e.clientX,y:e.clientY});
    pluck(hit.index,hit.p,velocityOf(e));
  });
  board.addEventListener('pointermove',e=>{
    const old=activePointers.get(e.pointerId);if(!old)return;
    e.preventDefault();const hit=coordinates(e);
    if(!hit.inside)return;
    const now=performance.now();
    if(hit.index!==old.index){
      const dir=hit.index>old.index?1:-1;const diff=Math.abs(hit.index-old.index);
      const velocity=clamp(.56+.035*diff+Math.hypot(e.clientX-old.x,e.clientY-old.y)/180,.45,.95);
      // Fast swipes still sound every crossed string, with tiny arpeggiation.
      for(let k=1;k<=diff;k++){
        const index=old.index+dir*k;
        if(k===1)pluck(index,hit.p,velocity);
        else setTimeout(()=>{if(opened)pluck(index,hit.p,velocity);},(k-1)*15);
      }
      old.index=hit.index;
    }else if(mode==='pressed'&&Math.abs(hit.p-old.p)>.006&&now-old.last>20){
      setPosition(hit.p);sound?.bendQin?.(hit.index,hit.p);old.last=now;
      strings[hit.index].querySelector('.fxq-touch').style.left=(hit.p*100)+'%';
    }
    old.p=hit.p;old.x=e.clientX;old.y=e.clientY;
  });
  function endPointer(e){activePointers.delete(e.pointerId);}
  for(const event of ['pointerup','pointercancel','lostpointercapture'])board.addEventListener(event,endPointer);
  for(const row of strings)row.addEventListener('click',e=>{if(e.detail===0)pluck(Number(row.dataset.string),position,.73);});
  for(const b of dialog.querySelectorAll('[data-mode]'))b.addEventListener('click',()=>displayMode(b.dataset.mode));
  slider.addEventListener('input',()=>setPosition(+slider.value/100));
  dialog.addEventListener('keydown',e=>{
    if(!opened||e.repeat||e.ctrlKey||e.altKey||e.metaKey)return;
    if(/^[1-7]$/.test(e.key)){
      e.preventDefault();e.stopPropagation();
      pluck(Number(e.key)-1,position,e.shiftKey?.95:.73);
    }
  });
  $('.fxq-close').addEventListener('click',()=>close());
  let outsideDown=false;
  function isBackdrop(e){
    if(e.target!==dialog)return false;
    const r=$('.fxq-shell').getBoundingClientRect();
    return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom;
  }
  dialog.addEventListener('pointerdown',e=>{outsideDown=isBackdrop(e);});
  dialog.addEventListener('pointercancel',()=>{outsideDown=false;});
  dialog.addEventListener('click',e=>{if(outsideDown&&isBackdrop(e))close();outsideDown=false;});
  dialog.addEventListener('close',()=>{
    if(!opened)return;
    opened=false;activePointers.clear();
    for(const [i,t] of animations){clearTimeout(t);strings[i].classList.remove('vibrating');}animations.clear();
    sound?.stopQin?.();emit(false);
    lastFocus?.focus?.({preventScroll:true});
  });
  document.addEventListener('fuxue:sound',()=>{if(opened)refreshAudio();});
  function open(){
    if(opened)return true;lastFocus=document.activeElement;
    try{dialog.showModal();}catch{dialog.setAttribute('open','');}
    opened=true;displayMode(mode);refreshAudio();
    sound?.prepareQin?.().then?.(()=>{if(opened)refreshAudio();});
    emit(true);$('.fxq-close').focus({preventScroll:true});
    return true;
  }
  function close(){if(!opened)return;if(typeof dialog.close==='function'&&dialog.open)dialog.close();else{dialog.removeAttribute('open');opened=false;activePointers.clear();sound?.stopQin?.();emit(false);lastFocus?.focus?.({preventScroll:true});}}
  displayMode(mode);
  return {open,close,isOpen:()=>opened,element:dialog};
}
