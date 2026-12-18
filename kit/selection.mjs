import {applyEdit,ruleEdits,directions,protectedParts} from './variation.mjs'
import {signature,nearest} from './history.mjs'
import {proposals} from './modules.mjs'
import {optional} from './artifact.mjs'
import {createHash} from 'node:crypto'
import {requireThat as check} from './scene.mjs'
import {locks,plan,verifyLocks} from './evolve.mjs'
import {validate,allowed,delta} from './studio.mjs'
import {preview} from './concept.mjs'
import {repair,eventProof} from './inherit.mjs'
import {observation,compare,cover} from './observe.mjs'

import {cohort} from './cohort.mjs'
export const fingerprint=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
function step(p,r,keys,slot,attempt,seed){
 let stream=seed
 const random=()=>((stream=(Math.imul(stream,1664525)+1013904223)>>>0)/4294967296)
 const genome=structuredClone(p.genome),repairs=[],index=keys.length===2?Math.floor(attempt/2)%2:(slot+Math.floor(attempt/4))%keys.length
 const fields=[keys[index]]
 if(keys.length===2?attempt%8>=4:keys.length>1&&attempt%3!==0)fields.push(keys[(index+1+Math.floor(random()*(keys.length-1)))%keys.length])
 const [lo,hi]=r.narrow?[.06,.14]:keys.length===2?(attempt<4?[.62,.93]:[.31,.62]):[[.18,.28],[.37,.56],[.67,.96]][attempt%3]
 for(const k of fields){
   const t=p.config.traits[k],x=genome[k]
   const [a,b]=r.ranges?.[k]??[t.min,t.max]
   check(a>=t.min&&b<=t.max&&a<=b&&Number.isFinite(a+b),'TRAIT_RANGE','检查范围 '+k)
   const directed=r.direction?.[k]
   let sign=directed??(keys.length===2?
     (attempt<4?attempt%2?1:-1:((attempt-4)>>keys.indexOf(k))&1?1:-1):
     (attempt+fields.indexOf(k)+Math.floor(attempt/4))%2?1:-1)
   const size=(b-a)*(lo+random()*(hi-lo))
   if(!directed&&(sign===1?b-x:x-a)<Math.min(size,(b-a)*.085))sign=-sign
   const jump=t.kind==='integer'?Math.max(1,Math.round(size)):size
   const y=Math.min(b,Math.max(a,x+sign*jump))
   if(directed&&(y-x)*sign<=0)continue
   genome[k]=+y.toFixed(6)
 }
 repair(p,r,genome,keys,locks(p,r),repairs)
 for(const [key,[min,max]] of Object.entries(r.ranges??{}))check(genome[key]>=min&&genome[key]<=max,'TRAIT_RANGE','超出所选区间 '+key)
 validate(p,genome);verifyLocks(p,r,genome)
 return {genome,repairs}
}
function label(p,node,ref){
 const ops=node.operations.filter(x=>p.config.traits[x.key]),m=node.metrics
 const describe=op=>op.label+(p.config.traits[op.key].kind==='integer'?'改为 '+op.to:op.to>op.from?'增加':'减小')
 node.title=ops.map(op=>describe(op)+(p.config.traits[op.key].kind==='integer'?'':' '+Number(Math.abs(op.to-op.from).toFixed(3)))).join(' · ')
 const width=100*(m.openWidth/ref.metrics.openWidth-1),t=m.relayTimes
 const sec=t.length?t.at(-1)-t[0]:0
 node.description=Math.abs(width)>3?'末帧比亲本'+(width>0?'宽':'窄')+Math.abs(width).toFixed(0)+'%':
  node.evidence.events>=.06?'首尾间隔 '+Math.abs(sec).toFixed(2)+' 秒':
  node.evidence.material>=.025?'对照下方同尺度的表面取样':
  '对照亲本看'+m.clip+'，留意'+ops.map(x=>x.label).join('和')
}
export async function selectBatch(p,parents,r,state,seen=[]){
 const start=performance.now(),stats={attempts:0,proxies:0,full:0,calibrations:0,rejections:[],parents:parents.length}
 if(p.config.sceneDesign&&r.scene!==false&&!r.structure&&!r.task){
  const {explore}=await import('./scene-design.mjs'),chosen=[],bases=[]
  for(const [i,parent] of parents.entries()){
   const subject={...p,genome:parent.genome}
   const request={...r,scene:r.scene??p.lineage?.sceneStart??{},seed:(r.seed??p.brief.seed)+state.batch+state.generation-1}
   const base={...parent,...await preview(subject,parent.genome,{full:true,sceneTest:request.scene})}
   const info={},log=[]
   const proposals=await explore({p:subject,r:request,base,state:info,log})
   bases.push(base)
   for(const n of proposals){
    if(i===0&&parents.length>1&&chosen.length>=2)break
    if(chosen.length>=3||seen.includes(fingerprint(n.genome))||chosen.some(c=>fingerprint(c.genome)===fingerprint(n.genome)))continue
    chosen.push({...n,parents:[parent.id]})
   }
   stats.attempts+=info.stats.tries;stats.rejections.push(...log)
  }
  stats.shown=chosen.length;stats.ms=Math.round(performance.now()-start);stats.rss=process.memoryUsage().rss
  return {chosen,bases,obs:{skip:[],plan:{scene:true}},stats,cover:Math.floor(bases[0].pictures.length*.65)}
 }
 if(r.environment&&!r.structure)r=(await import('./continuity.mjs')).withWorld(p,r)
 const modular=!!r.structure
 if(modular)(await import('./features.mjs')).requireStructure()
 const modules=modular&&optional(p.source,'modules')
 const rewrites=modular?parents.map(x=>ruleEdits(p,x.genome,r.structure)):[]
 check(!modular||(modules||rewrites.some(a=>a.length))&&!r.behaviorOnly&&!r.mutable?.length,'LOCK_CONFLICT','结构变化需要声明兼容端口，单独进行一轮。')
 const {keys,seed}=modular?{keys:['moduleGraph'],seed:r.seed??p.brief.seed}:plan({...p,genome:parents[0].genome},r)
 const edits=modular?parents.map((x,j)=>[...rewrites[j],...modules&&!r.structure.rules?proposals(modules,x.genome,r.structure,x.id):[]]):null
 const block=modular?[...r.structure.protect??[],...protectedParts(p.source)]:[]
 for(const [k,direction] of Object.entries(r.direction??{}))check(keys.includes(k)&&(direction===-1||direction===1),'LOCK_CONFLICT','指定方向必须属于允许变化的性状 '+k)
 for(const k of Object.keys(r.ranges??{}))check(keys.includes(k),'LOCK_CONFLICT','限定区间的性状没有开放变化 '+k)
 if(r.behaviorOnly)check(keys.every(k=>p.config.behaviorTraits?.includes(k)),'LOCK_CONFLICT','仅动作模式需要声明 behaviorTraits，且只能开放动作性状。')
 const obs=await observation(p,parents.map(x=>x.genome),keys,r,state.batch)
 const lanes=directions(p,parents,r,obs.keys)
 const options={plan:obs.plan},span=p.config.span
 const surfaces=(optional(p.source,'design-space')?.axes??[]).filter(a=>a.domain==='surface').map(a=>a.id)
 const surfaced=obs.keys.some(k=>surfaces.includes(k)||['pattern','scale'].includes(k)||p.observation?.traits[k]?.evidence?.includes('material'))
 const mode=r.behaviorOnly?'behavior':surfaced?'surface':'shape'
 const archive=state.archive??[]
 let reviewed=false
 stats.history={stored:archive.length,duplicates:0,near:0}
 const cmp=(a,b)=>compare(a,b,span,{surface:surfaced})
 const bases=[],refs=[],pool=[],chosen=[],sigs=new Set([...seen,...parents.map(n=>fingerprint(n.genome))])
 let extended=r.budget?.profile==='extended'&&process.env.GENOVATE_ALLOW_SELECTION_UPGRADE!=='0'||process.env.GENOVATE_SELECTION_PROFILE==='extended',limit=extended?60000:12000,ram=extended?1120:350
 stats.profile=extended?'extended':'standard'
 const started=Date.now()-(performance.now()-start)
 const over=()=>{
  const elapsed=Date.now()-started,rss=process.memoryUsage().rss/1048576
  const hard=Date.now()>=Number(process.env.GENOVATE_DEADLINE??Infinity)||rss>(r.budget?.memoryMiB??Infinity)||elapsed>=(r.budget?.timeMs??Infinity)
  if(hard)return true
  if(elapsed<limit&&rss<=ram)return false
  // Continue the same seeded batch once. Only a trusted host grants the larger envelope.
  if(!extended&&!chosen.length&&process.env.GENOVATE_ALLOW_SELECTION_UPGRADE==='1'&&rss<=1120&&elapsed<60000){
   extended=true;limit=60000;ram=1120;stats.profile='extended'
   stats.upgrade={ms:Math.round(elapsed),rssMiB:Math.round(rss),message:'小样已达标准预算，使用一次获准的扩展额度'}
   return false
  }
  return true
 }
 for(const parent of parents){
   const full=await preview(p,parent.genome,{...options,full:true})
   allowed(full.metrics,r.constraints)
   bases.push({...parent,...full})
   refs.push(!refs.length&&obs.proxy?obs.proxy:await preview(p,parent.genome,options))
 }
 const reject=(e,attempt)=>{if(!e.code||!['MOTION_STATIC','MOTION_CLEARANCE','INSPECT_CONFLICT','PORT_MISMATCH','QUALITY_FAILED','MODULE_INVALID','GENERATOR_INVALID','PART_INVALID','IMPLICIT_INVALID','REPEATED','NO_VISIBLE_CHANGE','CLIPPED','MOTION_UNREACHABLE','LOCK_CONFLICT','TRAIT_RANGE','BUDGET_REACHED','NO_EDITABLE_TRAIT','INVALID_ASSET','NO_VARIATION','EMPTY_VIEW'].includes(e.code))throw e;stats.rejections.push({attempt,code:e.code,why:e.message})}
 const n=Math.min(r.budget?.proxies??12,12),budget=Math.min(r.budget?.motionChecks??6,6)
 for(let i=0;i<n&&!over();i++){
   const slot=i%4,line=slot%parents.length,parent=parents[line],source={...p,genome:parent.genome}
   stats.attempts++
   try{
     const sub=parseInt(fingerprint([seed,state.branch,state.generation,state.batch,i]).slice(0,8),16)
     const edit=edits?.[line]?.[Math.floor(i/parents.length)]
     if(modular&&!edit)continue
     let item=modular?(edit.genome?edit:applyEdit(modules,parent.genome,edit,block)):lanes?.[line](source,Math.floor(i/parents.length),(k,j)=>step(source,r,k,slot,j,sub))??step(source,r,obs.keys,slot,i,sub)
     let origins=[parent.id]
     if(parents.length===2&&i<2&&!modular){
      const other=parents[1-line],fields=r.borrow??(optional(p.source,'design-space')?.axes??[]).filter(a=>a.domain==='surface').map(a=>a.id)
      const donated=fields.filter(k=>keys.includes(k)&&other.genome[k]!==parent.genome[k])
      if(donated.length){
       const genome=structuredClone(parent.genome)
       for(const k of donated)genome[k]=other.genome[k]
       item={genome,repairs:[{label:'借入 '+donated.join('、'),from:other.id}],lane:'双亲组合'}
       origins.push(other.id)
      }
     }
     verifyLocks(source,r,item.genome)
     const sig=fingerprint(item.genome)
     check(!sigs.has(sig),'REPEATED','与原件或已尝试的方向重复。')
     sigs.add(sig);stats.proxies++
     const sample=await preview(p,item.genome,options)
     check(!sample.metrics.clipped,'CLIPPED','预览出框。')
     const score=Math.min(...refs.map(x=>cmp(sample,x).score))
     if(score<.55&&!surfaced&&!reviewed&&(modular||item.lane==='结构分化'||item.lane==='幻想探索')){
       reviewed=true;stats.review='full projections and events'
     }else check(score>=.55||surfaced,'NO_VISIBLE_CHANGE','简化小样变化不明显。')
     const feature=signature(sample,mode,span),history=nearest(feature,archive.map(x=>x.proxy&&{...x.proxy,id:x.id}))
     if(history?.distance<.025)stats.history.near++
     pool.push({...item,feature,history,sample,score,slot,line,seed:sub,attempt:i,parents:origins})
   }catch(e){reject(e,i)}
   if(i>=7&&pool.length>=8)break
 }
 const accepted=[],pick=cohort(pool,refs,cmp,mode,r.returnToHistory)
 for(let pass=0;pass<3&&chosen.length<3;pass++){
   for(let slot=0;slot<4&&chosen.length<3&&stats.full<budget&&!over();slot++){
     if(!pool.some(x=>!x.tried))break
     const item=pick(accepted,budget-stats.full)
     item.tried=true
     const {sample,genome,repairs,line,parents:ids,seed:sub}=item,ref=bases[line]
     try{
       let shot,proof
       for(let index=0;index<=2;index++){
         check(stats.full<budget,'BUDGET_REACHED','完整复查名额用完。')
         stats.full++
         shot=await preview(p,genome,{...options,full:true})
         proof=eventProof(genome,shot.metrics,ref.metrics.relayTimes)
         if(!proof||proof.maxError<=.035)break
         check(index<2&&!locks({...p,genome:ref.genome},r).has('starts')&&repairs.some(x=>x.key==='starts'),'MOTION_UNREACHABLE','继承的相对节奏偏差过大。')
         const next=genome.starts.map((t,i)=>t+proof.residual[i])
         check(next.every((t,i)=>t>=0&&t<=p.config.relay.window&&(!i||t>=next[i-1])),'MOTION_UNREACHABLE','无法在允许的时间窗内校正。')
         repairs.push({key:'starts',why:'依据实际越过阈值的时间校正',from:genome.starts,to:next,measured:proof.actual})
         genome.starts=next;stats.calibrations++
       }
       allowed(shot.metrics,r.constraints)
       const source={...p,genome:ref.genome}
       verifyLocks(source,r,genome)
       if(r.behaviorOnly)check(shot.metrics.geometry===ref.metrics.geometry,'LOCK_CONFLICT','动作改变了静态网格。')
       const differences=[...bases,...chosen].map(x=>cmp(shot,x))
       if(modular||item.lane==='结构分化'||item.lane==='幻想探索')check(differences[line].silhouette>=.023||differences[line].events>=.06&&JSON.stringify(shot.metrics.graph)!==JSON.stringify(ref.metrics.graph),'NO_VISIBLE_CHANGE','结构变化需要可辨认的局部轮廓或功能响应。')
       check(differences.every(x=>x.score>=1),'NO_VISIBLE_CHANGE','完整姿态和已展示的选项太相似。')
       const verified=signature(shot,mode,span),prior=nearest(verified,archive.map(x=>x.full&&{...x.full,id:x.id}))
       if(prior?.exact){stats.history.duplicates++;check(false,'REPEATED','与历史 '+prior.id+' 的完整观测相同。')}
       const nearestFull=nearest(verified,[...bases.map(x=>({...signature(x,mode,span),id:x.id})),...chosen.map(x=>({...x.signature.full,id:'shown-'+x.slot})),...archive.map(x=>x.full&&{...x.full,id:x.id})])
       check(!nearestFull?.exact,'REPEATED','完整观测与现有作品相同。')
       const node={schema:'genovate.candidate/2',signature:{proxy:item.feature,full:verified},nearestHistory:prior,genome,slot:chosen.length,nearestFull,proxyNovelty:item.gap,novelty:nearestFull?.distance??null,seed:sub,parents:ids,repairs,operations:delta(source,genome),
         eventProof:proof,evidence:differences[line],minDistance:Math.min(...differences.map(x=>x.score)),...shot}
       label(p,node,ref)
       if(item.lane)node.title=item.lane+' · '+node.title
       if(repairs[0]?.rule){node.title=item.lane+' · '+repairs[0].label;node.description=repairs[0].world??node.description}
       if(repairs[0]?.bindingsAfter){const first=repairs[0],type=(modules||optional(p.source,'modules'))?.types[first.type]
        node.title=type?.label?'换用'+type.label+(repairs.length>1?' · 成对联动':''):repairs.map(x=>x.label).join(' / ')
        node.description='结构变化 · '+repairs.at(-1).bindingsAfter.length+' 个单元，原有部件保留独立编号。'}
       if(prior?.distance<.015)node.description+=' · 与历史 '+prior.id+' 接近'
       if(r.behaviorOnly){
         const gaps=differences[line].frames.map((v,i)=>{
           const a=shot.metrics.trajectory[i],b=ref.metrics.trajectory[i]
           return v+(a&&b?Math.hypot(...a.map((x,j)=>x-b[j]))/span:0)
         })
         const t=shot.pictures[gaps.indexOf(Math.max(...gaps))].t
         const event=node.metrics.events?.filter(([s])=>s<=t).at(-1)
         node.description='身体已锁定 · '+t.toFixed(2)+' 秒'+(event?' · '+event[1]:'')+'，对照动作'
       }
       if(r.worldNote)node.description=r.worldNote+' · '+node.description
       chosen.push(node);accepted.push(item)
     }catch(e){reject(e,item.attempt)}
   }
 }
 chosen.sort((a,b)=>a.slot-b.slot)
 stats.shown=chosen.length;stats.ms=Math.round(performance.now()-start);stats.rss=process.memoryUsage().rss
 stats.reason=chosen.length<3&&over()?'BUDGET_REACHED':chosen.length<3?'NO_VISIBLE_CHANGE':null
 return {chosen,bases,obs,stats,cover:cover([...bases,...chosen],span)}
}
