import {Quaternion} from 'three'
// Compare motions in observable units. Each channel is measured against its own
// first frame. Accumulated rotation retains multiple turns across quaternion wraps.
const round=x=>Math.round(x*1e6)/1e6
export function observations(scene,clip,viewer={}){
 const rig=viewer.behavior?.drive,owners=new Map()
 for(const m of rig?.mechanisms??[]){
  for(const k of [m.node,m.shaft,m.carriage,m.wheel,m.rod,m.shoe,...m.followers?.map(f=>f.node)??[],...m.levers?.map(f=>f.node)??[]])if(k)owners.set(k,m.input)
 }
 const motion={}
 for(const t of clip.tracks){
  const [node,type]=t.name.split('.'),angle=type==='quaternion',n=t.getValueSize(),v=t.values
  const step=(i,j)=>angle?new Quaternion().fromArray(v,i*n).normalize().angleTo(new Quaternion().fromArray(v,j*n).normalize())*180/Math.PI:
    Math.hypot(...v.subarray(i*n,i*n+n).map((x,k)=>x-v[j*n+k]))
  const path=[],last=t.times.length-1
  let total=0,peak=0,max=0
  for(let i=0;i<=last;i++){
   if(i)total+=step(i-1,i)
   const d=step(i,0);path.push(d)
   if(d>max+1e-6){peak=i;max=d}
  }
  if(total<1e-5)continue
  const start=path.findIndex(x=>x>=max*.05)
  const recovery=path.findIndex((x,i)=>i>peak&&x<=max*.05)
  motion[t.name]={input:owners.get(node)??null,unit:angle?'deg':type==='position'?'model':'ratio',
   range:round(max),travel:round(total),onset:round(t.times[start]),peak:round(t.times[peak]),recovery:recovery<0?null:round(t.times[recovery]),
   duration:round(clip.duration),step:round(clip.duration/last)}
 }
 const regions={},materials=new Map(),parts=viewer.artifact?.parts??[],edges=viewer.artifact?.edges??[]
 const named=new Set(parts.map(p=>p.node))
 scene.traverse(o=>{if(o.isMesh)for(const m of [o.material].flat()){
  const key=[m.name,m.color?.getHexString(),m.metalness,m.roughness,m.opacity,m.map?.name].join('/')
  if(o.name&&(m.name||named.has(o.name)))regions[o.name]=key
  materials.set(key,(materials.get(key)??0)+1)
 }})
 return {clip:clip.name,motion,regions,structure:{parts:parts.map(x=>x.id+'@'+x.role).sort(),edges:edges.map(e=>e.from.part+'>'+e.type+'>'+e.to.part).sort()},materials:Object.fromEntries([...materials].sort())}
}
export function differences(parent,child){
 const timing=[],amplitude=[],missing=[]
 for(const [name,b] of Object.entries(child.motion)){
  const a=parent.motion[name]
  if(!a||a.unit!==b.unit||child.clip!==parent.clip){missing.push(name);continue}
  for(const k of ['range','travel','onset','peak','duration','recovery']){
   const time=!['range','travel'].includes(k)
   if(a[k]===b[k])continue
   if(a[k]===null||b[k]===null){missing.push(name+'.'+k);continue}
   if(Math.abs(a[k]-b[k])>(time?Math.max(a.step,b.step):Math.max(.0001,a[k]*.0001)))
    (time?timing:amplitude).push({name,input:b.input,metric:k,from:a[k],to:b[k],unit:time?'s':a.unit})
  }
 }
 for(const name in parent.motion)if(!child.motion[name])missing.push(name)
 const diff=(a,b)=>({removed:a.filter(x=>!b.includes(x)),added:b.filter(x=>!a.includes(x))})
 const structure={parts:diff(parent.structure.parts,child.structure.parts),edges:diff(parent.structure.edges,child.structure.edges)}
 const materials=diff(Object.keys(parent.materials),Object.keys(child.materials))
 if(parent.regions&&child.regions)materials.rebound=Object.keys(child.regions).filter(k=>parent.regions[k]&&parent.regions[k]!==child.regions[k]).map(k=>({part:k,from:parent.regions[k],to:child.regions[k]}))
 const changed=x=>x.added.length||x.removed.length
 const status=(available,items)=>!available?'unknown':items?'changed':'preserved'
 const measured=Object.keys(child.motion).some(k=>parent.motion[k]&&parent.clip===child.clip)
 const summary={structure:status(parent.structure.parts.length&&child.structure.parts.length,changed(structure.parts)||changed(structure.edges)),
 timing:status(measured,timing.length),amplitude:status(measured,amplitude.length),materials:status(Object.keys(child.materials).length,changed(materials)||materials.rebound?.length)}
 return {structure,timing,amplitude,materials,missing,summary}
}
