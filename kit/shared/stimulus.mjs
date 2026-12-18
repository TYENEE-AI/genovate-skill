import {sampleWorld,worlds} from './world.mjs'
import {driveInput} from './drive.mjs'
// One small spatial signal with independent sensing and return times per port.
// State is session-local. Sampling never edits the heritable rest shape.
export function responsePorts(rig){
 if(rig.stimulus===false||rig.mechanisms.some(m=>m.type==='mantle'))return
 const field=rig.mechanisms.find(m=>m.type==='field')
 const swimmer=rig.mechanisms.find(m=>m.type==='swimmer')
 const load=rig.mechanisms.find(m=>m.type==='carrier')
 const available=rig.inputs.filter(n=>!rig.mechanisms.some(m=>m.slider===n.id))
 const target=field?.sites??(swimmer?[swimmer.input]:load?['lateral','height']:available.map(n=>n.id).slice(0,3))
 const ports=rig.stimulus?.ports??target.map((input,i)=>({input,x:target.length===1?0:i*2/(target.length-1)-1,gain:field?.44:load?.17:.35,lag:i*.09}))
 if(!ports.length)return
 if(rig.stimulus?.world&&!Object.hasOwn(worlds,rig.stimulus.world))throw Error('未知环境')
 if(ports.some(p=>!rig.inputs.some(n=>n.id===p.input)||![p.x,p.gain,p.lag??0].every(Number.isFinite)))throw Error('环境响应缺少可用端口')
 return {world:swimmer?'iceSea':field?'terminator':'gale',verb:swimmer?'拖动侧流，观察尾部找平':field?'移动光带，观察邻区响应':load?'拖动偏载，让支架找平':'移动刺激源，观察相邻部件',...rig.stimulus,ports}
}
export function advanceResponse(spec,s,dt){
 const world=s.world??spec.world
 if(!Object.hasOwn(worlds,world))throw Error('未知环境')
 s.time=(s.time??0)+dt
 s.values??=spec.ports.map(()=>0)
 s.trace??=[]
 const position=[s.x??0,s.y??0,0],strength=s.strength??0,rock=s.rock??.55
 const source={id:world,position,strength,rock,radius:spec.radius??1.65}
 const last=s.trace.at(-1)
 if(!last||last.strength!==strength||last.position[0]!==position[0]||last.position[1]!==position[1]||last.id!==world||last.rock!==rock)s.trace.push({...source,t:s.time})
 if(s.trace.length>128)s.trace.shift()
 for(const [i,p] of spec.ports.entries()){
  const delayed=s.trace.findLast(r=>r.t<=s.time-(p.lag??0))
  const sample=delayed?sampleWorld(delayed,[p.x,p.y??0,0]):{energy:0}
  const effect={orbit:1,iceSea:-.85,cave:.67,gale:1,terminator:-1}[delayed?.id??world]
  const dir=p.directional||spec.ports.length===1?(delayed?.position[0]??0)<p.x?-1:1:1
  const target=effect*dir*sample.energy*p.gain
  const tau=Math.abs(target)>Math.abs(s.values[i])?(p.attack??.12):(p.recovery??spec.recovery??.38)
  s.values[i]+=(target-s.values[i])*(1-Math.exp(-dt/Math.max(.01,tau)))
  if(Math.abs(s.values[i])<.00001&&!target)s.values[i]=0
 }
 s.level=Math.max(...s.values.map(Math.abs))
 s.stage=strength?(s.level>.12?'compensate':'sense'):s.level?'recover':'ready'
 return s
}
export function respond(rig,spec,s,base,owned=[]){
 if(!s?.values||!s.level)return base
 let out={...base}
 const field=rig.mechanisms.find(m=>m.type==='field')
 if(field)out.hits=[...base.hits??[]]
 for(const [i,p] of spec.ports.entries()){
  if(owned.includes(p.input))continue
  const amount=s.values[i]
  const site=field?.sites.indexOf(p.input)??-1
  if(site>=0){
   out.hits.push({site,delta:amount,time:(base.elapsed??0)-Math.min(s.time,4)})
  }
  out=driveInput(rig,out,p.input,base[p.input]+amount)
 }
 return out
}
