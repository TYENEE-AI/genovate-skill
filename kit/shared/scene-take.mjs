import {describePorts,rebind} from './ports.mjs'
import {startTask,applyEvent,stepTask,taskPose,dt} from './encounter.mjs'
const check=(ok,msg)=>{if(!ok)throw Object.assign(Error(msg),{code:'TAKE_INVALID',exit:4})}
// A tick is one sample of user time. Pause stops mechanics, not the input clock.
export function replay(t,rig,record){
 const {initial,events,until}=record
 check(initial&&Array.isArray(events)&&events.length<=4096&&Number.isInteger(until)&&until>0&&until<=3600,'缺少有效的现场记录')
 const vec=x=>Array.isArray(x)&&x.length===3&&x.every(n=>Number.isFinite(n)&&Math.abs(n)<1e6)
 check(Number.isInteger(initial.tick)&&initial.tick>=0&&vec(initial.position)&&vec(initial.velocity)&&Number.isFinite(initial.yaw)&&Number.isFinite(initial.spin)&&
   t.objects.every(o=>vec(initial.objects?.[o.id]))&&rig.inputs.every(n=>Number.isFinite(initial.input?.[n.id])),'现场起点与当前身体不匹配')
 check(initial.lastTips?.length<=t.fins.length&&initial.lastTips.every(vec)&&typeof record.playing==='boolean','记录初值错误')
 for(const k of [...Object.keys(initial.owned??{}),...Object.keys(initial.release??{})])check(rig.inputs.some(n=>n.id===k),'源关节已经不存在')
 let prev=-1
 for(const e of events){
  check(Number.isInteger(e.tick)&&e.tick>=prev&&e.tick<until,'事件时刻不在片段内')
  prev=e.tick
 }
 const state=structuredClone(initial)
 let i=0,j=0,playing=record.playing
 function next(){
  if(i>=until)return false
  while(events[j]?.tick===i){
   const e=events[j++]
   if(e.op==='play')playing=!!e.value
   else applyEvent(t,rig,state,e)
  }
  stepTask(t,rig,state,playing);i++
  return true
 }
 return {state,next,get done(){return i>=until},get index(){return i}}
}
export function sceneFrames(t,rig,record){
 const r=replay(t,rig,record),frames=[]
 const push=()=>frames.push({tick:r.index,pose:taskPose(t,rig,r.state),position:r.state.position.slice(),yaw:r.state.yaw,input:{...r.state.input}})
 push()
 while(r.next())push()
 return frames
}
export function saveTake(cfg,record){
 const input=record.initial.input,events=cfg.behavior.drive.inputs.map(n=>({channel:n.id,u:input[n.id],tick:0}))
 const last=events[0]
 events.push({...last,tick:record.until})
 return {schema:'genovate.input/1',seed:cfg.seed,clip:cfg.defaultClip,time:record.initial.tick*dt%cfg.sceneTask.duration,
  tickHz:60,ports:describePorts(cfg),goal:cfg.sceneTask.goal,events,source:cfg.revisionRef,sceneReplay:record}
}

// A child inherits actual gestures, never old fin tip velocity or controller memory.
export function inheritTake(cfg,take){
 const t=cfg.sceneTask,rig=cfg.behavior.drive,r=take.sceneReplay,old=r.initial
 if(take.goal&&take.goal!==t.goal)return null
 const ports=describePorts(cfg)
 const translate=(key,x)=>{
  if(!take.ports)return rig.inputs.some(n=>n.id===key)?{key,value:x}:null
  const from=take.ports.find(v=>v.channel===key)
  if(!from)return null
  let targets=ports.filter(v=>v.channel===key&&v.instance===from.instance)
  if(!targets.length){
   const mapped=t.portMap?.filter(a=>a.channel===key&&a.from===from.instance)??[]
   if(mapped.length!==1)return null
   targets=ports.filter(v=>v.instance===mapped[0].to&&v.channel===mapped[0].input)
  }
  if(targets.length!==1)return null
  const value=rebind(from,targets[0],x)
  return value==null?null:{key:targets[0].channel,value}
 }
 const events=structuredClone(r.events)
 for(const e of events)if(e.channel){
  const dest=translate(e.channel,e.u??0)
  if(!dest)return null
  e.channel=dest.key
  if(e.op==='set')e.u=dest.value
 }
 const next=startTask(t,rig)
 if(!t.responds||events.some(e=>e.object&&!t.objects.some(o=>o.id===e.object&&o.dragAxis)))return null
 for(const [key,x] of Object.entries(old.input))if(Number.isFinite(x)){
  const dest=translate(key,x)
  if(dest)next.input[dest.key]=dest.value
 }
 for(const k of ['tick','phase','position','velocity','yaw','spin','mode','fold','wait','heat','drift'])next[k]=old[k]
 if(old.strip&&t.plot)next.strip=old.strip.slice(-120)
 for(const o of t.objects)if(o.dragAxis&&old.objects[o.id])applyEvent(t,rig,next,{op:'move',object:o.id,position:old.objects[o.id]})
 for(const [channel,u] of Object.entries(old.owned)){
  const dest=translate(channel,u)
  if(!dest)return null
  applyEvent(t,rig,next,{op:'set',channel:dest.key,u:dest.value})
 }
 const result=saveTake({...cfg,seed:cfg.seed??take.seed},{...r,initial:next,events})
 return {...result,source:take.source,...(take.fixedPath===true&&{fixedPath:true})}
}

