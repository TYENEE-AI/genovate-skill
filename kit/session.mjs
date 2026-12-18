import fs from 'node:fs'
import path from 'node:path'
import {randomUUID} from 'node:crypto'
import {isDeepStrictEqual as equal} from 'node:util'
import {save,read,copy,commit,load,loadData} from './studio.mjs'
import {requireThat as check} from './scene.mjs'
import {selectBatch,fingerprint} from './selection.mjs'
import {choicePage} from './choice-page.mjs'
import {sourceKey} from './artifact.mjs'
export const digest=(p,version)=>version===2?sourceKey(p.source):fingerprint([p.brief,p.genome,p.config,p.observation,fs.readFileSync(path.join(p.source,'design.mjs'),'utf8')])

const schema='genovate.session/1'
const valid=(test,msg)=>check(test,'CHOICE_INVALID',msg)
const strings=a=>Array.isArray(a)&&a.length<=64&&a.every(s=>typeof s==='string'&&s.length<=128)
const list=(s,key)=>s.rounds.find(r=>r.key===key)
const node=(s,id)=>s.nodes.find(n=>n.id===id)
const ref=(s,r)=>({run:s.runId,branch:r.branch,generation:r.generation,batch:r.batch,shown:r.shown})
function validate(s,d){
 valid(d?.schema==='genovate.feedback/1'&&Object.keys(d).every(k=>['schema','run','branch','generation','batch','shown','decisionId','selected','action','by','note','structure','behaviorOnly','lock','unlock','vary','direction','narrow'].includes(k)),'选择文件格式不正确。')
 valid(/^[a-zA-Z0-9_-]{1,100}$/.test(d.decisionId??'')&&typeof d.decisionId==='string'&&['user','agent'].includes(d.by)&&['back','continue','finish','reroll'].includes(d.action),'需要唯一的选择编号、来源和操作。')
 valid(d.note==null||typeof d.note==='string'&&d.note.length<=2000,'备注过长。')
 for(const k of ['selected','lock','vary','unlock'])valid(d[k]===undefined||strings(d[k]),'无效字段 '+k)
 valid(d.behaviorOnly===undefined||typeof d.behaviorOnly==='boolean','动作锁无效。')
 valid(d.structure===undefined||typeof d.structure==='boolean','请说明下轮是否调整结构。')
 valid(d.narrow===undefined||typeof d.narrow==='boolean','变化范围无效。')
 valid(d.direction===undefined||d.direction&&Object.getPrototypeOf(d.direction)===Object.prototype&&Object.values(d.direction).every(x=>x===-1||x===1),'方向只接受 +1 或 -1。')
 check(d.run===s.runId,'WRONG_RUN','选择来自另一件作品。')
 const previous=s.decisions.find(x=>x.input.decisionId===d.decisionId)
 if(previous){
   check(equal(previous.input,d),'DECISION_CONFLICT','同一选择编号已记录不同内容。')
   return previous
 }
 const r=list(s,s.current)
 check(equal(ref(s,r),{run:d.run,branch:d.branch,generation:d.generation,batch:d.batch,shown:d.shown})&&s.status!=='finished','STALE_CHOICE','页面已过期，请回到当前轮或回退后重新选择。')
 const a=d.selected??[]
 valid(a.length===new Set(a).size&&a.every(id=>[...r.parents,...r.shown].includes(id)),'只能选择这一轮展示过的作品。')
 valid(d.action==='continue'?a.length>=1&&a.length<=2:d.action==='finish'?a.length===1:!a.length,'继续时选一到两件，定稿时只选一件。')
 if(d.action!=='continue')valid(!['lock','unlock','vary','direction','narrow','behaviorOnly','structure'].some(k=>k in d),'请在继续时设置下轮方向。')
}
function adjust(p,prior,d){
 const r=structuredClone(prior),unlock=d.unlock??[]
 for(const k of [...d.lock??[],...d.unlock??[],...d.vary??[],...Object.keys(d.direction??{})])
   valid(Object.hasOwn(p.genome,k),'找不到性状 '+k)
 check(!(d.lock??[]).some(k=>unlock.includes(k)),'LOCK_CONFLICT','不能同时锁定和释放同一个特征。')
 r.preserve=[...new Set([...(r.preserve??[]).filter(k=>!unlock.includes(k)),...d.lock??[]])]
 r.locks=(r.locks??[]).filter(x=>!unlock.includes(x.path))
 r.behaviorOnly=d.behaviorOnly??r.behaviorOnly
 if(r.behaviorOnly||d.vary)delete r.structure
 r.mutable=d.vary??(d.behaviorOnly===true?p.config.behaviorTraits:d.behaviorOnly===false?p.config.defaults:r.mutable)?.filter(k=>!r.preserve.includes(k))
 if(d.vary||d.behaviorOnly!=null)r.ranges=Object.fromEntries(Object.entries(r.ranges??{}).filter(([k])=>r.mutable?.includes(k)))
 if(d.structure){
  valid(!d.vary&&!d.behaviorOnly,'结构和数值设定请分步进行。')
  r.structure={};delete r.mutable;delete r.ranges;r.behaviorOnly=false
 }else if(d.structure===false){delete r.structure;if(!d.vary&&!r.behaviorOnly)delete r.mutable}
 r.direction=d.direction??{}
 r.narrow=d.narrow??false
 return r
}
export function hydrate(dir,s,r){
 const cards=[...r.parents,...r.shown].map(id=>{
   const n=node(s,id),a=r.anchors.find(x=>x.id===id)
   const preview=read(path.join(dir,a?'rounds/'+r.key+'/anchor-'+id+'.json':'nodes/'+id+'/preview.json'))
   return {id,title:n.title,trial:n.trial,description:n.description,metrics:a?.metrics??n.metrics,fabric:a?.fabric??n.fabric,pictures:preview.pictures,parents:n.parents,operations:n.operations}
 })
 return choicePage({...ref(s,r),cards,cover:r.cover,request:r.request,parents:r.parents,back:!!r.prev,stats:r.stats,labels:r.labels,unavailable:r.obs.skip})
}
function publish(dir,s){
 const r=list(s,s.current)
 if(r){
   const html=hydrate(dir,s,r)
   const file=path.join(dir,'index.html')
   fs.writeFileSync(file+'.part',html);fs.renameSync(file+'.part',file)
   const archive=path.join(dir,'rounds',r.key,'index.html')
   if(!fs.existsSync(archive))fs.writeFileSync(archive,html)
 }
 const log=path.join(dir,'decisions.jsonl')
 fs.writeFileSync(log+'.part',s.decisions.map(x=>JSON.stringify(x)+'\n').join(''))
 fs.renameSync(log+'.part',log)
}
function result(dir,s,key=s.current,selected=s.selected){
 const r=list(s,key)
 return {status:selected?'finished':r.status,selected,runId:s.runId,page:path.join(dir,'rounds',r.key,'index.html'),current:key,parents:r.parents,
   choices:r.shown.map((id,i)=>({number:i+1,id,title:node(s,id).title})),stats:r.stats,observation:r.obs,
   feedback:{schema:'genovate.feedback/1',...ref(s,r),decisionId:randomUUID(),by:'user',action:'continue',selected:[]}}
}
function saveState(dir,s){
 save(path.join(dir,'run.json'),s)
 publish(dir,s)
}
export function isSession(dir){
 return dir&&read(path.join(dir,'run.json')).schema===schema
}
export function lock(dir){
 const file=path.join(dir,'.writer')
 try{fs.mkdirSync(file)}
 catch(e){
   if(e.code!=='EEXIST')throw e
   const owner=path.join(file,'pid')
   if(fs.existsSync(owner)){
     try{process.kill(Number(fs.readFileSync(owner)),0)}
     catch(err){if(err.code==='ESRCH'){fs.unlinkSync(owner);fs.rmdirSync(file);return lock(dir)}}
   }
   check(false,'SESSION_BUSY','这轮仍在生成，请稍后恢复。')
 }
 fs.writeFileSync(path.join(file,'pid'),String(process.pid))
 return ()=>{fs.unlinkSync(path.join(file,'pid'));fs.rmdirSync(file)}
}

