// World-space capillary wake. Field, probe and replay all sample the solver at its own tick.
// This is an optical surface, not a fluid dynamics solver.
import * as T from 'three'
export function basin(group,t){
 const a=t.basin
 if(!a)return
 const {center=[0,-1,0],span=16,depth=.3,tint=0x1d5461,level,source=t.target}=a
 const water=new T.MeshStandardMaterial({color:tint,roughness:.21,metalness:.34,side:T.DoubleSide})
 const mesh=new T.Mesh(new T.PlaneGeometry(span,span,100,100).rotateX(-Math.PI/2),water)
 mesh.receiveShadow=true;mesh.position.fromArray(center);group.add(mesh)
 const p=mesh.geometry.attributes.position,ring=new T.Vector2()
 let tick,value,excitation=0,onset=0
 return (s,busy)=>{
  const z=s.input[level]??0
  if(s.tick<tick||s.tick===0){excitation=0;onset=0}
  if(tick===s.tick&&value===z)return
  const rate=Math.abs(z-(value??z))
  if(rate>.004){onset=s.tick;excitation=Math.min(1,rate*24)}
  const age=(s.tick-onset)/60,t0=s.tick/60
  value=z;tick=s.tick
  mesh.position.y=center[1]+depth*z
  const q=s.objects[source]??center
  ring.set(q[0]-center[0],q[2]-center[2])
  const power=excitation*Math.exp(-age*1.4),wave=span*.0018
  if(busy&&s.tick%2)return
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getZ(i),r=Math.hypot(x-ring.x,y-ring.y)
   const current=.38*Math.cos(x*2.7+y*4.8+t0)+.22*Math.sin(y*8.9-x*1.3-t0*1.6)+.16*Math.cos(y*16.2+x*6.3+t0*1.42)
   const d=r-age*2.6
   p.setY(i,wave*(current+power*2.6*Math.exp(-d*d*.9)*Math.sin(17*d)))
  }
  p.needsUpdate=true;mesh.geometry.computeVertexNormals()
 }
}
