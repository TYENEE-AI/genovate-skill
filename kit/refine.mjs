// Host-only orchestration. A request from an offline page is never a permit.
import fs from 'node:fs'
import {compareEvidence} from './refine-evidence.mjs'
import path from 'node:path'
import {isDeepStrictEqual as equal} from 'node:util'
import {begin,precisionCap} from './budget.mjs'
const valid=(ok,code)=>{if(!ok)throw Error(code)}
const pos=n=>Number.isSafeInteger(n)&&n>0
export const languages=['industrial','organic','biomechanical','minimal','fantasy','retro']
export function intent({text='',mode,source,scope=[],targets=[],keep=[],declined=false,defect,visible=false,limitMs,ambiguous=false,conflict=false}={}){
 const explicit=/精修|精雕|深度打磨|\brefin(e|ement)\b/i.test(text)
 const fast=/快速|草稿|先看|尽快|quick|preview/i.test(text)
 const no=/(?:别|不(?:用|要|必)?|先不|暂停|取消|跳过).{0,4}精修|no refinement|do not refine/i.test(text)
 const operation=mode??(/借|融合|杂交|breed/i.test(text)?'breed':/下一代|换一批|进化|变体|evolve/i.test(text)?'evolve':/换成|改成|缩短|改色|换色|涂装|只改|调小|加长|edit/i.test(text)?'edit':'create')
 valid(['create','evolve','breed','edit'].includes(operation),'INVALID_MODE')
 const language=[[/仿生机械|机械生命|biomech/i,'biomechanical'],[/复古|蒸汽|retro/i,'retro'],[/工业|anymachine|stilt|industrial/i,'industrial'],[/极简|minimal/i,'minimal'],[/有机|organic/i,'organic'],[/幻想|fantasy/i,'fantasy']].find(([re])=>re.test(text))?.[1]
 const result={operation,source,scope,targets,keep,language,plausibility:/机构可信|传力|行程|anymachine|stilt/i.test(text)?'mechanism':/自由幻想|反重力/.test(text)?'free':'visual'}
 if(/先别做|只讨论|聊聊/.test(text))return {...result,depth:'discussion'}
 if(conflict||ambiguous)return {...result,depth:'clarify',reason:ambiguous?'source':'lock'}
 const preview=fast||operation==='evolve'||/几个方向|试试|想几种|想几套|多个方案/.test(text)
 const depth=preview?'preview':'standard'
 if(no||(!explicit&&(fast||declined||!visible||!defect||!targets.length||!source)))return {...result,depth,declined:no||declined}
 const t=text.match(/(?:最多|上限|预算|不超过|限时|within|up to)?\s*(\d+(?:\.\d+)?|两|一|半)\s*(小时|分钟|hours?|mins?)/i)
 const raw=limitMs??(t?({'两':2,'一':1,'半':.5}[t[1]]??Number(t[1]))*(/小时|hour/i.test(t[2])?3600000:60000):undefined)
 if(raw!==undefined)valid(pos(raw),'INVALID_BUDGET')
 const ready=explicit&&raw!==undefined&&source?.project&&Number.isInteger(source.revision)&&targets.length&&scope.length&&!/都精修|全部精修|每件精修/.test(text)
 const domains=[/材质|烘焙|纹理|表面|texture|material/i,/场景|光影|环境|镜头|scene|lighting/i,/全身|协调|步态|运动|动作|motion/i,/机械|机构|结构|造型|形态|geometry/i,/交互|操控|手势|interaction/i].filter(r=>r.test(text)).length
 const local=/只改|只精修|仅对|仅精修|仅限|局部|only (?:the |this )?/i.test(text)
 const wholeReview=!local&&((domains>=3||domains>=2&&/全身|整体|全局|通体|整套|全机|场景.{0,5}电影/.test(text))||/整件|整机|整部|全作品|作品级|整体精修|综合表现|电影.{0,4}场景|whole (?:work|piece)/i.test(text))
 const strategy=wholeReview||/上限|尽可能|深度探索|替代方案|explore/i.test(text)?'explore':'targeted'
 const proposed=Math.min(raw??(strategy==='explore'?precisionCap:1800000),precisionCap)
 return {...result,strategy,wholeReview,depth:ready?'refine':'confirm',limitMs:proposed,capped:raw>precisionCap,reason:defect,explicit,baseline:depth,
  message:(wholeReview?'作品级探索 · ':strategy==='explore'?'局部探索 · ':'局部精修 · ')+(source?.project??'当前稿')+' · '+(scope.join('、')||'请定位要精修的版本和部位')+' · '+(targets.join('、')||'请确定精修目标')+(keep.length?'，保留'+keep.join('、'):'')+'。最多 '+(proposed/60000)+' 分钟，达标即交付，原版保留。'+(ready?'':'开始精修吗？')}
}
// The host calls this with an already confirmed selection. Never deserialize authorization from a project.
export function openRefinement(dir,plan,{authorized=false,deadline,jobIds=[],reserveMs}={}){
 valid(authorized===true&&['confirm','refine'].includes(plan.depth),'PRECISION_NOT_AUTHORIZED')
 const {source,scope,targets,keep=[],limitMs}=plan
 valid(source?.project&&Number.isSafeInteger(source.revision)&&scope?.length&&targets?.length&&targets.length<=3&&new Set(targets).size===targets.length&&pos(limitMs),'INCOMPLETE_SCOPE')
 const file=path.join(dir,'budget.json'),stateFile=path.join(dir,'refinement.json')
 const old=fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):null
 const legacy=old&&!old.scope?.strategy
 const strategy=legacy?'targeted':plan.strategy??'targeted'
 valid(['targeted','explore'].includes(strategy),'INVALID_STRATEGY')
 const binding={...source,scope,targets,keep,jobIds,limitMs,...legacy?{}:{strategy,...(plan.wholeReview&&(!old||old.scope?.wholeReview)?{wholeReview:true}:{})}}
 const clock=begin(dir,source.project,limitMs,{scope:binding,deadline})
 const baseline=source.head??String(source.revision),windowMs=clock.deadline-clock.started
 const initial={strategy,source,scope,targets,keep,baseline,phase:strategy,limitMs:windowMs,met:[],attempts:{},steps:0,trials:[],improvements:[]}
 const s=Object.assign(initial,fs.existsSync(stateFile)?JSON.parse(fs.readFileSync(stateFile)):{})
 valid(equal(s.source,source)&&strategy===s.strategy,'SCOPE_MISMATCH')
 let reserve=s.reserve??reserveMs??Math.min(300000,Math.floor(windowMs*.12))
 valid(Number.isSafeInteger(reserve)&&reserve>=0,'INVALID_RESERVE')
 s.reserve=reserve
 const current=()=>s.best??baseline
 const time=()=>Date.now()-clock.started
 // A reopened host may pause, cancel, or move the source while a worker is running.
 let serial=s.serial??0
 function fresh(){
  if(fs.existsSync(stateFile)){
   const latest=JSON.parse(fs.readFileSync(stateFile))
   valid((latest.serial??0)===serial,'REOPEN_REFINEMENT')
  }
 }
 const save=()=>{
  fresh()
  s.serial=++serial
  s.elapsedMs=time()
  s.missing=targets.filter(t=>!s.met.includes(t))
  s.checkpoints=Object.fromEntries([5,30,60].map(n=>[n,s.elapsedMs<n*60000?null:s.improvements.filter(x=>x.at<=n*60000).at(-1)?.version??baseline]))
  fs.writeFileSync(stateFile+'.tmp',JSON.stringify(s,null,2))
  fs.renameSync(stateFile+'.tmp',stateFile)
  return structuredClone(s)
 }
 if(!fs.existsSync(stateFile))save()
 const close=reason=>{
  if(s.stopReason)return structuredClone(s)
  s.stopReason=reason;s.phase='closed';s.final=s.delivered??current()
  s.result=s.met.length===targets.length?'met':s.best?'partial':'preview'
  s.totalMs=time()
  fs.appendFileSync(path.join(dir,'progress.jsonl'),JSON.stringify({phase:'结束',reason,best:current(),elapsed:s.totalMs})+'\n')
  return save()
 }
 function remaining(){
  fresh()
  if(s.stopReason||s.paused)return 0
  try{return clock.remaining()}catch(e){
   if(e.message==='REFINEMENT_PAUSED')return 0
   if(!['TIMEOUT','CANCELLED'].includes(e.message))throw e
   close(e.message==='CANCELLED'?'cancelled':'time_insufficient');return 0
  }
 }
 function deliver(reason,note){
  if(s.phase==='delivery'||s.stopReason)return structuredClone(s)
  valid(!s.paused,'REFINEMENT_PAUSED')
  if(!remaining())return structuredClone(s)
  valid(['targets_met','diminishing_returns','time_insufficient','deliver_best'].includes(reason),'INVALID_STOP')
  valid(reason!=='targets_met'||s.met.length===targets.length&&(strategy==='targeted'||s.reviewed===current()),'TARGETS_UNMET')
  s.phase='delivery';s.selectionReason=reason;s.selectedMs=time();s.selected=current();s.note=note
  clock.progress('交付',{reason,best:current(),note})
  return save()
 }
 function next(estimateMs=1){
  valid(pos(estimateMs),'INVALID_ESTIMATE')
  const left=remaining()
  if(!left||s.phase==='delivery'||s.needsReview)return 0
  if(left-reserve<estimateMs){deliver('time_insufficient');return 0}
  return left-reserve
 }
 function assess({version,observed={},checks,experiment,defect='overall',method='default',preview,mechanism}){
  valid(!s.stopReason&&!s.paused&&s.phase!=='delivery'&&!s.needsReview,'REFINEMENT_CLOSED')
  if(!remaining())return structuredClone(s)
  valid(typeof version==='string'&&version.length>0&&version!==current(),'MISSING_VERSION')
  const previous=current()
  const comparisons=Object.fromEntries(targets.map(t=>[t,compareEvidence(dir,observed[t],version,previous)]))
  const met=targets.filter(t=>comparisons[t].met||s.met.includes(t)&&comparisons[t].preserved)
  const safe=checks?.deliverable===true&&checks.locks===true&&checks.technical===true&&
   ['recording','motion','rear','task'].every(k=>checks[k]===true)&&
   targets.every(t=>comparisons[t].preserved===true)&&
   (!keep.length||keep.every(k=>checks.protected?.[k]===true))
  const gain=targets.some(t=>comparisons[t].met)
  const accept=safe&&gain&&s.met.every(t=>met.includes(t))
  const actual=String(method).trim().toLowerCase().replace(/(?:stage|pass|round|阶段|第)\s*[-_ ]*\d+(?:轮)?/g,'').trim()||'default'
  const id=JSON.stringify([defect,actual])
  if(strategy==='explore'&&s.attempts[id]>=2)throw Error('CHANGE_METHOD')
  s.steps++
  const row={version,baseline:previous,defect,method:actual,mechanism,experiment,met,checks,observed,comparisons,decision:accept?'keep':'revert',at:time()}
  s.trials.push(row)
  s.attempts[id]=accept?0:(s.attempts[id]??0)+1
  if(accept){
   Object.assign(s,{best:version,met,observed,reviewed:null})
   s.firstDeliverable??={version,at:row.at}
   s.improvements.push({version,at:row.at,met})
  }
  s.switchMethod=s.attempts[id]>=2
  clock.progress(accept?'保留修订':'回到上次可用版本',{version,preview,defect,method:actual,met,checks,accept})
  if(accept&&s.met.length===targets.length){
   if(strategy==='targeted')return deliver('targets_met')
   s.needsReview=true
  }
  if(s.switchMethod&&Object.entries(s.attempts).filter(([k,v])=>JSON.parse(k)[0]===defect&&v>=2).length>1)return deliver('diminishing_returns')
  return save()
 }
 function revisit({version,weakest=[],view,counter,reason,alternatives=[],unavailable,inspection,findings=[]}){
  valid(strategy==='explore'&&!s.stopReason&&!s.paused&&s.phase==='explore'&&version===current(),'INVALID_REVIEW')
  valid(view?.trim()&&counter?.trim()&&reason?.trim()&&weakest.every(t=>targets.includes(t)),'INCOMPLETE_REVIEW')
  if(!remaining())return structuredClone(s)
  if(plan.wholeReview||binding.wholeReview){
   const sections=['identity','readability','close','value','light','motion','assembly','coupling']
   valid(sections.every(k=>typeof inspection?.[k]==='string'&&inspection[k].trim().length>1),'WHOLE_REVIEW_REQUIRED')
   valid(findings.every(f=>sections.includes(f.section)&&f.issue?.trim()&&f.where?.trim()&&['repair','protected','outside','resolved'].includes(f.action)),'UNLOCATED_DEFECT')
   for(const f of findings)if(f.action==='repair'){
    valid(targets.includes(f.target),'OUTSIDE_SCOPE')
    if(!weakest.includes(f.target))weakest=[...weakest,f.target]
   }
  }
  const trials=alternatives.map(id=>s.trials.find(r=>r.version===id)).filter(r=>{
   const x=r?.experiment
   if(!x||!r.checks?.technical||x.source!==baseline||!x.changed?.length||!x.hypothesis||!x.counter||!r.mechanism)return false
   const pair=compareEvidence(dir,x.pair,r.version,baseline)
   return pair.comparison==='visual'&&pair.judgment!=='unclear'
  })
  const explored=trials.some(a=>trials.some(b=>a.mechanism!==b.mechanism&&a.method!==b.method&&
   !equal(a.experiment.changed,b.experiment.changed)&&a.experiment.pair.after!==b.experiment.pair.after))
  s.weakest=weakest;s.needsReview=false
  ;(s.reviews??=[]).push({version,view,counter,reason,weakest,alternatives,explored,unavailable,inspection,findings,at:time()})
  if(weakest.length){
   s.met=s.met.filter(t=>!weakest.includes(t));s.reviewed=null
   return save()
  }
  if(!s.steps)return deliver('deliver_best','原稿无需进一步探索。'+reason)
  if(!explored&&!unavailable){s.needsAlternative=true;return save()}
  s.needsAlternative=false;s.reviewed=version
  s.exploration=explored?'alternatives_compared':'targeted_only'
  return deliver(explored&&s.met.length===targets.length?'targets_met':'deliver_best',unavailable??reason)
 }
 function finish(reason=s.selectionReason,{version=current(),files=[]}={}){
  if(s.stopReason)return structuredClone(s)
  if(reason==='failed'||reason==='cancelled')return close(reason)
  valid(!s.paused&&s.phase==='delivery'&&reason===s.selectionReason,'DELIVERY_REQUIRED')
  if(!remaining())return structuredClone(s)
  valid([baseline,...s.improvements.map(x=>x.version)].includes(version)&&files.length>0,'MISSING_DELIVERY')
  for(const name of files){
   const rel=path.relative(fs.realpathSync(dir),fs.realpathSync(path.resolve(dir,name)))
   const f=fs.statSync(path.resolve(dir,name))
   valid(!rel.startsWith('..')&&!path.isAbsolute(rel)&&f.isFile()&&f.size>0,'MISSING_DELIVERY')
  }
  s.delivered=version;s.files=files;s.deliveryMs=time()-s.selectedMs
  if(version!==current()){
   s.met=s.improvements.find(x=>x.version===version)?.met??[]
   s.fallback=true;reason='deliver_best'
  }
  return close(reason)
 }
 const grant=(ms,end)=>({timeout:ms,env:{GENOVATE_DEADLINE:String(Math.min(end,Date.now()+ms)),GENOVATE_CANCEL:clock.file+'.cancel',GENOVATE_PRECISION_ALLOWED:'1',GENOVATE_PRECISION:clock.file}})
 return {clock,get reserve(){return reserve},reserveForDelivery(ms){valid(pos(ms),'INVALID_RESERVE');reserve=s.reserve=Math.max(ms,reserve);return save()},next,assess,revisit,deliver,finish,read:()=>structuredClone(s),
  changeHead(action,options={}){
   valid(!s.stopReason&&s.phase!=='delivery','REFINEMENT_CLOSED')
   if(!action||action==='pause'){s.paused=true;s.waiting=!action;return save()}
   if(action==='original'){s.paused=false;s.waiting=false;return save()}
   const {directory,plan:next,authorized,jobIds:jobs}=options
   valid(action==='retarget'&&authorized===true&&next?.source?.project===source.project&&next.source.session===source.session&&next.source.head!==source.head&&
    (next.strategy??strategy)===strategy&&next.targets.every(t=>targets.includes(t))&&next.scope.every(k=>scope.includes(k))&&keep.every(k=>next.keep?.includes(k)),'SCOPE_MISMATCH')
   const granted=openRefinement(directory,{...next,strategy},{authorized:true,jobIds:jobs,deadline:clock.deadline})
   close('deliver_best');return granted
  },
  cancel(){if(!s.stopReason)fs.writeFileSync(clock.file+'.cancel','cancel');return close('cancelled')},
  delivery(localLimit=precisionCap){
   valid(pos(localLimit),'INVALID_LIMIT')
   const ms=Math.min(remaining(),localLimit)
   return ms&&s.phase==='delivery'?grant(ms,clock.deadline):null
  },
  step(estimateMs,localLimit=precisionCap){
   valid(pos(localLimit),'INVALID_LIMIT')
   const ms=Math.min(next(estimateMs),localLimit)
   return ms?grant(ms,clock.deadline-reserve):null
  }}
}

