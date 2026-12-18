// Optional v1 authoring documents. Resolve identities once, before geometry is edited.
import {optional} from './artifact.mjs'
import {flags} from './features.mjs'
import {isDeepStrictEqual} from 'node:util'
import {createHash} from 'node:crypto'

const id=x=>typeof x==='string'&&/^[A-Za-z][A-Za-z0-9_-]{0,95}$/.test(x)&&!['constructor','prototype','__proto__'].includes(x)
const vec=x=>Array.isArray(x)&&x.length===3&&x.every(Number.isFinite)
const list=(a,n=256)=>Array.isArray(a)&&a.length<=n
const text=s=>typeof s==='string'&&s.trim().length>0&&s.length<=2048
const unit=x=>Number.isFinite(x)&&x>=0&&x<=1
export function fail(code,stage,part,expected,actual){
 throw Object.assign(Error([part,expected].filter(Boolean).join(' · ')),{code,exit:4,details:{stage,part,expected,actual,recoverable:true}})
}
const guard=(x,stage,part,what,actual)=>{if(!x)fail(stage==='inspection'?'INSPECT_CONFLICT':'FORM_INVALID',stage,part,what,actual)}
function index(items,stage,limit=128){
 guard(list(items,limit),stage,null,'检查列表和规模')
 const map=new Map()
 for(const e of items){
  guard(id(e?.id)&&!map.has(e.id),stage,e?.id,'条目缺少稳定名称或重复')
  map.set(e.id,e)
 }
 return map
}
export const salt=(seed,part,recipe='1')=>createHash('sha256').update(JSON.stringify([seed,part,recipe])).digest().readUInt32LE(0)
export function readContracts(source,result,ctx,artifact,trial){
 const value={}
 const enabled=flags()
 for(const [name,field,key] of [['intent','intent','form93'],['finish','finishSpec','finish93'],['inspection','inspection','inspection93']]){
  const file=optional(source,name),data=result[field]
  if(file!=null&&data!=null&&!isDeepStrictEqual(file,data))fail('DECLARATION_CONFLICT',name,null,'不要重复定义不同的声明')
  const c=file??data
  if(c===undefined)continue
  guard(c?.schema==='genovate.'+name+'/1',name,null,'不支持的声明版本',c?.schema)
  if(!enabled[key])fail('FEATURE_DISABLED',name,null,'当前配置关闭了这一能力，原件已保留')
  value[name]=structuredClone(c)
 }
 if(value.inspection?.global&&!enabled.global95){
  delete value.inspection.global
  if(!value.inspection.mode)delete value.inspection
 }
 if(!Object.keys(value).length)return
 if(trial&&value.intent?.directions)Object.assign(value.intent,{selected:trial,reason:'仅用于灰模比较'})
 validateContracts(value,ctx,artifact,result.viewer)
 return value
}
export function validateContracts({intent,finish,inspection},ctx,artifact,viewer){
 const P=new Map(artifact?.parts.map(p=>[p.id,p]))
 const part=(k,id)=>{guard(P.has(id),k,id,'找不到登记部件');return P.get(id)}
 const anchor=(a,key)=>{
  const p=part(key,a?.part)
  guard(a.anchor==null||id(a.anchor)&&Object.hasOwn(p.anchors??{},a.anchor),key,p.id,'缺少锚点',a.anchor)
 }
 if(intent){
  const k='intent',F=index(intent.features??[],k)
  guard(text(intent.signature)&&list(intent.mustKeep??[])&&list(intent.focus??[])&&list(intent.exceptions??[]),k,null,'检查设计重点、保留项和例外')
  for(const x of intent.focus??[])part(k,x)
  for(const x of intent.mustKeep??[])guard(F.has(x),k,x,'保留项必须对应一个特征')
  for(const f of F.values()){
   part(k,f.part)
   guard(['motion','opening','appearance','geometry','anchor','manual'].includes(f.test),k,f.id,'未知特征测试',f.test)
   if(f.test==='motion')guard(viewer.actions.some(a=>a.clip===f.clip),k,f.id,'动作不存在',f.clip)
   if(f.test==='anchor')anchor(f,k)
   if(f.test==='opening')guard(['front','side','top','hero'].includes(f.view),k,f.id,'必须指定观察方向')
  }
  for(const x of intent.exceptions??[]){
   part(k,x.part);guard(text(x.reason)&&['floating','contact','open','sharp','intersection','gap'].includes(x.kind),k,x.part,'未声明例外类型与理由')
   if(x.kind==='intersection'){part(k,x.other);guard(list(x.interval,2)&&x.interval.length===2&&x.interval.every(unit)&&x.interval[1]>=x.interval[0],k,x.part,'需要有效例外时段')}
  }
  if(intent.directions){
   const dirs=index(intent.directions,k,5)
   guard(dirs.size>=2&&dirs.has(intent.selected)&&text(intent.reason),k,null,'比较至少两种原理后记录取舍')
   const unique=new Set()
   for(const d of dirs.values()){
    guard(text(d.principle)&&text(d.mass)&&text(d.motion)&&text(d.risk),k,d.id,'写明构造原理、体量、运动和风险')
    unique.add(d.principle.trim())
   }
   guard(unique.size===dirs.size,k,null,'重复原理不能作为独立方向')
  }
 }
 if(finish){
  const k='finish',targets=new Set(),groups=index(finish.groups,k,64)
  guard(groups.size>0,k,null,'缺少烘焙区域')
  for(const g of groups.values()){
   if(g.mix)guard(Object.entries(g.mix).every(([a,v])=>['normal','ao','color'].includes(a)&&unit(v)),k,g.id,'局部法线、遮蔽和颜色强度取 0 到 1')
   const owner=ctx.parts.get(part(k,g.owner).node),low=ctx.parts.get(g.low)
   if(!ctx.proxy){
    let cur=low
    while(cur&&cur!==owner)cur=cur.parent
    // A skinned surface is often parented to the scene to avoid applying
    // the armature transform twice. Ownership follows every influencing bone.
    const bound=low?.isSkinnedMesh&&low.skeleton.bones.length>0&&low.skeleton.bones.every(b=>{
     for(let p=b;p;p=p.parent)if(p===owner)return true
     return false
    })
    guard(low?.isMesh&&(cur===owner||bound)&&!targets.has(g.low),k,g.id,'烘焙面不存在、归属不符或重复',g.low)
   }
   targets.add(g.low)
   const S=index(g.sources,k,64)
   guard(S.size>0&&g.sources.filter(x=>x.recipe==='copyLow').length===1,k,g.id,'需要一个低模底面')
   for(const s of S.values()){
    guard(id(s.materialId)&&['copyLow','facetRibs','studs','relief','stitch','engrave','graduations','registered'].includes(s.recipe),k,s.id,'未知材质或未注册配方')
    if(s.recipe==='registered')guard(ctx.bakeSources?.has(s.id),k,s.id,'缺少可信高模生成器')
   }
   guard(['preserve','charts','auto'].includes(g.uv?.mode)&&([64,128,256,512,1024,2048].includes(g.uv.size)||g.uv.size===4096&&process.env.GENOVATE_PRECISION_ALLOWED==='1')&&Number.isInteger(g.uv.paddingPx)&&g.uv.paddingPx>=2&&g.uv.paddingPx<=g.uv.size/4,k,g.id,'无效 UV、分辨率或留边')
   guard(g.cage?.unit==='localSpan'&&[g.cage.front,g.cage.back].every(x=>unit(x)&&x>0),k,g.id,'检查笼距')
   guard(list(g.outputs,3)&&['baseColor','normal','orm'].every(x=>g.outputs.includes(x))&&typeof g.required==='boolean',k,g.id,'检查必需贴图通道')
   guard(list(g.criticalMasks??[])&&(g.criticalMasks??[]).every(x=>S.has(x)),k,g.id,'关键区域缺少来源')
  }
 }
 if(inspection){
  const k='inspection',s=inspection
  if(s.global){
   const a=s.global
   guard(a&&typeof a==='object'&&['locked','suggested'].includes(a.policy??'suggested')&&['axial','radial','chain','bilateral','cluster','auto'].includes(a.strategy??'auto'),k,null,'请指定可用的整机分离策略。')
   if(a.groups){
    const ids=index(a.groups,k,192)
    guard(ids.size>=2&&(!a.reference||ids.has(a.reference)),k,null,'需要固定参照和至少一个独立展示组。')
    for(const g of a.groups){
     guard(list(g.parts??[])&&list(g.nodes??[])&&((g.parts?.length??0)+(g.nodes?.length??0)>0),k,g.id,'未指定所属部件')
     for(const x of g.parts??[])part(k,x)
     guard((!g.axis||vec(g.axis)&&Math.hypot(...g.axis)>1e-7)&&(!g.lift||vec(g.lift))&&['world','part','parent'].includes(g.space??'world'),k,g.id,'检查整机装配方向')
     guard(!g.travel||list(g.travel,2)&&g.travel.length===2&&g.travel.every(x=>x>0&&x<=4)&&g.travel[0]<=g.travel[1],k,g.id,'检查整机展开行程')
     guard((g.order==null||Number.isFinite(g.order))&&(!g.sync||id(g.sync))&&(g.clearance==null||unit(g.clearance)&&g.clearance>0),k,g.id,'检查拆解顺序、同步组和前驱离座比例')
     guard(list(g.after??[])&&(g.after??[]).every(id=>ids.has(id)),k,g.id,'未知的释放依赖')
    }
   }
   if(!s.mode)return
  }
  guard(['assembly','relation','layers','peel'].includes(s.mode),k,null,'检查观察模式')
  guard(['locked','suggested'].includes(s.policy??'locked')&&['mountLocal','world'].includes(s.space??'mountLocal')&&(s.distanceUnit??'restDiagonal')==='restDiagonal',k,null,'检查轴和距离单位')
  if(s.goal){anchor(s.goal,k);guard(unit(s.goal.minVisible??.8),k,s.goal.part,'无效露出目标')}
  if(s.goals){
   guard(list(s.goals,32)&&s.goals.length&&new Set(s.goals.map(x=>x.part)).size===s.goals.length&&(!s.goal||s.goals.some(x=>x.part===s.goal.part)),k,null,'局部目标不存在或重复')
   for(const goal of s.goals){anchor(goal,k);guard(unit(goal.minVisible??.8),k,goal.part,'无效目标')}
  }
  const G=index(s.groups??[],k,192),used=new Set()
  for(const goal of s.goals??(s.goal?[s.goal]:[])){
   if(goal.joint){
    guard(list(goal.joint,2)&&goal.joint.length===2,k,goal.part,'请指定连接处两端')
    for(const end of goal.joint){
     anchor(end,k)
     guard(end.anchor||vec(end.at),k,end.part,'请指出要看清的部位')
    }
   }
   if(goal.reveal)guard(typeof goal.reveal==='string'&&G.has(goal.reveal),k,goal.part,'reveal 请填单个组名，可选 '+[...G.keys()].join('、'))
  }
  guard(G.size>1||['layers','relation'].includes(s.mode),k,null,'至少需要两个装配组')
  for(const g of G.values()){
   guard(list(g.parts)&&g.parts.length&&list(g.after??[])&&(g.after??[]).every(p=>G.has(p)&&p!==g.id),k,g.id,'无效的部件列表或拆解依赖')
   if(g.local)guard(s.goals?.some(x=>x.part===g.local),k,g.id,'局部计划找不到目标')
   if(g.mount)anchor(g.mount,k)
   if(g.lift)guard(s.policy==='suggested'&&vec(g.lift)&&Math.hypot(...g.lift)>0&&Math.hypot(...g.lift)<=1,k,g.id,'请给出第一段相对整件尺寸的让位向量')
   if(g.axis)guard(vec(g.axis)&&Math.hypot(...g.axis)>1e-7,k,g.id,'方向不能为零')
   if(g.travel)guard(list(g.travel,2)&&g.travel.length===2&&g.travel.every(v=>Number.isFinite(v)&&v>=0&&v<=4)&&g.travel[1]>=g.travel[0],k,g.id,'行程范围错误')
   guard(Number.isSafeInteger(g.stage??0)&&(g.stage??0)>=0&&(g.stage??0)<192,k,g.id,'顺序错误')
   for(const x of g.parts){
    const p=part(k,x)
    guard(!used.has(x),k,x,'部件归属重复');used.add(x)
    if(p.inspect?.explode&&s.policy!=='suggested'&&g.fixed)guard(Math.hypot(...p.inspect.explode)===0,k,x,'固定部件与原位移冲突')
   }
  }
  const open=new Set(),done=new Set()
  function visit(id){
   if(done.has(id))return
   guard(!open.has(id),k,id,'拆解顺序循环，请合并相互依赖的组')
   open.add(id);for(const p of G.get(id).after??[])visit(p);open.delete(id);done.add(id)
  }
  for(const key of G.keys())visit(key)
 }
}
