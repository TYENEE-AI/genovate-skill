import * as T from 'three'
import {fail} from '../contracts.mjs'
import {pose} from '../form-study.mjs'
const V=T.Vector3
export function topology(g){
 const {position:p,normal:n}=g.attributes,idx=g.index?.array,count=idx?.length??p.count
 const invalid=Object.values(g.attributes).some(a=>!a.array.every(Number.isFinite))
 if(invalid||!n||count%3)fail('FORM_INVALID','geometry',null,'非有限属性、缺失法线或索引不完整')
 g.computeBoundingBox()
 const span=g.boundingBox.getSize(new V()).length(),eps=span*1e-7,keys=new Map(),edge=new Map(),parents=[],v=new V(),a=new V(),b=new V(),c=new V()
 const find=x=>parents[x]===x?x:parents[x]=find(parents[x])
 const ids=Array.from({length:p.count},(_,i)=>{
  const k=v.fromBufferAttribute(p,i).toArray().map(x=>Math.round(x/eps)).join(',')
  if(!keys.has(k)){parents.push(keys.size);keys.set(k,keys.size)}
  return keys.get(k)
 })
 let degenerate=0,inverted=0,volume=0,minArea=Infinity
 const used=new Set()
 for(let j=0;j<count;j+=3){
  const tri=[0,1,2].map(k=>idx?.[j+k]??j+k)
  a.fromBufferAttribute(p,tri[0]);b.fromBufferAttribute(p,tri[1]);c.fromBufferAttribute(p,tri[2])
  const cross=b.sub(a).cross(c.sub(a)),area=cross.length()*.5
  volume+=a.dot(cross)/6;minArea=Math.min(minArea,area)
  if(area<=span*span*1e-13){degenerate++;continue}
  if(tri.every(i=>v.fromBufferAttribute(n,i).dot(cross)<-area*.1))inverted++
  for(let k=0;k<3;k++){
   const x=ids[tri[k]],y=ids[tri[(k+1)%3]],key=Math.min(x,y)*keys.size+Math.max(x,y)
   used.add(x);parents[find(x)]=find(y)
   const e=edge.get(key)??{count:0,net:0,x,y}
   e.count++;e.net+=x<y?1:-1;edge.set(key,e)
  }
 }
 const components=new Set([...used].map(find)).size,outline=new Set()
 let boundary=0,nonManifold=0,winding=0
 for(const i of used)parents[i]=i
 for(const {count,net,x,y} of edge.values()){
  if(count===1){boundary++;outline.add(x);parents[find(x)]=find(y)}
  else if(count>2)nonManifold++
  else if(net)winding++
 }
 return {faces:count/3,span,minArea,volume,degenerate,inverted,components,boundary,loops:new Set([...outline].map(find)).size,nonManifold,winding,junction:g.userData.junction}
}
export function geometry(scene,artifact,intent,meta,clips,viewer){
 const cache=new Map(),meshes=[],failures=[],names=new Map(artifact?.parts.map(p=>[p.node,p.id]))
 scene.updateMatrixWorld(true)
 scene.traverse(o=>{
  if(Math.abs(o.matrixWorld.determinant())<1e-15)fail('FORM_INVALID','geometry',o.name,'奇异变换')
  if(!o.isMesh)return
  let cur=o
  while(cur&&!names.has(cur.name))cur=cur.parent
  const owner=names.get(cur?.name),g=o.geometry
  if(!cache.has(g))cache.set(g,topology(g))
  const r=cache.get(g),open=intent?.exceptions?.some(e=>e.part===owner&&['open','gap'].includes(e.kind))
  meshes.push({node:o.name,owner,...r})
  if(r.degenerate||r.inverted||r.winding||r.nonManifold||r.boundary&&!open)failures.push({node:o.name,owner,...r})
 })
 if(failures.length&&intent)fail('FORM_INVALID','geometry',failures[0].node,'网格退化、方向或边界未通过检查',failures.slice(0,8))
 const poses=[]
 for(const clip of clips??[]){
  const set=pose(scene,clip),action=viewer.actions.find(a=>a.clip===clip.name)
  for(const time of new Set([0,clip.duration*.25,action?.peakSec??clip.duration/2,clip.duration*.75,clip.duration])){
   set(time);const b=new T.Box3().setFromObject(scene,true)
   if(!Number.isFinite(b.getSize(new V()).length()))fail('FORM_INVALID','motion',clip.name,'动作边界无效',time)
   poses.push({clip:clip.name,time,min:b.min.toArray(),max:b.max.toArray()})
  }
  set(0)
 }
 return {schema:'genovate.geometry-report/1',...meta,status:failures.length?'degraded':'passed',meshes,failures,poses}
}
