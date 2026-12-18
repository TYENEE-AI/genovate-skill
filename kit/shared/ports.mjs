// Normalized inputs retain their meaning across compatible axis and travel changes.
import {Vector3} from 'three'
export function describePorts(cfg){
 const rig=cfg.behavior.drive,t=cfg.sceneTask
 return rig.inputs.map(n=>{
  const m=rig.mechanisms.find(x=>x.input===n.id),a=[...t.fins,...t.shades,...t.sensors,...(t.envelope??[])].find(x=>x.input===n.id)
  const instance=a?.node??m?.node??n.id
  const role=a?.role??cfg.artifact?.parts.find(p=>p.node===instance)?.role??n.label
  return {channel:n.id,instance,role,kind:n.periodic?'phase':m?.type??'scalar',axis:m?.axis,range:[m?.min??0,m?.max??1],zero:n.zero??0}
 })
}
export function rebind(from,to,x){
 if(!to||!from||from.role!==to.role||from.kind!==to.kind||!Number.isFinite(x))return null
 const span=a=>a.range[1]-a.range[0]
 if(![...from.range,...to.range,from.zero??0,to.zero??0].every(Number.isFinite)||!span(from)||!span(to))return null
 let dot=1
 if(from.axis||to.axis){
  if(!from.axis||!to.axis)return null
  dot=new Vector3(...from.axis).normalize().dot(new Vector3(...to.axis).normalize())
  if(!Number.isFinite(dot)||Math.abs(dot)<.999)return null
 }
 const rev=dot*span(from)*span(to)<0
 if(from.kind==='phase')return (rev?-1:1)*(x-(from.zero??0))+(to.zero??0)
 if(x<0||x>1)return null
 return rev?1-x:x
}
