import * as T from 'three'
const V=T.Vector3
// Cosine-weighted Hammersley disk with a deterministic azimuthal rotation.
export function occlusion(trees,p,n,radius,count,seed=0,offset=radius*.0004){
 const x=new V(Math.abs(n.y)<.9?0:1,Math.abs(n.y)<.9?1:0,0).cross(n).normalize(),y=new V().crossVectors(n,x)
 const ray=new T.Ray(p.clone().addScaledVector(n,offset),new V())
 let total=0,square=0
 for(let j=0;j<count;j++){
  const a=(j*.6180339887498949+seed)*Math.PI*2,r=Math.sqrt((j+.5)/count)
  ray.direction.copy(n).multiplyScalar(Math.sqrt(1-r*r)).addScaledVector(x,r*Math.cos(a)).addScaledVector(y,r*Math.sin(a))
  let nearest=radius
  for(const bvh of trees){
   const h=bvh.raycastFirst(ray,T.FrontSide,offset,nearest)
   if(h)nearest=h.distance
  }
  const v=1-nearest/radius;total+=v;square+=v*v
 }
 return {ao:1-total/count,variance:Math.max(0,square/count-(total/count)**2)}
}
