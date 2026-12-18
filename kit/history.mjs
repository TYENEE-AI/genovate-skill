import {createHash} from 'node:crypto'
import {voids} from './silhouette.mjs'
import {describeMask} from './morphology.mjs'
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const quant=x=>Math.round(1000*x)
export function signature(shot,mode,span){
 const m=shot.metrics
 const frames=[...shot.masks,...m.projections??[]]
 const shape=frames.flatMap(mask=>{
  const x=describeMask(mask),h=voids(mask)
  return [x.aspect,x.solidity,x.fill,x.symmetry[0],x.symmetry[1],Math.min(1,h.length/4),h[0]?.area??0,...x.density.map(v=>v*8)]
 })
 const graph=Object.fromEntries(Object.entries({...m.structure,...m.graph}).sort())
 const tracks=m.traces.flatMap(({points})=>points.flatMap(p=>p.map((x,j)=>(x-points[0][j])/span)))
 const phase=[...m.relayTimes,...m.signal?.flat()??[]]
 const schedule=shot.pictures.map(({view,t,clip})=>[view,t,clip])
 const descriptor={schema:2,protocol:digest([mode,m.fidelity,schedule,span,m.calibration]),shape:shape.map(quant),graph,tracks:tracks.map(quant),phase:phase.map(quant)}
 if(mode==='surface'&&shot.fabric)descriptor.surface=digest(shot.fabric)
 descriptor.exact=digest([frames,tracks,phase,graph,descriptor.surface])
 return descriptor
}
const gap=(a,b)=>!a?.length||a.length!==b?.length?null:a.reduce((s,x,i)=>s+Math.abs(x-b[i]),0)/(1000*a.length)
export function nearest(a,history){
 let best=null
 for(const b of history){
  if(!b||b.schema!==a.schema||b.protocol!==a.protocol)continue
  const keys=[...new Set([...Object.keys(a.graph),...Object.keys(b.graph)])]
  const gd=keys.length?keys.reduce((s,k)=>s+Math.abs((a.graph[k]??0)-(b.graph[k]??0))/Math.max(1,a.graph[k]??0,b.graph[k]??0),0)/keys.length:null
  const terms=[gap(a.shape,b.shape),gd,gap(a.tracks,b.tracks),gap(a.phase,b.phase),a.surface&&b.surface?Number(a.surface!==b.surface):null].filter(Number.isFinite)
  if(!terms.length)continue
  const distance=terms.reduce((s,v)=>s+v,0)/terms.length
  const exact=a.exact===b.exact
  if(exact)return {id:b.id,distance:0,exact}
  if(!best||distance<best.distance)best={id:b.id,distance,exact}
 }
 return best
}
