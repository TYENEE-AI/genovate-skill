import {Vector3,Quaternion} from 'three'
import {limb,step} from './gait.mjs'
const tau=Math.PI*2,up=new Vector3(0,1,0)
const check=(v,message)=>{if(!v)throw Object.assign(Error(message),{code:'MOTION_UNREACHABLE'})}
export const ease=x=>(x=Math.max(0,Math.min(1,x)),x*x*x*(10+x*(6*x-15)))
export function pulse(u,on,peak,hold,end){
 check(on<peak&&peak<=hold&&hold<end,'响应事件需要上升、保持和恢复时间')
 return ease((u-on)/(peak-on))*(1-ease((u-hold)/(end-hold)))
}
// Finite periodic filter with a differentiable start. Random access and reverse playback
// give the same pose. Units are normalized cycles.
export function follow(fn,lag=.03,width=.06){
 check(lag>=0&&width>=0,'跟随延迟不能为负')
 return u=>[1,4,6,4,1].reduce((s,w,i)=>s+w*fn(((u-lag-width*i/4)%1+1)%1),0)/16
}
export function linkage(a,b,axis=up){
 const delta=new Vector3(...b).sub(new Vector3(...a)),length=delta.length()
 check(length>1e-6,'执行件两端重合')
 return {position:a,rotation:new Quaternion().setFromUnitVectors(axis,delta.normalize()).toArray(),length}
}
// Weighted support centroid is an artistic proxy, not a force solver.
// Use the same displacement for every hip and solve the foot AGAIN in the translated frame.
export function walker(legs,{stride=.8,height=.24,duty=.65,cycles=2,sway=.09,bob=.065}={}){
 check(legs.length>=2&&Number.isInteger(cycles)&&cycles>=1,'需要成组的支撑和整数步态循环')
 return u=>{
  const sample=legs.map(l=>step(u*cycles,{phase:l.phase,duty,stride,height}))
  const weights=legs.map((l,i)=>{
   const p=(u*cycles+l.phase)%1
   return p<duty?Math.sin(Math.PI*p/duty)**2*(l.weight??1):0
  })
  const sum=weights.reduce((a,b)=>a+b)
  check(sum>1e-8,'当前步态缺少有效支撑，请错开相位')
  const center=k=>legs.reduce((s,l,i)=>s+l.foot[k]*weights[i]/sum,0)
  const shift=[sway*center(0),bob*Math.cos(tau*cycles*2*u),.42*sway*center(2)]
  const joints=legs.map((l,i)=>{
   const s=sample[i],foot=[l.foot[0],l.foot[1]+s.lift,l.foot[2]+s.z]
   const target=foot.map((x,k)=>x-l.hip[k]-shift[k])
   return {...limb(target,l.lengths,l.bend??1,l.limits),foot,stance:s.stance}
  })
  return {shift,joints}
 }
}
// All tracks consume the same per-time sample, even if the exporter evaluates one channel at a time.
export function bind(c,solver,register){
 const frames=new Map()
 const add=(node,path,read)=>c.key(node,path,(time,u)=>{
  if(!frames.has(u))frames.set(u,solver(u,time))
  return read(frames.get(u),u)
 })
 register(add)
}
export function bindMap(c,spec){
 check(spec.schema==='genovate.motion-map/1','请检查响应图版本')
 const curves=new Map()
 for(const item of spec.drivers){
  const {id,from,window,part,path='quaternion',axis='x',amplitude=1,rest=0}=item
  const parent=curves.get(from)
  check(!curves.has(id)&&(from?parent:window?.length===4),'响应源缺失、顺序不正确或重复 '+id)
  const curve=from?follow(parent,item.lag,item.width):u=>pulse(u,...window)
  curves.set(id,curve)
  if(!part)continue
  const o=c.parts.get(part),j=['x','y','z'].indexOf(axis)
  check(o&&j>=0&&['position','quaternion','scale'].includes(path),'未知响应目标 '+id)
  const base=o[path].clone(),axisV=new Vector3().setComponent(j,1)
  c.key(o,path,(_,u)=>{
   const value=rest+curve(u)*amplitude
   if(path==='quaternion')return base.clone().multiply(new Quaternion().setFromAxisAngle(axisV,value)).toArray()
   return base.clone().setComponent(j,base.getComponent(j)+value).toArray()
  })
 }
}