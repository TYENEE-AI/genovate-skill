import {Euler,Quaternion} from 'three'
import {pulse,ease} from './coordination.mjs'
const tau=Math.PI*2,{sin,cos}=Math
const q=(...xyz)=>new Quaternion().setFromEuler(new Euler(...xyz)).toArray()
export function swimInput(m,u,name){
 const {yaw=0,depth=0,speed=1}=m.clips[name]
 const bank=pulse(u,.14,.26,.32,.55)-.62*pulse(u,.55,.63,.68,.79)
 return {clock:u,yaw:.5+.5*yaw*bank,depth:depth*pulse(u,.28,.51,.62,.85),
  thrust:speed*pulse(u,.036,.153,.61,.86),brake:pulse(u,.62,.74,.77,.94),
  sensor:pulse(u,.01,.051,.11,.25)}
}
// Influence arrives along the rest arc. Exact underdamped step response allows
// seeking, reversal and superposition of bounded input increments.
export function waveAt(events,arc,side,now){
 let value=0
 for(const event of events??[]){
  const delta=Math.abs(event.arc-arc)
  const t=now-event.time-delta*.081-(side&&event.side&&side!==event.side?.128:0)
  if(t<=0)continue
  const z=8.1,w=13.4
  value+=event.amplitude*(1-Math.exp(-z*t)*(cos(w*t)+z/w*sin(w*t)))*Math.exp(-delta*.37)*(side&&event.side&&event.side!==side?.32:1)
 }
 return Math.max(-1,Math.min(1,value))
}
export function swimmerPose(m,s,put){
 const u=s.clock,flow=2*s[m.input]-1
 const turn=2*s.yaw-1+.56*flow,dive=s.depth
 const load=s.thrust,stop=s.brake,phase=tau*(2*u-.095*sin(tau*u))
 const wave=(a,side)=>waveAt(s.waves,a,side,s.elapsed??0)
 const rot=(o,x,y,z)=>put(o,'quaternion',q(x,y,z))
 const start=wave(0,0)
 rot(m.trunk,.047*sin(tau*u)+.38*dive-.12*stop,.24*turn+.07*start,-.44*turn+.054*cos(tau*u))
 put(m.trunk,'position',[.48*turn,.17*sin(tau*u)-.52*dive,m.z+.24*cos(tau*u)-.25*stop])
 if(m.jaw)rot(m.jaw,.21+.09*sin(tau*u-.66)+.17*s.sensor+.11*dive+.12*start,0,0)
 for(const [p,side] of m.feelers)rot(p,.12*sin(phase-.55)+.21*s.sensor+.25*start,side*(.14*sin(phase+.34)+.27*s.sensor)-.29*flow,0)
 for(const [o,side] of m.pumps)rot(o,0,0,side*tau*(4*ease(u)+.04*sin(phase)*load)+.82*turn)
 for(const [i,{node,arc}] of m.chain.entries()){
  const w=wave(arc,0),t=phase-arc*m.k
  rot(node,load*.023*cos(t)-.044*dive+.022*w,load*(.013+.007*i)*sin(t)-.047*turn+.05*w,load*.017*sin(t-.32)+.015*w)
 }
 for(const f of m.fins){
  const {side,arc,root,tip}=f,t=phase-arc*m.k,w=wave(arc,side),follow=wave(arc+f.length*.39,side)
  const amp=m.bend*(.14+.92*load)*(1+.25*side*turn)
  const deflection=arc/Math.max(1,m.chain.at(-1).arc)
  rot(root,.095*cos(t)*load+.27*stop,0,side*(.063+amp*sin(t)-.24*dive+.21*stop+.32*w)+.17*turn)
  rot(tip,.06*sin(t)*load+.16*stop,0,side*(amp*.87*sin(t-1.14)-.09-.22*stop+.42*follow-.08*dive*deflection))
 }
 const end=m.chain.at(-1).arc
 if(m.tail)rot(m.tail,.18*cos(tau*u)+.28*dive,.43*load*sin(phase-end*m.k)-.39*turn+.36*wave(end+.55,0),.14*sin(tau*u+.71)+.34*stop)
}
export function perturb(m,s,key,next,time){
 const grip=m.sites[key]
 if(!grip)return
 const list=s.waves??=[]
 const amplitude=2*(next-s[key])
 const last=list.at(-1)
 if(key==='sense'&&last?.key===key&&amplitude<0&&last.amplitude>0)time=Math.max(time,last.time+.12)
 if(last&&last.time===time&&last.key===key)last.amplitude+=amplitude
 else list.push({...grip,amplitude,time,key})
 // Coalesce completely settled steps by input. Preserve the sustained offset
 // without retaining a log per pointer sample over the life of the page.
 if(list.length>128){
  const done=new Map(),recent=[]
  for(const v of list){
   if(v.time>time-3)recent.push(v)
   else done.set(v.key,{...v,amplitude:v.amplitude+(done.get(v.key)?.amplitude??0)})
  }
  s.waves=[...[...done.values()].filter(v=>Math.abs(v.amplitude)>1e-6),...recent]
 }
}
