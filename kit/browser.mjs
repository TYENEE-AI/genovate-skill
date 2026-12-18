import fs from 'node:fs'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

// Optional, run on demand for a release or after changing the viewer.
export async function review(file,bytes,manifest,viewer,shots){
 let browser
 try{
  const {chromium}=await import('playwright-core')
  const executablePath=process.env.GENOVATE_CHROME
  browser=await chromium.launch({...(executablePath?{executablePath}:{channel:'chrome'}),args:['--enable-unsafe-swiftshader']})
  const page=await browser.newPage({offline:true,viewport:{width:1200,height:760},reducedMotion:'no-preference'})
  const errors=[]
  page.setDefaultTimeout(8500)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  await page.goto(pathToFileURL(file).href)
  const field=viewer.behavior?.drive?.mechanisms.some(m=>m.type==='mantle')
  await page.waitForFunction(()=>Number(document.querySelector('#bar').max)>1&&document.querySelector('#time').textContent.length>0)
  const button=id=>page.locator('#'+id)
  const time=async()=>Number(await button('bar').inputValue())
  const frame=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
  const snapshot=async name=>{
   await frame()
   const data=await page.screenshot()
   if(shots){fs.mkdirSync(shots,{recursive:true});fs.writeFileSync(path.join(shots,name+'.png'),data)}
   return data
  }
  async function seek(t){
   await button('bar').evaluate((b,x)=>{b.value=x;b.dispatchEvent(new Event('input'))},t)
   await frame()
   assert(Math.abs(await time()-t)<.002,'seek failed')
  }
  if(viewer.sceneTask){
   await page.waitForSelector('body.onSite')
   const first=await snapshot('site'),obj=viewer.sceneTask.objects.find(o=>o.dragAxis)
   if(obj&&viewer.sceneTask.responds){
    await button('task-'+obj.id).press('Shift+ArrowRight')
    await frame()
    assert(!first.equals(await snapshot('moved')),'拖动后没有画面反馈')
    await button('moreTask').click();await button('undoTask').click()
   }
   if(await button('whole').isVisible()){
    await button('whole').click()
    await page.waitForFunction(()=>+document.getElementById('amount').value===1000)
    await snapshot('whole');await button('assemble').click()
    await page.waitForSelector('body.onSite')
   }
   await button('moreTask').click();await button('studio').click()
   await snapshot('studio')
   await button('moreTask').click();await button('studio').click()
   await page.waitForSelector('body.onSite')
   assert.deepEqual(errors,[])
   return 'passed'
  }
  if(field)await seek(.1)
  else if(!viewer.actions[0].control?.default)await button('play').click()
  const paused=await time();await frame();assert.equal(await time(),paused)
  await page.keyboard.press('Escape')
  await frame()
  const {channelState}=await import('./channels.mjs')
  assert(Math.abs(await time()-(viewer.actions[0].control?channelState(viewer.actions[0]).tSec:0))<.002)
  await button('play').click()
  await page.waitForFunction(()=>+document.querySelector('#bar').value>0)
  await seek(0)
  const first=await snapshot('open')
  await seek(viewer.peakSec??manifest.duration/2)
  const mid=await snapshot('peak')
  assert(!mid.equals(first),'pose unchanged')
  if(manifest.profile==='textured'){
    await button('light').click()
    assert(!(await snapshot('flat')).equals(mid),'lighting unchanged')
    await button('light').click()
  }
  if(viewer.detailId){
    await button('detail').click()
    assert(!(await snapshot('detail')).equals(mid),'detail unchanged')
    await button('detail').click();await frame()
    assert.equal(await button('detail').getAttribute('aria-pressed'),'false')
    assert(Math.abs(await time()-(viewer.peakSec??manifest.duration/2))<.002)
  }
  await page.mouse.move(765,385);await page.mouse.down()
  await page.mouse.move(998,397,{steps:4});await page.mouse.up()
  const side=await snapshot('side')
  assert(!side.equals(mid),'orbit unchanged')
  await page.mouse.wheel(0,-170);assert(!(await snapshot('zoom')).equals(side),'zoom unchanged')
  await button('reset').click()
  await page.waitForFunction(x=>Math.abs(+document.querySelector('#bar').value-x)<.8,channelState(viewer.actions[0]).tSec)
  if(field){
   for(const key of ['End','Home']){
    await button('force').press(key);await frame()
    assert.equal(await button('force').inputValue(),key==='End'?'1000':'0')
   }
   await button('peel').click();assert.equal(await button('peel').innerText(),'移开内膜')
   await button('resetField').click()
  }else for(let i=0;i<2;i++){
    await button('act').click();await frame()
    assert((await time())>=viewer.actions[0].startSec-.01)
    assert.equal(await button('status').textContent(),viewer.actions[0].feedback)
  }
  if(viewer.actions.length>1){
    for(const [i,a] of viewer.actions.entries()){
      await button((field?'field-':'')+(i?'action'+i:'act')).click()
      await frame()
      assert(Math.abs(+await button('bar').getAttribute('max')-manifest.clips[i].duration)<.0001,'clip duration mismatch')
      assert.equal(await button((field?'field-':'')+(i?'action'+i:'act')).getAttribute('aria-pressed'),'true')
      await seek(a.peakSec??manifest.clips[i].duration/2)
      await snapshot('clip'+i)
      await button('play').click()
    }
    await button('reset').click()
    await seek(0);await button(field?'field-action1':'action1').click();await frame();assert(Math.abs(await time()-(viewer.actions[1].control?.default?channelState(viewer.actions[1]).tSec:viewer.actions[1].startSec))<.002)
    await button('reset').click()
  }
  if(viewer.features?.handles!==false&&viewer.artifact?.handles?.some(h=>!h.unavailable)){
    await button('reset').click();await seek(0)
    const h=button('handle')
    await h.waitFor({state:'visible'})
    const initial=await h.getAttribute('aria-valuenow')
    await h.press(+initial>50?'ArrowLeft':'ArrowRight')
    await page.waitForFunction(old=>document.querySelector('#handle').getAttribute('aria-valuenow')!==old,initial)
    await button('reset').click();await seek(0)
    const b=await h.boundingBox()
    await page.mouse.move(b.x+b.width/2,b.y+b.height/2);await page.mouse.down()
    await page.mouse.move(b.x+b.width/2+46,b.y+b.height/2-44,{steps:4})
    assert(await h.evaluate(e=>e.classList.contains('held')),'手柄没有接管指针')
    await page.keyboard.press('Escape');await page.mouse.up();await frame()
    assert(Math.abs(await time())<.002&&!await h.evaluate(e=>e.classList.contains('held')),'手柄未正确撤销')
  }
  await page.setViewportSize({width:390,height:844})
  await seek(0);await snapshot('mobile')
  const whole=viewer.features?.global95!==false&&viewer.features?.layers!==false&&viewer.inspectionPlan?.global
  const local=!whole||Object.keys(viewer.inspectionPlan.local).length>0
  const structure=viewer.lab||viewer.features?.layers!==false&&viewer.artifact?.parts.length
  const controls=[...(whole?['whole']:[]),...(structure?[...(local?['inside']:[]),'quantity','effort']:['bar'])]
  for(const id of [...(field?['force','peel','biome']:['act']),...viewer.actions.slice(1).map((_,i)=>(field?'field-action':'action')+(i+1)),'save',...controls,'play','reset',...(manifest.profile==='textured'?['light']:[]),...(viewer.detailId?['detail']:[])]){
   assert(await button(id).evaluate(b=>{
    const r=b.getBoundingClientRect()
    return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight&&b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
   }),id+' is covered')
  }
  const [d]=await Promise.all([page.waitForEvent('download'),button('save').click()])
  const light=viewer.externalMaster==='model.glb'
  assert(fs.readFileSync(await d.path()).equals(light?(await import('./light-page.mjs')).reduceAtlas(bytes):bytes),'DOWNLOAD_MISMATCH')
  if(light){
   const [hd]=await Promise.all([page.waitForEvent('download'),page.locator('a[href="model.glb"]').click()])
   assert(fs.readFileSync(await hd.path()).equals(bytes),'MASTER_MISMATCH')
  }
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.reload()
  await page.waitForFunction(()=>document.querySelector('#time').textContent.length>0)
  if(field){
   await button('force').press('End');await frame()
   assert.equal(await button('force').inputValue(),'1000')
  }else{
   await button('act').click();await frame()
   assert(Math.abs(await time()-(viewer.actions[0].peakSec??viewer.peakSec??manifest.duration/2))<.002,'reduced-motion pose')
  }
  for(let i=1;i<viewer.actions.length;i++){
    const before=await time(),prev=viewer.actions[i-1],next=viewer.actions[i]
    await button((field?'field-action':'action')+i).click();await frame()
    const target=prev.sync&&prev.sync===next.sync?before/manifest.clips[i-1].duration*manifest.clips[i].duration:
     next.control?.default?channelState(next).tSec:next.peakSec??manifest.clips[i].duration/2
    assert(Math.abs(await time()-target)<.002,'reduced-motion clip '+i+' expected '+target+' got '+await time())
  }
  if(whole){
   const t=await time()
   await button('whole').click();await frame()
   assert.equal(await button('amount').inputValue(),'1000')
   await button('assemble').click();await frame()
   assert(!await button('globalDock').isVisible()&&Math.abs(await time()-t)<.002,'整机复原未恢复动作')
  }
  assert.deepEqual(errors,[])
  return 'passed'
 }catch(e){throw Object.assign(new Error(e.message),{code:'VIEWER_BROKEN',exit:6})}
 finally{await browser?.close()}
}
