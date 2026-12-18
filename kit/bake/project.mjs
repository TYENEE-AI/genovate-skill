import * as T from 'three'
import {PNG} from 'pngjs'
import {raster} from './atlas.mjs'
import {check,digest,relief} from './groups.mjs'
import {occlusion} from './occlusion.mjs'
const V=T.Vector3,byte=x=>Math.round(255*Math.min(1,Math.max(0,x)))
const png=(n,data)=>PNG.sync.write({width:n,height:n,data},{colorType:6,deflateLevel:3})
const percentile=a=>a.sort((x,y)=>x-y)[Math.max(0,Math.ceil(.95*a.length)-1)]
const linear=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4
const hash=x=>((Math.imul(x^x>>>16,0x45d9f3b)>>>0)%65536)/65536
function sample(a,i,j,k,u,v,w,d){return u*a.getComponent(i,d)+v*a.getComponent(j,d)+w*a.getComponent(k,d)}
function vector(out,...args){return out.set(sample(...args,0),sample(...args,1),sample(...args,2))}
function shade(hit,g,base){
 const {s,h,N}=hit,m=g.materials?.[s.materialId]??s.material??{},rgb=m.color??base
 let c=[...rgb],rough=m.roughness??.42,metal=m.metalness??.14
 const point=h.point,uv=h.uv
 if(m.grain&&uv){
  const gr=m.grain*Math.sin(uv.x*2*Math.PI*177+Math.sin(uv.y*113))*Math.cos(2*Math.PI*uv.y*51)
  rough+=gr;c=c.map(x=>x*(1+gr*.3))
 }
 for(const d of g.decals??[]){
  if(d.source&&d.source!==s.id)continue
  const n=new V(...d.normal).normalize(),offset=point.clone().sub(new V(...d.center))
  if(N.dot(n)<(d.minDot??.55)||Math.abs(offset.dot(n))>d.depth)continue
  const x=new V(...d.up).cross(n).normalize(),y=n.clone().cross(x),a=offset.dot(x)/d.width,b=offset.dot(y)/d.height
  if(Math.max(Math.abs(a),Math.abs(b))>.5||d.shape==='ellipse'&&a*a+b*b>.25)continue
  const alpha=d.opacity??1
  c=c.map((x,i)=>T.MathUtils.lerp(x,d.color[i],alpha));rough=T.MathUtils.lerp(rough,d.roughness??rough,alpha)
 }
 check([...c,rough,metal].length===5&&[...c,rough,metal].every(Number.isFinite),s.id,'材质参数无效')
 return {c,rough,metal}
}
export function project(g,grp,l,scale,meta){
 const {sources,span,low}=grp,n=g.uv.size,total=n*n,start=performance.now()
 const maps=Array.from({length:3},()=>Buffer.alloc(total*4,255)),[color,normal,orm]=maps,heat=Buffer.alloc(total*4),identity=Buffer.alloc(total*4)
 const {position,normal:norm,tangent}=l.geo.attributes,uv=grp.base.attributes.uv
 const front=span*g.cage.front*scale,back=span*g.cage.back*scale,ray=new T.Ray(),P=new V(),N=new V(),X=new V(),Y=new V()
 const baseColor=low.material.color.clone().convertLinearToSRGB().toArray(),expected=new Map((g.criticalMasks??[]).map(k=>[k,{samples:0,misses:0}]))
 const sourceCounts={},materialCounts={},materials=[...new Set(sources.map(x=>x.s.materialId))],trees=sources.filter(x=>x.s.recipe!=='copyLow'||sources.every(y=>['registered','copyLow'].includes(y.s.recipe))).map(x=>x.bvh)
 const rejected={back:0,depth:0,ambiguous:0,noHit:0,forbidden:0},rays={projection:0,short:0,long:0},allowed=new Set(g.allowedMaterials??materials)
 const aoCache=new Map(),world=new Float32Array(total*3),selected=new Int32Array(total),zmap=new Float32Array(total)
 let tiles=0,hits=0,wrongSource=0,wrongMaterial=0,variance=0,aoPoints=0
 const {samples,labels,shared,overlap}=raster(l,n,(i,f,u,v,w)=>{
  const [a,b,c]=l.index.slice(f*3,f*3+3),args=[a,b,c,u,v,w],orig=[l.orig[a],l.orig[b],l.orig[c],u,v,w]
  vector(P,position,...args);vector(N,norm,...args).normalize()
  vector(X,tangent,...args).addScaledVector(N,-X.dot(N)).normalize()
  Y.crossVectors(N,X).multiplyScalar(sample(tangent,...args,3)<0?-1:1)
  ray.origin.copy(P).addScaledVector(N,front);ray.direction.copy(N).negate()
  const U=uv?sample(uv,...orig,0):0,W=uv?sample(uv,...orig,1):0
  let best,truth
  for(const src of sources){
   const {s,priority,bvh,geo}=src,copy=s.recipe==='copyLow',registered=s.recipe==='registered'
   const amount=copy?0:registered?1:Math.abs(relief(s,U,W))
   if(!copy&&!registered&&amount<(s.threshold??.08))continue
   if(!copy&&!registered&&amount>=(s.criticalThreshold??.65)&&(!truth||priority>truth.priority))truth=src
   if(registered&&s.mask&&U>=s.mask[0]&&U<=s.mask[2]&&W>=s.mask[1]&&W<=s.mask[3])truth=src
   if(!allowed.has(s.materialId)){rejected.forbidden++;continue}
   rays.projection++
   let h=bvh.raycastFirst(ray,T.DoubleSide,0,front+back)
   if(!h)continue
   const valid=h=>h.face.normal.dot(N)>(s.minDot??.08)&&(!copy||Math.abs(h.distance-front)<span*1e-5)
   if(!valid(h)){
    if(h.face.normal.dot(N)<=.08)rejected.back++;else rejected.depth++
    h=bvh.raycast(ray,T.DoubleSide,0,front+back).sort((a,b)=>a.distance-b.distance||a.faceIndex-b.faceIndex).slice(0,12).find(valid)
    if(!h)continue
   }
   if(best&&best.priority===priority&&Math.abs(h.distance-best.h.distance)<1e-7*span)rejected.ambiguous++
   if(best&&(priority<best.priority||priority===best.priority&&h.distance>=best.h.distance))continue
   const H=copy?N.clone():(h.normal??h.face.normal).clone().normalize()
   if(H.dot(N)<0)H.negate()
   best={s,h,N:H,priority,ordinal:src.ordinal}
  }
  const key=truth?.s.id,critical=expected.get(key)
  if(critical)critical.samples++
  const wrong=!!truth&&best?.s.id!==key
  if(wrong){wrongSource++;if(critical)critical.misses++}
  if(truth&&best?.s.materialId!==truth.s.materialId)wrongMaterial++
  const k=i*4
  heat.set(!best||wrong?[243,47,20,255]:[29,178,148,255],k)
  if(!best){rejected.noHit++;return}
  const {s,h,N:H,ordinal}=best
  identity.set([ordinal+1,materials.indexOf(s.materialId)+1,h.faceIndex%256,255],k)
  selected[i]=ordinal+1;zmap[i]=front-h.distance
  sourceCounts[s.id]=(sourceCounts[s.id]??0)+1;materialCounts[s.materialId]=(materialCounts[s.materialId]??0)+1
  const {c:rgb,rough,metal}=shade(best,g,baseColor)
  color.set(rgb.map((x,j)=>byte(T.MathUtils.lerp(baseColor[j],x,g.mix?.color??1))),k)
  const reliefNormal=g.mix?.normal==null?H:N.clone().lerp(H,g.mix.normal).normalize()
  const enc=[reliefNormal.dot(X),reliefNormal.dot(Y),reliefNormal.dot(N)].map(x=>byte(x*.5+.5))
  normal.set(enc,k)
  const decoded=new V().addScaledVector(X,enc[0]/127.5-1).addScaledVector(Y,enc[1]/127.5-1).addScaledVector(N,enc[2]/127.5-1).normalize()
  decoded.toArray(world,i*3)
  const step=n>=512?4:n>=128?2:1,x=i%n,y=Math.floor(i/n),cell=Math.floor(y/step)*n+Math.floor(x/step)
  const id=cell+total*ordinal,prev=aoCache.get(id)
  let ao
  if(prev&&prev.island===l.islands[f]&&prev.n.dot(H)>.985&&prev.p.distanceTo(h.point)<span*step*2/n&&Math.abs(prev.depth-zmap[i])<.002*span)ao=prev.ao
  else{
   const seed=hash(meta.seed+i+ordinal*263+h.faceIndex),r=Math.min(g.ao?.radius??.055,(g.ao?.wall??1)*.45)*span
   const short=occlusion(trees,h.point,H,r*.22,8,seed),long=occlusion(trees,h.point,H,r,16,seed+.3)
   rays.short+=8;rays.long+=16
   if(long.variance>.055||critical&&long.variance>.018){
    long.ao=occlusion(trees,h.point,H,r,32,seed).ao;rays.long+=32
   }
   ao=.35*short.ao+.65*long.ao
   variance+=long.variance;aoPoints++
   aoCache.set(id,{p:h.point,n:H,ao,island:l.islands[f],depth:zmap[i]})
  }
  orm.set([byte(1-(1-ao)*(g.mix?.ao??1)),byte(rough),byte(metal)],k);hits++
 },()=>{aoCache.clear();tiles++})
 const criticalMisses=[...expected.values()].reduce((a,b)=>a+b.misses,0),criticalCoverage=Math.min(1,...[...expected.values()].map(x=>x.samples?1-x.misses/x.samples:0))
 const coverageRaw=hits/samples,seam=seams(l,n,world,color,selected)
 const live=labels.slice()
 for(let round=0;round<g.uv.paddingPx;round++){
  const prev=live.slice()
  for(let i=0;i<total;i++)if(!prev[i]){
   const neighbors=[i-n,i+n,i%n?i-1:-1,i%n<n-1?i+1:-1].filter(j=>prev[j])
   const j=neighbors[0]
   if(j===undefined||neighbors.some(k=>prev[k]!==prev[j]))continue
   live[i]=prev[j]
   for(const buf of maps)buf.copy(buf,i*4,j*4,j*4+4)
  }
 }
 const images=maps.map(b=>png(n,b))
 const passed=coverageRaw>=.995&&criticalCoverage>=.999&&!wrongSource&&!wrongMaterial&&!rejected.forbidden&&(!seam.samples||seam.normalP95<=(g.seamLimit??5)&&seam.linearP95<=.03)
 const report={...meta,group:g.id,owner:g.owner,low:g.low,method:'projection93',status:passed?'passed':'failed',coverage:coverageRaw,coverageRaw,criticalCoverage,criticalMisses,critical:Object.fromEntries(expected),wrongSource,wrongMaterial,materials,sourceCounts,materialCounts,sources:sources.map(({s,faces,hash})=>({id:s.id,materialId:s.materialId,faces,hash})),rejected,rays,tiles,tileSize:Math.min(128,n),cache:'miss',aoPoints,variance:variance/Math.max(1,aoPoints),samples,shared,overlap,seam,mirrored:grp.mirrored,uv:{mode:l.mode,islands:l.boxes.length,size:n,paddingPx:g.uv.paddingPx,vertices:l.orig.length},mapHashes:maps.map(digest),pngBytes:images.reduce((s,b)=>s+b.length,0),ms:Math.round(performance.now()-start),rss:process.memoryUsage().rss}
 return {report,images,heat:png(n,heat),identity:png(n,identity)}
}
function seams(l,n,world,color,selected,radius=0){
 const a=l.geo.attributes,p=a.position,keys=new Map(),angles=[],diff=[]
 let split=0
 const nearest=(x,y)=>{
  for(let r=0;r<=radius;r++)for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){
   if(Math.max(Math.abs(i),Math.abs(j))!==r||x+i<0||x+i>=n||y+j<0||y+j>=n)continue
   const k=(y+j)*n+x+i
   if(selected[k])return k
  }
  return -1
 }
 for(let i=0;i<p.count;i++){
  const key=[p,a.normal].flatMap(b=>[b.getX(i),b.getY(i),b.getZ(i)]).map(x=>Math.round(x*1e5)).join('/')
  const x=Math.max(0,Math.min(n-1,Math.floor(a.uv.getX(i)*n))),y=Math.max(0,Math.min(n-1,Math.floor(a.uv.getY(i)*n))),k=nearest(x,y)
  if(k<0)continue
  if(!keys.has(key)){keys.set(key,k);continue}
  const j=keys.get(key)
  if(j===k)continue
  if(selected[j]!==selected[k]){split++;continue}
  angles.push(new V().fromArray(world,3*j).angleTo(new V().fromArray(world,3*k))*180/Math.PI)
  diff.push(Math.max(...[0,1,2].map(d=>Math.abs(linear(color[j*4+d]/255)-linear(color[k*4+d]/255)))))
 }
 if(!angles.length&&!radius)return seams(l,n,world,color,selected,2)
 return {samples:angles.length,searchPx:radius,split,normalP95:percentile(angles)??null,linearP95:percentile(diff)??null}
}
