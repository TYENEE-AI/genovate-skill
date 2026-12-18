import {Vector3 as V} from 'three'
// fitActuator rejects moment reversals, so a bounded inverse exists on the full interval.
export function actuatorLength(m,u){
 const {fixed,pickup}=m.actuator
 return new V(...pickup).applyAxisAngle(new V(...m.axis).normalize(),m.min+(m.max-m.min)*u).distanceTo(new V(...fixed))
}
export function actuatorInput(m,length){
 let a=0,b=1
 const increasing=actuatorLength(m,b)>actuatorLength(m,a)
 for(let i=0;i<32;i++){
  const c=(a+b)*.5
  if((actuatorLength(m,c)<length)===increasing)a=c
  else b=c
 }
 return (a+b)*.5
}
