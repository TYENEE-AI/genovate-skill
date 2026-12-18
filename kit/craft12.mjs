import {createHash,randomUUID} from 'node:crypto'
import {serialize,deserialize} from 'node:v8'
import fs from 'node:fs'
import path from 'node:path'
import {Vector3} from 'three'
// Geometry and finish rules are role-based. These are defaults, not a list of bodies.
const styles={
 industrial:[.028,.16,.26,1,[0xd9dcd6,0x253138,0xe55726],[0x163643,0xb4c1ba,0xf9bc45],[0x85837c,0x47362f,0x8ae4cf]],
 organic:[.32,.034,.55,.16,[0x698578,0xc8cca5,0xe8dc9e],[0x221749,0x9d697e,0x57ded6],[0xe0a977,0x5b6164,0xb9d23a]],
 biomechanical:[.125,.11,.4,.65,[0x344850,0xadc8b9,0xe2b18b],[0xeae1ca,0x994939,0x212d32],[0x7d8cb5,0x3a3343,0xb6d688]],
 minimal:[.18,.06,.42,.32,[0xf4f0e8,0xa2a7a8,0x3c494b],[0x283037,0xa7aba2,0xbba56e],[0xb7664a,0xf1d6b7,0x512f32]],
 fantasy:[.24,.04,.19,.28,[0x39416c,0x8f6a7f,0xe0e9ce],[0xe1e4d9,0x287484,0xbf7453],[0x365553,0x83c590,0xefd0a2]],
 retro:[.05,.19,.36,.87,[0x564637,0xad894c,0xe4debd],[0x467471,0x222625,0xe7c987],[0x9a3925,0xf3dfbf,0x3b3632]]
}
export function language(design={},role,variant=0){
 const name=design.language?.regions?.[role]??design.language?.primary??'industrial'
 const [edge,seat,roughness,metal,...palettes]=styles[name]??styles.industrial
 const [shell,frame,accent]=palettes[variant]??palettes[0]
 return {name,edge,seat,roughness,metal,shell,frame,accent}
}
export function matchRecipe(rules,{id,role,port,side}){
 const eligible=rules.filter(r=>(!r.module||r.module===id)&&r.role===role&&r.port===port&&(!r.side||r.side===side))
 const exact=eligible.filter(r=>r.module===id&&id),pool=exact.length?exact:eligible
 if(pool.length>1)throw Object.assign(Error('请选择 '+role+' 的制作配方或指定实例'),{code:'PORT_MISMATCH'})
 return structuredClone(pool[0])
}
// Evaluate candidate pairs over all supplied poses. Distance in the project's own units.
export function chooseSeat(candidates,poses,{min,max,clearance=0}){
 if(!(min>0&&max>min&&poses.length))throw Error('缺少行程或姿态')
 const rows=candidates.map(({id,at})=>{
  let margin=Infinity,side=0
  const lengths=[]
  for(const pose of poses){
   const {base,tip,lever,gap=Infinity}=at(pose)
   const v=new Vector3(...tip).sub(new Vector3(...base)),length=v.length()
   lengths.push(length)
   if(!Number.isFinite(length)||!Number.isFinite(lever)||Math.abs(lever)<1e-6||side&&Math.sign(lever)!==side)margin=-Infinity
   side=Math.sign(lever)
   margin=Math.min(margin,length-min,max-length,gap-clearance)
  }
  return {id,margin,lengths}
 })
 const best=rows.filter(x=>x.margin>0).sort((a,b)=>b.margin-a.margin)[0]
 if(!best)throw Object.assign(Error('跨姿态安装座无可用行程，请移动支点'),{code:'MOTION_UNREACHABLE'})
 return best
}
import {collar} from './collar.mjs'
export function production(ctx,brief,genome){
 ctx.collar=(...args)=>collar(ctx,...args)
 const d=brief.design??{},T=ctx.T
 ctx.style=(role,variant)=>language(d,role,variant)
 ctx.recipe=port=>matchRecipe(genome?.craft??[],port)??matchRecipe(Array.isArray(d.craft)?d.craft:[],port)
 ctx.chooseSeat=chooseSeat
 ctx.finishTints={...d.finishTints,...genome?.finishTints}
 ctx.localWork=[]
 const memory=new Map()
 // Only plain static local meshes. All variable dimensions and generator dependencies
 // must be supplied in params. Cache files are private to a trusted host.
 ctx.localGeometry=(id,params,generate)=>{
  const {GENOVATE_CACHE:dir,GENOVATE_ENGINE:engine,GENOVATE_TENANT:tenant}=process.env
  if(!params?.revision||!dir||!tenant||!engine||ctx.proxy)return generate(params)
  const key=createHash('sha256').update(JSON.stringify([engine,tenant,params,generate.toString()])).digest('hex')
  const file=path.resolve(dir,'local',key)
  const row={id,hit:false};ctx.localWork.push(row)
  if(memory.has(key)){row.hit=true;return memory.get(key).clone()}
  try{
   const {index,attrs,groups}=deserialize(fs.readFileSync(file)),g=new T.BufferGeometry()
   for(const [name,array,size,normalized] of attrs)g.setAttribute(name,new T.BufferAttribute(array,size,normalized))
   if(index)g.setIndex(new T.BufferAttribute(index,1))
   g.groups=groups
   if(g.attributes.position?.count){row.hit=true;memory.set(key,g);return g.clone()}
  }catch{}
  const g=generate(params)
  if(!g.isBufferGeometry||Object.keys(g.morphAttributes).length||g.attributes.skinIndex||Object.values(g.attributes).some(a=>a.isInterleavedBufferAttribute)||g.drawRange.count!==Infinity)return g
  const attrs=Object.entries(g.attributes).map(([name,a])=>[name,a.array,a.itemSize,a.normalized])
  fs.mkdirSync(path.dirname(file),{recursive:true})
  const tmp=file+'.'+randomUUID()
  fs.writeFileSync(tmp,serialize({index:g.index?.array,attrs,groups:g.groups}))
  fs.renameSync(tmp,file)
  memory.set(key,g.clone())
  return g
 }
}
