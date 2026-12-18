import {transfer,verifySignal} from './transfer.mjs'
import fs from 'node:fs'
import path from 'node:path'
import {readGLB,requireThat as check} from './scene.mjs'
import {preview,observe,distance} from './concept.mjs'
import {load,delta,validate,allowed,describe} from './studio.mjs'
import {verifyLocks} from './evolve.mjs'

const id=p=>p.lineage?.node??p.brief.id+'@'+p.brief.revision
function normalized(times){
 const span=times.at(-1)-times[0]
 check(span>.01&&times.every((v,i)=>!i||v>times[i-1]),'PORT_MISMATCH','传播不是正向单调的。请用正向亲本或另选性状。')
 return times.map(t=>(t-times[0])/span)
}
function resample(curve,count){
 return Array.from({length:count},(_,i)=>{
   const x=i*(curve.length-1)/(count-1),j=Math.floor(x)
   return curve[j]+(x-j)*((curve[j+1]??curve[j])-curve[j])
 })
}
function error(times,target){
 const values=normalized(times)
 return Math.max(...target.map((t,i)=>Math.abs(t-values[i])))
}
export function verifyTransfer(proof,metrics){
 if(!proof?.target)return
 const after=error(metrics.relayTimes,proof.target)
 check(after+.005<proof.before&&after<=.035,'NO_VARIATION','实际节拍未能接近供体，保留原稿。')
 return after
}
function transplant(p,b,genome,key,repairs,limit){
 const socket=p.config.ports?.[key],port=b.config.ports?.[key],part=b.genome[key]
 check(socket&&port&&socket.type===port.type&&part?.type===socket.type&&socket.type==='fan','PORT_MISMATCH','没有共同的扇束端口。可改选表面纹样，或保留原结构。')
 const {bladeCount,length,twist,phase}=part
 check(Number.isInteger(bladeCount)&&bladeCount>=1&&bladeCount<=socket.capacity&&length>0&&length<=port.size&&Math.abs(twist)<=2&&phase>=0&&phase<=.5,'PORT_MISMATCH','分枝数、尺度或响应范围与端口不符。')
 const scale=Math.min(1,socket.size/length)
 check(scale>=.65,'PORT_MISMATCH','缩小后会失去供体特征。')
 if(scale<1){
   check(repairs.length<limit,'REPAIR_LIMIT','移植需要缩短枝片，已达到修复上限。')
   repairs.push({key:key+'.length',from:length,to:socket.size,why:'按受体插槽等比缩小，保留分枝和相位'})
 }
 genome[key]={type:socket.type,bladeCount,length:scale*length,twist,phase}
}
export async function generate({p,v,r,base,state,log}){
 check(v.b,'USAGE','请指定提供特征的作品 B。')
 const glb=path.join(v.b,'model.glb')
 check(fs.existsSync(glb),'PORT_MISMATCH','供体请提供已构建成品，仅读取数据和 GLB。')
 const b=await load(v.b,{dataOnly:true}),same=b.genome.adapter===p.genome.adapter
 let view,model
 if(fs.existsSync(glb)){
   model=await readGLB(fs.readFileSync(glb))
   const {scene,animations}=model
   view=observe(scene,animations.find(x=>x.name===b.config.clip)??animations[0],b.config,b.genome)
 }
 const donor={id:'donor',title:'供体 · B',description:b.brief.prompt,genome:b.genome,parents:[id(b)],...view}
 base.title='保留主体 · A'
 state.hint='保留 A 的主体。B 只提供指定特征。各自按原尺寸构图，短条按动作进度对齐。'
 const items=r.transfer??[],limit=r.repairLimit??2
 check(Number.isInteger(limit)&&limit>=0&&limit<=2&&items.length&&items.length<=6,'USAGE','请指定想从 B 借来的性状，修复上限为 0 到 2 轮。')
 const result=[donor],amounts=r.amounts??[1]
 check(amounts.length>=1&&amounts.length<=3&&new Set(amounts).size===amounts.length&&amounts.every(x=>x>0&&x<=1),'USAGE','混合比例取 0 到 1 之间，至多三个。')
 for(const [j,amount] of amounts.entries()){
   const genome=structuredClone(p.genome),repairs=[],proof={},label=[]
   let starts,target
   const ordered=[...items].sort((a,b)=>['moduleGraph','motion.frontPhase','surface'].indexOf(a.from)-['moduleGraph','motion.frontPhase','surface'].indexOf(b.from))
   for(const op of ordered){
    const original=structuredClone(genome)
    try{
     const k=op.from
     check(!op.to||op.to===k||k==='motion.frontPhase'&&op.to==='motion.orderAndLag','PORT_MISMATCH','没有登记这种特征映射。')
     if(k==='craft'||k==='delay'){
       check(amount===1,'PORT_MISMATCH','制作方法与感知时序请整体迁移。')
       const api=await import('./continuity.mjs')
       label.push(k==='craft'?api.graft(p,b,genome,op,proof):api.borrowDelay(p,b,model,genome,op,proof))
     }else if(k==='wave'||k==='relay'){
       check(amount===1,'PORT_MISMATCH','事件整体传递，不能截去恢复段')
       label.push((await import('./task-design.mjs')).bindWave(p,b,model,view,genome,op,proof))
     }else if(k==='response'){
       check(amount===1,'PORT_MISMATCH','行为事件只支持完整映射。')
       label.push((await import('./task-design.mjs')).inheritResponse(p,b,model,genome,op,proof))
     }else if(k==='moduleGraph'||k==='surface'&&(!p.config.traits.pattern||op.sourceRole)||k==='motion.frontPhase'&&p.config.signal){
       check(amount===1,'PORT_MISMATCH','结构和区域配方只能完整借用。')
       label.push(transfer(p,b,base,view,genome,op,proof))
     }else if(k==='motion.frontPhase'){
       check((!op.method||op.method==='resample-monotone')&&op.to==='motion.orderAndLag'&&Array.isArray(genome.starts)&&p.config.relay&&b.config.relay,'PORT_MISMATCH','需要能读出传播时刻的供体和能逐片启动的受体。')
       const src=view.metrics.relayTimes,original=base.metrics.relayTimes
       check((op.sourceCount==null||op.sourceCount===src.length)&&(op.targetCount==null||op.targetCount===original.length),'PORT_MISMATCH','亲本实际部件数量和请求不一致。')
       target=resample(normalized(src),original.length)
       const window=r.windowSec??Math.min(p.config.relay.window,original.at(-1)-original[0])
       check(window>0&&window<=p.config.relay.window,'MOTION_UNREACHABLE','传递时间超出可用开启窗口。')
       Object.assign(proof,{target,before:error(original,target),sourceTimes:src,originalTimes:original,window})
       check(proof.before>.005,'NO_VARIATION','A 已具有这个传递节奏，换个供体才会有可见变化。')
       starts=target.map(t=>t*window)
       genome.starts=starts
       label.push(src.length+' 片的节奏 → '+original.length+' 片')
     }else if(k==='surface'){
       check(['pattern','scale'].every(x=>p.config.traits[x]&&b.config.traits[x]),'PORT_MISMATCH','这两个表面没有共同的纹样接口。')
       genome.pattern=b.genome.pattern;genome.scale=b.genome.scale;label.push('沿用 B 的纹样与疏密')
     }else if(k==='fringe'){
       transplant(p,b,genome,k,repairs,limit)
       label.push('移植 '+genome.fringe.bladeCount+' 枝末梢')
     }else{
       const trait=p.config.traits[k]
       check(same&&Object.hasOwn(p.config.traits,k)&&(!op.to||op.to===k),'PORT_MISMATCH','不同家族只能传递已声明的共同特征。')
       genome[k]=trait.kind==='integer'?b.genome[k]:p.genome[k]+(b.genome[k]-p.genome[k])*amount
       label.push(trait.label+' · '+Math.round(amount*100)+'%')
     }
    }catch(e){
     if(!r.allowPartial||!['PORT_MISMATCH','LOCK_CONFLICT','NO_VARIATION'].includes(e.code))throw e
     for(const key of Object.keys(genome))delete genome[key]
     Object.assign(genome,original)
     ;(proof.partial??=[]).push({from:op.from,reason:e.message})
    }
   }
   check(label.length,'PORT_MISMATCH',proof.partial?.map(x=>x.reason).join('，')||'没有可迁移项')
   const operations=()=>delta(p,genome)
   check(operations().length,'NO_VARIATION','想借来的特征与原稿相同，未创建重复后代。')
   let shot
   for(;;){
     validate(p,genome);verifyLocks(p,r,genome)
     shot=await preview(p,genome,{full:true,plan:proof.response?(await import('./task-design.mjs')).taskView:undefined})
     allowed(shot.metrics,r.constraints)
     if(!target)break
     const measured=shot.metrics.relayTimes
     if(error(measured,target)<=.012||repairs.length>=limit)break
     const next=starts.map((s,i)=>s+target[i]*proof.window-(measured[i]-measured[0]))
     check(next.every((x,i)=>x>=0&&x<=p.config.relay.window+.0001&&(!i||x>next[i-1])),'MOTION_UNREACHABLE','补偿后时间窗不足，选择更宽的传递窗口或另一节奏。')
     repairs.push({key:'starts',from:starts,to:next,why:'补偿各瓣开角不同造成的延迟'})
     starts=genome.starts=next
   }
   if(proof.delay)(await import('./continuity.mjs')).verifyDelay(proof,shot.metrics.actual)
   if(proof.signal)proof.signal.after=verifySignal(proof.signal,shot.metrics)
   if(proof.partial)label.push('未继承 '+proof.partial.map(x=>x.from+' '+x.reason).join(' / '))
   if(target)proof.after=verifyTransfer(proof,shot.metrics)
   proof.silhouetteChange=distance(base.masks,shot.masks)
   proof.swatchChanged=shot.fabric!==base.fabric
   if(proof.wave){
    const measured=shot.metrics.signal
    check(measured?.length===proof.wave.target.length&&JSON.stringify(base.metrics.signal)!==JSON.stringify(measured),'NO_VARIATION','没有测到迁移后的传播')
    proof.wave.measured=measured
   }
   proof.eventChange=!!proof.signal||!!proof.wave||!!proof.response&&JSON.stringify(base.metrics.trajectory)!==JSON.stringify(shot.metrics.trajectory)||JSON.stringify(base.metrics.relayTimes)!==JSON.stringify(shot.metrics.relayTimes)
   if(base.metrics.actual&&shot.metrics.actual){
    proof.changes=(await import('./observations.mjs')).differences(base.metrics.actual,shot.metrics.actual)
    proof.amplitudeChange=!!proof.changes.amplitude.length
    proof.timingChange=!!proof.changes.timing.length
   }
   check(proof.silhouetteChange>.001||proof.swatchChanged||proof.changes?.materials.added.length||proof.eventChange||proof.amplitudeChange||proof.timingChange,'NO_VARIATION','参数发生变化，但未检测到可见贡献。')
   const changes=operations()
   check(!result.slice(1).some(n=>JSON.stringify(n.genome)===JSON.stringify(genome)),'NO_VARIATION','多个比例生成了同一结果，请只用一个比例。')
   result.push({id:'B'+(j+1),title:label.join(' · '),description:target?'壳瓣仍是原来的 '+genome.count+' 片。拖动进度，比较亮起的先后。':describe(changes),
      parents:[id(p),id(b)],proof,genome,operations:changes,repairs,risk:repairs.map(x=>x.why).join('。'),...shot})
   log.push({proof,repairs})
 }
 return result
}