async function transition(dir,s,d){
 const old=list(s,s.current)
 let r=old,selected
 if(d?.action==='back'){
   check(old.prev,'CHOICE_INVALID','已经是第一轮，原稿可直接选用。')
   r=list(s,old.prev)
 }else if(d?.action==='finish')selected=d.selected[0]
 else{
   const p=await load(path.join(dir,'project'))
   check(s.source===digest(p,s.digestVersion),'STALE_CHOICE','工程在选择后有变动，请从修改稿重新开始。')
   const again=d?.action==='reroll'
   const parents=!old?['parent']:again?old.parents:[...d.selected].sort((a,b)=>[...old.parents,...old.shown].indexOf(a)-[...old.parents,...old.shown].indexOf(b))
   const request=!old?s.request:again?old.request:adjust(p,old.request,d)
   const branched=old&&s.rounds.some(x=>x.prev===old.key)
   const branch=branched?'b'+s.rounds.length:old?.branch??'main'
   const generation=again?old.generation:(old?.generation??0)+1,batch=again?old.batch+1:0,key='R'+(s.rounds.length+1)
   const ancestry=new Set()
   for(let ptr=old;ptr&&!ancestry.has(ptr.key)&&ancestry.size<16;ptr=list(s,ptr.prev))ancestry.add(ptr.key)
   const kept=new Set(s.decisions.flatMap(x=>x.input.selected??[]))
   const recent=s.nodes.filter(n=>ancestry.has(n.round)||kept.has(n.id)).slice(-64)
   const context={branch,generation,batch,archive:recent.map(n=>({id:n.id,...n.signature}))}
   const anchors=parents.map(id=>node(s,id))
   const history=s.nodes.map(x=>fingerprint(x.genome))
   const {chosen,bases,obs,stats,cover}=await selectBatch(p,anchors,request,context,history)
   const folder=path.join(dir,'rounds',key)
   r={key,engine:'1.3.0',prev:old?.key,branch,generation,batch,parents,request,obs,stats,cover,anchors:[],shown:[],labels:Object.fromEntries(Object.entries(p.config.traits).map(([k,t])=>[k,t.label])),
      status:chosen.length===3?'awaiting_choice':chosen.length?'fewer_cards':'blocked'}
   for(const {id,metrics,pictures,fabric} of bases){
     save(path.join(folder,'anchor-'+id+'.json'),{pictures})
     r.anchors.push({id,metrics,fabric})
   }
   for(const c of chosen){
     const id='E'+String(s.nodes.length).padStart(2,'0')
     const record=commit(dir,{...c,branch,generation,batch,id,run:s.runId,decisionId:d?.decisionId,adapter:p.config.adapter,round:key,locks:request.preserve??[],status:c.trial?.depth??'preview'})
     save(path.join(dir,'nodes',id,'candidate.json'),record)
     s.nodes.push(record);r.shown.push(id)
   }
   save(path.join(folder,'round.json'),r)
   s.rounds.push(r)
 }
 s.current=r.key;s.selected=selected;s.status=selected?'finished':r.status
 if(d)s.decisions.push({input:d,from:old.key,to:r.key,selected})
 saveState(dir,s)
 return result(dir,s)
}
export async function session(v){
 if(v.run){
  const s=read(path.resolve(v.run,'run.json'))
  if(!['1.1.0','1.2.0','1.3.0'].includes(s.engine)){
   check(['0.8','0.9','0.9.1','0.9.2','0.9.3','0.9.4','0.9.5','0.9.6','1.0.0'].includes(s.engine),'USAGE','未来版本的会话只能用原版本打开。')
   if(!v.feedback&&s.current)return {...result(path.resolve(v.run),s),readOnly:true}
   check(v.out&&v.feedback,'USAGE','旧会话已保留，请提供 --feedback 和 --out NEW 创建新版分支。')
  }
 }
 if(v.run&&v.out&&v.feedback){
   const source=path.resolve(v.run),dest=path.resolve(v.out),d=read(v.feedback)
   check(!fs.existsSync(dest)&&!dest.startsWith(source+path.sep),'VERSION_EXISTS','分支请使用会话之外的新目录。')
   const state=read(path.join(source,'run.json'))
   const round=state.rounds.find(r=>equal(ref(state,r),{run:d.run,branch:d.branch,generation:d.generation,batch:d.batch,shown:d.shown}))
   check(round,'STALE_CHOICE','原会话里找不到该轮选择。')
   state.current=round.key;state.status=round.status;delete state.selected
   check(!validate(state,d),'DECISION_CONFLICT','已提交过的选择请使用新的决策编号。')
   fs.mkdirSync(dest,{recursive:true})
   for(const entry of ['project','rounds','nodes']){
     if(fs.existsSync(path.join(source,entry)))fs.cpSync(path.join(source,entry),path.join(dest,entry),{recursive:true})
   }
   const p=await load(path.join(dest,'project'),{dataOnly:true})
   check(state.source===digest(p,state.digestVersion),'STALE_CHOICE','原会话工程已改变，请先恢复快照。')
   state.origin={run:state.runId,key:round.key,engine:state.engine}
   state.source=digest(p,2);state.digestVersion=2;state.engine='1.3.0'
   state.runId=randomUUID()
   for(const historic of state.rounds)fs.writeFileSync(path.join(dest,'rounds',historic.key,'index.html'),hydrate(dest,state,historic))
   save(path.join(dest,'run.json'),state)
   save(path.join(dest,'pending.json'),{...d,run:state.runId})
   return session({run:dest})
 }
 const initial=!v.run
 check(!initial||v.project&&v.out,'USAGE','evolve --interactive --project DIR --out NEW_DIR')
 const dir=path.resolve(v.run??v.out)
 if(initial){
   const p=await load(v.project)
   check(!fs.existsSync(dir)&&!dir.startsWith(path.join(p.source,'parts')+path.sep),'VERSION_EXISTS','输出到工程之外的新目录。')
   const r=v.request?read(v.request):{},orig=p.lineage??{}
   for(const k of ['locks','preserve','constraints'])r[k]=[...(orig[k]??[]).filter(x=>!r.unlock?.includes(x.path??x.metric??x)),...r[k]??[]]
   if(r.behaviorOnly)r.mutable??=p.config.behaviorTraits
   copy(p.source,path.join(dir,'project'))
   save(path.join(dir,'run.json'),{schema,engine:'1.3.0',digestVersion:2,runId:randomUUID(),status:'preparing',request:r,adapter:p.config.adapter,
     seed:r.seed??p.brief.seed,source:digest(p,2),
     nodes:[{id:'parent',title:'原稿',description:p.brief.prompt,genome:p.genome,parents:[orig.node??p.brief.id+'@'+p.brief.revision]}],rounds:[],decisions:[]})
 }
 const release=lock(dir)
 try{
   const s=read(path.join(dir,'run.json')),pending=path.join(dir,'pending.json')
   check(s.schema===schema&&['0.8','0.9','0.9.1','0.9.2','0.9.3','0.9.4','0.9.5','0.9.6','1.0.0','1.1.0','1.2.0','1.3.0'].includes(s.engine),'USAGE','请选择支持的交互会话。')
   const d=v.feedback?read(v.feedback):fs.existsSync(pending)?read(pending):undefined
   if(d){
     if(v.feedback&&fs.existsSync(pending))check(equal(d,read(pending)),'SESSION_BUSY','请先恢复未完成的选择。')
     const prior=validate(s,d)
     if(prior){
       publish(dir,s);if(fs.existsSync(pending))fs.unlinkSync(pending)
       return {...result(dir,s,prior.to,prior.selected??null),replayed:true}
     }
     save(pending,d)
   }else if(s.current){
     publish(dir,s)
     return result(dir,s)
   }
   try{
     const output=await transition(dir,s,d)
     if(d)fs.unlinkSync(pending)
     return output
   }catch(e){
     if(d&&e.exit&&fs.existsSync(pending))fs.unlinkSync(pending)
     throw e
   }
 }finally{release()}
}
export function exportNode(v){
 const dir=path.resolve(v.run),s=read(path.join(dir,'run.json')),choice=v.choice?read(v.choice):v
 if(v.choice)check(choice.runId===s.runId,'WRONG_RUN','选择文件来自另一件作品。')
 const id=choice.id??s.selected,n=node(s,id),r=list(s,s.current)
 valid(n&&v.out&&!fs.existsSync(v.out)&&!path.resolve(v.out).startsWith(path.join(dir,'project')+path.sep),'需要已展示的编号和新的工程目录。')
 const origin=list(s,n.round),active=[...r.parents,...r.shown].includes(id)?r:origin
 const request=active?.request??s.request
 const out=path.resolve(v.out)
 const project=loadData(path.join(dir,'project'))
 check(s.source===digest(project,s.digestVersion),'STALE_CHOICE','工程已变动，请从修改稿重新开始。')
 copy(path.join(dir,'project'),out)
 const decision={id,by:v.by??(s.selected===id?s.decisions.at(-1).input.by:'agent'),reason:choice.reason??n.description,node:s.runId+'/'+id}
 const chain=[]
 for(let ptr=n;ptr?.round;ptr=node(s,ptr.parents[0]))chain.unshift({id:ptr.id,parents:ptr.parents,edits:ptr.operations,repairs:ptr.repairs,round:ptr.round})
 if(id!=='parent'){
   const brief=read(path.join(out,'brief.json'));brief.parentRevision=brief.revision++;brief.change=decision.reason
   save(path.join(out,'brief.json'),brief);save(path.join(out,'parts/genome.json'),n.genome)
 }
 const file=path.join(out,'parts/lineage.json'),old=fs.existsSync(file)?read(file):{}
 save(file,{...decision,sceneStart:n.metrics?.scene?(request.scene??old.sceneStart):old.sceneStart,ancestry:old.ancestry,preferences:request.preferences??old.preferences,parentObservations:active?.anchors?.find(x=>x.id===n.parents?.[0])?.metrics?.actual,mode:'interactive',parents:n.parents,operations:n.operations,repairs:n.repairs,eventProof:n.eventProof,
   history:[...old.history??[],old.node,...chain.slice(0,-1).map(x=>s.runId+'/'+x.id)].filter(Boolean),chain,
   generation:(old.generation??0)+(n.generation??0),environment:request.environment??old.environment,locks:request.locks,preserve:request.preserve,constraints:request.constraints,observation:active?.obs.plan,source:old.node})
 return {status:'selected',project:out,decision,retained:id==='parent'}
}
