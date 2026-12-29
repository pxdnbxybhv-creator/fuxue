// 拂雪 · 棋 / 書 / 畫. All play and paper remain local to the browser.
const CSS=new URL('./activities.css',import.meta.url);
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),opp=c=>3-c;
const safe={get(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},put(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}}};
function rng(seed){return()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}}
const cellKey=b=>Array.from(b).join('');
const labelColor=c=>c===1?'黑':'白';

/** Pure Go rules: captures, suicide, positional superko, two passes, rough area scoring.
 * Coordinates are zero-based (row,column). No automatic dead-stone removal. */
export class GoGame {
 constructor(size=19,komi=7.5){this.size=size;this.komi=komi;this.reset()}
 reset(){this.board=new Uint8Array(this.size*this.size);this.turn=1;this.captures=[0,0,0];this.passes=0;this.ended=false;this.last=null;this.history=[];this.seen=new Set([cellKey(this.board)]);this.moves=[]}
 neighbors(i){const n=this.size,r=Math.floor(i/n),c=i%n,a=[];if(r>0)a.push(i-n);if(r<n-1)a.push(i+n);if(c>0)a.push(i-1);if(c<n-1)a.push(i+1);return a}
 group(b,i){const color=b[i],stones=[],lib=new Set();if(!color)return {stones,lib};const seen=new Set([i]),q=[i];while(q.length){const a=q.pop();stones.push(a);for(const p of this.neighbors(a))if(!b[p])lib.add(p);else if(b[p]===color&&!seen.has(p)){seen.add(p);q.push(p)}}return {stones,lib}}
 tryMove(r,c,color=this.turn){
  const n=this.size;if(!Number.isInteger(r)||!Number.isInteger(c)||r<0||c<0||r>=n||c>=n)return {ok:false,reason:'落点在棋盘外'};
  const i=r*n+c;if(this.board[i])return {ok:false,reason:'此处已有棋子'};
  const b=this.board.slice(),removed=[],seen=new Set();b[i]=color;
  for(const j of this.neighbors(i)){if(b[j]!==opp(color)||seen.has(j))continue;const g=this.group(b,j);for(const k of g.stones)seen.add(k);if(!g.lib.size)for(const k of g.stones){b[k]=0;removed.push(k)}}
  const g=this.group(b,i);if(!g.lib.size)return {ok:false,reason:'无气，不可自杀'};
  if(this.seen.has(cellKey(b)))return {ok:false,reason:'劫争：不可重现旧局面'};
  return {ok:true,board:b,removed,liberties:g.lib.size,connected:g.stones.length}
 }
 snapshot(){return {board:this.board.slice(),turn:this.turn,captures:this.captures.slice(),passes:this.passes,ended:this.ended,last:this.last?{...this.last}:null}}
 play(r,c){if(this.ended)return {ok:false,reason:'对局已结束'};const result=this.tryMove(r,c);if(!result.ok)return result;
  this.history.push(this.snapshot());const color=this.turn;this.board=result.board;this.captures[color]+=result.removed.length;this.turn=opp(color);this.passes=0;this.last={r,c,color};this.seen.add(cellKey(this.board));this.moves.push([r,c]);return result}
 pass(){if(this.ended)return false;this.history.push(this.snapshot());this.moves.push(null);this.turn=opp(this.turn);this.passes++;this.last=null;if(this.passes===2)this.ended=true;return true}
 resume(){if(!this.ended)return false;this.history.push(this.snapshot());this.moves.push('resume');this.passes=0;this.ended=false;return true}
 undo(){const s=this.history.pop();if(!s)return false;Object.assign(this,s);this.moves.pop();this.seen=new Set([...this.history.map(x=>cellKey(x.board)),cellKey(this.board)]);return true}
 getStones(){const a=[];this.board.forEach((v,i)=>{if(v)a.push({row:Math.floor(i/this.size),col:i%this.size,color:v===1?'black':'white'})});return a}
 count(){const b=this.board,seen=new Set(),area=[0,0,0],territory=[0,0,0];for(let i=0;i<b.length;i++)if(b[i])area[b[i]]++;else if(!seen.has(i)){let q=[i],num=0,border=new Set();seen.add(i);while(q.length){const j=q.pop();num++;for(const p of this.neighbors(j))if(b[p])border.add(b[p]);else if(!seen.has(p)){seen.add(p);q.push(p)}}if(border.size===1){const c=[...border][0];area[c]+=num;territory[c]+=num}else area[0]+=num}return {black:area[1],white:area[2]+this.komi,neutral:area[0],blackTerritory:territory[1],whiteTerritory:territory[2],komi:this.komi}}
 /** Modest tactical opponent. Scores captures, liberty gain, connections,
     defence of groups in atari, empty approach points, and avoids its eyes. */
 computerMove(){const n=this.size,b=this.board,color=this.turn;const existing=b.reduce((a,v)=>a+(v>0),0);let best=null,bestScore=-Infinity;
  for(let r=0;r<n;r++)for(let c=0;c<n;c++){let i=r*n+c;if(b[i])continue;let nb=this.neighbors(i),own=nb.filter(j=>b[j]===color),enemy=nb.filter(j=>b[j]===opp(color)),air=nb.filter(j=>!b[j]);if(own.length===nb.length&&!enemy.length)continue;
   const result=this.tryMove(r,c);if(!result.ok)continue;
   let atari=0;for(const j of new Set(own))if(this.group(b,j).lib.size===1)atari++;
   let threats=0;for(const j of enemy)if(result.board[j]&&this.group(result.board,j).lib.size===1)threats++;
   const edge=Math.min(r,c,n-1-r,n-1-c),star=Math.max(0,4-Math.min(...[3,n-4,Math.floor(n/2)].flatMap(y=>[3,n-4,Math.floor(n/2)].map(x=>Math.abs(r-y)+Math.abs(c-x)))));
   const score=result.removed.length*25+atari*12+threats*4+Math.min(6,result.liberties)*.7+Math.min(3,own.length)*.9+Math.min(2,enemy.length)*1.8-(result.liberties===1?19:0)-(edge===0?2.7:0)+(existing<18?star*.9:Math.min(edge,3)*.12)+(air.length===4&&existing>32?-1:0)+Math.random()*.7;
   if(score>bestScore){bestScore=score;best={r,c}}
  }return bestScore>-8?best:null
 }
}
function restoreGo(){const game=new GoGame(),saved=safe.get('fuxue.go.v2',{});if(Array.isArray(saved.moves))for(const m of saved.moves.slice(0,3000)){if(m===null){if(!game.pass())break}else if(m==='resume'){if(!game.resume())break}else if(!Array.isArray(m)||!game.play(m[0],m[1]).ok)break}return {game,computer:saved.computer===true}}
function el(tag,cls,text){const e=document.createElement(tag);e.className=cls||'';if(text!==undefined)e.textContent=text;return e}
function makeButton(action,label,cls=''){const b=el('button',cls,label);b.type='button';b.dataset.act=action;return b}
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
function grainPaper(w,h,type,grid){
 const cv=canvas(w,h),c=cv.getContext('2d'),random=rng(type==='calligraphy'?137:241);
 const g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,'#e4d2aa');g.addColorStop(.16,'#f6edda');g.addColorStop(.64,'#f1e6c9');g.addColorStop(1,'#ded0ad');c.fillStyle=g;c.fillRect(0,0,w,h);
 for(let k=0;k<Math.round(w*h*.034);k++){let x=random()*w,y=random()*h,v=random();c.strokeStyle=v>.5?'rgba(119,91,59,.10)':'rgba(255,251,238,.20)';c.lineWidth=.35+random()*.65;c.beginPath();c.moveTo(x,y);c.lineTo(x+random()*4,y+(random()-.5)*5);c.stroke()}
 const vignette=c.createRadialGradient(w*.53,h*.49,Math.min(w,h)*.20,w*.5,h*.5,Math.max(w,h)*.65);vignette.addColorStop(0,'#fffaf000');vignette.addColorStop(.77,'#9a794109');vignette.addColorStop(1,'#91784628');c.fillStyle=vignette;c.fillRect(0,0,w,h);
 if(type==='calligraphy'&&grid){const pad=70,cols=2,rows=3,z=Math.min((w-2*pad)/cols,(h-2*pad)/rows),x0=(w-cols*z)*.5,y0=(h-rows*z)*.5;c.lineWidth=2;c.strokeStyle='#b45b452b';c.setLineDash([]);c.strokeRect(x0,y0,z*cols,z*rows);for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){let x=x0+i*z,y=y0+j*z;c.strokeRect(x,y,z,z);c.setLineDash([12,10]);c.lineWidth=1.6;c.beginPath();c.moveTo(x,y);c.lineTo(x+z,y+z);c.moveTo(x+z,y);c.lineTo(x,y+z);c.moveTo(x+z*.5,y);c.lineTo(x+z*.5,y+z);c.moveTo(x,y+z*.5);c.lineTo(x+z,y+z*.5);c.stroke();c.setLineDash([]);c.lineWidth=2}}
 return cv
}
const palette={
 calligraphy:[['墨','#292923'],['焦墨','#181b1a'],['朱砂','#a54432']],
 painting:[['墨','#2b2b25'],['花青','#3c666b'],['赭石','#95634b'],['藤黄','#ac8739'],['石绿','#5c8062'],['朱砂','#a44434']]
};
function newArt(type){const dims=type==='calligraphy'?[1000,1320]:[1560,1000],saved=safe.get('fuxue.ink.v2.'+type,{});
 return {type,w:dims[0],h:dims[1],grid:type==='calligraphy'&&saved.grid!==false,strokes:Array.isArray(saved.strokes)?saved.strokes.filter(x=>x&&Array.isArray(x.p)&&x.p.length&&x.p.length<=15002&&x.p.every(y=>Array.isArray(y)&&y.length===4&&y.every(Number.isFinite))&&Array.isArray(x.style)&&/^#[0-9a-f]{6}$/i.test(x.style[0])&&Number.isFinite(x.style[1])&&Number.isFinite(x.style[2])&&['brush','wash'].includes(x.style[3])).slice(0,500):[],redo:[],cleared:null,storageOK:true,color:palette[type][0][1],width:type==='calligraphy'?37:45,amount:type==='calligraphy'?82:59,kind:type==='calligraphy'?'brush':'wash',bg:null,cleanBG:null,exportCanvas:null,ink:null,canvas:null,tool:null}}
const tipCache=new Map();
function brushTip(color,kind){
 const key=color+kind;if(tipCache.has(key))return tipCache.get(key);const cv=canvas(96,96),c=cv.getContext('2d'),random=rng(kind==='wash'?1234:56612);
 const rgb=color.slice(1).match(/../g)?.map(v=>parseInt(v,16))||[40,40,40],im=c.createImageData(96,96);
 for(let y=0;y<96;y++)for(let x=0;x<96;x++){const dx=(x-47.5)/46,dy=(y-47.5)/46,r=Math.sqrt(dx*dx+dy*dy),edge=1-r;
  let a=kind==='wash'?Math.pow(Math.max(0,edge),1.1)*.50:Math.min(.95,Math.max(0,edge*6))*(.72+.28*Math.sin(x*.57+Math.sin(y*.18)*2)**2);
  a*=.79+.21*random();if(kind==='brush'&&Math.abs(dx)>.6&&random()<.20)a*=.21;const i=(y*96+x)*4;im.data[i]=rgb[0];im.data[i+1]=rgb[1];im.data[i+2]=rgb[2];im.data[i+3]=Math.round(a*255)
 }c.putImageData(im,0,0);tipCache.set(key,cv);return cv
}
function pointAt(a,b,t){return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t,a[3]+(b[3]-a[3])*t]}
function paintSegment(art,stroke,a,b,first=false,end=false){
 if(!a||!b)return;const c=art.ink.getContext('2d'),[color,width,amount,kind]=stroke.style,tip=brushTip(color,kind);
 const distance=Math.hypot(b[0]-a[0],b[1]-a[1]),speed=distance/Math.max(8,b[3]-a[3]),v=clamp(1-speed*.09,.48,1),N=Math.max(1,Math.ceil(distance/Math.max(2,width*.075))),angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
 for(let i=first?0:1;i<=N;i++){const t=i/N,p=pointAt(a,b,t),start=first?.26+.74*t:1,finish=end?1-.78*t:1;
  const f=kind==='wash'?1.27:1,r=Math.max(1.7,width*f*(.22+.78*Math.pow(clamp(p[2],.17,1),.7))*v*start*finish/2);
  c.save();c.translate(p[0],p[1]);c.rotate(kind==='wash'?angle:angle+.25);c.globalAlpha=clamp(amount/100*(kind==='wash'?.28:.58)*(1-speed*.025),.02,.83);c.drawImage(tip,-r*(kind==='wash'?1.12:1.08),-r*.84,2*r*(kind==='wash'?1.12:1.08),1.68*r);c.restore()
 }
}
function renderStroke(art,s){if(!s?.p?.length||s.style?.length!==4)return;const p=s.p;if(p.length===1){paintSegment(art,s,p[0],p[0],true);return}for(let i=1;i<p.length;i++)paintSegment(art,s,p[i-1],p[i],i===1,i===p.length-1&&p[i][2]<.35)}
function artReady(a){if(a.ink)return;a.ink=canvas(a.w,a.h);a.cleanBG=grainPaper(a.w,a.h,a.type,false);a.bg=a.grid?grainPaper(a.w,a.h,a.type,true):a.cleanBG;for(const s of a.strokes)renderStroke(a,s)}
function compositeArt(a,c=a.canvas,grid=a.grid){if(!c)return;const ctx=c.getContext('2d');ctx.clearRect(0,0,a.w,a.h);ctx.drawImage(grid===a.grid?a.bg:(grid?grainPaper(a.w,a.h,a.type,true):a.cleanBG),0,0);ctx.drawImage(a.ink,0,0)}
function repaint(a){artReady(a);a.ink.getContext('2d').clearRect(0,0,a.w,a.h);for(const s of a.strokes)renderStroke(a,s);compositeArt(a)}
function artExport(a){artReady(a);const cv=a.exportCanvas||(a.exportCanvas=canvas(a.w,a.h));compositeArt(a,cv,false);return cv}
function boardPaper(w){const cv=canvas(w,w),c=cv.getContext('2d'),r=rng(8911),g=c.createLinearGradient(0,0,w,w);g.addColorStop(0,'#c49b5e');g.addColorStop(.34,'#e0bd82');g.addColorStop(.74,'#d3ae70');g.addColorStop(1,'#aa7947');c.fillStyle=g;c.fillRect(0,0,w,w);for(let i=0;i<550;i++){let y=r()*w;c.strokeStyle=r()>.55?'#69502c20':'#f7dc9e25';c.lineWidth=.4+r()*1.9;c.beginPath();c.moveTo(0,y);c.bezierCurveTo(w*.3,y+r()*5,w*.7,y-r()*9,w,y+(r()-.5)*9);c.stroke()}return cv}
const BOARD_W=1040,BOARD_PAD=64,GO_STEP=(BOARD_W-2*BOARD_PAD)/18;
function paintBoard(c,game,wood,cursor,keyboard=false){
 const ctx=c.getContext('2d'),n=game.size,d=(c.width-2*BOARD_PAD)/(n-1),off=BOARD_PAD,S=c.width;ctx.clearRect(0,0,S,S);ctx.drawImage(wood,0,0);ctx.lineWidth=2;ctx.strokeStyle='#514029';ctx.strokeRect(18,18,S-36,S-36);ctx.lineWidth=1.8;
 for(let i=0;i<n;i++){let k=off+i*d;ctx.beginPath();ctx.moveTo(off,k);ctx.lineTo(S-off,k);ctx.moveTo(k,off);ctx.lineTo(k,S-off);ctx.stroke()}
 ctx.fillStyle='#483923';for(let r of [3,9,15])for(let q of [3,9,15]){ctx.beginPath();ctx.arc(off+q*d,off+r*d,4,0,Math.PI*2);ctx.fill()}
 game.board.forEach((v,i)=>{if(!v)return;let r=Math.floor(i/n),q=i%n,x=off+q*d,y=off+r*d,rad=d*.455;ctx.save();ctx.shadowColor='#3023168c';ctx.shadowBlur=rad*.22;ctx.shadowOffsetY=rad*.12;ctx.fillStyle=v===1?'#20221e':'#eae3cc';ctx.beginPath();ctx.arc(x,y,rad,0,Math.PI*2);ctx.fill();ctx.restore();
  const g=ctx.createRadialGradient(x-rad*.32,y-rad*.38,rad*.05,x,y,rad);if(v===1){g.addColorStop(0,'#62645d');g.addColorStop(.35,'#363832');g.addColorStop(1,'#0b100f')}else{g.addColorStop(0,'#fffdf2');g.addColorStop(.65,'#e9e5d4');g.addColorStop(1,'#b4ae99')}ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,rad,0,Math.PI*2);ctx.fill()
 });
 if(game.last){let {r,c:q,color}=game.last;ctx.strokeStyle=color===1?'#f3e8ba':'#493b30';ctx.lineWidth=2.3;ctx.beginPath();ctx.arc(off+q*d,off+r*d,d*.15,0,Math.PI*2);ctx.stroke()}
 if(cursor&&!game.ended){const {r,c:q}=cursor,x=off+q*d,y=off+r*d;if(!game.board[r*n+q]){ctx.fillStyle=game.turn===1?'#171c1865':'#fffaf2a0';ctx.beginPath();ctx.arc(x,y,d*.44,0,Math.PI*2);ctx.fill()}if(keyboard){ctx.lineWidth=3;ctx.strokeStyle='#823c30';ctx.strokeRect(x-d*.46,y-d*.46,d*.92,d*.92)}}
}
const titles={go:['弈棋','一局清谈 · 黑先白后'],calligraphy:['临帖挥毫','新铺熟宣 · 以墨成字'],painting:['水墨小品','花青赭石 · 随心写意']};
export function createActivities(opts={}){
 const {onOpen,onClose,onGoChange,onArtwork}=opts;
 if(!document.querySelector('link[data-fuxue-activities]')){const l=el('link');l.rel='stylesheet';l.href=CSS.href;l.dataset.fuxueActivities='';document.head.append(l)}
 const root=el('div','fxa-root');root.hidden=true;root.innerHTML=`<section class="fxa-chamber" role="dialog" aria-modal="true" aria-labelledby="fxa-title">
 <header class="fxa-head"><div class="fxa-brand">拂雪雅集</div><div class="fxa-heading"><h2 id="fxa-title"></h2><span class="fxa-subtitle"></span></div><button data-act="close" aria-label="合起活动回到书房">归室 ×</button></header>
 <div class="fxa-work"></div><div class="fxa-live" aria-live="polite" role="status"></div></section>`;document.body.append(root);
 const qs=s=>root.querySelector(s),work=qs('.fxa-work'),status=qs('.fxa-live'),head=qs('.fxa-heading'),panel=qs('.fxa-chamber');
 const state=restoreGo(),game=state.game;let computer=state.computer,active=null,previousFocus=null,timer=0,board=null,gowood=null,gocursor={r:9,c:9},keyCursor=false,boardInfo=null,goActions=null,pendingGo=false;
 const arts={calligraphy:newArt('calligraphy'),painting:newArt('painting')};let currentStroke=null,inkPointer=null,drawFrame=0,fitObserver=null;
 function callback(fn,...args){if(typeof fn==='function')try{fn(...args)}catch(e){console.warn('活动同步未完成',e)}}
 function event(open,id){document.dispatchEvent(new CustomEvent('fuxue:activity',{detail:{open,id}}))}
 function boardSave(){safe.put('fuxue.go.v2',{moves:game.moves,computer});callback(onGoChange,game.getStones())}
 function saveArt(a){a.storageOK=safe.put('fuxue.ink.v2.'+a.type,{grid:a.grid,strokes:a.strokes});callback(onArtwork,a.type,artExport(a))}
 // Synchronize restored state without requiring the user to open a modal first.
 queueMicrotask(()=>{callback(onGoChange,game.getStones());for(const a of Object.values(arts))if(a.strokes.length){artReady(a);callback(onArtwork,a.type,artExport(a))}});
 function msg(s){status.textContent=s}
 function fitCanvas(frame,cv){
  fitObserver?.disconnect();
  function fit(){if(!frame.isConnected)return;const st=getComputedStyle(frame),r=frame.getBoundingClientRect(),w=r.width-parseFloat(st.paddingLeft)-parseFloat(st.paddingRight),h=r.height-parseFloat(st.paddingTop)-parseFloat(st.paddingBottom),ratio=cv.width/cv.height;if(w<=0||h<=0)return;const height=Math.max(1,Math.min(h,w/ratio));const wpx=Math.max(1,Math.floor(height*ratio))+'px',hpx=Math.max(1,Math.floor(height))+'px';if(cv.style.width!==wpx)cv.style.width=wpx;if(cv.style.height!==hpx)cv.style.height=hpx}
  fitObserver=new ResizeObserver(fit);fitObserver.observe(frame);fit();requestAnimationFrame(fit)
 }
 function updateGo(s=''){
  if(active!=='go'||!board)return;paintBoard(board,game,gowood,gocursor,keyCursor);
  const score=game.count(),color=labelColor(game.turn),thinking=computer&&game.turn===2&&!game.ended;
  boardInfo.querySelector('.fxa-go-turn').textContent=game.ended?'终局':thinking?'白方思考中':color+'子待落';
  boardInfo.querySelector('.fxa-go-chip').classList.toggle('fxa-white',game.turn===2);
  boardInfo.querySelector('.fxa-caps').textContent='黑提 '+game.captures[1]+' · 白提 '+game.captures[2];
  boardInfo.querySelector('.fxa-moves').textContent=game.moves.filter(m=>m!=='resume').length+' 手 · 白加 7.5 点';
  goActions.querySelector('[data-act="go-pass"]').disabled=(game.ended||thinking);
  goActions.querySelector('[data-act="go-undo"]').disabled=!game.history.length;
  goActions.querySelector('[data-act="go-resume"]').hidden=!game.ended;
  if(game.ended){const gap=(score.black-score.white),who=gap>0?'黑':gap<0?'白':'和';msg('双方停一手，按现有盘面面积：黑 '+score.black+'，白 '+score.white+'，'+(who==='和'?'和棋':who+'领先 '+Math.abs(gap))+'。请确认死子；可继续收官。')}
  else msg(s||(game.passes?'上一方停一手，'+color+'方继续。':thinking?'白方正在思考…':'点交叉线落子；电脑可用方向键选点、回车落子。'));
 }
 function cancelAI(){clearTimeout(timer);timer=0;pendingGo=false}
 function aiSoon(){cancelAI();if(active!=='go'||!computer||game.turn!==2||game.ended)return;pendingGo=true;timer=setTimeout(()=>{pendingGo=false;if(active!=='go'||game.turn!==2||!computer||game.ended)return;const m=game.computerMove();if(m)game.play(m.r,m.c);else game.pass();boardSave();updateGo(m?'白方落子':'白方停一手')},280)}
 function doPlay(r,c){if(active!=='go'||(computer&&game.turn===2))return;const res=game.play(r,c);if(!res.ok){updateGo(res.reason);return}gocursor={r,c};boardSave();updateGo(res.removed.length?'提子 '+res.removed.length+' 枚':'');aiSoon()}
 function drawGoUI(){
  work.className='fxa-work fxa-go-work';const frame=el('div','fxa-board-frame'),b=canvas(BOARD_W,BOARD_W);b.className='fxa-board';b.tabIndex=0;b.setAttribute('aria-label','十九路围棋棋盘，方向键选择交点，按回车落子');b.setAttribute('role','application');frame.append(b);board=b;gowood=boardPaper(BOARD_W);work.append(frame);fitCanvas(frame,b);
  const sidebar=el('aside','fxa-go-side');sidebar.innerHTML=`<div class="fxa-go-info"><span class="fxa-go-chip"></span><strong class="fxa-go-turn"></strong><span class="fxa-caps"></span><small class="fxa-moves"></small></div>
  <label class="fxa-field">对弈方式<select data-go="mode" aria-label="对弈方式"><option value="local">双人轮流</option><option value="computer">与书房棋友（执黑）</option></select></label>
  <div class="fxa-go-acts"><button data-act="go-pass">停一手</button><button data-act="go-undo">悔棋</button><button data-act="go-resume" hidden>继续收官</button><button data-act="go-score">估算局面</button><button data-act="go-reset">新局</button></div><p class="fxa-tip">十九路围棋，黑先白后。禁止无气自杀与全局同形。双方连续停着即可结束；按盘面面积计分（白方加 7.5 点），暂不自动判断死活。</p>`;work.append(sidebar);boardInfo=sidebar.querySelector('.fxa-go-info');goActions=sidebar.querySelector('.fxa-go-acts');sidebar.querySelector('select').value=computer?'computer':'local';
  function coords(e){const rect=b.getBoundingClientRect(),sx=(e.clientX-rect.left-b.clientLeft)*b.width/b.clientWidth,sy=(e.clientY-rect.top-b.clientTop)*b.height/b.clientHeight;const c=Math.round((sx-BOARD_PAD)/GO_STEP),r=Math.round((sy-BOARD_PAD)/GO_STEP);return r>=0&&r<19&&c>=0&&c<19?{r,c}:null}
  let down=null;b.addEventListener('pointerdown',e=>{if(e.button!==0)return;down={id:e.pointerId,x:e.clientX,y:e.clientY};b.setPointerCapture?.(e.pointerId);keyCursor=false});b.addEventListener('pointerup',e=>{if(!down||down.id!==e.pointerId)return;const click=Math.hypot(e.clientX-down.x,e.clientY-down.y)<17;down=null;const p=coords(e);if(click&&p)doPlay(p.r,p.c)});b.addEventListener('pointercancel',()=>down=null);
  b.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse')return;keyCursor=false;gocursor=coords(e);paintBoard(board,game,gowood,gocursor,false)});b.addEventListener('pointerleave',()=>{if(!keyCursor){gocursor=null;paintBoard(board,game,gowood,null,false)}});
  b.addEventListener('keydown',e=>{let dr=0,dc=0;if(e.key==='ArrowLeft')dc=-1;else if(e.key==='ArrowRight')dc=1;else if(e.key==='ArrowUp')dr=-1;else if(e.key==='ArrowDown')dr=1;else if(e.key==='Enter'||e.key===' '){e.preventDefault();if(gocursor)doPlay(gocursor.r,gocursor.c);return}else return;e.preventDefault();e.stopPropagation();const p=gocursor||{r:9,c:9};gocursor={r:clamp(p.r+dr,0,18),c:clamp(p.c+dc,0,18)};keyCursor=true;paintBoard(board,game,gowood,gocursor,true);b.setAttribute('aria-label','围棋棋盘，第 '+(gocursor.r+1)+' 行、第 '+(gocursor.c+1)+' 列，按回车落子')});
  sidebar.querySelector('select').addEventListener('change',e=>{computer=e.target.value==='computer';boardSave();cancelAI();updateGo();aiSoon()});updateGo();aiSoon()
 }
 function paintCurrentArt(){drawFrame=0;if(active==='painting'||active==='calligraphy')compositeArt(arts[active])}
 function scheduleArt(){if(!drawFrame)drawFrame=requestAnimationFrame(paintCurrentArt)}
 function updateArt(){const a=arts[active];if(!a)return;qs('[data-act="art-undo"]').disabled=!a.strokes.length&&!a.cleared;qs('[data-act="art-redo"]').disabled=!a.redo.length;qs('[data-act="art-clear"]').disabled=!a.strokes.length;qs('[data-act="art-grid"]')?.setAttribute('aria-pressed',String(a.grid));msg('完成 '+a.strokes.length+' 笔 · '+(a.storageOK?'笔尖压力与运笔速度决定笔触。作品只保存在本机。':'本机储存不足，请将作品保存为 PNG。'))}
 function finishStroke(canceled=false){
  if(!currentStroke)return;const a=arts[active],s=currentStroke;currentStroke=null;inkPointer=null;if(!a)return;
  if(!canceled){const p=s.p;if(p.length>1){const last=p.at(-1),prev=p.at(-2),dist=Math.hypot(last[0]-prev[0],last[1]-prev[1]);if(dist>.6){const end=[last[0],last[1],.14,last[3]+16];p.push(end);paintSegment(a,s,last,end,false,true)}}a.strokes.push(s);a.redo.length=0;saveArt(a)}else repaint(a);
  compositeArt(a);updateArt()
 }
 function drawArtUI(id){
  const a=arts[id];artReady(a);work.className='fxa-work fxa-art-work fxa-'+id;
  const frame=el('div','fxa-paper-frame'),sheet=canvas(a.w,a.h);sheet.className='fxa-ink-canvas';sheet.style.setProperty('--paper-aspect',a.w+'/'+a.h);sheet.tabIndex=0;sheet.setAttribute('aria-label',id==='calligraphy'?'宣纸书法区，按住鼠标或用手指、Apple Pencil 写字':'宣纸绘画区，按住鼠标或用手指、Apple Pencil 作画');frame.append(sheet);work.append(frame);a.canvas=sheet;fitCanvas(frame,sheet);compositeArt(a);
  const side=el('aside','fxa-art-side');side.innerHTML=`<div class="fxa-ink-label">墨 碟</div><div class="fxa-palette" role="group" aria-label="墨色"></div>
  <label class="fxa-field">笔触<select data-art="kind" aria-label="笔触"><option value="brush">毛笔 · 枯润</option><option value="wash">水墨 · 晕染</option></select></label>
  <label class="fxa-slider">笔锋粗细 <output data-out="width"></output><input aria-label="笔锋粗细" data-art="width" type="range" min="6" max="125"></label>
  <label class="fxa-slider">墨色浓淡 <output data-out="amount"></output><input aria-label="墨色浓淡" data-art="amount" type="range" min="12" max="100"></label>
  <div class="fxa-art-acts"><button data-act="art-undo">撤一笔</button><button data-act="art-redo">重做</button>${id==='calligraphy'?'<button data-act="art-grid" aria-pressed="true">米字格</button>':''}<button data-act="art-clear">换一张纸</button><button class="fxa-primary" data-act="art-download">保存作品</button></div>
  <p class="fxa-tip">指尖或笔尖轻重皆可入墨。推荐 Apple Pencil；鼠标与触屏同样可用。保存为独立 PNG 原作，不带界面与米字格。</p>`;work.append(side);
  const swatches=side.querySelector('.fxa-palette');for(const [name,color] of palette[id]){const b=makeButton('art-color',name,'fxa-swatch');b.dataset.color=color;b.style.setProperty('--ink',color);b.setAttribute('aria-label',name);b.setAttribute('aria-pressed',String(a.color===color));swatches.append(b)}
  for(const prop of ['kind','width','amount']){const input=side.querySelector('[data-art='+prop+']'),out=side.querySelector('[data-out='+prop+']');input.value=a[prop];if(out)out.textContent=String(a[prop]);input.addEventListener('input',()=>{a[prop]=prop==='kind'?input.value:+input.value;if(out)out.textContent=String(a[prop])})}
  function getPoint(e){const r=sheet.getBoundingClientRect(),x=clamp((e.clientX-r.left)*a.w/r.width,0,a.w),y=clamp((e.clientY-r.top)*a.h/r.height,0,a.h),p=e.pointerType==='pen'?clamp(e.pressure||.25,.12,1):e.pointerType==='touch'?clamp((e.pressure||.5)*1.3,.25,1):.58;return [x,y,p,Math.round(e.timeStamp)]}
  sheet.addEventListener('pointerdown',e=>{if(inkPointer!==null||e.button!==0)return;e.preventDefault();inkPointer=e.pointerId;sheet.setPointerCapture?.(e.pointerId);const p=getPoint(e);currentStroke={style:[a.color,a.width,a.amount,a.kind],p:[p]};paintSegment(a,currentStroke,p,p,true);scheduleArt()});
  sheet.addEventListener('pointermove',e=>{if(inkPointer!==e.pointerId||!currentStroke)return;e.preventDefault();const events=e.getCoalescedEvents?.()||[e],s=currentStroke;for(const ev of (events.length?events:[e])){
   const p=getPoint(ev),last=s.p.at(-1);if(Math.hypot(p[0]-last[0],p[1]-last[1])<.6)continue;if(s.p.length>=15000)break;s.p.push(p);paintSegment(a,s,last,p,s.p.length===2)}scheduleArt()});
  sheet.addEventListener('pointerup',e=>{if(inkPointer!==e.pointerId)return;finishStroke()});sheet.addEventListener('pointercancel',e=>{if(inkPointer===e.pointerId)finishStroke()});sheet.addEventListener('lostpointercapture',e=>{if(inkPointer===e.pointerId)finishStroke()});
  updateArt()
 }
 function artAction(act,b){
  const a=arts[active];if(!a)return;finishStroke();if(act==='art-color'){a.color=b.dataset.color;for(const el of root.querySelectorAll('.fxa-swatch'))el.setAttribute('aria-pressed',String(el===b));return}
  if(act==='art-undo'){if(a.strokes.length)a.redo.push(a.strokes.pop());else if(a.cleared){a.strokes=a.cleared;a.cleared=null;a.redo=[]}repaint(a);saveArt(a)}
  if(act==='art-redo'){if(a.redo.length)a.strokes.push(a.redo.pop());repaint(a);saveArt(a)}
  if(act==='art-clear'){if(a.strokes.length){a.cleared=a.strokes;a.redo=[];a.strokes=[];repaint(a);saveArt(a)}}
  if(act==='art-grid'){a.grid=!a.grid;a.bg=a.grid?grainPaper(a.w,a.h,a.type,true):a.cleanBG;compositeArt(a);saveArt(a)}
  if(act==='art-download'){const cv=artExport(a);cv.toBlob(blob=>{if(!blob)return;const url=URL.createObjectURL(blob),link=el('a');link.href=url;link.download='拂雪-'+(a.type==='calligraphy'?'書':'畫')+'-'+new Date().toISOString().slice(0,10)+'.png';link.style.display='none';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),5000)},'image/png');msg('正在准备原尺寸 PNG 作品。');return}updateArt()
 }
 function goAction(act){
  cancelAI();if(act==='go-pass'){if(!computer||game.turn===1)game.pass()}
  if(act==='go-reset')game.reset();
  if(act==='go-undo'){game.undo();if(computer&&game.turn===2&&game.history.length)game.undo()}
  if(act==='go-resume')game.resume();
  if(act==='go-score'){updateGo();const s=game.count();msg('当前盘面估算：黑 '+s.black+'，白 '+s.white+'（含加分 7.5），未归属 '+s.neutral+' 点。未自动判断死子，未终局时仅供参考。');aiSoon();return}
  boardSave();updateGo();aiSoon()
 }
 function open(id){
  if(!titles[id])return false;if(active===id)return true;if(active)close();previousFocus=document.activeElement;active=id;root.hidden=false;root.dataset.activity=id;
  qs('#fxa-title').textContent=titles[id][0];qs('.fxa-subtitle').textContent=titles[id][1];work.replaceChildren();msg('');
  if(id==='go')drawGoUI();else drawArtUI(id);qs('[data-act="close"]').focus({preventScroll:true});callback(onOpen,id);event(true,id);return true
 }
 function close(){if(!active)return false;const id=active;if(currentStroke)finishStroke();cancelAI();if(drawFrame){cancelAnimationFrame(drawFrame);drawFrame=0}if(arts[id])arts[id].canvas=null;fitObserver?.disconnect();fitObserver=null;active=null;root.hidden=true;work.replaceChildren();board=null;goActions=null;boardInfo=null;callback(onClose,id);event(false,id);previousFocus?.isConnected&&previousFocus.focus?.({preventScroll:true});previousFocus=null;return true}
 // Safeguard the exit after stylus/touch capture: some browsers suppress the next synthetic click.
 const leave=qs('[data-act="close"]');let leavePress=null;
 leave.addEventListener('pointerdown',e=>{if(e.button===0)leavePress=[e.pointerId,e.clientX,e.clientY,active]});
 leave.addEventListener('pointercancel',()=>leavePress=null);leave.addEventListener('pointerup',e=>{const v=leavePress;leavePress=null;if(!v||v[0]!==e.pointerId||Math.hypot(e.clientX-v[1],e.clientY-v[2])>9)return;setTimeout(()=>{if(active===v[3])close()},70)});
 root.addEventListener('click',e=>{const b=e.target.closest('button[data-act]');if(!b)return;const act=b.dataset.act;if(act==='close')close();else if(act.startsWith('go-'))goAction(act);else if(act.startsWith('art-'))artAction(act,b)});
 const key=e=>{if(!active)return;if(e.key==='Escape'){e.stopImmediatePropagation();e.preventDefault();close();return}
  if(e.key==='Tab'){let focus=[...panel.querySelectorAll('button:not(:disabled),select,input,[tabindex="0"]')].filter(x=>x.offsetParent!==null);if(!focus.length)return;if(e.shiftKey&&document.activeElement===focus[0]){e.preventDefault();focus.at(-1).focus()}else if(!e.shiftKey&&document.activeElement===focus.at(-1)){e.preventDefault();focus[0].focus()}}
  if(arts[active]&&(e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'){e.preventDefault();artAction(e.shiftKey?'art-redo':'art-undo')}}
 window.addEventListener('keydown',key,true);
 return {open,close,isOpen:()=>!!active,getState:()=>({id:active,go:{size:game.size,turn:game.turn,computer,captures:game.captures.slice(),moves:game.moves.length,passes:game.passes,ended:game.ended,stones:game.getStones(),count:game.count()},art:Object.fromEntries(Object.entries(arts).map(([k,a])=>[k,{strokes:a.strokes.length,redo:a.redo.length,grid:a.grid}]))}),dispose(){close();window.removeEventListener('keydown',key,true);root.remove()}}
}
