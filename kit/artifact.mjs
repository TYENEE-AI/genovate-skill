// One semantic index for generation, selection, GLB verification and the offline viewer.
import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {isDeepStrictEqual as same} from 'node:util'
import {requireThat as check} from './scene.mjs'
const ok=(x,msg)=>check(x,'PART_INVALID',msg,4)
const id=x=>typeof x==='string'&&/^[A-Za-z][A-Za-z0-9_-]{0,95}$/.test(x)&&!['constructor','prototype','__proto__'].includes(x)
const vec=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite)
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex')
export function optional(source,name){
 const file=path.join(source,'parts',name+'.json')
 if(!fs.existsSync(file))return
 ok(fs.statSync(file).size<=8*1024*1024,'声明文件过大 '+name)
 return JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''))
}
export function sourceKey(source){
 const h=createHash('sha256')
 let size=0,n=0
 function walk(rel,depth){
  const p=path.join(source,rel),s=fs.lstatSync(p)
  ok(!s.isSymbolicLink()&&depth<20&&++n<=4096,'工程路径过深、过多或含外部链接 '+rel)
  if(s.isDirectory())for(const name of fs.readdirSync(p).sort())walk(rel+'/'+name,depth+1)
  else{
   ok(s.isFile()&&(size+=s.size)<=256*1024*1024,'工程源文件超过限制')
   h.update(JSON.stringify([rel,s.size])).update(fs.readFileSync(p))
  }
 }
 for(const p of ['brief.json','design.mjs','parts'])if(fs.existsSync(path.join(source,p)))walk(p,0)
 return h.digest('hex')
}
const indexed=(list,kind)=>{
 const map=new Map()
 ok(Array.isArray(list)&&list.length<=4096,'检查'+kind+'数量')
 for(const item of list){
  ok(id(item?.id),'检查'+kind+' ID')
  check(!map.has(item.id),'ID_DUPLICATE',kind+' 重复 '+item.id)
  map.set(item.id,item)
 }
 return map
}
function ancestor(obj,parent){
 for(let a=obj.parent;a;a=a.parent)if(a===parent)return true
 return false
}
export function validateParts(a,get,clips){
 const parts=indexed(a.parts,'部件'),nodes=new Set()
 const point=(p,x)=>vec(x)||id(x)&&Object.hasOwn(p.anchors??{},x)
 for(const p of parts.values()){
  const o=get(p.node)
  ok(id(p.node)&&o&&!nodes.has(p.node),'未登记或重复节点 '+p.node)
  nodes.add(p.node)
  ok(typeof p.role==='string'&&p.role&&typeof p.layer==='string'&&p.layer,'需要角色与层 '+p.id)
  if(p.parent!=null){
   const parent=parts.get(p.parent)
   ok(parent&&(p.logical===true||ancestor(o,get(parent.node))||o.isSkinnedMesh&&parent.node==='body'&&o.parent===get('body')?.parent),'父级不符 '+p.id)
   const seen=new Set([p.id])
   for(let q=parent;q;q=parts.get(q.parent)){ok(!seen.has(q.id),'父级循环 '+q.id);seen.add(q.id)}
  }
  for(const [k,v] of Object.entries(p.anchors??{}))ok(id(k)&&vec(v),'无效锚点 '+p.id+'.'+k)
  const j=p.joint
  if(j){
   ok(['fixed','revolute','prismatic','flex','ball','morph'].includes(j.type),'未知关节 '+p.id)
   if(['revolute','prismatic'].includes(j.type))ok(vec(j.axis)&&Math.hypot(...j.axis)>1e-7&&point(p,j.pivot??[0,0,0]),'无效轴线 '+p.id)
   if(j.type!=='fixed')ok(j.limits?.length===2&&j.limits.every(Number.isFinite)&&j.limits[1]>j.limits[0],'无效行程 '+p.id)
  }
  if(p.inspect?.explode)ok(vec(p.inspect.explode),'无效展开方向 '+p.id)
  if(p.inspect?.order!=null)ok(Number.isFinite(p.inspect.order)&&p.inspect.order>=0,'无效展开顺序 '+p.id)
 }
 for(const edge of a.edges){
  ok(id(edge.type),'连接类型无效')
  for(const end of [edge.from,edge.to]){
   const p=parts.get(end?.part)
   ok(p&&point(p,end.anchor),'连接端点不存在 '+end?.part)
  }
 }
 const controls=indexed(a.controls,'控制')
 for(const c of controls.values())if(clips){
  const clip=clips.find(x=>x.name===c.clip)
  ok(clip&&Math.abs(clip.duration-c.path.at(-1)[1])<.001,'片段时长不符 '+c.clip)
 }
 for(const h of a.handles){
  const p=parts.get(h.part)
  ok(p&&point(p,h.anchor)&&controls.has(h.control),'未绑定手柄 '+h.part)
  if(h.axis)ok(vec(h.axis)&&Math.hypot(...h.axis)>1e-6,'手柄方向无效')
  for(const k of ['travel','sweep','radius'])if(h[k]!=null)ok(Number.isFinite(h[k])&&Math.abs(h[k])>1e-6,'手柄行程无效')
  if(h.lookup)ok(h.lookup.length===2&&h.lookup[0].length===h.lookup[1].length&&h.lookup.every(a=>a.length>=2&&a.every((x,i)=>Number.isFinite(x)&&(!i||x>a[i-1]))),'手柄查找表需要单调区间')
  ok(!h.release||['hold','spring'].includes(h.release),'释放方式无效')
 }
}
export function resolveArtifact(ctx,authored,viewer,brief){
 const declarations=[authored,...ctx.declarations].filter(Boolean)
 if(!declarations.length)return
 const a={schema:'genovate.artifact/1',space:{up:'Y',angle:'rad',time:'s'},parts:[],controls:[],handles:[],edges:[],diagnostics:[]}
 for(const d of declarations){
  ok(d.schema===a.schema&&(!d.space||same(d.space,a.space)),'检查声明版本或坐标单位')
  for(const key of ['parts','controls','handles','edges']){
   ok(d[key]==null||Array.isArray(d[key])&&d[key].length<=4096,'声明列表无效 '+key)
   a[key].push(...structuredClone(d[key]??[]))
  }
 }
 const written=new Set()
 for(const c of a.controls){
  const action=viewer.actions.find(x=>x.clip===c.clip)
  check(action&&!written.has(c.clip),'CONTROL_CONFLICT','控制通道冲突或片段不存在 '+c.clip)
  written.add(c.clip)
  const v=action.control??={}
  for(const [k,value] of Object.entries({input:c.path,default:c.defaultU,range:c.display?.range,unit:c.display?.unit,label:c.display?.label,branch:c.branch})){
   if(value==null)continue
   check(v[k]==null||same(v[k],value),'CONTROL_CONFLICT',c.clip+' 重复定义了 '+k)
   v[k]=value
  }
  const d=c.clip===viewer.defaultClip?brief.behavior.durationSec:ctx.extra.find(x=>x.name===c.clip)?.duration
  c.path=v.input??=[[0,0],[1,d]]
  c.defaultU=v.default??=0
  ok(Number.isFinite(c.defaultU)&&c.defaultU>=0&&c.defaultU<=1&&Array.isArray(c.path)&&c.path.length>=2&&c.path.every((pair,i,all)=>Array.isArray(pair)&&pair.length===2&&pair.every(Number.isFinite)&&pair[0]>=0&&pair[0]<=1&&(!i?pair[1]===0&&pair[0]===0:pair[1]>all[i-1][1]&&pair[0]!==all[i-1][0]))&&c.path.at(-1)[1]===d&&c.path.some(x=>x[0]===1),'控制曲线无效 '+c.id)
 }
 a.handles=a.handles.filter(h=>{
  if(['rotate','slide','pull','ik','morph'].includes(h.mode))return true
  ok(!h.required,'主操作不受支持 '+h.mode)
  a.diagnostics.push({code:'UNSUPPORTED_HANDLE',part:h.part,mode:h.mode});return false
 })
 validateParts(a,n=>ctx.parts.get(n))
 viewer.artifact=a
 return a
}
export function designIntent(b){
 const d=b.design??{}
 return {prompt:b.prompt,concept:d.concept??b.prompt,keep:d.keep??b.preserve,avoid:b.avoid,mutable:d.mutable??[],environment:d.habitat?.setting,action:b.behavior.verb,views:d.views??['hero'],assumptions:d.assumptions??[]}
}
export function manifest(a,brief,version,key,proof){
 return {...a,schema:'genovate.resolved/1',intent:designIntent(brief),source:key,engine:version,capabilities:{inspect:!!a.parts.length,handles:a.handles.length,controls:a.controls.length},proof,checksum:hash([a,key,proof])}
}
export function verifyManifest(r,viewer,key,proof){
 check(r?.schema==='genovate.resolved/1'&&r.source===key&&same(r.proof,proof)&&r.checksum===hash([viewer.artifact,key,proof])&&Object.entries(viewer.artifact).every(([k,v])=>k==='schema'?v==='genovate.artifact/1':same(r[k],v)),'MANIFEST_INVALID','源文件、部件清单或 GLB 证据已改变。')
}
