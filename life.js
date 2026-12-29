// One shared, local-only inventory and game-day clock. No server, analytics or real-time timers.
const KEY='fuxue.life.v3',ORDER=['spring','summer','autumn','winter'],clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const starter={rice:12,wheat:7,fish:3,egg:5,bokchoy:9,soybean:4,cabbage:5,bambooShoot:3,lotusRoot:4,mushroom:5,sweetPotato:4,teaLeaf:4,scallion:4,pumpkin:4,carrot:4};
for(const crop of ['rice','wheat','bokchoy','cabbage','sweetPotato','soybean','lotusRoot','teaLeaf','mushroom'])starter['seed-'+crop]=3;
const whitelist=new Set([...Object.keys(starter),'riceWine','meal-greens-egg','meal-bamboo-rice','meal-lotus-porridge','meal-pumpkin-rice','meal-mushroom-soup','meal-sweetpotato-rice','meal-scallion-noodles','meal-riverfish-soup','meal-seasonal-greens','meal-egg-rice','meal-garden-rice']);
const validObject=v=>v!=null&&typeof v==='object'&&!Array.isArray(v), integer=(x,a,b,def)=>Number.isFinite(x)?clamp(Math.floor(x),a,b):def;
const cleanInventory=(v)=>Object.fromEntries(Object.entries(validObject(v)?v:{}).filter(([k,n])=>whitelist.has(k)&&Number.isInteger(n)&&n>0).map(([k,n])=>[k,clamp(n,0,9999)]));
const weights=(x)=>{if(!validObject(x)||Object.keys(x).length===0)return null;for(const [k,v] of Object.entries(x))if(!whitelist.has(k)||!Number.isInteger(v)||v<=0||v>9999)return null;return x};
const safeClone=v=>v==null?null:JSON.parse(JSON.stringify(v)),sections=new Set(['farm','cooking','candle']);
export function createLife({storage=globalThis.localStorage,season='spring',onChange=()=>{}}={}){
 let old;try{old=JSON.parse(storage?.getItem(KEY)||storage?.getItem('fuxue.life.v2')||'null')}catch{}
 const fresh=!validObject(old)||![1,2,3].includes(Number(old.version));
 if(fresh)old={};
 const state={version:3,day:integer(old.day,1,999999,1),season:ORDER.includes(old.season)?old.season:ORDER.includes(season)?season:'spring',seasonDay:integer(old.seasonDay,1,15,1),energy:integer(old.energy,0,100,85),mood:integer(old.mood,0,100,72),warmth:integer(old.warmth,0,100,65),inventory:fresh||!validObject(old.inventory)?{...starter}:cleanInventory(old.inventory),snapshots:{},journal:[],lastCatch:integer(old.lastCatch,0,999999,0)};
 if(validObject(old.snapshots))for(const id of sections)if(validObject(old.snapshots[id]))state.snapshots[id]=old.snapshots[id];
 state.journal=(Array.isArray(old.journal)?old.journal:[]).filter(x=>validObject(x)&&typeof x.text==='string').slice(-10).map(x=>({day:integer(x.day,1,state.day,state.day),text:x.text.slice(0,80)}));
 const view=()=>({version:3,day:state.day,season:state.season,seasonDay:state.seasonDay,energy:state.energy,mood:state.mood,warmth:state.warmth,inventory:{...state.inventory},journal:state.journal.map(o=>({...o}))});
 let saveError=false,rev=0;
 const save=(kind='change')=>{++rev;try{storage?.setItem(KEY,JSON.stringify(state));saveError=false}catch{saveError=true}onChange(kind,view());};
 const record=t=>{state.journal.push({day:state.day,text:String(t).slice(0,80)});state.journal=state.journal.slice(-10)};
 const api={getState:view, getStatus:()=>({saveError,rev}),getSnapshot:k=>sections.has(k)?safeClone(state.snapshots[k]):null,
  setSnapshot(k,v){if(!sections.has(k)||!validObject(v))return false;state.snapshots[k]=safeClone(v);save('snapshot');return true;},
  consume(costs){if(!weights(costs)||Object.entries(costs).some(([k,v])=>(state.inventory[k]||0)<v))return false;for(const [k,v] of Object.entries(costs)){state.inventory[k]-=v;if(!state.inventory[k])delete state.inventory[k]}save('inventory');return true},
  add(gains,meta={}){if(!weights(gains)||Object.entries(gains).some(([k,v])=>(state.inventory[k]||0)+v>9999))return false;for(const [k,v] of Object.entries(gains))state.inventory[k]=(state.inventory[k]||0)+v;if(meta?.journal)record(meta.journal);save('inventory');return true},
  applyEffects(effects={},meal={}){for(const k of ['energy','mood','warmth'])if(Number.isFinite(effects[k]))state[k]=clamp(Math.round(state[k]+effects[k]),0,100);if(meal?.name)record('吃过'+String(meal.name).slice(0,35));save('effects')},
  setSeason(s){if(!ORDER.includes(s)||s===state.season)return;state.season=s;state.seasonDay=1;save('season')},
  advanceDays(n=1){if(!Number.isInteger(n)||n<1||n>60)return false;for(let i=0;i<n;i++){state.day=Math.min(999999,state.day+1);if(++state.seasonDay>15){state.seasonDay=1;state.season=ORDER[(ORDER.indexOf(state.season)+1)%4]}}state.energy=100;state.warmth=78;state.mood=Math.min(100,state.mood+2);record('一夜好眠，天又亮了。');save('day');return view()},
  catchFish(){if(state.lastCatch===state.day)return false;if((state.inventory.fish||0)>=9999)return false;state.lastCatch=state.day;state.inventory.fish=(state.inventory.fish||0)+1;record('临河起篓，得河鱼一尾。');save('inventory');return true},
  writeNote(msg){record(msg);save('journal')}
 };if(fresh){record('初到江南，米、菜和种子已收进家中。');save('init')}return api;
}
