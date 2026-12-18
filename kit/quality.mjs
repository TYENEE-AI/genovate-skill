import fs from 'node:fs'
import path from 'node:path'
import * as T from 'three'
import {readGLB,requireThat as check} from './scene.mjs'
import {render} from './concept.mjs'
import {voids} from './silhouette.mjs'
import {optional,sourceKey} from './artifact.mjs'
import {read,save,load,validate,allowed} from './studio.mjs'
import {verifyLocks} from './evolve.mjs'
import {evaluate} from './relations.mjs'
const finite=Number.isFinite
const assert=(x,m)=>check(x,'QUALITY_INVALID',m)
const match=(x,r)=>x.issue===r.issue&&(!r.part||x.part===r.part)
const error=(x,rule)=>Math.max(0,(rule.min??-Infinity)-x,x-(rule.max??Infinity))
const readRule=(r)=>{
 assert(typeof r.issue==='string'&&typeof r.metric==='string'&&(finite(r.min)||finite(r.max))&&
  (r.min==null||finite(r.min))&&(r.max==null||finite(r.max))&&!(r.min>r.max),'检查画面指标及阈值')
 return r
}
export async function diagnose(bytes,viewer,revision,spec={},fit,lock,out){
 return diagnoseScene(await readGLB(bytes),viewer,revision,spec,fit,lock,out)
}
export function diagnoseScene({scene,animations},viewer,revision,spec={},fit,lock,out){
 const clip=animations.find(c=>c.name===(spec.clip??viewer.defaultClip))
 assert(clip,'未找到诊断动作')
 const times=spec.times??[0,viewer.actions?.find(a=>a.clip===clip.name)?.peakSec??viewer.peakSec??clip.duration/2,clip.duration]
 const views=spec.views??['hero','side']
 assert(times.length&&times.length<=12&&times.every(t=>finite(t)&&t>=0&&t<=clip.duration+.00001)&&views.length&&views.length<=4&&views.every(k=>['hero','side','top','front'].includes(k)),'检查观测时刻和方向')
 const mixer=new T.AnimationMixer(scene),a=mixer.clipAction(clip)
 a.setLoop(T.LoopOnce,1);a.clampWhenFinished=true;a.play()
 const at=t=>{a.paused=false;mixer.setTime(t);scene.updateMatrixWorld(true)}
 const bounds=new T.Box3()
 for(const t of times){at(t);bounds.expandByObject(scene,true)}
 const get=name=>viewer.artifact?.parts.find(p=>p.id===name)?.node??name
 const core=get(spec.core??viewer.focusId)
 assert(scene.getObjectByName(core),'缺少关注部件 '+core)
 const camera=lock??{center:spec.center??bounds.getCenter(new T.Vector3()).toArray(),span:spec.span??bounds.getSize(new T.Vector3()).length()*1.12}
 assert(camera.center.length===3&&camera.center.every(finite)&&finite(camera.span)&&camera.span>0,'观测范围无效')
 const frames=[],issues=[],measurements=[]
 const rules=(spec.rules??[]).map(readRule)
 assert(rules.length<=64,'诊断指标过多')
 function record(rule,observed,meta){
  assert(finite(observed),'无法测量 '+rule.metric+'，请检查部件、可见性与输入来源。')
  const loss=error(observed,rule)
  const item={...meta,part:rule.part??core,issue:rule.issue,metric:rule.metric,observed,limit:[rule.min??null,rule.max??null],loss,hard:!!rule.hard,allowedEdits:Object.keys(rule.edits??{})}
  measurements.push(item)
  if(loss>1e-8)issues.push(item)
 }
 for(const t of times){
  at(t)
  for(const view of views){
   const frame=render(scene,{...camera,core,colored:true,sampleMaps:!!viewer.artifact?.extensions},view,192)
   const {png,mask,...info}=frame
   const holes=voids(mask),[l,top,r,b]=info.bounds
   const data={...info,margin:Math.min(l,top,1-r,1-b),occupancy:(r-l)*(b-top)*info.fill,holes:holes.length,holeArea:holes[0]?.area??0}
   const meta={clip:clip.name,tSec:t,view,source:'cpu-mask'}
   if(out){
    const name='frame-'+frames.length+'.png'
    fs.writeFileSync(path.join(out,name),Buffer.from(png,'base64'));data.image=name
   }
   frames.push({...meta,...data,voids:holes})
   for(const rule of rules){
    if(rule.view&&rule.view!==view||rule.tSec!=null&&Math.abs(rule.tSec-t)>1e-6)continue
    if(Object.hasOwn(data,rule.metric))record(rule,data[rule.metric],meta)
    if(rule.metric==='anchorGap'&&view===views[0]){
     const world=x=>{
      const o=scene.getObjectByName(get(x.part)),p=x.at??viewer.artifact?.parts.find(y=>y.id===x.part)?.anchors?.[x.anchor]
      assert(o&&p?.length===3&&p.every(finite),'缺少挂点 '+x.part)
      return o.localToWorld(new T.Vector3(...p))
     }
     record(rule,world(rule.a).distanceTo(world(rule.b))/camera.span,{...meta,source:'world-anchor',unit:'cameraSpan'})
    }
    if(rule.metric==='voidAt'){
     const [x,y]=rule.center??[]
     assert([x,y,rule.radius].every(finite),'需要开孔位置和容差')
     record(rule,holes.find(h=>Math.hypot(h.center[0]-x,h.center[1]-y)<=rule.radius)?.area??0,meta)
    }
   }
  }
 }
 mixer.stopAllAction();scene.updateMatrixWorld(true)
 for(const rule of rules){
  if(rule.metric==='iou'){
   const ref=fit?.details[rule.referenceId??rule.part]
   assert(ref,'未测量局部参考')
   record(rule,ref.iou,{view:ref.view,clip:ref.pose?.clip??'bind',tSec:ref.pose?.tSec??0,source:'reference'})
  }
  assert(measurements.some(x=>x.issue===rule.issue&&x.metric===rule.metric&&match(x,rule)),'没有匹配画面 '+rule.issue)
 }
 const relations=spec.relations?evaluate(scene,animations,spec.relations):undefined
 for(const r of relations?.reports??[])if(r.failures)issues.push({issue:'RELATION',source:'relation',clip:r.clip,tSec:r.first,part:r.id,loss:r.failures,hard:true,allowedEdits:[],message:r.message})
 return {schema:'genovate.quality/1',revision,review:'not_run',camera,frames,measurements,issues,relations,status:issues.length?'attention':'passed'}
}
function guarded(q){
 return q.issues.some(x=>x.hard)||q.frames.some(x=>x.clipped)
}
function score(q,r){return q.issues.filter(x=>match(x,r)).reduce((v,x)=>v+x.loss,0)}
function compare(before,after,rule){
 if(guarded(after))return 'hard-constraint'
 if(score(after,rule)>=score(before,rule)-1e-7)return 'no-improvement'
 if(after.measurements.some((x,i)=>!match(x,rule)&&x.loss>before.measurements[i].loss+1e-7))return 'regression'
 return 'accept'
}
export async function repair(v,build){
 check(v.out&&v.project&&!fs.existsSync(v.out),'USAGE','repair --project PROJECT --out NEW [--browser]')
 const p=await load(v.project),spec=optional(p.source,'quality')
 assert(spec?.rules?.length,'在 parts/quality.json 指定观测指标和允许修改范围')
 const dest=path.resolve(v.out)
 assert(!dest.startsWith(p.source+path.sep),'返修目录需在工程之外')
 fs.mkdirSync(path.dirname(dest),{recursive:true})
 const dir=fs.mkdtempSync(dest+'.tmp-'),history=[],source=sourceKey(p.source)
 let locked,best,frames
 async function trial(i,g){
  const sub=path.join(dir,'trial-'+i),product=path.join(sub,'product')
  fs.mkdirSync(sub)
  for(const name of ['design.mjs','brief.json','parts'])fs.cpSync(path.join(p.source,name),path.join(sub,name),{recursive:true})
  save(path.join(sub,'parts/genome.json'),g)
  if(i)save(path.join(sub,'brief.json'),{...p.brief,parentRevision:p.brief.revision,revision:p.brief.revision+1,change:'依据观测修正 '+Object.keys(g).filter(k=>g[k]!==p.genome[k]).join('、')})
  if(locked)save(path.join(sub,'parts/quality.json'),{...spec,...locked})
  const built=await build(sub,product,{diagnostic:true})
  const q=read(path.join(product,'quality.json'))
  locked??=q.camera
  if(v.browser){
   const {study}=await import('./study.mjs')
   const shots=path.join(sub,'review')
   await study(fs.readFileSync(path.join(product,'model.glb')),read(path.join(product,'source/viewer.json')),built,shots,null,frames)
   const studyData=read(path.join(shots,'study.json'))
   frames??=Object.fromEntries(studyData.frames.map(x=>[x.name,x.locked]))
   q.review='rendered'
   q.browser=studyData.frames.filter(x=>x.name==='hero'||x.name.startsWith('phase'))
   save(path.join(product,'quality.json'),q)
  }
  if(p.lineage?.constraints?.length)allowed((await (await import('./concept.mjs')).preview(p,g,{full:true})).metrics,p.lineage.constraints)
  return {i,q,g,root:sub}
 }
 try{
  best=await trial(0,p.genome)
  for(let i=1;i<=2;i++){
   const rule=spec.rules.find(r=>score(best.q,r)>0&&r.edits&&Object.keys(r.edits).length)
   if(!rule)break
   const item={trial:i,from:best.i,before:score(best.q,rule),issue:rule.issue,change:{}}
   history.push(item)
   try{
    const g=structuredClone(best.g)
    for(const [k,values] of Object.entries(rule.edits)){
     assert(Object.hasOwn(p.config.traits,k)&&Array.isArray(values)&&values.length<=2,'仅可修改声明的性状')
     const prior=history.slice(0,-1).filter(x=>x.issue===rule.issue).length
     const value=values[prior]
     assert(finite(value),'没有其他允许的修订值')
     item.change[k]={from:g[k],to:value};g[k]=value
    }
    verifyLocks(p,p.lineage??{},g);validate(p,g)
    const candidate=await trial(i,g)
    item.after=score(candidate.q,rule)
    item.decision=compare(best.q,candidate.q,rule)
    if(v.browser&&item.decision==='accept'&&candidate.q.browser.some((x,j)=>x.margin<1&&best.q.browser[j].margin>=1||x.bright>Math.max(.07,best.q.browser[j].bright+.02)||x.dark>Math.max(.18,best.q.browser[j].dark+.02)))item.decision='browser-regression'
    if(item.decision==='accept'&&candidate.q.issues.some(x=>!best.q.issues.some(y=>y.issue===x.issue&&y.part===x.part)))item.decision='new-issue'
    if(item.decision==='accept')best=candidate
   }catch(e){item.decision='reject';item.code=e.code;item.reason=e.message}
  }
  check(source===sourceKey(p.source),'STALE_CHOICE','源文件已更改，请重新诊断。')
  const blocked=guarded(best.q)
  const result={status:blocked?'blocked':best.i?'improved':'retained',source,history,unresolved:best.q.issues,selected:blocked?null:best.i,product:blocked?null:'trial-'+best.i+'/product'}
  save(path.join(dir,'repair.json'),result)
  fs.renameSync(dir,dest)
  if(blocked)check(false,'QUALITY_FAILED','未满足硬约束，诊断记录保存在 '+dest)
  return result
 }catch(e){if(fs.existsSync(dir))fs.rmSync(dir,{recursive:true,force:true});throw e}
}
