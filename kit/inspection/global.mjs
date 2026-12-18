import {Box3,Vector3} from 'three'
import {inferDrives,verifyDemonstrations} from './display-motion.mjs'
import {owners,conflict} from './owners.mjs'
import {collisionIndex} from './clearance.mjs'
import {pose} from '../form-study.mjs'
import {separation,offset} from '../shared/separation.mjs'
import {render} from '../concept.mjs'
import {schedule,timing} from './schedule.mjs'
import {composition,demonstrators} from './composition.mjs'
import {flags} from '../features.mjs'
const V=Vector3
const clamp=(x,a,b)=>Math.min(b,Math.max(x,a))
function chooseDirections(data,strategy,dir){
 const center=data.index.get(data.ref).center
 const side=new V(0,1,0).cross(dir).normalize()
 if(side.lengthSq()<.1)side.set(1,0,0)
 const up=dir.clone().cross(side).normalize()
 for(const g of data.groups){
  if(g.fixed||g.vector)continue
  const relative=g.center.clone().sub(data.index.get(g.mount).center)
  if(relative.length()<1e-6)relative.copy(g.center).sub(center)
  if(strategy==='chain')relative.copy(g.center).sub(center)
  if(strategy==='bilateral'&&Math.abs(relative.x)>.0001)relative.set(Math.sign(relative.x),0,0)
  else if(strategy==='axial')relative.set(0,Math.sign(relative.y)||1,0)
  else if(strategy==='radial')relative.y=0
  if(relative.lengthSq()<1e-10)relative.copy(up).multiplyScalar(g.index%2?1:-1)
  g.vector=relative.normalize()
 }
}
function layout(data,D,factor,turn,dir,windows){
 const max=Math.max(...data.groups.map(g=>g.depth))
 return data.groups.map(g=>{
  const phase=windows?.get(g.id)??g.phase??[.66*g.depth/Math.max(1,max),Math.min(1,.66*g.depth/Math.max(1,max)+(max?.45:.97))]
  if(phase.length!==2||!(phase[0]>=0&&phase[0]<phase[1]&&phase[1]<=1))conflict(g.id,'展开阶段必须在 0 到 1 之间。')
  const [a,b]=g.travel??[.075,.38]
  const distance=D*clamp((.125+.22*g.size/D)*factor,a,b)
  const v=g.fixed?new V():g.vector.clone()
  if(!g.axis&&!g.fixed)v.addScaledVector(dir,-turn*v.dot(dir)).normalize()
  const via=!g.fixed&&g.lift?new V(...g.lift).multiplyScalar(D).toArray():undefined
  return {id:g.id,parts:g.members,origin:g.center.toArray(),attachment:g.tether?g.frame.getWorldPosition(new V()).toArray():undefined,tether:g.tether,pin:g.pin,delta:v.multiplyScalar(distance).toArray(),phase,via,lift:!!via,fixed:g.fixed,label:g.label??g.role??g.id,role:g.role,mount:g.mount}
 })
}
function frame(data,groups,dir){
 const bounds=new Box3()
 for(const [i,g] of groups.entries()){
  for(const d of [[0,0,0],g.delta,...(g.via?[g.via]:[])])bounds.union(data.groups[i].box.clone().translate(new V(...d)))
 }
 const center=bounds.getCenter(new V())
 const right=new V(0,1,0).cross(dir).normalize()
 if(!right.lengthSq())right.set(1,0,0)
 const up=dir.clone().cross(right)
 const points=[]
 for(const [i,g] of groups.entries()){
  const b=data.groups[i].box
  for(const d of [[0,0,0],g.delta,...(g.via?[g.via]:[])])for(let k=0;k<8;k++){
   const p=new V(...['x','y','z'].map((key,j)=>(k&(1<<j)?b.max:b.min)[key]+d[j])).sub(center)
   points.push([p.dot(right),p.dot(up),p.dot(dir)])
  }
 }
 const [width,height,depth]=[0,1,2].map(k=>2*Math.max(...points.map(p=>Math.abs(p[k]))))
 return {direction:dir.toArray(),center:center.toArray(),span:Math.max(width,height)*1.09,width,height,depth}
}
function visibility(scene,data,common,n){
 const area=n*n,owners=new Map(),masks=Array.from({length:data.groups.length+1},()=>new Uint8Array(area)),ids=new Uint16Array(area)
 for(const [o,id] of data.meshes)owners.set(o,data.index.get(id).index+1)
 const capture={owners,masks,ids,target:new Set(),isolated:new Uint8Array(area),actual:new Uint8Array(area)}
 const image=render(scene,{...common,capture},'hero',n,true)
 let total=0,union=0
 const seen=new Uint32Array(masks.length)
 for(const x of ids)if(x){seen[x]++;union++}
 const rows=data.groups.map((g,i)=>{
  const full=masks[i+1].reduce((s,v)=>s+v,0);total+=full
  return {id:g.id,full,shown:seen[i+1],V:seen[i+1]/Math.max(1,full),key:g.key!==false}
 })
 // Anatomy audit.coverage adapted to per-group pixel footprints, including hollow shapes.
 const conflicts=[],pairs=new Map()
 if(n>=320)for(let k=0;k<ids.length;k++){
  if(!ids[k])continue
  const a=ids[k]
  for(let b=1;b<masks.length;b++){
  if(b===a||!masks[b][k])continue
  const i=Math.min(a,b),j=Math.max(a,b)
  const key=i*masks.length+j
  pairs.set(key,(pairs.get(key)??0)+1)
  }
 }
 for(const [key,area] of pairs){
  const a=Math.floor(key/masks.length),b=key%masks.length
  if(!rows[a-1].key||!rows[b-1].key)continue
  const share=area/Math.max(1,Math.min(rows[a-1].full,rows[b-1].full))
  if(share>.08)conflicts.push({a:rows[a-1].id,b:rows[b-1].id,share})
 }
 const keys=rows.filter(x=>x.key)
 const readable=keys.filter(x=>x.shown>=6&&x.V>=.60).length/Math.max(keys.length,1)
 return {rows,readable,conflicts:conflicts.sort((a,b)=>b.share-a.share).slice(0,8),overlap:1-union/Math.max(1,total),clipped:image.clipped,fill:union/area}
}
function rank(scene,data,plan,n,includeStart=false){
 const ctrl=separation(scene,data.units,plan)
 const start=includeStart?visibility(scene,data,plan.frame,n):undefined
 let end
 try{ctrl.apply(1);end=visibility(scene,data,plan.frame,n)}finally{ctrl.restore()}
 const rows=plan.groups.filter(g=>!g.fixed).map(g=>{
  const entry=data.index.get(g.id),mount=plan.groups[data.index.get(g.mount).index]
  const d=new V(...g.delta).sub(new V(...mount.delta)).length()
  return {id:g.id,d,ratio:d/entry.size,key:entry.key!==false}
 })
 const released=rows.filter(r=>r.ratio>=.05).length/rows.length
 const valid=!!rows.length&&released>=.9&&rows.every(r=>!r.key||r.ratio>=.05)
 const {score}=composition(end,plan,n)
 return {start,end,released,valid,rows,score}
}
export function planGlobal(scene,clips,viewer,spec){
 const clip=clips.find(c=>c.name===(spec.pose?.clip??viewer.defaultClip))
 const time=spec.pose?.time??viewer.actions.find(a=>a.clip===clip?.name)?.peakSec??viewer.peakSec??0
 if(!clip||!Number.isFinite(time)||time<0||time>clip.duration+.0001)conflict(null,'请指定可用的整机观察动作和时刻。')
 const rest=[]
 scene.traverse(o=>rest.push([o,o.position.clone(),o.quaternion.clone(),o.scale.clone(),o.morphTargetInfluences?.slice()]))
 const set=pose(scene,clip)
 set(time)
 try{
 const data=owners(scene,viewer.artifact,spec),D=new Box3().setFromObject(scene,true).getSize(new V()).length()
 const dir=new V(...(spec.direction??viewer.camera??[.38,.38,1])).normalize()
 if(!dir.lengthSq())conflict(null,'整机镜头方向无效。')
 chooseDirections(data,spec.strategy,dir)
 const staged=flags().schedule96&&spec.schedule!=='legacy'
 const windows=staged?schedule(data):null
 const options=[],trials=[],collision=collisionIndex(data.meshes)
 const factors=spec.policy==='locked'?[1]:[1,1.42,.74,1.9]
 if(staged&&spec.policy!=='locked'&&spec.camera!=='fixed'){
  factors.push(.84,1.12)
  if(flags().dynamic10)factors.push(.78,.93,.86,1.04)
 }
 for(const [i,factor] of factors.entries()){
  const eye=i<4?dir:i<6?dir.clone().applyAxisAngle(new V(0,1,0),i===4?.19:-.19):
    new V(...(spec.alternates?.[i-6]??[[.11,1.15,.85],[-.31,1.14,.95],[1,.54,.71],[.24,.38,1]][i-6])).normalize()
  const groups=layout(data,D,factor,i%2?.85:0,dir,windows)
  const plan={D,groups,reference:data.ref,units:data.units,pose:{clip:clip.name,time},frame:frame(data,groups,eye),labels:spec.labels??groups.filter(g=>g.label&&!g.fixed).slice(0,6).map(g=>g.id)}
  const result=rank(scene,data,plan,176)
  if(flags().dynamic10){
   const e=result.end,focus=e.rows.filter(x=>plan.labels.includes(x.id))
   const size=Math.min(1.53/plan.frame.width,1/plan.frame.height)*D
   const chain=focus.reduce((s,x)=>s+Math.sqrt(x.shown)*x.V,0)/Math.max(1,focus.length)
   const axis=spec.readingAxis
   if(axis)result.score+=.96*Math.abs(eye.dot(new V(...axis).normalize()))
   result.score+=.39*size+.016*chain-.7*focus.filter(x=>x.V<.6).length
  }
  const row={i,factor,readable:result.end.readable,overlap:result.end.overlap,score:result.score}
  trials.push(row)
  if(result.valid&&!result.end.clipped)options.push({row,plan})
  else row.reason='coverage'
 }
 for(const {row,plan} of options.sort((a,b)=>b.row.score-a.row.score)){
  let path=collision(plan,[],16,true)
  if(staged&&path.first){
   // Clamp staggering when adjacent connected parts need to leave together.
   for(const spread of [.36,.10,0]){
    const times=schedule(data,spread)
    for(const g of plan.groups)g.phase=times.get(g.id)
    path=collision(plan,[],16,true);row.spread=spread
    if(!path.first&&!path.unresolved)break
   }
  }
  if(path.unresolved||path.first){row.reason=path.unresolved?'limit':'collision';row.hit=path.first;continue}
  const {start,end,released,rows}=rank(scene,data,plan,384,true)
  if(end.clipped||end.readable<.8||end.rows.some(x=>x.key&&(!x.shown||flags().dynamic10&&(plan.labels.includes(x.id)||x.id===data.ref)&&(x.shown<6||x.V<.6)))){row.reason='occlusion';row.hidden=end.rows.filter(x=>x.key&&x.V<.6);continue}
  for(const r of trials)if(r!==row&&!r.reason)r.reason='lower-score'
  const demos=staged?demonstrators(data,plan):[]
  if(flags().dynamic10&&staged){
   inferDrives(scene,data,viewer.behavior?.drive)
   demos.push(...verifyDemonstrations(scene,clip,data,plan))
   // Solve portrait projection independently. The physical route is invariant
   // across resize, so a suspended inspection never jumps between poses.
   const portrait=[]
   const directions=[0,.44,-.44,.91,-.91,1.38].map(phi=>new V(...plan.frame.direction).applyAxisAngle(new V(0,1,0),phi))
   // On elongated assemblies also try a high three-quarter view along the spine.
   const long=new V(...plan.frame.direction)
   for(const sign of [-1,1])directions.push(new V(.19*Math.sign(long.x||1),.94,sign).normalize(),new V(sign,1.24,.17).normalize())
   for(const axis of directions){
    const f=frame(data,plan.groups,axis)
    const e=rank(scene,data,{...plan,frame:f},176).end
    if(e.clipped||e.readable<.8||e.rows.some(x=>x.key&&(!x.shown||flags().dynamic10&&(plan.labels.includes(x.id)||x.id===data.ref)&&(x.shown<6||x.V<.6))))continue
    const fit=Math.min(.96/f.width,1.53/f.height)*Math.min(1.18,.87+.2*f.height/f.width)
    portrait.push({frame:f,score:fit*(1+e.readable-e.overlap),readable:e.readable})
   }
   const pick=portrait.sort((a,b)=>b.score-a.score)[0]
   if(pick)plan.portrait=pick.frame
  }
  return {plan,report:{demos,composition:composition(end,plan,384),status:'passed',start,end,released,rows,trials,selected:row.i,timing:timing(plan.groups),path,meshes:data.meshes.size,groups:plan.groups.length}}
 }
 conflict(data.ref,'整机展开时存在遮挡、路径冲突或分离不足。原件已保留，请调整提示轴或先让外层离开。',trials)
 }finally{for(const [o,p,q,s,w] of rest){o.position.copy(p);o.quaternion.copy(q);o.scale.copy(s);if(w)o.morphTargetInfluences.splice(0,w.length,...w)}scene.updateMatrixWorld(true)}
}