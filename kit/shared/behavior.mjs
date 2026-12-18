import {runoff} from './runoff.mjs'
import {Quaternion,Vector3} from 'three'
import {clamp,approach,lerp,table,rk4} from '../vendor/machine-skill/math.mjs'
import {dynamical} from './dynamics.mjs'
import {twoLink,reach} from './constraints.mjs'
const tau=2*Math.PI
export const requireGraph=(ok,text,code='BEHAVIOR_INVALID')=>{if(!ok)throw Object.assign(Error(text),{code,exit:4})}
const test=requireGraph,finite=Number.isFinite,unit=x=>finite(x)&&x>=0&&x<=1
export function validateGraph(g){
 test(g?.schema==='genovate.behavior/1'&&[30,60,120].includes(g.tickHz)&&g.inputs?.length>0&&g.inputs.length<=16&&g.states?.length<=128&&g.outputs?.length>0&&g.outputs.length<=256,'检查控制图版本、步长和规模')
 const ids=new Set(),valid=k=>typeof k==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,55}$/.test(k)&&!(k in Object.prototype)
 for(const n of [...g.inputs,...g.states]){
  test(valid(n.id)&&!ids.has(n.id),'信号名无效或重复 '+n.id);ids.add(n.id)
  for(const key of ['riseSec','fallSec','smoothSec','delaySec','returnSec','periodSec','timeoutSec','coupling','phase','initial','low','high','weight','gain','bias'])if(n[key]!=null)test(finite(n[key])&&Math.abs(n[key])<=1e4&&(!key.endsWith('Sec')||n[key]>=0),'无效参数 '+key)
 }
 const seen=new Set()
 for(const n of g.inputs){
  test(unit(n.defaultU)&&['manual','host','oscillator'].includes(n.source??'manual')&&(n.source!=='oscillator'||n.periodSec>=.05),'无效输入 '+n.id)
  if(n.track)test(n.track.length>1&&n.track.length<=4096&&n.track.every(([t,u],i,a)=>finite(t)&&unit(u)&&(i?t>a[i-1][0]:t===0&&u===n.defaultU)),'输入曲线需从默认值开始且时间递增')
  seen.add(n.id)
 }
 for(const n of g.states){
  test(['lag','gate','delay','oscillator','mix','wave','fsm','map','bridge','strand','release','response'].includes(n.op),'未知状态 '+n.op)
  if(n.op==='response')test(unit(n.start??0)&&n.rise>0&&n.fall>0&&unit(n.hold??0)&&unit(n.echo??0)&&n.period==null&&(n.start??0)+n.rise+(n.hold??0)+n.fall<=1+1e-9,'响应段须落在输入行程内')
  if(['oscillator','wave'].includes(n.op))test(n.periodSec>=.05&&(!n.with||ids.has(n.with)),'周期或耦合无效')
  else test(ids.has(n.from)&&(n.previous||seen.has(n.from)),'缺失输入或无延迟循环 '+n.id)
  if(n.op==='release')test(unit(n.distance)&&(n.softness??.2)>0,'检查释放边界')
  if(n.op==='bridge'||n.op==='strand'){
   const d=n.op==='bridge'?2:3,vec=v=>v?.length===d&&v.every(finite)
   test(vec(n.origin)&&vec(n.travel)&&(d===3||vec(n.target))&&Number.isInteger(n.axis)&&n.axis>=0&&n.axis<d&&n.bounds?.length===2&&n.bounds.every(finite)&&n.bounds[0]!==n.bounds[1]&&n.lengths?.length>=1&&n.lengths.length<=24&&(d===3||n.lengths.length===2)&&n.lengths.every(v=>finite(v)&&v>0)&&(!n.force||vec(n.force))&&unit(n.drag??.09)&&Number.isInteger(n.iterations??12)&&(n.iterations??12)>0&&(n.iterations??12)<=32,'检查联动杆长、输入轴和解算上限')
  }
  if(n.op==='mix')test(seen.has(n.with)&&unit(n.weight),'混合不合法')
  if(n.op==='gate'||n.op==='fsm')test(unit(n.low)&&unit(n.high)&&n.low<n.high,'回差区间无效')
  if(n.op==='delay')test(n.delaySec>0&&n.delaySec<=10,'延迟需在 0–10 秒之间')
  if(n.from)test(ids.has(n.from),'未知状态来源')
  if(n.initial!=null)test(unit(n.initial),'初始状态越界')
  seen.add(n.id)
 }
 const keys=new Map()
 for(const o of g.outputs){
  test(ids.has(o.from)&&o.range?.length===2&&o.range.every(finite)&&/^(position\.[xyz]|scale\.[xyz]|rotation\.[xyz]|morph\.\d+|light)$/.test(o.property),'输出无效 '+o.property)
  const key=o.part+'.'+o.property,prev=keys.get(key)
  if(o.samples)test(o.samples.length>=2&&o.samples.length<=128&&o.samples.every(finite)&&o.samples[0]===o.range[0]&&o.samples.at(-1)===o.range[1],'采样轨道与端点不符')
  if(o.combine)test(['add','blend','exclusive'].includes(o.combine),'未知混合方式')
  if(o.combine==='blend')test(o.weight>0&&finite(o.weight),'需要正混合权重')
  if(o.combine==='exclusive')test(ids.has(o.when),'需要互斥选择信号')
  test(!prev||o.combine&&o.combine===prev.combine,'未声明输出冲突 '+key,'CONTROL_CONFLICT')
  keys.set(key,o)
 }
 for(const c of g.chains??[]){
  test(g.inputs.some(n=>n.id===c.x)&&g.inputs.some(n=>n.id===c.y)&&c.x!==c.y&&c.joints?.length>=2&&c.joints.length<=24&&c.lengths?.length===c.joints.length&&c.lengths.every(v=>finite(v)&&v>1e-4)&&[c.xRange,c.yRange].every(a=>a?.length===2&&a.every(finite)&&a[0]!==a[1]),'检查 IK 目标和关节')
  for(const id of c.joints){test(!keys.has(id+'.rotation.z'),'IK 与旋转输出重叠','CONTROL_CONFLICT');keys.set(id+'.rotation.z',c)}
 }
 return g
}
export function controller(g,checkpoint){
 const dt=1/g.tickHz,tables=new Map(g.inputs.filter(n=>n.track).map(n=>[n.id,[n.track.map(x=>x[0]),n.track.map(x=>x[1])]]))
 let s=checkpoint?structuredClone(checkpoint):{tick:0,v:{},manual:{},phase:{},queue:{},seq:{},residual:{},chain:{}}
 const nodes=new Map(g.inputs.map(n=>[n.id,n]))
 function send(e){
  const n=nodes.get(e?.channel),prior=s.seq[e?.channel]
  if(!n||!Number.isSafeInteger(e.seq)||e.seq<0||!finite(e.tSec)||!finite(e.u)||Math.abs(e.tSec-s.tick*dt)>.5||prior&&(e.seq<=prior.seq||e.tSec<prior.tSec))return false
  if(!Object.keys(s.seq).length)for(const other of g.inputs){
   if((other.source??'manual')==='manual'&&!other.continue)s.manual[other.id]={u:s.v[other.id],time:s.tick*dt}
  }
  s.seq[n.id]={seq:e.seq,tSec:e.tSec}
  s.manual[n.id]={u:clamp(e.u),time:s.tick*dt}
  return true
 }
 function step(init=false){
  for(const e of init?[]:g.take?.byTick?.[s.tick]??[]){
   if(e.release)delete s.manual[e.channel]
   else test(send(e),'录制输入与当前时钟不兼容')
  }
  const t=(init?0:++s.tick)*dt,old=s.v,v=s.v={...old},ph={...s.phase}
  for(const n of g.inputs){
   const a=tables.get(n.id),m=s.manual[n.id]
   let u=a?table(...a,t):n.source==='oscillator'?clamp(n.defaultU+.5*Math.sin(t*tau/n.periodSec)):n.defaultU
   if(m)u=n.timeoutSec!=null&&t-m.time>n.timeoutSec?approach(old[n.id],n.defaultU,n.returnSec??.4,dt):m.u
   v[n.id]=init?u:approach(old[n.id],u,n.smoothSec??0,dt)
  }
  for(const n of g.states){
   const k=n.id,x=(n.previous?old:v)[n.from]??0,y=old[k]??n.initial??x
   if(['bridge','strand','release','response'].includes(n.op))v[k]=dynamical(n,s,x,dt)
   if(n.op==='lag')v[k]=init?y:approach(y,x,(x>y?n.riseSec:n.fallSec)??.3,dt)
   if(n.op==='mix')v[k]=lerp(x,v[n.with],n.weight)
   if(n.op==='map')v[k]=clamp(x*(n.gain??1)+(n.bias??0))
   if(n.op==='gate'||n.op==='fsm')v[k]=x>=n.high?1:x<=n.low?0:old[k]??n.initial??0
   if(n.op==='delay'){
    const q=s.queue[k]??=Array(Math.max(1,Math.round(n.delaySec/dt))).fill(y)
    v[k]=q[0];if(!init){q.shift();q.push(x)}
   }
   if(n.op==='wave'||n.op==='oscillator'){
    const base=ph[k]??(n.phase??0)*tau,w=tau/n.periodSec
    const other=ph[n.with]??0
    const phase=init?base:rk4((t,[p])=>[w+(n.coupling??0)*Math.sin(other-p)],t,[base],dt)[0]
    s.phase[k]=phase%tau;v[k]=(.5-.5*Math.cos(phase))*(n.from?x:1)
   }
   test(finite(v[k]),'状态非有限 '+k)
  }
  return s
 }
 if(!checkpoint)step(true)
 function pose(){
  const groups={},values={},lights={}
  for(const b of g.bindings)groups[b.key]=b.base.slice()
  for(const o of g.outputs){
   if(o.combine==='exclusive'&&s.v[o.when]<.5)continue
   const key=o.part+'.'+o.property
   const item=values[key]??={o,sum:0,weight:0}
   test(!item.weight||o.combine!=='exclusive','互斥信号同时激活','CONTROL_CONFLICT')
   const w=o.combine==='blend'?o.weight:1
   const pts=o.samples??o.range,x=clamp(s.v[o.from])*(pts.length-1),i=Math.min(pts.length-2,Math.floor(x))
   item.sum+=(o.samples?lerp(pts[i],pts[i+1],x-i):lerp(...o.range,s.v[o.from]))*w;item.weight+=w
  }
  const rotate=(b,axis,value)=>{
   const q=new Quaternion().fromArray(groups[b.key]),u=new Vector3().setComponent(axis,1)
   groups[b.key]=q.multiply(new Quaternion().setFromAxisAngle(u,value)).normalize().toArray()
  }
  for(const {o,sum,weight} of Object.values(values)){
   let x=o.combine==='blend'?sum/weight:sum
   if(o.limits)x=clamp(x,...o.limits)
   if(o.property==='light')lights[o.node]=Math.max(0,x)
   else if(o.property.startsWith('rotation'))rotate(o,o.axis,x)
   else groups[o.key][o.axis]=o.property.startsWith('morph')?clamp(x):x
  }
  for(const c of g.chains??[]){
   const x=lerp(...c.xRange,s.v[c.x]),y=lerp(...c.yRange,s.v[c.y]),a=c.lengths
   let angles
   if(a.length===2){
    const r=twoLink(x,y,...a,c.bend)
    angles=[r.base,r.elbow];s.residual[c.joints[0]]=r.residual
   }else{
    const r=reach(c.rest,[x,y],a),p=r.points
    let prev=0
    angles=a.map((l,i)=>{const d=Math.atan2(p[i+1][1]-p[i][1],p[i+1][0]-p[i][0]),v=d-prev;prev=d;return Math.atan2(Math.sin(v),Math.cos(v))})
    s.residual[c.joints[0]]=r.residual
   }
   let ax=0,ay=0,az=0
   angles.forEach((angle,i)=>{const b=c.bound[i],u=b.limits?clamp(angle,...b.limits):angle;rotate(b,2,u);az+=u;ax+=Math.cos(az)*a[i];ay+=Math.sin(az)*a[i]})
   s.residual[c.joints[0]]=Math.hypot(ax-x,ay-y)
  }
  const drainage=g.runoff&&runoff(g.runoff,s.v,groups)
  return {groups,lights,drainage}
 }
 return {step:()=>step(),send,pose,snapshot:()=>structuredClone(s),get state(){return s},release:id=>delete s.manual[id]}
}
export function replay(g){
 const sim=controller(g),points=new Map([[0,sim.snapshot()]])
 let high=0
 return time=>{
  const tick=Math.max(0,Math.round(time*g.tickHz)),start=Math.min(high,Math.floor(tick/60)*60)
  const c=controller(g,points.get(start))
  test(tick<=36000,'重放时长超限')
  while(c.state.tick<tick){c.step();if(c.state.tick%60===0&&c.state.tick>high){high=c.state.tick;points.set(high,c.snapshot())}}
  return c
 }
}

export function poseAt(g,at,t){
 const tick=t*g.tickHz,lo=Math.floor(tick),f=tick-lo,c=at(lo/g.tickHz),p=c.pose()
 if(f<1e-9)return p
 c.step()
 const next=c.pose()
 for(const {key,path} of g.bindings){
  const a=p.groups[key],b=next.groups[key]
  p.groups[key]=path==='quaternion'?new Quaternion().fromArray(a).slerp(new Quaternion().fromArray(b),f).toArray():a.map((x,i)=>lerp(x,b[i],f))
 }
 for(const k in p.lights)p.lights[k]=lerp(p.lights[k],next.lights[k],f)
 return p
}
