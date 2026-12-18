// Select the group jointly. At most 12 choose 4 subsets, no extra geometry builds.
import {distance} from './concept.mjs'
import {separation} from './morphology.mjs'
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length
export function cohort(pool,refs,compare,mode,returnToHistory){
 const cache=new WeakMap()
 function pair(a,b){
  if(!cache.has(a))cache.set(a,new WeakMap())
  const saved=cache.get(a)
  if(saved.has(b))return saved.get(b)
  const e=compare(a,b),base=separation(a,b,e,mode)
  const alt=a.metrics.projections
  const other=alt?.length&&alt.length===b.metrics.projections?.length?distance(alt,b.metrics.projections):null
  const x=mode==='shape'?.42*base+.38*mean(e.frames)+.2*(other??base):base
  saved.set(b,x)
  if(!cache.has(b))cache.set(b,new WeakMap())
  cache.get(b).set(a,x)
  return x
 }
 const cost=x=>returnToHistory||!x.history?1:.82+.18*Math.min(1,x.history.distance/.035)
 return function select(accepted,remaining){
  const represented=new Set(accepted.map(x=>x.lane))
  const fresh=pool.filter(x=>!x.tried&&!represented.has(x.lane))
  const candidates=fresh.length?fresh:pool.filter(x=>!x.tried)
  const size=Math.min(remaining,4-accepted.length,candidates.length)
  let best
  function visit(at,set){
   if(set.length<size){
    for(let i=at;i<candidates.length;i++)visit(i+1,[...set,candidates[i]])
    return
   }
   const group=[...accepted,...set],counts=refs.map((_,i)=>group.filter(x=>x.line===i).length)
   const imbalance=Math.max(...counts)-Math.min(...counts)
   if(best&&imbalance>best.imbalance)return
   const gaps=group.map(x=>{
    const peers=group.filter(y=>y!==x).map(y=>pair(x.sample,y.sample))
    const parent=Math.min(...refs.map(r=>pair(r,x.sample)))
    const gap=peers.length?.62*Math.min(...peers)+.16*mean(peers)+.22*Math.min(parent,mean(peers)):parent
    return gap*cost(x)
   })
   const score=.72*mean(gaps)+.28*Math.min(...gaps)
   if(!best||imbalance<best.imbalance||score>best.score)best={set,score,imbalance}
  }
  visit(0,[])
  for(const x of best.set){
   x.gap=Math.min(...[...refs,...accepted.map(y=>y.sample)].map(y=>pair(x.sample,y)))*cost(x)
   x.represented=accepted.filter(y=>y.line===x.line).length
  }
  return best.set.sort((a,b)=>a.represented-b.represented||b.gap-a.gap||a.attempt-b.attempt)[0]
 }
}
