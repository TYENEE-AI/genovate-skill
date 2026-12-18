import {requireThat} from './scene.mjs'
import {evaluateDrive,drivePose,inputAtPose,driveInput} from './shared/drive.mjs'
import {validateParts} from './artifact.mjs'
import {perturb} from './shared/swim.mjs'
import {settleCarrier} from './shared/carrier.mjs'
import {excite} from './shared/field-drive.mjs'
import {tideStep} from './shared/tidal.mjs'
import {responsePorts} from './shared/stimulus.mjs'
import {worlds} from './shared/world.mjs'
import {sceneFrames} from './shared/scene-take.mjs'
import {Quaternion} from 'three'
const check=(value,msg)=>requireThat(value,'DRIVE_INVALID',msg,4)
const id=x=>typeof x==='string'&&/^[a-zA-Z][a-zA-Z0-9_-]{0,70}$/.test(x)&&!(x in Object.prototype)
export function bindDrive(ctx,viewer,brief,spec,take,checks){
 const a=viewer.artifact
 check(a&&!viewer.behavior&&Array.isArray(spec.inputs)&&spec.inputs.length>0&&spec.inputs.length<=(viewer.sceneTask?32:16),'联动需要部件和独立输入')
 const rig=structuredClone(spec),inputs=new Set()
 responsePorts(rig)
 for(const n of rig.inputs){
  check(id(n.id)&&!inputs.has(n.id)&&Number.isFinite(n.defaultU??0),'无效或重复驱动输入')
  for(const points of Object.values(n.stages??{}))check(Array.isArray(points)&&points.length>=2&&points.length<=128&&points.every(([t,x],i)=>Number.isFinite(t+x)&&t>=0&&t<=1&&(!i||t>points[i-1][0])&&(n.periodic||x>=0&&x<=1)),'输入分段须按动作相位递增')
  inputs.add(n.id)
 }
 const part=x=>a.parts.find(p=>p.id===x)
 for(const [key,joint] of Object.entries(rig.joints??{})){
  check(part(key),'未登记关节 '+key)
  part(key).joint=joint
 }
 for(const h of rig.handles){
  check(part(h.part)&&inputs.has(h.input)&&(!h.inputY||inputs.has(h.inputY)),'缺操作对象或输入 '+h.part)
  if(h.track){
   let p=ctx.parts.get(h.track)
   while(p&&p.name!==part(h.part).node)p=p.parent
   check(p,'手柄端点必须隶属部件 '+h.part)
  }
  if(h.demo)check(rig.mechanisms.some(m=>m.input===h.input||m.slider===h.input),'未找到展开驱动')
 }
 const clips=[{name:viewer.defaultClip,duration:brief.behavior.durationSec,channels:ctx.channels},...ctx.extra]
 for(const {name,duration,channels} of clips){
  const action=viewer.actions.find(x=>x.clip===name)
  check(action,'找不到动作 '+name)
  const events=rig.tasks?.[name]
  if(events){
   check(Array.isArray(events)&&events.length&&events.every((e,i)=>e.label&&e.at>=0&&e.at<=1&&(!i||e.at>events[i-1].at)),'行为阶段顺序错误')
   check(events[0].at===0&&events.every(e=>(!e.drive||inputs.has(e.drive))&&(!e.contact||part(e.contact))&&(e.handover==null||e.handover>0&&e.handover<=3)),'行为阶段需从零开始，指向有效支承和输入')
   action.beats=events.map(e=>[e.at*duration,e.label])
   if(name===viewer.defaultClip)viewer.beats=action.beats
  }
  action.sync??=rig.sync
  check(!a.controls.some(c=>c.clip===name),'本片段已有主控制 '+name)
  a.controls.push({id:'drive_'+name,clip:name,path:[[0,0],[1,duration]]})
  const pose=evaluateDrive(rig,name,0)
  let cache=new Map()
  const sample=u=>{
   if(!cache.has(u)){
    if(cache.size>2048)cache.clear()
    cache.set(u,evaluateDrive(rig,name,u))
   }
   return cache.get(u)
  }
  for(const k of Object.keys(pose)){
   const [node,path]=k.split('.'),obj=ctx.parts.get(node)
   check(obj,'缺少驱动节点 '+node)
   check(!channels.some(c=>c.obj===obj&&c.path===path),'存在另一个写入者 '+k)
   channels.push({obj,path,sample:(_,u)=>sample(u)[k]})
  }
 }
 for(const h of rig.handles)a.handles.push({...h,control:'drive_'+(h.clips?.[0]??viewer.defaultClip),clips:h.clips??clips.map(x=>x.name)})
 validateParts(a,n=>ctx.parts.get(n))
 viewer.behavior={schema:'genovate.behavior/1',tickHz:60,clip:viewer.defaultClip,inputs:rig.inputs,drive:rig}
 if(take)addTake(ctx,viewer,brief,rig,clips,take,checks)
}
// Replay a short gesture in authored clip coordinates. Recompute the constrained
// channels between events rather than interpolating driven nodes independently.
export function addTake(ctx,viewer,brief,rig,clips,take,checks){
 const source=clips.find(c=>c.name===take.clip)
 const events=take.events
 check(take.schema==='genovate.input/1'&&take.seed===brief.seed&&!take.truncated&&source&&take.tickHz===60&&events?.length>=2&&events.length<=4096,'录制不完整或不属于本作品')
 const {time,clip}=take
 check(Number.isFinite(time)&&time>=0&&time<=source.duration,'时间越界')
 const initial=inputAtPose(rig,clip,time/source.duration)
 let previous=initial,last=-1
 const frames=events.map(e=>{
  check(Number.isInteger(e.tick)&&e.tick>=last&&e.tick<=3600,'事件时间错误')
  previous=driveInput(rig,previous,e.channel,e.u)
  last=e.tick
  return {tick:last,input:previous}
 })
 check(frames[0].tick===0&&last>0,'录制缺少起点或终点')
 const swimmer=rig.mechanisms.find(x=>x.type==='swimmer')
 const tide=rig.mechanisms.find(x=>x.type==='mantle')
 const carrier=rig.mechanisms.find(x=>x.type==='carrier')
 const field=rig.mechanisms.find(x=>x.type==='field')
 if(take.sceneReplay){
  const record=take.sceneReplay
  check(viewer.sceneTask?.responds&&record.events.length+events.length<=4096&&record.until===last,'现场或片段已失效')
  const timeline=sceneFrames(viewer.sceneTask,rig,record)
  frames.length=0;frames.push(...timeline)
  viewer.recording=record
 }else if(swimmer||tide||carrier||field){
  check(take.initial&&Number.isFinite(take.originClock)&&Number.isInteger(take.until)&&take.until>=last&&take.until<=3600,'录制缺少实时初始状态')
  let x=structuredClone(take.initial)
  if(tide){
   check(Object.hasOwn(worlds,x.world),'未知环境')
   x.outer??=x.pressure;x.inner??=x.outer
  }
  if(swimmer)check(!x.waves||Array.isArray(x.waves)&&x.waves.length<=1024,'局部扰动过多')
  let j=0
  frames.length=0;last=take.until
  for(let tick=0;tick<=last;tick++){
   const clock=take.originClock+tick/60
   if(tick&&tide)tideStep(tide,x,1/60)
   if(tick&&carrier)settleCarrier(carrier,x,1/60)
   while(j<events.length&&events[j].tick===tick){
    const e=events[j++]
    if(!tick)continue
    if(swimmer)perturb(swimmer,x,e.channel,e.u,clock)
    if(field)excite(field,x,e.channel,e.u,clock)
    if(tide&&e.world){check(Object.hasOwn(worlds,e.world),'未知环境');x.world=e.world}
    if(tide&&e.touch&&tide.graph.nodes.some(n=>n.id===e.touch))Object.assign(x,{origin:e.touch,age:0,energy:1,pressing:true})
    if(tide&&e.lift)x.pressing=false
    x=driveInput(rig,x,e.channel,e.u)
   }
   if(swimmer||field)x.elapsed=clock
   frames.push({tick,pose:drivePose(rig,x),input:{}})
  }
 }
 const duration=last/60,cache=new Map()
 function sample(t){
  if(cache.has(t))return cache.get(t)
  const tick=t*60
  if(take.sceneReplay||swimmer||tide||carrier||field){
   const i=Math.min(last,Math.floor(tick)),u=tick-i,a=frames[i].pose
   if(u<1e-7||i===last)return a
   const b=frames[i+1].pose,pose={}
   for(const [k,v] of Object.entries(a))pose[k]=v.length===4?new Quaternion().fromArray(v).slerp(new Quaternion().fromArray(b[k]),u).toArray():v.map((x,j)=>x+(b[k][j]-x)*u)
   cache.set(t,pose);return pose
  }
  let lo=0,hi=frames.length
  while(lo+1<hi){let mid=(lo+hi)>>1;if(frames[mid].tick<=tick)lo=mid;else hi=mid}
  const x=frames[lo],y=frames[hi]??x,f=x===y?0:(tick-x.tick)/(y.tick-x.tick)
  const values=Object.fromEntries(Object.keys(initial).map(k=>[k,x.input[k]+f*(y.input[k]-x.input[k])]))
  const pose=drivePose(rig,values);cache.set(t,pose);return pose
 }
 const keys=new Set(Object.keys(sample(0)))
 ctx.motion('Gesture',duration,()=>{
  if(take.fixedPath&&take.sceneReplay&&!source.channels.some(c=>c.obj===ctx.root)){
   for(const f of frames){
    f.pose.$travel=f.position
    f.pose.$yaw=[0,Math.sin(f.yaw/2),0,Math.cos(f.yaw/2)]
   }
   ctx.key(ctx.root,'position',t=>sample(t).$travel)
   ctx.key(ctx.root,'quaternion',t=>sample(t).$yaw)
   viewer.fixedPath='Gesture'
  }
  for(const c of source.channels){
   const k=c.obj.name+'.'+c.path
   ctx.key(c.obj,c.path,keys.has(k)?t=>sample(t)[k]:()=>c.sample(time,time/source.duration))
  }
 })
 // Include each measured knot and split short, fast rotations even when two events share a display frame.
 const knots=new Set([0,duration])
 for(let i=1;i<frames.length;i++){
  const a=frames[i-1],b=frames[i]
  if(a.tick===b.tick)continue
  const steps=a.pose?1:Math.max(b.tick-a.tick,...rig.inputs.map(n=>Math.ceil(Math.abs(a.input[n.id]-b.input[n.id])*(n.periodic?72:24))))
  check(steps<=36000&&knots.size+steps<=36001,'录制过密，请分段保存')
  for(let j=1;j<=steps;j++)knots.add((a.tick+(b.tick-a.tick)*j/steps)/60)
 }
 ctx.extra.at(-1).knots=[...knots].sort((a,b)=>a-b)
 const rest=sample(0)
 let peak=0,test
 for(const time of knots){
  const values=sample(time)
  for(const k of keys){
   const [part,path]=k.split('.'),a=rest[k],b=values[k]
   const delta=path==='quaternion'?2*Math.acos(Math.min(1,Math.abs(a.reduce((s,v,i)=>s+v*b[i],0)))):Math.hypot(...a.map((v,i)=>v-b[i]))
   if(part!=='body'&&delta>peak){peak=delta;test={clip:'Gesture',part,path,times:[0,time],min:delta*.9*(path==='quaternion'?180/Math.PI:1)}}
  }
 }
 check(peak>1e-4,'录制没有可见位移')
 checks.push(test)
 viewer.actions.push({clip:'Gesture',id:'gesture',label:'我的操作',feedback:'按保存时的约束重放',beats:[[0,'重放手动操作']],startSec:0,peakSec:duration/2,control:{loop:false}})
}
