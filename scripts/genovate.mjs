#!/usr/bin/env node
import fs from 'node:fs'
import {createHash} from 'node:crypto'
const checksum=p=>createHash('sha256').update(fs.readFileSync(p)).digest('hex')
import path from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {parseArgs} from 'node:util'
import {construct} from '../kit/project.mjs'
import {checkDeadline,publishDirectory} from '../kit/budget.mjs'
import {optional,manifest as compileManifest,verifyManifest,sourceKey} from '../kit/artifact.mjs'
import {proof,enforce} from '../kit/proof.mjs'
import {briefOK,requireThat as check,bake,forma,writeGLB} from '../kit/scene.mjs'
import {validate,inspect,bindings} from '../kit/verify.mjs'
import {prepare} from '../kit/texture.mjs'
const home=fileURLToPath(new URL('../',import.meta.url))
const read=file=>JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''))
const json=(file,data)=>fs.writeFileSync(file,JSON.stringify(data,null,2)+'\n')
const version=read(path.join(home,'package.json')).version
function revise(dir,out,change){
  check(dir&&out&&change?.trim(),'USAGE','revise --dir PREVIOUS --out NEW_PROJECT --change "修改要求"')
  check(!fs.existsSync(out),'VERSION_EXISTS','原有文件已保留。请选择未使用的新项目路径。')
  const source=path.resolve(dir,'source')
  const brief=read(path.join(source,'brief.json'))
  briefOK(brief)
  const prior=brief.revision
  brief.parentRevision=prior
  brief.revision=prior+1
  brief.change=change
  fs.mkdirSync(out,{recursive:true})
  fs.copyFileSync(path.join(source,'design.mjs'),path.join(out,'design.mjs'))
  if(fs.existsSync(path.join(source,'parts')))fs.cpSync(path.join(source,'parts'),path.join(out,'parts'),{recursive:true})
  const resolved=path.join(source,'resolved.json')
  if(fs.existsSync(resolved)){
    const r=read(resolved)
    check(r.source===sourceKey(source),'MANIFEST_INVALID','原始工程内容已改变，不能直接继承保护证据。')
    fs.mkdirSync(path.join(out,'parts'),{recursive:true})
    json(path.join(out,'parts/baseline.json'),{revision:prior,...r.proof})
  }
  json(path.join(out,'brief.json'),brief)
  return {status:'ready_for_edit',project:path.resolve(out),id:brief.id,parentRevision:prior,revision:brief.revision,change}
}
async function build(project,out,{diagnostic=false}={}){
  checkDeadline()
  const start=performance.now(),ms={}
  let last=start
  function mark(name){checkDeadline();const t=performance.now();ms[name]=Math.round(t-last);last=t}
  check(project&&out,'USAGE','build --project <dir> --out <new dir>')
  project=path.resolve(project);out=path.resolve(out)
  check(!fs.existsSync(out),'VERSION_EXISTS','已保留旧版，请选择新目录。')
  const brief=read(path.join(project,'brief.json'));briefOK(brief)
  const sourceHash=sourceKey(project)
  fs.mkdirSync(path.dirname(out),{recursive:true})
  const tmp=fs.mkdtempSync(out+'.tmp-'),file=name=>path.join(tmp,name)
  try{
    fs.mkdirSync(file('source'))
    for(const name of ['brief.json','design.mjs','parts']){
      const input=path.join(project,name)
      if(name!=='parts'||fs.existsSync(input))fs.cpSync(input,file('source/'+name),{recursive:true})
    }
    const design=await import(pathToFileURL(file('source/design.mjs')))
    const source=file('source'),protection=optional(source,'protect'),baseline=optional(source,'baseline')
    const {ctx,environment,artifact,viewer,checks,motionRegions=optional(source,'motion-regions'),motionPairs=optional(source,'motion-pairs'),relations:spec=brief.behavior.relations}=await construct({source,design},brief,optional(source,'genome'))
    const assembly=ctx.fab.items,extra={},meta={engine:version,seed:brief.seed,sourceHash}
    const record=(key,name,data)=>{json(file(name),data);extra[key]=name}

    if(brief.design?.presentation)viewer.art={...viewer.art,...brief.design.presentation}
    delete viewer.reviewOnly;delete viewer.auditOnly
    const audit=ctx.spec&&(await import('../kit/generators/validate-geometry.mjs')).geometry
    const initial=audit?.(ctx.root,artifact,ctx.spec.intent,meta)
    mark('design')
    const duration=brief.behavior.durationSec
    viewer.locale??=brief.delivery.locale
    viewer.seed=brief.seed
    viewer.revisionRef={project:brief.id,revision:brief.revision,node:optional(source,'lineage')?.node}
    check(viewer.actions?.some(a=>a.id===brief.behavior.trigger),'ACTION_INVALID','触发器与设计不一致。',4)
    const clip=bake(ctx,viewer,brief)
    const {prepareChannels}=await import('../kit/channels.mjs')
    prepareChannels(viewer,clip,ctx.parts)
    if(artifact?.handles.length)(await import('../kit/handle-table.mjs')).calibrate(viewer,clip)
    const authored=proof(ctx.root,clip,artifact,brief.seed)
    const locks=enforce(protection,baseline,authored,'design')
    const relations=ctx.fab.rules.length?{...spec,rules:[...(spec?.rules??[]),...ctx.fab.rules]}:spec
    environment?.check(ctx.parts,relations)
    if(environment)json(file('habitat.json'),environment.record)
    if(brief.behavior.requireRelations)check(relations?.allClips,'RELATION_INVALID','需要覆盖全部片段的行为规则',4)
    bindings(inspect(ctx.root),viewer,clip,duration)
    mark('motion')
    const shading=ctx.craft.shadows.length?(await import('../kit/shade.mjs')).shade(ctx,clip,ctx.craft.shadows):[]
    if(ctx.spec?.finish)(await import('../kit/bake/finish.mjs')).schedule(ctx,brief,meta)
    const reports=[],detail={}
    detail.surfaces=await (await import('../kit/bake/surfaces.mjs')).discover(ctx,brief,viewer,clip)
    const targets=await prepare(ctx.root,brief,reports,detail)
    if(detail.regions)json(file('detail-budget.json'),detail)
    if(reports.length){
      for(const [i,{heat,identity,report}] of reports.entries()){
       if(heat)fs.writeFileSync(file(report.heat='coverage-'+i+'.png'),heat)
       if(identity)fs.writeFileSync(file(report.identity='identity-'+i+'.png'),identity)
      }
      json(file('bake-report.json'),reports.map(x=>x.report))
      if(ctx.spec?.finish){
       const failures=reports.filter(x=>x.report.status==='degraded').map(x=>x.report.group)
       record('finish','finish-summary.json',{schema:'genovate.finish-summary/1',...meta,status:failures.length?'degraded':'passed',failures,groups:ctx.spec.finish.groups.map(g=>g.id)})
      }
    }
    if(ctx.sweep)record('clearance','stroke-report.json',ctx.sweep)
    if(ctx.actuators)record('actuators','actuator-report.json',ctx.actuators)
    if(ctx.work||ctx.localWork?.length)record('reuse','reuse.json',{projection:ctx.work??[],geometry:ctx.localWork??[],assembly:'complete'})
    mark('texture')
    const bytes=await writeGLB(ctx.root,clip)
    mark('export')
    const plan={viewer,assembly,shading,checks,relations,duration,profile:brief.delivery.profile,targets}
    const result=await validate(bytes,plan,ctx)
    locks.push(...enforce(protection,baseline,result.evidence,'export'))
    if(artifact){
      check(sourceHash===sourceKey(source),'MANIFEST_INVALID','构建时源文件发生变化。')
      json(file('source/resolved.json'),compileManifest(artifact,brief,version,sourceHash,{design:authored,export:result.evidence}))
      result.locks=locks
    }
    if(audit||motionPairs?.length||motionRegions?.length){
      const {scene,animations}=await (await import('../kit/scene.mjs')).readGLB(bytes)
      if(motionRegions?.length){
       const {inspectRegions}=await import('../kit/inspection/motion-pairs.mjs')
       const report=inspectRegions(scene,animations,viewer,motionRegions)
       record('regions','regional-report.json',report)
       check(report.status==='pass','MOTION_CLEARANCE',JSON.stringify(report.rows.find(x=>x.violations)),4)
      }
      if(motionPairs?.length){
       const {inspectMotionPairs}=await import('../kit/inspection/motion-pairs.mjs')
       const report=inspectMotionPairs(scene,motionPairs,animations)
       record('clearance','clearance-report.json',report)
       const issue=report.rows.find(r=>r.violations||r.unresolved)
       check(report.status==='pass','MOTION_CLEARANCE',JSON.stringify(issue),4)
      }
      if(ctx.spec?.inspection){
       const {plan,report}=(await import('../kit/inspection/planner.mjs')).planInspection(scene,animations,viewer,ctx.spec.inspection,meta,(name,buf)=>fs.writeFileSync(file('mask-'+name),buf))
       record('inspection','inspection-report.json',report)
       record('inspectionPlan','inspection-plan.json',{...meta,...plan})
       viewer.inspectionPlan=plan
      }
      if(ctx.spec?.finish)(await import('../kit/bake/finish.mjs')).verifyFinish(scene,reports.map(x=>x.report))
      if(audit)record('geometry','geometry-report.json',{...audit(scene,artifact,ctx.spec.intent,meta,animations,viewer),sourceStatus:initial.status})
    }
    if(ctx.spec?.intent)record('designReview','design-review.json',await (await import('../kit/form-study.mjs')).review(bytes,ctx.spec.intent,artifact,result.evidence,baseline,meta))
    if(ctx.reference){
      const ref=(await import('../kit/views.mjs')).reference(file('source'))
      const {measure,enforceFit}=await import('../kit/views.mjs')
      result.fit=await measure(ref,bytes,tmp,artifact)
      enforceFit(result.fit)
      json(file('fit.json'),result.fit)
    }
    const quality=optional(source,'quality')
    if(quality||artifact){
      const {diagnose}=await import('../kit/quality.mjs')
      const frameDir=file('quality')
      if(quality)fs.mkdirSync(frameDir)
      const report=await diagnose(bytes,viewer,brief.revision,quality,result.fit,null,quality?frameDir:null)
      json(file('quality.json'),report)
      check(diagnostic||!report.issues.some(x=>x.hard),'QUALITY_FAILED','硬性观测条件不满足，请先在副本中 repair。')
    }
    mark('readback')
    fs.writeFileSync(file('model.glb'),bytes)
    const {buildNarrative}=await import('../kit/narrative.mjs')
    buildNarrative(ctx.root,clip[0],viewer)
    viewer.features=(await import('../kit/features.mjs')).flags()
    const {pack}=await import('../kit/page.mjs')
    const tiered=detail.regions?.some(x=>x.size>1024)||viewer.finishRegions?.some(x=>x.size>1024)
    const embedded=tiered?(await import('../kit/light-page.mjs')).reduceAtlas(bytes):bytes
    if(tiered)viewer.externalMaster='model.glb'
    const {html,license}=await pack(embedded,viewer)
    fs.writeFileSync(file('index.html'),html)
    fs.writeFileSync(file('notices.txt'),[license,...viewer.credits??[]].join('\n'))
    mark('page')
    json(file('source/viewer.json'),viewer)
    const manifest={schemaVersion:'1.0',environment:environment?.record,builder:version,id:brief.id,revision:brief.revision,parentRevision:brief.parentRevision,
      profile:brief.delivery.profile,seed:brief.seed,clip:clip[0].name,duration,clips:clip.map(c=>({name:c.name,duration:c.duration})),checks,relations,assembly,
      baked:{geometry:true,animation:true,shading,skins:result.skins,textureMaps:result.textureMaps,morphs:result.morphs},outputs:{...extra,...(reports.length?{detail:'bake-report.json'}:{}),asset:'model.glb',viewer:'index.html'}}
    if(ctx.behaviorReport){
     manifest.outputs.recording='recording.json'
     json(file('recording.json'),ctx.behaviorReport)
    }
    if(detail.regions)manifest.outputs.detailBudget='detail-budget.json'
    if(quality||artifact)manifest.outputs.quality='quality.json'
    if(ctx.generatorReports.length){
      manifest.outputs.generators='generators.json'
      json(file('generators.json'),ctx.generatorReports)
    }
    if(artifact)manifest.outputs.resolved='source/resolved.json'
    if(fs.existsSync(file('source/parts/lineage.json'))){
      const lineage=read(file('source/parts/lineage.json'))
      const {observe}=await import('../kit/concept.mjs'),{readGLB}=await import('../kit/scene.mjs')
      const {scene,animations}=await readGLB(bytes)
      const config=read(file('source/parts/traits.json'))
      const recipe=lineage.observation
      const chosenClip=animations.find(x=>x.name===(recipe?.clip??config.clip))??animations[0]
      if(recipe?.clip)check(chosenClip.name===recipe.clip,'MOTION_UNREACHABLE','选中片段未导出。')
      const {metrics}=observe(scene,chosenClip,config,ctx.genome,{ref:ctx.reference,recipe,artifact,clips:animations})
      if(lineage.eventProof)lineage.eventProof.exportError=(await import('../kit/inherit.mjs')).verifyEvents(lineage.eventProof,metrics)
      const {allowed}=await import('../kit/studio.mjs')
      allowed(metrics,lineage.constraints)
      if(lineage.proof?.signal)lineage.proof.signal.exportError=(await import('../kit/transfer.mjs')).verifySignal(lineage.proof.signal,metrics)
      if(lineage.proof?.target)lineage.proof.exportError=(await import('../kit/breed.mjs')).verifyTransfer(lineage.proof,metrics)
      const {observations,differences}=await import('../kit/observations.mjs')
      const actual=observations(scene,chosenClip,viewer)
      if(lineage.proof?.delay)(await import('../kit/continuity.mjs')).verifyDelay(lineage.proof,actual)
      const changes=lineage.parentObservations?differences(lineage.parentObservations,actual):undefined
      json(file('lineage.json'),{...lineage,metrics,actual,changes})
      manifest.outputs.lineage='lineage.json'
    }
    if(ctx.spec){
      const files=fs.readdirSync(tmp).filter(n=>/^(?:.*-report|design-review|inspection-plan|finish-summary)\.json$|^(?:mask-|identity-|coverage-).*\.png$/.test(n))
      manifest.evidence=Object.fromEntries(files.map(n=>[n,checksum(file(n))]))
    }
    json(file('manifest.json'),manifest)
    if(assembly.length)json(file('assembly.json'),assembly)
    json(file('validation.json'),{...result,browser:'skipped'})
    checkDeadline()
    publishDirectory(tmp,out)
    return {status:'passed',out,...manifest,validation:{...result,browser:'skipped'},
      metrics:{ms,buildMs:Math.round(performance.now()-start),peakKiB:process.resourceUsage().maxRSS,glbBytes:bytes.length,htmlBytes:Buffer.byteLength(html)}}
  }catch(e){fs.rmSync(tmp,{recursive:true,force:true});throw e}
}
async function run(){
  checkDeadline()
  if(process.argv[2]==='--help'||process.argv[2]==='help')return {version,commands:['create --project SOURCE --out NEW [--browser]','look --dir PRODUCT --out NEW [--browser]','doctor','viewer-sdk --out NEW.js','artifact --dir PRODUCT_OR_STORY [--id NODE]','export --dir PRODUCT_OR_STORY --out NEW [--format glb|html|directory|zip]','restore --file PROJECT.zip --out NEW','intent --request BRIEF.json','continue --request lineage.json [--id NODE] --out PROJECT','import-glb --file MODEL [--request binding.json] --out NEW','story --run DIR [--project SOURCE] [--request DECISION.json] [--out EXPORT]','explore --project DIR --out OPTIONS [--request JSON]','study-form --project DIR --out STUDY [--baseline PRODUCT]','choose-form --project DIR --run STUDY --id ID --shots hero,turn --reason TEXT --out NEW','capabilities --project DIR','prepare-evolve --project DIR --request RULES --out NEW','build --project DIR --out PRODUCT','verify --dir PRODUCT --browser','evolve --interactive --project DIR --out ROUND','choose --run ROUND --id ID --out NEW','breed --a A --b B --request RULES --out NEW'],guide:'references/create19.md'}
  const {values:v,positionals:[cmd]}=parseArgs({allowPositionals:true,options:{
    format:{type:'string'},interactive:{type:'boolean'},feedback:{type:'string'},file:{type:'string'},
    ...Object.fromEntries(['baseline','run','round','id','request','a','b','by','choice','limit'].map(k=>[k,{type:'string'}])),
    project:{type:'string'},out:{type:'string'},dir:{type:'string'},browser:{type:'boolean'},json:{type:'boolean'},shots:{type:'string'},change:{type:'string'},reference:{type:'string'},rules:{type:'string'},candidate:{type:'string',multiple:true},pick:{type:'string'},reason:{type:'string'}}})
  if(cmd==='intent')return (await import('../kit/refine.mjs')).intent(read(v.request))
  if(cmd==='evolve'&&(v.interactive||v.run||v.feedback)||cmd==='resume'&&v.run&&(await import('../kit/session.mjs')).isSession(v.run))return (await import('../kit/session.mjs')).session(v)
  if(cmd==='viewer-sdk'){
   check(v.out,'USAGE','viewer-sdk --out NEW.js')
   fs.writeFileSync(v.out,await (await import('../kit/page.mjs')).viewerSDK(),{flag:'wx'})
   return {status:'passed',out:v.out}
  }
  if(['artifact','export','restore'].includes(cmd))return (await import('../kit/delivery.mjs')).deliver(cmd,v)
  if(cmd==='import-glb')return (await import('../kit/static.mjs')).importStatic(v,build)
  if(cmd==='continue')return (await import('../kit/continue.mjs')).resumeColony(v)
  if(cmd==='story')return (await import('../kit/story.mjs')).story(v,build)
  if(cmd==='explore')return (await import('../kit/showcase.mjs')).explore(v)
  if(cmd==='capabilities')return (await import('../kit/capabilities.mjs')).capabilities(v.project)
  if(cmd==='prepare-evolve')return (await import('../kit/capabilities.mjs')).prepare(v)
  if(cmd==='choose-form')return (await import('../kit/form-study.mjs')).chooseForm(v)
  if(cmd==='study-form')return (await import('../kit/form-study.mjs')).study(v,version)
  if(cmd==='playground')return (await import('../kit/playground.mjs')).playground(v)
  if(cmd==='resume')return (await import('../kit/evolve.mjs')).resume(v)
  if(['concept','choose','evolve','breed'].includes(cmd))return (await import('../kit/studio.mjs')).studio(cmd,v)
  if(cmd==='board'){
    check(v.project&&v.out,'USAGE','board --project DIR --out NEW_DIR')
    return (await import('../kit/board.mjs')).board(read(path.join(v.project,'brief.json')),v.out)
  }
  if(cmd==='compare'||cmd==='select'){
    const {compare,select}=await import('../kit/compare.mjs')
    return cmd==='compare'?compare([v.dir,...(v.candidate??[])],v.out,v.reference):select(v.dir,v.out,v.pick,v.reason)
  }
  if(cmd==='audit'){
    check(v.dir&&v.rules,'USAGE','audit --dir WORK --rules RULES.json')
    const {readGLB}=await import('../kit/scene.mjs'),{evaluate}=await import('../kit/relations.mjs')
    const {scene,animations}=await readGLB(fs.readFileSync(path.resolve(v.dir,'model.glb')))
    const report=evaluate(scene,animations,read(v.rules))
    if(report.status==='failed')process.exitCode=4
    return report
  }
  if(cmd==='create'||cmd==='look'){
    const create=cmd==='create'
    check(v.out&&(create?v.project:v.dir),'USAGE',create?'create --project SOURCE --out NEW':'look --dir PRODUCT --out NEW')
    const candidate=create&&optional(v.project,'intent')
    if(candidate?.directions?.length>=2&&!candidate.selected){
     const compare=await (await import('../kit/form-study.mjs')).study({...v,out:v.out+'-forms'},version)
     return {status:'form_review',compare,next:'看同尺度主视、背面与峰值。用 choose-form 记录取舍，选定后用 create 生成普通稿。'}
    }
    const product=create?await build(v.project,v.out):null
    const out=create?path.join(v.out,'first-look'):v.out
    const look=await (await import('../kit/first-look.mjs')).firstLook(create?v.out:v.dir,out,v.browser)
    const traits=create&&optional(v.project,'traits'),g=traits&&optional(v.project,'genome')
    const continuation=traits?.adapter&&(!g||g.adapter!==traits.adapter||g.schema!=='genovate.genome/1')
      ?{status:'check',message:'可播放。选育前请在作者副本核对 parts/genome.json 的 schema 和 adapter，与 traits.json 对齐后进行试变。',adapter:traits.adapter}:undefined
    return {status:'passed',out:v.out,firstLook:look,continuation,metrics:product?.metrics}
  }
  if(cmd==='review'){
    check(v.dir&&v.out,'USAGE','review --dir WORK --out NEW [--reference image.png]')
    check(!fs.existsSync(v.out),'VERSION_EXISTS','请选择新的审片目录。')
    const f=n=>path.resolve(v.dir,n)
    const {study}=await import('../kit/study.mjs')
    return study(fs.readFileSync(f('model.glb')),read(f('source/viewer.json')),read(f('manifest.json')),v.out,v.reference)
  }
  if(cmd==='edit')(await import('../kit/features.mjs')).requireStructure()
  if(cmd==='edit')return (await import('../kit/modules.mjs')).editProject(v,build)
  if(cmd==='repair')return (await import('../kit/quality.mjs')).repair(v,build)
  if(cmd==='revise')return revise(v.dir,v.out,v.change)
  if(cmd==='explain')return (await import('../kit/explain.mjs')).explain(v)
  if(cmd==='doctor'){
    const scene=await forma('disk=cyl(.2,.1)')
    inspect(scene)
    return {status:'passed',version,node:process.version,platform:process.platform,forma:'ok',browser:'optional'}
  }
  if(cmd==='build'){
    check(!v.browser,'USAGE','请在生成后单独调用 verify --dir DIR --browser。')
    return build(v.project,v.out)
  }
  if(cmd==='verify'&&v.dir){
    const f=n=>path.resolve(v.dir,n)
    const manifest=read(f('manifest.json')),viewer=read(f('source/viewer.json'))
    const bytes=fs.readFileSync(f('model.glb'))
    const embedded=viewer.externalMaster==='model.glb'?(await import('../kit/light-page.mjs')).reduceAtlas(bytes):bytes
    check(fs.readFileSync(f('index.html'),'utf8').includes(embedded.toString('base64')),'DOWNLOAD_MISMATCH','网页内嵌模型与独立文件不一致。',6)
    const result=await validate(bytes,{...manifest,viewer})
    if(viewer.artifact?.extensions){
     check(manifest.evidence&&manifest.evidence['geometry-report.json']&&Object.entries(manifest.evidence).every(([n,h])=>path.basename(n)===n&&fs.existsSync(f(n))&&checksum(f(n))===h),'MANIFEST_INVALID','证据文件发生变化')
     if(viewer.inspectionPlan)check(JSON.stringify(read(f('inspection-plan.json')).local)===JSON.stringify(viewer.inspectionPlan.local),'MANIFEST_INVALID','拆解计划不一致')
    }
    if(manifest.outputs.finish){
      const {scene}=await (await import('../kit/scene.mjs')).readGLB(bytes)
      ;(await import('../kit/bake/finish.mjs')).verifyFinish(scene,read(f('bake-report.json')))
    }
    if(viewer.artifact||manifest.outputs.resolved){
      const r=read(f('source/resolved.json'))
      verifyManifest(r,viewer,sourceKey(f('source')),{design:r.proof.design,export:result.evidence})
      result.locks=enforce(optional(f('source'),'protect'),optional(f('source'),'baseline'),result.evidence,'export')
    }
    const quality=optional(f('source'),'quality')
    if(quality){
      const {reference,measure,enforceFit}=await import('../kit/views.mjs')
      const ref=reference(f('source'))
      const fit=ref?await measure(ref,bytes,undefined,viewer.artifact):null
      enforceFit(fit)
      const q=await (await import('../kit/quality.mjs')).diagnose(bytes,viewer,manifest.revision,quality,fit)
      check(!q.issues.some(x=>x.hard),'QUALITY_FAILED','硬性观测条件不满足。')
    }
    let browser='skipped'
    if(v.browser){
      const {review}=await import('../kit/browser.mjs')
      browser=await review(f('index.html'),bytes,manifest,viewer,v.shots)
    }
    return {status:'passed',...result,browser}
  }
  check(false,'USAGE','compare --dir BASE --candidate NEW --out STUDY | select --dir STUDY --out RECORD --pick 1 --reason TEXT | doctor | build --project DIR --out NEW_DIR | revise --dir DIR --out NEW_PROJECT --change TEXT | verify --dir DIR [--browser] | review --dir DIR --out NEW_DIR')
}
try{console.log(JSON.stringify(await run()))}
catch(e){
  console.error(JSON.stringify({status:'failed',code:e.code??'BUILD_FAILED',message:e.message,details:e.details}))
  if(process.env.GENOVATE_DEBUG)console.error(e.stack)
  process.exitCode=e.exit??3
}

