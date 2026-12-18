import * as T from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {offset} from '../shared/separation.mjs'
import {samples} from './samples.mjs'
const V=T.Vector3
export function collisionIndex(meshes){
 const rows=[]
 for(const [o,g] of meshes){
  const geo=o.geometry,box=new T.Box3(),p=geo.attributes.position,v=new V()
  const pos=new Float32Array(p.count*3)
  for(let i=0;i<p.count;i++){
   o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld);box.expandByPoint(v);v.toArray(pos,3*i)
  }
  const shape=new T.BufferGeometry()
  shape.setAttribute('position',new T.BufferAttribute(pos,3));if(geo.index)shape.setIndex(geo.index)
  rows.push({id:g,node:o.name,box,shape})
 }
 const hit=(a,b,d)=>{
  a.bvh??=new MeshBVH(a.shape,{indirect:true})
  b.bvh??=new MeshBVH(b.shape,{indirect:true})
  b.shape.boundsTree=b.bvh
  return a.bvh.intersectsGeometry(b.shape,new T.Matrix4().makeTranslation(d.x,d.y,d.z))
 }
 const cache=new Map(),B=new T.Box3(),v=new V()
 return (plan,exceptions=[],steps=12,stopOnConflict=false)=>{
  const {forward}=samples(plan.groups,steps)
  // Refine fast segments near narrow passages before spending any BVH queries.
  let unresolved=false
  if(plan.reference||plan.groups.some(g=>g.lift||g.via)||plan.goal?.joint){
   const path=plan.groups.filter(g=>g.delta.some(Boolean))
   const times=new Set(forward)
   function refine(a,b,depth=0){
    const m=(a+b)/2
    if(!path.some(g=>{
     const v=offset(g,m)
     return Math.max(v.distanceTo(offset(g,a)),v.distanceTo(offset(g,b)))>plan.D*.008
    }))return
    if(depth===5||times.size>=192){unresolved=true;return}
    times.add(m);refine(a,m,depth+1);refine(m,b,depth+1)
   }
   for(let i=1;i<forward.length;i++)refine(forward[i-1],forward[i])
   forward.splice(0,forward.length,...[...times].sort((a,b)=>a-b))
  }
  let minimum=Infinity,first,worst,tests=0,contacts=0,accepted=0,removedOverlap=0
  const pairs=[],byId=new Map(plan.groups.map(g=>[g.id,g]))
  const sweep=rows.map(a=>{
   const g=byId.get(a.id),box=a.box.clone()
   for(const d of [g?.delta,g?.via])if(d)box.union(a.box.clone().translate(new V(...d)))
   return box
  })
  const depthOf=(a,b)=>Math.min(...['x','y','z'].map(k=>Math.min(a.max[k],b.max[k])-Math.max(a.min[k],b.min[k])))
  for(let i=0;i<rows.length;i++)for(let j=0;j<i;j++){
   const a=rows[i],b=rows[j]
   if(a.id===b.id||!sweep[i].intersectsBox(sweep[j]))continue
   const ga=byId.get(a.id),gb=byId.get(b.id)
   if(!ga?.delta.some(Boolean)&&!gb?.delta.some(Boolean))continue
   const key=i+':'+j
   let start=cache.get(key)
   if(start===undefined){start=a.box.intersectsBox(b.box)&&hit(a,b,new V());cache.set(key,start)}
   if(start)contacts++
   pairs.push({a,b,ga,gb,touch:start,last:new V(),initial:depthOf(a.box,b.box)})
  }
  for(const u of forward){
   const deltas=new Map(plan.groups.map(g=>[g.id,offset(g,u)]))
   for(const p of pairs){
    const {a,b,ga,gb}=p
    v.copy(deltas.get(b.id)??new V()).sub(deltas.get(a.id)??new V())
    if(v.equals(p.last))continue
    p.last.copy(v)
    B.copy(b.box).translate(v)
    const sep=Math.hypot(...['x','y','z'].map(k=>Math.max(0,a.box.min[k]-B.max[k],B.min[k]-a.box.max[k])))
    if(sep>0){minimum=Math.min(minimum,sep);p.touch=false;continue}
    tests++
    if(!hit(a,b,v)){p.touch=false;continue}
    if(p.touch&&(!plan.reference||depthOf(a.box,B)<=p.initial+plan.D*.001))continue
    if([ga,gb].some(g=>g?.peel&&u>=g.release)){removedOverlap++;continue}
    const ex=exceptions.some(e=>e.kind==='intersection'&&u>=e.interval[0]&&u<=e.interval[1]&&((ga?.parts.includes(e.part)&&gb?.parts.includes(e.other))||(gb?.parts.includes(e.part)&&ga?.parts.includes(e.other))))
    if(ex){accepted++;continue}
    const depth=Math.min(...['x','y','z'].map(k=>Math.min(a.box.max[k],B.max[k])-Math.max(a.box.min[k],B.min[k])))
    const incident={u,a:a.node,b:b.node,depth}
    first??=incident
    if(stopOnConflict)return {first,worst:first,contacts,tests,unresolved}
    if(!worst||worst.depth<depth)worst=incident
   }
  }
  return {first,worst,contacts,accepted,removedOverlap,tests,unresolved,minPositiveBoxGap:Number.isFinite(minimum)?minimum:null,samples:forward.length,method:'discrete BVH / AABB lower bounds'}
 }
}
