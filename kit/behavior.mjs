import {validateGraph,controller,requireGraph as check} from './shared/behavior.mjs'
import {Quaternion} from 'three'
export function compileBehavior(ctx,viewer,brief,spec,take){
 const g=structuredClone(spec);g.tickHz??=60;g.states??=[];g.chains??=[]
 validateGraph(g)
 const a=viewer.artifact,d=brief.behavior.durationSec,ticks=Math.round(d*g.tickHz)
 check(a&&ticks<=36000&&Math.abs(ticks/g.tickHz-d)<1e-6&&ticks*g.outputs.length<1800000,'行为需登记部件，时长和采样数须在预算内')
 delete g.take
 if(take){
  check(take.schema==='genovate.input/1'&&take.seed===brief.seed&&take.clip===viewer.defaultClip&&take.tickHz===g.tickHz&&take.events?.length>0&&take.events.length<=4096&&!take.truncated,'输入记录与作品不符或不完整')
  g.take={byTick:{}}
  let last=-1
  for(const e of take.events){
   check(g.inputs.some(n=>n.id===e.channel)&&Number.isInteger(e.tick)&&e.tick>=last&&e.tick<ticks&&(!e.release||e.release===true),'录制超出片段或顺序无效')
   last=e.tick;(g.take.byTick[e.tick]??=[]).push(e)
  }
 }
 const bindings=new Map()
 const part=id=>{const p=a.parts.find(x=>x.id===id);check(p,'找不到控制部件 '+id);return p}
 function bind(id,prop){
  const p=part(id),obj=ctx.parts.get(p.node),[kind,axis]=prop.split('.')
  const path=({rotation:'quaternion',morph:'morphTargetInfluences'})[kind]??kind,key=p.node+'.'+path
  if(kind==='light'){check(obj.material?.emissive,'亮度需要独立的发光网格');return {node:p.node}}
  const index=kind==='morph'?Number(axis):'xyz'.indexOf(axis)
  const base=kind==='morph'?obj.morphTargetInfluences?.slice():obj[path]?.toArray()
  check(base&&index>=0&&index<base.length,'无效属性或形变权重 '+key)
  check(!ctx.channels.some(x=>x.obj===obj&&x.path===path),'现有轨道已写入 '+key,'CONTROL_CONFLICT')
  bindings.set(key,{key,node:p.node,path,base})
  const j=p.joint,limits=((kind==='rotation'&&j?.type==='revolute')||(kind==='position'&&j?.type==='prismatic')||(kind==='morph'&&j?.type==='morph'))?j.limits:undefined
  if(limits&&j.axis)check(Math.abs(j.axis[index])/Math.hypot(...j.axis)>.999,'输出与关节轴不一致 '+id)
  return {node:p.node,key,axis:index,limits}
 }
 for(const o of g.outputs)Object.assign(o,bind(o.part,o.property))
 for(const c of g.chains){
  let x=0;c.rest=[[0,0]]
  c.bound=c.joints.map((id,i)=>{
   const b=bind(id,'rotation.z'),obj=ctx.parts.get(b.node)
   if(!i)check(obj.position.length()<1e-6,'IK 根关节需要零位原点，请另建父组作为基座')
   if(i)check(obj.parent.name===c.boundNodes[i-1]&&Math.abs(obj.position.x-c.lengths[i-1])<1e-5&&Math.hypot(obj.position.y,obj.position.z)<1e-6,'IK 需要沿局部 X 轴的串联关节')
   else c.boundNodes=[]
   check(obj.quaternion.angleTo(new Quaternion())<1e-5,'IK 需要零位关节')
   c.boundNodes.push(b.node);x+=c.lengths[i];c.rest.push([x,0]);return b
  })
 }
 g.bindings=[...bindings.values()]
 g.clip=viewer.defaultClip
 const action=viewer.actions.find(x=>x.clip===g.clip)
 check(action,'缺少主动作')
 const control=action.control??={}
 control.loop??=false
 const sim=controller(g),frames=[],samples=[],events=[]
 for(let i=0;i<=ticks;i++){
  if(i)sim.step()
  const pose=sim.pose(),t=i/g.tickHz
  frames.push(pose.groups)
  for(const e of g.events??[]){
   check(e.text&&e.part&&part(e.part)&&Object.hasOwn(sim.state.v,e.signal)&&Number.isFinite(e.threshold),'行为事件缺少来源')
   const x=sim.state.v[e.signal],last=samples.at(-1)?.values[e.signal]
   if(i&&(e.down?last>e.threshold&&x<=e.threshold:last<e.threshold&&x>=e.threshold))events.push({...e,source:'solver',tSec:t,value:x})
  }
  samples.push({t,values:{...sim.state.v},residual:{...sim.state.residual}})
 }
 for(const b of g.bindings){
  ctx.key(ctx.parts.get(b.node),b.path,t=>{
   const f=Math.min(ticks,t*g.tickHz),i=Math.floor(f),v=frames[i][b.key],u=frames[Math.min(i+1,ticks)][b.key]
   return b.path==='quaternion'?new Quaternion().fromArray(v).slerp(new Quaternion().fromArray(u),f-i).toArray():v.map((x,j)=>x+(u[j]-x)*(f-i))
  })
 }
 for(const h of a.handles)if(h.input)check(g.inputs.some(n=>n.id===h.input)&&(!h.inputY||g.inputs.some(n=>n.id===h.inputY)),'未绑定输入 '+h.input)
 viewer.behavior=g;viewer.behaviorEvents=events
 ctx.behaviorReport={schema:'genovate.recording/1',clip:g.clip,seed:brief.seed,tickHz:g.tickHz,loop:control.loop,inputs:g.inputs,events,samples,take}
}
