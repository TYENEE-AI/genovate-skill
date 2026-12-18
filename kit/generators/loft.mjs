import * as T from 'three'
import {fail} from '../contracts.mjs'
import {roundedProfile} from '../vendor/anymachine/path.mjs'
export const valid=(x,msg)=>{if(!x)fail('FORM_INVALID','surface',null,msg)}
const V=T.Vector3,tau=Math.PI*2
export const vec=p=>p?.isVector3?p.clone():new V(...p)
function tangent(t,normal){
 const n=vec(normal).addScaledVector(t,-t.dot(vec(normal)))
 valid(n.lengthSq()>1e-12,'基准方向平行于切线');return n.normalize()
}
function resample(points,n){
 const p=points.map(([x,y])=>new T.Vector2(x,y))
 valid(p.length>=3&&Math.abs(T.ShapeUtils.area(p))>1e-10,'无效截面')
 if(T.ShapeUtils.area(p)<0)p.splice(1,p.length-1,...p.slice(1).reverse())
 p.push(p[0])
 const d=[0]
 for(let i=1;i<p.length;i++)d.push(d.at(-1)+p[i].distanceTo(p[i-1]))
 let j=1
 return Array.from({length:n},(_,i)=>{
  const s=i*d.at(-1)/n
  while(j<p.length-1&&d[j]<=s)j++
  return p[j-1].clone().lerp(p[j],(s-d[j-1])/(d[j]-d[j-1])).toArray()
 })
}
export function rings(rows,{caps=false,closed=false,flip=false}={}){
 const capStarts=[]
 const pos=[],uv=[],idx=[],n=rows[0].length,m=rows.length-1
 valid(n>=3&&m>0&&rows.every(r=>r.length===n),'截面数量或拓扑不一致')
 for(let i=0;i<=m;i++)for(let j=0;j<=n;j++){
  const a=pos.length/3,b=a+n+1
  pos.push(...rows[i][j%n].toArray());uv.push(j/n,i/m)
  if(i<m&&j<n)idx.push(a,a+1,b,b,a+1,b+1)
 }
 if(caps&&!closed)for(const i of [0,m]){
  capStarts.push(pos.length/3)
  const row=rows[i],base=pos.length/3,o=row[0],x=row[1].clone().sub(o).normalize(),normal=new V()
  for(let k=0;k<n;k++)normal.add(new V().crossVectors(row[k],row[(k+1)%n]))
  const y=normal.normalize().cross(x),p=row.map(v=>{const w=v.clone().sub(o);return new T.Vector2(w.dot(x),w.dot(y))}),box=new T.Box2().setFromPoints(p)
  const convex=p.every((v,k)=>v.clone().sub(p[(k+n-1)%n]).cross(p[(k+1)%n].clone().sub(v))>=-1e-10)
  const triangles=convex?Array.from({length:n},(_,k)=>[n,k,(k+1)%n]):T.ShapeUtils.triangulateShape(p,[])
  valid(triangles.length===(convex?n:n-2),'端盖自交或退化')
  row.forEach((v,k)=>{pos.push(...v.toArray());uv.push(...box.getParameter(p[k],new T.Vector2()).toArray())})
  if(convex){
   pos.push(...row.reduce((a,v)=>a.add(v),new V()).divideScalar(n).toArray())
   uv.push(...box.getParameter(p.reduce((a,v)=>a.add(v),new T.Vector2()).divideScalar(n),new T.Vector2()).toArray())
  }
  for(const [a,b,c] of triangles)idx.push(base+a,base+(i?b:c),base+(i?c:b))
 }
 if(flip)for(let i=0;i<idx.length;i+=3)[idx[i],idx[i+1]]=[idx[i+1],idx[i]]
 const g=new T.BufferGeometry()
 if(caps&&!closed)Object.defineProperty(g.userData,'capStarts',{value:capStarts,configurable:true})
 g.setIndex(idx);g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals()
 const no=g.attributes.normal
 function join(a,b){
  const v=new V().fromBufferAttribute(no,a).add(new V().fromBufferAttribute(no,b)).normalize()
  no.setXYZ(a,v.x,v.y,v.z);no.setXYZ(b,v.x,v.y,v.z)
 }
 for(let i=0;i<=m;i++)join(i*(n+1),i*(n+1)+n)
 if(closed)for(let j=0;j<=n;j++)join(j,m*(n+1)+j)
 return g
}
// Use a shared sample count per span to keep marked corners aligned through a taper.
function profiles(sections,cols,align){
 const keys=[]
 for(const points of sections){
  let row
  if(align==='corners'){
   const n=points.length
   valid(n===sections[0].length&&n>=3&&n<=cols,'对应角点的数量不一致')
   const p=points.map(v=>new T.Vector2(...v))
   valid(T.ShapeUtils.area(p)>0,'请按相同逆时针方向给出角点')
   row=p.flatMap((a,j)=>{
    const b=p[(j+1)%n],count=Math.floor((j+1)*cols/n)-Math.floor(j*cols/n)
    valid(a.distanceToSquared(b)>1e-16,'相邻角点重合')
    return Array.from({length:count},(_,k)=>a.clone().lerp(b,k/count).toArray())
   })
  }else{
   row=resample(points,cols)
   if(align==='nearest'&&keys.length){
    let best=Infinity,shift=0
    for(let i=0;i<cols;i++){
     let score=0
     for(let j=0;j<cols;j++){
      const a=keys.at(-1)[j],b=row[(i+j)%cols]
      score+=(a[0]-b[0])**2+(a[1]-b[1])**2
     }
     if(score<best){best=score;shift=i}
    }
    row=row.slice(shift).concat(row.slice(0,shift))
   }
  }
  keys.push(row)
 }
 return keys
}
export function sleeve({sizes,round=.65,...opts}){
 valid(sizes?.length>=2,'请指定承接带两端的宽度与厚度')
 return loft({...opts,align:'corners',sections:sizes.map(([w,h])=>roundedProfile(w,h,4,round))})
}
export function loft({spine,section,sections,rows=48,cols=32,up,closed=false,caps=!closed,twist=0,align='seam',adaptive,packCaps=false}){
 valid([rows,cols].every(x=>Number.isInteger(x)&&x>=3&&x<=512)&&typeof spine==='function','放样采样数或脊线无效')
 const curve=new T.Curve();curve.getPoint=u=>vec(spine(u));curve.arcLengthDivisions=rows*5
 let stations=Array.from({length:rows+1},(_,i)=>i/rows)
 if(adaptive){
  const {angle=.12,error=.002,limit=192}=adaptive
  valid(angle>0&&error>0&&Number.isInteger(limit)&&limit<=512&&limit>=rows,'放样自适应预算无效')
  // Split high-curvature spans first. Section changes matter even on a straight spine.
  const score=(a,b)=>{
   const u=(a+b)/2
   const bend=curve.getTangentAt(a).angleTo(curve.getTangentAt(b))/angle
   const sag=curve.getPointAt(u).distanceTo(curve.getPointAt(a).lerp(curve.getPointAt(b),.5))/error
   const deviation=section?Math.max(...[0,1,2,3].map(k=>{
    const p=x=>new T.Vector2(...section(x,k*tau/4))
    return p(u).distanceTo(p(a).lerp(p(b),.5))/error
   })):0
   return Math.max(bend,sag,deviation)
  }
  const scores=stations.slice(1).map((b,i)=>score(stations[i],b))
  while(stations.length<=limit){
   const worst=Math.max(...scores)
   if(worst<=1)break
   const i=scores.indexOf(worst),a=stations[i],b=stations[i+1],u=(a+b)/2
   stations.splice(i+1,0,u);scores.splice(i,1,score(a,u),score(u,b))
  }
  rows=stations.length-1
 }
 const path=stations.map(u=>curve.getPointAt(u)),t=stations.map(u=>curve.getTangentAt(u))
 if(closed){
  valid(path[0].distanceTo(path[rows])<1e-5&&t[0].dot(t[rows])>.998&&Math.abs(Math.sin(twist/2))<1e-6,'闭环起止切线或相位不同')
  t[rows]=t[0];path[rows]=path[0]
 }
 const axes=[tangent(t[0],up??(Math.abs(t[0].y)<.9?[0,1,0]:[1,0,0]))]
 for(let i=1;i<=rows;i++){
  valid(t[i].lengthSq()>.99&&t[i-1].dot(t[i])>-.99999,'脊线反折，请拆开过渡')
  axes.push(axes.at(-1).clone().applyQuaternion(new T.Quaternion().setFromUnitVectors(t[i-1],t[i])).normalize())
 }
 const residual=closed?Math.atan2(t[0].dot(new V().crossVectors(axes[rows],axes[0])),axes[rows].dot(axes[0])):0
 valid(['corners','seam','nearest'].includes(align),'未知的截面对齐方式')
 const keys=sections&&profiles(sections,cols,align)
 const r=path.map((o,i)=>{
  const u=stations[i],x=axes[i].applyAxisAngle(t[i],(twist+residual)*u),y=new V().crossVectors(t[i],x)
  return Array.from({length:cols},(_,j)=>{
   let p
   if(keys){
    const f=u*(keys.length-1),l=Math.floor(f)
    p=keys[l][j].map((v,k)=>T.MathUtils.lerp(v,keys[Math.ceil(f)][j][k],f-l))
   }else p=section(u,tau*j/cols)
   valid(p?.length===2&&p.every(Number.isFinite),'截面环数或坐标不一致')
   return o.clone().addScaledVector(x,p[0]).addScaledVector(y,p[1])
  })
 })
 if(closed){valid(r[0].every((v,i)=>v.distanceTo(r[rows][i])<1e-5),'截面闭合不连续');r[rows]=r[0]}
 const geometry=rings(r,{closed,caps})
 if(packCaps&&caps&&!closed){
  // Pack both end faces away from the lateral sheet. Odd profiles can have
  // different cap vertex counts, so keep an explicit boundary from rings().
  const uv=geometry.attributes.uv
  for(let i=0;i<uv.count;i++){
   const cap=geometry.userData.capStarts.findLastIndex(n=>i>=n)
   const a=uv.getX(i),b=uv.getY(i)
   if(cap<0)uv.setXY(i,.025+.95*a,.025+.68*b)
   else uv.setXY(i,.06+.5*cap+.38*a,.747+.225*b)
  }
  delete geometry.userData.capStarts
 }
 return geometry
}
