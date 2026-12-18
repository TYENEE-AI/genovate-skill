import {Vector3 as V,Box3} from 'three'

// Prefer a legible transmission and tight framing. Reject a camera before moving parts further.
export function composition(end,plan,n){
 const core=end.rows.find(x=>x.id===plan.reference)
 const minPixels=Math.min(...end.rows.filter(x=>x.key).map(x=>x.shown))
 const centerShare=core.shown/(n*n)
 const density=end.fill
 const score=5*end.readable-1.1*end.overlap+.36*Math.sqrt(density)+Math.sqrt(centerShare)
   +.08*Math.min(1,minPixels/10)-.14*plan.frame.span/plan.D
 return {score,minPixels,centerShare,density}
}

// Optional demonstration for a rigid, independent shaft. Bound its full rotation in world space.
// If the bound touches any other assembly, keep the inspection still.
export function demonstrators(data,plan){
 const result=[],boxes=new Map()
 for(const [mesh,id] of data.meshes)boxes.set(mesh,data.boxes.get(mesh).clone().translate(new V(...plan.groups[data.index.get(id).index].delta)))
 for(const g of data.groups){
  if(!g.spin)continue
  const row={id:g.id,enabled:false},o=g.frame
  result.push(row)
  if(g.members.length!==1||g.fixed||!['x','y','z'].includes(g.spin.axis)||!(Math.abs(g.spin.rate)<=2&&Math.abs(g.spin.rate)>0)){row.reason='invalid rigid rotor';continue}
  let valid=true
  o.traverse(m=>{if(m.isSkinnedMesh||m.isMesh&&data.meshes.get(m)!==g.id)valid=false})
  const scale=o.getWorldScale(new V())
  if(!valid||Math.max(...scale.toArray())-Math.min(...scale.toArray())>1e-5){row.reason='coupled or nonuniform';continue}
  const pivot=o.getWorldPosition(new V()).add(new V(...plan.groups[g.index].delta))
  const axis=new V();axis[g.spin.axis]=1;axis.transformDirection(o.matrixWorld)
  const range=new Box3(),point=new V(),extent=new V()
  for(const [m,id] of data.meshes)if(id===g.id){
   for(let j=0;j<m.geometry.attributes.position.count;j++){
    m.getVertexPosition(j,point).applyMatrix4(m.matrixWorld).sub(o.getWorldPosition(extent))
    const h=point.dot(axis),r=point.addScaledVector(axis,-h).length()
    point.copy(pivot).addScaledVector(axis,h)
    for(const k of ['x','y','z'])extent[k]=r*Math.sqrt(Math.max(0,1-axis[k]**2))
    range.expandByPoint(point.sub(extent));range.expandByPoint(point.addScaledVector(extent,2))
   }
  }
  for(const [m,b] of boxes)if(data.meshes.get(m)!==g.id&&range.intersectsBox(b)){row.reason='sweep intersects '+m.name;break}
  if(!row.reason){
   // Later rotors must also clear this one's entire swept volume.
   boxes.set(o,range)
   plan.groups[g.index].spin={axis:g.spin.axis,rate:g.spin.rate}
   row.enabled=true
  }
 }
 return result
}