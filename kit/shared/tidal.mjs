import {Quaternion,Euler} from 'three'
import {anchor,distances} from './organism.mjs'
import {sampleWorld,movingSource,response} from './world.mjs'
const turn=Math.PI*2,clamp=x=>Math.min(1,Math.max(0,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
const quat=(...v)=>new Quaternion().setFromEuler(new Euler(...v)).toArray()
function pulse(t){return smooth((t-.06)/.29)*(1-smooth((t-.5)/.4))}
export function tidalInputs(m,u){
 return {pressure:.08+.83*pulse(u),sourceX:.5+.36*Math.cos(turn*u),sourceY:.5+.19*Math.sin(turn*u),strength:.55,clock:u}
}
// State contains only deviations from the representative pose. An unperturbed
// frame remains seekable and identical during export and browser playback.
export function tideStep(m,s,dt){
 const target=s.pressure
 s.outer??=s.pressure;s.inner??=s.outer
 s.outer+=(target-s.outer)*(1-Math.exp(-dt/(target>s.outer?.11:(m.recovery??.43))))
 s.inner+=(s.outer-s.inner)*(1-Math.exp(-dt/(target>s.inner?.26:.54)))
 s.age=(s.age??0)+dt
 s.resource??=1
 s.resource+=dt*((1-s.resource)*.43-(s.pressing?.49:0)*s.resource)
 const positions={}
 for(const x of tidePose(m,s,()=>{}))positions[x.id]=x.local
 s.probes=positions
}
export function tidePose(m,s,put){
 const u=s.clock,flow=movingSource(s,m.world),body=m.graph
 const distance=distances(body,s.origin??body.source)
 const moving=s.outer==null
 const signals=[]
 for(const n of body.nodes){
  const at=anchor(n),side=Math.sign(at[0])
  const field=sampleWorld(flow,s.probes?.[n.id]??at)
  const exposure=Math.max(0,(flow.position[0]*Math.cos(n.a)+flow.position[1]*Math.sin(n.a))/2.6)
  if(flow.id==='terminator')field.energy*=exposure
  if(flow.id!=='iceSea')field.energy*=.45+s.pressure
  field.energy*=.64+.36*field.resource
  const [extension,bend,twist]=response(field,n.role,side)[flow.id]
  const lag=(distance[n.id]??0)*m.lag
  const t=s.age-lag
  const impulse=distance[n.id]!=null&&t>=0?Math.exp(-2.3*t)*Math.sin(8*t)*(s.energy??0):0
  const rest=m.rest??0,r=n.r
  const intensity=flow.id==='iceSea'?1:flow.id==='orbit'?-.18:flow.id==='gale'?.45+.65*exposure:flow.id==='terminator'?exposure:.16
  const press=rest+(1-rest)*intensity*(moving?s.pressure:s.outer)
  const inside=rest+(1-rest)*intensity*(moving?.08+.83*pulse(Math.max(0,u-.045-.02*Math.sin(n.a))):s.inner)
  const phase=turn*u-.32*(distance[n.id]??0)
  const open=(1-.51*press)*(n.role==='reservoir'?.82:1)
  const R=r+.12*(1-press)+extension+.08*impulse
  const z=n.z+.045*Math.cos(phase)-.22*press
  put('veil_'+n.id,'position',anchor(n,R,z))
  put('veil_'+n.id,'quaternion',quat(0,0,n.a))
  const hand=n.hand??1
  put('fold_'+n.id,'quaternion',quat(hand*(.18*twist+(flow.id==='terminator'?press*1.9:0)),.2-.86*press-bend-.22*impulse,hand*(.035*Math.sin(phase)+.08*twist)))
  put('fold_'+n.id,'scale',[open,.94+.06*open,1-.26*press])
  const reach=n.role==='sensor'?.41:0
  const radius=Math.max(.33,r-.11-.28*inside+(flow.id==='orbit'?-.3:reach)*field.energy+.075*impulse)
  const a=n.a+.09*Math.sin(phase)*inside
  const local=[radius*Math.cos(a),radius*Math.sin(a),z+.27+.22*Math.cos(phase+inside)-.1*inside]
  put('organ_'+n.id,'position',local)
  put('organ_'+n.id,'quaternion',quat(0,.12*Math.sin(phase)-.45*twist,a))
  const inflate=.87+.08*Math.sin(phase)+.21*impulse+.13*field.energy-.16*(1-(s.resource??1))*field.resource
  put('organ_'+n.id,'scale',[inflate,inflate,1+.22*inside])
  if(n.role==='sensor'){
   put('probe_'+n.id,'quaternion',quat(twist,.36*Math.cos(phase)-.51*field.energy-.28*impulse,.3*Math.sin(phase)))
  }
  signals.push({id:n.id,open,lag,energy:field.energy,impulse,local})
 }
 return signals
}
