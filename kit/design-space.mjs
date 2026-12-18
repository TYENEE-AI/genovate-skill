import path from 'node:path'
import {preview,distance} from './concept.mjs'
import {describeMask} from './morphology.mjs'
import {voids} from './silhouette.mjs'
import {requireThat as check} from './scene.mjs'
import {load,copy,allowed,validate,delta} from './studio.mjs'
import {verifyLocks} from './evolve.mjs'
const mean=a=>a.reduce((s,x)=>s+x,0)/Math.max(a.length,1)
function describe(shot){
 const frames=shot.masks.map(mask=>{
  const {aspect,solidity,fill,density}=describeMask(mask)
  return {aspect,solidity,fill,density,holes:voids(mask).length}
 })
 const travel=shot.masks.slice(4).map((m,i)=>distance([m],[shot.masks[i%4]]))
 return {frames,travel,topology:shot.metrics.topology}
}
function apart(a,b){
 const motion=mean(a.travel.map((x,i)=>Math.abs(x-b.travel[i])))
 const outline=mean(a.frames.map((x,i)=>{
  const y=b.frames[i]
  return (.25*Math.abs(x.aspect-y.aspect)+.25*Math.abs(x.solidity-y.solidity)+.2*Math.abs(x.fill-y.fill)+.15*x.density.reduce((s,v,j)=>s+Math.abs(v-y.density[j]),0)+.1*Number(x.holes!==y.holes))
 }))
 const structural=Number(JSON.stringify(a.topology)!==JSON.stringify(b.topology))
 return {outline,motion,structural,score:Math.min(1,outline+.4*motion+.14*structural)}
}
export async function concepts({p,r,base,log,v,dir,state}){
 const independent=v.candidate??[],strict=!!independent.length||!!r.principles
 check(independent.length<=5,'NO_VARIATION','一次最多五个独立原理。')
 const proposals=independent.length?independent.map((source,i)=>({...r.principles?.[i],source})):r.principles??r.concepts??p.config.concepts
 check(proposals?.length&&(!strict||proposals.length<=5),'NO_VARIATION','请先给出几种构造和运动原理。')
 const pool=[],anchor=describe(base),all=proposals.slice(0,6)
 let attempts=0
 for(const [i,item] of all.entries()){
  const {title,description,risk,values={},refine=[],principle}=Array.isArray(item)?{title:item[0],description:item[1],risk:item[2],values:item[3]}:item
  const source=independent[i]
  const project=source?await load(source):p
  if(source){
   check(!r.locks?.length&&!r.preserve?.length&&!p.lineage?.locks?.length,'LOCK_CONFLICT','跨工程方案不能继承未映射的性状锁。')
   check(project.config.span===p.config.span&&JSON.stringify(project.config.center)===JSON.stringify(p.config.center),'OBSERVATION_MISMATCH','各原理须共享取景中心与尺度。')
  }
  const variants=[{ratio:1,values}]
  if(refine.length)for(const x of refine.slice(0,2))variants.push({ratio:1,values:{...values,...x}})
  else if(Object.keys(values).length)variants.push({ratio:.8,values})
  for(const trial of variants){
   if(attempts>=12-(all.length-i-1))break
   attempts++
   const label=title??project.brief.design?.concept??project.brief.id
   try{
    const genome=structuredClone(project.genome)
    for(const [k,x] of Object.entries(trial.values)){
     const t=project.config.traits[k]
     check(t,'NO_ADAPTER','没有这个性状 '+k)
     genome[k]=t.kind==='integer'?x:genome[k]+trial.ratio*(x-genome[k])
    }
    validate(project,genome)
    if(r.locks?.length||r.preserve?.length)verifyLocks(project,r,genome)
    const shot=await preview(project,genome,{layout:true})
    allowed(shot.metrics,r.constraints)
    const signature=describe(shot),diff=apart(signature,anchor)
    const entry={title:label,ratio:trial.ratio,difference:distance(shot.masks,base.masks),...diff,framing:shot.metrics.framing}
    log.push(entry)
    if(entry.difference<.012||strict&&diff.outline<.028&&(!diff.structural||diff.motion<.05)){
     entry.rejected='缺少可辨别的形态或运动差异';continue
    }
    const refs=Object.values(shot.metrics.reference?.details??{})
    const fit=refs.length?refs.reduce((s,x)=>s+x.iou*(x.weight??1),0)/refs.reduce((s,x)=>s+(x.weight??1),0):0
    const quality=.3*fit+.12*Math.min(1,shot.metrics.framing.minMargin*12)+.1*mean(signature.travel)
    pool.push({entry,signature,quality,source,project,node:{id:'C'+(i+1),title:label,principle:principle??label,description:description??project.brief.behavior.verb,risk:risk??project.brief.design?.tradeoff,genome,operations:delta(project,genome),...shot}})
   }catch(e){if(!e.code)throw e;log.push({title:label,ratio:trial.ratio,error:e.message,code:e.code})}
  }
 }
 const chosen=[]
 while(chosen.length<3){
  let best
  for(const x of pool){
   if(chosen.some(y=>y.node.id===x.node.id||y.node.principle===x.node.principle))continue
   const diffs=[anchor,...chosen.map(y=>y.signature)].map(y=>apart(x.signature,y))
   if(diffs.some(d=>strict?d.outline<.028&&(!d.structural||d.motion<.05):d.score<.009))continue
   const score=x.quality+Math.min(...diffs.map(d=>d.score))
   if(!best||score>best.score)best={...x,score}
  }
  if(!best)break
  best.entry.selected=best.node.id
  if(best.source){
   copy(best.project.source,path.join(dir,'directions',best.node.id))
   best.node.independent=true
   best.node.parents=[best.project.brief.id+'@'+best.project.brief.revision]
  }
  chosen.push(best)
 }
 for(const x of pool)if(!x.entry.selected)x.entry.rejected='同一原理已有代表、差异不足或综合排序靠后'
 state.designSpace={attempts,principles:chosen.map(x=>x.node.principle),mode:strict?'principles':'proportions'}
 return chosen.map(x=>x.node)
}
