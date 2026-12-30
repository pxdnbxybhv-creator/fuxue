// Keep the presentation clock separate from actual paint timestamps. Rebasing
// on every paint silently turns e.g. a 45 fps budget into 30 on a 60 Hz panel.
export const MOTION_HZ=60, MOTION_MS=1000/MOTION_HZ;
export function createPaintClock(){
  let hz=0,next=0,last=-Infinity;
  return {
    reset(){hz=0;next=0;last=-Infinity;},
    due(now,target){
      const period=1000/target,slop=Math.min(.8,period*.045);
      if(target!==hz){
        // Wake on the next vsync when accelerating; when slowing down, do not
        // double-paint a just-rendered frame (e.g. dirty 6 Hz -> settled 4 Hz).
        next=target>hz?now:last+period;hz=target;
      }
      if(now+slop<next)return false;
      // Preserve the fractional phase when a display tick is slightly early
      // or late. Skip missed slots; never render a backlog following a stall.
      const steps=Math.max(1,Math.floor((now+slop-next)/period)+1);
      next+=steps*period;
      // After a long stall do not immediately paint again on the next 120Hz tick.
      if(steps>1&&next-now<period*.4)next=now+period;
      last=now;return true;
    }
  };
}

// Derive a *sustained* pressure signal from motion paints, not a single compile,
// a long time in a menu, or an isolated autosave. Downscale only when there is
// evidence of GPU pressure, or actual missed motion paints with no GPU timer.
export function createScaleGovernor(){
  let slowMs=0,fastMs=0,lastChange=-Infinity;
  const reset=()=>{slowMs=0;fastMs=0;};
  return {reset,
    resetQuality(now){reset();lastChange=now;},
    observe(now,gap,submit,gpu,scale,min,maySwitch){
      const weight=Math.min(50,gap);
      const pressure=gpu>20||(!gpu&&gap>25);
      const comfortable=gap<22&&submit<11&&(!gpu||gpu<13);
      slowMs=pressure?slowMs+weight:Math.max(0,slowMs-2*weight);
      fastMs=comfortable?fastMs+weight:0;
      const since=now-lastChange;
      let value=scale,direct=false;
      if(slowMs>=520&&since>=1800){
        if(scale>min+.001)value=Math.max(min,Math.round((scale*.88)*100)/100);
        else if(maySwitch)direct=true;
      }else if(fastMs>=5500&&since>=7000&&scale<1){
        value=Math.min(1,Math.round((scale+.05)*100)/100);
      }
      if(direct||value!==scale){lastChange=now;reset();return direct?'direct':value;}
      return null;
    }
  };
}
