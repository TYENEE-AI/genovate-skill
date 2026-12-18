// Local coordinates. Pin bores, relief and a rolled return are real surfaces.
// Bend construction adapted from AnyMachine pipework/_pw.py route, MIT.
// Clamp each corner to its adjacent spans. Avoid reinterpolating its tangent.
export function bends(T,points,radius,segments=6){
 const pts=points.map(p=>new T.Vector3(...p)),out=[pts[0]]
 for(let i=1;i<pts.length-1;i++){
  const p=pts[i],a=p.clone().sub(pts[i-1]),b=pts[i+1].clone().sub(p)
  const len=Math.min(a.length(),b.length())*.48
  if(len<1e-6)continue
  a.normalize();b.normalize()
  const angle=a.angleTo(b)
  if(angle<.0001)continue
  if(angle>Math.PI-.01)throw Error('回管需要留出弯曲半径')
  const tangent=Math.tan(angle/2),r=Math.min(radius,len/tangent)
  const start=p.clone().addScaledVector(a,-r*tangent)
  const lateral=b.addScaledVector(a,-a.dot(b)).normalize()
  for(let j=0;j<=segments;j++){
   const t=j*angle/segments
   out.push(start.clone().addScaledVector(a,r*Math.sin(t)).addScaledVector(lateral,r*(1-Math.cos(t))))
  }
 }
 return [...out,pts.at(-1)]
}
import {involute} from './probe-drive.mjs'
export function fabrication(c){
 const {T,mesh,proxy}=c
 function plate(points,depth,holes=[],bevel=.012){
  const profile=points.map(p=>new T.Vector2(...p))
  const s=new T.Shape(T.ShapeUtils.isClockWise(profile)?profile:profile.reverse())
  for(const [x,y,r] of holes){
   const h=new T.Path();h.absarc(x,y,r,0,Math.PI*2,false);s.holes.push(h)
  }
  const b=proxy?0:Math.min(depth*.22,bevel)
  return new T.ExtrudeGeometry(s,{depth:depth-2*b,bevelEnabled:b>0,bevelSegments:2,bevelThickness:b,bevelSize:b,curveSegments:proxy?6:16}).translate(0,0,b-depth/2)
 }
 function conduit(points,radius,bend=radius*4){
  const v=bends(T,points,bend,proxy?3:7),path=new T.CurvePath()
  for(let i=1;i<v.length;i++)path.add(new T.LineCurve3(v[i-1],v[i]))
  const n=proxy?16:Math.max(36,v.length*4),k=proxy?6:10
  const g=new T.TubeGeometry(path,n,radius,k),ids=Array.from(g.index.array),end=n*(k+1)
  for(let i=1;i<k-1;i++)ids.push(0,i,i+1,end,end+i+1,end+i)
  g.setIndex(ids)
  return g
 }
 // Lathed annular bearing has an inner wall, shoulder and seal seat.
 function ferrule(R,r,d){
  if(!(R>r&&r>0&&d>0))throw Error('检查轴套壁厚')
  const b=Math.min((R-r)*.25,d*.14),h=d/2
  return new T.LatheGeometry([[r,-h],[R-b,-h],[R,-h+b],[R,h-b],[R-b,h],[r+b,h],[r,h-b],[r,-h]].map(p=>new T.Vector2(...p)),proxy?16:44).rotateX(Math.PI/2)
 }
 function frame(parent,id,m,a,b,w,h=w){
  const p=new T.Vector3(...a),q=new T.Vector3(...b),z=q.clone().sub(p)
  const length=z.length()
  if(length<1e-5)throw Error('梁的两端不能重合')
  const o=mesh(parent,id,new T.BoxGeometry(w,h,length),m)
  o.position.lerpVectors(p,q,.5);o.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),z.normalize())
  return o
 }
 return {plate,conduit,ferrule,frame,gear:(teeth,offset)=>involute(T,teeth,offset)}
}
