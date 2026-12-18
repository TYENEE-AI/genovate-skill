// Trusted host adapter. Never expose this module on a viewer or accept an uploaded job.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {spawn} from 'node:child_process'
import {isDeepStrictEqual as equal} from 'node:util'
import {playbackCheck} from './playback-check.mjs'
import {openRefinement} from './refine.mjs'
import {reviewPair} from './refine-evidence.mjs'
import {resolveArtifact} from './delivery.mjs'
import {read,save,copy} from './studio.mjs'
import {fieldStudy} from './field-study.mjs'
const cli=fileURLToPath(new URL('../scripts/genovate.mjs',import.meta.url))
const need=(ok,code)=>{if(!ok)throw Error(code)}
const id=x=>{need(/^[a-zA-Z0-9_-]{1,60}$/.test(x),'INVALID_TRIAL');return x}
const current=s=>s.best??s.baseline
function signature({viewer:v,model}){
 const json=JSON.parse(model.toString('utf8',20,20+model.readUInt32LE(12)))
 const count=new Map()
 // Deliberately ignore colors, node labels and numeric tuning.
 for(const n of json.nodes)if(n.mesh!=null){
  const k=json.meshes[n.mesh].primitives.map(x=>json.accessors[x.indices??x.attributes.POSITION].count).join(',')
  count.set(k,(count.get(k)??0)+1)
 }
 return {meshes:[...count].sort(),links:v.artifact.edges.map(e=>[e.type,e.from.part,e.to.part]),controllers:v.behavior.drive.mechanisms.map(m=>[m.type,m.input,m.node,m.unit?.kind]),surfaces:['fins','shades','surfaces','sensors'].map(k=>v.sceneTask[k]?.length??0),site:v.sceneTask.site?.placements?.length??0,rules:v.sceneTask.responses?.map(a=>[a.object,a.other,a.axis,a.input,a.curve.length])??[]}
}
function compile(recipe,out,limit){
 return new Promise((resolve,reject)=>{
  const child=spawn(process.execPath,[cli,'build','--project',recipe,'--out',out,'--json'],{windowsHide:true,env:{...process.env,...limit.env},stdio:['ignore','pipe','pipe']})
  let msg='',reason
  const end=Date.now()+limit.timeout
  const guard=setInterval(()=>{
   if(Date.now()>=end||fs.existsSync(limit.env.GENOVATE_CANCEL)||read(path.join(path.dirname(limit.env.GENOVATE_PRECISION),'refinement.json')).paused){
    reason='STOPPED';child.kill()
   }
  },200)
  for(const stream of [child.stdout,child.stderr])stream.on('data',a=>{msg=(msg+a).slice(-1600)})
  child.once('error',e=>{clearInterval(guard);reject(e)})
  child.once('close',n=>{clearInterval(guard);if(n||reason)reject(Error(reason??msg));else resolve()})
 })
}
export function canonical(x){
 if(x===null||typeof x==='string'||typeof x==='boolean'||typeof x==='number'&&Number.isFinite(x))return x
 if(Array.isArray(x))return Array.from(x,canonical)
 if(typeof x!=='object'||Object.getPrototypeOf(x)!==Object.prototype||Object.getOwnPropertySymbols(x).length)throw Error('INVALID_INTENT')
 return Object.fromEntries(Object.entries(x).filter(([,v])=>v!==undefined).map(([k,v])=>[k,canonical(v)]))
}
export function exploration(directory,{approval,plan,ordinary,frames,deadline,reserveMs}={}){
 need(approval?.confirmed===true&&approval.by&&approval.scope,'PRECISION_NOT_AUTHORIZED')
 approval=canonical(approval)
 if(plan)plan=canonical(plan)
 const dir=path.resolve(directory),at=(...p)=>path.join(dir,...p),file=at('host.json')
 if(!fs.existsSync(file)){
  need(approval?.confirmed===true&&approval.by&&approval.scope&&ordinary&&plan?.strategy==='explore','PRECISION_NOT_AUTHORIZED')
  const list=x=>Array.isArray(x)&&x.length>0&&x.every(v=>typeof v==='string'&&v.trim())
  need(['confirm','refine'].includes(plan.depth)&&plan.source?.project&&Number.isSafeInteger(plan.source.revision)&&list(plan.targets)&&plan.targets.length<=3&&new Set(plan.targets).size===plan.targets.length&&list(plan.scope),'INCOMPLETE_SCOPE')
  const a=resolveArtifact(ordinary),source=plan.source,ref=a.viewer.revisionRef
  need(a.editable&&a.manifest.id===source.project&&a.manifest.revision===source.revision&&
   id(source.head??String(source.revision))===(ref.node?.split('/').at(-1)??String(ref.revision)),'WRONG_SOURCE')
  need(!fs.existsSync(at('budget.json')),'EXISTING_JOB')
  need(Number.isSafeInteger(plan.limitMs)&&plan.limitMs>0,'INCOMPLETE_SCOPE')
  if(Array.isArray(approval.scope))need(plan.scope.every(x=>approval.scope.includes(x)),'SCOPE_MISMATCH')
  if(approval.maxMs!=null)need(plan.limitMs<=approval.maxMs,'SCOPE_MISMATCH')
  save(file,{wholeReview:true,approval,plan,frames,baseline:a.product,started:Date.now(),deadline:Math.min(deadline??Infinity,Date.now()+plan.limitMs,Date.now()+7200000),reserveMs:reserveMs??30000})
 }
 const job=read(file)
 need(equal(approval,job.approval)&&(!plan||equal(job.plan,plan)),'SCOPE_MISMATCH')
 const run=openRefinement(dir,{...job.plan,wholeReview:job.wholeReview}, {authorized:true,deadline:job.deadline,reserveMs:job.reserveMs})
 const base=run.read().baseline,product=k=>k===base?job.baseline:at(id(k),'product')
 const state=()=>{
  const s=run.read(),selected=s.final??current(s)
  return {current:selected,product:product(selected),msLeft:Math.max(0,run.clock.deadline-Date.now()),missing:s.missing,phase:s.phase,stop:s.stopReason,paused:s.paused,next:s.stopReason?'done':s.paused?'resolve-head':s.phase==='delivery'?'finish':s.needsReview?'revisit':'observe-or-try'}
 }
 async function capture(k){
  const g=run.step(1000)
  need(g,'NO_MORE_STEPS')
  const controller=new AbortController(),end=Date.now()+g.timeout
  const timer=setInterval(()=>{if(Date.now()>=end||fs.existsSync(g.env.GENOVATE_CANCEL)||read(at('refinement.json')).paused)controller.abort()},200)
  const when=Date.now()
  try{
   const locks=k===base?undefined:read(at(base,'shots','study.json'))
   const report=await fieldStudy(product(k),at(id(k),'shots'),{...job.frames,locks,signal:controller.signal})
   if(locks)need(equal(JSON.parse(JSON.stringify(report.frames.map(f=>f.capture))),locks.frames.map(f=>f.capture)),'UNMATCHED_CAPTURE')
   const variable=k===base?null:read(at(k,'plan.json')).variable
   if(variable){
    need(['lighting','camera'].includes(variable),'UNKNOWN_VARIABLE')
    await fieldStudy(product(k),at(id(k),'art'),{...job.frames,locks,variable,signal:controller.signal})
   }
   run.clock.progress('现场实拍',{version:k,ms:Date.now()-when})
   return state()
  }finally{clearInterval(timer)}
 }
 function propose(k,proposal){
  need(run.next(1000)&&k!==base&&!fs.existsSync(at(id(k)))&&fs.existsSync(at(base,'shots','study.json')),'CANNOT_PROPOSE')
  need(['location','hypothesis','counter','method','mechanism','defect'].every(key=>proposal[key]?.trim())&&proposal.changes?.length&&proposal.changes.every(x=>job.plan.scope.includes(x)),'INCOMPLETE_PLAN')
  const recipe=at(k,'recipe')
  const original=resolveArtifact(job.baseline)
  save(at(k,'plan.json'),{...proposal,source:base,at:Date.now()})
  copy(path.join(original.product,'source'),recipe)
  const brief=read(path.join(recipe,'brief.json'))
  save(path.join(recipe,'brief.json'),{...brief,parentRevision:brief.revision,revision:brief.revision+1,change:proposal.hypothesis})
  const line=path.join(recipe,'parts/lineage.json')
  save(line,{...(fs.existsSync(line)?read(line):{}),node:'refine/'+k,parents:[original.viewer.revisionRef.node??base],mode:'refine'})
  run.clock.progress('提出方案',{version:k,recipe,method:proposal.method})
  return {...state(),recipe}
 }
 async function build(k,estimateMs=15000){
  const g=run.step(estimateMs),start=Date.now()
  need(g&&id(k)!==base&&read(at(k,'plan.json')).source===base&&!fs.existsSync(product(k)),'NO_MORE_STEPS')
  try{
   await compile(at(k,'recipe'),product(k),g)
   const a=resolveArtifact(job.baseline),b=resolveArtifact(product(k))
   const brief=x=>read(path.join(x.product,'source/brief.json'))
   need(b.manifest.id===a.manifest.id&&b.viewer.revisionRef.node==='refine/'+k&&b.manifest.revision===a.manifest.revision+1&&brief(a).seed===brief(b).seed&&brief(a).prompt===brief(b).prompt&&
    b.viewer.sceneTask.goal===a.viewer.sceneTask.goal&&b.viewer.sceneTask.target===a.viewer.sceneTask.target,'IDENTITY_CHANGED')
   const old=signature(a),now=signature(b)
   const changed=Object.keys(now).filter(x=>!equal(now[x],old[x])).map(x=>[x,now[x]])
   const controls=x=>[...x.viewer.behavior.drive.inputs.map(n=>n.id),...x.viewer.sceneTask.objects.filter(o=>o.dragAxis).map(o=>'move/'+o.id)]
   const compatible=controls(a).every(x=>controls(b).includes(x))&&(!a.viewer.recording||!!b.viewer.recording&&!b.viewer.recordingGap)
   const ms=Date.now()-start
   save(at(k,'built.json'),{ms,changed,compatible,finished:Date.now()})
   run.clock.progress('构建完成',{version:k,ms,compatible})
   run.reserveForDelivery(Math.ceil(ms*1.5+5000))
   return state()
  }catch(e){
   save(at(k,'failure.json'),{at:Date.now(),reason:e.message})
   throw e
  }
 }
 function assess(k,{reviews,checks,baselineReview}){
  const previous=current(run.read()),p=read(at(id(k),'plan.json')),built=read(at(k,'built.json'))
  need(!!run.next(1)&&k!==previous&&!run.read().trials.some(x=>x.version===k),'CLOSED_TRIAL')
  const pair=(from,n,r)=>{
   const shot=id(r.shot),before=from+'/shots/'+shot+'.png',after=k+'/shots/'+shot+'.png'
   const review=reviewPair(dir,k+'-'+id(n),{...r,before,after,by:r.by??'agent'})
   return {kind:'visual',base:from,candidate:k,before,after,review,change:p.hypothesis,reason:r.effect}
  }
  const observed=Object.fromEntries(job.plan.targets.map((t,i)=>[t,pair(previous,'goal'+i,reviews[t])]))
  const primary=previous===base?Object.values(observed)[0]:pair(base,'base',baselineReview)
  const experiment={source:base,hypothesis:p.hypothesis,counter:p.counter,changed:built.changed,pair:primary}
  run.assess({...p,version:k,experiment,observed,checks:{...checks,recording:built.compatible&&checks.recording===true}})
  return state()
 }
 async function finish(){
  let k=current(run.read())
  need(run.delivery(),'DELIVERY_REQUIRED')
  let a=resolveArtifact(product(k))
  const {chromium}=await import('playwright-core')
  const browser=await chromium.launch({...process.env.GENOVATE_CHROME?{executablePath:process.env.GENOVATE_CHROME}:{channel:'chrome'},args:['--enable-unsafe-swiftshader'],timeout:Math.min(16000,run.delivery().timeout)})
  try{
   const failures=[]
   const timer=setTimeout(()=>browser.close().catch(()=>{}),run.delivery().timeout)
   try{
    for(const key of new Set([k,...run.read().improvements.map(x=>x.version).reverse(),base])){
     try{
      const art=resolveArtifact(product(key))
      const proof=await playbackCheck(browser,art,Math.min(24000,run.delivery().timeout))
      k=key;a=art;save(at('reopen.json'),{version:k,proof,failures})
      break
     }catch(e){failures.push({version:key,error:e.message.slice(0,500)});save(at('reopen.json'),{failures})}
    }
    need(read(at('reopen.json')).proof,'REOPEN_FAILED')
   }finally{clearTimeout(timer)}
  }finally{await browser.close()}
  need(a.editable&&a.manifest.id===job.plan.source.project&&fs.statSync(path.join(a.product,'index.html')).size>0,'UNAVAILABLE')
  save(at('selected.json'),{version:k,product:a.product,revision:a.viewer.revisionRef,elapsedMs:Date.now()-job.started})
  run.finish(undefined,{version:k,files:['selected.json','reopen.json',k+'/shots/study.json']})
  return state()
 }
 return {state,capture,propose,build,assess,finish,run}
}
