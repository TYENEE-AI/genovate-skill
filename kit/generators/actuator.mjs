import * as T from 'three'
const V=x=>new T.Vector3(...x)
const reachError=()=>Object.assign(Error('无可用安装点，检查角度、套接余量和行程'),{code:'CONTACT_RANGE'})
// Work in a translated, non-rotating hinge frame. Both ends are clevis centres.
export function fitActuator({axis,min,max},mounts,pickups,{length,overlap,avoid=[],radius=0}={}){
 const n=V(axis).normalize()
 if(n.lengthSq()<.999||!(length>overlap&&overlap>0))throw reachError()
 let best
 for(const fixed of mounts)for(const pickup of pickups){
  const a=V(fixed),p=V(pickup),path=[],line=new T.Line3()
  let arm=Infinity,close=Infinity,far=0,gap=Infinity,side=0
  const phases=new Set([0,1])
  for(let i=0;i<=32;i++)phases.add(i/32)
  // Include the exact distance extrema, even between samples.
  const perp=p.clone().addScaledVector(n,-n.dot(p))
  const peak=Math.atan2(n.clone().cross(perp).dot(a),perp.dot(a))
  const low=Math.min(min,max),high=Math.max(min,max)
  for(let i=Math.ceil((low-peak)/Math.PI);i<=(high-peak)/Math.PI&&max!==min;i++)phases.add((peak+i*Math.PI-min)/(max-min))
  for(const u of [...phases].sort((x,y)=>x-y)){
   const end=p.clone().applyAxisAngle(n,min+(max-min)*u),d=end.distanceTo(a)
   const moment=n.dot(end.clone().cross(a))/d
   if(!Number.isFinite(moment)||side*moment<0||d<length+overlap||d>2*length-overlap)break
   side=Math.sign(moment)
   for(const o of avoid)gap=Math.min(gap,line.set(a,end).closestPointToPoint(V(o.at),true,new T.Vector3()).distanceTo(V(o.at))-o.r-radius)
   if(gap<0)break
   arm=Math.min(arm,Math.abs(moment));far=Math.max(far,d);close=Math.min(close,d)
   path.push(end.toArray())
  }
  if(path.length!==phases.size||arm<1e-4)continue
  const reserve=Math.min(close-length,2*length-far)
  const score=arm+.17*reserve
  if(!best||score>best.score)best={fixed,pickup,close,far,arm,reserve,score,length,gap:Number.isFinite(gap)?gap:null,path}
 }
 if(!best)throw reachError()
 return best
}
// Arc-shaped service opening normal to X, centred at the hinge. This is a through
// cut in an extruded contour so the lining and the back face survive disassembly.
export function slottedPlate({radius,width,depth,start,end,margin=.04,steps=36}){
 if(!(radius>width&&depth>0&&width>0&&margin>0&&end>start&&end-start<5.9))throw RangeError('槽口截面无效')
 const shape=new T.Shape(),outer=radius+width+margin
 shape.absarc(0,0,outer,0,2*Math.PI,false)
 const hole=new T.Path()
 const cap=(a,from)=>hole.absarc(radius*Math.cos(a),radius*Math.sin(a),width,from,from-Math.PI,true)
 hole.absarc(0,0,radius+width,end,start,true)
 cap(start,start)
 hole.absarc(0,0,radius-width,start,end,false)
 cap(end,end+Math.PI)
 shape.holes.push(hole)
 const bevel=Math.min(depth*.16,margin*.2,width*.12)
 const g=new T.ExtrudeGeometry(shape,{depth:depth-2*bevel,curveSegments:steps,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:2})
 return g.translate(0,0,bevel-depth/2).rotateY(Math.PI/2).rotateX(Math.PI/2)
}
export function installActuator(c,moving,m,options){
 const {mounts,pickups,length,overlap=length*.06,radius:r,metal,liner,paint=metal,segments=8}=options
 const sol=fitActuator(m,mounts,pickups,{...options,overlap})
 const id=moving.name+'Link',base=c.add(moving.parent,id)
 base.position.copy(moving.position)
 const add=(o,s)=>c.add(o,id+s),barrel=add(base,'Cylinder'),rod=add(base,'Piston')
 let count=0
 const cyl=(o,radius,h,center,mat,axis=[0,0,1],steps=20)=>{
  const g=new T.CylinderGeometry(radius,radius,h,c.proxy?6:steps)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),V(axis).normalize()))
  const x=c.mesh(o,id+'m'+ ++count,g,mat);x.position.fromArray(center);return x
 }
 barrel.position.fromArray(sol.fixed)
 cyl(barrel,r,length,[0,0,length/2],paint)
 cyl(rod,r*.52,length,[0,0,-length/2],metal)
 for(const k of [.12,.78,.94])cyl(barrel,r*1.15,r*.54,[0,0,length*k],k===.94?liner:metal)
 for(const [o,at] of [[base,sol.fixed],[moving,sol.pickup]]){
  cyl(o,r*1.32,r*3.4,at,liner,m.axis)
  for(const sign of [-1,1]){
   const p=V(at).addScaledVector(V(m.axis),r*sign*1.55)
   cyl(o,r*1.47,r*.65,p.toArray(),paint,m.axis)
   cyl(o,r*.75,r*1.18,p.toArray(),metal,m.axis,6)
  }
 }
 const off=V(m.axis).multiplyScalar(2.4*r)
 const cable={fixed:V(sol.fixed).add(off).toArray(),pickup:V(sol.pickup).add(off).toArray(),sag:options.sag??m.axis,length:sol.far+3*r,segments:[]}
 for(let i=0;i<segments;i++)cable.segments.push(cyl(base,r*(i===1||i===segments-2?.37:.26),1,[0,0,0],i===1||i===segments-2?metal:liner,[1,0,0],8).name)
 // Optional duplex return, wiper, lock ring, two hose ends and service guard.
 let supply
 if(options.service){
  const out=V(m.axis).multiplyScalar(3.75*r)
  supply={...cable,fixed:V(sol.fixed).add(out).toArray(),pickup:V(sol.pickup).add(out).toArray(),length:sol.far+4.6*r,segments:[]}
  for(let i=0;i<segments;i++)supply.segments.push(cyl(base,r*(i%4===0?.36:.22),1,[0,0,0],i%4===0?metal:liner,[1,0,0],10).name)
  for(const [x,d,k,mat] of [[.22,.97,.26,metal],[.68,1.03,.39,liner],[.88,1.19,.46,paint],[.99,.87,.26,liner]])
   cyl(barrel,d*r,k*r,[0,0,x*length],mat)
  for(const [o,p] of [[base,sol.fixed],[moving,sol.pickup]]){
   cyl(o,.54*r,2.25*r,V(p).addScaledVector(V(m.axis),2.92*r).toArray(),metal,m.axis,6)
   for(const z of [2.33,3.72])cyl(o,.7*r,.34*r,V(p).addScaledVector(V(m.axis),z*r).toArray(),paint,m.axis)
  }
  for(const sign of [-1,1])cyl(barrel,.128*r,.56*length,[sign*r,0,length*.46],metal)
 }
 const {fixed,pickup,arm,close,far,reserve,gap}=sol
 m.outputs=[m.node,barrel.name,rod.name,...cable.segments,...supply?.segments??[]]
 m.actuator={fixed,pickup,rod:rod.name,body:barrel.name,cable,supply}
 ;(c.actuators??=[]).push({id,fixed,pickup,arm,close,far,reserve,gap,length,samples:sol.path.length})
 return sol
}

