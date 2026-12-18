// Bounded local CSG. Anatomy supplies analytic distances; the indexed mesher is local.
import * as T from 'three'
import {sdf,boundsOf} from './vendor/anatomy/field.mjs'
const V=T.Vector3,axes=[[1,0,0],[0,1,0],[0,0,1]]
const valid=(x,msg)=>{if(!x)throw Object.assign(Error(msg),{code:'IMPLICIT_INVALID',exit:3})}
const vec=a=>a?.length===3&&a.every(Number.isFinite)
function basis(a){
 valid(a?.length===3&&a.every((v,i)=>vec(v)&&Math.abs(Math.hypot(...v)-1)<1e-6&&a.slice(0,i).every(u=>Math.abs(new V(...u).dot(new V(...v)))<1e-6)),'基底需要正交单位向量')
 return a
}
export function field(spec){
 valid(Array.isArray(spec)&&spec.length&&spec.length<=128,'需要 1 至 128 个局部场')
 const box=new T.Box3(),ids=new Set()
 const items=spec.map(({id,kind,op='union',smooth=0,center=[0,0,0],radius,half,round=0,frame=axes,profile,range,from,to,joint},i)=>{
  valid(id&&!ids.has(id)&&joint===spec[0].joint&&vec(center)&&Number.isFinite(smooth)&&smooth>=0,'来源重复、跨关节或平滑范围错误')
  valid(op==='union'||i>0&&op==='cut','差集前需要主体')
  ids.add(id)
  let shape,offset=0
  if(kind==='sphere')shape={kind:'ball',o:center,r:radius}
  else if(kind==='capsule'){
   valid(vec(from)&&vec(to)&&new V(...from).distanceTo(new V(...to))>0,'胶囊端点无效')
   shape={kind:'tube',points:[from,to],radii:[radius,radius],round:[true,true]}
  }else if(kind==='box'){
   valid(vec(half)&&half.every(x=>x>round)&&round>=0,'圆角必须小于半尺寸')
   shape={kind:'box',o:center,axes:basis(frame),half:half.map(x=>x-round)};offset=round
  }else{
   valid(['lathe','prism'].includes(kind)&&profile?.length>=3&&profile.length<=256&&profile.every(p=>p.length===2&&p.every(Number.isFinite)&&(kind!=='lathe'||p[1]>=0)),'无效的回转或棱柱剖面')
   const [u,v,a]=basis(frame)
   if(kind==='prism')valid(range?.length===2&&range.every(Number.isFinite)&&range[0]<range[1],'无效的棱柱范围')
   shape={kind:kind==='lathe'?'body':'prism',F:{o:center,u,v,a},poly:profile,s0:range?.[0],s1:range?.[1]}
  }
  if(['sphere','capsule'].includes(kind))valid(Number.isFinite(radius)&&radius>0,'半径无效')
  const {min,max}=boundsOf(shape)
  if(op==='union')box.union(new T.Box3(new V(...min),new V(...max)).expandByScalar(offset)).expandByScalar(smooth*.25)
  return {shape,offset,op,smooth,id}
 })
 function sample(p,source=false){
  let d=Infinity,owner=0
  for(let i=0;i<items.length;i++){
   const {shape,offset,op,smooth:k}=items[i],b=sdf(shape,p)-offset
   const a=op==='cut'?-d:d
   if(b<a)owner=i
   const h=k?Math.max(0,k-Math.abs(a-b))/k:0
   const m=Math.min(a,b)-k*h*h*.25
   d=op==='cut'?-m:m
  }
  return source?owner:d
 }
 return {sample,box,ids:[...ids]}
}
const tets=[[0,1,3,7],[0,3,2,7],[0,2,6,7],[0,6,4,7],[0,4,5,7],[0,5,1,7]]
export function implicit(spec,opt={}){
 try{return extract(field(spec),opt)}
 catch(e){
  if(!opt.fallback||e.code!=='IMPLICIT_INVALID')throw e
  const geometry=opt.fallback()
  valid(geometry?.isBufferGeometry,'显式回退无效')
  geometry.userData={...geometry.userData,fieldReport:{status:'fallback',reason:e.message}}
  return geometry
 }
}
function extract({sample,box,ids},{resolution=48,feature,components,holes,closed=true,extended=false,triangleLimit=300000,tests=[]}){
 const cap=extended?144:96
 valid(Number.isInteger(resolution)&&resolution>=8&&resolution<=cap,'局部采样分辨率越界')
 const length=Math.max(...box.getSize(new V()).toArray()),step=length/(resolution-5)
 valid(step>0&&Number.isFinite(step)&&(!feature||feature>=3*step),'最薄结构需要至少三个采样间隔')
 for(const {point,inside} of tests)valid(vec(point)&&(sample(point)<0)===inside,'关键采样点与预期不符')
 const [nx,ny,nz]=box.getSize(new V()).toArray().map(v=>Math.min(resolution,Math.ceil(v/step)+5))
 const origin=box.min.clone().addScalar(-2*step),plane=nx*ny,total=plane*nz
 const values=new Float32Array(total),edges=new Map(),verts=[],faces=[],owners=[]
 const xyz=i=>[origin.x+(i%nx)*step,origin.y+(Math.floor(i/nx)%ny)*step,origin.z+Math.floor(i/plane)*step]
 const offsets=[0,1,nx,nx+1,plane,plane+1,plane+nx,plane+nx+1]
 // Shared integer lattice IDs weld intersections across tetrahedra and slab boundaries.
 function cross(i,j){
  const key=Math.min(i,j)*total+Math.max(i,j)
  if(edges.has(key))return edges.get(key)
  const t=values[i]/(values[i]-values[j]),a=xyz(i),b=xyz(j),p=a.map((x,k)=>x+t*(b[k]-x))
  const idx=verts.length/3
  edges.set(key,idx);verts.push(...p);owners.push(sample(p,true));return idx
 }
 const a=new V(),b=new V(),c=new V(),n=new V()
 function tri(i,j,k,dir){
  a.fromArray(verts,i*3);b.fromArray(verts,j*3);c.fromArray(verts,k*3)
  n.crossVectors(b.sub(a),c.sub(a))
  valid(n.lengthSq()>1e-26*step**4,'退化面，请调整局部采样步长')
  if(n.dot(dir)>0)faces.push(i,j,k)
  else faces.push(i,k,j)
  valid(faces.length<=3*Math.min(triangleLimit,extended?650000:300000),'等值面三角形超出预算')
 }
 for(let z=0;z<nz;z++){
  for(let i=plane*z;i<plane*(z+1);i++){
   const d=sample(xyz(i))
   valid(Number.isFinite(d),'非有限距离场')
   values[i]=Math.abs(d)<step*1e-4?(d<0?-1:1)*step*1e-4:d
  }
  if(!z)continue
  for(let y=0;y<ny-1;y++)for(let x=0;x<nx-1;x++){
   const off=(z-1)*plane+y*nx+x
   if(!offsets.some(j=>(values[off+j]<0)!==(values[off]<0)))continue
   for(const tet of tets){
    const inside=[],outside=[]
    for(const corner of tet){const id=off+offsets[corner];(values[id]<0?inside:outside).push(id)}
    if(!inside.length||!outside.length)continue
    const dir=new V(...xyz(outside[0])).sub(new V(...xyz(inside[0])))
    if(inside.length===2){
     const [i,j]=inside,[k,l]=outside,u=cross(i,k),v=cross(i,l),w=cross(j,l),r=cross(j,k)
     tri(u,v,w,dir);tri(u,w,r,dir)
    }else{
     const [one,three]=inside.length===1?[inside,outside]:[outside,inside]
     tri(...three.map(j=>cross(one[0],j)),dir)
    }
   }
  }
 }
 valid(faces.length>0,'未生成有效表面')
 edges.clear()
 const count=verts.length/3,parents=Int32Array.from({length:count},(_,i)=>i)
 function find(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i]}return i}
 let area=0
 const packed=new Float32Array(verts)
 for(let i=0;i<faces.length;i+=3){
  a.fromArray(packed,faces[i]*3);b.fromArray(packed,faces[i+1]*3);c.fromArray(packed,faces[i+2]*3)
  const size=n.crossVectors(b.sub(a),c.sub(a)).length()/2
  valid(size>0,'单精度退化面，请将场移至局部原点')
  area+=size
  for(let j=0;j<3;j++){
   const u=faces[i+j],v=faces[i+(j+1)%3],key=Math.min(u,v)*count+Math.max(u,v)
   parents[find(u)]=find(v)
   edges.set(key,(edges.get(key)??0)+(u<v?1:4))
  }
 }
 let cracks=0,groups=0
 for(const n of edges.values())if(n!==5)cracks++
 for(let i=0;i<count;i++)if(find(i)===i)groups++
 const genus=groups-(count-edges.size+faces.length/3)/2
 valid(!closed||!cracks,'封闭曲面存在裂缝或法线冲突')
 valid(components==null||groups===components,'连通分量不符 '+groups)
 valid(holes==null||genus===holes,'贯穿孔数量不符 '+genus)
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(packed,3));g.setIndex(faces);g.computeVertexNormals()
 // Orient each vertex by the scalar gradient, independent of the tetrahedral diagonal.
 const normals=g.attributes.normal,h=step*.28
 for(let i=0;i<count;i++){
  const x=packed[3*i],y=packed[3*i+1],z=packed[3*i+2]
  n.set(sample([x+h,y,z])-sample([x-h,y,z]),sample([x,y+h,z])-sample([x,y-h,z]),sample([x,y,z+h])-sample([x,y,z-h]))
  if(n.lengthSq()>1e-22){n.normalize();normals.setXYZ(i,n.x,n.y,n.z)}
 }
 Object.defineProperty(g,'sourceIds',{value:new Uint16Array(owners)})
 g.userData.fieldReport={status:'passed',ids,step,grid:[nx,ny,nz],vertices:count,triangles:faces.length/3,area,cracks,groups,genus}
 return g
}
