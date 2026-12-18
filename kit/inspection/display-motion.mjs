import {Box3,Vector3} from 'three'
import {displayMotion} from '../shared/display-motion.mjs'
import {separation} from '../shared/separation.mjs'
// Only self-contained drives can run after separation. Exclude the original
// mounting group as a whole only for internal mates already operating in the clip.
// Keep a local drive only if all required supports survive the split.
// A shared profile may feed several assemblies. Each receives its own input copy.
import {links} from '../shared/transmission.mjs'
export function inferDrives(scene,data,rig){
 if(!rig)return
 const roots=new Map()
 for(const g of data.groups)for(const id of g.members)roots.set(scene.getObjectByName(data.units.find(x=>x.id===id).node),g)
 const owner=name=>{for(let n=scene.getObjectByName(name);n;n=n.parent)if(roots.has(n))return roots.get(n)}
 const candidates=new Map()
 for(const m of rig.mechanisms){
  const names=m.outputs??(m.type==='slot'?[m.shaft,m.carriage]:
   m.type==='crank'?links(m):m.type==='profile'?m.followers.map(x=>x.node):
   ['slide','hinge'].includes(m.type)?[m.node]:m.type==='tambour'?[...m.slats,m.latch].filter(Boolean):[])
  const port=rig.inputs.find(x=>x.id===m.input)
  if(!names.length)continue
  if(!port)continue
  for(const g of new Set(names.map(owner))){
   if(!g||g.spin||g.manual===false)continue
   const nodes=[...new Set(names.filter(n=>owner(n)===g))]
   const partial=nodes.length<new Set(names).size
   if(partial&&(!(m.independent??(m.type==='profile'))||nodes.length<2&&!g.demo))continue
   if(g.demo&&(!nodes.every(n=>g.demo.nodes.includes(n))||!g.demo.nodes.every(n=>nodes.includes(n))))continue
   if([...(m.requires??[]),...g.demo?.requires??[]].some(n=>owner(n)!==g))continue
   if(!g.demo&&g.fixed&&!g.manual)continue
   const item={nodes,input:port.id,label:port.label??port.id,periodic:!!port.periodic,
    primary:nodes[0],linked:nodes.length>1,partial,requires:m.requires??[],kind:m.type}
   if(!candidates.has(g))candidates.set(g,[])
   const other=candidates.get(g).find(x=>x.input===item.input&&x.kind===item.kind)
   if(other){
    other.nodes=[...new Set([...other.nodes,...nodes])]
    other.requires=[...new Set([...other.requires,...item.requires])]
    other.linked=other.nodes.length>1
   }else candidates.get(g).push(item)
  }
 }
 for(const [g,items] of candidates){
  const item=items.find(x=>x.input===g.manual?.input)??(items.length===1?items[0]:null)
  if(!item)continue
  g.demo??={nodes:item.nodes,rate:.35,caption:g.label+' · '+item.label+(item.linked?'带动组内从动件':'仅调节本件')}
  g.demo={...g.demo,requires:[...new Set([...(g.demo.requires??[]),...item.requires])],control:item}
 }
}
export function verifyDemonstrations(scene,clip,data,plan){
 const selected=data.groups.filter(g=>g.demo)
 if(!selected.length)return []
 const control=separation(scene,plan.units,plan)
 const rows=[],accepted=[]
 const owners=new Map(data.groups.flatMap(g=>g.members.map(id=>[data.units.find(u=>u.id===id)?.node,g.id])))
 const parent=node=>{for(let o=node;o;o=o.parent){const id=data.meshes.get(o)??owners.get(o.name);if(id)return id}}
 for(const g of selected){
  const {nodes,rate=.24,caption,requires=[]}=g.demo
  const row={id:g.id,enabled:false}
  rows.push(row)
  if(!Array.isArray(nodes)||!nodes.length||!(rate>0&&rate<=1)||[...nodes,...requires].some(k=>parent(scene.getObjectByName(k))!==g.id)){row.reason='detached dependency';continue}
  const drive=displayMotion(scene,clip,nodes)
  if(!drive.complete){row.reason='missing tracks';continue}
  const moving=[],rest=[]
  for(const [mesh,id] of data.meshes){
   if(id!==g.id){rest.push([mesh.name,data.boxes.get(mesh).clone().translate(new Vector3(...plan.groups[data.index.get(id).index].delta))]);continue}
   for(let o=mesh;o;o=o.parent)if(nodes.includes(o.name)){moving.push(mesh);break}
  }
  if(!moving.length||moving.some(m=>m.isSkinnedMesh)){row.reason='only rigid mechanisms supported';continue}
  const reach=new Box3(),each=moving.map(()=>new Box3()),temp=new Box3()
  const times=new Set([0,clip.duration])
  for(const t of clip.tracks)if(nodes.includes(t.name.split('.')[0]))for(const f of t.times)times.add(f)
  try{
   for(const t of times){
    control.restore();drive.restore();drive.apply(t);control.apply(1)
    for(const [k,mesh] of moving.entries()){
     if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox()
     each[k].union(temp.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld))
    }
   }
  }finally{control.restore();drive.restore()}
  row.samples=times.size
  for(const b of each)reach.union(b.expandByScalar(plan.D*.001))
  const hit=rest.concat(accepted).find(([,box])=>box.intersectsBox(reach)&&each.some(b=>box.intersectsBox(b)))
  if(hit){row.reason='sweep intersects '+hit[0];continue}
  accepted.push([g.id,reach])
  plan.groups[g.index].demo={nodes,rate,caption,control:g.demo.control}
  row.manual=g.demo.control?.input
  row.enabled=true
 }
 return rows
}
