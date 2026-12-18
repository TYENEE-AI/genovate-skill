import fs from 'node:fs'
import path from 'node:path'
import {pack} from './page.mjs'
import {testInput} from './shared/operation.mjs'
import {reduceAtlas} from './light-page.mjs'
import {readGLB} from './scene.mjs'
import * as T from 'three'
// Three views, in a new folder. No injected script or diagnostics in a user's HTML.
export async function firstLook(dir,out,requireBrowser=false,locks){
 const get=f=>fs.readFileSync(path.join(dir,f))
 const viewer=JSON.parse(get('source/viewer.json')),m=JSON.parse(get('manifest.json'))
 const t=viewer.sceneTask,b=get('model.glb'),bytes=viewer.externalMaster?reduceAtlas(b):b
 const peak=viewer.actions?.find(x=>x.clip===viewer.defaultClip)?.peakSec??m.duration*.5
 const frames=[],report={id:m.id,revision:m.revision,source:viewer.revisionRef,frames}
 const emit=(name,png,meta)=>{fs.writeFileSync(path.join(out,name+'.png'),png,{flag:'wx'});frames.push({name,...meta})}
 fs.mkdirSync(out)
 let browser
 if(!viewer.reviewOnly||requireBrowser){
  try{
   const {chromium}=await import('playwright-core')
   const executablePath=process.env.GENOVATE_CHROME
   browser=await chromium.launch({...(executablePath?{executablePath}:{channel:'chrome'}),args:['--enable-unsafe-swiftshader']})
  }catch(e){if(requireBrowser)throw e;report.note='未启用浏览器，灰模仅供构图检查'}
 }
 if(browser){
  try{
   const size=[1000,720],page=await browser.newPage({viewport:{width:size[0],height:size[1]},offline:true})
   const errors=[]
   page.on('pageerror',e=>errors.push(e.message))
   await page.setContent((await pack(bytes,{...viewer,auditOnly:true})).html)
   await page.waitForFunction(task=>window.audit&&(!task||window.audit.task?.active),!!t?.responds,{timeout:18000})
   const ops=t?.responds?testInput(t,{}).events??[]:[],at=Math.round((t?.presentation?.peakSec??peak)*60)
   for(const [name,tick,zoom] of [['home',0,1],['peak',at,1],['rear',at,1],...locks?.detail?[['detail',at,1.68]]:[]]){
    const snap=await page.evaluate(async({tick,events,name,zoom,locked,detail})=>{
     const {task,cam,root,orbit,wake}=window.audit
     if(task?.active)task.inspect(tick,events)
     else{
      const bar=document.getElementById('bar')
      bar.value=tick/60;bar.dispatchEvent(new Event('input'));wake()
     }
     await new Promise(ok=>requestAnimationFrame(ok))
     const p=cam.position.clone(),target=orbit.target.clone(),z=cam.zoom
     if(name==='rear'){
      const d=cam.position.clone().sub(target);d.x*=-1;d.z*=-1
      cam.position.copy(target).add(d)
     }
     if(name==='detail'){
      const o=root.getObjectByName(detail)
      if(o){const a=o.getWorldPosition(p.clone());cam.position.add(a.clone().sub(target));orbit.target.copy(a)}
      cam.zoom*=zoom
     }
     if(locked){
      cam.position.fromArray(locked.eye);orbit.target.fromArray(locked.target)
      for(const k of ['zoom','near','far','fov'])cam[k]=locked[k]
     }
     cam.updateProjectionMatrix();orbit.update();wake()
     await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))
     const lock={eye:cam.position.toArray(),target:orbit.target.toArray(),zoom:cam.zoom,near:cam.near,far:cam.far,fov:cam.fov}
     const round=a=>a.map(x=>+x.toFixed(6))
     return {lock,pose:task?.state?.input,output:task?.state?.result,capture:{matrix:round(cam.matrixWorld.toArray()),projection:round(cam.projectionMatrix.toArray()),tick,events}}
    },{tick,events:tick?ops:[],name,zoom,locked:locks?.frames?.find(x=>x.name===name)?.lock,detail:locks?.detail??viewer.detailId})
    snap.capture.size=size;snap.capture.light=t?.lighting??{world:t?.world??'viewer'}
    emit(name,await page.screenshot({type:'png'}),snap)
   }
   if(errors.length)throw Error(errors.join(' / '))
   report.status='rendered';report.mode=t?.responds?'task':'clip'
  }finally{await browser.close()}
 }else{
  await browser?.close()
  const {render}=await import('./concept.mjs')
  const {scene,animations}=await readGLB(bytes),mix=new T.AnimationMixer(scene)
  if(animations[0])mix.clipAction(animations.find(a=>a.name===viewer.defaultClip)??animations[0]).play()
  const box=new T.Box3()
  for(const time of [0,peak]){
   mix.setTime(time);scene.updateMatrixWorld(true)
   box.expandByObject(scene,true)
  }
  const center=box.getCenter(new T.Vector3()).toArray(),span=box.getSize(new T.Vector3()).length()*1.08
  const [x,y,z]=t?.eye??viewer.camera??[.6,.36,1]
  for(const [name,time] of [['home',0],['peak',peak],['rear',peak]]){
   mix.setTime(time);scene.updateMatrixWorld(true)
   const direction=name==='rear'?[-x,y,-z]:[x,y,z]
   const {png,clipped}=render(scene,{direction,span,center,colored:true,sampleMaps:true},'hero',432)
   emit(name,Buffer.from(png,'base64'),{time,direction,clipped})
  }
  report.status='geometry-only';report.mode='cpu'
 }
 fs.writeFileSync(path.join(out,'study.json'),JSON.stringify(report,null,2))
 return {status:report.status,mode:report.mode,clipped:frames.filter(f=>f.clipped).map(f=>f.name),views:frames.map(f=>path.resolve(out,f.name+'.png')),next:t?.presentation?.guide?.gesture??t?.hint,observe:t?.presentation?.guide?.observe}
}
