import {Box3,Vector3} from 'three'
import {fail} from '../contracts.mjs'
export const conflict=(id,msg,data)=>fail('INSPECT_CONFLICT','global',id,msg,data)
const V=Vector3
// A display group owns transforms, not copies of geometry. A child owner overrides its ancestor.
export function owners(root,artifact,spec){
 const parts=new Map(artifact.parts.map(p=>[p.id,p]))
 const edges=artifact.edges??[]
 const source=spec.groups??artifact.parts.map(p=>({id:p.id,parts:[p.id],label:p.inspect?.label??p.role,role:p.layer,axis:p.detachAxis}))
 const ref=spec.reference??source.find(g=>g.fixed)?.id??source.find(g=>g.role==='support'||g.role==='structure')?.id??source[0]?.id
 if(!ref||source.length<2||source.length>192)conflict(ref,'请先给内部结构分组。')
 const map=new Map(),byPart=new Map(),units=[],meshes=new Map(),boxes=new Map()
 const groups=source.map((s,i)=>{
  const g={...s,depth:undefined,fixed:s.id===ref||!!s.fixed,box:new Box3(),members:[],index:i}
  for(const id of s.parts??[])byPart.set(id,g)
  for(const name of [...(s.parts??[]).map(x=>parts.get(x)?.node),...s.nodes??[]]){
   const o=name&&root.getObjectByName(name)
   if(!o||map.has(o)||Math.abs(o.matrixWorld.determinant())<1e-14)conflict(s.id,'找不到独立且可逆的装配节点，或出现重复归属。',name)
   const id='member'+units.length
   units.push({node:name,id});g.members.push(id);map.set(o,g);g.frame??=o
  }
  return g
 })
 const index=new Map(groups.map(g=>[g.id,g]))
 const find=o=>{for(;o;o=o.parent)if(map.has(o))return map.get(o)}
 root.traverse(o=>{
  if(!o.isMesh)return
  const g=find(o)
  if(!g)conflict(o.name,'网格没有展示组，请将它登记到支撑或随动部件。')
  if(o.isSkinnedMesh&&o.skeleton.bones.some(b=>find(b)!==g))conflict(g.id,'请将蒙皮、骨骼和绑定根放入同一展示组。')
  meshes.set(o,g.id)
  const box=new Box3().setFromObject(o,true)
  boxes.set(o,box);g.box.union(box)
 })
 if(spec.labels?.some(id=>!index.has(id))||groups.length!==index.size)conflict(ref,'标注引用未知展示组，或展示组重名。')
 const doing=new Set()
 function stage(g){
  if(g.depth!=null)return g.depth
  if(doing.has(g))conflict(g.id,'释放顺序形成环，请合并同动组。')
  doing.add(g)
  const prev=(g.after??[]).map(id=>index.get(id)??conflict(g.id,'缺少释放依赖。',id))
  g.depth=Math.max(0,...prev.map(p=>stage(p)+1))
  doing.delete(g);return g.depth
 }
 for(const g of groups){
  stage(g)
  if(g.box.isEmpty())conflict(g.id,'展示组没有独立网格。')
  const edge=edges.find(e=>byPart.get(e.to.part)===g&&byPart.get(e.from.part)!==g)
  g.mount=byPart.get(edge?.from.part)?.id??ref
  g.center=g.box.getCenter(new V())
  // Keep callout endpoints on an actual surface, including curved and hollow parts.
  let best=Infinity
  const v=new V()
  for(const [mesh,id] of meshes)if(id===g.id){
   const count=mesh.geometry.attributes.position.count
   for(let j=0;j<count;j+=Math.max(1,Math.floor(count/160))){
    mesh.getVertexPosition(j,v).applyMatrix4(mesh.matrixWorld)
    const d=v.distanceToSquared(g.center)
    if(d<best){best=d;g.pin=v.toArray()}
   }
  }
  g.size=g.box.getSize(new V()).length()
  if(g.axis){
   const space=g.space==='part'?g.frame:g.space==='parent'?g.frame.parent:null
   g.vector=new V(...g.axis).normalize()
   if(space)g.vector.transformDirection(space.matrixWorld)
  }
  if(!g.fixed&&spec.policy==='locked'&&(!g.axis||!g.travel||g.travel[0]!==g.travel[1]))conflict(g.id,'锁定方案需要固定轴向和唯一行程。')
 }
 if(!index.has(ref)||groups.every(x=>x.fixed))conflict(ref,'请选择需要离开参照件的部件。')
 return {ref,groups,index,units,meshes,boxes}
}