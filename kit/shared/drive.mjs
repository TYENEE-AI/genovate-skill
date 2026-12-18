// Absolute coordinates. A drive only owns its listed channels, never the clip clock.
import {Quaternion,Vector3} from 'three'
import {wristPose,routeCable} from './transmission.mjs'
import {tidalInputs,tidePose} from './tidal.mjs'
import {swimInput,swimmerPose} from './swim.mjs'
import {carrierInput,carrierPose,applyCarrierInput} from './carrier.mjs'
import {mechanismInput,fieldPose} from './field-drive.mjs'
export const tau=2*Math.PI
export const clamp01=v=>Math.max(0,Math.min(1,v))
export function shaftTime(u,edge=0){
 if(!edge)return u
 const ramp=t=>edge*(2.5*t**4-3*t**5+t**6)
 return (u<edge?ramp(u/edge):u>1-edge?1-edge-ramp((1-u)/edge):u-.5*edge)/(1-edge)
}
export function inputAtPose(rig,clip,u){
 const result={}
 for(const input of rig.inputs){
  result[input.id]=input.defaultU??0
  const stages=input.stages?.[clip]??input.stages?.default
  if(stages)continue
  if(input.cycle){
   const {open=.42,close=.58}=input.cycle
   const t=clamp01(Math.min(u/open,(1-u)/(1-close)))
   result[input.id]=t*t*(3-2*t)
  }
 }
 for(const m of rig.mechanisms){
  mechanismInput(m,result,u)
  if(m.type==='mantle')Object.assign(result,tidalInputs(m,u))
  if(m.type==='swimmer')Object.assign(result,swimInput(m,u,clip))
  if(m.type==='carrier')Object.assign(result,carrierInput(m,clip,u))
  if(m.type==='slot'){
   const {cycles,edge}=m.timing[clip]
   result[m.input]=cycles*shaftTime(u,edge)
   result[m.slider]=.5+.5*Math.sin(result[m.input]*tau)
  }
 }
 for(const n of rig.inputs){
  const stages=n.stages?.[clip]??n.stages?.default
  if(stages)Object.assign(result,driveInput(rig,result,n.id,stageValue(stages,u)))
 }
 return result
}
export function driveInput(rig,input,key,value){
 const spec=rig.inputs.find(x=>x.id===key)
 if(!spec||!Number.isFinite(value))throw Error('无效驱动 '+key)
 const next={...input,[key]:spec.periodic?value:clamp01(value)}
 for(const m of rig.mechanisms){
  if(m.type==='carrier')applyCarrierInput(m,next,input,key)
  if(m.type!=='slot')continue
  if(m.slider===key){
   // Resolve the inverse slot on the nearest continuous branch including both dead centres.
   const prior=input[m.input],a=Math.asin(2*next[key]-1)/tau
   const [x,y]=[a,.5-a].map(t=>t+Math.round(prior-t))
   next[m.input]=Math.abs(prior-x)<=Math.abs(prior-y)?x:y
  }
  next[m.slider]=.5+.5*Math.sin(next[m.input]*tau)
 }
 return next
}
export function drivePose(rig,input){
 const pose={}
 function put(id,path,v){
  const k=id+'.'+path
  if(k in pose||!v.every(Number.isFinite))throw Error('驱动输出冲突或非有限 '+k)
  pose[k]=v
 }
 const rotation=(id,angle,axis=[0,0,1])=>put(id,'quaternion',new Quaternion().setFromAxisAngle(new Vector3(...axis).normalize(),angle).toArray())
 for(const m of rig.mechanisms){
  const v=input[m.input]
  switch(m.type){
   case 'mantle':tidePose(m,input,put);break
   case 'swimmer':swimmerPose(m,input,put);break
   case 'carrier':carrierPose(m,input,put);break
   case 'slot':{
    const a=tau*v,dy=m.stroke*Math.sin(a)
    rotation(m.shaft,a)
    put(m.carriage,'position',[m.origin[0],m.origin[1]+dy,m.origin[2]])
    for(const {node,sign,arm} of m.levers)rotation(node,-sign*Math.atan2(dy,arm))
    break
   }
   case 'hinge':{
    if(m.interval&&(!(m.interval[0]>=0&&m.interval[1]<=1&&m.interval[1]>m.interval[0])||m.actuator||m.wrist||m.unit))throw Error('从动行程应在 0 到 1 内递增，只适用独立铰链')
    const fraction=m.interval?clamp01((v-m.interval[0])/(m.interval[1]-m.interval[0])):v
    const theta=m.min+(m.max-m.min)*fraction,u=m.unit
    rotation(m.node,m.wrist?wristPose(m.wrist,m.sweep*v).elbow:theta,m.axis)
    if(m.actuator){
     const a=m.actuator,n=new Vector3(...m.axis).normalize()
     const end=new Vector3(...a.pickup).applyAxisAngle(n,theta)
     const q=new Quaternion().setFromUnitVectors(new Vector3(0,0,1),end.clone().sub(new Vector3(...a.fixed)).normalize())
     put(a.rod,'position',end.toArray())
     for(const node of [a.body,a.rod])put(node,'quaternion',q.toArray())
     for(const line of [a.cable,a.supply])if(line)routeCable(line,new Vector3(...line.pickup).applyAxisAngle(n,theta),put)
    }
    if(u?.link)rotation(u.link.rod,wristPose(u.link,theta).bar,m.axis)
    const hose=u?.link?.lines
    if(hose)routeCable(hose,new Vector3(...hose.pickup).applyAxisAngle(new Vector3(...m.axis),theta),put)
    if(u?.kind==='gears')rotation(u.motor,u.ratio*theta,m.axis)
    if(u?.kind==='ram'){
     const a=new Vector3(...m.axis).normalize(),end=new Vector3(...u.eye).applyAxisAngle(a,theta)
     put(u.rod,'position',end.toArray())
     const line=end.sub(new Vector3(...u.pivot)),yaw=Math.atan2(line.x,line.z)
     for(const node of [u.body,u.rod])rotation(node,yaw,m.axis)
    }
    break
   }
   case 'slide':put(m.node,'position',m.origin.map((x,i)=>x+(m.min+(m.max-m.min)*v)*m.axis[i]));break
   default:fieldPose(m,input,put)
  }
 }
 return pose
}
// Continue from the turned shaft through a ramp, keeping unrelated phase (landing, sensor, etc).
export function phaseMatch(from,target){
 return target+Math.round(from-target)
}
export function evaluateDrive(rig,clip,u){
 return drivePose(rig,inputAtPose(rig,clip,u))
}

// Timing curves are in normalized clip time. Optional legal windows control release.
export function stageValue(stages,u){
 const hi=stages.findIndex(p=>p[0]>=u)
 if(hi<0)return stages.at(-1)[1]
 if(!hi)return stages[0][1]
 const [a,x]=stages[hi-1],[b,y]=stages[hi],f=(u-a)/(b-a)
 return x+(y-x)*f*f*(3-2*f)
}
