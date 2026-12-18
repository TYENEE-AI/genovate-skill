import * as T from 'three'
import {sheet} from './shape.mjs'
import {surface} from './texture.mjs'
const V=T.Vector3
const fail=message=>{throw Object.assign(Error(message),{code:'BAKE_MISS'})}
// Split only the front of a craft.plate. Its rear and returns have overlapping UVs.
export function front(g,cols,rows){
 const n=(cols+1)*(rows+1),end=cols*rows*6
 if(g.attributes.position.count!==2*n)fail('分片尺寸与壳体不符')
 const low=new T.BufferGeometry()
 for(const key of ['position','uv']){
   const a=g.attributes[key]
   low.setAttribute(key,new T.BufferAttribute(a.array.slice(0,n*a.itemSize),a.itemSize))
 }
 low.setIndex(Array.from(g.index.array.slice(0,end)));low.computeVertexNormals()
 g.setIndex(Array.from(g.index.array.slice(end)))
 return low
}
// Dense free surface kept outside the export scene. Offset in the local normal, never global Z.
export function relief(fn,height,cols=144,rows=160,reverse=false){
 if(cols*rows>220000)fail('请减少高模采样点或分块烘焙')
 const g=sheet(cols,rows,fn),{position:p,normal:n,uv}=g.attributes,v=new V()
 for(let i=0;i<p.count;i++){
  v.fromBufferAttribute(p,i).addScaledVector(new V().fromBufferAttribute(n,i),(reverse?-1:1)*height(uv.getX(i),uv.getY(i)))
  p.setXYZ(i,v.x,v.y,v.z)
 }
 if(reverse)for(let i=0,a=g.index.array;i<a.length;i+=3)[a[i],a[i+1]]=[a[i+1],a[i]]
 g.computeVertexNormals();return g
}
export function bakeDetail({target,source,group,paint,size=256,cage=.03,allowFallback=false,fallback=0xa0c4ca}){
 if(!target?.isBufferGeometry||!source?.isBufferGeometry||!group||!(cage>0))fail('请指定独立的源面、目标面、分组和投射距离')
 return surface(group,paint,{size,spatial:true,fallback,projection:{source,target,cage,group,allowFallback}})
}
export async function project(g,n,job,raster,paint){
 if(g!==job.target)fail('材质与目标几何不匹配')
 const {MeshBVH}=await import('three-mesh-bvh')
 const {source,cage,group}=job,t0=performance.now(),bvh=new MeshBVH(source)
 const ray=new T.Ray(),normal=new V(),bit=new V(),tan=new V(),uv=g.attributes.uv
 const map=new Uint8Array(n*n*3),seen=new Uint8Array(n*n),mask=new Uint8Array(n*n)
 let hits=0,valid=0,overlap=0,back=0
 const {array:ix}=g.index
 for(let k=0;k<ix.length;k+=3){
  const a=ix[k],b=ix[k+1],c=ix[k+2]
  if(Math.abs((uv.getX(b)-uv.getX(a))*(uv.getY(c)-uv.getY(a))-(uv.getY(b)-uv.getY(a))*(uv.getX(c)-uv.getX(a)))<1e-12)fail(group+' 有退化 UV')
 }
 raster(g,n,(x,y,p,dir,a,b,c,wa,wb,wc)=>{
   const i=y*n+x
   if(seen[i]){if(Math.min(wa,wb,wc)>1e-6)overlap++;return}
   seen[i]=1;valid++
   const t=g.attributes.tangent
   for(let j=0;j<3;j++)tan.setComponent(j,wa*t.getComponent(a,j)+wb*t.getComponent(b,j)+wc*t.getComponent(c,j))
   tan.addScaledVector(dir,-dir.dot(tan)).normalize()
   bit.crossVectors(dir,tan).multiplyScalar(t.getW(a))
   ray.origin.copy(p).addScaledVector(dir,cage);ray.direction.copy(dir).negate()
   const hit=bvh.raycastFirst(ray,T.FrontSide,0,cage*2)
   if(!hit||hit.face.normal.dot(dir)<.3){if(hit)back++;return}
   normal.copy(hit.normal??hit.face.normal).normalize()
   if(normal.dot(dir)<0)normal.negate()
   map[3*i]=Math.round(127.5*(1+normal.dot(tan)))
   map[3*i+1]=Math.round(127.5*(1+normal.dot(bit)))
   map[3*i+2]=Math.round(127.5*(1+normal.dot(dir)))
   mask[i]=1;hits++
   paint(x,y,hit.point,normal,hit.uv)
 })
 if(overlap)fail(group+' 的 UV 有重叠，先分开内外壁')
 const report={group,size:n,valid,hits,wrongFacing:back,coverage:hits/valid,lowTriangles:ix.length/3,highTriangles:source.index.count/3,cage,ms:Math.round(performance.now()-t0)}
 Object.assign(report,{misses:valid-hits,overlap,tile:job.tile,isolatedSource:true})
 return {map,mask,seen,report}
}
