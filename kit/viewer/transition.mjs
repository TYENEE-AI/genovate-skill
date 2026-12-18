import {Vector3,Quaternion} from 'three'
import {bridge} from '../shared/dynamics.mjs'
const V=Vector3,world=o=>o.getWorldPosition(new V())
// Blend from what was actually on screen, even if a third action interrupts a transition.
export function snapshot(root,contacts=[]){
 root.updateMatrixWorld(true)
 const nodes=[],chains=contacts.map(ids=>ids.map(id=>root.getObjectByName(id)))
 const feet=chains.map(c=>world(c[2]))
 root.traverse(o=>{nodes.push([o,o.position.clone(),o.quaternion.clone(),o.scale.clone(),o.morphTargetInfluences?.slice()])})
 const orient=(o,tip,target)=>{
  const a=world(o),inv=o.parent.getWorldQuaternion(new Quaternion()).invert()
  o.quaternion.premultiply(new Quaternion().setFromUnitVectors(world(tip).sub(a).normalize().applyQuaternion(inv),target.clone().sub(a).normalize().applyQuaternion(inv)))
 }
 return f=>{
  const targets=chains.map((c,i)=>feet[i].clone().lerp(world(c[2]),f))
  for(const [o,p,q,s,w] of nodes){
   o.position.lerp(p,1-f);o.scale.lerp(s,1-f);o.quaternion.slerp(q,1-f)
   if(w)w.forEach((v,i)=>o.morphTargetInfluences[i]=v*(1-f)+o.morphTargetInfluences[i]*f)
  }
  chains.forEach(([a,b,end],i)=>{
   const A=world(a),B=world(b),C=world(end),F=targets[i],d=F.distanceTo(A)
   const u=F.clone().sub(A).normalize(),v=B.clone().sub(A)
   v.addScaledVector(u,-v.dot(u)).normalize()
   if(d<1e-7||v.lengthSq()<.5)return
   const {point:[x,y]}=bridge([0,0],A.distanceTo(B),[d,0],B.distanceTo(C))
   const q=end.getWorldQuaternion(new Quaternion())
   orient(a,b,A.clone().addScaledVector(u,x).addScaledVector(v,y));orient(b,end,F)
   end.quaternion.copy(b.getWorldQuaternion(new Quaternion()).invert().multiply(q))
  })
  root.updateMatrixWorld(true)
 }
}