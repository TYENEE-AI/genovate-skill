// A 1D material coordinate for a track, hinge arc or flowing membrane.
// Simulation owns memory, rendering only samples it. No dependence on draw frequency.
const unit=v=>Math.min(1,Math.max(0,v))
export function traceSpec(t,inputs){
 const a=t.trace
 if(!a)return
 if(!inputs.has(a.channel)||a.gate&&!inputs.has(a.gate)||a.affect&&!inputs.has(a.affect)
    ||!Number.isFinite(a.gain)||Math.abs(a.gain)>.95||!Number.isFinite(a.decay??0)||(a.decay??0)<0
    ||!Number.isInteger(a.cells??64)||(a.cells??64)<4||(a.cells??64)>256)throw Error('无效的场地写回范围或通道')
 for(const r of a.tracks??[])if(![r.from,r.to].every(x=>x?.length===3&&x.every(Number.isFinite))||!(r.width>0))throw Error('痕迹需要起点、终点和宽度')
}
export function advanceTrace(t,s,auto){
 const a=t.trace
 if(!a||a.enabled===false||s.mode==='stop')return
 const k=a.affect??a.channel,w=s.trace,x=unit(s.input[a.channel])
 const q=w.cells[Math.round(x*(w.cells.length-1))]
 // Vary the time constant of a position response, or deflect a different control.
 const d=a.gain*q
 if(k===a.channel||a.drag)auto[k]=unit(s.input[k]+(auto[k]-s.input[k])*(1+d))
 else auto[k]=unit(auto[k]+d/60)
 w.sample=q
}
export function imprint(t,s,advance){
 const a=t.trace,w=s.trace
 if(!a||!w)return
 if(advance&&a.enabled!==false&&s.mode!=='stop'&&w.tick!==s.tick){
  const n=w.cells.length-1,x=unit(s.input[a.channel])*n
  // A wake scales with speed. A slowly breathing surface must not
  // paint over a fast impulse at full strength each time it passes.
  const speed=Math.abs(x-w.last)*60/n
  const pressure=(a.gate?unit(s.input[a.gate]):1)*(a.decay>0?unit(speed/1.8):1)
  const fade=Math.exp(-(a.decay??0)/60)
  if(fade!==1)for(let i=0;i<=n;i++)w.cells[i]*=fade
  const start=Math.min(w.last,x),end=Math.max(w.last,x)
  if(pressure>0&&end-start>1e-7)for(let i=Math.round(start);i<=Math.round(end);i++){
   const contact=Math.min(end,i+.5)-Math.max(start,i-.5)
   if(contact>0)w.cells[i]=unit(w.cells[i]+pressure*contact*.57)
  }
  w.last=x;w.tick=s.tick;w.extent=Math.max(w.extent,x/n)
 }
 s.result.trace=w.sample;s.result.extent=w.extent
}
export function startTrace(t,s){
 const a=t.trace
 if(!a)return
 const n=a.cells??64
 s.trace={cells:Array(n).fill(0),extent:0,sample:0,last:unit(s.input[a.channel])*(n-1),tick:-1}
}

