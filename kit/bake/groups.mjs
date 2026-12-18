import * as T from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {createHash} from 'node:crypto'
import {fail} from '../contracts.mjs'
const V=T.Vector3, tau=Math.PI*2
export const digest=b=>createHash('sha256').update(b).digest('hex')
export const check=(v,id,why,got)=>{if(!v)fail('BAKE_MISS','source',id,why,got)}
export function relief(s,u,v){
 const x=u*(s.count??16)+(s.phase??0),y=v*(s.rows??6)
 const ridge=Math.max(0,Math.cos(tau*x)),pulse=Math.max(0,Math.cos(tau*y))
 switch(s.recipe){
  case 'facetRibs':return ridge**2
  case 'stitch':return ridge**2*pulse**.5
  case 'studs':return Math.sqrt(Math.max(0,1-16*((x-Math.round(x))**2+(y-Math.round(y))**2)))
  case 'graduations':{
   const fade=t=>Math.max(0,Math.min(1,t)),k=Math.round(x)
   const length=k%5===0?.43:k%2===0?.27:.16
   const tick=ridge**3*fade((.84-v)*35)*fade((v-.84+length)*35)
   const rail=Math.exp(-((v-.86)**2)*3400)
   const well=Math.exp(-((v-.22)**2)*360)*Math.max(0,Math.cos(tau*x/5))**8
   return -Math.max(tick,rail*.65,well*.8)*fade(Math.min(u,1-u)*22)
  }
  case 'engrave':return -(ridge**4)
  default:return (.5+.5*Math.sin(tau*x+.8*Math.sin(tau*y)))**3
 }
}
// Triangular lattice over the *author's* surface. Its UVs are independent of atlas cuts.
function subdivide(g,s,span){
 const {position:p,normal:n,uv}=g.attributes,ix=g.index?.array,count=ix?.length??p.count
 check(uv,s.id,'位移源需要原始参数 UV，可改用 registered 自定义高模')
 const level=s.steps??Math.min(32,Math.max(2,Math.ceil(Math.sqrt(200000/count))))
 check(Number.isInteger(level)&&level>0&&level<=128&&count*level*level<=4500000,s.id,'高模细分超过预算')
 const pos=[],tex=[],idx=[],normals=[],a=new V(),b=new V(),z=new V(),q=new V()
 for(let j=0;j<count;j+=3){
  const [i0,i1,i2]=[0,1,2].map(k=>ix?.[j+k]??j+k)
  a.fromBufferAttribute(p,i0);b.fromBufferAttribute(p,i1);z.fromBufferAttribute(p,i2)
  let prev
  for(let i=0;i<=level;i++){
   const start=pos.length/3
   for(let k=0;k<=level-i;k++){
    const y=i/level,x=k/level,w=1-x-y,at=(t,h)=>w*t.getComponent(i0,h)+x*t.getComponent(i1,h)+y*t.getComponent(i2,h)
    const u=at(uv,0),v=at(uv,1),r=relief(s,u,v)*(s.height??.004)*span
    q.set(at(n,0),at(n,1),at(n,2)).normalize().multiplyScalar(r).addScaledVector(a,w).addScaledVector(b,x).addScaledVector(z,y)
    pos.push(q.x,q.y,q.z);tex.push(u,v)
    // Add the differential of the relief to the interpolated base normal.
    const U=uv.getX(i1)-uv.getX(i0),V1=uv.getY(i1)-uv.getY(i0),S=uv.getX(i2)-uv.getX(i0),W=uv.getY(i2)-uv.getY(i0)
    const e=.00001,h=(du,dv)=>(relief(s,u+du*e,v+dv*e)-relief(s,u-du*e,v-dv*e))*(s.height??.004)*span/(2*e)
    const normal=new V(at(n,0),at(n,1),at(n,2)).normalize()
    const edge=(end,r)=>{const edge=end.clone().sub(a);return edge.addScaledVector(normal,r-edge.dot(normal))}
    const H=edge(b,h(U,V1)).cross(edge(z,h(S,W))).normalize()
    if(H.dot(normal)<0)H.negate()
    normals.push(...H.toArray())
    if(i){
     idx.push(prev+k,prev+k+1,start+k)
     if(k<level-i)idx.push(prev+k+1,start+k+1,start+k)
    }
   }
   prev=start
  }
 }
 const h=new T.BufferGeometry()
 h.setAttribute('position',new T.Float32BufferAttribute(pos,3));h.setAttribute('uv',new T.Float32BufferAttribute(tex,2))
 h.setIndex(idx);h.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
 return h
}
export function group(ctx,g,defer=false){
 const low=ctx.parts.get(g.low),base=low.geometry
 check(low.isMesh&&!Array.isArray(low.material),g.id,'烘焙面需使用单一低模材质')
 base.computeBoundingBox()
 const span=base.boundingBox.getSize(new V()).length()
 low.updateWorldMatrix(true,false)
 const matrix=low.matrixWorld.clone()
 check(Math.abs(matrix.determinant())>1e-12,g.id,'局部变换不可逆')
 // Built-in relief is a pure function of the base surface, seed and specification.
 // Registered closures without an explicit dependency declaration still take the full path.
 const lazy=defer&&g.sources.every(s=>s.recipe!=='registered'||ctx.bakeKeys?.has(s.id))
 if(lazy)return {low,base,span,matrix,mirrored:matrix.determinant()<0,lazy,
  sources:g.sources.map(s=>({hash:s.recipe==='registered'?ctx.bakeKeys.get(s.id):'builtin'}))}
 const sources=g.sources.map((s,ordinal)=>{
  check(!s.owner||s.owner===g.owner,s.id,'不能跨运动组取样')
  check(!s.structural&&!s.moving&&!s.protectedBack,s.id,'真孔、活动件和受保护背面必须留在导出几何中')
  const seed=ctx.partSeed(g.owner,s.seed??s.id)
  let geo
  if(s.recipe==='copyLow')geo=base.clone()
  else if(s.recipe==='registered'){
   geo=ctx.bakeSources.get(s.id)({low:base.clone(),span,seed,params:structuredClone(s.params??{})})
   check(geo?.isBufferGeometry&&geo!==base&&!geo.attributes.skinWeight&&!geo.morphAttributes.position,s.id,'生成器必须返回静态、同局部空间的独立网格')
   geo=geo.clone()
  }else geo=subdivide(base,s,span)
  const p=geo.attributes.position
  check(p?.count>=3&&p.array.every(Number.isFinite),s.id,'无效的高模源')
  if(!geo.attributes.normal)geo.computeVertexNormals()
  const faces=(geo.index?.count??p.count)/3
  const hash=digest(Buffer.concat([p,geo.index,geo.attributes.normal,geo.attributes.uv].filter(Boolean).map(a=>Buffer.from(a.array.buffer,a.array.byteOffset,a.array.byteLength))))
  return {s,geo,ordinal,faces,hash,priority:s.priority??(s.recipe==='copyLow'?0:1),bvh:new MeshBVH(geo,{indirect:true,maxLeafTris:6})}
 })
 return {low,base,span,sources,matrix,mirrored:matrix.determinant()<0}
}
