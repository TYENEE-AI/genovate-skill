import fs from 'node:fs'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import {optional} from './artifact.mjs'
import {load,save,copy,read} from './studio.mjs'
import {preview,distance} from './concept.mjs'
import {requireThat as check} from './scene.mjs'

// Passive discovery never imports project code. Active probing is for trusted authoring copies only.
export function capabilities(project){
 const dir=path.resolve(project),source=fs.existsSync(path.join(dir,'source/brief.json'))?path.join(dir,'source'):dir
 const traits=optional(source,'traits'),g=optional(source,'genome')
 const task=fs.existsSync(path.join(source,'viewer.json'))?read(path.join(source,'viewer.json')).sceneTask:null
 const scene=task?{world:task.world,goal:task.goal,display:true,responds:task.responds,adapts:!!(task.adapts&&traits?.sceneDesign),gaps:task.gaps,actions:traits?.sceneDesign?.actions}:undefined
 if(!traits?.adapter||traits.adapter!==g?.adapter)return {status:'unavailable',source,scene,message:fs.existsSync(path.join(source,'design.mjs'))?'可以继续改原作。先从造型或动作中提取一处能看见的变化。':'可以播放现有模型。要继续选育，请打开原工程。'}
 const keys=Object.keys(traits.traits)
 const graph=optional(source,'morphology')
 return {status:'declared',source,scene,edit:graph&&{modules:graph.modules.map(m=>[m.id,m.editable]),rules:graph.rules?.map(r=>[r.operation,r.id,r.label]),locks:graph.locks},axes:optional(source,'design-space')?.axes,materials:optional(source,'appearance')?.palettes?.length,operations:optional(source,'modules')?.allowed,traits:keys.map(k=>({key:k,label:traits.traits[k].label})),behavior:traits.behaviorTraits??[],transfer:[...(traits.relay?['relay']:[]),...(keys.includes('pattern')&&keys.includes('scale')?['surface']:[]),...Object.keys(traits.ports??{})]}
}
export async function prepare({project,out,request}){
 check(project&&out&&request,'USAGE','prepare-evolve --project SOURCE --request RULES.json --out NEW')
 const {source}=capabilities(project),dest=path.resolve(out)
 check(!fs.existsSync(dest)&&!dest.startsWith(source+path.sep),'VERSION_EXISTS','请用工程外的新目录，原件会保留。')
 check(!optional(source,'genome')&&!optional(source,'traits'),'USAGE','已有性状，请在现有工程上选育或修订。')
 const r=read(request),keys=Object.keys(r.traits??{})
 check(r.adapter&&keys.length&&keys.length<=12&&r.clip&&r.center?.length===3&&r.span>0&&r.stage?.length>=3,'USAGE','请给出观察范围、动作和可变部位。')
 const genome={schema:'genovate.genome/1',adapter:r.adapter},traits={},behaviorTraits=[]
 for(const k of keys){
  const {value,behavior,...rule}=r.traits[k]
  check(/^[a-zA-Z][a-zA-Z0-9_]*$/.test(k)&&!['adapter','schema','constructor'].includes(k)&&rule.label&&Number.isFinite(value)&&Number.isFinite(rule.min)&&Number.isFinite(rule.max)&&rule.min<rule.max&&value>=rule.min&&value<=rule.max,'TRAIT_RANGE','检查 '+k+' 的初始值与范围。')
  genome[k]=value;traits[k]={kind:'number',...rule}
  if(behavior)behaviorTraits.push(k)
 }
 const config={...r,traits,defaults:keys,behaviorTraits},brief=read(path.join(source,'brief.json'))
 const p={source,brief,config,design:await import(pathToFileURL(path.join(source,'design.mjs')))}
 const obs={clip:r.clip,view:r.view??'hero',seconds:r.stage,track:r.track}
 const trial=g=>preview(p,g,{plan:obs})
 let base=await trial(genome)
 const results=[]
 // Only spend extra previews when the piece is nearly edge-on. Keep the winning camera for all descendants.
 const score=shot=>shot.metrics.clipped?0:shot.metrics.views.reduce((sum,v)=>sum+Math.min(v.height,v.width),0)
 if(!r.view&&base.metrics.views.every(v=>Math.min(v.aspect,1/v.aspect)<.32)){
  for(const view of ['top','side','front']){
   const other=await preview(p,genome,{plan:{...obs,view}})
   if(score(other)>score(base)*1.15){obs.view=view;base=other}
  }
 }
 check(!base.metrics.clipped,'FORM_INVALID','请把观察范围调大，让完整动作留在画面内。')
 for(const k of keys){
  const {min,max,kind}=traits[k],v=genome[k],ds=[]
  const vals=[min,max].filter(x=>x!==v)
  if(vals.length===1)vals.push((v+vals[0])/2)
  for(let x of new Set(vals.map(x=>kind==='integer'?Math.round(x):x))){
   if(x===v)continue
   try{
    const shot=await trial({...genome,[k]:x})
    const change=distance(base.masks,shot.masks),travel=Math.max(0,...shot.metrics.trajectory.map((a,i)=>Math.hypot(...a.map((v,j)=>v-base.metrics.trajectory[i][j]))/r.span))
    ds.push({value:x,change,travel,visible:!shot.metrics.clipped&&(change>=.003||travel>=.006)})
   }catch(e){if(!e.code)throw e;ds.push({value:x,reason:e.message})}
  }
  results.push({key:k,probes:ds,usable:ds.length>0&&ds.every(d=>d.visible)})
 }
 const usable=results.filter(x=>x.usable).map(x=>x.key)
 check(usable.length,'NO_VARIATION','试变后没有看清差别。请检查控制量是否真的改变了模型，以及是否选对了观察时刻。')
 config.defaults=usable;config.behaviorTraits=behaviorTraits.filter(x=>usable.includes(x))
 for(const k of keys)if(!usable.includes(k))delete config.traits[k]
 const report={schema:'genovate.capabilities/1',view:obs.view,status:usable.length===keys.length?'previewed':'partial',results,revision:brief.revision+1}
 const obsConfig={schema:'genovate.observe/1',adapter:r.adapter,traits:Object.fromEntries(usable.map(k=>[k,obs]))}
 fs.mkdirSync(path.dirname(dest),{recursive:true})
 const temp=fs.mkdtempSync(dest+'-draft-')
 try{
  copy(source,temp)
  for(const [k,v] of Object.entries({genome,traits:config,observe:obsConfig,capabilities:report}))save(path.join(temp,'parts',k+'.json'),v)
  save(path.join(temp,'brief.json'),{...brief,parentRevision:brief.revision,revision:brief.revision+1})
  await load(temp,{dataOnly:true})
  fs.renameSync(temp,dest)
 }catch(e){fs.rmSync(temp,{recursive:true,force:true});throw e}
 return {project:dest,...report}
}
