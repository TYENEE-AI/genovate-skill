import {preview,distance} from './concept.mjs'
import {requireThat as check} from './scene.mjs'
import {PNG} from 'pngjs'

// Only directly comparable observations can enter the same gallery.
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
export async function observation(p,parents,keys,request,offset=0){
 const rules=p.observation?.traits??{},groups=new Map(),skip=[]
 for(const key of keys){
   const rule=rules[key]??{}
   if(!parents.every(g=>Object.entries(rule.requires??{}).every(([k,x])=>g[k]===x))){
     skip.push({key,requires:rule.requires});continue
   }
   const id=[rule.clip,rule.view,rule.track].join('/')
   if(!groups.has(id))groups.set(id,{...rule,keys:[]})
   groups.get(id).keys.push(key)
 }
 const entries=[...groups.values()]
 check(entries.length,'NO_EDITABLE_TRAIT','当前动作未开启，请先确认是否启用 '+JSON.stringify(skip))
 // Undeclared legacy adapters: probe animation channels once on a bounded set.
 let scanned
 if(entries.length===1&&!entries[0].clip&&!p.config.clip&&!p.config.relay){
   const scan=g=>preview(p,g,{plan:{scan:true,skipFit:true}})
   const a=await scan(parents[0])
   if(a.metrics.available.length===1)scanned=a
   if(a.metrics.available.length>1){
     const changed=new Set()
     for(const key of entries[0].keys.slice(0,3)){
       const {min,max}=p.config.traits[key],val=parents[0][key]
       try{
         const b=await scan({...parents[0],[key]:val-min>max-val?min:max})
         for(const name of a.metrics.available)if(b.channels[name]&&!same(a.channels[name],b.channels[name]))changed.add(name)
       }catch(e){if(!e.code)throw e}
     }
     if(changed.size)entries[0].clip=[...changed][0]
   }
 }
 const chosen=Array.from({length:Math.min(2,entries.length)},(_,i)=>entries[(offset+i)%entries.length])
 const ruleset=chosen.flatMap(g=>g.keys)
 const primary={...chosen[0],skipFit:!request.constraints?.some(x=>x.metric.startsWith('iou.')),extra:chosen.slice(1).map(x=>({...x,clip:x.clip??p.config.clip}))}
 primary.diversity=true;primary.behaviorOnly=!!request.behaviorOnly
 const ref=scanned??await preview(p,parents[0],{plan:{...primary,extra:undefined}})
 primary.clip??=ref.metrics.clip
 for(const g of primary.extra)g.clip??=ref.metrics.available[0]
 // Freeze timestamps to the parent even when duration is itself a trait.
 for(const g of [primary,...primary.extra]){
   if(g.phases){
     const d=g.clip===primary.clip?ref.metrics.duration:(await preview(p,parents[0],{plan:g})).metrics.duration
     g.seconds=g.phases.map(t=>t*d)
   }
 }
 const info={keys:ruleset,plan:primary,skip,deferred:keys.filter(k=>!ruleset.includes(k))}
 if(!primary.extra.length&&ref.metrics.structure&&(!scanned||primary.skipFit))Object.defineProperty(info,'proxy',{value:ref})
 return info
}
const rgbCache=new WeakMap()
function pixels(shot){
 if(!rgbCache.has(shot))rgbCache.set(shot,PNG.sync.read(Buffer.from(shot.fabric,'base64')).data)
 return rgbCache.get(shot)
}
export function compare(a,b,span,{surface=false}={}){
 check(a.metrics.fidelity===b.metrics.fidelity&&same(a.pictures.map(({clip,view,t})=>[clip,view,t]),b.pictures.map(({clip,view,t})=>[clip,view,t])),'OBSERVATION_MISMATCH','请在同一精度和镜头下比较。')
 const frames=a.masks.map((m,i)=>distance([m],[b.masks[i]]))
 const silhouette=Math.max(...frames)
 const trajectory=Math.max(0,...a.metrics.traces.map(({points},k)=>{
   const travel=points.map((v,i)=>v.map((x,j)=>x-b.metrics.traces[k].points[i][j]))
   return Math.max(0,...travel.flatMap(u=>travel.map(v=>Math.hypot(...v.map((x,j)=>x-u[j]))/span)))
 }))
 const signal=m=>[...m.relayTimes,...m.signal?.flat()??[]]
 const ta=signal(a.metrics),tb=signal(b.metrics)
 const events=ta.length===tb.length?Math.max(0,...ta.map((t,i)=>Math.abs(t-tb[i]))):0
 let material=0
 if(surface&&a.fabric&&b.fabric&&a.fabric!==b.fabric){
   const x=pixels(a),y=pixels(b)
   for(let i=0;i<x.length;i++)material+=Math.abs(x[i]-y[i])
   material/=x.length*255
 }
 const score=Math.max(silhouette/.023,trajectory/.002,events/.06,material/.025)
 return {frames,silhouette,trajectory,events,material,score}
}
export function cover(shots,span){
 const frames=shots[0].masks.map(()=>0)
 for(const other of shots.slice(1))compare(shots[0],other,span).frames.forEach((d,i)=>frames[i]+=d)
 return frames.indexOf(Math.max(...frames))
}
