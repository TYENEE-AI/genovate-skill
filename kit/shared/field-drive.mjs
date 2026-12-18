import {transmission} from './transmission.mjs'
import {Vector3,Quaternion} from 'three'
const tau=Math.PI*2,{sin,cos}=Math
const turn=(axis,a)=>new Quaternion().setFromAxisAngle(new Vector3(...axis),a).toArray()
export function onTrack(m,x){
 const a=Math.max(0,Math.min(Math.PI/2,(x-m.start)/m.radius))
 return [[0,m.y+Math.min(x,m.start)+m.radius*sin(a),m.z+m.radius*cos(a)-Math.max(0,x-m.start-m.radius*Math.PI/2)],turn([1,0,0],-a)]
}
export function mechanismInput(m,s,u){
 if(m.type==='tambour')s[m.input]=.5-.5*cos(Math.PI*Math.min(1,Math.max(0,(Math.min(u,1-u)*m.duration-m.delay)/m.rise)))
 if(m.type==='crank')s[m.input]=u+m.offset+m.ease*sin(tau*u)/tau
 if(m.type==='field'){s.fraction=u;s.hits=[];s.elapsed=0}
}
export function excite(m,s,key,value,time){
 if(key==='cut'&&m.bridge!=null&&(value>.5)!==(s.cut>.5)){
  // Do not emit queued pulses through the previous topology on reconnect.
  s.hits.length=0
  return
 }
 const n=m.sites.indexOf(key)
 if(n<0)return
 const delta=value-s[key],last=s.hits.at(-1)
 if(last&&last.site===n&&last.time===time)last.delta+=delta
 else s.hits.push({site:n,delta,time})
 if(s.hits.length>180){
  const recent=[],older=new Map()
  for(const hit of s.hits){
   if(hit.time>time-4)recent.push(hit)
   else older.set(hit.site,(older.get(hit.site)??0)+hit.delta)
  }
  s.hits=[...Array.from(older,([site,delta])=>({site,delta,time:time-4})),...recent]
 }
}
export function route(m,cut,source){
 const distance=Array(m.count).fill(Infinity),q=[source]
 distance[source]=0
 for(const i of q)for(const [a,b] of m.edges){
  if(a!==i||cut===a||cut===b||distance[b]!==Infinity)continue
  distance[b]=distance[a]+1;q.push(b)
 }
 return distance
}
export function fieldPose(m,s,put){
 const v=s[m.input]
 if(m.type==='profile'){
  // One constrained stroke can have several followers with overlapping dwells.
  for(const f of m.followers){
   const k=f.knots
   let i=1
   while(i<k.length-1&&v>k[i][0])i++
   const [l,x]=k[i-1],[r,y]=k[i]
   const u=Math.min(1,Math.max(0,(v-l)/(r-l)))
   const travel=x+(y-x)*(f.linear?u:u*u*(3-2*u))
   if(f.path==='quaternion')put(f.node,f.path,turn(f.axis,travel))
   else put(f.node,'position',f.origin.map((p,j)=>p+travel*f.axis[j]))
  }
 }else if(m.type==='tambour'){
  m.slats.forEach((node,i)=>{
   const [p,q]=onTrack(m,v*m.lift+i*m.pitch)
   put(node,'position',p);put(node,'quaternion',q)
  })
  if(m.latch)put(m.latch,'position',[0,m.y-.065-Math.min(1,v*18)*.089,m.z+m.radius])
 }else if(m.type==='crank'){
  transmission(m,v,put)
 }else if(m.type==='field'){
  const cut=s.cut>.5?m.bridge:-1
  const distance=m.origins.map(i=>route(m,cut,i))
  const effects=m.actions.map(a=>{
   const vals=a.keys,at=Math.max(0,Math.min(vals.length-1,s.fraction*(vals.length-1))),lo=Math.floor(at),hi=Math.ceil(at),u=at-lo
   let r=0
   for(const e of s.hits){
    const d=distance[e.site][a.index]
    if(!Number.isFinite(d))continue
    const lag=m.reverseRecovery&&e.delta<0?2*(m.count-1)-d:d
    const t=s.elapsed-e.time-lag*m.delay-(a.delay??0)
    if(t<0)continue
    r+=e.delta*Math.exp(-d*m.decay)*(d===0&&!a.delay?1:1-Math.exp(-14*t)*(cos(14*t)+sin(14*t)))
   }
   const strength=Math.max(-1,Math.min(1,r))
   const first=vals[lo],second=vals[hi]
   if(a.path==='quaternion'){
    const q=new Quaternion().fromArray(first).slerp(new Quaternion().fromArray(second),u)
    q.multiply(new Quaternion().fromArray(turn(a.axis,strength*a.amount)))
    return q.toArray()
   }
   return first.map((x,i)=>x+(second[i]-x)*u+(a.axis[i]??0)*a.amount*strength)
  })
  m.actions.forEach((a,i)=>put(a.node,a.path,effects[i]))
  if(m.switchNode)put(m.switchNode,'scale',cut<0?[1,1,1]:[.001,.001,.001])
 }else throw Error('未登记的机构 '+m.type)
}
