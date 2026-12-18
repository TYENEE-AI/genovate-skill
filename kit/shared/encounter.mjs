// The viewer, recorded takes and candidate trials run the same fixed-step task.
// +Y is up. Geometry stays in author units. Only the outer carrier moves.
import {Vector3 as V,Matrix4 as M,Quaternion as Q,Box3,Ray} from 'three'
import {inputAtPose,driveInput,drivePose,phaseMatch,tau} from './drive.mjs'
import {sampleExchange,commitExchange} from './exchange.mjs'
import {traceSpec,startTrace,advanceTrace,imprint} from './trace-field.mjs'
import {checkRelay,relay,contact} from './relay.mjs'
import {stroke} from './transmission.mjs'
import {incident} from './light-surface.mjs'
import {advanceSupport,supportResult} from './support-task.mjs'
import {fieldAt,measureWind,protectWind} from './field.mjs'
import {bindOperation} from './operation.mjs'
export const dt=1/60
const clip=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
const towards=(x,y,lag)=>x+(y-x)*(1-Math.exp(-dt/lag))
const v=a=>new V().fromArray(a),zero=[0,0,0],Y=new V(0,1,0)
const entries=Object.entries
const vector=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite)
const demand=(ok,msg)=>{if(!ok)throw Object.assign(Error('场景 · '+msg),{code:'SCENE_INVALID',exit:4})}
const valid=id=>typeof id==='string'&&/^[a-zA-Z][\w-]{0,75}$/.test(id)&&!(id in Object.prototype)
const refs=t=>[...t.sensors,...t.fins,...t.shades,...(t.envelope??[])]
// Only keep the ancestor paths of working surfaces, never serialize the mesh tree.
export function bindTask(ctx,viewer,raw,duration){
 const t=structuredClone(raw),rig=viewer.behavior?.drive
 if(viewer.presentation)t.presentation={...viewer.presentation,...t.presentation}
 t.sensors??=[];t.fins??=[];t.shades??=[];t.control??={};t.objects??=[]
 const objects=new Set(),nodes=new Map(),inputs=new Set(rig?.inputs.map(x=>x.id))
 traceSpec(t,inputs)
 for(const o of t.objects){
  demand(valid(o.id)&&!objects.has(o.id)&&vector(o.center),'对象须有唯一名称和位置')
  demand(o.size?vector(o.size)&&o.size.every(x=>x>0):o.radius>0,'缺少有效尺寸 '+o.id)
  if(o.dragAxis)demand(vector(o.dragAxis)&&Math.abs(v(o.dragAxis).length()-1)<.001&&o.range?.length===2&&o.range.every(Number.isFinite)&&o.range[0]<=0&&o.range[1]>=0,'需要单位拖动轴与相对行程 '+o.id)
  objects.add(o.id)
 }
 checkRelay(t,inputs,objects)
 function bind(o){
  if(!o||o===ctx.root)return -1
  if(nodes.has(o))return nodes.get(o).i
  const parent=bind(o.parent),i=nodes.size
  nodes.set(o,{parent,i,node:o.name,p:o.position.toArray(),q:o.quaternion.toArray(),scale:o.scale.toArray()})
  return i
 }
 if(t.terrain){
  const a=t.terrain
  demand(t.goal==='carry'&&rig.mechanisms.some(m=>m.type==='carrier'&&m.terrainPose)&&Number.isFinite(t.floor)&&Number.isFinite(a.start)&&a.run>0&&Number.isFinite(a.rise)&&Number.isFinite(a.bank??0)&&(!a.travel||vector(a.travel)),'坡面需要支持调平的承载机构和有限的高度与行程')
 }
 if(t.surfaces?.length){
  const face=t.surfaces.find(x=>x.role==='receiver'),f=t.irradiance
  demand(f&&objects.has(f.source)&&inputs.has(f.shutters)&&f.radius>0&&vector(f.direction)&&f.direction[1]>0,'缺少有效光源、方向或控制')
  demand(face?.object===t.target&&Number.isInteger(face.samples)&&face.samples>0&&face.samples<=128&&
   (face.offsets?face.offsets.length===face.samples&&face.offsets.every(vector):face.radius>0&&Number.isFinite(face.height)),'接收面缺少位置或采样点')
  for(const a of t.surfaces.filter(a=>a.role==='occluder')){
   const o=ctx.root.getObjectByName(a.node)
   demand(o&&a.pieces?.length&&a.pieces.every(({points,index})=>points?.length>=9&&points.length%3===0&&points.every(Number.isFinite)&&index?.length>=3&&index.length%3===0&&index.every(i=>Number.isInteger(i)&&i>=0&&i<points.length/3)),'遮挡面缺失或索引无效 '+a.node)
   a.index=bind(o)
  }
 }
 if(t.field)checkField(t,t.field)
 const gaps=[]
 for(const a of refs(t)){
  const o=ctx.parts.get(a.node)
  if(!o)gaps.push(a.node)
  else a.index=bind(o)
  if(a.input&&!inputs.has(a.input))gaps.push(a.input)
 }
 for(const name of ['scan','trim','roll','shaft','brake','throttle','rudder','lateral'])if(t.control[name]&&!inputs.has(t.control[name]))gaps.push(t.control[name])
 for(const a of t.fins)if(a.flex&&!inputs.has(a.flex))gaps.push(a.flex)
 if(t.target&&!objects.has(t.target))gaps.push(t.target)
 if(!rig)gaps.push('drive')
 if(t.goal==='passGap'&&(!t.fins.length||!t.sensors.length))gaps.push('fins/sensors')
 if(t.goal==='shade'&&!t.shades.length)gaps.push('shades')
 if(t.goal==='carry'&&!t.bench&&!rig?.mechanisms.some(m=>m.type==='carrier'&&m.legs.length>=4))gaps.push('carrier')
 if(!['carry','passGap','shade','dock','shelter','exposure'].includes(t.goal))gaps.push('goal')
 if(!objects.has(t.target))gaps.push('target')
 if(t.sequence){
  const {travel,clear,catch:bolt}=t.sequence
  demand([travel,clear,bolt].every(k=>inputs.has(k)&&t.responses?.some(r=>r.input===k))&&new Set([travel,clear,bolt]).size===3,'顺序机构需要三个独立响应输入')
 }
 if(t.responses){
  demand(Array.isArray(t.responses)&&t.responses.length<=16&&!['carry'].includes(t.goal),'联动仅用于有独立驱动的任务')
  for(const a of t.responses){
   demand(inputs.has(a.input)&&objects.has(a.object)&&(!a.other||objects.has(a.other))&&
    (a.other||[0,1,2].includes(a.axis))&&Number.isFinite(a.lag)&&a.lag>=.02&&
    a.curve?.length>=2&&a.curve.length<=16&&a.curve.every(([x,y],i)=>Number.isFinite(x)&&Number.isFinite(y)&&y>=0&&y<=1&&(!i||x>a.curve[i-1][0])),'联动需要对象、通道、响应时间和递增采样点')
  }
 }
 if(t.exchange){
  const a=t.exchange
  demand(t.goal==='exposure'&&a.probes?.length>0&&a.probes.length<=16&&[a.axis,a.stroke].every(k=>[0,1,2].includes(k))&&a.life>0&&a.radius>0,'局部流场需要采样点、作用方向和作用范围')
  for(const p of a.probes){
   const node=ctx.root.getObjectByName(p.node)
   demand(node&&inputs.has(p.channel)&&vector(p.at)&&Number.isFinite(p.response)&&Number.isFinite(p.emit??0)&&(p.pair==null||a.probes[p.pair]),'检查流场采样点与驱动通道')
   p.index=bind(node)
  }
 }
 bindOperation(t,demand)
 if(t.basin){
  const a=t.basin
  demand(rig?.inputs.some(x=>x.id===a.level)&&(!a.center||vector(a.center))&&(a.span??16)>0&&Number.isFinite(a.depth??0),'水位需绑定实际行程')
 }
 t.binding=[...nodes.values()];t.duration=duration;t.clip=viewer.defaultClip
 t.gaps=[...new Set(gaps)];t.responds=!gaps.length
 t.adapts=t.responds&&!!t.traits?.length&&t.traits.every(k=>Number.isFinite(ctx.genome?.[k]))
 viewer.sceneTask=t
 return t
}
export function frames(t,s,pose){
 const root=new M().makeRotationY(s.yaw).setPosition(...s.position),world=[]
 for(const b of t.binding){
  const m=new M().compose(v(pose[b.node+'.position']??b.p),new Q().fromArray(pose[b.node+'.quaternion']??b.q),v(b.scale))
  world.push(m.premultiply(world[b.parent]??root))
 }
 return world
}
const point=(m,p=zero)=>v(p).applyMatrix4(m)
const bounds=(o,p)=>new Box3().setFromCenterAndSize(v(p),v(o.size))
function checkField(t,f){
 demand(f.kind==='flow'&&vector(f.direction)&&Math.abs(v(f.direction).length()-1)<.001&&Number.isFinite(f.strength)&&f.strength>=0&&(!f.falloffFrom||t.objects.some(o=>o.id===f.falloffFrom)),'场量需要单位方向、非负强度及有效来源')
}
export function setScene(t,rig,start={}){
 if(start.flow){demand(vector(start.flow),'流速需要三个分量');t.flow=start.flow;delete t.field}
 if(start.interference!==undefined){
  const a=start.interference
  demand(a===null||[a.phase,a.rate,a.angle].every(Number.isFinite)&&Math.abs(a.angle)<=.5,'感知偏移需要有效相位、频率和幅值')
  t.interference=a
 }
 if(start.sun){demand(vector(start.sun)&&v(start.sun).length()>0&&(!t.irradiance||start.sun[1]>0),'光线需要方向');t.sun=start.sun}
 if(start.field){checkField(t,start.field);t.field=structuredClone(start.field)}
 if(start.world==='cave'&&t.medium==='water'){
  t.world='cave'
  for(const o of t.objects)if(o.shape==='ice'){o.shape='rock';if(o.dragAxis)o.label='岩块'}
  t.hint=t.branch?.role==='anchor'?'压住支桨试探岩壁，松开让它回弹':'拖动岩块，在洞穴侧流中寻找通路'
  if(t.interaction)t.interaction={...t.interaction,hint:t.hint,verb:'探测岩隙',feedback:t.branch?.role==='anchor'?{metric:'energy',label:'回弹储能',anchor:t.branch.node}:t.interaction.feedback}
 }
 const events=(start.events??[]).filter(e=>e.object&&!e.channel&&e.op==='move')
 demand(events.length<=4096&&events.every((e,i)=>Number.isInteger(e.tick)&&e.tick>=0&&e.tick<=3600&&(!i||events[i-1].tick<=e.tick)&&vector(e.position)&&t.objects.some(o=>o.id===e.object&&o.dragAxis)),'场景事件超界或对象不可拖动')
 for(const [id,x] of entries(start.locks??{}))demand(rig?.inputs.some(n=>n.id===id)&&Number.isFinite(x),'锁定关节已不存在 '+id)
 t.start={objects:start.objects,locks:start.locks,events,memory:start.memory}
 return t
}
export function inheritWorld(state,old){
 const cells=old?.cells??old?.trace?.cells
 if(state.trace&&Array.isArray(cells)&&cells.length===state.trace.cells.length&&cells.every(x=>Number.isFinite(x)&&x>=0&&x<=1))state.trace.cells=cells.slice()
 if(Array.isArray(old?.soil)&&old.soil.length<=96&&old.soil.every(p=>p&&[p.x,p.y,p.z,p.strength].every(Number.isFinite)&&p.strength>=0&&p.strength<=1))
  state.soil=old.soil.map(({x,y,z,strength})=>({x,y,z,strength,tick:0}))
}
export function startTask(t,rig){
 const input=rig?inputAtPose(rig,t.clip,0):{}
 const state={tick:0,phase:0,position:[...(t.origin??zero)],velocity:[...(t.velocity??zero)],yaw:0,spin:0,
  objects:Object.fromEntries(t.objects.map(o=>[o.id,o.center.slice()])),input,owned:{},release:{},
  mode:'auto',status:'idle',result:{},loads:[],probes:[],flex:{},fold:0,wait:0,lastTips:[],heat:0}
 for(const o of t.objects)if(o.dragAxis&&t.start?.objects?.[o.id])applyEvent(t,rig,state,{op:'move',object:o.id,position:t.start.objects[o.id],scripted:true})
 for(const [channel,u] of entries(t.start?.locks??{}))if(rig?.inputs.some(n=>n.id===channel))applyEvent(t,rig,state,{op:'set',channel,u})
 startTrace(t,state)
 inheritWorld(state,t.start?.memory)
 return state
}
export function applyEvent(t,rig,s,e){
 if(e.op==='mode'){
  demand(['auto','stop','seek'].includes(e.value),'未知行为')
  if(t.coupling&&e.value==='stop'){
   if(s.coupled)s.velocity=[-(t.coupling.eject??.08),0,0]
   s.coupled=false
  }
  s.mode=e.value;return
 }
 if(e.channel){
  demand(rig.inputs.some(n=>n.id===e.channel),'未知控制 '+e.channel)
  if(e.op==='release'){
   s.dirty=true
   if(e.channel in s.owned){s.release[e.channel]=[s.input[e.channel],0];delete s.owned[e.channel]}
  }else{
   demand(e.op==='set'&&Number.isFinite(e.u),'需要输入值')
   s.input=driveInput(rig,s.input,e.channel,e.u)
   s.dirty=true;s.owned[e.channel]=s.input[e.channel];delete s.release[e.channel]
  }
  return
 }
 const o=t.objects.find(x=>x.id===e.object)
 demand(o?.dragAxis&&['grab','move','release'].includes(e.op),'不可拖动的目标')
 if(e.op==='grab'&&o.id===t.presentation?.guide?.target){
  s.action={id:(s.action?.id??0)+1,object:o.id,at:s.tick,origin:s.objects[o.id].slice(),delta:0}
 }
 if(e.op==='move'){
  demand(vector(e.position),'无效位置')
  const axis=v(o.dragAxis),a=v(o.center),u=clip(v(e.position).sub(a).dot(axis),...o.range)
  if(!e.scripted)s.interrupted=true
  s.objects[o.id]=a.addScaledVector(axis,u).toArray();s.dirty=true
  if(s.action?.object===o.id){
   const m=s.action
   m.delta=a.sub(v(m.origin)).dot(axis)
   m.at=s.tick;delete m.ack
   m.impulse=0
  }
 }
}
function control(rig,s,auto,advance){
 for(const [key,a] of entries(s.release)){
  const periodic=rig.inputs.find(n=>n.id===key).periodic
  const u=clip(a[1]/18),to=periodic?phaseMatch(a[0],auto[key]):auto[key]
  auto=driveInput(rig,auto,key,a[0]+u*u*(3-2*u)*(to-a[0]))
  if(advance&&++a[1]>18)delete s.release[key]
 }
 for(const [key,x] of entries(s.owned))auto=driveInput(rig,auto,key,x)
 return auto
}
function survey(t,s,bones,walls){
 const target=v(s.objects[t.target])
 s.probes=t.sensors.map(a=>{
  const at=point(bones[a.index],a.at),dir=v(a.axis).transformDirection(bones[a.index]),delta=target.clone().sub(at)
  const distance=delta.length(),inView=distance<=(a.limit??100)&&dir.dot(delta.normalize())>=Math.cos(a.fov??1.15)
  const hit=d=>{
   const ray=new Ray(at,d)
   let best=Infinity,id
   for(const [o,box] of walls){
    const p=ray.intersectBox(box,new V())
    if(!p)continue
    const r=box.containsPoint(at)?0:at.distanceTo(p)
    if(r<best){best=r;id=o.id}
   }
   return best<=(a.limit??100)?{distance:best,id,point:ray.at(best,new V()).toArray()}:null
  }
  const edges=[-1,1].map(sign=>hit(dir.clone().applyAxisAngle(Y,sign*.54)))
  const block=hit(dir),visible=inView&&(hit(delta)?.distance??Infinity)>=distance
  return {node:a.node,at:at.toArray(),dir:dir.toArray(),block,edges,visible,bearing:visible?Math.atan2(delta.z,Math.abs(delta.x)):null}
 })
}
function paddle(t,s,auto,rig){
 const c=t.control,seen=s.probes.filter(p=>p.visible),hits=s.probes.filter(p=>p.block)
 const bearing=seen.reduce((a,p)=>a+p.bearing,0)/Math.max(1,seen.length)
 const avoid=hits.reduce((a,p)=>a-Math.sign(s.objects[p.block.id][2]-p.at[2])*clip(1-p.block.distance/(c.range??6)),0)/s.probes.length
 // Lateral echoes give a clearance estimate even with a clear centre ray.
 const echoes=s.probes.flatMap(p=>[...p.edges,p.block]).filter(x=>x&&x.distance<(c.range??6))
 const edges=echoes.map(x=>x.point[2])
 const brake=s.velocity[0]**2/(2*(c.deceleration??1.1))
 const close=hits.some(p=>p.block.distance<(c.range??6)+brake)
 const target=v(s.objects[t.target]),relative=target.clone().sub(v(s.position)),sign=t.forward??1
 const passed=sign*relative.x<=(t.tolerance??.24)&&Math.abs(relative.z)<=(t.objects.find(o=>o.id===t.target).radius??1)
 const cleared=t.objects.filter(o=>o.solid).every(o=>sign*(s.position[0]-s.objects[o.id][0])>(t.tail??1)+o.size[0]/2)
 const slow=s.mode==='stop'||passed
 s.wait=s.contact?24:Math.max(0,s.wait-1)
 s.status=passed?'arrived':s.mode==='stop'?'coast':s.wait?'blocked':close?'probe':s.status==='blocked'||s.status==='probe'?'recover':seen.length?'approach':'patrol'
 s.fold=towards(s.fold,(!cleared&&(close||s.wait||s.inGate))?1:0,.22)
 const left=edges.filter(z=>z<0),right=edges.filter(z=>z>=0)
 const mid=left.length&&right.length?(Math.max(...left)+Math.min(...right))*.5:null
 const course=mid!=null?clip(mid,-.7,.7)-s.position[2]:bearing+avoid*(c.avoid??.42)
 const hold=t.fins.reduce((x,f)=>x+(f.input in s.owned?s.owned[f.input]-.5:0)*f.side,0)
 const corridor=s.corridor
 const route=!cleared&&corridor&&corridor.width<t.hull?.[2]*1.65
 const steering=clip(hold*.45+(route?1.7*(corridor.center-s.position[2])-1.26*s.velocity[2]:course*1.3-.86*s.velocity[2]-.58*s.position[2]),-1,1)
 if(t.debris){
  const d=s.debris??={side:0,strength:0}
  if(s.contact&&s.result.contactPoint){
   d.at=s.result.contactPoint.slice()
   d.side=Math.sign(d.at[2]-s.position[2])||1;d.strength=1
  }else d.strength*=Math.exp(-dt/(t.debris.decay??.7))
  if(d.at)d.local=d.strength*clip(1-v(d.at).distanceTo(v(s.position))/(t.debris.range??6))
 }
 const demandRate=slow?0:route&&!s.wait?(c.hz??.74):(c.hz??.74)*(s.mode==='seek'?1.2:1)*(s.wait?.5:close?.8:1)
 s.rate=towards(s.rate??demandRate,demandRate,slow?.095:.135)
 s.phase+=s.rate*dt
 if(c.shaft)auto[c.shaft]=s.phase
 if(c.scan)auto[c.scan]=clip(.42+.29*Math.sin(s.phase*tau*.5)+.25*avoid-(s.debris?.local??0)*(s.debris?.side??0)*.29)
 if(c.trim)auto[c.trim]=clip(.5+.48*steering-.24*s.spin)
 if(c.roll)auto[c.roll]=clip(.5-.32*steering-.07*s.velocity[2])
 if(slow)for(const id of [c.roll,c.trim,c.scan])if(id)auto[id]=s.input[id]
 const phase=s.owned[c.shaft]??s.phase
 for(const a of t.fins){
  const f=phase-(a.delay??0)-(c.delay??0)
  const pump=c.shaft&&rig.mechanisms.find(m=>m.type==='crank'&&m.input===c.shaft)
  const pulse=pump?clip((pump.r-stroke(pump,f).travel)/(2*(c.nominalStroke??pump.r))):.5-.5*Math.cos(f*tau)
  const near=s.sideGap?.[a.side],tight=near!=null&&near<.22
  const gain=(1-s.fold*(tight?.96:c.fold??.87))*(1-clip(a.side*steering,0,.85))
  const value=slow?towards(s.input[a.input],.14,.26):.025+.95*gain*pulse
  auto[a.input]=towards(s.input[a.input],value,slow?.21:(a.lag??.05))
  if(a.flex)auto[a.flex]=towards(s.input[a.flex],clip(.5+(auto[a.input]-s.input[a.input])*6),a.elasticity??.12)
 }
 const b=t.branch
 if(b?.role==='anchor'){
  const press=!(b.outer in s.owned)&&s.owned[b.input]>.55&&(s.inGate||s.contact)&&s.sideGap?.[b.side]<b.trigger
  const locked=b.outer in s.owned||b.input in s.owned
  if(press&&!slow)s.brace=18
  else if(locked){s.brace=0;s.elastic=0}
  else if(s.contact&&s.wait&&!slow)s.brace=36
  else s.brace=Math.max(0,(s.brace??0)-1)
  const planted=s.brace>0
  auto[b.input]=towards(s.input[b.input],planted?1:auto[b.outer],.09)
  if(planted)auto[b.outer]=towards(s.input[b.outer],.04,.07)
  s.elastic=clip((s.elastic??0)+(planted?.035:-.026))
 }
 s.steering=steering;s.stopped=slow
 s.result={corridor,brake,seen:seen.length,bearing,arrived:passed,visible:seen.map(x=>x.node),thrust:0}
}

