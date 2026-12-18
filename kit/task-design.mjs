// Task-aware candidates use a common target in world space and the same
// constrained solver as the live handle. Only a participating rig can opt in.
import {read,delta,allowed} from './studio.mjs'
import {verifyLocks} from './evolve.mjs'
import {preview} from './concept.mjs'
import {requireThat as check} from './scene.mjs'
import {carrierInput,toControls,solveCarrier} from './shared/carrier.mjs'
import {swimmerPose,swimInput} from './shared/swim.mjs'
import {Quaternion} from 'three'
import {waveAt} from './shared/swim.mjs'
import {resampleEvents} from './transfer.mjs'
import path from 'node:path'
export const taskView={clip:'Haul',phases:[.01,.084,.16,.22,.3,.395,.45,.493,.55,.69,.845,.98],track:'toolR',view:'side'}
export function taskRig(p,type){
 const file=path.join(p.source,'viewer.json')
 const rig=read(file).behavior?.drive?.mechanisms.find(m=>m.type===type)
 check(rig,'PORT_MISMATCH','没有匹配的感知与驱动角色。可先保留本体。')
 return rig
}
export function attempt(m,target){
 const input=carrierInput(m,'Haul',.55)
 const r=solveCarrier(m,{...input,...toControls(m,target)})
 return {target,actual:r.right.actual,margin:r.margin,error:Math.hypot(...r.right.actual.map((x,i)=>x-target[i])),slide:r.rail}
}
export async function taskCandidates({p,r,state,log,base}){
 const m=taskRig(p,'carrier')
 const target=r.target??p.lineage?.goal?.target??[m.shoulder,-1.36,m.front-1.7]
 check(Array.isArray(target)&&target.length===3&&target.every(Number.isFinite),'USAGE','请给出目标位置')
 const before=attempt(m,target)
 const hold=r.task==='settle'
 check(['underbody','settle','feed'].includes(r.task),'USAGE','未知作业任务')
 if(hold)check(m.response,'PORT_MISMATCH','请先选择一套感知反应')
 const goal=state.request.goal={target,before,task:r.task}
 state.hint='同一落点试抓，拖动进度对比。'+(hold?'看夹紧至起升间的停顿。':'比较支点、传动方式和实际到达位置。')
 base.description='原稿误差 '+before.error.toFixed(3)+' 模型单位'
 const designs=hold?[.078,.091,.106].map((wait,i)=>[{response:{...m.response,hold:wait,observe:m.response.observe+.003*(i+1)}},'接触后停留 '+(12*wait).toFixed(2)+' 秒','停稳越久，剩余起升时间越短']):
 [['rail','双轨移动肩座','占用外侧整条走廊'],['telescope','三级伸缩臂座','多两处滑动接合'],['screw','螺旋进给座','需要为后置电机留空']].map(([mount,title,risk],i)=>[{mount,slide:Math.min(3.65,Math.max(1.5,m.front-target[2]+[1.44,1.29,1.57][i]))},title,risk])
 const result=[]
 if(!hold&&(r.preserve?.includes('stations')||r.locks?.some(x=>x.path==='stations'))){
  try{verifyLocks(p,r,{...p.genome,stations:p.genome.stations-1})}
  catch(e){log.push({rejected:'改用一对前足承托夹具',code:e.code})}
 }
 for(const [j,[patch,title,risk]] of designs.entries()){
  const genome={...p.genome,...patch},changes=delta(p,genome)
  if(!changes.length)continue
  verifyLocks(p,r,genome)
  const proof={task:attempt({...m,...patch},target),before,goal}
  if(proof.task.error>.035||proof.task.margin<.06){log.push({title,rejected:proof.task});continue}
  if(hold&&patch.response.observe>.168)continue
  const shot=await preview(p,genome,{full:true,plan:taskView})
  allowed(shot.metrics,r.constraints)
  result.push({id:'T'+(j+1),genome,title,risk,description:'十足支撑下，目标误差 '+proof.task.error.toFixed(3)+'，支撑余量 '+proof.task.margin.toFixed(2),operations:changes,proof,...shot})
 }
 check(result.length,'MOTION_UNREACHABLE','所有臂座均无法安全到达，请保留原稿或将目标向外移动。')
 return result
}
export function inheritResponse(p,b,model,genome,op,proof){
 const src=taskRig(b,'swimmer'),dst=taskRig(p,'carrier')
 const clip=model.animations.find(a=>a.name===b.config.clip)
 const sensor=src.feelers?.[0]?.[0],actuator=src.fins?.[0]?.root
 check(sensor&&actuator&&clip&&dst.sensor&&dst.arms?.some(a=>a.side>0)&&dst.legs?.length>=3&&
  (!op.sourceRole||op.sourceRole==='sensor')&&(!op.targetRole||op.targetRole==='actuator'),'PORT_MISMATCH','需要感知端、主动端及稳定支撑')
 const tracks=[sensor,actuator].map(id=>clip.tracks.find(t=>t.name===id+'.quaternion'))
 check(tracks.every(Boolean),'PORT_MISMATCH','供体 GLB 缺少对应动作')
 const samples=[],times=tracks[0].times
 for(let i=0;i<times.length;i++){
  const u=times[i]/clip.duration,s=swimInput(src,u,clip.name)
  const expected={}
  swimmerPose(src,{...s,[src.input]:.5},(id,k,v)=>{if(k==='quaternion')expected[id]=v})
  for(const [j,t] of tracks.entries()){
   const id=j?actuator:sensor
   check(Math.abs(t.times[i]-times[i])<.00001&&new Quaternion().fromArray(t.values,i*4).normalize().angleTo(new Quaternion().fromArray(expected[id]))<.001,'PORT_MISMATCH','供体动作和功能声明不一致')
  }
  samples.push([u,s.sensor,s.thrust])
 }
 const first=(col,f)=>samples.find(row=>row[col]>=f)?.[0]
 const timing=[first(1,.04),first(1,.95),first(2,.1),first(2,.95),samples.find(row=>row[0]>.61&&row[2]<.05)?.[0]]
 check(timing.every(Number.isFinite)&&timing.every((v,i)=>!i||v>timing[i-1]),'PORT_MISMATCH','供体缺少先感知后响应或恢复阶段')
 const [start,look,onset,peak]=timing
 const response={observe:.102+onset-start,hold:.021+(peak-onset)*.43}
 check(response.observe<.168&&response.hold>.03&&response.hold<.106,'MOTION_UNREACHABLE','受体没有足够动作时间')
 check(JSON.stringify(response)!==JSON.stringify(genome.response),'NO_VARIATION','已具有该反应')
 genome.response=response
 proof.response={clip:clip.name,timing,source:b.brief.id,revision:b.brief.revision,map:[[sensor,dst.sensor],[actuator,dst.arms.find(a=>a.side>0).tool]],supports:dst.legs.map(l=>l.pad),response}
 return '借用先探知、再伸出、停稳后返回的反应'
}
export function bindWave(p,b,model,view,g,op,proof){
 const kind=op.from,scope=p.config.signal
 const n=g[scope?.count]
 check(Number.isInteger(n)&&n>1&&scope.accept===kind,'PORT_MISMATCH','找不到可接收这一传播方式的开口或中继阵列')
 let source,travel
 if(kind==='wave'){
  const m=taskRig(b,'swimmer')
  const chain=m.fins.filter(f=>f.side>0).sort((a,b)=>a.arc-b.arc)
  check(chain.length>1&&chain.every(f=>model.scene.getObjectByName(f.tip)&&model.animations.some(c=>c.tracks.some(t=>t.name===f.root+'.quaternion'))),'PORT_MISMATCH','缺少完整的鳍根与鳍尖')
  const onset=f=>{
   const e={arc:0,side:0,time:0,amplitude:1}
   for(let i=0;i<300;i++)if(waveAt([e],f.arc,f.side,i/120)>.03)return i/120
   throw Error('波未抵达')
  }
  source=chain.map(f=>[f.root,onset(f)])
  travel=source.at(-1)[1]-source[0][1]
  check(travel>.03&&travel<1.5,'MOTION_UNREACHABLE','需保留完整的传播窗口')
  g.wave={travel,reverse:true}
 }else{
  const m=taskRig(b,'field')
  const rows=view.metrics.signal
  check(m.bridge!=null&&m.count===rows?.length&&m.edges.length&&rows.length>=3,'PORT_MISMATCH','供体没有可读取的中继图')
  source=rows.map((r,i)=>[i,r[0]])
  travel=(Math.max(...source.map(x=>x[1]))-Math.min(...source.map(x=>x[1])))*view.metrics.duration
  check(travel>.03&&travel<5,'MOTION_UNREACHABLE','中继节律不在可用范围')
  g.network={delay:travel/(m.count-1),origin:m.origins[0]}
 }
 const seq=resampleEvents(source.map(x=>x[1]),n)
 const lo=Math.min(...seq),range=Math.max(...seq)-lo
 check(range>.001,'NO_VARIATION','传播顺序不可辨')
 const target=seq.map(t=>{
  const f=(t-lo)/range
  return kind==='wave'?[.035+.27*f,.125+.27*f,.79-.25*f,.94-.25*f]:[.04+.44*f,.135+.44*f,.25+.44*f,.428+.44*f]
 })
 g.eventEnvelope=target
 proof.wave={kind,source,travel,target,donor:b.brief.id,release:kind==='wave'?'reverse':'forward'}
 return kind==='wave'?'沿开口传播，停留后逆序合拢':'把声岛接力节奏交给棱镜群'
}
