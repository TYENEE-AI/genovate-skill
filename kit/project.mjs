import {stageKit} from './generators/stage.mjs'
import {installActuator,slottedPlate} from './generators/actuator.mjs'
import {localMaterial} from './generators/local-material.mjs'
import {terrainKit} from './generators/terrain-kit.mjs'
import {rack} from './generators/rack.mjs'
import {production} from './craft12.mjs'
import {flightSurface} from './generators/flight-surface.mjs'
import {strider} from './generators/strider.mjs'
import * as coordination from './shared/coordination.mjs'
import {appearance} from './appearance.mjs'
import {flags} from './features.mjs'
import {compileBody} from './body.mjs'
import {resolveModules,validateModules} from './modules.mjs'
import {readContracts,salt} from './contracts.mjs'
import {motion} from './generators/motion.mjs'
import * as form from './generators/forms.mjs'
import {context} from './scene.mjs'
import {habitat} from './habitat.mjs'
import {patterns} from './pattern.mjs'
import {reference} from './views.mjs'
import {optional,resolveArtifact} from './artifact.mjs'

// Keep preview, export and the opt-in motion comparison on the same authoring path.
export async function construct(project,brief,genome,{proxy=false}={}){
 const {source,design}=project,ctx=context(brief)
 const environment=habitat(brief.design?.habitat)
 ctx.site=new ctx.T.Group()
 const edit=optional(source,'instances')?.items??{}
 ctx.sized=new Map()
 // Apply length before geometry, sockets and dynamics are authored. No ancestor scaling.
 ctx.lengthFor=(id,axis,limits=[.65,1.35])=>{
  const k=edit[id]?.length??1
  if(!['x','y','z'].includes(axis)||!Number.isFinite(k)||k<limits[0]||k>limits[1])throw Object.assign(Error(id+' 长度不在允许范围内'),{code:'TRAIT_RANGE'})
  ctx.sized.set(id,{axis,k,limits})
  return k
 }
 ctx.band=(await import('./shared/light-surface.mjs')).band
 ctx.form=form
 ctx.localMaterial=(id,options)=>localMaterial(source,id,options,ctx)
 ctx.terrain=options=>terrainKit(ctx,options)
 ctx.actuator=(pivot,joint,options)=>installActuator(ctx,pivot,joint,options)
 ctx.slottedPlate=slottedPlate
 ctx.rack=(parent,options)=>rack(ctx,parent,options)
 ctx.flightSurface=options=>flightSurface(ctx,options)
 ctx.strider=options=>strider(ctx,options)
 ctx.coordination=coordination
 if(genome?.eventEnvelope){
  const {resampleEvents}=await import('./transfer.mjs')
  ctx.envelope=(index,count)=>[0,1,2,3].map(k=>resampleEvents(genome.eventEnvelope.map(row=>row[k]),count)[index])
 }
 ctx.dynamics=motion(ctx)
 ctx.proxy=proxy
 ctx.stageKit=() => stageKit(ctx,(project.config??optional(source,'traits'))?.sceneDesign?.growth)
 ctx.fabrication=(await import('./generators/fabrication.mjs')).fabrication(ctx)
 production(ctx,brief,genome)
 ctx.bindStatic=async()=> (await import('./static.mjs')).bindStatic(ctx,source,brief)
 ctx.colony=async options=>(await import('./generators/colony.mjs')).colony(ctx,options)
 ctx.direction=project.direction??optional(source,'intent')?.selected
 ctx.partSeed=(part,recipe)=>salt(brief.seed,part,recipe)
 ctx.bakeSources=new Map()
 ctx.bakeKeys=new Map()
 ctx.bakeSource=(id,builder,dependencies)=>{if(ctx.bakeSources.has(id)||typeof builder!=='function')throw Object.assign(Error('invalid bake source '+id),{code:'FORM_INVALID'});ctx.bakeSources.set(id,builder)
  if(dependencies?.revision)ctx.bakeKeys.set(id,[builder.toString(),structuredClone(dependencies)])
 }
 ctx.environment=environment?.values
 ctx.reference=project.reference??=reference(source)
 if(genome){
  ctx.genome=genome
  ctx.pattern=patterns(genome,brief.seed)
 }
 ctx.modules=resolveModules(optional(source,'modules'),genome)
 const paint=optional(source,'appearance'),space=optional(source,'design-space')
 if(paint){
  if(!flags().appearance96)throw Object.assign(Error('本次构建关闭了区域配色，请使用原导出文件。'),{code:'FEATURE_DISABLED'})
  appearance(ctx,paint,brief)
 }
 const result=await design.build(ctx,brief)
 if(genome?.appendage||result.extension)(await import('./appendage.mjs')).mountProbe(ctx,result,genome?.appendage??result.extension)
 const branches=optional(source,'branches')
 if(branches&&genome?.adapter==='colony@1'){
  const saved=branches.nodes[branches.current]
  if(JSON.stringify(saved.design.graph)!==JSON.stringify(genome.graph))throw Error('结构已改变，请从已保留的祖先另建分支')
  saved.design=genome
  result.viewer.lineage=branches
 }
 ctx.applyRegions?.()
 const map=optional(source,'motion-map')??result.motionMap
 if(map){
  if(!flags().motion96)throw Object.assign(Error('本次关闭了联动求值，请读取已导出的动作。'),{code:'FEATURE_DISABLED'})
  coordination.bindMap(ctx,map)
  result.viewer.motionMap=map
 }
 compileBody(ctx,result,optional(source,'body')??result.body)
 const artifact=resolveArtifact(ctx,optional(source,'artifact'),result.viewer,brief)
 const drive=optional(source,'drive')??result.drive??(result.field?(await import('./field-drive.mjs')).compileField(ctx,result.viewer,result.field,brief.behavior.durationSec):undefined)
 const behavior=optional(source,'behavior')??result.behavior
 if(drive&&behavior)throw Error('不能同时定义两套行为输出')
 const take=optional(source,'take')
 if(drive)(await import('./drive.mjs')).bindDrive(ctx,result.viewer,brief,drive,take?.sceneReplay?null:take,result.checks)
 if(behavior)(await import('./behavior.mjs')).compileBehavior(ctx,result.viewer,brief,behavior,optional(source,'take'))
 for(const h of artifact?.handles??[]){
  const live=result.viewer.behavior
  if(h.input&&!live||h.mode==='ik'&&!live?.drive&&!live?.chains?.some(c=>c.x===h.input&&c.y===h.inputY))throw Object.assign(Error('手柄未绑定行为或末端链 '+h.part),{code:'BEHAVIOR_INVALID',exit:4})
 }
 const lineage=optional(source,'lineage')
 if(lineage?.ancestry)result.viewer.ancestry=lineage.ancestry
 const task=optional(source,'scene-task')??result.viewer.sceneTask??result.sceneTask
 if(task){
  const instances=optional(source,'instances')
  if(instances&&artifact){
   result.viewer.sceneTask=task
   ;(await import('./instance.mjs')).alterInstances(ctx,artifact,result.viewer,instances)
  }
  const t=(await import('./shared/encounter.mjs')).bindTask(ctx,result.viewer,task,brief.behavior.durationSec)
  if(ctx.assetWarnings)t.warnings=ctx.assetWarnings
  if(ctx.credits)result.viewer.credits=[...ctx.credits]
  if(ctx.site.children.length)t.site=(await import('./shared/scenery.mjs')).bakeSite(ctx.site)
  t.adapts=t.adapts&&!!(project.config??optional(source,'traits'))?.sceneDesign
  if(lineage?.sceneStart)(await import('./shared/encounter.mjs')).setScene(t,result.viewer.behavior.drive,lineage.sceneStart)
 }
 if(drive&&take?.sceneReplay&&!proxy){
  const clips=[{name:result.viewer.defaultClip,duration:brief.behavior.durationSec,channels:ctx.channels},...ctx.extra]
  const carry=lineage&&lineage.mode!=='record'&&result.viewer.sceneTask
  const record=carry?(await import('./shared/scene-take.mjs')).inheritTake({...result.viewer,seed:brief.seed},take):take
  if(record)(await import('./drive.mjs')).addTake(ctx,result.viewer,brief,result.viewer.behavior.drive,clips,record,result.checks)
  else result.viewer.recordingGap='源动作仍在原版本，当前部件已改变，请重新录制。'
 }
 if(ctx.clearance?.length&&!proxy)ctx.sweep=(await import('./inspection/local-stroke.mjs')).localStroke(ctx,result.viewer,ctx.clearance)
 validateModules(ctx.modules,artifact,ctx)
 if(flags().edit10&&optional(source,'morphology')){
  const graph=(await import('./edit-graph.mjs')).readEditGraph(source,genome,artifact)
  result.viewer.editGraph=graph.summary
 }
 if(space&&flags().design96)result.viewer.designSpace=(await import('./variation.mjs')).mapSpace(ctx,space,artifact)
 if(!proxy&&brief.delivery.profile==='textured')ctx.visibility=optional(source,'visibility')
 if(result.focusBake&&!result.finishSpec&&!optional(source,'finish')&&!proxy&&brief.delivery.profile==='textured'){
  result.finishSpec=(await import('./bake/focus.mjs')).focus(ctx,result.viewer,result.focusBake,result.bakeBudget)
 }
 ctx.spec=readContracts(source,result,ctx,artifact,project.direction)
 if(ctx.spec&&artifact)artifact.extensions=ctx.spec
 return {...result,ctx,environment,artifact}
}
