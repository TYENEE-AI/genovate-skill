import {scanAction} from './scan-action.mjs'
import {inputAtPose,drivePose} from '../shared/drive.mjs'
// Probe only the pairs at moving interfaces supplied by the assembly builder.
// Inspect contact growth in both directions, refining just the worst interval.
export function localStroke(ctx,viewer,list){
 const rig=viewer.behavior.drive,clip=viewer.defaultClip
 const pairs=list.map(names=>names.map(id=>ctx.parts.get(id)))
 if(pairs.some(p=>p.length!==2||p.some(o=>!o?.isMesh)))throw Error('行程检查需要一对网格名')
 const saved=new Map()
 function sample(u){
  const pose=drivePose(rig,inputAtPose(rig,clip,u))
  for(const [key,value] of Object.entries(pose)){
   const [id,k]=key.split('.'),node=ctx.parts.get(id),attr=node[k]
   if(!attr?.fromArray)continue
   if(!saved.has(attr))saved.set(attr,attr.clone())
   attr.fromArray(value)
  }
 }
 try{
  const sweep=scanAction(pairs,(_,t)=>sample(t),25)
  const top=sweep.clashes.sort((a,b)=>b.peak-a.peak)[0]
  if(top){
   const detailed=scanAction([top.parts.map(k=>ctx.parts.get(k))],(i,t)=>sample(i?Math.max(0,Math.min(1,(top.worst+2*t-1)/24)):0),17)
   throw Object.assign(Error('活动件干涉 '+top.parts.join(' / ')+'，相位约 '+(top.worst/24).toFixed(2)),{code:'MOTION_CLEARANCE',detail:{sweep,detailed}})
  }
  return sweep
 }finally{for(const [k,v] of saved)k.copy(v);ctx.root.updateMatrixWorld(true)}
}
