// Acyclic local coupling. Each cell sees the previous tick of its parent.
// Suitable for wet paper, pressure sensors, soft propagation or compliant vanes.
const limit=x=>Math.max(0,Math.min(1,x))
export function checkRelay(t,inputs,objects){
 const known=new Set()
 for(const r of t.relays??[]){
  if(!inputs.has(r.channel)||r.source&&!inputs.has(r.source)||known.has(r.channel)||!(r.lag>=.02&&r.lag<=12))throw Error('联动通道缺失、重复或滞后无效')
  known.add(r.channel)
 }
 const p=t.push
 if(p&&(!objects.has(p.object)||!inputs.has(p.channel)||![0,1,2].includes(p.axis)||!(p.end>p.start)||p.gate&&!objects.has(p.gate)))throw Error('校对接触平面与行程')
}
export function relay(t,s,auto){
 if(!t.relays)return
 s.envelope??={}
 for(const a of t.relays){
  if(s.mode==='stop'){auto[a.channel]=s.input[a.channel];continue}
  const x=a.source?s.input[a.source]:s.heat
  const shear=t.shear?t.shear*(Math.tanh(.5-s.objects[t.target][1])-Math.tanh(-.5-s.objects[t.target][1])):0
  const phase=s.tick/60*(a.frequency??1)+(a.phase??0)
  const pulse=(a.swell??0)*Math.sin(phase*2*Math.PI)
  const goal=limit((a.bias??0)+x*(a.gain??1)+pulse+shear*(a.sensitivity??1)+(a.feedback??0)*(s.trace?.sample??0))
  const y=s.input[a.channel]
  auto[a.channel]=y+(goal-y)*(1-Math.exp(-1/60/a.lag))
  s.envelope[a.channel]=Math.max(Math.abs(y-auto[a.channel])*19,(s.envelope[a.channel]??0)*.94,a.channel in s.owned?1:0)
 }
}
export function contact(t,s,advance){
 const p=t.push
 if(!p)return
 const q=s.objects[p.object],u=s.input[p.channel],x=p.start+u*(p.end-p.start)
 const near=!p.gate||Math.abs(s.objects[p.gate][p.cross]-q[p.cross])<p.gap
 if(advance){
  if(near&&s.lastTool!=null&&s.lastTool<=q[p.axis]+.0001&&x>q[p.axis])q[p.axis]=x
  s.lastTool=x
 }
 s.result.progress=limit((q[p.axis]-p.start)/(p.end-p.start))
 s.result.touch=near&&Math.abs(x-q[p.axis])<.0001
}