function propel(t,s,bones,walls){
 const c=t.control,sign=t.forward??1,p=v(s.position),water=fieldAt(t,s,p),velocity=v(s.velocity)
 const rel=water.clone().sub(velocity),force=rel.clone().multiplyScalar((t.drag??.54)*(.5+rel.length())),torque=new V()
 const tips=[],width=[]
 for(const [i,a] of t.fins.entries()){
  const m=bones[a.index],tip=point(m,a.at),arm=tip.clone().sub(p)
  // World position difference includes the translation and rotation of the carrier.
  const local=s.lastTips[i]?tip.clone().sub(v(s.lastTips[i])).multiplyScalar(1/dt):velocity.clone()
  const normal=v(a.normal??[sign*.76,0,-a.side*.65]).transformDirection(m)
  const flow=fieldAt(t,s,tip)
  const u=clip(flow.clone().sub(local).dot(normal),-5,5)
  const area=a.area*(u>0?1:(a.returnArea??.09))
  const load=normal.multiplyScalar((t.resistance??1.5)*area*u*Math.abs(u))
  force.add(load);torque.add(arm.cross(load))
  tips.push(tip.toArray());width.push([tip,a.radius??.09,a.node]);(s.result.currents??=[]).push(flow.toArray())
  if(a.flexNode){
   const flex=s.flex[a.flexNode]??.5
   s.flex[a.flexNode]=towards(flex,clip(.45+.14*u),a.elasticity??.1)
  }
 }
 for(const a of [...t.sensors,...(t.envelope??[])])width.push([point(bones[a.index],a.at),a.radius??.1,a.node])
 const side=c.trim?(s.input[c.trim]-.5)*2:s.steering
 const steer=s.stopped?0:side*clip(Math.abs(velocity.x)+.65,0,2)*(c.turn??1.6)
 force.z+=steer
 s.lastTips=tips;s.loads=tips
 if(t.branch?.role==='anchor'){
  const planted=s.brace>0
  s.result.role=planted?'anchor':s.elastic>0?'release':'propulsion'
  s.result.energy=s.elastic
  if(planted)force.z-=t.branch.side*.67*s.input[t.branch.input]*(t.branch.lever??1)
  else if(!s.stopped)force.x+=sign*.83*s.elastic
 }
 s.result.thrust=force.x*sign
 s.spin=clip(s.spin+dt*(torque.y/(t.inertia??16)-sign*steer*.27-s.spin*3-s.yaw*4),-.55,.55)
 const nextYaw=clip(s.yaw+dt*s.spin,-.44,.44)
 velocity.addScaledVector(force,dt/(t.mass??1.7)).clampLength(0,t.maxSpeed??2)
 velocity.y+=dt*(-p.y*(t.buoyancy??1.6)-velocity.y*1.5)
 if(s.stopped)velocity.multiplyScalar(Math.exp(-dt*1.35))
 const delta=velocity.clone().multiplyScalar(dt)
 const hull=new Box3().setFromCenterAndSize(p,v(t.hull??[1,1,1]))
 let plus='hull',minus='hull'
 for(const [x,r,id] of width){
  const offset=x.clone().sub(p).applyAxisAngle(Y,nextYaw-s.yaw).add(p)
  if(offset.z+r>hull.max.z)plus=id
  if(offset.z-r<hull.min.z)minus=id
  hull.expandByPoint(offset.clone().addScalar(r)).expandByPoint(offset.clone().addScalar(-r))
 }
 s.result.width=hull.max.z-hull.min.z
 s.result.extents=[hull.min.z,hull.max.z]
 const proposed=hull.clone().translate(delta)
 s.inGate=false;s.contact=null
 let gap=null
 s.sideGap={}
 for(const [o,b] of walls){
  if(Math.max(b.min.x-hull.max.x,hull.min.x-b.max.x)>(c.range??6))continue
  const side=s.objects[o.id][2]>=p.z?1:-1
  s.sideGap[side]=Math.min(s.sideGap[side]??Infinity,side===1?b.min.z-hull.max.z:hull.min.z-b.max.z)
 }
 const left=s.sideGap[-1],right=s.sideGap[1]
 s.corridor=Number.isFinite(left+right)?{width:left+right+s.result.width,center:(hull.min.z-left+hull.max.z+right)/2}:null
 if(s.corridor&&s.corridor.width<t.hull?.[2])s.result.impassable={width:s.corridor.width,required:t.hull[2]}
 for(const [o,b] of walls){
  if(proposed.max.x<b.min.x||proposed.min.x>b.max.x||proposed.min.y>b.max.y||proposed.max.y<b.min.y)continue
  const d=Math.max(b.min.z-proposed.max.z,proposed.min.z-b.max.z)
  gap=gap==null?d:Math.min(gap,d);s.inGate=true
  if(d>=0)continue
  s.contact=o.id
  s.result.contactPart=b.min.z-proposed.max.z>=proposed.min.z-b.max.z?plus:minus
  s.result.cause='width'
  s.result.foldAtLimit=s.fold>.94
  s.result.wall=o.id
  const contact=width.find(x=>x[2]===s.result.contactPart)?.[0]??p
  s.result.contactPoint=b.clampPoint(contact,new V()).toArray()
  s.firstContact??={tick:s.tick+1,object:o.id,part:s.result.contactPart,point:s.result.contactPoint,clearance:d}
  // Never push through a blocked entrance. A wall moved onto the body forces withdrawal.
  const origin=t.origin?.[0]??0
  const edge=sign>0?b.min.x-hull.max.x:b.max.x-hull.min.x
  delta.x=sign*clip(edge*sign,-1.2*dt,0)
  if((p.x+delta.x-origin)*sign<0)delta.x=origin-p.x
  if(s.fold>.94&&!s.stopped)delta.x=sign*Math.max(-Math.abs(p.x-origin),Math.min(sign*delta.x,-.34*dt))
  velocity.x=delta.x/dt
  if((b.getCenter(new V()).z-p.z)*delta.z>0){delta.z=0;velocity.z=0}
  s.status='blocked';s.result.arrived=false
 }
 if(s.firstContact)s.result.firstContact=s.firstContact
 s.result.clearance=gap;s.position=p.add(delta).toArray()
 s.velocity=velocity.toArray();s.yaw=s.contact?s.yaw:nextYaw
 s.result.advance=sign*(s.position[0]-(t.origin?.[0]??0))
}
// Cast rays against the same moving boxes used for drawing. Local rays allow
// a passive overhang and tilted louvers to share the visibility test.
function exposure(t,s,bones){
 const item=t.objects.find(o=>o.id===t.target),light=s.objects[t.light],n=item.grid??[5,3],samples=[]
 const solids=t.objects.filter(o=>o.solid).map(o=>({id:o.id,box:bounds(o,s.objects[o.id])}))
 for(const a of t.shades){
  const matrix=bones[a.index]
  solids.push({id:a.node,box:bounds(a,a.at??zero),inverse:matrix.clone().invert(),matrix})
 }
 const toSun=light?v(light):null
 for(let i=0;i<n[0];i++)for(let j=0;j<n[1];j++){
  const origin=v(s.objects[item.id]).add(new V(((i+.5)/n[0]-.5)*item.size[0],item.size[1]/2+.003,((j+.5)/n[1]-.5)*item.size[2]))
  const dir=toSun?toSun.clone().sub(origin):v(t.sun??[1,.55,.15]),max=toSun?dir.length():Infinity
  const ray=new Ray(origin,dir.normalize())
  let blocker=null,near=max
  for(const o of solids){
   const p=(o.inverse?ray.clone().applyMatrix4(o.inverse):ray).intersectBox(o.box,new V())
   if(!p)continue
   if(o.matrix)p.applyMatrix4(o.matrix)
   const d=p.distanceTo(origin)
   if(d<near){near=d;blocker=o.id}
  }
  samples.push({point:origin.toArray(),blocker})
 }
 return {samples,sun:samples.filter(x=>!x.blocker).length}
}
function shade(t,s,rig,auto){
 const keys=[...new Set(t.shades.map(x=>x.input).filter(Boolean))]
 const open=k=>t.shades.find(x=>x.input===k)?.reverse?1:0
 const drive=(k,u)=>open(k)?1-u:u
 if(!s.next||s.tick%8===0||s.dirty){
  s.dirty=false
  const attempt={...auto,...Object.fromEntries(keys.map(k=>[k,s.owned[k]??open(k)]))}
  const test=()=>exposure(t,s,frames(t,s,drivePose(rig,attempt))).sun
  let left=test()
  // Greedy marginal coverage. Prefer fewer active groups and smaller rotations on ties.
  for(let i=0;i<keys.length&&left;i++){
   let best={cost:left}
   for(const k of keys){
    if(attempt[k]!==open(k)||k in s.owned)continue
    for(const x of t.control.angles??[.38,.72,1]){
     attempt[k]=drive(k,x)
     const sun=test(),cost=sun+x*(t.control.viewCost??.18)
     if(cost<best.cost)best={k,x,cost,sun}
    }
    attempt[k]=open(k)
   }
   if(!best.k)break
   attempt[best.k]=drive(best.k,best.x);left=best.sun
  }
  s.next=Object.fromEntries(keys.map(k=>[k,attempt[k]]))
 }
 for(const k of keys)auto[k]=towards(s.input[k],s.mode==='stop'?open(k):s.next[k],t.control.lag??.18)
}
function dock(t,s,auto){
 const target=v(s.objects[t.target]),p=v(s.position),velocity=v(s.velocity)
 const c=t.control,load=t.load?v(s.objects[t.load]):new V(),mass=(t.mass??1)+(t.payload??0)
 const bias=load.z*(t.payload??0)/mass
 const error=target.clone().sub(p)
 const impulse=s.mode==='stop'?0:clip(error.x*(c.gain??.8)-velocity.x*(c.brakeGain??1.65),-1,1)
 const trim=s.mode==='stop'?0:clip(-s.yaw*2-s.spin*1.2+(c.balance??0)*bias+(c.feedForward??0)*(bias-(t.mount??0))*impulse*(t.power??1)/(t.torque??1),-1,1)
 if(c.throttle)auto[c.throttle]=.5+.5*impulse
 if(c.rudder)auto[c.rudder]=.5+.5*trim
 if(c.lateral){
  const sidestep=(error.z*.96-velocity.z*2.22)*mass+Math.sin(s.yaw)*impulse*(t.power??1)
  auto[c.lateral]=s.mode==='stop'?.5:.5+.5*clip(sidestep/(t.sidePower??1),-1,1)
 }
}
function drift(t,s){
 const c=t.control,p=v(s.position),velocity=v(s.velocity),target=v(s.objects[t.target]),load=t.load?v(s.objects[t.load]):new V()
 const mass=(t.mass??1)+(t.payload??0),offset=load.z*(t.payload??0)/mass
 const thrust=c.throttle?(2*s.input[c.throttle]-1)*(t.power??1):0
 const trim=c.rudder?(2*s.input[c.rudder]-1)*(t.torque??1):0
 const arm=(t.mount??0)-offset
 s.spin+=dt*(arm*thrust+trim)/((t.inertia??1)+(t.payload??0)*load.z**2)
 s.yaw+=dt*s.spin
 const lateral=c.lateral?(2*s.input[c.lateral]-1)*(t.sidePower??1):0
 velocity.addScaledVector(new V(thrust,0,lateral).applyAxisAngle(Y,s.yaw),dt/mass)
 s.position=p.addScaledVector(velocity,dt).toArray();s.velocity=velocity.toArray()
 const error=p.clone().add(v(t.probe??zero).applyAxisAngle(Y,s.yaw)).distanceTo(target)
 s.result={error,offset,arm,trim,thrust,lateral,arrived:error<(t.tolerance??.15)&&velocity.length()<.12}
 if(t.coupling){
  if(!s.coupled&&s.mode!=='stop'&&s.result.arrived&&Math.abs(s.yaw)<(t.coupling.angle??.08)&&Math.abs(s.spin)<.08)s.coupled=true
  if(s.coupled){
   s.position=target.sub(v(t.probe??zero)).toArray();s.velocity=[0,0,0];s.spin=s.yaw=0
   Object.assign(s.result,{arrived:true,error:0,thrust:0,trim:0,lateral:0})
  }else s.result.arrived=false
  s.result.attached=!!s.coupled
 }
 s.status=s.result.arrived?'arrived':!thrust?'coast':velocity.x*thrust<0?'brake':'approach'
}
export function stepTask(t,rig,s,advance=true){
 if(!t.responds)return s
 if(advance&&t.start?.events?.length&&!s.interrupted){
  s.eventIndex??=0
  while(t.start.events[s.eventIndex]?.tick<=s.tick)applyEvent(t,rig,s,{...t.start.events[s.eventIndex++],scripted:true})
 }
 if(t.bench&&t.goal==='carry'&&t.branch){
  const b=t.branch
  const end=point(frames(t,s,taskPose(t,rig,s))[b.index],b.at)
  const o=t.objects.find(o=>o.id===t.target)
  const distance=bounds(o,s.objects[o.id]).distanceToPoint(end)-b.radius
  if(advance){
   s.withdraw=distance<=b.trigger?38:Math.max(0,(s.withdraw??0)-1)
   s.input=control(rig,s,{...s.input,[b.input]:towards(s.input[b.input],s.withdraw?1:0,.12)},true)
   s.tick++
  }
  s.status=s.withdraw?'recover':'idle';s.result={sensed:distance,withdraw:s.withdraw}
  return s
 }
 const carrier=t.goal==='carry'&&rig.mechanisms.find(m=>m.type==='carrier')
 if(carrier){
  if(advance){
   const before=structuredClone(s),u={...s.input}
   try{
    const b=t.branch
    if(b?.role==='touch'){
     const old=frames(t,s,taskPose(t,rig,s))
     const end=point(old[b.index],b.at)
     const distance=Math.min(...t.objects.filter(o=>o.solid).map(o=>bounds(o,s.objects[o.id]).distanceToPoint(end)-b.radius))
     s.sense=distance
     const trigger=distance<=b.trigger&&!(b.input in s.owned)
     if(trigger&&!s.latch){s.withdraw=38;s.latch=true;(s.walker??{}).replant=true}
     if(distance>b.trigger+.17)s.latch=false
     s.withdraw=Math.max(0,(s.withdraw??0)-1)
     u[b.input]=towards(s.input[b.input],s.withdraw?1:0,.12)
    }
    advanceSupport(t,carrier,s,u,s.result.illumination)
    advanceTrace(t,s,u)
    if(s.withdraw)u.lean-=.085*u[b.input]
    s.input=control(rig,s,u,true)
    supportResult(t,carrier,s)
    if(b)Object.assign(s.result,{sensed:s.sense,withdraw:s.withdraw})
   }catch(e){
    if(e.code!=='CONTACT_RANGE'&&!e.message.startsWith('支撑不足'))throw e
    Object.assign(s,before,{status:'blocked',result:{...before.result,cause:'reach',reason:e.message,foot:e.foot??e.details?.target}})
   }
   s.tick++
  }
  if(t.surfaces?.length){
   const result=incident(t,s,frames(t,s,taskPose(t,rig,s)))
   s.samples=result.points
   s.result.illumination=result.light
   s.result.unshaded=result.unshaded
   s.result.shadowed=result.points.filter(x=>x.blocker).length
  }
  imprint(t,s,advance)
  return s
 }
 const wall=t.objects.filter(o=>o.solid).map(o=>[o,bounds(o,s.objects[o.id])])
 const auto=inputAtPose(rig,t.clip,(s.tick*dt/t.duration)%1)
 if(advance){
  if(t.goal==='passGap'){
   survey(t,s,frames(t,s,drivePose(rig,s.input)),wall)
   paddle(t,s,auto,rig)
  }else if(t.goal==='shade')shade(t,s,rig,auto)
  else if(t.goal==='dock')dock(t,s,auto)
  else{
   const v=s.objects[t.target][t.control.axis??2],wind=t.goal==='shelter'
   const effect=clip((v-(t.control.start??0))/(t.control.extent??1))
   s.heat=towards(s.heat,effect,wind?.13:1.6)
   s.drift=((s.drift??0)+dt*(.016+.45*s.heat))%1
   for(const a of t.shades)auto[a.input]=towards(s.input[a.input],(a.bias??0)+s.heat*(a.gain??1),a.elasticity??.24)
   if(wind&&t.wake){
    const {from,to}=t.wake
    s.deflection=towards(s.deflection??0,s.heat*(s.input[from]-.5)*(t.wake.gain??.42),.22)
    auto[to]=clip(auto[to]+dt*s.deflection)
   }
   if(wind)protectWind(t,s,auto)
  }
  const intents={}
  for(const a of t.responses??[]){
   if(a.enabled===false)continue
   const x=a.other?v(s.objects[a.object]).distanceTo(v(s.objects[a.other])):s.objects[a.object][a.axis]
   const i=a.curve.findIndex(([pos])=>pos>=x),[x0,y0]=a.curve[i<=0?i:i-1]??a.curve.at(-1)
   const [x1,y1]=a.curve[i]??[x0,y0]
   const goal=i>0?y0+(x-x0)/(x1-x0)*(y1-y0):y0
   intents[a.input]=goal
   auto[a.input]=towards(s.input[a.input],s.mode==='stop'?s.input[a.input]:goal,a.lag)
  }
  relay(t,s,auto)
  advanceTrace(t,s,auto)
  if(t.exchange)sampleExchange(t,s,frames(t,s,taskPose(t,rig,s)),auto)
  if(t.sequence&&s.mode!=='stop'){
   const {travel:x,clear:f,catch:b,speed=.49}=t.sequence
   const dx=intents[x]-s.input[x],done=Math.abs(dx)<.002
   const blocked=s.input[b]>.035||s.input[f]<.32
   if(!done){
    auto[b]=towards(s.input[b],0,.11)
    auto[f]=Math.max(auto[f],towards(s.input[f],.62,.19))
   }
   const rate=clip((auto[x]-s.input[x])/dt,-speed,speed)
   s.travelSpeed=blocked?0:towards(s.travelSpeed??0,rate,.084)
   auto[x]=clip(s.input[x]+dt*s.travelSpeed)
   s.waiting=!done&&blocked?(s.input[b]>.035?'unlock':'clear'):null
  }
  s.input=control(rig,s,auto,true)
 }
 const bones=frames(t,s,taskPose(t,rig,s))
 if(t.goal==='passGap'){
  if(advance)propel(t,s,bones,wall)
  else if(s.result.width==null){
   const q=structuredClone(s);propel(t,q,bones,wall)
   s.result={width:q.result.width,clearance:q.result.clearance,advance:(t.forward??1)*(s.position[0]-(t.origin?.[0]??0))}
  }
  survey(t,s,frames(t,s,drivePose(rig,s.input)),wall)
 }else if(t.goal==='shade'){
  const {samples,sun}=exposure(t,s,bones)
  s.samples=samples;s.result={sun,moving:Object.entries(s.next??{}).filter(([k,x])=>Math.abs(x-(t.shades.find(a=>a.input===k)?.reverse?1:0))>.01).length}
  s.status=sun?'sun':'shaded'
 }else if(t.goal==='dock'){if(advance)drift(t,s);else if(!s.result.error)s.result.error=v(s.position).add(v(t.probe??zero).applyAxisAngle(Y,s.yaw)).distanceTo(v(s.objects[t.target]))}
 else{
  if(t.goal==='shelter')s.result=measureWind(t,s,bones)
  else{
  const area=t.shades.reduce((sum,a)=>sum+(a.area??1)*Math.abs(v(a.normal??[0,0,1]).transformDirection(bones[a.index]).z),0)
  s.result={area,exposure:area*s.heat,slipping:area*s.heat>(t.grip??Infinity)}
  }
  s.status=s.result.slipping?'blocked':s.heat>.3?'probe':'idle'
 }
 if(t.sequence){
  s.result.waiting=s.waiting;s.result.locked=s.input[t.sequence.catch]>.95
  if(s.waiting)s.status='blocked'
  else if(s.result.locked)s.status='arrived'
 }
 commitExchange(t,s,bones,advance)
 imprint(t,s,advance)
 contact(t,s,advance)
 if(t.responses?.length)s.result.response=s.input[t.interaction?.feedback?.input??t.responses[0].input]
 else if(t.relays?.length)s.result.response=s.input[t.relays.at(-1).channel]
 if(advance&&t.plot&&s.tick%2===0){
  const {input}=t.plot,m=rig.mechanisms.find(m=>m.input===input&&m.type==='crank')
  const value=m?.pinions?.length?Math.sin(stroke(m,s.input[input]).travel/m.pinions[0].radius):2*s.input[input]-1
  if(Number.isFinite(value)){
   const strip=s.strip??=[]
   strip.unshift(clip(value,-1,1));if(strip.length>120)strip.pop()
  }
 }
 if(advance)s.tick++
 return s
}
export function taskPose(t,rig,s){
 const pose=drivePose(rig,s.input)
 for(const [node,u] of entries(s.flex)){
  const m=rig.mechanisms.find(m=>m.type==='hinge'&&m.node===node)
  if(m)pose[node+'.quaternion']=new Q().setFromAxisAngle(v(m.axis).normalize(),m.min+(m.max-m.min)*u).toArray()
 }
 return pose
}
export function runTask(t,rig,{initial,events=[],ticks=480,trace}={}){
 const s=initial?structuredClone(initial):startTask(t,rig)
 let j=0
 for(let i=0;i<ticks;i++){
  while(j<events.length&&events[j].tick===i)applyEvent(t,rig,s,events[j++])
  stepTask(t,rig,s);trace?.(s,i)
 }
 return s
}

