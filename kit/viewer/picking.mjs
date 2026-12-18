import * as T from 'three'
const V=T.Vector3
export function picker(root,canvas,camera,handles){
 const ray=new T.Raycaster(),owners=new Map(),solids=[]
 for(const h of handles)h.obj.traverse(o=>{if(o.isMesh&&(!owners.has(o)||(h.priority??0)>(owners.get(o).priority??0)))owners.set(o,h)})
 root.traverse(o=>{if(o.isMesh)solids.push(o)})
 const visible=o=>{for(let n=o;n;n=n.parent)if(!n.visible)return false;return true}
 function cast(x,y){
  const b=canvas.getBoundingClientRect(),cam=camera();cam.updateMatrixWorld()
  ray.setFromCamera({x:2*(x-b.left)/b.width-1,y:1-2*(y-b.top)/b.height},cam)
  return ray.ray
 }
 function screen(p){
  const b=canvas.getBoundingClientRect(),v=p.clone().project(camera())
  return [b.left+b.width*(1+v.x)/2,b.top+b.height*(1-v.y)/2,v.z]
 }
 function hit(e){
  const r=cast(e.clientX,e.clientY)
  const pick=ray.intersectObjects([...owners.keys()].filter(visible),false)[0]
  let h=pick&&owners.get(pick.object)
  if(!h){
   const near=handles.filter(x=>x.radius&&visible(x.obj)).map(x=>{
    const p=x.obj.localToWorld(new V(...x.at)),[u,v,z]=screen(p)
    return {h:x,d:Math.hypot(u-e.clientX,v-e.clientY),z,distance:r.origin.distanceTo(p)}
   }).filter(x=>Math.abs(x.z)<1&&x.d<=(e.pointerType==='touch'?20:10)).sort((a,b)=>a.distance-b.distance)
   h=near[0]?.h
  }
  if(!h)return
  const front=ray.intersectObjects(solids.filter(o=>visible(o)&&(!o.material?.transparent||o.material.opacity>.45)),false)[0]
  if(front&&owners.get(front.object)!==h&&front.distance<(pick?.distance??r.origin.distanceTo(h.obj.localToWorld(new V(...h.at))))-.0001)return
  return h
 }
 return {cast,hit,screen}
}
export function mapping(h,picker,e){
 const local=h.space??h.obj.parent,inv=local.matrixWorld.clone().invert()
 const ray=e=>picker.cast(e.clientX,e.clientY).clone().applyMatrix4(inv)
 const origin=h.space?new V():new V(...(h.pivot??[0,0,0])).applyMatrix4(h.obj.matrix)
 const axis=new V(...(h.axis??[0,0,1])).normalize()
 const point=h.obj.localToWorld(new V(...h.at)).applyMatrix4(inv)
 const screen=p=>picker.screen(p.clone().applyMatrix4(local.matrixWorld))
 if(h.mode==='rotate')origin.addScaledVector(axis,point.clone().sub(origin).dot(axis))
 const plane=new T.Plane().setFromNormalAndCoplanarPoint(axis,origin)
 const arm=e=>{const r=ray(e);return Math.abs(axis.dot(r.direction))>.045?r.intersectPlane(plane,new V())?.sub(origin):null}
 const along=e=>{const r=ray(e),v=origin.clone().sub(r.origin),c=axis.dot(r.direction);return Math.abs(c)>.985?null:(c*v.dot(r.direction)-v.dot(axis))/(1-c*c)}
 const a=screen(point),b=screen(point.clone().addScaledVector(axis,h.travel??1)),dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy
 const start=along(e),x=e.clientX,y=e.clientY
 let prev=arm(e),angle=0
 return event=>{
  const mx=event.clientX-x,my=event.clientY-y
  if(h.mode==='rotate'){
   const v=arm(event)
   if(prev&&v&&prev.length()>1e-5&&v.length()>1e-5){
    angle+=Math.atan2(axis.dot(prev.clone().cross(v)),prev.dot(v));prev=v
    return {delta:angle/h.sweep,angle}
   }
   return {delta:(mx-my)/180,fallback:true}
  }
  if(h.mode==='ik'){
   const v=arm(event)
   if(!v)return {delta:0,fallback:true}
   return {xy:[v.x,v.y]}
  }
  const end=along(event)
  if(start!=null&&end!=null&&h.mode==='slide')return {delta:(end-start)/h.travel}
  return {delta:l<36?(mx-my)/170:(mx*dx+my*dy)/l,fallback:l<36}
 }
}
