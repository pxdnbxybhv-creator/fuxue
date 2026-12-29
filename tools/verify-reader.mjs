// Called by smoke.mjs in its full workflow. All book actions below are real page clicks.
export async function verifyReader(pg,click,evidence,assert,shot){
 const state=()=>pg.evaluate(()=>window.__fuxue.books.getState());
 await click(pg.locator('.fxb-catalog-entry[data-book="chajing"]'));await pg.waitForFunction(()=>window.__fuxue.books.getState().ready);
 let s=await state();assert(s.id==='chajing'&&s.mode==='hand','book physically picked up from shelf into hand');
 await click(pg.locator('[data-act="place"]'));s=await state();assert(s.mode==='desk','physical book placed on desk');
 await click(pg.locator('[data-act="read"]'));await pg.waitForTimeout(200);s=await state();assert(s.reading,'opened readable desk edition');
 const leaf=pg.locator('.fxb-right .fxb-paper'),content=await leaf.innerText();assert(content.trim().length>5,'authentic readable text rendered');
 const start=await state();await click(pg.locator('[data-act="next"]'));await pg.waitForFunction(()=>window.__fuxue.books.getState().ready);
 s=await state();assert(s.ch!==start.ch||s.offset!==start.offset,'next page changed chapter or text position');
 await shot('read');
 await click(pg.locator('[data-act="prev"]'));await pg.waitForFunction(()=>window.__fuxue.books.getState().ready);
 await click(pg.locator('[data-act="close"]'));await click(pg.locator('[data-act="place"]'));s=await state();assert(s.mode==='hand','book brought back from desk to hand');
 await click(pg.locator('[data-act="return"]'));s=await state();assert(s.mode==='shelf'&&!s.id,'book returned to original shelf');
 evidence.reader={verified:'茶經',charactersVisible:content.replace(/\s/g,'').length,restored:s.mode};
}

/** Project centers of actual objects, then hit THREE's raycast via a genuine DOM mouse/touch event.
 *  We never invoke the book or tea interaction handler to stand in for this test. */
export async function verifyWorldPick(pg,click,evidence,assert,kind,desktop){
 const candidates=await pg.evaluate(async kind=>{
   const T=await import('three'),{scene,camera}=window.__fuxue.engine;scene.updateMatrixWorld(true);camera.updateMatrixWorld();
   const targets=[];scene.traverse(o=>{
     if(kind==='book'&&(o.isInstancedMesh||!o.isMesh||!o.name.startsWith('取阅《')))return;
     if(kind==='tea'&&(!o.isGroup||o.userData?.interact?.id!=='qinghua-pot'))return;
     const m=o.userData?.interact;if(!o.visible||m?.type!==kind)return;
     const p=new T.Box3().setFromObject(o).getCenter(new T.Vector3()).project(camera);
     const el=window.__fuxue.engine.renderer.domElement,r=el.getBoundingClientRect();
     if(Math.abs(p.x)>.82||Math.abs(p.y)>.78||p.z<0||p.z>1)return;
     targets.push({id:m.id,x:r.left+(p.x+1)*.5*r.width,y:r.top+(1-p.y)*.5*r.height,center:Math.abs(p.x)+Math.abs(p.y)*.5});
   });return targets.sort((a,b)=>a.center-b.center)
 },kind);
 assert(candidates.length>0,'authored '+kind+' target visible in the camera framing');
 const p=candidates[0];
 (evidence.hitDiagnostics??={})[kind]=await pg.evaluate(async p=>{
   const T=await import('three'),{engine}=window.__fuxue,r=engine.renderer.domElement.getBoundingClientRect(),ray=new T.Raycaster(),list=[];
   ray.setFromCamera(new T.Vector2(((p.x-r.left)/r.width)*2-1,1-((p.y-r.top)/r.height)*2),engine.camera);
   engine.scene.traverseVisible(o=>{if(o.isMesh&&!o.userData.pickThrough&&!o.userData.ignorePick)list.push(o)});
   const ret={candidate:p,input:engine.getInputEnabled(),top:document.elementFromPoint(p.x,p.y)?.outerHTML.slice(0,115),hits:ray.intersectObjects(list).slice(0,7).map(h=>[h.object.name,h.object.parent.name,h.distance.toFixed(3),h.object.userData.interact?.id])};return ret;
 },p);if(desktop)await pg.mouse.click(p.x,p.y);else await pg.touchscreen.tap(p.x,p.y);
 if(kind==='book'){
   await pg.waitForFunction(()=>window.__fuxue.books.getState().mode==='hand',null,{timeout:8000});
   const actual=await pg.evaluate(()=>window.__fuxue.books.getState().id);assert(actual===p.id,'tap/mouse raycast picked the intended 3D book');
   await click(pg.locator('[data-act="return"]'));
 }else{
   await pg.waitForFunction(()=>window.__fuxue.panelMode==='tea',null,{timeout:8000});
   const d=await pg.locator('.object-copy').innerText();assert(d.length>10,'tap/mouse raycast opened an actual tea vessel description');
   await click(pg.locator('#panel-close'));
 }
 (evidence.picks??={})[kind]=p.id;
}
