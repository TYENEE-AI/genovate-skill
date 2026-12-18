import {rewrite,checkOrganization,distances} from './organism.mjs'
import {tidePose,tideStep} from './tidal.mjs'
import {worlds} from './world.mjs'

const treatments={
 iceSea:['reservoir','增厚储能囊',.31,.061,.45],
 cave:['sensor','分出回声须',.59,.046,.27],
 gale:['relay','增加折叠铰带',.27,.035,.52],
 orbit:['sensor','伸出探测支点',.51,.058,.33],
 terminator:['collector','长出双层集光带',.37,.072,.57]
}
export function mechanism(g){
 if(!Object.hasOwn(worlds,g.world)||![g.rest,g.lag,g.recovery??.43,g.opacity].every(v=>Number.isFinite(v)&&v>=0&&v<=1)||g.lag<=0||!(g.recovery??.43))throw Error('环境或节律参数越界')
 return {type:'mantle',graph:checkOrganization(g.graph),world:{id:g.world,radius:g.radius??2.6},lag:g.lag,rest:g.rest,recovery:g.recovery??.43}
}
export function adapt(base,mark,world,round=0,locks=[]){
 const [role,title,recovery,lag,opacity]=treatments[world]
 const source=base.graph.nodes
 const ids=new Set(source.map(x=>x.id))
 const uid=s=>{let i=ids.size;while(ids.has(s+i))i++;return s+i}
 const parent=source.findLast(x=>x.role==='sensor'&&!locks.includes(x.id))
 const edges=base.graph.edges.filter(([a,b])=>![a,b].some(x=>locks.includes(x))&&source.find(n=>n.id===a).size>.49)
 if(!edges.length)return []
 const candidates=[],seen=new Set()
 const rest=mark.world==='iceSea'?Math.min(.88,base.rest+(1-base.rest)*mark.silhouette.contraction):base.rest
 const names={Branch:'接入支路',Split:'分工接力',Duplicate:'复制移接',Mirror:'镜像分支',Fuse:'共用承点',Relocate:'偏置生长',Remove:'删减旁路',Differentiate:'改变职能'}
 // Stay near the parent, change the route, and challenge a body assumption.
 const offer=(ops,k,caption)=>{
  try{
   const graph=rewrite(base.graph,ops,locks)
   const key=JSON.stringify([graph.nodes.map(x=>[x.id,x.role,x.r,x.z]),graph.edges])
   if(seen.has(key)||Object.keys(distances(graph)).length!==graph.nodes.length)return false
   seen.add(key)
   const g={...base,graph,world,rest,opacity,recovery:recovery*(1+.15*k),lag:lag*(1+.18*k),
    palette:k===0?base.palette??[worlds[world].tint,0xfbac5c,0xf7e8ab]:k===1?[worlds[world].tint,0x3e5065,0xd8eae3]:[0x384b56,0xedb471,worlds[world].tint]}
   candidates.push({title:caption,ops,design:g});return true
  }catch(e){if(e.code!=='ORGANIZATION_INVALID')throw e;return false}
 }
 const near=edges.find(([a])=>source.find(x=>x.id===a).role!==role)
 const ops=near?[{op:'Differentiate',from:near[0],role}]:[]
 offer(ops,0,'保留轮廓 · '+(near?title:'适应节律'))
 for(let k=1;k<=2;k++){
  const kinds=k===1?['Branch','Split','Relocate','Duplicate']:['Fuse','Remove','Mirror','Relocate']
  let accepted=false
  for(let i=0;i<kinds.length&&!accepted;i++){
   const op=kinds[(round+i)%kinds.length]
   for(let j=0;j<edges.length&&!accepted;j++){
    const [a,b]=edges[(round*3+j+2+k*3)%edges.length],node=source.find(x=>x.id===a)
    const id=uid('bud'),at={a:node.a+(k===1?-.18:.09),z:node.z+(k===1?-.52:.45),r:node.r+.59}
    const o={op,from:a}
    if(op==='Relocate'){
     if(b===base.graph.source||a===base.graph.source)continue
     o.from=b;o.to=base.graph.source;o.at=at
    }else if(op==='Fuse'){if(b===base.graph.source)continue;o.to=b}
    else if(op!=='Remove'){
     Object.assign(o,{id,at})
     if(op==='Branch'){o.to=b;o.junction=uid('port')}
     if(op==='Mirror'){o.at={r:node.r+.32,z:node.z+.21};o.to=a}
     if(op==='Duplicate'){o.from=parent?.id??a;o.to=a}
    }
    const edits=[o]
    if(o.id&&source.find(x=>x.id===o.from).role!==role)edits.push({op:'Differentiate',from:id,role})
    accepted=offer(edits,k,names[op]+' · '+(o.id?title:worlds[world].label+'响应'))
   }
  }
 }
 return candidates
}
// Re-run the very same pulse on the ancestor, a morphology-only variant and
// the proposed controls. Values are geometric / temporal proxies, not fitness.
export function trial(design,input){
 const m=mechanism(design),s={pressure:.12,outer:.12,inner:.12,clock:input.clock,world:design.world,
  rock:input.rock,sourceX:input.sourceX,sourceY:input.sourceY,strength:input.strength,origin:m.graph.source,energy:1,age:0}
 let exposed=0,area=0,arrival=0,returnMs=null,reach=0,peak=0
 for(let i=0;i<180;i++){
  s.pressure=i<50?.93:.12
  tideStep(m,s,1/60)
  const samples=tidePose(m,s,()=>{})
  if(i===49){
   for(const [j,p] of samples.entries()){
    const n=m.graph.nodes[j]
    area+=p.open*n.size*n.size
    exposed+=p.energy*p.open*n.size*n.size
    arrival=Math.max(arrival,p.lag)
    reach=Math.max(reach,Math.hypot(...p.local)+(n.role==='sensor'?1.15:0))
   }
  }
  peak=Math.max(peak,...samples.map(x=>x.energy))
  if(i>=50&&returnMs==null&&s.outer<.201)returnMs=Math.round((i-49)*1000/60)
 }
 return {exposure:+exposed.toFixed(3),opening:+area.toFixed(2),signalMs:Math.round(arrival*1000),restoreMs:returnMs,reach:+reach.toFixed(2),peak:+peak.toFixed(3)}
}
export function compare(parent,child,input){
 return [ {...parent,world:child.world},{...child,lag:parent.lag,recovery:parent.recovery},child].map(x=>trial(x,input))
}
