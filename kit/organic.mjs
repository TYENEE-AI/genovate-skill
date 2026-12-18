import * as T from 'three'
import {sheet} from './shape.mjs'

const V=T.Vector3
// Parallel transport avoids the sudden half-turn of a Frenet frame at an inflection.
export function sweep(rows,cols,spine,section,up=[0,1,0]){
  const centers=Array.from({length:rows+1},(_,i)=>new V(...spine(i/rows)))
  const frames=[]
  let y=new V(...up),last
  for(let i=0;i<=rows;i++){
    const x=centers[Math.min(i+1,rows)].clone().sub(centers[Math.max(i-1,0)]).normalize()
    if(!x.lengthSq())throw Error('扫掠路径存在重复截面。')
    if(last)y.applyQuaternion(new T.Quaternion().setFromUnitVectors(last,x))
    if(Math.abs(y.clone().normalize().dot(x))>.999)y=Math.abs(x.z)<.9?new V(0,0,1):new V(1,0,0)
    const z=x.clone().cross(y).normalize()
    y=z.clone().cross(x).normalize();last=x
    frames.push([y.clone(),z])
  }
  const g=sheet(cols,rows,(u,v)=>{
    const i=Math.round(v*rows),[a,b]=section(v,u*Math.PI*2)
    return centers[i].clone().addScaledVector(frames[i][0],a).addScaledVector(frames[i][1],b).toArray()
  })
  g.userData.ringSegments=cols
  join(g)
  return g
}
function join(g){
  const n=g.attributes.normal,k=g.userData.ringSegments
  if(!k)return
  for(let i=0;i<n.count;i+=k+1){
    const avg=new V().fromBufferAttribute(n,i).add(new V().fromBufferAttribute(n,i+k)).normalize()
    for(const j of [i,i+k])n.setXYZ(j,avg.x,avg.y,avg.z)
  }
}
// Fixed topology, absolute point callback, relative position/normal deltas in glTF.
export function flex(key,obj,poses,weights){
  const g=obj.geometry,{position:p,normal:n,uv}=g.attributes
  if(g.morphAttributes.position||!poses.length||poses.length>8)throw Error('每个柔性网格使用独立几何和 1–8 个形状。')
  const work=new T.BufferGeometry()
  work.setIndex(g.index);work.userData=g.userData
  const position=[],normal=[]
  for(const fn of poses){
    const target=p.clone()
    for(let i=0;i<p.count;i++){
      const xyz=fn(p.getX(i),p.getY(i),p.getZ(i),uv?.getX(i),uv?.getY(i),i)
      if(xyz.length!==3||!xyz.every(Number.isFinite))throw Error(obj.name+' 形变顶点无效')
      target.setXYZ(i,...xyz)
    }
    work.setAttribute('position',target);work.computeVertexNormals();join(work)
    const dn=work.attributes.normal.clone()
    for(let k=0;k<target.array.length;k++){
      target.array[k]-=p.array[k];dn.array[k]-=n.array[k]
    }
    position.push(target);normal.push(dn)
  }
  g.morphAttributes={position,normal};g.morphTargetsRelative=true;obj.updateMorphTargets()
  if(weights!=null)key(obj,'morphTargetInfluences',weights)
}
// Periodic cubic basis has continuous velocity, with four nonnegative weights at each instant.
export function cycle(key,obj,pose,phase=(_t,u)=>u,count=6){
  if(!Number.isInteger(count)||count<4||count>8)throw Error('周期形变需要 4–8 个相位。')
  flex(key,obj,Array.from({length:count},(_,i)=>(...args)=>pose(i/count,...args)),(t,u)=>{
    const x=phase(t,u)*count,k=Math.floor(x),s=x-k,w=Array(count).fill(0)
    const b=[(1-s)**3,4-6*s*s+3*s**3,1+3*s+3*s*s-3*s**3,s**3]
    for(let j=0;j<4;j++)w[((k+j-1)%count+count)%count]=b[j]/6
    return w
  })
}
// Two fixed length links. Pole is a world-space point on the preferred bend side.
export function elbow(start,end,pole,a,b){
  const s=new V(...start),d=new V(...end).sub(s),len=d.length()
  if(len<1e-7||len>a+b+1e-6||len<Math.abs(a-b)-1e-6)throw Error('连杆目标超出行程，请调整锚点或杆长。')
  d.normalize()
  const perp=new V(...pole).sub(s)
  perp.addScaledVector(d,-perp.dot(d))
  if(perp.lengthSq()<1e-10)throw Error('关节弯曲参考点不能与连杆轴重合。')
  const x=(a*a-b*b+len*len)/(2*len)
  return s.addScaledVector(d,x).addScaledVector(perp.normalize(),Math.sqrt(Math.max(0,a*a-x*x))).toArray()
}
export function art(direction='porcelain'){
  const palettes={porcelain:[0xe1dfd4,0x20262a,0x899194,0xbb6937,0x68cecc],
    basalt:[0x344349,0x121a1f,0x879a9e,0xd88b52,0x7ddae0]}
  const colors=palettes[direction]
  if(!colors)throw Error('未知材料系列 '+direction)
  const make=(i,m,r,e=0)=>new T.MeshStandardMaterial({color:colors[i],metalness:m,roughness:r,emissive:e,side:T.DoubleSide})
  return {shell:make(0,.24,.36),joint:make(1,.58,.38),alloy:make(2,.82,.29),trim:make(3,.72,.34),signal:make(4,.28,.23,0x166964)}
}
