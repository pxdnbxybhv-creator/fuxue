// Beijing civil time: Asia/Shanghai is UTC+08:00 for current and foreseeable game dates.
// A fixed UTC+8 conversion is independent of the user's browser time zone.
const DAY=86400000,OFFSET=8*3600000;
export function beijingTime(now=Date.now()){
 const ms=Number(now);if(!Number.isFinite(ms))throw new RangeError('Invalid game clock');
 const local=new Date(ms+OFFSET),month=local.getUTCMonth()+1,dom=local.getUTCDate(),y=local.getUTCFullYear(),ordinal=Math.floor((ms+OFFSET)/DAY);
 const season=month>=3&&month<=5?'spring':month>=6&&month<=8?'summer':month>=9&&month<=11?'autumn':'winter';
 const startMonth=season==='spring'?2:season==='summer'?5:season==='autumn'?8:11,startYear=season==='winter'&&month<3?y-1:y;
 const seasonDay=ordinal-Math.floor(Date.UTC(startYear,startMonth,1)/DAY)+1;
 return {ordinal,date:local.toISOString().slice(0,10),season,seasonDay,hour:local.getUTCHours()+local.getUTCMinutes()/60,minute:local.getUTCMinutes()};
}
