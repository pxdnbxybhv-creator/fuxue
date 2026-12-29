// Shared inventory, game dates tied to monotonic Beijing civil days, local-only.
import {beijingTime} from './beijing.js?v=4';
const KEY='fuxue.life.v3',ORDER=['spring','summer','autumn','winter'],clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const starter={rice:12,wheat:7,fish:3,egg:5,bokchoy:9,soybean:4,cabbage:5,bambooShoot:3,lotusRoot:4,mushroom:5,sweetPotato:4,teaLeaf:4,scallion:4,pumpkin:4,carrot:4};
for(const crop of ['rice','wheat','bokchoy','cabbage','sweetPotato','soybean','lotusRoot','teaLeaf','mushroom'])starter['seed-'+crop]=3;
const whitelist=new Set([...Object.keys(starter),'riceWine','meal-greens-egg','meal-bamboo-rice','meal-lotus-porridge','meal-pumpkin-rice','meal-mushroom-soup','meal-sweetpotato-rice','meal-scallion-noodles','meal-riverfish-soup','meal-seasonal-greens','meal-egg-rice','meal-garden-rice']);
const validObject=v=>v!=null&&typeof v==='object'&&!Array.isArray(v), integer=(x,a,b,def)=>Number.isFinite(x)?clamp(Math.floor(x),a,b):def;
const cleanInventory=(v)=>Object.fromEntries(Object.entries(validObject(v)?v:{}).filter(([k,n])=>whitelist.has(k)&&Number.isInteger(n)&&n>0).map(([k,n])=>[k,clamp(n,0,9999)]));
const weights=(x)=>{if(!validObject(x)||Object.keys(x).length===0)return null;for(const [k,v] of Object.entries(x))if(!whitelist.has(k)||!Number.isInteger(v)||v<=0||v>9999)return null;return x};
const safeClone=v=>v==null?null:JSON.parse(JSON.stringify(v)),sections=new Set(['farm','cooking','candle','fishing','fishJar']),sectionKey=k=>k==='fishjar'?'fishJar':k;
const catchID=x=>typeof x==='string'&&x.length>0&&x.length<=100;const safeFish=x=>validObject(x)&&catchID(x.id)&&typeof x.species==='string'&&x.species.length<=60&&typeof x.name==='string'&&x.name.length<=40&&Number.isFinite(x.length)&&x.length>0&&Number.isFinite(x.weight)&&x.weight>0;
const tankArray=s=>validObject(s)&&Array.isArray(s.fish)&&s.fish.length<=8&&s.fish.every(safeFish)&&new Set(s.fish.map(f=>f.id)).size===s.fish.length?s.fish:null;
export function createLife({storage=globalThis.localStorage,season='spring',now=()=>Date.now(),onChange=()=>{}}={}){
 let old;try{old=JSON.parse(storage?.getItem(KEY)||storage?.getItem('fuxue.life.v2')||'null')}catch{}
 const fresh=!validObject(old)||![1,2,3,4].includes(Number(old.version));
 if(fresh)old={};
 const civil=beijingTime(now());const savedDay=Number.isInteger(old.civilDay)&&old.civilDay>=0&&old.civilDay<1000000?old.civilDay:civil.ordinal;let dateOrdinal=Math.max(savedDay,civil.ordinal);const elapsedDays=Math.max(0,civil.ordinal-savedDay);
 const currentCivil=dateOrdinal===civil.ordinal?civil:beijingTime(dateOrdinal*86400000-8*3600000);
 const state={version:4,day:Math.min(999999,integer(old.day,1,999999,1)+elapsedDays),civilDay:dateOrdinal,date:currentCivil.date,season:currentCivil.season,seasonDay:currentCivil.seasonDay,energy:integer(old.energy,0,100,85),mood:integer(old.mood,0,100,72),warmth:integer(old.warmth,0,100,65),inventory:fresh||!validObject(old.inventory)?{...starter}:cleanInventory(old.inventory),snapshots:{},journal:[],lastCatch:integer(old.lastCatch,0,999999,0),receipts:[]};
 if(validObject(old.snapshots))for(const id of sections)if(validObject(old.snapshots[id]))state.snapshots[id]=old.snapshots[id];
 state.receipts=(Array.isArray(old.receipts)?old.receipts:[]).filter(r=>validObject(r)&&catchID(r.id)&&['inventory','tank','release'].includes(r.destination)).slice(-512).map(r=>({id:r.id,destination:r.destination}));
 state.journal=(Array.isArray(old.journal)?old.journal:[]).filter(x=>validObject(x)&&typeof x.text==='string').slice(-10).map(x=>({day:integer(x.day,1,state.day,state.day),text:x.text.slice(0,80)}));
 const view=()=>({version:4,day:state.day,season:state.season,seasonDay:state.seasonDay,date:state.date,energy:state.energy,mood:state.mood,warmth:state.warmth,inventory:{...state.inventory},journal:state.journal.map(o=>({...o}))});
 let saveError=false,rev=0,clockKey='',clockCache;
 const getClock=()=>{const ms=now(),minute=Math.floor(ms/60000),key=state.day+'|'+state.date+'|'+minute;if(key!==clockKey){clockKey=key;const b=beijingTime(ms);clockCache=Object.freeze({day:state.day,season:state.season,seasonDay:state.seasonDay,date:state.date,hour:b.hour})}return clockCache};
 const save=(kind='change')=>{++rev;try{storage?.setItem(KEY,JSON.stringify(state));saveError=false}catch{saveError=true}onChange(kind,view());};
 const record=t=>{state.journal.push({day:state.day,text:String(t).slice(0,80)});state.journal=state.journal.slice(-10)};
 const api={getState:view,getClock,getStatus:()=>({saveError,rev}),getSnapshot:k=>sections.has(sectionKey(k))?safeClone(state.snapshots[sectionKey(k)]):null,
  setSnapshot(k,v){k=sectionKey(k);if(!sections.has(k)||!validObject(v))return false;if(k==='fishJar'&&!tankArray(v))return false;if(JSON.stringify(state.snapshots[k])===JSON.stringify(v))return true;state.snapshots[k]=safeClone(v);save('snapshot');return true;},
  settleFish(fish,nextFishingSnapshot,{destination='inventory',tankSnapshot}={}){
    if(!safeFish(fish)||!validObject(nextFishingSnapshot)||!['inventory','tank','release'].includes(destination))return false;
    const receipt=state.receipts.find(r=>r.id===fish.id);if(receipt)return receipt.destination===destination;
    const prior=state.snapshots.fishing;
    // A receipt can only be issued for a real outstanding catch saved by the rod game.
    if(!prior?.pending||prior.pending.id!==fish.id||nextFishingSnapshot.pending?.id===fish.id)return false;
    if(destination==='inventory'&&(state.inventory.fish||0)>=9999)return false;
    if(destination==='tank'){
      const next=tankArray(tankSnapshot),prev=tankArray(state.snapshots.fishJar)||[];
      if(!next||next.length!==prev.length+1||!next.some(x=>x.id===fish.id)||prev.some(x=>!next.some(y=>y.id===x.id)))return false;
      state.snapshots.fishJar=safeClone(tankSnapshot);
    }
    if(destination==='inventory')state.inventory.fish=(state.inventory.fish||0)+1;
    state.snapshots.fishing=safeClone(nextFishingSnapshot);state.receipts.push({id:fish.id,destination});state.receipts=state.receipts.slice(-512);
    record((destination==='tank'?'钓获入缸：':destination==='release'?'钓获放生：':'钓获入食篮：')+fish.name);save('catch');return true;
  },
  settleTankRemoval(fishId,nextTankSnapshot,{release=false}={}){
    if(!catchID(fishId))return false;const prior=tankArray(state.snapshots.fishJar),next=tankArray(nextTankSnapshot);
    if(!prior||!next||prior.length!==next.length+1||next.some(x=>x.id===fishId)||next.some(x=>!prior.some(y=>y.id===x.id)))return false;
    const target=prior.find(f=>f.id===fishId);if(!target||(!release&&(state.inventory.fish||0)>=9999))return false;
    if(!release)state.inventory.fish=(state.inventory.fish||0)+1;
    state.snapshots.fishJar=safeClone(nextTankSnapshot);record((release?'放归水中：':'从鱼缸取用：')+target.name);save('catch');return true;
  },
  consume(costs){if(!weights(costs)||Object.entries(costs).some(([k,v])=>(state.inventory[k]||0)<v))return false;for(const [k,v] of Object.entries(costs)){state.inventory[k]-=v;if(!state.inventory[k])delete state.inventory[k]}save('inventory');return true},
  add(gains,meta={}){if(!weights(gains)||Object.entries(gains).some(([k,v])=>(state.inventory[k]||0)+v>9999))return false;for(const [k,v] of Object.entries(gains))state.inventory[k]=(state.inventory[k]||0)+v;if(meta?.journal)record(meta.journal);save('inventory');return true},
  applyEffects(effects={},meal={}){for(const k of ['energy','mood','warmth'])if(Number.isFinite(effects[k]))state[k]=clamp(Math.round(state[k]+effects[k]),0,100);if(meal?.name)record('吃过'+String(meal.name).slice(0,35));save('effects')},
  setSeason(){return getClock().season}, // Visual preview is deliberately not a biological calendar change.
  syncCalendar(){const civil=beijingTime(now());if(civil.ordinal<=state.civilDay)return false;
    const elapsed=civil.ordinal-state.civilDay;state.civilDay=civil.ordinal;state.date=civil.date;state.season=civil.season;state.seasonDay=civil.seasonDay;state.day=Math.min(999999,state.day+elapsed);
    state.energy=100;state.warmth=78;state.mood=Math.min(100,state.mood+2);record(elapsed===1?'天又亮了。':'已过'+elapsed+'个北京时间自然日。');save('day');return view();
  },
  advanceDays(){return api.syncCalendar()}, // No control can fabricate days.
  rest(){state.energy=Math.min(100,state.energy+20);state.warmth=Math.min(100,state.warmth+4);record('榻上小憩。');save('rest');return true;},
  catchFish(){return false}, // V4 catches only through the rod's settlement transaction.
  writeNote(msg){record(msg);save('journal')}
 };if(fresh){record('初到江南，米、菜和种子已收进家中。');save('init')}else if(elapsedDays>0||old.civilDay!==state.civilDay||old.version!==4){if(elapsedDays>0)record('已过'+elapsedDays+'个北京时间自然日。');save('calendar')}return api;
}
