import {Vector3 as V,Matrix3} from 'three'
// Staged release (Teardown) with additive, reversible offsets (machine-skill).
export function phase(u,[a,b]){
 const t=Math.max(0,Math.min(1,(u-a)/(b-a)))
 return t*t*t*(10+t*(6*t-15))
}
export function offset(g,u){
 const t=phase(u,g.phase),d=new V(...g.delta)
 if(!g.via)return d.multiplyScalar(t)
 const v=new V(...g.via)
 if(g.lift){
  const p=(u-g.phase[0])/(g.phase[1]-g.phase[0])
  return p<.26?v.multiplyScalar(phase(p,[0,.26])):v.lerp(d,phase(p,[.26,.66]))
 }
 return t<.45?v.multiplyScalar(t/.45):v.lerp(d,(t-.45)/.55)
}
export function separation(root,parts,plan){
 const lookup=new Map(),byNode=new Map(),entries=[],saved=new Map()
 for(const g of plan.groups)for(const id of g.parts)lookup.set(id,g)
 const P=new Map(parts.map(p=>[p.node,p]))
 root.traverse(o=>{
  const p=P.get(o.name),g=lookup.get(p?.id)
  if(!g)return
  let prev=o.parent
  while(prev&&!byNode.has(prev))prev=prev.parent
  const entry={p,g,o,prev:byNode.get(prev),delta:new V(...g.delta),offset:new V()}
  entries.push(entry);byNode.set(o,entry)
 })
 function restore(){
  if(!saved.size)return
  for(const [o,v] of saved)o.position.copy(v)
  saved.clear();root.updateMatrixWorld(true)
 }
 function apply(u){
  restore()
  if(!u)return
  root.updateMatrixWorld(true)
  for(const e of entries){
   e.offset.copy(offset(e.g,u))
   const v=e.offset.clone()
   if(e.prev)v.sub(e.prev.offset)
   if(v.lengthSq()<1e-20)continue
   const o=e.o
   saved.set(o,o.position.clone())
   if(o.parent)v.applyMatrix3(new Matrix3().setFromMatrix4(o.parent.matrixWorld).invert())
   o.position.add(v)
  }
  root.updateMatrixWorld(true)
 }
 return {entries,apply,restore,reason:plan.reason}
}
