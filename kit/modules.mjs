// A small, declarative port graph. Geometry stays in design.mjs.
import fs from 'node:fs'
import path from 'node:path'
import {requireThat as check} from './scene.mjs'
import {optional,sourceKey} from './artifact.mjs'
const ok=(x,m)=>check(x,'MODULE_INVALID',m)
const id=x=>typeof x==='string'&&/^[a-zA-Z][a-zA-Z0-9_-]{0,70}$/.test(x)
const member=(map,k)=>Object.hasOwn(map,k)&&map[k]
const names={duplicate:'复制',remove:'移除',replace:'替换'}
function compatible(port,type){
 return port&&type&&port.family===type.family&&port.role===type.role&&port.connector===type.connector&&port.dof===type.dof&&type.size>=port.min&&type.size<=port.max
}
export function resolveModules(spec,genome){
 if(!spec){ok(!genome?.moduleGraph,'缺少模块声明');return}
 const graph=structuredClone(genome?.moduleGraph??spec.initial)
 ok(spec.schema==='genovate.modules/1'&&spec.types&&spec.ports&&Array.isArray(graph)&&graph.length>0&&graph.length<=256,'模块声明为空或格式有误')
 const ids=new Map(),slots=new Set()
 for(const item of graph){
  const port=member(spec.ports,item.slot),type=member(spec.types,item.type)
  ok(id(item.id)&&!ids.has(item.id)&&!slots.has(item.slot),'模块身份或端口重复 '+item.id)
  ok(compatible(port,type)&&id(port.family)&&id(port.role)&&id(port.connector)&&Number.isInteger(port.dof)&&port.dof>=0&&Number.isFinite(port.order)&&Number.isFinite(type.size),'端口、角色、尺寸或自由度不匹配 '+item.slot)
  ok(!type.range||type.range.length===2&&type.range.every(Number.isFinite)&&type.range[0]<type.range[1],'无效控制范围')
  ids.set(item.id,item);slots.add(item.slot)
 }
 for(const [name,p] of Object.entries(spec.ports))if(p.required)ok(slots.has(name),'必要端口为空 '+name)
 const seen=new Set(),active=new Set()
 function visit(x){
  if(seen.has(x.id))return
  ok(!active.has(x.id),'模块依赖成环 '+x.id);active.add(x.id)
  for(const dep of x.requires??[]){
   ok(ids.has(dep),'未绑定依赖 '+dep);visit(ids.get(dep))
  }
  active.delete(x.id);seen.add(x.id)
 }
 for(const x of graph)visit(x)
 for(const ref of spec.references??[])ok(ids.has(ref),'控制器、软管或观测点仍引用 '+ref)
 graph.sort((a,b)=>spec.ports[a.slot].order-spec.ports[b.slot].order||a.id.localeCompare(b.id,'en'))
 return graph.map((x,i)=>{
  const port=spec.ports[x.slot],type=spec.types[x.type]
  const peers=graph.filter(y=>spec.ports[y.slot].family===port.family)
  const rank=peers.indexOf(x)
  const [a,b]=type.range??[0,1]
  return {...x,port,typeSpec:type,rank,phase:rank/Math.max(1,peers.length-1),spacing:1/peers.length,order:i,fromUnit:u=>a+u*(b-a)}
 })
}
export function validateModules(items,artifact,ctx){
 for(const item of items??[]){
  const p=artifact?.parts.find(p=>p.id===item.id)
  ok(p&&p.role===item.typeSpec.role&&ctx.parts.has(p.node),'模块未生成对应功能部件 '+item.id)
  const driver=item.typeSpec.driver
  if(driver)ok(ctx.channels.some(c=>c.obj.name===p.node&&c.path===driver),'缺少模块动作 '+p.id)
 }
}
export function mutate(spec,genome,edit,locks=[]){
 ok(edit?.schema==='genovate.edit/1'&&Object.hasOwn(names,edit.operation),'结构操作无效')
 ok(spec,'工程未声明结构编辑端口')
 resolveModules(spec,genome)
 const graph=structuredClone(genome.moduleGraph??spec.initial),x=graph.find(y=>y.id===edit.source)
 ok(x&&spec.allowed?.includes(edit.operation),'操作未授权或模块不存在 '+edit.source)
 const port=spec.ports[x.slot],type=spec.types[x.type]
 const frozen=[...locks,...spec.protect??[],...edit.protect??[]]
 const protect=k=>check(!frozen.some(p=>p===k||p.startsWith(k+'.')),'LOCK_CONFLICT','结构受保护 '+k)
 protect(x.id);protect(x.slot)
 ok(!edit.bindings||(!edit.bindings.phase||edit.bindings.phase==='byRank')&&(!edit.bindings.material||edit.bindings.material==='inherit'),'未知重绑策略')
 let mapping=null
 if(edit.operation==='duplicate'){
  protect(edit.destination)
  ok(id(edit.newId)&&!graph.some(y=>y.id===edit.newId)&&compatible(member(spec.ports,edit.destination),type),'复制端口或新编号无效')
  graph.push({...structuredClone(x),id:edit.newId,slot:edit.destination,origin:x.id,optional:true})
 }else if(edit.operation==='remove'){
  ok(x.optional&&!port.required,'主支撑或必要部件不能删除')
  graph.splice(graph.indexOf(x),1)
 }else{
  const next=member(spec.types,edit.type)
  ok(edit.type!==x.type&&compatible(port,next)&&type.driver===next.driver,'替换功能不匹配')
  mapping={from:type.range??[0,1],to:next.range??[0,1],mode:'normalized'}
  x.type=edit.type
 }
 const next={...genome,moduleGraph:graph},resolved=resolveModules(spec,next)
 const audit={...edit,old:genome.moduleGraph??spec.initial,mapping,label:names[edit.operation]+' '+x.id,bindingsAfter:resolved.map(({id,slot,type,rank,phase,spacing,typeSpec})=>({id,slot,type,rank,phase,spacing,controller:typeSpec.driver}))}
 return {genome:next,repairs:[audit]}
}
export function proposals(spec,g,request,parent){
 const graph=g.moduleGraph??spec.initial,choices=[],allowed=request.operations??spec.allowed
 ok(!request.edits||request.edits.length<=64,'结构操作过多')
 if(request.edits)return request.edits.filter(x=>!x.parent||x.parent===parent)
 const used=new Set(graph.map(x=>x.slot)),ids=new Set(graph.map(x=>x.id))
 const queues={duplicate:[],replace:[],remove:[]}
 for(const x of graph){
  const p=spec.ports[x.slot]
  const add=(operation,v)=>{if(allowed.includes(operation)&&spec.allowed.includes(operation))queues[operation].push({schema:'genovate.edit/1',operation,parent,source:x.id,...v})}
  if(x.optional&&!p.required)add('remove')
  for(const [type,k] of Object.entries(spec.types))if(type!==x.type&&compatible(p,k))add('replace',{type})
  for(const [slot,k] of Object.entries(spec.ports))if(!used.has(slot)&&compatible(k,spec.types[x.type])){
   let i=1
   while(ids.has(x.id+'_'+i))i++
   add('duplicate',{destination:slot,newId:x.id+'_'+i})
  }
 }
 while(choices.length<64&&Object.values(queues).some(q=>q.length))for(const q of Object.values(queues))if(q.length)choices.push(q.shift())
 return choices
}
export async function editProject(v,build){
 const {load,copy,save,read,allowed}=await import('./studio.mjs')
 const {preview}=await import('./concept.mjs')
 check(v.project&&v.out&&v.request&&!fs.existsSync(v.out),'USAGE','edit --project SOURCE --request EDIT.json --out NEW')
 const p=await load(v.project),edit=read(v.request),out=path.resolve(v.out),key=sourceKey(p.source)
 ok(!out.startsWith(p.source+path.sep),'编辑输出必须在源工程之外')
 const parent=p.lineage?.id??p.brief.id+'@'+p.brief.revision
 check(edit.parent===parent&&(!edit.sourceDigest||edit.sourceDigest===key),'STALE_CHOICE','编辑对应其他版本')
 const {applyEdit,protectedParts}=await import('./variation.mjs')
 const {readEditGraph,planEdit,impact,rebuildAffected}=await import('./edit-graph.mjs')
 const graph=readEditGraph(p.source,p.genome,optional(p.source,'artifact')??(fs.existsSync(path.join(p.source,'viewer.json'))?read(path.join(p.source,'viewer.json')).artifact:undefined))
 const frozen=protectedParts(p.source)
 const plan=edit.rule||['parameter','surface','behavior'].includes(edit.operation)?planEdit(graph,edit,frozen):applyEdit(optional(p.source,'modules'),p.genome,edit,frozen)
 const {genome,repairs}=plan
 if(graph)plan.impact=impact(graph,genome)
 const {verifyLocks}=await import('./evolve.mjs')
 verifyLocks(p,p.lineage??{},genome)
 const proxy=await preview(p,genome),full=await preview(p,genome,{full:true})
 allowed(proxy.metrics);allowed(full.metrics,p.lineage?.constraints)
 fs.mkdirSync(path.dirname(out),{recursive:true})
 const tmp=fs.mkdtempSync(out+'.tmp-')
 try{
  const project=path.join(tmp,'project')
  copy(p.source,project)
  save(path.join(project,'brief.json'),{...p.brief,revision:p.brief.revision+1,parentRevision:p.brief.revision,change:repairs[0].label})
  save(path.join(project,'parts/lineage.json'),{...p.lineage,id:p.brief.id+'@'+(p.brief.revision+1),node:p.brief.id+'@'+(p.brief.revision+1),parents:[parent],repairs,source:key,mode:'edit'})
  await rebuildAffected(plan,build,project,path.join(tmp,'product'))
  check(key===sourceKey(p.source),'STALE_CHOICE','原稿已改变')
  save(path.join(tmp,'edit.json'),{parent,source:key,repairs,impact:plan.impact,proxy:proxy.metrics,full:full.metrics})
  fs.renameSync(tmp,out)
  return {status:'passed',project:path.join(out,'project'),product:path.join(out,'product'),edit:repairs[0].label}
 }catch(e){fs.rmSync(tmp,{recursive:true,force:true});throw e}
}
