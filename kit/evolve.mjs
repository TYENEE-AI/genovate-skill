import {signature as observeFull,nearest as nearestResult} from './history.mjs'
import path from 'node:path'
import fs from 'node:fs'
import {preview,distance} from './concept.mjs'
import {repair} from './inherit.mjs'
import {save,read,load,finish,validate,allowed,delta,describe,commit} from './studio.mjs'
import {requireThat as check} from './scene.mjs'
const cap=(x,min,max)=>Math.min(max,Math.max(min,x))
const rand=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
const names={'/modules/crown/count':'count','/motion/lagSec':'lag','/surface/scale':'scale','/shape/curl':'curl','/shape/span':'span'}
export function locks(p,r){
 const key=s=>{
   const k=Object.hasOwn(names,s)?names[s]:s
   check(Object.hasOwn(p.genome,k),'NO_ADAPTER','没有性状 '+s+'，可选择 '+Object.keys(p.config.traits).join('、'))
   return k
 }
 const frozen=new Set((r.preserve??[]).map(key))
 for(const l of r.locks??[]){
    const k=key(l.path)
    check(JSON.stringify(p.genome[k])===JSON.stringify(l.value),'LOCK_CONFLICT',k+' 原值和要求不同。先确认要保留哪一个值。')
    frozen.add(k)
 }
 return frozen
}
export function verifyLocks(p,r,g){
 for(const k of locks(p,r))check(JSON.stringify(p.genome[k])===JSON.stringify(g[k]),'LOCK_CONFLICT','这会改动已保留的 '+k)
}
export function cell(m,axes){
 const index=axes.map(([k,lo,hi,bins=4])=>{
  if(!Number.isFinite(m[k])||m[k]<lo||m[k]>hi||!(hi>lo))return -1
  return Math.min(bins-1,Math.floor((m[k]-lo)*bins/(hi-lo)))
 })
 return index.includes(-1)?null:index.join(',')
}
const diff=(a,b)=>Math.abs(a.metrics.relayFraction-b.metrics.relayFraction)
export function plan(p,r){
 const {traits,defaults}=p.config,frozen=locks(p,r)
 const keys=[...new Set((r.mutable??(defaults??Object.keys(traits)).filter(k=>!frozen.has(k))).map(x=>Object.hasOwn(names,x)?names[x]:x))]
 for(const k of keys){
  check(Object.hasOwn(traits,k),'NO_ADAPTER','无法调整 '+k)
  check(!frozen.has(k),'LOCK_CONFLICT',traits[k].label+' 同时要求保留和变化。可以只改其他部分。')
 }
 check(keys.length,'NO_VARIATION','所有可调参数均已固定。请指定一个能改变的部位。')
 const b={proposals:32,proxies:12,motionChecks:6,...r.budget}
 check([b.proposals,b.proxies,b.motionChecks].every(x=>Number.isInteger(x)&&x>0)&&b.proposals<=256&&b.proxies<=Math.min(b.proposals,64)&&b.motionChecks<=Math.min(24,b.proxies),'BUDGET_LIMIT','请缩小本轮候选预算。')
 const axes=(r.axes??p.config.axes??(p.config.relay?['openAspect','relayFraction']:['openAspect','fill'])).map(a=>Array.isArray(a)?a:[a,...({openAspect:[.5,2.5],relayFraction:[0,1],fill:[0,1],restAspect:[0,2]}[a]??[])])
 check(axes.length===2&&axes.every(([,a,b,n=4])=>Number.isFinite(a+b)&&b>a&&Number.isInteger(n)&&n>0&&n<=32),'NO_ADAPTER','请给出两个可测的分格范围。')
 return {keys,b,axes,seed:r.seed??p.brief.seed,kept:[...frozen].map(k=>traits[k]?.label??k)}
}
function propose(p,r,cfg,index,parent){
 const {keys,seed}=cfg,{traits}=p.config,random=rand((seed+Math.imul(2654435761,index+1))>>>0)
 const genome=structuredClone(parent),repairs=[]
 const chosen=r.strategy==='random'?keys:[keys[index%keys.length],...keys.filter(()=>random()<.35)]
 for(const k of new Set(chosen)){
   const {min,max,kind}=traits[k],d=r.ranges?.[k]??[min,max]
   check(d[0]>=min&&d[1]<=max&&d[1]>=d[0],'TRAIT_RANGE','请检查 '+k+' 的允许范围。')
   const local=r.strategy!=='random'&&index%3!==0
   const v=local?genome[k]+(random()-.5)*(d[1]-d[0])*.82:d[0]+random()*(d[1]-d[0])
   genome[k]=cap(kind==='integer'?Math.round(v):+v.toFixed(4),...d)
 }
 // Hidden archive entries are proposals. The user's selected source owns the rhythm.
 repair(p,r,genome,keys,locks(p,r),repairs)
 for(const [k,[min,max]] of Object.entries(r.ranges??{}))check(genome[k]>=min&&genome[k]<=max,'TRAIT_RANGE',k+' 不符合指定区间。')
 validate(p,genome);verifyLocks(p,r,genome)
 return {genome,repairs}
}
function quality(node,r){
 const {metrics:m,operations}=node
 const preferences=Object.entries(r.prefer??{})
 let score=0
 for(const [k,target] of preferences){
   const x=node.genome[k]??m[k]
   check(Number.isFinite(x)&&Number.isFinite(target),'NO_ADAPTER','偏好必须是可测量的数值 '+k)
   score-=Math.abs(x-target)/Math.max(.1,Math.abs(target))
 }
 return score+.03*node.novelty-.001*operations.length
}
function explain(node,base){
 const seconds=m=>Math.max(...m.relayTimes)-Math.min(...m.relayTimes)
 const m=node.metrics,b=base.metrics,dt=m.relayTimes.length?seconds(m)-seconds(b):0
 const ratio=m.restAspect/b.restAspect,wide=m.openWidth/b.openWidth
 const text=[]
 if(Math.abs(ratio-1)>.05)text.push(ratio>1?'收起时更饱满':'收起时更细长')
 if(Math.abs(wide-1)>.05)text.push(wide>1?'向外伸得更远':'展开更紧凑')
 if(Math.abs(dt)>.035)text.push('首尾接力'+(dt>0?'慢':'快')+Math.abs(dt).toFixed(2)+' 秒')
 const terms={pattern:['细脉','胞格','斑纹'][node.genome.pattern],scale:'纹样疏密变化',wave:'边缘起伏改变',reverse:'改变传播方向',count:'改为 '+node.genome.count+' 片',tilt:'开口移向一侧',flex:'改变柔性跟随',power:'改变接力快慢',sway:'改变横移距离'}
 for(const op of node.operations)if(terms[op.key])text.push(terms[op.key])
 node.title=text.shift()||node.operations[0].label+'变化'
 node.description=text.join('，')||'切换到过渡姿态，与原稿并排看。'
 return node
}
function distinct(a,b){
 const d=distance(a.masks,b.masks)
 const pattern=['pattern','scale'].some(k=>a.genome[k]!==b.genome[k])
 return d>.023||diff(a,b)>.007||pattern
}
export async function generate(run){
 const {dir,p,r,base,log,v,state}=run
 if(r.structure||r.interactive||r.environment){
  const {selectBatch}=await import('./selection.mjs')
  const parent=p.lineage?.node??p.brief.id+'@'+p.brief.revision
  const {chosen,bases,stats}=await selectBatch(p,[{id:parent,genome:p.genome}],r,{branch:'main',generation:p.brief.revision,batch:r.batch??0,archive:r.recent??[]})
  Object.assign(base,bases[0],{id:'parent'})
  state.stats=stats;state.hint='挑选一件继续，或保留原稿。各候选使用相同观察角度与动作时刻。'
  return chosen.map((x,i)=>({...x,id:'E'+(i+1)}))
 }
 const cfg=plan(p,r),{keys,b,axes,kept}=cfg
 const traits=keys.length===1?keys:[]
 const proxy={genome:p.genome,...await preview(p,p.genome,{traits})}
 if(traits.length&&p.observation?.traits[traits[0]])Object.assign(base,await preview(p,p.genome,{full:true,traits}))
 state.axes=axes
 state.hint=(kept.length?'保留'+kept.join('、')+'。':'原稿已留存。')+'本轮只探索'+keys.map(k=>p.config.traits[k].label).join('、')+'。点开观察数据看可测差异。'
 const checkfile=path.join(dir,'checkpoint.json')
 const work=fs.existsSync(checkfile)?read(checkfile):{index:0,seen:[JSON.stringify(base.genome)],tested:0,records:[],archive:{},log:[]}
 const {archive,records}=work
 if(work.log.length)log.push(...work.log)
 if(!fs.existsSync(checkfile)){for(const k of Object.keys(r.ranges??{}))check(keys.includes(k),'LOCK_CONFLICT','限定区间的性状没有开放变化 '+k)}
 const get=node=>({...node,...read(path.join(dir,'nodes',node.id,'preview.json'))})
 const start=performance.now(),limit=v.limit==null?Infinity:Number(v.limit)
 let added=0
 const checkpoint=()=>save(checkfile,{...work,log})
 for(;work.index<b.proposals&&work.tested<b.proxies;){
   if(added>=limit||performance.now()-start>(r.budget?.timeMs??Infinity)||process.memoryUsage().rss/1048576>(r.budget?.memoryMiB??Infinity)){
     checkpoint();state.status='paused';save(path.join(dir,'run.json'),{...state,log:[]})
     return {paused:true,status:'paused',completed:work.tested,runId:state.runId,nextActions:['resume --run '+dir]}
   }
   const i=work.index++,id='E'+String(i+1).padStart(2,'0')
   const elites=Object.values(archive)
   const from=!['random','local'].includes(r.strategy)&&i%2&&elites.length?elites[i%elites.length]:null
   try{
     const {genome,repairs}=propose(p,r,cfg,i,from?.genome??base.genome)
     const signature=JSON.stringify(genome)
     if(work.seen.includes(signature))continue
     work.seen.push(signature);work.tested++;added++
     const shot=await preview(p,genome,{traits})
     allowed(shot.metrics,r.constraints)
     const operations=delta(p,genome),node={id,genome,repairs,operations,parents:[from?state.runId+'/'+from.id:p.lineage?.node??p.brief.id+'@'+p.brief.revision],...shot}
     node.novelty=distance(shot.masks,proxy.masks)
     check(distinct(node,proxy),'NO_VARIATION','这个变化在画面上看不出来。')
     const cellId=cell(node.metrics,axes)
     check(cellId!=null,'OUT_OF_GRID','超出本轮分格范围，未并入档案。')
     node.cell=cellId;node.score=quality(node,r)
     node.title=operations.slice(0,2).map(x=>x.label+(x.to>x.from?' ↑':' ↓')).join(' · ')
     node.description=describe(operations);node.risk=repairs.map(x=>x.why).join('。')
     const record=commit(dir,node)
     records.push(record)
     if(!archive[cellId]||archive[cellId].score<node.score)archive[cellId]=record
   }catch(e){if(!e.code)throw e;log.push({id,error:e.message,code:e.code})}
   checkpoint()
 }
 const best=Object.values(archive).sort((a,b)=>b.score-a.score),selected=[]
 const pool=r.strategy==='random'?records:r.strategy==='local'?[...records].sort((a,b)=>b.score-a.score):[...best,...records.filter(x=>!best.includes(x)).sort((a,b)=>b.score-a.score)]
 let checked=0
 for(const rec of pool){
   if(checked>=b.motionChecks||selected.length>=6)break
   const node=get(rec)
   if(selected.some(x=>x.id===node.id))continue
   checked++
   try{
     const refined=await preview(p,node.genome,{full:true,traits})
     check([base,...selected].every(x=>distinct(x,{...node,...refined})),'NO_VARIATION','完整预览与已有选项相同。')
     allowed(refined.metrics,r.constraints)
     const finalCell=cell(refined.metrics,axes)
     check(finalCell!=null,'OUT_OF_GRID','细化后超出分格。')
     const feature=x=>observeFull(x,x.fabric?'surface':'shape',p.config.span)
     const nearestFull=nearestResult(feature(refined),[base,...selected].map(x=>({...feature(x),id:x.id})))
     check(!nearestFull?.exact,'NO_VARIATION','完整观测相同。')
     selected.push(explain({...node,...refined,nearestFull,proxyNovelty:node.novelty,novelty:nearestFull?.distance??null,proxyCell:node.cell,cell:finalCell},base))
   }catch(e){if(!e.code)throw e;log.push({id:node.id,error:e.message,code:e.code})}
 }
 if(keys.length===1){
   const k=keys[0],label=p.config.traits[k].label
   selected.sort((a,b)=>a.genome[k]-b.genome[k])
   selected.forEach((node,i)=>{
     const rank=['浅弧','微拱','圆弧','丰弧','深拱','高拱'][Math.round(5*i/Math.max(1,selected.length-1))]
     const title=k==='curl'&&p.genome.adapter==='rift@1'?rank:label
     const percent=100*(node.metrics.restAspect/base.metrics.restAspect-1)
     node.title=title+' · '+Number(node.genome[k].toFixed(3))
     node.description=Math.abs(percent)>2?'收拢时的宽高比比原稿'+(percent>0?'高':'低')+Math.abs(percent).toFixed(0)+'%。':describe(node.operations)
   })
 }
 state.summary={proposed:work.index,proxies:work.tested,valid:records.length,cells:best.length,refined:checked,shown:selected.length}
 save(path.join(dir,'archive.json'),{axes,summary:state.summary,proxy:Object.fromEntries(Object.entries(archive).map(([k,n])=>[k,n.id])),refined:selected.map(n=>[n.id,n.cell]),records})
 log.push(state.summary)
 return selected
}
export async function resume(v){
 const dir=path.resolve(v.run),state=read(path.join(dir,'run.json'))
 check(state.status==='paused'||state.status==='exploring','USAGE','这一轮已经结束，请从候选继续。')
 const p=await load(path.join(dir,'project')),r=state.request
 check(state.mode==='evolve','USAGE','只有演化搜索支持从断点继续。')
 const base={id:'parent',title:'原稿',description:p.brief.prompt,genome:p.genome,...await preview(p,p.genome,{full:true})}
 const run={p,dir,r,base,log:[],v,state};state.log=run.log
 const result=await generate(run)
 return result.paused?result:finish(run,result)
}
