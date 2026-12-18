// Compact, closed triangle strips sampled from the same two faces as a movable shell.
// No renderer or GPU readback. Cached geometry stays outside recorded state.
import {Vector3,Box3,Ray,Matrix4} from 'three'
const cache=new WeakMap()
export function band(fn,thickness,segments=24){
 const points=[],index=[]
 const quad=(a,b,c,d)=>index.push(a,b,c,a,c,d)
 for(let i=0;i<=segments;i++){
  for(const [v,h] of [[0,-1],[1,-1],[1,1],[0,1]])
   points.push(...fn(i/segments,v,h*thickness/2).map(x=>+x.toFixed(6)))
  if(i)for(let j=0;j<4;j++){
   const a=(i-1)*4+j,b=(i-1)*4+(j+1)%4
   quad(a,b,b+4,a+4)
  }
 }
 quad(0,1,2,3)
 const end=segments*4
 quad(end,end+1,end+2,end+3)
 return {points,index}
}
function prepare(surface){
 if(cache.has(surface))return cache.get(surface)
 const pieces=surface.pieces.map(({points,index})=>{
  const verts=[]
  for(let i=0;i<points.length;i+=3)verts.push(new Vector3().fromArray(points,i))
  return {box:new Box3().setFromPoints(verts),faces:index.map(i=>verts[i])}
 })
 const box=pieces.reduce((b,p)=>b.union(p.box),new Box3())
 const item={box,pieces}
 cache.set(surface,item)
 return item
}
export function incident(t,s,world){
 const field=t.irradiance,dir=new Vector3(...(t.sun??field.direction)).normalize()
 const sun=s.objects[field.source],center=s.objects[t.target],receiver=t.surfaces.find(a=>a.role==='receiver')
 const count=receiver.samples
 const measured=receiver.offsets??Array.from({length:count},(_,i)=>{
  const r=receiver.radius*Math.sqrt((i+.5)/count),a=i*2.399963
  return [r*Math.cos(a),receiver.height,r*Math.sin(a)]
 })
 const nodes=t.surfaces.filter(a=>a.role==='occluder').map(a=>{
  const m=world[a.index]
  return {...prepare(a),inverse:new Matrix4().copy(m).invert(),m,node:a.node}
 })
 const ray=new Ray(),hit=new Vector3(),start=new Vector3()
 function occlusion(point){
  let blocker=null,near=field.distance??1e4
  start.fromArray(point)
  for(const node of nodes){
   ray.origin.copy(start).applyMatrix4(node.inverse)
   ray.direction.copy(dir).transformDirection(node.inverse)
   if(!ray.intersectsBox(node.box))continue
   for(const {box,faces} of node.pieces){
    if(!ray.intersectsBox(box))continue
    for(let j=0;j<faces.length;j+=3){
     if(!ray.intersectTriangle(faces[j],faces[j+1],faces[j+2],false,hit))continue
     const d=hit.applyMatrix4(node.m).distanceTo(start)
     if(d>1e-5&&d<near){near=d;blocker=node.node}
    }
   }
  }
  return blocker
 }
 const cosine=Math.max(0,dir.y)
 let sum=0,base=0
 const points=measured.map(offset=>{
  const point=center.map((x,i)=>x+offset[i])
  const gain=Math.max(0,1-Math.hypot(sun[0]-point[0],sun[2]-point[2])/field.radius)*cosine
  const blocker=gain>0?occlusion(point):null
  base+=gain
  if(!blocker)sum+=gain
  return {point,blocker,gain:blocker?0:gain}
 })
 return {points,light:sum/count,unshaded:base/count}
}
