import {Vector3 as V,Quaternion as Q} from 'three'
const z=new V(0,0,1),xAxis=new V(1,0,0)
export function stroke(m,turns){
 const angle=turns*Math.PI*2,y=m.r*Math.sin(angle),x=m.x+m.r*Math.cos(angle)
 const l=Math.sqrt(m.length*m.length-y*y),travel=x+l-(m.x+m.length)
 return {angle,pin:[x,m.y+y,m.depth],rod:-Math.atan2(y,l),shoe:[x+l,m.y,m.guide],travel}
}
// A rack is rigid with the slide. Pinion rotation follows pitch-line travel,
// with optional opposed pickups. All local mechanisms live in one assembly frame.
export function transmission(m,turns,put){
 const a=stroke(m,turns)
 put(m.wheel,'quaternion',new Q().setFromAxisAngle(z,a.angle).toArray())
 put(m.rod,'position',a.pin)
 put(m.rod,'quaternion',new Q().setFromAxisAngle(z,a.rod).toArray())
 put(m.shoe,'position',a.shoe)
 for(const p of m.pinions??[]){
  const q=new Q().setFromAxisAngle(z,(p.zero??0)+(p.sign??1)*a.travel/p.radius)
  put(p.node,'quaternion',q.toArray())
  for(const cable of p.lines??[]){
   const target=new V(...p.center).add(new V(...cable.pickup).applyQuaternion(q))
   routeCable(cable,target,put)
  }
 }
}
export function links(m){
 return [m.wheel,m.rod,m.shoe,...(m.pinions??[]).flatMap(p=>[p.node,...(p.lines??[]).flatMap(c=>c.segments)])]
}

// Rigid pushrod under a two-stage wrist. In the stationary XZ plane the crank
// pin lies on two circles. Choose the assembly branch containing the rest pose.
export function wristPose({span,radius,offset,length},angle){
 const x=span*Math.sin(angle),z=span*Math.cos(angle)
 const d=Math.hypot(x+offset,z)
 const k=(radius**2+d*d-length**2)/(2*radius*d)
 if(!Number.isFinite(k)||Math.abs(k)>1+1e-7)throw Object.assign(Error('连杆超出工作区'),{code:'CONTACT_RANGE'})
 const raw=Math.atan2(-offset-x,-z)+Math.acos(Math.max(-1,Math.min(1,k)))+Math.PI/2
 const absolute=Math.atan2(Math.sin(raw),Math.cos(raw))
 const pin=[x-radius*Math.cos(absolute),z+radius*Math.sin(absolute)]
 return {absolute,elbow:absolute-angle,bar:Math.atan2(pin[0]+offset,pin[1]),pin}
}
export function wristInput(link,sweep,elbow){
 // Only invert along the monotonically reachable branch closest to home.
 let lo=0,hi=1
 const end=wristPose(link,sweep).elbow
 if(!Number.isFinite(elbow)||!end)return 0
 for(let i=0;i<24;i++){
  const mid=(lo+hi)/2
  if(wristPose(link,mid*sweep).elbow/end<elbow/end)lo=mid
  else hi=mid
 }
 return (lo+hi)/2
}

export function routeCable(cable,target,put){
   const start=new V(...cable.fixed),axis=target.clone().sub(start),d=axis.length()
   const slack=Math.max(0,(cable.length-d)*.5),n=cable.segments.length
   if(!n||!(cable.length>=d-1e-6))throw Error('护套余量不足 '+cable.segments[0])
   const control=start.clone().lerp(target,.5).addScaledVector(new V(...cable.sag),Math.sqrt(Math.max(0,slack*(slack+d)))*1.59)
   let prev=start
   for(const [i,id] of cable.segments.entries()){
    const u=(i+1)/n
    const next=start.clone().multiplyScalar((1-u)**2).addScaledVector(control,2*u*(1-u)).addScaledVector(target,u*u)
    const diff=next.clone().sub(prev)
    put(id,'position',prev.clone().lerp(next,.5).toArray())
    put(id,'scale',[diff.length()+.002,1,1])
    put(id,'quaternion',new Q().setFromUnitVectors(xAxis,diff.normalize()).toArray())
    prev=next
   }
}
