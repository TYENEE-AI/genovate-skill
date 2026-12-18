import {readEditGraph,planEdit} from './edit-graph.mjs'
import {requireThat as check} from './scene.mjs'
import {mutate,proposals} from './modules.mjs'
import {optional} from './artifact.mjs'
import {verifyLocks} from './evolve.mjs'
import {flags} from './features.mjs'
const valid=(x,m)=>check(x,'MODULE_INVALID',m)
// Edit only declared ports. Paired slots are changed together or not at all.
export function applyEdit(spec,genome,edit,block=[]){
 valid(spec?.ports&&edit,'工程没有开放结构端口')
 const graph=genome.moduleGraph??spec.initial
 const source=graph.find(x=>x.id===edit.source)
 const slot=spec.ports[source?.slot]
 let edits=[edit]
 if(slot?.pair){
  const other=graph.find(x=>x.slot===slot.pair)
  valid(other&&spec.ports[other.slot].pair===source.slot,'镜像安装槽未成对')
  const twin={...edit,source:other.id}
  if(edit.operation==='duplicate'){
   twin.destination=spec.ports[edit.destination]?.pair
   valid(twin.destination&&spec.ports[twin.destination]?.pair===edit.destination,'复制需要两个空闲镜像槽')
   twin.newId=edit.newId+'_mirror'
  }
  edits.push(twin)
 }
 valid(edits.length===2||!spec.ports[edit.destination]?.pair,'镜像目标需要成对来源')
 const repairs=[]
 let next=genome
 for(const op of edits){
  const res=mutate(spec,next,op,block)
  repairs.push(...res.repairs);next=res.genome
 }
 return {genome:next,repairs}
}
export function protectedParts(source){
 return [...optional(source,'protect')?.locks.map(x=>x.part)??[],...optional(source,'design-space')?.preserve??[]]
}
export function ruleEdits(p,genome,request={}){
 if(!flags().edit10||!flags().structure)return []
 const graph=readEditGraph(p.source,genome),items=[]
 for(const rule of graph?.spec.rules??[]){
  if(request.operations&&!request.operations.includes(rule.operation)||request.rules&&!request.rules.includes(rule.id))continue
  try{
   const item=planEdit(graph,{operation:rule.operation,rule:rule.id},protectedParts(p.source))
   item.lane=rule.world?'幻想探索':'结构分化'
   items.push(item)
  }catch(e){if(!['NO_VARIATION','LOCK_CONFLICT','PORT_MISMATCH'].includes(e.code))throw e}
 }
 return items
}
export function directions(p,parents,r,keys){
 const space=optional(p.source,'design-space')
 if(!space||!flags().design96||!flags().variation96||r.structure||r.mutable||r.behaviorOnly||r.narrow||r.direction&&Object.keys(r.direction).length||r.ranges&&Object.keys(r.ranges).length)return
 const spec=optional(p.source,'modules'),block=protectedParts(p.source)
 const axes=space.axes.filter(x=>keys.includes(x.id))
 const surfaces=axes.filter(x=>x.domain==='surface').map(x=>x.id)
 const layout=axes.filter(x=>x.domain==='layout').map(x=>x.id)
 const small=keys.filter(x=>!layout.includes(x)&&!surfaces.includes(x))
 return parents.map(parent=>{
  const edits=spec&&flags().structure&&!r.preserve?.includes('moduleGraph')?proposals(spec,parent.genome,{},parent.id):[]
  const rules=ruleEdits(p,parent.genome).filter(r=>r.repairs[0].changed.every(k=>keys.includes(k)))
  const lanes=[]
  if(small.length)lanes.push({kind:'保形微调',keys:small})
  if(edits.length||layout.length)lanes.push({kind:'结构分化',edits,keys:layout})
  if(rules.length)lanes.push({kind:'幻想探索',rules,keys:[]})
  if(surfaces.length)lanes.push({kind:'材料变化',keys:surfaces})
  return (source,i,step)=>{
   if(!lanes.length)return step(keys,i)
   const lane=lanes[i%lanes.length],j=Math.floor(i/lanes.length)
   const op=lane.edits?.[j]
   const recipe=lane.rules?.[j%lane.rules.length]
   const item=recipe??(op?applyEdit(spec,parent.genome,op,block):step(lane.keys.length?lane.keys:keys,j))
   verifyLocks(source,r,item.genome)
   return {...item,lane:recipe?.lane??(op||lane.keys.length?lane.kind:'保形微调')}
  }
 })
}
export function mapSpace(c,space,artifact){
 valid(space.schema==='genovate.design-space/1'&&Array.isArray(space.axes),'检查设计空间版本与变化轴')
 const parts=new Map(artifact?.parts.map(p=>[p.id,p]))
 for(const path of new Set([...space.anchors??[],...space.preserve??[]])){
  const [id,a]=path.split('.')
  valid(parts.get(id)?.anchors?.[a],'缺少安装锚点 '+path)
 }
 const bindings={},dependents={}
 for(const edge of artifact?.edges??[]){
  const id=edge.from.part
  if(id)(dependents[id]??=[]).push({part:edge.to.part,via:edge.type})
 }
 for(const a of space.axes){
  if(a.domain==='module'){
   const items=c.modules?.filter(x=>a.slots.includes(x.slot))
   valid(items?.length,'模块没有绑定到声明槽位 '+a.id)
   bindings[a.id]=items.map(x=>[x.id,x.slot,x.type])
  }else{
   const value=c.genome?.[a.id]
   valid(Number.isFinite(value)&&(!a.values||a.values[value]!==undefined),'缺失或越界的设计轴 '+a.id)
   bindings[a.id]=a.values?.[value]??value
  }
 }
 return {bindings,dependents,preserve:space.preserve??[],colors:c.colors}
}