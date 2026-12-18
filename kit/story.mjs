// An offline history of complete, immutable products. Branches point to nodes;
// an interrupted publish leaves either an old pointer or a complete new node.
import fs from 'node:fs'
import path from 'node:path'
import {randomUUID} from 'node:crypto'
import {isDeepStrictEqual as same} from 'node:util'
import {save,read,copy,loadData,studio,validate} from './studio.mjs'
import {budget,checkDeadline,publishDirectory} from './budget.mjs'
import {lock} from './session.mjs'
import {optional} from './artifact.mjs'
import {readEditGraph,planEdit,impact} from './edit-graph.mjs'
import {applyEdit,protectedParts} from './variation.mjs'
import {verifyLocks} from './evolve.mjs'
import {requireThat as check} from './scene.mjs'
const ok=(v,m)=>check(v,'CHOICE_INVALID',m)
const safe=s=>{ok(typeof s==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(s)&&!Object.hasOwn(Object.prototype,s),'无效的版本编号');return s}
const child=(p,s)=>path.join(p,safe(s))
function snapshot(s){
 return {session:s.session,branch:s.branch,head:s.head,epoch:s.epoch}
}
export async function story(v,build){
 ok(v.run,'story --run DIR [--project SOURCE | --request COMMAND | --out NEW]')
 const root=path.resolve(v.run),index=path.join(root,'story.json'),nodes=path.join(root,'nodes')
 const node=id=>child(nodes,id),meta=id=>read(path.join(node(id),'node.json'))
 const product=id=>path.join(node(id),'product')
 const initial=v.project&&loadData(v.project)
 const within=(base,dir)=>{const r=path.relative(base,dir);return !r||!path.isAbsolute(r)&&r!=='..'&&!r.startsWith('..'+path.sep)}
 if(initial){
  ok(!fs.existsSync(root)&&!within(initial.source,root),'新故事需要工程外的空目录')
  const tmp=fs.mkdtempSync((fs.mkdirSync(path.dirname(root),{recursive:true}),root+'.init-'))
  try{
   const session=randomUUID(),head='start',dest=path.join(tmp,'nodes',head)
   await build(initial.source,path.join(dest,'product'))
   save(path.join(dest,'node.json'),{id:head,parents:[],origin:initial.lineage?.node??initial.brief.id+'@'+initial.brief.revision,seed:initial.brief.seed,mode:'create'})
   save(path.join(tmp,'story.json'),{schema:'genovate.story/1',session,head,branch:'main',branches:{main:head},epoch:0,decisions:[]})
   publishDirectory(tmp,root)
  }catch(e){fs.rmSync(tmp,{recursive:true,force:true});throw e}
 }
 const s=read(index)
 ok(s.schema==='genovate.story/1','需要可续作工程目录')
 const reply=(state=s)=>({...snapshot(state),product:product(state.head),node:meta(state.head),branches:state.branches})
 if(v.out){
  const dest=path.resolve(v.out)
  ok(!fs.existsSync(dest)&&!within(root,dest),'请导出到新目录')
  const ids=new Set()
  function visit(id){
   if(ids.has(id))return
   ids.add(id)
   for(const parent of meta(id).parents)visit(parent)
  }
  Object.values(s.branches).forEach(visit);(s.donors??[]).forEach(visit);visit(s.head)
  for(const id of ids)fs.cpSync(node(id),path.join(dest,'nodes',id),{recursive:true})
  // Imported products are already inside the archive. Do not export machine-local donor paths.
  for(const d of s.decisions.filter(d=>d.input.action==='import')){
   const id=d.input.decisionId,ref='nodes/'+id+'/product'
   d.input.product=ref
   const file=path.join(dest,'nodes',id,'node.json'),node=read(file)
   node.command.product=ref;save(file,node)
  }
  save(path.join(dest,'story.json'),s)
  return {out:dest,count:ids.size,head:s.head}
 }
 if(!v.request)return reply()
 const cmd=read(v.request),id=safe(cmd.decisionId),action=cmd.action
 const prior=s.decisions.find(d=>d.input.decisionId===id)
 if(prior){
  check(same(prior.input,cmd),'DECISION_CONFLICT','同一决策编号内容不同')
  return {...reply(),replayed:true,committed:prior.to}
 }
 check(same(snapshot(s),cmd.expected),'STALE_CHOICE','页面已过期。请刷新当前分支，或回到原来的版本。')
 const prev=s.head,p=loadData(product(prev)),authority=cmd.by??'agent'
 ok(['agent','user'].includes(authority),'未知选择人')
 if(action==='prepare'){
  ok(['evolve','breed','concept'].includes(cmd.mode),'请选择创作方式')
  const release=lock(root)
  try{
  check(same(snapshot(read(index)),cmd.expected),'STALE_CHOICE','准备期间版本已变更')
  const dir=child(path.join(root,'rounds'),id)
  const options={...cmd.options}
  if(fs.existsSync(path.join(dir,'origin.json'))){
   const old=read(path.join(dir,'origin.json'))
   check(same(old.command,cmd),'DECISION_CONFLICT','预览编号已使用，请换一个编号')
   return {...old.reply,replayed:true}
  }
  if(cmd.mode==='evolve'){
   options.interactive=true
   const history=s.decisions.filter(x=>x.input.action==='choose'&&x.input.batch).slice(-5)
   options.recent=history.flatMap(d=>(meta(d.to).recent??[]).filter(item=>
    !item.sceneGenome||item.id===d.input.batch+'/'+d.input.pick)).slice(-15)
  }
  if(cmd.mode!=='breed')ok(!cmd.donor,'只有融合操作能指定供体')
  fs.mkdirSync(path.dirname(dir),{recursive:true})
  const request=dir+'.json'
  if(fs.existsSync(request))check(same(read(request),options),'DECISION_CONFLICT','重试时请保留原始请求或更换编号')
  else fs.writeFileSync(request,JSON.stringify(options),{flag:'wx'})
  const b=cmd.mode==='breed'?product(cmd.donor):undefined
  if(b)ok(cmd.donor!==prev&&fs.existsSync(path.join(b,'model.glb')),'请先导入另一份作品')
  if(fs.existsSync(dir))fs.renameSync(dir,dir+'.incomplete-'+randomUUID())
  const r=await studio(cmd.mode,{project:p.source,b,out:dir,request})
  const shown=r.choices.map(x=>x.id).filter(x=>!['parent','donor'].includes(x))
  const result={...r,batch:id,shown,expected:cmd.expected}
  save(path.join(dir,'origin.json'),{expected:cmd.expected,donor:cmd.donor,shown,runId:r.runId,command:cmd,reply:result})
  return result
  }finally{release()}
 }
 if(action==='adopt'){
  const ref=safe(cmd.node),n=meta(ref)
  ok(n.mode!=='donor'&&n.parents.length&&fs.existsSync(path.join(product(ref),'model.glb'))&&fs.existsSync(path.join(product(ref),'manifest.json')),'请选取已成功构建的分支')
  ok(!s.branches[id]&&!['main','start'].includes(id),'请换一个新分支名')
  s.head=ref;s.branch=id;s.branches[id]=ref
 }else if(action==='back'){
  s.head=meta(prev).parents[0];ok(s.head&&meta(s.head).mode!=='donor','已经到起点')
 }else if(action==='checkout'){
  const branch=safe(cmd.branch)
  ok(s.branches[branch],'找不到该分支')
  s.branch=branch;s.head=s.branches[branch]
 }else{
  ok(['edit','choose','import','record','refine'].includes(action),'请选择编辑、提交、录制、导入或历史操作')
  ok(!['main','start'].includes(id),'请使用新的决策编号')
  const dest=node(id)
  if(fs.existsSync(dest)){
   check(same(meta(id).command,cmd),'DECISION_CONFLICT','该节点已由另一决策占用')
  }else{
   const tmp=fs.mkdtempSync(path.join(root,'.draft-'))
   try{
    const folder=path.join(tmp,'project'),target=path.join(tmp,'product')
    const parents=[prev]
    let grant
    let mode=action,expectedScene,delta,repairs,proof,selected,recent,by=authority
    if(action==='import'){
     // Inert foreign assets. Neither donor design.mjs nor its HTML is imported.
     mode='donor';parents.length=0
     const src=path.resolve(cmd.product)
     ok(fs.statSync(path.join(src,'model.glb')).size<=128*1024*1024,'供体超出单件预算')
     const source=path.join(target,'source')
     fs.mkdirSync(path.join(source,'parts'),{recursive:true})
     for(const f of ['model.glb','source/brief.json','source/viewer.json'])fs.copyFileSync(path.join(src,f),path.join(target,f))
     for(const k of ['traits','observe','genome','appearance','morphology','modules','design-space','lineage']){
      const data=optional(path.join(src,'source'),k)
      if(data)save(path.join(source,'parts',k+'.json'),data)
     }
     loadData(target)
    }else{
     if(action==='choose'){
      const round=child(path.join(root,'rounds'),cmd.batch),r=read(path.join(round,'origin.json'))
      check(same(r.expected,cmd.expected)&&same(cmd.shown,r.shown)&&r.shown.includes(cmd.pick)&&r.runId===read(path.join(round,'run.json')).runId,'STALE_CHOICE','候选批次或顺序已变化')
      const chosen=read(path.join(round,'run.json')).nodes.find(n=>n.id===cmd.pick)
      if(chosen.proof?.partial)ok(cmd.acceptPartial===true,'部分迁移需要用户接受')
      await studio('choose',{run:round,id:cmd.pick,out:folder,by,acceptPartial:cmd.acceptPartial,reason:cmd.reason})
      selected=cmd.pick
      expectedScene=chosen.metrics?.scene
      recent=read(path.join(round,'run.json')).nodes.filter(x=>x.signature).map(x=>({id:cmd.batch+'/'+x.id,...x.signature}))
      if(r.donor)parents.push(r.donor)
      const chosenData=loadData(folder)
      check(same(chosenData.genome,chosen.genome),'STALE_CHOICE','选中结果与预览不符')
      ;({mode,proof,repairs}=chosenData.lineage)
     }else if(action==='refine'){
      check(process.env.GENOVATE_PRECISION,'PRECISION_NOT_AUTHORIZED','精修需要宿主授权')
      grant=budget(process.env.GENOVATE_PRECISION,p.brief.id)
      const scope=grant.scope
      check(scope?.revision===p.brief.revision&&scope.session===s.session&&scope.head===prev&&scope.jobIds?.includes(id),'SCOPE_MISMATCH','授权与当前修订或任务不符')
      grant.remaining(0,{producing:true})
      copy(p.source,folder)
      const changes=cmd.set??{},patch=cmd.design??{}
      const keys=[...Object.keys(changes),...Object.keys(patch),...cmd.authorRevision===true?['authorRevision']:[],...cmd.texture===true?['texture']:[]]
      ok(keys.length&&keys.every(k=>scope.scope.includes(k)&&!scope.keep.includes(k)),'修改内容超出授权或碰到锁定项')
      ok(Object.keys(patch).every(k=>['language','craft','finishTints','plausibility','presentation'].includes(k)),'仅迁移设计信息')
      if(cmd.authorRevision===true){
       // Host-authored code only. No file path or source string from a request, donor or web page.
       const trusted=path.join(path.dirname(grant.file),'author'),file=path.join(trusted,id+'.mjs')
       ok(fs.existsSync(file)&&!fs.lstatSync(trusted).isSymbolicLink()&&fs.lstatSync(file).isFile(),'需要宿主为这次授权准备的修订')
       fs.copyFileSync(file,path.join(folder,'design.mjs'))
      }
      const next={...p.genome,...changes}
      validate(p,next);verifyLocks(p,p.lineage??{},next)
      const graph=readEditGraph(p.source,p.genome,read(path.join(p.source,'viewer.json')).artifact)
      if(graph){
       const affected=impact(graph,next).affected
       check(![...protectedParts(p.source),...scope.keep].some(k=>affected.includes(k)),'LOCK_CONFLICT','精修触及保护部位')
      }
      save(path.join(folder,'parts/genome.json'),next)
      save(path.join(folder,'brief.json'),{...p.brief,delivery:cmd.texture?{...p.brief.delivery,profile:'textured'}:p.brief.delivery,revision:p.brief.revision+1,parentRevision:p.brief.revision,change:cmd.reason??'局部精修',design:{...p.brief.design,...patch}})
      grant.progress('检查局部修订',id)
     }else if(action==='record'){
      ok(cmd.take?.schema==='genovate.input/1'&&cmd.take.events?.length<=4096,'请选择已保存的短动作')
      if(cmd.take.sceneReplay){
       const ref=read(path.join(p.source,'viewer.json')).revisionRef
       check(ref&&same(cmd.take.source,ref),'STALE_CHOICE','录制来自其他作品或旧节点，请回到原版采用。')
      }
      copy(p.source,folder)
      save(path.join(folder,'parts/take.json'),cmd.take)
      save(path.join(folder,'brief.json'),{...p.brief,revision:p.brief.revision+1,parentRevision:p.brief.revision,change:cmd.reason??'保留本次操作'})
     }else if(action==='edit'&&cmd.edit?.instance){
      const {instance,length,tint,role,finish}=cmd.edit
      const viewer=read(path.join(p.source,'viewer.json'))
      const part=viewer.artifact?.parts.find(p=>p.id===instance)
      ok(viewer.sceneTask&&part&&role===part.role,'所选部件已改变，请重新选择')
      check(!protectedParts(p.source).some(id=>[part.id,part.node].includes(id)),'LOCK_CONFLICT','该实例已锁定')
      ok((length!=null||tint||finish)&&(!finish||[`metal`,`matte`].includes(finish))&&(!tint||/^#[a-f0-9]{6}$/i.test(tint)),'请指定局部变化')
      const spec=optional(p.source,'instances')??{items:{}}
      const old=spec.items[instance]
      const parent=viewer.artifact.edges.find(e=>e.to.part===instance)?.from.part
      const affected=[instance]
      if(length!=null)for(const id of affected)for(const e of viewer.artifact.edges)if(e.from.part===id&&!affected.includes(e.to.part))affected.push(e.to.part)
      check(!protectedParts(p.source).some(id=>affected.includes(id)),'LOCK_CONFLICT','安装点移动会影响受保护的子部件')
      const next={...old,role,...finish&&{finish},...parent&&{parent},...length!=null?{length}:{},...tint?{tint}:{}}
      ok(!same(next,old),'已经是这一版本')
      spec.items[instance]=next
      copy(p.source,folder)
      save(path.join(folder,'parts/instances.json'),spec)
      save(path.join(folder,'brief.json'),{...p.brief,revision:p.brief.revision+1,parentRevision:p.brief.revision,change:cmd.reason??'局部调整 '+part.role})
      repairs=[{operation:'instance',affected,before:old,after:next}]
     }else{
      const edit=cmd.edit,graph=readEditGraph(p.source,p.genome,read(path.join(p.source,'viewer.json')).artifact)
      const frozen=protectedParts(p.source)
      const plan=edit.rule||edit.set?planEdit(graph,edit,frozen):applyEdit(graph?.modules,p.genome,{...edit,schema:'genovate.edit/1'},frozen)
      validate(p,plan.genome);verifyLocks(p,p.lineage??{},plan.genome)
      copy(p.source,folder)
      save(path.join(folder,'parts/genome.json'),plan.genome)
      save(path.join(folder,'brief.json'),{...p.brief,revision:p.brief.revision+1,parentRevision:p.brief.revision,change:cmd.reason??edit.operation})
      repairs=plan.repairs
     }
     const next=loadData(folder),graph=readEditGraph(p.source,p.genome,read(path.join(p.source,'viewer.json')).artifact)
     if(graph)delta=impact(graph,next.genome)
     const origin=next.lineage??{}
     if(action==='edit'&&cmd.edit?.instance){
      delta={operation:'instance',affected:repairs[0].affected}
      if(cmd.scene)origin.sceneStart={...origin.sceneStart,objects:cmd.scene.objects,locks:cmd.scene.locks}
     }
     const {readGLB}=await import('./scene.mjs')
     const {observations}=await import('./observations.mjs')
     const model=await readGLB(fs.readFileSync(path.join(product(prev),'model.glb')))
     const actual=observations(model.scene,model.animations.find(x=>x.name===p.config.clip)??model.animations[0],read(path.join(p.source,'viewer.json')))
     // Proof for a single transfer belongs to that node only.
     save(path.join(folder,'parts/lineage.json'),{...origin,parentObservations:actual,proof,eventProof:action==='choose'?origin.eventProof:undefined,mode,repairs,by,node:s.session+'/'+id,id,parents:parents.map(k=>s.session+'/'+k),generation:origin.generation??0,operations:delta??origin.operations})
     const baseline=fs.existsSync(path.join(p.source,'resolved.json'))?read(path.join(p.source,'resolved.json')):null
     if(baseline?.proof&&optional(p.source,'protect'))save(path.join(folder,'parts/baseline.json'),{revision:p.brief.revision,...baseline.proof})
     await build(folder,target)
     grant?.remaining(0,{producing:true});checkDeadline()
     const produced=loadData(target)
     if(expectedScene){
      const {runTask}=await import('./shared/encounter.mjs')
      const cfg=read(path.join(produced.source,'viewer.json')),actual=runTask(cfg.sceneTask,cfg.behavior.drive,{ticks:expectedScene.ticks})
      check(actual.result.sun===expectedScene.sun&&actual.position.every((x,i)=>Math.abs(x-expectedScene.position[i])<.012)&&actual.result.arrived===expectedScene.arrived,'STALE_CHOICE','同一扰动下重建结果与预览不同，保留原稿。')
     }
     if(proof&&fs.existsSync(path.join(target,'lineage.json')))proof=read(path.join(target,'lineage.json')).proof??proof
     check(same(produced.genome,next.genome),'STALE_CHOICE','重建与选中结果不一致')
     fs.rmSync(folder,{recursive:true})
    }
    save(path.join(tmp,'node.json'),{id,mode,parents,command:cmd,selected,by,recent,repairs,proof,delta,seed:loadData(target).brief.seed})
    publishDirectory(tmp,dest,()=>{checkDeadline();grant?.remaining(0,{producing:true})})
   }finally{if(fs.existsSync(tmp))fs.rmSync(tmp,{recursive:true,force:true})}
  }
  if(action!=='import'){
   if(s.branches[s.branch]!==prev)s.branch=id==='main'?'branch_'+randomUUID():id
   s.head=id;s.branches[s.branch]=id
  }else (s.donors??=[]).push(id)
 }
 const release=lock(root)
 try{
  const current=read(index)
  if(action==='refine'&&(cmd.draft||cmd.authorRevision||!same(snapshot(current),cmd.expected))){
   return {...reply(current),retained:id,preview:product(id),nextActions:['compare','adopt']}
  }
  check(same(snapshot(current),cmd.expected),'STALE_CHOICE','已保留并发草稿，当前稿已更新')
  checkDeadline()
  if(action==='refine')budget(process.env.GENOVATE_PRECISION,p.brief.id).remaining(0,{producing:true})
  s.decisions.push({input:cmd,from:prev,to:s.head});s.epoch++
  save(index,s)
  return reply()
 }finally{release()}
}
