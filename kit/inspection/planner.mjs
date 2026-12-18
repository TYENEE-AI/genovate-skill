import {planGlobal} from './global.mjs'
import * as T from 'three'
import {PNG} from 'pngjs'
import {render} from '../concept.mjs'
import {pose} from '../form-study.mjs'
import {separation} from '../shared/separation.mjs'
import {collisionIndex} from './clearance.mjs'
import {fail} from '../contracts.mjs'
const V=T.Vector3
function conflict(part,reason,actual){fail('INSPECT_CONFLICT','inspection',part,reason,actual)}
export function windows(groups){
 const byId=new Map(groups.map(g=>[g.id,g])),depth=new Map()
 function level(g){
  if(!depth.has(g.id))depth.set(g.id,Math.max(g.stage??0,...(g.after??[]).map(p=>level(byId.get(p))+1)))
  return depth.get(g.id)
 }
 const levels=[...new Set(groups.map(level))].sort((a,b)=>a-b),duration=1/(1+.76*(levels.length-1))
 return groups.map(g=>{
  const start=levels.indexOf(level(g))*.76*duration
  return {...g,phase:[start,Math.min(1,start+duration)],release:start+.72*duration}
 })
}
export function measure(scene,conf,groups,target,n=160,output){
 const list=[...new Set(groups.values())],owners=new Map([...groups].map(([o,id])=>[o,list.indexOf(id)+1]))
 const buf=()=>new Uint8Array(n*n),masks=Array.from({length:list.length+1},buf),actual=buf(),isolated=buf(),ids=new Uint16Array(n*n)
 const capture={ids,owners,target,masks,actual,isolated}
 if(conf.ends)Object.assign(capture,{ends:conf.ends,near:buf(),visible:buf()})
 const img=render(scene,{...conf,capture},'hero',n,true)
 const blockers=Object.create(null)
 let shown=0,full=0,union=0,total=0
 const data=output?Buffer.alloc(n*n*4):null
 for(let i=0;i<ids.length;i++){
  shown+=actual[i];full+=isolated[i];union+=+(ids[i]>0)
  if(isolated[i]&&!actual[i]){const k=list[ids[i]-1];blockers[k]=(blockers[k]??0)+1}
  if(data)data.set(actual[i]?[63,238,179,255]:isolated[i]?[246,91,50,255]:ids[i]?[72,88,111,255]:[13,19,30,255],i*4)
 }
 for(const m of masks)for(const x of m)total+=x
 if(output)output(PNG.sync.write({width:n,height:n,data}))
 const joint=conf.points?.map((get,k)=>{
  const p=get().applyMatrix4(new T.Matrix4().fromArray(capture.matrix))
  const zoom=conf.perspective?1/(1-p.z/(conf.perspective*conf.span)):1
  const x=n*(.5+p.x*zoom/conf.span),y=n*(.5-p.y*zoom/conf.span),radius=Math.max(3,n*.032)
  let all=0,seen=0
  if(x<0||x>=n||y<0||y>=n)return 0
  for(let j=Math.max(0,Math.floor(y-radius));j<=Math.min(n-1,y+radius);j++)
   for(let i=Math.max(0,Math.floor(x-radius));i<=Math.min(n-1,x+radius);i++){
    if((i-x)**2+(j-y)**2>radius**2)continue
    if(capture.near[j*n+i]&(1<<k))all++
    if(capture.visible[j*n+i]&(1<<k))seen++
   }
  return seen>=2?seen/Math.max(1,all):0
 })
 return {V:full?shown/full:0,O:1-union/Math.max(1,total),blockers,joint,shown,full,clipped:img.clipped,fill:union/(n*n),bounds:img.bounds}
}
function crossing(groups,direction){
 const normal=new V(...direction).normalize()
 const lines=groups.filter(g=>g.delta.some(Boolean)).map(g=>[new V(...g.origin),new V(...g.origin).add(new V(...g.delta))])
 const side=(a,b,c)=>b.clone().sub(a).cross(c.clone().sub(a)).dot(normal)
 let count=0,pairs=0
 for(const [i,[a,b]] of lines.entries())for(const [c,d] of lines.slice(0,i)){
  if(side(a,b,c)*side(a,b,d)<0&&side(c,d,a)*side(c,d,b)<0)count++
  pairs++
 }
 return count/Math.max(1,pairs)
}
function makePlan(scene,parts,spec,goal,meta,camera,emit,exceptions){
 const P=new Map(parts.map(p=>[p.id,p])),node=id=>scene.getObjectByName(P.get(id).node),byNode=new Map(parts.map(p=>[p.node,p.id]))
 const box=new T.Box3().setFromObject(scene,true),D=box.getSize(new V()).length(),center=box.getCenter(new V())
 const unit=spec.groups.filter(g=>!g.local||g.local===goal.part),partGroup=new Map(unit.flatMap(g=>g.parts.map(p=>[p,g.id])))
 const groups=new Map(),target=new Set(),bones=new Map(),ends=goal.joint&&new Map()
 const points=goal.joint?.map(e=>()=>node(e.part).localToWorld(new V(...(e.anchor?P.get(e.part).anchors[e.anchor]:e.at))))
 scene.traverse(o=>{
  if(!o.isMesh)return
  let cur=o,id,k
  while(cur){const part=byNode.get(cur.name);id??=part;k??=partGroup.get(part);cur=cur.parent}
  if(id===goal.part)target.add(o)
  if(ends)ends.set(o,goal.joint.reduce((m,e,i)=>id===e.part?m|(1<<i):m,0))
  groups.set(o,k??null)
  if(o.isSkinnedMesh)for(const bone of o.skeleton.bones){
   if(bones.has(bone)&&bones.get(bone)!==k)conflict(id,'共享骨骼无法拆成不同组')
   bones.set(bone,k)
  }
 })
 if(!target.size)conflict(goal.part,'目标没有自己持有的表面，请指定下级部件')
 const collision=collisionIndex(groups),locked=spec.policy!=='suggested',axis=new V(...camera).normalize(),right=new V().crossVectors(new V(0,1,0),axis).normalize()
 const base=windows(unit.map(g=>{
  const host=node(g.parts[0]),mount=g.mount?node(g.mount.part):host.parent
  const origin=g.mount?.anchor?mount.localToWorld(new V(...P.get(g.mount.part).anchors[g.mount.anchor])):new T.Box3().setFromObject(host,true).getCenter(new V())
  const old=g.parts.map(x=>P.get(x).inspect?.explode).filter(Boolean)
  if(locked&&new Set(old.map(x=>x.join())).size>1)conflict(g.id,'同组的原有锁互相冲突')
  let dir=g.axis?new V(...g.axis):origin.clone().sub(center)
  if(g.axis&&spec.space!=='world'&&mount)dir.transformDirection(mount.matrixWorld)
  if(dir.lengthSq()<1e-12)dir=right.clone()
  dir.normalize()
  const travel=g.travel??[.12,.42],fixed=g.fixed||spec.mode==='peel'&&g.peel
  const exact=locked&&old.length?new V(...old[0]):null
  if(exact&&exact.lengthSq()&&(fixed||g.axis&&dir.dot(exact.clone().normalize())<.99999||g.travel&&(exact.length()/D<travel[0]||exact.length()/D>travel[1])))conflict(g.id,'原位移与新轴、固定件或行程冲突')
  const order=locked?Math.max(0,...g.parts.map(k=>P.get(k).inspect?.order??0)):0
  const lift=g.lift&&new V(...g.lift)
  if(lift&&spec.space!=='world'&&mount)lift.transformDirection(mount.matrixWorld).multiplyScalar(Math.hypot(...g.lift))
  return {...g,lift:lift?.toArray(),stage:g.stage??order,origin:origin.toArray(),dir,travel,exact,fixed}
 }))
 const candidates=[],options=[],threshold=goal.minVisible??.8
 const exposure=(gs,conf,n,u,output)=>{
  const removed=new Set(gs.filter(g=>g.peel&&u>=g.release).map(g=>g.id))
  const include=removed.size?new Set([...groups].filter(([,k])=>!removed.has(k)).map(([o])=>o)):undefined
  return measure(scene,{...conf,points,ends,include},groups,target,n,output)
 }
 // All alternatives use the same coarse projection. Only the selected plan is reframed.
 const frame={center:center.toArray(),span:D*1.14,direction:camera}
 const initial=exposure(base,frame,192,0)
 const obscured=Object.keys(initial.blockers).sort((a,b)=>initial.blockers[b]-initial.blockers[a])
 const moving=base.filter(g=>!g.fixed||g.peel)
 const minimal=goal.reveal??obscured.find(k=>moving.some(g=>g.id===k))??moving.find(g=>!g.fixed)?.id
 const variants=[.4,.8,1,.62,.96,1.65].map(factor=>({factor}))
 if(!locked){
  variants.push({factor:0,only:null},{factor:0,only:minimal},{factor:.65,only:minimal})
  if(base.some(g=>g.peel))variants.push({factor:.4,opaque:true})
 }
 const stable=(a,t)=>a.reduce((v,x,i)=>x.V<t?(a[i+1]?.u??1):v,0)
 const readable=x=>x.joint?.every(v=>v>=.5)
 const coverage=(a,from)=>!ends?undefined:a.slice(1).reduce((s,b,i)=>{
  const dt=Math.max(0,b.u-Math.max(a[i].u,from))
  return s+dt*(+readable(a[i]) + +readable(b))*.5
 },0)/(1-from)
 for(const [j,{factor,only,opaque}] of variants.entries()){
  let gs=base.map(({dir,exact,...g},k)=>{
   const keep=only!==undefined&&only!==g.id
   if(keep||opaque)g.peel=false
   const len=T.MathUtils.lerp(g.travel[0],g.travel[1],Math.min(1,factor))*D
   const v=exact??(g.fixed||keep?new V():dir.clone().multiplyScalar(len)),allow=!exact&&!g.fixed&&!keep&&!g.axis
   let via=allow||(!locked&&!keep&&!g.fixed)?g.lift?.map(x=>x*D):undefined
   if(!via&&allow&&[3,4].includes(j)){
    via=v.clone().multiplyScalar(.47).toArray()
    v.multiplyScalar(.47).addScaledVector(right,len*.7*(k%2?1:-1)*(j===3?1:-1))
   }
   if(allow&&j===5)v.multiplyScalar(Math.min(1.65*.4*D/Math.max(1e-9,len),g.travel[1]*D/Math.max(1e-9,len)))
   return {...g,delta:v.toArray(),via}
  })
  const moves=g=>g.peel||g.delta.some(Boolean)
  if(!locked&&gs.filter(moves).length===1)gs=gs.map(g=>moves(g)?{...g,phase:[0,1],release:.72}:g)
  const plan={mode:spec.mode,goal,groups:gs,D}
  const row={j,factor,only,opaque,initial}
  candidates.push(row)
  if(goal.reveal&&!gs.some(g=>g.id===goal.reveal&&moves(g))){row.reason='closed';continue}
  if(!gs.some(moves)&&goal.task!=='locate'){row.reason='no-opening';continue}
  if(options.some(x=>x.plan.groups.every((g,i)=>!!g.peel===!!gs[i].peel&&g.delta.every((v,k)=>v===gs[i].delta[k])))){row.reason='duplicate';continue}
  const control=separation(scene,parts,plan)
  control.apply(1)
  const bounds=new T.Box3().setFromObject(scene,true).union(box),span=bounds.getSize(new V()).length()*1.08
  const common={center:bounds.getCenter(new V()).toArray(),span,direction:camera}
  const end=exposure(gs,common,224,1)
  control.restore()
  row.end=end
  if(end.clipped||end.full<5||end.V<threshold){row.reason=end.clipped||end.full<5?'target-too-small':'occluded';continue}
  const curve=[{...initial,u:0}]
  const times=new Set([.25,.5,.75,1])
  for(const g of gs.filter(moves))for(const u of [...g.phase,...(g.peel?[g.release]:[])])if(u>0)times.add(u)
  for(const u of [...times].sort((a,b)=>a-b)){
   control.apply(u)
   curve.push({u,...exposure(gs,frame,144,u)})
  }
  control.restore()
  const L=gs.reduce((s,g)=>s+Math.hypot(...g.delta)/D,0),C=crossing(gs,camera)
  const H=coverage(curve,.75),T0=stable(curve,threshold),worst=curve.reduce((a,b)=>a.V<=b.V?a:b)
  const fade=gs.reduce((n,g)=>n+(g.peel?g.parts.length:0),0)/gs.reduce((n,g)=>n+g.parts.length,0)
  const cost=(1-(H??1))*.45+.17*T0+.16*fade+.09*Math.min(1,L)+.04*C+.04*end.O+.05*(1-worst.V)
  Object.assign(row,{L,C,H,T:T0,fade,worst:{u:worst.u,V:worst.V},cost,progress:curve.map(({u,V,joint})=>({u,V,joint}))})
  options.push({plan,control,common,row})
 }
 let chosen
 for(const x of options.sort((a,b)=>a.row.cost-b.row.cost)){
  if(chosen){x.row.reason='higher-cost';continue}
  const path=collision(x.plan,exceptions,goal.joint?24:12)
  x.row.path=path
  if(path.unresolved){x.row.reason='sampling-limit';continue}
  if(path.first){x.row.reason='intersection';continue}
  const {control,common,plan}=x
  const curve=[]
  for(const u of ends?[0,.25,.5,.75,.8125,.875,.9375,1]:[0,.25,.5,.75,1]){
   control.apply(u)
   curve.push({u,...exposure(plan.groups,common,384,u)})
  }
  control.restore()
  if(curve.at(-1).V<threshold||curve[0].V<.6&&curve.at(-1).V-curve[0].V<.2){x.row.reason='fine-occlusion';continue}
  if(ends&&coverage(curve,.75)<.8){x.row.reason='joint-hidden';continue}
  chosen={...x,curve}
 }
 if(!chosen)conflict(goal.part,'这条路径看不清连接或会碰到相邻部件。可改用局部剖视。',candidates)
 const {plan,control,common,row,curve}=chosen
 for(const u of [0,1]){
  control.apply(u)
  exposure(plan.groups,common,384,u,b=>emit(goal.part+'-'+u+'.png',b))
 }
 const physical=measure(scene,{...common,ends,points},groups,target,384),perspective=exposure(plan.groups,{...common,perspective:2.25},320,1)
 control.restore()
 const final=curve.at(-1)
 const active=plan.groups.filter(g=>g.peel||g.delta.some(Boolean))
 const labels=active.map(g=>(g.peel?'淡出':'移开')+(P.get(g.parts[0]).inspect?.label??P.get(g.parts[0]).role))
 const reason=goal.explain??(!locked?(labels.length?labels.join('，')+'。拖回原位即可复原。':'连接已在画面内，可直接查看。'):spec.explain)
 return {plan:{...plan,frame:common,reason},report:{goal,curve,physical,perspective,candidates,selected:row.j,initial:curve[0],final,H:coverage(curve,.75),T:stable(curve,threshold)}}
}
export function planInspection(scene,clips,viewer,spec,meta,emit){
 const {parts,extensions}=viewer.artifact,clip=clips.find(c=>c.name===viewer.defaultClip),peak=viewer.actions.find(a=>a.clip===clip.name)?.peakSec??viewer.peakSec??clip.duration*.5
 const set=pose(scene,clip),time=peak*.68
 set(time)
 const local={},reports=[],abstract=['relation','layers'].includes(spec.mode)
 if(spec.mode&&!abstract){
  const goals=spec.goals??[spec.goal??{part:parts.find(p=>p.layer==='core')?.id??parts[0].id}]
  for(const goal of goals){
   const {plan,report}=makePlan(scene,parts,spec,goal,meta,viewer.camera??[.3,.2,1],emit,extensions.intent?.exceptions??[])
   local[goal.part]=plan;reports.push(report)
  }
 }
 const plan={schema:'genovate.inspection-plan/1',time,mode:spec.mode,active:spec.goal?.part??Object.keys(local)[0],local,reason:local[spec.goal?.part??Object.keys(local)[0]]?.reason??spec.explain??(abstract?'按层次观察各部分的响应':'沿虚线查看连接位置，拖回原位可复原。')}
 const full=spec.global?planGlobal(scene,clips,viewer,spec.global):null
 if(full)plan.global=full.plan
 set(0)
 return {plan,report:{global:full?.report,schema:'genovate.inspection-report/1',...meta,status:'passed',failures:[],clip:clip.name,time,reports,mode:spec.mode,applicable:!!spec.mode&&!abstract}}
}
