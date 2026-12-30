// Start a local static server and pass its URL. Each run uses fresh storage.
// PLAYWRIGHT_MODULE and CHROMIUM_EXECUTABLE are optional for external installations.
import {writeFile} from 'node:fs/promises';
import {measureTurn} from './turn-sample.mjs';
const [base,out,quality='low',area='room']=process.argv.slice(2);
if(!base||!out)throw Error('Usage: node tools/turn-benchmark.mjs URL report.json [low|auto|high|ultra] [room|courtyard]');
if(!['low','auto','high','ultra'].includes(quality))throw Error('Invalid quality');
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const sw=process.env.SOFTWARE_GPU==='1', browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
  args:sw?['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--ignore-gpu-blocklist']:[]});
try {
  const viewport={width:Number(process.env.QA_WIDTH||1210),height:Number(process.env.QA_HEIGHT||834)};
  const page=await browser.newPage({viewport,deviceScaleFactor:1,hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  const errors=[],badHTTP=[];page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)badHTTP.push([r.status(),r.url()]);});
  await page.addInitScript(q=>{localStorage.setItem('fuxue.quality',q);localStorage.setItem('fuxue.adaptive.v4','false');
    localStorage.setItem('fuxue.season.v4',JSON.stringify({mode:'manual',manual:{hour:15.5,season:'winter'},weather:'clear',nightMode:'candle'}));},quality);
  const url=new URL(base);url.searchParams.set('inspect','1');await page.goto(url.toString(),{waitUntil:'domcontentloaded',timeout:180000});
  await page.waitForFunction(()=>window.__fuxue?.ready || window.__fuxue?.fallback,null,{timeout:180000,polling:400});
  const run=new Function('o','return ('+measureTurn.toString()+')(window,o)');
  const report=await page.evaluate(run,{scene:area,durationMs:Number(process.env.QA_DURATION||8000),warmupMs:Number(process.env.QA_WARMUP||4000)});
  report.errors=errors;report.badHTTP=badHTTP;await writeFile(out,JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify({fps:report.renderedFPS,frames:report.rendered,p95:report.actualWorldFrameGapMs.p95,calls:report.worldDrawCalls,errors,warnings:report.warnings}));
  if(!report.cameraMoved||report.rendered!==report.worldSubmits||!report.rendered||errors.length||badHTTP.length)process.exitCode=1;
}finally{await browser.close();}
