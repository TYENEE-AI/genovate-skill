// Optional host worker. Only an internal build of the production viewer exposes inspect().
import fs from 'node:fs'
import path from 'node:path'
import {setScene} from './shared/encounter.mjs'
import {pack} from './page.mjs'
import {checkDeadline} from './budget.mjs'
import {resolveArtifact} from './delivery.mjs'
export async function fieldStudy(product,out,{peak=90,events=[],detail,locks,shots,signal,scene,variable}={}){
 const {model,viewer,manifest}=resolveArtifact(product)
 if(!viewer.sceneTask||!Number.isInteger(peak)||peak<0||peak>3600)throw Error('INVALID_FIELD_STUDY')
 if(locks?.illumination&&variable!=='lighting'){
  for(const k of ['lighting','sun','radiance','irradiance']){
   if(locks.illumination[k]!=null)viewer.sceneTask[k]=locks.illumination[k]
   else delete viewer.sceneTask[k]
  }
 }
 if(scene)setScene(viewer.sceneTask,viewer.behavior.drive,scene)
 const {chromium}=await import('playwright-core')
 const asset=viewer.externalMaster==='model.glb'?(await import('./light-page.mjs')).reduceAtlas(model):model
 const {html}=await pack(asset,{...viewer,auditOnly:true})
 fs.mkdirSync(out,{recursive:true})
 const executablePath=process.env.GENOVATE_CHROME
 const b=await chromium.launch({...(executablePath?{executablePath}:{channel:'chrome'}),args:['--enable-unsafe-swiftshader']})
 const close=()=>b.close().catch(()=>{})
 signal?.addEventListener('abort',close,{once:true})
 try{
  const page=await b.newPage({offline:true,viewport:{width:1152,height:744},reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  page.setDefaultTimeout(18000)
  await page.setContent(html)
  await page.waitForFunction(()=>window.audit?.task?.active)
  const frames=[]
  for(const [name,tick,width,height] of shots??[['hero',0],['peak',peak],['reverse',peak],['detail',peak],['narrow',peak,390,844]]){
   checkDeadline();signal?.throwIfAborted()
   if(!/^[a-zA-Z0-9_-]+$/.test(name)||!Number.isInteger(tick)||tick<0||tick>3600)throw Error('INVALID_SHOT')
   await page.setViewportSize({width:width??1152,height:height??744})
   const locked=locks?.frames.find(f=>f.name===name)?.view
   const frame=await page.evaluate(async({tick,name,events,locked,detail,variable})=>{
    const wait=()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok())))
    const {task,cam,orbit,root,wake,scene}=window.audit
    await wait()
    task.inspect(tick,events)
    wake();await wait()
    const at=orbit.target.clone(),delta=cam.position.clone().sub(at)
    if(!window.referenceEye||name==='hero')window.referenceEye=delta.toArray()
    if(window.referenceEye)delta.fromArray(window.referenceEye)
    if(name==='reverse'){delta.x*=-1;delta.z*=-1}
    if(name==='detail'){
     const o=root.getObjectByName(detail)
     if(!o)throw Error('缺少局部焦点 '+detail)
     o.getWorldPosition(at);delta.multiplyScalar(.39)
    }
    if(locked&&variable!=='camera'){
     at.fromArray(locked.target);cam.position.fromArray(locked.eye)
     Object.assign(cam,{zoom:locked.zoom,near:locked.near,far:locked.far,fov:locked.fov})
     cam.view=locked.crop
    }else{
     if(name==='narrow'&&window.homeTarget)at.fromArray(window.homeTarget)
     if(name==='peak')window.homeTarget=at.toArray()
     cam.position.copy(at).add(delta)
    }
    if(locked?.light&&variable!=='lighting'){
     const lamps=[]
     scene.traverseVisible(o=>{if(o.isLight&&o.intensity>0)lamps.push(o)})
     if(lamps.length!==locked.light.length)throw Error('照明数量改变，请单独审片')
     lamps.forEach((o,i)=>{
      const [type,color,intensity,...pos]=locked.light[i]
      if(o.type!==type)throw Error('照明类型改变，请单独审片')
      o.position.fromArray(pos);o.color.setHex(color);o.intensity=intensity
     })
    }
    orbit.target.copy(at);cam.updateProjectionMatrix();orbit.update();wake()
    await wait()
    const round=a=>a.map(n=>+n.toFixed(7))
    const s=task.state
    const light=[]
    scene.traverseVisible(o=>{if(o.isLight&&o.intensity>0)light.push([o.type,o.color.getHex(),o.intensity,...round(o.position.toArray())])})
    const capture={matrix:round(cam.matrixWorld.toArray()),projection:round(cam.projectionMatrix.toArray()),light,size:[innerWidth,innerHeight],tick,events:events.filter(e=>e.tick<=tick),name}
    return {name,capture,view:{light,eye:cam.position.toArray(),target:at.toArray(),zoom:cam.zoom,near:cam.near,far:cam.far,fov:cam.fov,crop:cam.view},status:s.status,result:s.result}
   },{tick,name,events,locked,variable,detail:detail??viewer.detailId??viewer.focusId})
   frame.capture.stimulus={start:viewer.sceneTask.start??{},world:viewer.sceneTask.world,goal:viewer.sceneTask.goal,flow:viewer.sceneTask.flow,field:viewer.sceneTask.field,interference:viewer.sceneTask.interference,sun:viewer.sceneTask.sun,radiance:viewer.sceneTask.radiance}
   await page.screenshot({path:path.join(out,name+'.png'),animations:'disabled'})
   frames.push(frame)
  }
  if(errors.length)throw Error(errors[0])
  const report={status:'rendered',kind:'field',id:manifest.id,revision:manifest.revision,source:viewer.revisionRef,illumination:Object.fromEntries(['lighting','sun','radiance','irradiance'].map(k=>[k,viewer.sceneTask[k]])),frames}
  fs.writeFileSync(path.join(out,'study.json'),JSON.stringify(report,null,2))
  return report
 }finally{signal?.removeEventListener('abort',close);await close()}
}
