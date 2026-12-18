import fs from 'node:fs'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import {randomUUID} from 'node:crypto'
import {requireThat as check} from './scene.mjs'
import {preview} from './concept.mjs'
import {gallery} from './gallery.mjs'
export const read=f=>JSON.parse(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,''))
export function save(file,data){
 fs.mkdirSync(path.dirname(file),{recursive:true})
 fs.writeFileSync(file+'.part',JSON.stringify(data,null,2)+'\n')
 fs.renameSync(file+'.part',file)
}
const optional=f=>fs.existsSync(f)?read(f):undefined
export function copy(source,dest){
 fs.mkdirSync(dest,{recursive:true})
 for(const f of ['brief.json','design.mjs','parts'])if(f!=='parts'||fs.existsSync(path.join(source,f)))fs.cpSync(path.join(source,f),path.join(dest,f),{recursive:true})
}
export async function load(source,{dataOnly=false}={}){
 const p=loadData(source)
 if(!dataOnly)p.design=await import(pathToFileURL(path.join(p.source,'design.mjs')))
 return p
}
export function loadData(source){
 check(source,'USAGE','请选择一个含可编辑性状的工程。')
 source=path.resolve(source)
 if(!fs.existsSync(path.join(source,'brief.json'))&&fs.existsSync(path.join(source,'source','brief.json')))source=path.join(source,'source')
 const f=p=>path.join(source,p)
 const config=optional(f('parts/traits.json')),genome=optional(f('parts/genome.json'))
 check(config&&genome&&config.adapter===genome.adapter,'NO_ADAPTER','这个作品仍可直接构建。要变体，请在新修订里先提取希望变化的参数。')
 const brief=read(f('brief.json')),lineage=optional(f('parts/lineage.json'))
 const design=null
 const observation=optional(f('parts/observe.json'))
 if(observation)check(observation.schema==='genovate.observe/1'&&observation.adapter===config.adapter,'NO_ADAPTER','观察方案和工程版本不一致。')
 const p={source,brief,config,genome,lineage,design,observation}
 validate(p,genome)
 return p
}
export function validate(p,g){
 for(const [k,{min,max,kind}] of Object.entries(p.config.traits)){
   check(Number.isFinite(g[k])&&g[k]>=min&&g[k]<=max&&(kind!=='integer'||Number.isInteger(g[k])),'TRAIT_RANGE',k+' 超出 '+min+' 到 '+max+' 的范围。')
 }
}
export function allowed(metrics,constraints=[]){
 check(!metrics.clipped,'CLIPPED','画面超出边缘，请调大相机范围，或缩小构件。')
 for(const {metric,min=-Infinity,max=Infinity} of constraints){
   const x=metrics[metric]
   check(Number.isFinite(x)&&x>=min&&x<=max,'LOCK_CONFLICT',metric+' 要求 '+min+'–'+max+'，实际 '+(Number.isFinite(x)?x.toFixed(3):'无法测量'))
 }
}
export function delta(p,g){
 return Object.entries(g).filter(([k,x])=>JSON.stringify(x)!==JSON.stringify(p.genome[k])).map(([k,to])=>({key:k,from:p.genome[k],to,label:p.config.traits[k]?.label??k}))
}
export function describe(changes){
 return changes.map(({label,from,to})=>label+' '+(typeof to==='number'?(Number.isFinite(from)?Number(from.toFixed(3))+' → ':'')+Number(to.toFixed(3)):'已重组')).join('，')
}
export function card(node){
 const {id,title,description,risk,metrics:m,pictures}=node
 const observation='主姿态宽高比 '+m.openAspect.toFixed(2)+' · 轮廓占框 '+(100*m.fill).toFixed(0)+'%'+
   (m.coreVisibleAtPeak!=null?' · 主体可见 '+(100*m.coreVisibleAtPeak).toFixed(0)+'%':'')+
   (m.relayTimes.length?' · 首尾相隔 '+(Math.max(...m.relayTimes)-Math.min(...m.relayTimes)).toFixed(2)+' 秒':'')
 return {id,title,description,risk,trial:node.trial,pictures,observation,fabric:node.fabric,times:m.relayTimes,threshold:m.threshold,duration:m.duration,changes:node.operations?describe(node.operations.filter(x=>x.label)):''}
}
export function commit(dir,node){
 const {pictures,masks,...record}=node
 const f=path.join(dir,'nodes',node.id)
 save(path.join(f,'genome.json'),record.genome)
 save(path.join(f,'metrics.json'),record.metrics)
 save(path.join(f,'delta.json'),{operations:record.operations,repairs:record.repairs,parents:record.parents})
 save(path.join(f,'preview.json'),{pictures,masks})
 return record
}
export function reviseTaste(old={},next={},unlock=[]){
 const prefs={},map=new Map()
 for(const src of [old,next]){
  if(src===next)for(const k of unlock)map.delete(k)
  for(const [k,value] of Object.entries(Array.isArray(src.prefer)?Object.fromEntries(src.prefer.map(k=>[k,1])):src.prefer??{}))map.set(k,value)
  for(const k of src.avoid??[])map.set(k,null)
 }
 prefs.prefer=Object.fromEntries([...map].filter(([,v])=>v!==null))
 prefs.avoid=[...map].filter(([,v])=>v===null).map(([k])=>k)
 return prefs
}
export async function studio(mode,v){
 if(mode==='choose'){
   const session=await import('./session.mjs')
   return session.isSession(v.run)?session.exportNode(v):choose(v)
 }
 const out=v.out&&path.resolve(v.out)
 check(out&&!fs.existsSync(out),'VERSION_EXISTS','请指定新的输出目录，旧稿会保留。')
 const p=await load(v.project??v.a),r=v.request?read(v.request):{}
 check(!out.startsWith(path.join(p.source,'parts')+path.sep),'USAGE','输出目录请放在项目的 parts 之外。')
 // Carry forward user promises. Only explicit new instructions may release them.
 const unlocked=new Set(r.unlock??[])
 const original=p.lineage
 if(original?.preferences||r.preferences)r.preferences=reviseTaste(original?.preferences,r.preferences,r.unlock)
 r.locks=[...(original?.locks??[]).filter(x=>!unlocked.has(x.path)),...(r.locks??[])]
 r.preserve=[...new Set([...(original?.preserve??[]).filter(k=>!unlocked.has(k)),...(r.preserve??[])])]
 r.constraints=[...(original?.constraints??[]).filter(c=>!unlocked.has(c.metric)),...(r.constraints??[])]
 const runId=randomUUID().slice(0,12),log=[]
 const task=r.task||r.transfer?.some(x=>x.from==='response')
 const plan=task?(await import('./task-design.mjs')).taskView:undefined
 const trial=p.config.sceneDesign&&!r.task&&r.scene!==false&&['evolve','breed'].includes(mode)
 const sceneMode=trial&&!r.structure&&!r.transfer?.length
 if(trial){
  r.scene??=original?.sceneStart??{}
  if(r.scene.stimulus?.events)r.scene={...r.scene,...r.scene.stimulus}
  if(r.scene.source)check(JSON.stringify(r.scene.source)===JSON.stringify(optional(path.join(p.source,'viewer.json'))?.revisionRef),'STALE_CHOICE','请在对应版本上使用现场。')
 }
 const base={id:'parent',title:'原稿',description:p.brief.prompt,genome:p.genome,...await preview(p,p.genome,{layout:mode==='concept',full:mode!=='concept',plan,sceneTest:trial?r.scene??{}:undefined})}
 const state={runId,mode,request:r,log,status:'exploring',intent:r.intent??p.brief.prompt}
 const dir=out
 copy(p.source,path.join(dir,'project'))
 save(path.join(dir,'request.json'),r)
 save(path.join(dir,'run.json'),state)
 const run={dir,p,r,base,state,log,v}
 let nodes
 try{
 if(sceneMode){
   const api=await import('./scene-design.mjs')
   nodes=await (mode==='evolve'?api.explore:api.combine)(run)
 }else if(mode==='concept'){
   state.hint='先比较轮廓和空隙。切换开始、过渡和主姿态，看看动作在哪个方向最容易读懂。'
   nodes=await (await import('./design-space.mjs')).concepts(run)
 }else if(mode==='evolve'&&r.task)nodes=await (await import('./task-design.mjs')).taskCandidates(run)
 else nodes=await (await import('./'+mode+'.mjs')).generate(run)
 if(trial&&!sceneMode&&!nodes.paused){
  const {assign}=await import('./scene-design.mjs')
  assign(base)
  for(const n of nodes)if(n.genome&&n.id!=='donor'){
   const shot=await preview(p,n.genome,{sceneTest:r.scene,full:false})
   n.encounter=shot.encounter;assign(n)
  }
 }
 return nodes.paused?nodes:finish(run,nodes)
 }catch(e){
   if(state.status!=='no_variation')save(path.join(dir,'run.json'),{...state,status:'failed',error:{code:e.code,message:e.message}})
   throw e
 }
}
export function finish({dir,p,r,base,state,log},nodes){
 const parent=p.lineage?.node??p.brief.id+'@'+p.brief.revision
 const all=[base,...nodes]
 state.nodes=all.map(node=>commit(dir,{parents:[parent],...node}))
 state.status=nodes.some(n=>n.id!=='donor')?'awaiting_choice':'no_variation'
 save(path.join(dir,'run.json'),state)
 const file=path.join(dir,'index.html')
 fs.writeFileSync(file,gallery({...state,cards:all.map(card),nodes:undefined}))
 const info={status:state.status,runId:state.runId,page:file,choices:all.map(({id,title,description})=>({id,title,description})),nextActions:['choose','return_to_parent']}
 check(state.status!=='no_variation','NO_VARIATION','没有满足条件且可辨别的变化。'+(log.find(x=>x.error)?.error??'可换一个变化方向。')+' '+(state.hint??'')+' 原稿保存在 '+file)
 return info
}
function choose(v){
 check(v.run,'USAGE','请选择一次已有创作。')
 const dir=path.resolve(v.run),state=read(path.join(dir,'run.json')),choice=v.choice?read(v.choice):v
 if(v.choice)check(choice.runId===state.runId,'WRONG_RUN','选择文件属于另一次创作。')
 const node=state.nodes?.find(n=>n.id===choice.id&&n.id!=='donor')
 check(node&&v.out&&!fs.existsSync(v.out),'CHOICE_INVALID','请使用页面上的候选编号和新的输出目录。')
 if(node.independent)check(/^C[1-6]$/.test(node.id),'CHOICE_INVALID','非法工程编号。')
 if(node.proof?.partial)check(choice.acceptPartial===true||v.acceptPartial===true,'CHOICE_INVALID','局部迁移需要明确同意。')
 const source=node.independent?path.join(dir,'directions',node.id):path.join(dir,'project'),out=path.resolve(v.out),part=f=>path.join(out,'parts',f+'.json')
 copy(source,out)
 const brief=read(path.join(out,'brief.json')),old=optional(part('lineage'))
 const decision={id:node.id,reason:choice.reason??'',by:v.by??(v.choice?'user':'agent'),node:state.runId+'/'+node.id}
 if(node.id!=='parent'){
  brief.parentRevision=brief.revision++;brief.change=decision.reason||node.description
  if(node.principle)brief.design={...brief.design,concept:node.principle,tradeoff:node.risk}
  if(state.request.intent)brief.design={...brief.design,latestIntent:state.request.intent}
  save(path.join(out,'brief.json'),brief)
  save(part('genome'),node.genome)
  if(state.request.donorTake&&node.proof?.whole)save(part('take'),state.request.donorTake)
  save(part('lineage'),{...decision,sceneStart:node.metrics?.scene?{memory:state.request.scene?.memory,objects:state.request.scene?.objects,locks:state.request.scene?.locks,events:state.request.scene?.events?.filter(e=>e.object&&!e.channel&&e.op==='move'),world:state.request.scene?.world,flow:state.request.scene?.flow,field:state.request.scene?.field,sun:state.request.scene?.sun,interference:state.request.scene?.interference,ticks:state.request.scene?.ticks}:old?.sceneStart,ancestry:node.proof?.whole??old?.ancestry,preferences:state.request.preferences??old?.preferences,parentObservations:state.nodes.find(x=>x.id==='parent')?.metrics?.actual,parents:node.parents,proof:node.proof,operations:node.operations,repairs:node.repairs,mode:state.mode,
    generation:(old?.generation??0)+Number(["evolve","breed"].includes(state.mode)),environment:state.request.environment??old?.environment,goal:state.request.goal??old?.goal,locks:state.request.locks??[],preserve:state.request.preserve??[],constraints:state.request.constraints??[],history:[...(old?.history??[]),old?.node].filter(Boolean)})
 }
 fs.appendFileSync(path.join(dir,'decisions.jsonl'),JSON.stringify(decision)+'\n')
 return {status:'selected',project:out,decision,retained:node.id==='parent',nextActions:['build','evolve','breed']}
}
