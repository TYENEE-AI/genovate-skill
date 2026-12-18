import {Tide} from './generators/enamel.mjs'
import * as gait from './shared/gait.mjs'
import {mechanical} from './generators/mechanical.mjs'
import * as T from 'three'
import {build as generate} from './generators/index.mjs'
import {curve} from './shared/curves.mjs'
import * as pathTools from './vendor/anymachine/path.mjs'
import * as movement from './motion.mjs'
import * as detail from './detail.mjs'
import * as finishing from './finishing.mjs'
import {score,sail,finish} from './layers.mjs'
import {workshop} from './workshop.mjs'
import {assembly} from './assembly.mjs'
import {panel,rail,cap} from './industrial.mjs'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {surface,imageReader,imageWriter} from './texture.mjs'
import {sheet,phrase} from './shape.mjs'
import {sweep,elbow,art,flex,cycle} from './organic.mjs'

export function requireThat(ok,code,message,exit=2){
  if(!ok) throw Object.assign(new Error(message),{code,exit})
}
export function briefOK(b){
  requireThat(b.schemaVersion==='1.0' && /^[a-z][a-z0-9-]{0,60}$/.test(b.id??'') &&
    Number.isSafeInteger(b.revision) && b.revision>0 && Number.isSafeInteger(b.seed) &&
    (b.revision===1? b.parentRevision===null : Number.isInteger(b.parentRevision)&&b.parentRevision>0&&b.parentRevision<b.revision)
    && typeof b.prompt==='string' && b.prompt.trim() && Array.isArray(b.preserve)&&Array.isArray(b.avoid),
    'BRIEF_INVALID','检查 id、版本、父版本、种子、原话与保留项。')
  requireThat(b.behavior?.verb && Number.isFinite(b.behavior.durationSec) && b.behavior.durationSec>0 && b.behavior.trigger,
    'BRIEF_INVALID','请指定主动作、触发器和正数时长。')
  requireThat(['standard','preview','textured'].includes(b.delivery?.profile),'BRIEF_INVALID','请选 standard、preview 或 textured。')
}
export async function readGLB(bytes){
  const head=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  requireThat(bytes.length<=256*1024*1024&&head.getUint32(0,true)===0x46546c67&&head.getUint32(8,true)===bytes.length,'GLB_INVALID','无效 GLB 头')
  const size=head.getUint32(12,true)
  requireThat(size<=32*1024*1024&&size<=bytes.length-20,'GLB_INVALID','无效 GLB 数据段')
  const meta=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+size)))
  requireThat(![...meta.buffers??[],...meta.images??[]].some(v=>v.uri!=null)&&(meta.nodes?.length??0)<=24000,'GLB_INVALID','只允许内嵌资源，节点数不得超限')
  for(const b of meta.buffers??[])requireThat(b.byteLength<=bytes.length,'GLB_INVALID','缓冲区过大')
  return new GLTFLoader().register(imageReader).parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')
}
export async function forma(source,options={}){
  const {exportMesh}=await import('forma-3d')
  const bytes=await exportMesh(source,'glb',{scene:true,unit:'m',...options})
  return (await readGLB(bytes)).scene
}
export function context(brief){
  let seed=brief.seed>>>0
  const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
  const root=new T.Group(),parts=new Map(),channels=[]
  function add(parent,id,obj=new T.Group()){
    requireThat(/^[A-Za-z][A-Za-z_0-9-]*$/.test(id)&&!parts.has(id),'ID_DUPLICATE','节点名无效或重复 '+id)
    obj.name=id
    if(parent)parent.add(obj)
    parts.set(id,obj)
    return obj
  }
  add(null,'body',root)
  const mesh=(parent,id,g,m)=>{
    requireThat(g?.isBufferGeometry&&(Array.isArray(m)?m.length&&m.every(x=>x?.isMaterial):m?.isMaterial),'INVALID_ASSET',id+' 需要有效几何和材质。')
    return add(parent,id,new T.Mesh(g,m))
  }
  const mat=(color,metalness=.15,roughness=.36,emissive=0)=>new T.MeshStandardMaterial({color,metalness,roughness,emissive,side:T.DoubleSide})
  const q=(x,y,z)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ')).toArray()
  const extra=[]
  let current=channels
  function motion(name,duration,register){
    requireThat(current===channels&&typeof name==='string'&&name.trim()&&!extra.some(x=>x.name===name)&&Number.isFinite(duration)&&duration>0,'CLIP_INVALID','片段名或时长无效',4)
    current=[]
    try{register();extra.push({name,duration,channels:current})}finally{current=channels}
  }
  function bone(parent,id,offset){
    requireThat(parent&&offset?.length===3&&offset.every(Number.isFinite),'SKIN_INVALID',id)
    const joint=add(parent,id,new T.Bone())
    joint.position.fromArray(offset)
    return joint
  }
  function skin(parent,id,g,m,bones,weights){
    requireThat(parent===root&&bones.length&&bones.length<=65535&&new Set(bones).size===bones.length&&bones.every(b=>b.isBone&&parts.get(b.name)===b)&&!g.attributes.skinIndex,'SKIN_INVALID',id)
    const pos=g.attributes.position,idx=[],vals=[]
    for(let i=0;i<pos.count;i++){
      const pairs=weights(pos.getX(i),pos.getY(i),pos.getZ(i),i)
      const sum=pairs.reduce((s,p)=>s+p[1],0)
      requireThat(pairs.length>0&&pairs.length<=4&&Number.isFinite(sum)&&sum>0&&pairs.every(([j,w])=>Number.isInteger(j)&&bones[j]&&w>=0),'SKIN_INVALID',id+' @ '+i)
      for(let k=0;k<4;k++){const [j,w]=pairs[k]??[0,0];idx.push(w?j:0);vals.push(w/sum)}
    }
    g.setAttribute('skinIndex',new T.Uint16BufferAttribute(idx,4))
    g.setAttribute('skinWeight',new T.Float32BufferAttribute(vals,4))
    const obj=add(parent,id,new T.SkinnedMesh(g,m))
    root.updateMatrixWorld(true)
    obj.bind(new T.Skeleton(bones))
    return obj
  }
  function key(obj,path,sample){
    requireThat(parts.get(obj.name)===obj && ['position','quaternion','scale','morphTargetInfluences'].includes(path) &&
      !current.some(c=>c.obj===obj&&c.path===path),'BINDING_INVALID','请检查绑定 '+obj.name+'.'+path,4)
    current.push({obj,path,sample})
  }
  const ctx={T,movement,score,sail,finish,panel,rail,cap,add,root,parts,random,mesh,mat,q,key,forma,channels,extra,motion,bone,skin,surface,sheet,phrase,
    sweep,elbow,art,flex:flex.bind(null,key),cycle:cycle.bind(null,key)}
  ctx.mech=mechanical(ctx)
  ctx.body=gait
  ctx.declarations=[]
  ctx.duration=brief.behavior?.durationSec
  ctx.generatorReports=[]
  ctx.generate=spec=>generate(ctx,spec)
  ctx.pathTools=pathTools
  ctx.curve=curve
  ctx.implicit=async(spec,options={})=>{
    const {implicit}=await import('./implicit.mjs')
    const geometry=implicit(spec,{...options,resolution:ctx.proxy?Math.min(32,options.resolution??32):options.resolution})
    ctx.generatorReports.push({kind:'implicit',...geometry.userData.fieldReport})
    return geometry
  }
  ctx.describe=(part)=>ctx.declarations.push(part?.schema?part:{schema:'genovate.artifact/1',parts:[part]})
  ctx.fab=assembly(ctx)
  ctx.craft=Object.assign(workshop(ctx),detail,finishing,{Tide})
  return ctx
}
export function bake(ctx,viewer,brief){
  const hz=brief.behavior.sampleHz??15
  const clips=[{name:viewer.defaultClip,duration:brief.behavior.durationSec,channels:ctx.channels},...ctx.extra].map(({name,duration,channels,knots})=>{
  requireThat(hz>0&&hz<=120&&duration*hz<=36000,'TIME_LIMIT','请降低采样率或缩短片段。',7)
  let n=viewer.behavior?.clip===name?Math.round(duration*viewer.behavior.tickHz):Math.ceil(duration*hz)
  const action=viewer.actions?.find(a=>a.clip===name)
  const refine=action?.control&& !ctx.proxy
  let times=knots??Array.from({length:n+1},(_,i)=>i*duration/n)
  const events=viewer.behavior?.drive?.tasks?.[name]
  if(events&&!knots){
   for(const event of events){
    const time=event.at*duration
    if(!times.some(t=>Math.abs(t-time)<1e-6))times.push(time)
   }
   times.sort((a,b)=>a-b)
  }
  const initial=times.length-1, splits=[]
  for(;;){
  n=times.length-1
  const tracks=channels.map(({obj,path,sample})=>{
    const rot=path==='quaternion',morph=path==='morphTargetInfluences', values=[]
    let prev
    for(const t of times){
      const p=sample(t,t/duration)
      requireThat(Array.isArray(p)&&p.length===(rot?4:morph?obj.morphTargetInfluences?.length:3)&&p.every(Number.isFinite)&&(!rot||Math.abs(Math.hypot(...p)-1)<.001),
        'BAD_POSE',obj.name+'.'+path+' @ '+t+'s',4)
      if(rot){
        const quat=new T.Quaternion().fromArray(p).normalize()
        if(prev&&prev.dot(quat)<0)quat.set(-quat.x,-quat.y,-quat.z,-quat.w)
        prev=quat
        values.push(...quat.toArray())
      }else values.push(...p)
    }
    return new (rot?T.QuaternionKeyframeTrack:morph?T.NumberKeyframeTrack:T.VectorKeyframeTrack)(obj.name+'.'+path,times,values)
  })
  requireThat(tracks.length,'MOTION_STATIC','请给造物本体添加动作。',4)
  if(refine){
    let maxRotation=0,maxLocal=0,worst=0,where
    const add=new Set()
    tracks.forEach((track,j)=>{
      const interp=track.createInterpolant(),{sample,path}=channels[j]
      for(let i=0;i<n;i++){
        const t=(times[i]+times[i+1])/2,a=sample(t,t/duration),b=interp.evaluate(t)
        const rot=path==='quaternion',error=rot?new T.Quaternion().fromArray(a).normalize().angleTo(new T.Quaternion().fromArray(b).normalize())*180/Math.PI:Math.hypot(...a.map((v,k)=>v-b[k]))
        if(rot)maxRotation=Math.max(maxRotation,error)
        else maxLocal=Math.max(maxLocal,error)
        const ratio=error/(rot?.85:.004)
        if(ratio>1)add.add(t)
        if(ratio>worst){worst=ratio;where={channel:track.name,t,error}}
      }
    })
    if(add.size){
      requireThat(splits.length<10&&n+add.size<=36000&&n+add.size<=Math.max(initial*2,Math.ceil(duration*120)),
       'POSE_MISMATCH','请在 '+name+' '+where.channel+' @ '+where.t+'s 检查跳变或按事件分段',4)
      splits.push({...where,added:add.size})
      times=[...times,...add].sort((a,b)=>a-b)
      continue
    }
    action.control.sampling={n,initial,splits,maxRotation,maxLocal}
  }
  return {clip:new T.AnimationClip(name,duration,tracks),times}
  }
  })
  ctx.craft.resolve(clips.map(x=>x.clip))
  for(const {clip,times} of clips)ctx.fab.follow(clip,times)
  if(ctx.fab.items.length){
    // Persist a usable rest pose, including skin joints, even when playback is disabled.
    const mix=new T.AnimationMixer(ctx.root)
    mix.clipAction(clips[0].clip).play();mix.setTime(0);ctx.root.updateMatrixWorld(true)
  }
  return clips.map(x=>x.clip)
}
// Node has Blob but not FileReader. Scope the shim to the isolated build CLI.
import {crc32} from 'node:zlib'
// Keep the original accessors, names and draw ownership. Only identical
// geometry and keyframe payloads can share bytes. Images can be downsampled later.
function shareStreams(glb){
 const n=glb.readUInt32LE(12),doc=JSON.parse(glb.toString('utf8',20,20+n))
 if(!doc.bufferViews?.length)return glb
 const data=glb.subarray(n+28),images=new Set(doc.images?.map(x=>x.bufferView)),parts=[],seen=new Map()
 let size=0
 for(const [i,v] of doc.bufferViews.entries()){
  const start=v.byteOffset??0,b=data.subarray(start,start+v.byteLength)
  const key=images.has(i)?null:crc32(b),old=seen.get(key)
  if(old&&old.data.equals(b)){v.byteOffset=old.offset;continue}
  if(key!=null)seen.set(key,{data:b,offset:size})
  v.byteOffset=size
  const pad=(-b.length)&3
  parts.push(b,Buffer.alloc(pad));size+=b.length+pad
 }
 // Like glTF Transform dedup, collapse only identical typed resources.
 // Preserve names, animation ownership and distinct material instances.
 const compact=rows=>{
  const unique=[],seen=new Map(),ids=rows.map(x=>{
   const key=JSON.stringify(x)
   if(!seen.has(key))seen.set(key,unique.push(x)-1)
   return seen.get(key)
  })
  return {unique,ids}
 }
 if(!doc.extensionsUsed?.some(k=>/compression|instancing|meshopt|mesh_features/.test(k))){
  const views=compact(doc.bufferViews)
  doc.bufferViews=views.unique
  for(const x of [...doc.images??[],...doc.accessors??[]]){
   if(x.bufferView!=null)x.bufferView=views.ids[x.bufferView]
   if(x.sparse)for(const k of ['indices','values'])x.sparse[k].bufferView=views.ids[x.sparse[k].bufferView]
  }
  const {unique,ids}=compact(doc.accessors??[])
  doc.accessors=unique
  for(const m of doc.meshes??[])for(const p of m.primitives){
   if(p.indices!=null)p.indices=ids[p.indices]
   for(const a of [p.attributes,...p.targets??[]])for(const k of Object.keys(a))a[k]=ids[a[k]]
  }
  for(const c of doc.animations??[])for(const a of c.samplers){a.input=ids[a.input];a.output=ids[a.output]}
  for(const s of doc.skins??[])if(s.inverseBindMatrices!=null)s.inverseBindMatrices=ids[s.inverseBindMatrices]
 }
 doc.buffers[0].byteLength=size
 const json=Buffer.from(JSON.stringify(doc)),length=(json.length+3)&~3,head=Buffer.alloc(length+28,32)
 glb.copy(head,0,0,20);head.writeUInt32LE(head.length+size,8);head.writeUInt32LE(length,12)
 json.copy(head,20);head.writeUInt32LE(size,20+length);head.writeUInt32LE(0x004e4942,24+length)
 return Buffer.concat([head,...parts])
}
export async function writeGLB(root,clip){
  const old=globalThis.FileReader
  if(!old)globalThis.FileReader=class{
    async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend()}
  }
  const scene=new T.Scene(),skins=root.children.filter(o=>o.isSkinnedMesh)
  if(skins.length)scene.add(root,...skins)
  try{return shareStreams(Buffer.from(await new GLTFExporter().register(imageWriter).register(writer=>({
    // GLTFExporter assumes the first joint is an ancestor of every other joint.
    // For sibling controls, point to the actual common parent instead.
    afterParse(){
      for(const [i,s] of (writer.json.skins??[]).entries()){
        const joints=writer.skins[i].skeleton.bones
        let parent=joints[0]
        const inside=(o,p)=>o===p||!!o.parent&&inside(o.parent,p)
        while(parent&&!joints.every(b=>inside(b,parent)))parent=parent.parent
        if(parent&&writer.nodeMap.has(parent))s.skeleton=writer.nodeMap.get(parent)
        else delete s.skeleton
      }
    }
  })).parseAsync(skins.length?scene:root,{binary:true,animations:Array.isArray(clip)?clip:[clip]})))}
  finally{
    if(skins.length){scene.remove(root);root.add(...skins)}
    if(!old)delete globalThis.FileReader
  }
}
