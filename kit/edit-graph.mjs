// The author owns geometry and kinematics. This index describes editable inputs,
// references and the local constructors allowed to receive a foreign module.
import {Matrix4,Vector3,Quaternion} from 'three'
import {optional} from './artifact.mjs'
import {resolveModules} from './modules.mjs'
import {flags} from './features.mjs'
import {isDeepStrictEqual as equal} from 'node:util'
const fail=(message,code='PORT_MISMATCH')=>{throw Object.assign(new Error(message),{code,exit:4})}
const need=(v,msg,code)=>v||fail(msg,code)
const vector=v=>{need(v?.length===3&&v.every(Number.isFinite),'端口轴需要三个坐标');return new Vector3(...v)}
const unique=(items,label)=>{
 const index=new Map()
 for(const item of items){
  need(item?.id&&!index.has(item.id),'重复或缺失的'+label+' '+item?.id)
  index.set(item.id,item)
 }
 return index
}
export function frame(port,flip=false){
 const z=vector(port.normal).normalize(),y=vector(port.up)
 y.addScaledVector(z,-y.dot(z))
 need(z.lengthSq()&&y.lengthSq()>1e-12,'端口方向共线或为零')
 if(flip)z.negate()
 y.normalize()
 return new Matrix4().makeBasis(new Vector3().crossVectors(y,z),y,z)
}
export function mate(host,plug,{receiverUnit,donorUnit,diameter,occupied=0,hostAt=[0,0,0],plugAt=[0,0,0]}){
 need([receiverUnit,donorUnit,diameter].every(x=>Number.isFinite(x)&&x>0),'缺少单位或安装尺寸')
 const scale=donorUnit/receiverUnit,size=diameter*scale
 need(host.type===plug.type&&host.dof.length===plug.dof.length&&host.dof.every(x=>plug.dof.includes(x)),'轴型或自由度不匹配')
 need(host.capacity>occupied,'安装座已占用')
 need(size>=host.size[0]&&size<=host.size[1]&&diameter>=plug.size[0]&&diameter<=plug.size[1],'换算后的尺寸超出安装座范围')
 const rot=frame(host,true).multiply(frame(plug).invert())
 const offset=vector(hostAt).sub(vector(plugAt).multiplyScalar(scale).applyMatrix4(rot))
 return {scale,size,offset:offset.toArray(),rotation:new Quaternion().setFromRotationMatrix(rot).toArray()}
}
export function readEditGraph(source,genome=optional(source,'genome'),artifact){
 const spec=optional(source,'morphology')
 if(!spec)return
 const modules=optional(source,'modules'),space=optional(source,'design-space')
 need(spec.schema==='genovate.morphology/1'&&Number.isFinite(spec.metersPerUnit)&&spec.metersPerUnit>0,'形态图版本或单位有误')
 const instances=resolveModules(modules,genome)??[],index=unique(spec.modules,'模块'),parts=artifact&&unique(artifact.parts,'部件')
 const reverse=new Map(),link=(id,to)=>{if(!reverse.has(id))reverse.set(id,new Set());reverse.get(id).add(to)}
 for(const mod of index.values()){
  need(mod.rootPart&&mod.role&&mod.builder&&(!parts||parts.has(mod.rootPart)),'模块没有绑定实体 '+mod.id)
  for(const k of mod.editable??[]){
   need(Object.hasOwn(genome,k),'缺少编辑字段 '+k)
   link(k,mod.rootPart)
  }
  for(const dep of mod.dependsOn??[])link(dep,mod.rootPart)
  for(const p of unique(mod.ports??[],'端口').values()){
   frame(p)
   need(p.type&&Array.isArray(p.dof)&&p.capacity>0&&Number.isInteger(p.capacity)&&p.size?.length===2&&p.size.every(Number.isFinite)&&p.size[0]>0&&p.size[0]<=p.size[1],'无效端口 '+p.id)
   link(mod.rootPart,'port/'+mod.id+'/'+p.id)
   if(p.part!==mod.rootPart)link(p.part,mod.rootPart)
   if(parts)need(parts.get(p.part)?.anchors?.[p.anchor],'端口锚点不存在 '+p.part+'.'+p.anchor)
   if(p.slot){
    const target=instances.find(x=>x.slot===p.slot)
    if(target)need(target.port.connector===p.type&&target.port.dof===p.dof.length&&target.typeSpec.size>=p.size[0]&&target.typeSpec.size<=p.size[1],'端口与装配定义不一致 '+p.slot)
   }
  }
 }
 for(const {from,to} of artifact?.edges??[])link(from.part,to.part)
 for(const h of artifact?.handles??[]){
  link(h.part,'handle/'+(h.input??h.control))
  for(const clip of h.clips??[])link(h.part,'clip/'+clip)
 }
 for(const item of instances)for(const dep of item.requires??[])link(dep,item.id)
 for(const lock of spec.locks??[]){
  need(lock.field&&Object.hasOwn(genome,lock.field)&&equal(lock.value,genome[lock.field]),'保护目标已改变 '+lock.field,'LOCK_CONFLICT')
  if(parts&&lock.part)need(parts.has(lock.part),'保护部件消失 '+lock.part,'LOCK_CONFLICT')
 }
 const dependents=Object.fromEntries([...reverse].map(([k,v])=>[k,[...v]]))
 const summary={modules:spec.modules.map(({id,role,rootPart})=>({id,role,rootPart})),instances:instances.map(({id,slot,type,origin})=>({id,slot,type,origin})),dependents,locks:spec.locks??[],world:spec.rules?.find(r=>Object.entries(r.set).every(([k,v])=>equal(genome[k],v)))?.world}
 return {source,spec,index,modules,genome,instances,space,summary,traits:optional(source,'traits')?.traits}
}
const refresh={surface:['materials','atlas','preview'],behavior:['handles','events','clips','envelope','contacts','demonstration'],geometry:['mesh','uv','attachments','clips','envelope','contacts','camera','labels','paths'],structure:['references','ports','handles','roles','materials','mesh','uv','attachments','clips','envelope','contacts','camera','labels','paths','capabilities']}
export function impact(graph,next){
 const changed=Object.keys({...graph.genome,...next}).filter(k=>!equal(graph.genome[k],next[k]))
 const ids=new Set(),dirty=new Set()
 function walk(id){if(ids.has(id))return;ids.add(id);for(const d of graph.summary.dependents[id]??[])walk(d)}
 for(const k of changed){
  const domain=k==='surfaceOverrides'?'surface':k==='eventEnvelope'?'behavior':graph.space?.axes.find(a=>a.id===k)?.domain
  for(const task of refresh[domain]??refresh.structure)dirty.add(task)
  if(k==='moduleGraph'){
   for(const item of [...graph.genome[k]??graph.modules?.initial??[],...next[k]??[]]){
    if(!equal((graph.genome[k]??graph.modules?.initial)?.find(x=>x.id===item.id),next[k]?.find(x=>x.id===item.id)))walk(item.id)
   }
  }else walk(k)
 }
 return {changed,affected:[...ids].filter(x=>!changed.includes(x)),refresh:[...dirty]}
}
export function planEdit(graph,op,locks=[]){
 need(flags().edit10,'本次关闭了局部编辑','FEATURE_DISABLED')
 need(graph,'此工程缺少可编辑局部，请从源副本建立声明')
 const {genome,spec,index,traits}=graph
 const rule=spec.rules?.find(r=>r.id===op.rule&&r.operation===op.operation)
 const next=structuredClone(genome),mod=index.get(op.source)
 const set=rule?.set??op.set
 need(rule||['parameter','behavior','surface'].includes(op.operation)&&mod,'未登记这个编辑或来源')
 if(rule){
  need(!rule.when||Object.entries(rule.when).every(([k,v])=>equal(genome[k],v)),'当前构型无法执行 '+rule.id)
  if(rule.source)need(index.has(rule.source)&&(!op.source||rule.source===op.source),'局部规则不适用于此部件')
 }
 for(const [k,v] of Object.entries(set??{})){
  const t=traits?.[k]
  need((rule||mod.editable?.includes(k))&&t&&Number.isFinite(v)&&v>=t.min&&v<=t.max&&(t.kind!=='integer'||Number.isInteger(v)),'编辑超出范围 '+k)
  if(!rule&&op.operation!=='parameter')need(graph.space?.axes.some(x=>x.id===k&&x.domain===op.operation),'编辑域不匹配 '+k)
  next[k]=v
 }
 const diff=impact(graph,next)
 need(diff.changed.length,'已经是这个构型','NO_VARIATION')
 for(const id of locks)need(!diff.changed.includes(id)&&!diff.affected.includes(id),'会改变保护项 '+id,'LOCK_CONFLICT')
 readEditGraph(graph.source,next)
 return {genome:next,repairs:[{label:rule?.label??op.operation,world:rule?.world,operation:op.operation,rule:op.rule,...diff}]}
}
export async function rebuildAffected(plan,build,source,out){
 const {save,read}=await import('./studio.mjs')
 const path=await import('node:path')
 save(path.join(source,'parts/genome.json'),plan.genome)
 // Single GLB writer. Reuse upstream local bake cache; always rebind functional edges.
 await build(source,out)
 if(plan.requireChange){
  const result=read(path.join(out,'source/viewer.json'))
  need(!equal(plan.requireChange,result.artifact?.edges),'连接没有改变，保留原结构','NO_VARIATION')
 }
}
