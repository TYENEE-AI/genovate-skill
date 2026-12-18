// MIT, Copyright (c) 2026 Apekshik Panigrahi. See THIRD_PARTY_NOTICES.md.
// Numeric port of backpacks/scripts/softlib.py and rig_parts.py to Three vectors.
// Sample both endpoints exactly; skip zero-length input segments and reject ambiguous chains.
import {Vector3 as V} from 'three'
function check(test){if(!test)throw Object.assign(Error('检查路径、截面或权重范围'),{code:'ROUTE_INVALID'})}
export function roundedProfile(w,h,segments=3,fraction=.9){
 check(w>0&&h>0&&Number.isInteger(segments)&&segments>0&&segments<=32&&fraction>0&&fraction<1)
 const r=Math.min(w,h)*fraction/2,out=[]
 for(let i=0;i<4;i++)for(let k=0;k<=segments;k++){
  const a=(i+k/segments)*Math.PI/2
  out.push([(i===0||i===3?1:-1)*(w/2-r)+r*Math.cos(a),(i<2?1:-1)*(h/2-r)+r*Math.sin(a)])
 }
 return out
}
export function resample(points,step){
 check(step>0&&points.length>=2&&points.length<=8192)
 const p=points.map(x=>new V(...x)),out=[p[0].clone()]
 let remain=step
 for(let i=1;i<p.length;i++){
  const a=p[i-1],b=p[i],length=a.distanceTo(b)
  if(!length)continue
  while(remain<length){
   check(out.length<32768)
   out.push(a.clone().lerp(b,remain/length));remain+=step
  }
  remain-=length
 }
 if(out.at(-1).distanceTo(p.at(-1))>1e-9)out.push(p.at(-1))
 check(out.length>1)
 return out.map(v=>v.toArray())
}
export function fitChain(origin,points,lengths){
 check(lengths.length&&lengths.length<=256&&lengths.every(l=>l>0&&Number.isFinite(l)))
 const dense=resample(points,Math.min(...lengths)/24).map(x=>new V(...x)),out=[new V(...origin)]
 let j=0
 for(const l of lengths){
  const p=out.at(-1)
  while(j<dense.length-1&&dense[j].distanceTo(p)<l)j++
  const d=dense[j].clone().sub(p)
  check(d.length()>1e-9)
  out.push(p.clone().addScaledVector(d.normalize(),l))
 }
 return out.map(p=>p.toArray())
}
export function chainWeights(points,falloff=.35){
 check(points.length>=2&&falloff>0&&falloff<=.5)
 const segments=points.slice(1).map((p,i)=>{
  const a=new V(...points[i]),ab=new V(...p).sub(a)
  check(ab.lengthSq()>1e-15)
  return {a,ab}
 })
 return (x,y,z)=>{
  const v=new V(x,y,z)
  let min=Infinity,index=0,u=0
  for(const [i,{a,ab}] of segments.entries()){
   const t=Math.max(0,Math.min(1,v.clone().sub(a).dot(ab)/ab.lengthSq()))
   const d=a.clone().addScaledVector(ab,t).distanceToSquared(v)
   if(d<min){min=d;index=i;u=t}
  }
  const dir=u<.5?-1:1,k=.5*(1-Math.min(u,1-u)/falloff)
  return k>0&&segments[index+dir]?[[index,1-k],[index+dir,k]]:[[index,1]]
 }
}
