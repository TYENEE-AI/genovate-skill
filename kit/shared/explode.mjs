import {Vector3,Box3,Matrix3} from 'three'
const V=Vector3
const dirs=[[1,.4,.3],[.5,1,-.2],[.8,.55,-1],[-.8,.25,1]]
export function explodePlan(root,parts,span,axis=[.3,.2,1]){
 root.updateMatrixWorld(true)
 const center=new Box3().setFromObject(root).getCenter(new V())
 const face=new V(...axis).normalize(),project=p=>p.clone().addScaledVector(face,-p.dot(face))
 const entries=[],byNode=new Map(),saved=new Map()
 let skin=false
 root.traverse(o=>{if(o.isSkinnedMesh)skin=true})
 if(skin||parts.length<2||parts.length>192)return {apply(){},restore(){},entries,reason:skin?'跨组蒙皮只支持隔离':'没有可用的拆解分组'}
 const ids=new Map(parts.map(x=>[x.node,x]))
 root.traverse(o=>{
  const p=ids.get(o.name);if(!p)return
  let parent=o.parent
  while(parent&&!byNode.has(parent))parent=parent.parent
  const prev=byNode.get(parent),pos=new Box3().setFromObject(o).getCenter(new V())
  const ent={p,o,prev,pos,order:p.inspect?.order??0}
  entries.push(ent);byNode.set(o,ent)
 })
 const max=Math.max(...entries.map(e=>e.order))
 let best=Infinity
 for(const [index,scale] of dirs.entries()){
  const movement=new Map()
  for(const e of entries){
   const {p,pos,prev}=e,k=entries.indexOf(e),a=k*2.39996
   let dir=pos.clone().sub(prev?.pos??center)
   if(dir.length()<span*.026)dir=new V(...(p.joint?.axis??[Math.cos(a),Math.sin(a),.36]))
   dir.normalize().multiply(new V(...scale)).normalize().multiplyScalar(span*.19)
   if(p.inspect?.explode)dir=new V(...p.inspect.explode)
   else if(prev&&(!p.inspect?.independent||prev.p.layer===p.layer))dir=movement.get(prev).clone()
   else if(e.o.name==='body'||p.role==='hub')dir.set(0,0,0)
   movement.set(e,dir)
  }
  let cost=0
  for(const u of [.25,.5,.75,1,.6]){
   const points=entries.map(e=>project(e.pos.clone().sub(center).addScaledVector(movement.get(e),u)))
   points.forEach((p,i)=>{
    cost+=Math.max(0,p.length()/span-.58)*10+movement.get(entries[i]).length()/span*.03
    for(let j=0;j<i;j++)if(!movement.get(entries[j]).equals(movement.get(entries[i])))cost+=Math.max(0,.095-p.distanceTo(points[j])/span)
   })
  }
  if(cost<best){best=cost;for(const e of entries)e.delta=movement.get(e)}
 }
 function restore(){
  if(!saved.size)return
  for(const [obj,pos] of saved)obj.position.copy(pos)
  saved.clear();root.updateMatrixWorld(true)
 }
 function apply(u){
  restore();if(!u)return
  for(const e of entries){
   const t=Math.max(0,Math.min(1,max?u*1.45-.45*e.order/max:u))
   e.offset=e.delta.clone().multiplyScalar(t*t*(3-2*t))
   if(e.prev&&e.delta.equals(e.prev.delta))e.offset.copy(e.prev.offset)
   const w=e.offset.clone().sub(e.prev?.offset??new V())
   if(w.lengthSq()<1e-15)continue
   saved.set(e.o,e.o.position.clone())
   if(e.o.parent)w.applyMatrix3(new Matrix3().setFromMatrix4(e.o.parent.matrixWorld).invert())
   e.o.position.add(w)
  }
  root.updateMatrixWorld(true)
 }
 return {entries,apply,restore,cost:best}
}
