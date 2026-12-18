// A socket describes space deliberately left by the author. The search picks
// the member, the support and its response separately; no per-child build code.
export function changes(spec,current=[]){
 const {sockets=[],members=[]}=spec??{}
 const proposals=[]
 for(const [index,s] of sockets.entries()){
  if(current.some(x=>x.slot===s.id))continue
  for(const member of members){
   if(s.accept&&!s.accept.includes(member))continue
   proposals.push([...current,{member,slot:s.id,reverse:!!(index%2)}])
  }
 }
 for(const [i,a] of current.entries()){
  const other=current.filter((_,j)=>i!==j)
  for(const s of sockets){
   if(current.some(x=>x.slot===s.id)||s.accept&&!s.accept.includes(a.member))continue
   proposals.push([...other,{...a,slot:s.id}])
  }
  proposals.push(other)
 }
 return proposals
}
export function grow(c,spec,{part,put,drive,mechanisms,responses,inputs}){
 for(const gene of c.genome?.growth??[]){
  const {member,slot,reverse}=gene,s=spec?.sockets?.find(o=>o.id===slot)
  const src=c.parts.get(member),m=mechanisms.find(m=>m.node===member)
  const bad=()=>{throw Object.assign(Error('接口无法承接该活动件 '+slot),{code:'PORT_MISMATCH'})}
  if(!s||!spec.members.includes(member)||s.accept&&!s.accept.includes(member)||!src||!m||!['slide','hinge'].includes(m.type)||!c.parts.has(s.parent)||!src.children.length||src.children.some(o=>!o.isMesh||o.isSkinnedMesh))bad()
  const uid='bud_'+slot,scale=s.scale??1
  if(c.parts.has(uid)||!(scale>0&&scale<=2))bad()
  const node=part(uid,s.label??slot,s.at,s.out,s.parent,s.order??1)
  for(const [i,o] of src.children.entries()){
   const q=put(node,uid+'_'+i,o.geometry,o.material,o.position.toArray())
   q.quaternion.copy(o.quaternion);q.scale.copy(o.scale)
  }
  node.scale.setScalar(scale)
  const r=responses.find(r=>r.input===m.input)
  if(!r)bad()
  const gain=s.gain??(m.type==='slide'?scale:1),axis=s.axis??m.axis
  const curve=r.curve.map(([u,v])=>[u,reverse?1-v:v])
  const delay=Math.min(.42,(r.lag??.12)*(reverse?1.6:.72))
  drive(node,uid+'Drive',m.type,axis,m.min*gain,m.max*gain,delay,curve)
  const parent=inputs.find(i=>i.id===m.input)
  if(parent?.stages?.default)inputs.at(-1).stages.default=parent.stages.default.map(([u,v])=>[u,reverse?1-v:v])
  responses.at(-1).object=r.object
 }
}
