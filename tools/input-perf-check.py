from pathlib import Path
from json import dumps
# Usage: python3 fuxue-input-verify.py original-engine.js patched-engine.js
import sys,tempfile,subprocess
s0=Path(sys.argv[1]).read_text()
s1=Path(sys.argv[2]).read_text()
def js(src,new):
 def part(a,b):
  return src[src.index(a):src.index(b,src.index(a))]
 bp=part('  function updateStick(', "  listen(glCanvas,'pointerdown'") # updates, lookBy.
 f=part('  // The canvas fills its stage.', '  const syncBody=') if new else ''
 return f"""(function(testCase){{
   const parent=document.createElement('div');parent.style='position:fixed;top:37px;left:22px;width:1024px;height:768px';const glCanvas=document.createElement('canvas'),nav=document.createElement('div'),dot=document.createElement('div'),hover=document.createElement('i');
   glCanvas.style='width:100%;height:100%';nav.append(dot);nav.style.position='absolute';nav.style.width='84px';nav.style.height='84px';parent.append(glCanvas,nav,hover);document.body.append(parent);
   let reads=0,rot=0,rings=0;for(const el of [glCanvas,parent]){{const original=el.getBoundingClientRect.bind(el);el.getBoundingClientRect=()=>{{reads++;return original()}}}}
   const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));const sticks={{set(x,y){{this.x=x;this.y=y}}}};let pitch=0,yaw=0,viewChangedAt=0,restState=null,transition=null;const navOptions={{lookSensitivity:.78}},wake=()=>{{}},cancelTransition=()=>{{}},camera={{rotation:{{set(p,y){{this.x=p;this.y=y;rot++}}}}}};
   {f}
   {bp}
   {part('  function hideStick()', '  function clearInputs(')}
   {'cacheInputView(glCanvas.getBoundingClientRect());' if new else 'glCanvas.getBoundingClientRect();'}
   let ms=0;const N=180,trace=[];const finger={{cx:250,cy:300}};
   for(let i=0;i<N;i++){{
     const a=performance.now();
     for(let j=0;j<8;j++){{let k=i*8+j;updateStick(finger,250+100*Math.sin(k/75),300+65*Math.cos(k/36));lookBy(Math.sin(k/15)*5,Math.cos(k/7)*9,testCase==='mouse');}}
     {'flushLook();flushStick();' if new else ''}
     ms+=performance.now()-a;
     const r=nav.getBoundingClientRect();trace.push([yaw,pitch,camera.rotation.y,camera.rotation.x,sticks.x,sticks.y,finger.cx,finger.cy,r.x,r.y,r.width,r.height, dot.style.transform]);
   }}
   hideStick();const end=[sticks.x,sticks.y,nav.hasAttribute('data-active'),dot.style.transform];
   parent.remove();return {{reads,rot,ms,trace,end}};
 }})"""
out="""<!doctype html><meta charset=utf-8><pre id=r>waiting</pre><script>
const orig=%s, patched=%s, result={};
for(const t of ['touch','mouse']){
 const a=orig(t),b=patched(t);let d=0;
 for(let i=0;i<a.trace.length;i++)for(let j=0;j<a.trace[i].length;j++){
   let x=a.trace[i][j],y=b.trace[i][j];if(typeof x==='number'&&typeof y==='number'){d=Math.max(d,Math.abs(x-y));}else if(x!==y)throw Error('trace mismatch:'+i+','+j);
 }
 if(d>.025||JSON.stringify(a.end)!==JSON.stringify(b.end)||b.reads!==1||b.rot!==180)throw Error('trace differs '+JSON.stringify({d,reads:b.reads,rot:b.rot}));
 result[t]={frames:180,events:2880,rectReads:[a.reads,b.reads],cameraWrites:[a.rot,b.rot],maxDeltaCssOrAngle:d,oldMs:Math.round(a.ms),newMs:Math.round(b.ms)};
}
r.textContent=JSON.stringify(result);
</script>""" % (js(s0,False),js(s1,True))
with tempfile.TemporaryDirectory() as d:
 h=Path(d)/'input.html';h.write_text(out)
 n=Path(d)/'run.mjs';n.write_text("import {readFileSync} from 'node:fs';import vm from 'node:vm';\nlet st={width:1024,height:768,left:22,top:37};\nclass Node {\n constructor(tag){ this.tag=tag;this.style={};this.dataset={};}\n append(...els){ for(const e of els)e.parent=this; }\n hasAttribute(){return 'active' in this.dataset}\n removeAttribute(){delete this.dataset.active}\n set style(str){ this.styles=typeof str==='string'?{}:str}\n get style(){return this.styles}\n remove(){}\n getBoundingClientRect(){ if(!this.parent||this.parent===body||this.tag==='canvas')return st;\n  const n=(v)=>parseFloat(v)||0, transform=this.style.transform||'',tr=transform.match(/^translate3d\\(([-.0-9]+)px,([-.0-9]+)px,0\\)/),x=tr?+tr[1]:n(this.style.left),y=tr?+tr[2]:n(this.style.top);\n  return {x:st.left+x-42,y:st.top+y-42,width:84,height:84};\n }\n}\nconst body=new Node('body');const r={};vm.runInNewContext(readFileSync(process.argv[2],'utf8').split('<script>')[1].split('</script>')[0],{document:{createElement(t){return new Node(t)},body},performance,r});console.log(r.textContent);\n")
 subprocess.run(['node',str(n),str(h)],check=True)
