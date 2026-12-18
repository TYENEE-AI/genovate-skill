// AnyMachine Stilt clash_check.scan_action (MIT). Only the requested pairs,
// at application-selected steps. Reuse a BVH in each mesh's own coordinates.
import {MeshBVH} from 'three-mesh-bvh'
import {Matrix4} from 'three'
export function scanAction(pairs,pose,count){
 if(!Number.isInteger(count)||count<2)throw Error('Need at least two poses')
 const indices=new Map(),matrix=new Matrix4()
 function tree(mesh){
  if(!indices.has(mesh.geometry))indices.set(mesh.geometry,new MeshBVH(mesh.geometry,{indirect:true}))
  return indices.get(mesh.geometry)
 }
 const clashes=new Map(),initial=new Map()
 for(let tick=0;tick<count;tick++){
  pose(tick,tick/(count-1))
  for(const [a,b] of pairs){
   a.updateWorldMatrix(true,false);b.updateWorldMatrix(true,false)
   const key=a.name+'/'+b.name
   let overlap=0
   tree(a).bvhcast(tree(b),matrix.copy(a.matrixWorld).invert().multiply(b.matrixWorld),{
    intersectsTriangles(x,y){if(x.intersectsTriangle(y))overlap++;return false}
   })
   if(!tick)initial.set(key,overlap)
   if(!overlap||overlap<=initial.get(key))continue
   let entry=clashes.get(key)
   if(!entry)clashes.set(key,entry={parts:[a.name,b.name],first:tick,peak:0})
   if(overlap>entry.peak)Object.assign(entry,{worst:tick,peak:overlap})
  }
 }
 return {samples:count,initial:Object.fromEntries(initial),clashes:[...clashes.values()]}
}
