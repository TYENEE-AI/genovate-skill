import * as T from 'three'
import {requireThat as check,readGLB} from './scene.mjs'
import {render,preview,observe,distance} from './concept.mjs'
import {setScene,startTask,stepTask,taskPose} from './shared/encounter.mjs'
import {validate,allowed,delta,load,read} from './studio.mjs'
import {locks,verifyLocks} from './evolve.mjs'
import {protectedParts} from './variation.mjs'
import {readEditGraph,impact} from './edit-graph.mjs'
import {changes} from './generators/growth.mjs'
import {testInput} from './shared/operation.mjs'
import fs from 'node:fs'
import path from 'node:path'

const clamp=(x,l,h)=>Math.min(h,Math.max(l,x))
const parentId=p=>p.lineage?.node??p.brief.id+'@'+p.brief.revision
export function sceneTrial(ctx,viewer,config,test){
 const t=viewer.sceneTask,rig=viewer.behavior?.drive
 check(t?.adapts,'NO_ADAPTER','当前构型尚未绑定场景中的身体与控制。可继续玩，或补充适应规则。')
 const connections=attachmentRoles(viewer.artifact,ctx)
 test=testInput(t,test)
 const s=startTask(setScene(t,rig,test),rig)

 const long=['passGap','dock','carry'].includes(t.goal),window=long?480:120
 const last=t.start.events.at(-1)?.tick??0
 const limit=clamp(Math.round(Math.max(test.ticks??(long?1800:window),last+window)),60,1800)
 let ticks=limit
 const stage=new T.Group(),carrier=new T.Group(),objs=[]
 stage.add(carrier);carrier.add(ctx.root)
 for(const o of t.objects){
  const shape=o.size?new T.BoxGeometry(...o.size):new T.TorusGeometry(o.radius,.075,6,24)
  const m=new T.Mesh(shape,new T.MeshStandardMaterial({color:o.dragAxis?0xd28b44:0x56989d}))
  if(!o.size)m.rotation.y=Math.PI/2
  ;(o.attached?carrier:stage).add(m);objs.push([m,o.id])
 }
 const frames=[],results=[]
 const camera=t.trialCamera??(t.goal==='passGap'?{center:[(t.forward??1)*4,0,0],direction:[.12,1,.42],span:18.6}:{center:config.center,direction:t.eye,span:config.span})
 let exposure=0,peakLoad=0,peakDrift=0,blocked,contact=0,first=null,peak=0,firstHit=null,minWidth=Infinity,maxDeviation=0,arrivals=0
 const checkpoints=[],stride=Math.ceil(limit/12)
 for(let i=0;i<=ticks;i++){

  stepTask(t,rig,s,i>0)
  exposure+=(s.result.illumination??0)/60
  peakLoad=Math.max(peakLoad,s.result.load??0)
  peakDrift=Math.max(peakDrift,Math.abs(s.result.drift??0))
  if(s.result.impassable)blocked??={...s.result.impassable,tick:i}
  if(s.contact){
   contact++;firstHit??={tick:i,object:s.contact,part:s.result.contactPart,clearance:s.result.clearance}
  }
  if(s.result.width&&s.fold>.94)minWidth=Math.min(minWidth,s.result.width)
  maxDeviation=Math.max(maxDeviation,Math.abs(s.position[2]))
  arrivals=s.result.arrived?arrivals+1:0
  if(!test.ticks&&i>=Math.max(window,last+60)&&arrivals>=(t.goal==='dock'?30:1))ticks=i
  if(first==null&&s.result.arrived)first=i/60
  peak=Math.max(peak,Math.hypot(...s.velocity))
  if(i%30===0)checkpoints.push({tick:i,x:s.position[0],z:s.position[2],yaw:s.yaw,light:s.result.illumination,load:s.result.load,drift:s.result.drift,width:s.result.width,sun:s.result.sun,force:s.result.exposure,response:s.result.response,posture:s.result.margin,wake:s.result.wake,progress:s.result.progress,
    outputs:[...(t.relays??[]).map(a=>[a.channel,s.input[a.channel]]),...rig.mechanisms.filter(m=>['slide','hinge'].includes(m.type)&&t.responses?.some(r=>r.input===m.input)).map(m=>[m.node,m.min+(m.max-m.min)*s.input[m.input]])],moving:s.result.moving,status:s.status})
  if(i%stride&&i!==ticks&&i!==firstHit?.tick&&i!==last&&i!==firstHit?.tick+45)continue
  for(const [id,values] of Object.entries(taskPose(t,rig,s))){
   const [node,k]=id.split('.'),prop=ctx.parts.get(node)[k]
   if(Array.isArray(prop))prop.splice(0,prop.length,...values)
   else prop.fromArray(values)
  }
  carrier.position.fromArray(s.position);carrier.rotation.y=s.yaw
  for(const [o,id] of objs)o.position.fromArray(s.objects[id])
  stage.updateMatrixWorld(true)
  const {png}=render(stage,{...camera,colored:true},'hero',236)
  frames.push({png,t:i/60,view:'hero'})
  results.push({time:i/60,status:s.status,x:s.position[0],z:s.position[2],sun:s.result.sun,clearance:s.result.clearance,inputs:rig.inputs.map(n=>s.input[n.id]).map(x=>+x.toFixed(3))})
 }
 carrier.remove(ctx.root)
 const result={...s.result,ticks,first,contact,peak,position:s.position,trace:results,goal:t.goal,
  checkpoints,firstHit,maxDeviation,blocked,exposureIntegral:exposure,peakLoad,peakDrift,minWidth:Number.isFinite(minWidth)?minWidth:undefined,
  end:ticks<=last?'pending':s.result.arrived?'arrived':long&&contact?'contact':long?'observed':'sample',
  edges:viewer.artifact.edges.map(e=>e.from.part+'→'+e.to.part),connections,nodes:viewer.artifact.parts.map(x=>x.node)}
 return {frames,result,duration:ticks/60}
}
function explain(x){
 if(x.end==='pending')return '尚未观察到最后一次扰动'
 if(x.blocked&&!x.arrived)return '最窄处 '+x.blocked.width.toFixed(2)+'，机身至少需要 '+x.blocked.required.toFixed(2)+' · 未通过'
 if(x.goal==='passGap')return (x.arrived?'通过 · '+x.first.toFixed(1)+' 秒':x.contact?'触壁 '+x.contact+' 步，未通过':'观察到 '+(x.ticks/60).toFixed(1)+' 秒')+' · 前进 '+x.advance.toFixed(1)+'，展开宽度 '+x.width.toFixed(1)
 if(x.goal==='shade')return '桌面剩 '+x.sun+' 点直晒，转动 '+x.moving+' 组窗叶'
 if(x.reason)return x.reason
 if(x.goal==='exposure'&&x.checkpoints.some(r=>Number.isFinite(r.response))){
  const values=x.checkpoints.filter(r=>Number.isFinite(r.response))
  const first=values.find(x=>x.response>=.5)
  return '响应峰值 '+Math.round(100*Math.max(...values.map(x=>x.response)))+'%'+(first?' · '+(first.tick/60).toFixed(1)+' 秒采样时已过半程':'')
 }
 if(x.goal==='carry'&&x.margin==null)return '台架感知距离 '+x.sensed.toFixed(2)
 if(x.goal==='carry')return (x.arrived?'移载完成':'移载中')+' · 支撑余量 '+x.margin.toFixed(2)+'，补步 '+x.corrections+' 次'+(x.illumination!=null?' · 累积受光 '+x.exposureIntegral.toFixed(2)+'，峰值负载 '+x.peakLoad.toFixed(2):'')+(x.peakDrift?' · 磁偏 '+(x.peakDrift*57.296).toFixed(1)+'°':'')
 if(x.goal==='dock')return '对接偏差 '+x.error.toFixed(2)
 return '相对暴露 '+x.exposure.toFixed(2)
}
export function assign(node){
 const {frames,result,duration}=node.encounter
 node.description="简化试演 · "+(node.description??"")
 node.metrics.scene=result;node.metrics.duration=duration;node.pictures=frames
 node.description=[node.description,explain(result)].filter(Boolean).join('。')
 delete node.encounter
}
function protect(p,r,next){
 validate(p,next);verifyLocks(p,r,next)
 const graph=readEditGraph(p.source,p.genome,readIf(p.source,'viewer.json')?.artifact)
 if(graph)check(!protectedParts(p.source).some(id=>impact(graph,next).affected.includes(id)),'LOCK_CONFLICT','改动触及已保护部件。')
}
const readIf=(folder,key)=>fs.existsSync(path.join(folder,key))?read(path.join(folder,key)):undefined
const usable=(p,r,k)=>Object.hasOwn(p.config.traits,k)&&!locks(p,r).has(k)&&(!r.mutable||r.mutable.includes(k))
function mutate(p,r,mode,attempt){
 const spec=p.config.sceneDesign,g=structuredClone(p.genome)
 const prefs=r.preferences??p.lineage?.preferences??{}
 const bias={...(Array.isArray(prefs.prefer)?Object.fromEntries(prefs.prefer.map(k=>[k,1])):prefs.prefer),...r.direction}
 const avoid=new Set(Array.isArray(prefs.avoid)?prefs.avoid:[])
 const choose=(list,strength)=>{
  let pool=list.filter(k=>usable(p,r,k)&&!avoid.has(k))
  if(!pool.length)return
  const preferred=pool.filter(k=>bias[k])
  if(preferred.length&&!attempt)pool=preferred
  const k=pool[(attempt+((r.seed??p.brief.seed)+(p.lineage?.generation??0))%pool.length)%pool.length]
  const {min,max,kind}=p.config.traits[k]
  const [a,b]=r.ranges?.[k]??[min,max]
  check(a>=min&&b<=max&&a<=b,'TRAIT_RANGE','超出可用区间 '+k)
  const sign=bias[k]===-1||bias[k]===1?bias[k]:g[k]>=(a+b)/2?-1:1
  const range=(b-a)*strength*(attempt===2?.68:attempt===1?1.21:1)
  const jump=r.structural&&list===spec.topology?1+Math.floor(attempt/pool.length)%Math.max(1,b-a):Math.max(1,Math.round(range))
   let value=g[k]+sign*(kind==='integer'?jump:range)
  if(r.structural&&kind==='integer'&&list===spec.topology&&!r.direction?.[k]&&g[k]>=a&&g[k]<=b) value=a+((value-a)%(b-a+1)+(b-a+1))%(b-a+1)
  value=clamp(value,a,b)
  if(value===g[k]&&!r.direction?.[k])value=clamp(g[k]-sign*(kind==='integer'?1:range),a,b)
  g[k]=+value.toFixed(6)
 }
 if(mode===0)choose(spec.near,.17)
 if(mode===1){
  const k=spec.motion[0]
  if(spec.actions?.length&&usable(p,r,k)&&!avoid.has(k)&&!r.direction?.[k]&&!r.ranges?.[k])g[k]=(g[k]+1+attempt)%spec.actions.length
  else choose(spec.motion,.47)
  if(attempt>=1)choose(spec.motion.slice(1),.32)
 }
 if(mode===2&&spec.growth&&!r.mutable?.every(k=>k!=='growth')&&!locks(p,r).has('growth')&&!avoid.has('growth')){
  const ports=changes(spec.growth,g.growth)
  const protectedIds=protectedParts(p.source)
  const port=ports.filter(a=>![...a,...g.growth??[]].some(x=>protectedIds.includes(x.member)||protectedIds.includes(spec.growth.sockets.find(s=>s.id===x.slot)?.parent)))[attempt]
  if(port){g.growth=port;return g}
 }
 if(mode===2&&spec.family==='hydro'&&r.scene?.world==='cave'&&!g.appendage){
  g.appendage={kind:'brace',parent:'bladeA0',upper:.72,lower:.85,origin:parentId(p)}
  if(!r.structural)choose(spec.motion.slice(1),.2)
  return g
 }
 if(mode===2){
  choose(spec.topology,.42)
  if(r.structural)return g
  choose(spec.motion.slice(1),.31)
  if(spec.actions?.length&&usable(p,r,spec.motion[0])&&!r.direction?.[spec.motion[0]]&&!r.ranges?.[spec.motion[0]]&&!avoid.has(spec.motion[0]))g[spec.motion[0]]=(g[spec.motion[0]]+2)%spec.actions.length
 }
 return g
}
// Graph identity follows the job and its socket, not the exporter's node names.
// Order repeated roles by their rest mounts. Continuous scaling is not a new graph.
export function attachmentRoles({parts,edges},ctx){
 const ids=new Map(),roles=new Map(),location=new Map()
 ctx.root.updateMatrixWorld(true)
 for(const p of parts){
  const label=(p.role||p.layer||'part').trim().replace(/\s*#?\d+$/u,'')
  const node=ctx.parts.get(p.node)
  const xyz=node?ctx.root.worldToLocal(node.getWorldPosition(new T.Vector3())).toArray():[0,0,0]
  location.set(p.id,xyz.map(x=>Math.round(10000*x)))
  if(!roles.has(label))roles.set(label,[])
  roles.get(label).push(p.id)
 }
 for(const [role,list] of roles){
  const compare=(a,b)=>{const x=location.get(a),y=location.get(b);return x[0]-y[0]||x[1]-y[1]||x[2]-y[2]}
  list.sort(compare)
  let rank=0
  list.forEach((id,i)=>{
   if(i&&compare(id,list[i-1]))rank++
   ids.set(id,[role,list.length,rank])
  })
 }
 const pin=e=>[ids.get(e.part),e.port??(typeof e.anchor==='string'?e.anchor:'')]
 return edges.map(e=>[pin(e.from),e.type,pin(e.to)])
}
export function topologyKey(edges=[]){
 const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x
 return JSON.stringify([...new Set(edges.map(x=>JSON.stringify(canonical(x))))].sort())
}
function effectChanged(a,b){
 return a.first!==b.first||a.contact!==b.contact||a.checkpoints.some((x,i)=>{
  const y=b.checkpoints[i]
  return y&&(x.status!==y.status||x.sun!==y.sun||x.moving!==y.moving||x.outputs?.some(([k,value])=>Math.abs(value-(y.outputs?.find(a=>a[0]===k)?.[1]??0))>.03)||y.outputs?.some(([k,value])=>Math.abs(value-(x.outputs?.find(a=>a[0]===k)?.[1]??0))>.03)||['x','z','width','yaw','force','light','load','drift','response','posture','wake','progress'].some(k=>Math.abs(x[k]-y[k])>.018))
 })
}
async function diagnose(p,test,base){
 if(base.goal==='passGap'&&base.firstHit){
  const k=p.config.sceneDesign.near.find(x=>x==='reach')
  const v=readIf(p.source,'viewer.json')
  if(v?.sceneTask){
   const t=setScene(v.sceneTask,v.behavior.drive,test),s=startTask(t,v.behavior.drive)
   let contact=0
   t.control.hz*=.75
   for(let i=0;i<base.ticks;i++){stepTask(t,v.behavior.drive,s);if(s.contact)contact++}
   let stillWater
   if(contact&&(t.field||t.flow?.some(Boolean))){
    const calm=setScene(structuredClone(v.sceneTask),v.behavior.drive,{...test,field:undefined,flow:[0,0,0]})
    const trial=startTask(calm,v.behavior.drive)
    for(let i=0;i<base.ticks&&!trial.result.arrived;i++)stepTask(calm,v.behavior.drive,trial)
    stillWater=!!trial.result.arrived
   }
   return {cause:stillWater&&!s.result.arrived?'flow':contact?'contact':s.result.arrived?'approach':'unknown',intervention:'75% cadence',contact,stillWater,arrived:s.result.arrived,first:base.firstHit,direction:contact&&!stillWater&&k?{[k]:-1}:undefined}
  }
 }
 if(base.goal==='carry'&&base.peakDrift>.06&&p.config.traits.shield)return {cause:'interference',direction:{shield:1}}
 if(base.goal==='carry'&&base.exposureIntegral>0&&p.config.traits.crest)return {cause:'light',exposure:base.exposureIntegral,direction:{crest:1}}
 if(base.goal==='dock')return {cause:'offset',offset:base.offset,direction:{balance:1}}
 if(base.goal==='shade'&&!base.sun&&!base.moving)return {cause:'passive'}
 return {cause:'unknown'}
}
export async function explore({p,r,base,state,log}){
 const spec=p.config.sceneDesign,results=[],start=Date.now()
 const test=r.scene??{}
 const baseline=base.encounter.result
 const issue=await diagnose(p,test,baseline)
 state.observation=issue
 if(issue.direction)r={...r,direction:{...issue.direction,...r.direction}}
 assign(base)
 base.title='保留原稿'
 if(test.wasBlocked&&!baseline.firstHit)base.description='这次没再发生，可返回原稿回看刚才的操作。'+base.description
 state.hint='相同场地、相同扰动。挑一种想继续玩的，原稿可以随时回来。'
 const asked=r.budget?.profile==='extended'&&process.env.GENOVATE_ALLOW_SELECTION_UPGRADE!=='0'
 const tried=new Set()
 let extended=asked,tries=0
 const over=()=>{
  const elapsed=Date.now()-start,rss=process.memoryUsage().rss/1048576
  if(Date.now()>=Number(process.env.GENOVATE_DEADLINE??Infinity)||elapsed>=r.budget?.timeMs||rss>r.budget?.memoryMiB)return true
  if(!extended&&(elapsed>=12000||rss>350)&&!results.length&&process.env.GENOVATE_ALLOW_SELECTION_UPGRADE==='1')extended=true
  return extended?elapsed>=60000||rss>1120:elapsed>=12000||rss>350
 }
 const structural=r.structural===true
 check(!(structural&&r.behaviorOnly),'LOCK_CONFLICT','结构探索与只改动作冲突')
 const origins=new Set()
 for(const lane of r.behaviorOnly?[1]:structural?[2,2,2]:[2,1,0]){
  if(results.length>=Math.min(3,r.count??2))break
  for(let i=0;i<3&&!over();i++){
   const g=mutate(p,r,lane,structural?i+results.length:i),ops=delta(p,g)
   if(!ops.length||r.recent?.some(x=>x.sceneGenome===JSON.stringify(g))||results.some(n=>JSON.stringify(n.genome)===JSON.stringify(g)))continue
   const fingerprint=JSON.stringify(g)
   if(tried.has(fingerprint))continue
   tried.add(fingerprint);tries++
   try{
    protect(p,r,g)
    const candidate=await preview(p,g,{sceneTest:test,full:false})
    allowed(candidate.metrics,r.constraints)
    const v=candidate.encounter.result,old=base.metrics.scene
    const changed=topologyKey(old.connections??old.edges)!==topologyKey(v.connections??v.edges)
    const behavior=effectChanged(old,v)
    const topology=topologyKey(v.connections??v.edges)
    if(structural&&origins.has(topology))continue
    if(lane===2&&(!changed||!behavior)||lane===1&&(!behavior||changed)||lane===0&&distance(base.masks,candidate.masks)<.001&&!behavior)continue
    const modified=ops.find(x=>x.key==='growth')
    const added=modified?.to.find(x=>!modified.from?.some(y=>x.slot===y.slot))
    const title=modified?(added?(added.reverse?'反向联动':'分支联动')+' · '+spec.growth.sockets.find(s=>s.id===added.slot).label:'收去一条支路'):g.appendage?.kind==='brace'&&!p.genome.appendage?'分叉 · 外桨遇阻时改作支点':['保留轮廓','换个动作','重组身体'][lane]+' · '+(lane===1&&spec.actions?.length?spec.actions[g[spec.motion[0]]]:ops[0].label+(ops[0].to>ops[0].from?'增加':'减少'))
    if(changed){
     const connections=v.edges.filter(x=>!old.edges.includes(x)),removed=old.edges.filter(x=>!v.edges.includes(x))
     const edits=[...connections.map(x=>'＋'+x),...removed.map(x=>'−'+x)]
     const cost=v.nodes.length-old.nodes.length
     candidate.description=[edits.slice(0,2).join('、')||'改接端口',cost>0?'多 '+cost+' 组待装配':cost<0?'减少 '+(-cost)+' 组':'沿用组数'].join(' · ')
    }
    if(changed){
     const checked=await preview(p,g,{sceneTest:test,full:true,assembly:true})
     check(topologyKey(checked.encounter.result.connections)===topology,'NO_VARIATION','预览与实际连接不同')
     candidate.trial=checked.trial
    }
    origins.add(topology)
    const node={...candidate,id:'E'+(structural?results.length+1:lane+1),genome:g,title,operations:ops,description:changed?candidate.description:lane===2&&spec.actions?.length?spec.actions[g[spec.motion[0]]]:'',signature:{sceneGenome:JSON.stringify(g)},proof:{scene:{changed,behavior}},repairs:[]}
    assign(node)
    if(old.goal==='passGap'&&Number.isFinite(old.width)&&Number.isFinite(v.width)){
     const dw=v.width-old.width
     if(Math.abs(dw)>.01)node.description+=' · 比原稿'+(dw>0?'宽':'窄')+Math.abs(dw).toFixed(2)
     if(v.first&&old.first)node.description+=' · '+(v.first>old.first?'晚':'早')+Math.abs(v.first-old.first).toFixed(1)+' 秒到达'
    }else if(old.goal==='dock')node.description+=' · 峰值速度 '+v.peak.toFixed(2)
    results.push(node);break
   }catch(e){
    if(!['CLIPPED','NO_VARIATION','INSPECT_CONFLICT','LOCK_CONFLICT','CONTACT_RANGE','MOTION_CLEARANCE','PORT_MISMATCH','TRAIT_RANGE'].includes(e.code))throw e
    log.push({lane,error:e.message})
   }
  }
 }
 if(structural&&results.length<2)state.hint='只有 '+results.length+' 种有效连接变化。可保留原稿，或放开一处连接后再试。'
 state.stats={tries,ms:Date.now()-start,extended,limited:over()}
 if(results.length<Math.min(3,r.count??2))state.hint=(state.hint??'')+' 这次有 '+results.length+' 个可辨的方向，未展示重复或不相容的候选。'
 if(!results.length){
  const names=[...spec.topology??[],...spec.motion??[]].map(k=>p.config.traits[k]?.label).filter(Boolean)
  state.hint='可调整的'+(names.join('、')||'安装位')+'已受锁定、选择历史或拆装空间限制。保留原稿，放开其中一项可继续。'
 }
 return results
}

// Transfer only into builders owned by A. An imported donor supplies data and
// observable parts. Its design code and embedded page are never loaded.
export async function combine({p,v,base,state,r,log}){
 check(v.b&&fs.existsSync(path.join(v.b,'model.glb')),'PORT_MISMATCH','需要已构建的第二件作品。')
 const b=await load(v.b,{dataOnly:true})
 const a=p.config.sceneDesign,d=b.config.sceneDesign
 const fail='两件作品没有相容的整身接口。请换一个供体，或明确指定希望借用的局部动作。'
 check(d&&(a.socket&&d.offer||(a.family===d.family||a.transferFamily&&a.transferFamily===d.transferFamily)&&Array.isArray(d.ports)&&Array.isArray(a.ports)),'PORT_MISMATCH',fail)
 const donorView=read(path.join(b.source,'viewer.json'))
 const {scene,animations}=await readGLB(fs.readFileSync(path.join(v.b,'model.glb')))
 const model=animations.find(x=>x.name===b.config.clip)
 check(model&&donorView.sceneTask?.responds&&donorView.sceneTask.goal===base.encounter.result.goal,'PORT_MISMATCH',fail)
 if(a.socket&&d.offer){
  const {graft}=await import('./appendage.mjs')
  const spec=graft(a.socket,b,donorView,scene,parentId(b),Number(!!p.genome.appendage))
  const next={...p.genome,appendage:spec}
  protect(p,r,next)
  const shot=await preview(p,next,{full:true,assembly:true,sceneTest:r.scene??{}})
  const screen=spec.kind==='screen'
  if(r.donorTake){
   const take=r.donorTake
   check(take.schema==='genovate.input/1'&&take.sceneReplay&&take.sceneReplay.events?.length<=4096&&JSON.stringify(take.source)===JSON.stringify(donorView.revisionRef),'TAKE_INVALID','该操作记录不属于所选供体')
   const {describePorts}=await import('./shared/ports.mjs')
   check(JSON.stringify(take.ports)===JSON.stringify(describePorts(donorView)),'TAKE_INVALID','供体端口已经改变')
  }
  const sources=screen?{A:[a.socket.part],B:['filmWing'],joint:['filmWingRail'],links:[{from:spec.from,to:'filmWing',kind:'baffle',scale:spec.scale}],rebound:[{from:spec.channel,to:'cutLight',reverse:spec.reverse}],rejected:[],ancestry:[spec.parent+'→filmWingRail']}: {A:[a.socket.part],B:['senseElbow','senseElbowTip'],joint:['senseElbowRoot'],
   links:[{from:d.offer.part,to:'senseElbow',kind:'touch',scale:spec.scale}],rebound:[{from:'senseElbowTurn',to:'senseElbowTurn',reverse:spec.reverse}],rejected:[],ancestry:[spec.parent+'→senseElbowRoot']}
  const node={...shot,id:'B1',title:screen?'暗房与折叠遮光翼':'承重底盘与折叠触臂',description:screen?'近端挡光，保留通透窗面':'触碰时回撤，落足重新配平',proof:{whole:sources},parents:[parentId(p),parentId(b)],operations:delta(p,next),genome:next,repairs:[]}
  const donor={id:'donor',title:screen?'遮光翼供体':'触臂供体',description:'独立台架',parents:[parentId(b)],genome:b.genome,...observe(scene,model,b.config,b.genome)}
  assign(base);assign(node);state.hint=screen?'转动移入的遮光翼，观察原窗列怎样补偿。':'触臂由 B 提供。把障碍移近，观察 A 的支撑足。'
  return [donor,node]
 }
 const ports=Object.fromEntries(a.ports.map(([role,kind,node,keys,label,extra=[]])=>[role,{kind,node,keys,label,extra}]))
 const next=structuredClone(p.genome),kept=locks(p,r)
 const scale=b.config.span/p.config.span
 check(scale>=.1&&scale<=10,'PORT_MISMATCH',fail+' 当前尺度超出装配范围。')
 const inherited=[],links=[],rebound=[],rejected=[]
 for(const role of ['output','sensor','control']){
  const port=ports[role]
  if(!port)continue
  const match=d.ports.find(x=>x[0]===role&&x[1]===port.kind)
  if(!match||!scene.getObjectByName(match[2])||!base.encounter.result.nodes.includes(port.node)){rejected.push(role);continue}
  const changed=[]
  for(const [i,k] of port.keys.entries()){
   if(kept.has(k)){rejected.push('保留 '+k);continue}
   const donorKey=match[3].includes(k)?k:d.aliases?.[k],from=b.config.traits[donorKey],to=p.config.traits[k]
   if(!from||!to||from.kind!==to.kind||!(from.max>from.min))continue
   const u=(b.genome[donorKey]-from.min)/(from.max-from.min)
   const value=to.min+u*(to.max-to.min)
   const x=to.kind==='integer'?Math.round(value):+value.toFixed(6)
   if(x===next[k])continue
   next[k]=x;changed.push(k)
   rebound.push({from:donorKey,to:k,normalized:u,value:x})
  }
  if(changed.length){
   inherited.push({role,node:port.node,label:port.label,extra:port.extra,changed})
   links.push({from:match[2],to:port.node,kind:port.kind,scale})
  }
 }
 const shape=inherited.find(x=>x.role==='output'),behavior=inherited.find(x=>x.role==='control')
 check(shape&&behavior&&ports.hull,'PORT_MISMATCH',fail+' 需要一个有变化的输出装配和可迁移策略。')
 protect(p,r,next)
 const shot=await preview(p,next,{full:true,assembly:true,sceneTest:r.scene??{}})
 allowed(shot.metrics,r.constraints)
 const after=shot.encounter.result,before=base.encounter.result
 const without=structuredClone(next)
 for(const k of behavior.changed)without[k]=p.genome[k]
 const ablation=await preview(p,without,{sceneTest:r.scene??{},full:false})
 const replays=ablation.encounter.result
 const signal=after.trace.some((f,i)=>f.inputs.some((x,j)=>Math.abs(x-(replays.trace[i]?.inputs[j]??x))>.002))
 check(signal||effectChanged(after,replays),'NO_VARIATION','关闭移植策略后动作没有变化，换一段能触发该策略的操作。')
 const ancestry=after.edges.filter(e=>e.endsWith('→'+shape.node))
 check(after.nodes.includes(ports.hull.node)&&ancestry.length&&after.trace.some((f,i)=>JSON.stringify(f.inputs)!==JSON.stringify(before.trace[i]?.inputs)),'NO_VARIATION','子代缺少承力连接或可见行为差异。')
 check(distance(base.masks,shot.masks)>.001||JSON.stringify(after.edges)!==JSON.stringify(before.edges),'NO_VARIATION','结构没有可见变化。')
 for(const x of inherited)if(x.role==='output'&&ports.output.extra.includes('*'))x.extra=after.nodes.filter(n=>n!==x.node&&n.startsWith(x.node.replace(/\d+$/,'')))
 const sources={counterfactual:{restored:behavior.changed,changed:signal||effectChanged(after,replays)},A:[ports.hull.node,...ports.hull.extra],B:inherited.filter(x=>x!==behavior).flatMap(x=>[x.node,...x.extra]),joint:[behavior.node],links,rebound,rejected,ancestry}
 const donor={id:'donor',title:'亲本 B',description:'供体原作，按自己的展台尺度显示',parents:[parentId(b)],genome:b.genome,...observe(scene,model,b.config,b.genome)}
 const node={id:'B1',genome:next,title:'保留'+ports.hull.label+'，重建'+shape.label,description:'沿用 B 的'+behavior.label,proof:{whole:sources},parents:[parentId(p),parentId(b)],repairs:[],operations:delta(p,next),...shot}
 assign(base);assign(node)
 base.title='亲本 A';base.description=explain(base.metrics.scene)
 state.hint='在同一任务里对照 A 和子代。B 只展示原作。选择后可在「更多」中查看来源。'
 log.push({sources})
 return [donor,node]
}

