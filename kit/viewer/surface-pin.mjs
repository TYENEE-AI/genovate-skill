import {Raycaster,Vector3} from 'three'
// A centre can lie in a hole or behind a different unit. Use the first visible
// hit, or leave out the dot. Cache candidate meshes, never a projected location.
export function surfacePin(root,owner,camera){
 const byGroup=new Map(),ray=new Raycaster(),v=new Vector3(),all=[]
 root.traverse(o=>{
  if(!o.isMesh||o.material?.opacity<.12)return
  all.push(o)
  const g=owner(o)
  if(!g)return
  const a=byGroup.get(g)??[]
  if(!o.geometry.boundingSphere)o.geometry.computeBoundingSphere()
  a.push(o);byGroup.set(g,a)
 })
 for(const a of byGroup.values())a.sort((a,b)=>b.geometry.boundingSphere.radius*b.matrixWorld.getMaxScaleOnAxis()-a.geometry.boundingSphere.radius*a.matrixWorld.getMaxScaleOnAxis())
 function visible(o){while(o&&o!==root){if(!o.visible)return false;o=o.parent}return true}
 function hit(g){
  if(!Number.isFinite(v.x)||v.z>1||v.z< -1)return
  ray.setFromCamera(v,camera)
  const h=ray.intersectObjects(all,false).find(h=>visible(h.object))
  if(h&&owner(h.object)===g)return {x:(1+v.x)*innerWidth/2,y:(1-v.y)*innerHeight/2,node:h.object.name||g.id}
 }
 return (g,p,r)=>{
  v.copy(p).project(camera)
  let q=hit(g)
  if(q)return q
  const list=byGroup.get(g)??[]
  for(const o of [r.mesh,...list.slice(0,5)]){
   if(!o||!visible(o))continue
   const {boundingSphere,attributes}=o.geometry
   for(const k of [-1,.32,.68]){
    if(k<0)v.copy(boundingSphere.center)
    else v.fromBufferAttribute(attributes.position,Math.floor(attributes.position.count*k)).lerp(boundingSphere.center,.06)
    v.applyMatrix4(o.matrixWorld).project(camera)
    q=hit(g)
    if(q){r.mesh=o;return q}
   }
  }
 }
}
