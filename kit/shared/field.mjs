import {Vector3 as V} from 'three'
// A vector in author units. A source moves with its scene object, not the carrier.
export function fieldAt(t,s,point){
 const f=t.field,wind=t.goal==='shelter',strength=wind?s.heat:1
 const v=!f?new V(...(t.flow??[0,0,wind?1:0])).multiplyScalar(strength):new V(...f.direction).normalize().multiplyScalar(f.strength*strength)
 if(t.wake&&s.deflection)v.x+=s.deflection/(1+point.distanceToSquared(new V(...(t.wake.at??[0,0,0]))))
 if(t.shear){
  const u=s.objects[t.target][t.control.axis??1],delta=point.y-u
  v.x+=t.shear*Math.tanh(delta)+(s.trace?.sample??0)*.06
 }
 if(f?.falloffFrom){
  const o=t.objects.find(x=>x.id===f.falloffFrom)
  const r=o.radius??Math.max(o.size[0],o.size[2])/2
  const d=Math.max(0,point.distanceTo(new V(...s.objects[o.id]))-r)
  v.multiplyScalar(1/(1+(d/r)**2))
 }
 const a=t.exchange
 if(a&&a.write!==false&&a.enabled!==false&&s.parcels){
  let lift=0
  for(const {p,v:q} of s.parcels){
   const d=((p[0]-point.x)**2+(p[1]-point.y)**2+(p[2]-point.z)**2)/(a.radius*a.radius)
   if(d<1)lift+=q*(1-d)**2
  }
  v.setComponent(a.axis,v.getComponent(a.axis)+.38*Math.tanh(lift))
 }
 return v
}
export function protectWind(t,s,auto){
 const ratio=s.result.exposure/t.grip
 if(!s.unloading&&ratio>1)s.unloading=true
 else if(s.unloading&&ratio<.82)s.unloading=false
 const worst=s.unloading&&s.result.loads?.find(a=>!(a.input in s.owned)&&!(a.input in s.release))
 s.relief=worst?.node
 if(worst)auto[worst.input]=s.input[worst.input]+(1-s.input[worst.input])*.24
}
export function measureWind(t,s,bones){
 let area=0,exposure=0
 const loads=[]
 for(const a of t.shades){
  if(a.area===0)continue
  const m=bones[a.index],at=new V(...(a.at??[0,0,0])).applyMatrix4(m)
  const n=new V(...(a.normal??[0,0,1])).transformDirection(m),v=fieldAt(t,s,at)
  const projected=(a.area??1)*Math.abs(n.dot(v.clone().normalize()))
  const load=projected*v.length()
  area+=projected;exposure+=load
  loads.push({node:a.node,input:a.input,load})
 }
 loads.sort((a,b)=>b.load-a.load)
 return {area,exposure,loads,slipping:exposure>t.grip,relief:s.relief,unloading:!!s.unloading}
}

