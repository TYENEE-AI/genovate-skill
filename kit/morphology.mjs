// Compare projected bodies, not parameter units or tessellation counts.
// See references/diversity.md for the biological and robotics analogues.
import {createHash} from 'node:crypto'
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
function half(points){
 const s=[]
 for(const v of points){
   while(s.length>1&&cross(s.at(-2),s.at(-1),v)<=0)s.pop()
   s.push(v)
 }
 s.pop();return s
}
export function describeMask(encoded){
 const bits=Buffer.from(encoded,'base64')
 const hit=(x,y)=>x>=0&&y>=0&&x<64&&y<64&&!!(bits[8*y+(x>>3)]&(1<<(x%8)))
 const pts=[],edge=[]
 let x0=64,x1=-1,y0=64,y1=-1,perimeter=0
 for(let x=0;x<64;x++){
   let top=64,bot=-1
   for(let y=0;y<64;y++)if(hit(x,y)){
     x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)
     top=Math.min(top,y);bot=y
     pts.push([x,y])
     perimeter+=4-2*hit(x-1,y)-2*hit(x,y-1)
   }
   if(bot>=0)edge.push([x,top],[x,bot+1],[x+1,top],[x+1,bot+1])
 }
 if(!pts.length)throw Object.assign(new Error('没有可测剪影'),{code:'EMPTY_VIEW'})
 edge.sort((a,b)=>a[0]-b[0]||a[1]-b[1])
 const hull=[...half(edge),...half(edge.reverse())]
 const area=Math.abs(hull.reduce((s,p,i)=>s+cross([0,0],p,hull[(i+1)%hull.length]),0))/2
 const w=x1-x0+1,h=y1-y0+1,n=pts.length
 let symX=0,symY=0
 const density=Array(36).fill(0)
 for(const [x,y] of pts){
   symX+=+hit(x0+x1-x,y);symY+=+hit(x,y0+y1-y)
   density[Math.floor(6*(x-x0)/w)+6*Math.floor(6*(y-y0)/h)]+=1/n
 }
 return {aspect:Math.log(w/h),solidity:n/area,roundness:4*Math.PI*n/(perimeter*perimeter),
   fill:n/(w*h),symmetry:[symX/n,symY/n],density,size:Math.sqrt(n)/64}
}
export function bodyGeometry(root){
 const hash=createHash('sha256'),used=new Map()
 root.traverse(o=>{
   hash.update(JSON.stringify([o.name,o.parent?.name,o.position.toArray(),o.quaternion.toArray(),o.scale.toArray()]))
   if(!o.isMesh)return
   const g=o.geometry
   if(!used.has(g)){
     const h=createHash('sha256')
     for(const attr of [g.index,g.attributes.position,...g.morphAttributes.position??[]])if(attr)h.update(attr.array)
     used.set(g,h.digest('hex'))
   }
   hash.update(JSON.stringify([o.name,o.parent?.name,used.get(g)]))
 })
 return hash.digest('hex')
}
export function structure(root,clip){
 const moving=new Set(clip.tracks.map(t=>t.name.split('.')[0]))
 let branches=0,leaves=0,depth=0
 function visit(o,d){
   const count=d+Number(moving.has(o.name)),children=o.children.map(c=>visit(c,count)).filter(Boolean)
   if(children.length>1)branches+=children.length-1
   if(moving.has(o.name)&&!children.length)leaves++
   depth=Math.max(depth,count)
   return !!children.length||moving.has(o.name)
 }
 visit(root,0)
 return {branches,leaves,depth,joints:moving.size}
}
const abs=Math.abs,mean=x=>x.reduce((s,v)=>s+v,0)/Math.max(1,x.length)
const cache=new WeakMap()
function features(s){
 if(!cache.has(s))cache.set(s,[...s.masks,...s.metrics.projections??[]].map(describeMask))
 return cache.get(s)
}
export function morphologicalDistance(a,b){
 const left=features(a),right=features(b)
 if(left.length!==right.length)throw Error('Mismatched projection sets')
 const diffs=left.map((x,i)=>{
   const y=right[i],mass=x.density.reduce((s,v,j)=>s+abs(v-y.density[j]),0)/2
   const symmetry=mean(x.symmetry.map((v,j)=>abs(v-y.symmetry[j])))
   return .31*mass+.16*Math.min(1,abs(x.aspect-y.aspect))+.16*abs(x.solidity-y.solidity)+.10*abs(x.roundness-y.roundness)+.09*abs(x.fill-y.fill)+.10*symmetry+.08*abs(x.size-y.size)
 })
 const body=a.metrics.structure,other=b.metrics.structure
 const graph=body&&other?mean(Object.keys(body).map(k=>abs(body[k]-other[k])/Math.max(1,body[k],other[k]))):0
 return .65*mean(diffs)+.35*Math.max(...diffs)+.12*graph
}
export function separation(a,b,evidence,mode){
 const x=morphologicalDistance(a,b)
 const outline=mean(evidence.frames)*.65+evidence.silhouette*.35
 const motion=Math.min(1,evidence.events/Math.max(.01,a.metrics.duration)+evidence.trajectory*5)
 const appearance=mode==='surface'?Math.min(1,evidence.material*3):0
 if(mode==='behavior')return .4*outline+.6*motion
 return .56*x+.38*outline+.06*motion+.12*appearance
}
