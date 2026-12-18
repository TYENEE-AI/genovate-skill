import * as T from 'three'
import * as M from 'three/addons/libs/mikktspace.module.js'
import {computeMikkTSpaceTangents} from 'three/addons/utils/BufferGeometryUtils.js'
import {fail} from '../contracts.mjs'
const bad=(msg,detail)=>fail('UV_INVALID','atlas',null,msg,detail)
function remap(src,ids){
 const g=new T.BufferGeometry()
 function map(a){
  const arr=new a.array.constructor(ids.length*a.itemSize)
  for(let i=0;i<ids.length;i++)for(let j=0;j<a.itemSize;j++)arr[i*a.itemSize+j]=a.isInterleavedBufferAttribute?a.data.array[ids[i]*a.data.stride+a.offset+j]:a.array[ids[i]*a.itemSize+j]
  const b=new T.BufferAttribute(arr,a.itemSize,a.normalized);b.name=a.name;return b
 }
 for(const [k,a] of Object.entries(src.attributes))if(k!=='tangent')g.setAttribute(k,map(a))
 for(const [k,list] of Object.entries(src.morphAttributes))g.morphAttributes[k]=list.map(map)
 g.morphTargetsRelative=src.morphTargetsRelative;g.groups=structuredClone(src.groups);g.userData=structuredClone(src.userData)
 g.setDrawRange(src.drawRange.start,src.drawRange.count)
 return g
}
function layout(g,mode,size,pad){
 const p=g.attributes.position,uv=g.attributes.uv,ids=Array.from(g.index?.array??Array.from({length:p.count},(_,i)=>i)),count=ids.length/3
 const labels=new Int32Array(count),parent=Array.from({length:count},(_,i)=>i),edges=new Map(),mat=new Int32Array(count)
 for(const group of g.groups)mat.fill(group.materialIndex,group.start/3,(group.start+group.count)/3)
 const find=x=>{while(parent[x]!==x){parent[x]=parent[parent[x]];x=parent[x]}return x}
 const use=mode==='preserve'
 if(use&&(!uv||!uv.array.every(v=>Number.isFinite(v)&&v>=-1e-6&&v<=1.000001)))bad('参数 UV 越界或缺失')
 const coords=[],a=new T.Vector3(),b=a.clone(),c=a.clone()
 for(let i=0;i<count;i++){
  const tri=ids.slice(i*3,i*3+3)
  a.fromBufferAttribute(p,tri[0]);b.fromBufferAttribute(p,tri[1]);c.fromBufferAttribute(p,tri[2])
  const n=b.sub(a).cross(c.sub(a)).normalize().toArray(),axis=n.map(Math.abs).indexOf(Math.max(...n.map(Math.abs)))
  labels[i]=use?0:mode==='faces'?i:2*axis+(n[axis]<0?1:0)
  for(let k=0;k<3;k++){
   const x=tri[k],y=tri[(k+1)%3],key=Math.min(x,y)*p.count+Math.max(x,y),other=edges.get(key)
   if(other!=null&&labels[i]===labels[other]&&mat[i]===mat[other])parent[find(i)]=find(other)
   edges.set(key,i)
   coords.push(use?[uv.getX(x),uv.getY(x)]:[p.getComponent(x,(axis+1)%3),p.getComponent(x,(axis+2)%3)*Math.sign(n[axis])])
  }
 }
 const charts=new Map(),islands=new Int32Array(count)
 for(let i=0;i<count;i++){
  const k=find(i)
  if(!charts.has(k))charts.set(k,{id:charts.size+1,min:[Infinity,Infinity],max:[-Infinity,-Infinity]})
  const r=charts.get(k);islands[i]=r.id
  for(const pair of coords.slice(i*3,i*3+3))for(let d=0;d<2;d++){r.min[d]=Math.min(r.min[d],pair[d]);r.max[d]=Math.max(r.max[d],pair[d])}
 }
 const boxes=[...charts.values()]
 if(!use){
  for(const r of boxes){r.w=r.max[0]-r.min[0];r.h=r.max[1]-r.min[1]}
  const sorted=[...boxes].sort((a,b)=>b.h-a.h||b.w-a.w)
  function pack(scale){
   let x=0,y=0,h=0
   for(const r of sorted){
    const w=Math.ceil(r.w*scale)+pad*2+1,t=Math.ceil(r.h*scale)+pad*2+1
    if(x+w>size){x=0;y+=h;h=0}
    if(w>size||y+t>size)return false
    r.x=x+pad+.5;r.y=y+pad+.5;r.scale=scale;x+=w;h=Math.max(h,t)
   }
   return true
  }
  let lo=0,hi=size/Math.max(...boxes.slice(0,50000).map(r=>Math.max(r.w,r.h)))
  for(let j=0;j<25;j++){const s=(hi+lo)*.5;if(pack(s))lo=s;else hi=s}
  if(!lo||!pack(lo))bad('图岛数量超过分辨率和边距预算',charts.size)
  coords.forEach((pair,i)=>{const r=boxes[islands[Math.floor(i/3)]-1];pair[0]=((pair[0]-r.min[0])*lo+r.x)/size;pair[1]=((pair[1]-r.min[1])*lo+r.y)/size})
 }
 return {ids,coords,boxes,islands,mat,mode}
}
export function raster({coords,islands},n,visit,beginTile){
 const face=new Int32Array(n*n).fill(-1),labels=new Int32Array(n*n),interior=new Uint8Array(n*n)
 let samples=0,overlap=0,shared=0
 // Keep face order within a tile so shared edges and cached AO cells are deterministic.
 const tileSize=visit?Math.min(n,128):n,cols=Math.ceil(n/tileSize)
 const bins=Array.from({length:cols*cols},()=>[])
 for(let f=0;f<islands.length;f++){
  const points=coords.slice(3*f,3*f+3)
  const range=k=>{
   const q=points.map(p=>Math.min(cols-1,Math.max(0,Math.floor((p[k]*n-.5)/tileSize))))
   return [Math.min(...q),Math.max(...q)]
  }
  const [x0,x1]=range(0),[y0,y1]=range(1)
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)bins[y*cols+x].push(f)
 }
 for(const [tile,faces] of bins.entries()){
  if(!faces.length)continue
  const x0=(tile%cols)*tileSize,y0=Math.floor(tile/cols)*tileSize
  beginTile?.(tile)
  for(const f of faces){
  const [[ax,ay],[bx,by],[cx,cy]]=coords.slice(3*f,3*f+3).map(p=>p.map(v=>v*n-.5))
  const ex=bx-ax,ey=by-ay,fx=cx-ax,fy=cy-ay,det=ex*fy-ey*fx
  if(Math.abs(det)<1e-10)bad('退化的 UV 三角形',f)
  for(let y=Math.max(y0,Math.ceil(Math.min(ay,by,cy)));y<=Math.min(y0+tileSize-1,n-1,Math.max(ay,by,cy));y++)
   for(let x=Math.max(x0,Math.ceil(Math.min(ax,bx,cx)));x<=Math.min(x0+tileSize-1,n-1,Math.max(ax,bx,cx));x++){
    const u=((x-ax)*fy-(y-ay)*fx)/det,v=((y-ay)*ex-(x-ax)*ey)/det,w=1-u-v,m=Math.min(u,v,w)
    if(m< -1e-7)continue
    const i=y*n+x
    if(face[i]!==-1){
     if(m>1e-7&&interior[i]||labels[i]!==islands[f])overlap++
     else shared++
     continue
    }
    face[i]=f;labels[i]=islands[f];interior[i]=+(m>1e-7);samples++
    visit?.(i,f,w,u,v)
   }
 }
 }
 if(overlap||!samples)bad('UV 内部重叠或空图',overlap)
 return {samples,face,labels,shared,overlap}
}
export async function atlas(g,options){
 const {size,paddingPx:pad}=options
 let r,last
 for(const mode of options.mode==='auto'?['preserve','charts','faces']:options.mode==='charts'?['charts','faces']:['preserve']){
  try{
   const l=layout(g,mode,size,pad),mask=raster(l,size)
   if(mask.samples<l.boxes.length||new Set(mask.labels).size-(mask.labels.includes(0)?1:0)<l.boxes.length)bad('存在未采样的岛')
   if(mode==='preserve'&&l.boxes.length>1){
    const labels=mask.labels.slice()
    for(let k=0;k<pad;k++){
     const prev=labels.slice()
     for(let i=0;i<labels.length;i++)if(prev[i])for(const j of [i-size,i+size,i%size?i-1:-1,i%size<size-1?i+1:-1]){
      if(j<0||j>=labels.length)continue
      if(labels[j]&&labels[j]!==prev[i])bad('参数岛之间边距不足')
      labels[j]=prev[i]
     }
    }
   }
   r=l;break
  }catch(e){if(e.code!=='UV_INVALID')throw e;last=e}
 }
 if(!r)throw last
 const tmp=remap(g,r.ids)
 tmp.setAttribute('uv',new T.Float32BufferAttribute(r.coords.flat(),2))
 await M.ready
 const t=computeMikkTSpaceTangents(tmp,M,true).attributes.tangent
 if(!t.array.every(Number.isFinite))bad('非有限切线')
 const seen=new Map(),orig=[],index=[],uv=[],tan=[]
 for(let j=0;j<r.ids.length;j++){
  const v=[t.getX(j),t.getY(j),t.getZ(j),t.getW(j)],f=Math.floor(j/3)
  const k=[r.ids[j],r.islands[f],r.mat[f],...r.coords[j],...v].join(',')
  if(!seen.has(k)){seen.set(k,orig.length);orig.push(r.ids[j]);uv.push(...r.coords[j]);tan.push(...v)}
  index.push(seen.get(k))
 }
 const geo=remap(g,orig)
 geo.setIndex(index);geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setAttribute('tangent',new T.Float32BufferAttribute(tan,4))
 return {...r,geo,orig,index}
}
