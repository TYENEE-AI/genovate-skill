import {conflict} from './owners.mjs'
import {phase,offset} from '../shared/separation.mjs'

// Schedule dependency-free layers by distance from the core. Symmetric parts share a slot.
// A hard predecessor must reach its specified clearance before an attachment can move.
export function schedule(data,spread=1){
 const root=data.index.get(data.ref),free=data.groups.filter(g=>!g.fixed)
 const required=new Set(free.flatMap(g=>g.after??[]))
 const radius=g=>g.center.distanceTo(root.center)
 const depth=Math.max(0,...free.map(g=>g.depth))
 const bins=Math.min(5,Math.ceil(free.length/2))
 const span=Math.max(1e-6,...free.map(radius))
 const slots=new Map(),ranks=new Map()
 for(const g of free){
  const ring=Math.min(bins-1,Math.floor(radius(g)/span*bins))
  const value=g.order??(required.has(g.id)?-1:bins-1-ring)
  const k=g.sync??g.id
  slots.set(k,Math.min(value,slots.get(k)??Infinity))
 }
 // Concentric structures need a wave along the assembly, rather than another radius.
 if(new Set(slots.values()).size<3&&slots.size>=3&&!free.some(g=>g.order!=null)){
  const axes=['z','y','x'].map(k=>{
   const v=free.map(g=>g.center[k]-root.center[k]),a=Math.min(...v),length=Math.max(...v)-a
   return {v,a,length,score:length*(k==='x'?.24:1)}
  }).sort((a,b)=>b.score-a.score)
  const {v,a,length}=axes[0]
  if(length>1e-7){
   slots.clear()
   for(const [i,g] of free.entries()){
    const k=g.sync??g.id
    const ring=Math.round((v[i]-a)/length*(bins-1))
    slots.set(k,Math.min(slots.get(k)??Infinity,required.has(g.id)?-1:ring))
   }
  }
 }
 const sorted=[...new Set(slots.values())].sort((a,b)=>a-b)
 for(const [k,i] of slots)ranks.set(k,sorted.indexOf(i)/Math.max(1,sorted.length-1))
 const windows=new Map(),band=1/(depth+1)
 for(const g of [...data.groups].sort((a,b)=>a.depth-b.depth)){
  if(g.fixed){windows.set(g.id,[0,1]);continue}
  let ready=0
  for(const id of g.after??[]){
   const [a,b]=windows.get(id)
   if(data.index.get(id).fixed)conflict(g.id,'固定参照不能作为需要先退出的部件。',id)
   // Invert smoothstep for an optional, measured fraction of the predecessor travel.
   const clearance=g.clearance??1
   let lo=0,hi=1
   for(let i=0;i<16;i++){const m=(lo+hi)/2;if(phase(m,[0,1])<clearance)lo=m;else hi=m}
   ready=Math.max(ready,a+(b-a)*hi)
  }
  const stagger=spread*(depth?.44:sorted.length<=2?.42:.55)*band
  const start=Math.max(ready,g.depth*band+stagger*ranks.get(g.sync??g.id))
  const window=g.phase??[start,Math.min(1,start+band-stagger)]
  if(!Array.isArray(window)||window.length!==2||!(window[0]>=ready-1e-8&&window[0]<window[1]&&window[1]<=1))conflict(g.id,'指定时间窗无法满足先行部件的净空要求。',{ready,window})
  windows.set(g.id,window)
 }
 if(free.every(g=>!g.phase)){
  const a=Math.min(...free.map(g=>windows.get(g.id)[0])),b=Math.max(...free.map(g=>windows.get(g.id)[1]))
  // Compress only empty intervals. This preserves every overlap and clearance fraction,
  // including a serial chain in which each stage has exactly one ready component.
  let end=a
  const idle=[]
  for(const [l,r] of free.map(g=>windows.get(g.id)).sort((p,q)=>p[0]-q[0])){
   if(l-end>.065*(b-a))idle.push([l,l-end])
   end=Math.max(end,r)
  }
  const clock=x=>x-a-idle.reduce((t,[l,gap])=>t+(x>=l?gap:0),0)
  for(const g of free)windows.set(g.id,windows.get(g.id).map(x=>clock(x)/clock(b)))
 }
 return windows
}
export function timing(groups){
 const moving=groups.filter(g=>!g.fixed),starts={},active=Array(100).fill(false)
 for(const g of moving){
  let last=offset(g,0),started=false
  const travel=Math.hypot(...g.delta)
  for(let i=1;i<=100;i++){
   const p=offset(g,i/100)
   if(p.distanceTo(last)>travel*.0001)active[i-1]=true
   if(!started&&p.length()>travel*.02){(starts[i]??=[]).push(g.id);started=true}
   last=p
  }
 }
 let gap=0,n=0
 for(const x of active.slice(active.indexOf(true),active.lastIndexOf(true)+1))gap=Math.max(gap,n=x?0:n+1)
 return {starts,quietGap:gap/100}
}