// Sparse material wakes. Readers sample last commit, geometry supplies the writers.
// Position and flow are in artwork units. The fixed solver tick owns all history.
import {Vector3} from 'three'
import {approach} from '../vendor/machine-skill/math.mjs'
import {fieldAt} from './field.mjs'
const point=(probe,bones)=>new Vector3(...probe.at).applyMatrix4(bones[probe.index])
const clamp=x=>Math.max(0,Math.min(1,x))
export function sampleExchange(t,s,bones,auto){
 const a=t.exchange
 if(!a||a.enabled===false||s.mode==='stop')return
 const pos=a.probes.map(r=>point(r,bones))
 const flow=pos.map(p=>fieldAt(t,s,p).getComponent(a.axis))
 const sum={}
 for(const [i,p] of a.probes.entries()){
  const k=p.channel
  if(k in s.owned||p.muted)continue
  const difference=flow[i]-(p.pair!=null?flow[p.pair]:0)
  sum[k]=(sum[k]??0)+p.response*difference
 }
 for(const [k,v] of Object.entries(sum)){
  const x=auto[k]??s.input[k]
  auto[k]=approach(x,clamp(x+v),a.lag??.19,1/60)
 }
 s.localFlow=flow
}
export function commitExchange(t,s,bones,advance){
 const a=t.exchange
 if(!a||a.enabled===false)return
 if(advance&&s.mode!=='stop'){
  const points=a.probes.map(p=>point(p,bones).toArray())
  const flow=t.flow??[0,0,0],decay=Math.exp(-1/(60*a.life))
  const cells=a.write===false?[]:(s.parcels??[]).filter(c=>Math.abs(c.v)>.001)
  for(const c of cells){
   c.v*=decay
   for(let j=0;j<3;j++)c.p[j]+=flow[j]/60
   c.p[a.axis]+=c.v/60
  }
  if(s.lastPorts&&a.write!==false){
   for(const [i,r] of a.probes.entries()){
    if(!r.emit||r.muted)continue
    const delta=points[i][a.stroke]-s.lastPorts[i][a.stroke]
    const v=Math.min(.16,Math.max(-.16,delta*r.emit))
    if(Math.abs(v)>.001)cells.push({v,p:points[i].slice()})
   }
  }
  s.parcels=cells.slice(-80);s.lastPorts=points
 }
 s.result.localFlow=s.localFlow??[]
 s.result.wake=(s.parcels??[]).reduce((x,c)=>x+Math.abs(c.v),0)
}
