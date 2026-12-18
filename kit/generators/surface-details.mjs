import * as T from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {valid,vec} from './loft.mjs'
// Operate in the target's local frame. Never search neighbouring objects.
export function attach(target,{samples,axis,distance,minDot=.5,closed=false,allow=()=>true}){
 const bvh=new MeshBVH(target,{indirect:true}),dir=vec(axis).normalize(),ray=new T.Ray(new T.Vector3(),dir)
 valid(distance>0&&samples?.length&&dir.lengthSq()>.99,'缺少贴附方向和行程')
 const out=[]
 for(const p of samples){
  ray.origin.copy(vec(p))
  const h=bvh.raycastFirst(ray,T.DoubleSide,0,distance)
  valid(h&&h.face.normal.dot(dir)<=-minDot&&allow(h.faceIndex),'贴附点超出目标、落在背面或越过运动缝')
  if(out.length&&h.point.distanceTo(out.at(-1).point)<1e-7)continue
  out.push({point:h.point,normal:h.face.normal,face:h.faceIndex,uv:h.uv})
 }
 if(closed&&out.length>1&&out[0].point.distanceTo(out.at(-1).point)<1e-7)out.pop()
 return out
}
