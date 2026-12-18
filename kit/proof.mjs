import {createHash} from 'node:crypto'
import {requireThat as check} from './scene.mjs'
import {swatch} from './texture.mjs'
import {validateParts} from './artifact.mjs'
const digest=x=>createHash('sha256').update(ArrayBuffer.isView(x)?x:JSON.stringify(x)).digest('hex')
const numbers=a=>a?.toArray().map(x=>+x.toFixed(7))
// Compute before any mixer or measurement can change the local rest pose.
export function proof(root,clips,artifact,seed){
 if(!artifact)return
 const nodes=new Map(),used=new Map()
 root.traverse(o=>nodes.set(o.name,o))
 validateParts(artifact,n=>nodes.get(n),clips)
 const bytes=a=>{
  if(!a)return null
  if(!used.has(a))used.set(a,digest(a))
  return used.get(a)
 }
 function materials(m){
  if(!used.has(m)){
   const maps=['map','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap'].map(k=>{
    const t=m[k]
    return t?[bytes(t.image?.data),t.image?.width,t.image?.height,numbers(t.repeat),numbers(t.offset),t.rotation,t.channel]:null
   })
   used.set(m,digest([m.name,numbers(m.color),numbers(m.emissive),m.emissiveIntensity,m.metalness,m.roughness,m.opacity,m.transparent,m.side,m.alphaTest,numbers(m.normalScale),maps,bytes(swatch(m,48,seed))]))
  }
  return used.get(m)
 }
 const evidence={}
 for(const p of artifact.parts){
  const rootPart=nodes.get(p.node),geometry=[],material=[],bindings=[],members=new Set()
  rootPart.traverse(o=>{
   members.add(o.name)
   const g=o.geometry
   geometry.push([o.name,o===rootPart?null:[o.parent.name,numbers(o.position),numbers(o.quaternion)],numbers(o.scale),g&&[bytes(g.index?.array),bytes(g.attributes.position?.array),bytes(g.attributes.normal?.array),g.morphTargetsRelative,...Object.values(g.morphAttributes).flat().map(a=>bytes(a.array))]])
   if(o.isMesh){
    material.push([o.name,bytes(g.attributes.uv?.array),bytes(g.attributes.color?.array),g.groups,...[o.material].flat().map(materials)])
    if(o.skeleton)bindings.push([o.name,o.skeleton.bones.map(b=>b.name),bytes(g.attributes.skinWeight?.array),bytes(g.attributes.skinIndex?.array),o.skeleton.boneInverses.map(numbers)])
   }
  })
  const motion=clips.map(c=>[c.name,c.duration,c.tracks.filter(t=>members.has(t.name.split('.')[0])).map(t=>[t.name,bytes(t.times),bytes(t.values),t.getInterpolation()])])
  const links=artifact.edges.filter(e=>[e.from.part,e.to.part].includes(p.id))
  evidence[p.id]={geometry:digest(geometry),material:digest(material),binding:digest([p.node,p.parent,p.anchors,p.joint,p.role,links,bindings]),motion:digest(motion),meshes:material.length,tracks:motion.reduce((n,c)=>n+c[2].length,0)}
 }
 return evidence
}
export function enforce(spec,baseline,actual,stage){
 if(!spec)return []
 check(spec.schema==='genovate.protect/1'&&Array.isArray(spec.locks)&&spec.locks.length<=256,'LOCK_CONFLICT','保护清单格式错误。')
 return spec.locks.map(({kind,part,revision})=>{
  const before=baseline?.[stage]?.[part],after=actual?.[part]
  const valid=['geometry','material','binding','motion'].includes(kind)&&before&&after&&before[kind]===after[kind]&&
    (kind==='binding'||(kind==='motion'?after.tracks:after.meshes)>0)&&(revision==null||revision===baseline.revision)
  check(valid,'LOCK_CONFLICT',stage+' 未能保留 '+part+' / '+kind+'，原件未变。')
  return {part,kind,stage,digest:after[kind]}
 })
}
