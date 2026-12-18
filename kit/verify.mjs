import * as T from 'three'
import {checkMaps} from './texture.mjs'
import {requireThat as check,readGLB} from './scene.mjs'

export function inspect(root){
  const names=new Set(),geometries=new Set()
  root.traverse(o=>{
    if(o.name){
      check(!names.has(o.name),'ID_DUPLICATE',o.name)
      names.add(o.name)
    }
    if(!o.isMesh||geometries.has(o.geometry))return
    geometries.add(o.geometry)
    const g=o.geometry,{position,normal,color}=g.attributes
    check(position?.count>=3&&normal?.count===position.count&&position.array.every(Number.isFinite)
      &&normal.array.every(Number.isFinite)&&(!g.index||g.index.array.every(i=>i>=0&&i<position.count))
      &&(!color||color.array.every(x=>x>=0&&x<=1)), 'GEOMETRY_FAILED','检查位置、法线、索引或颜色 '+o.name,3)
    g.computeBoundingBox()
    check(g.boundingBox.getSize(new T.Vector3()).length()>1e-7,'GEOMETRY_FAILED','空网格 '+o.name,3)
  })
  check(geometries.size,'GEOMETRY_FAILED','没有可见网格。',3)
  return names
}

export function bindings(names,viewer,clips,duration){
  const actions=viewer.actions
  check(viewer.title&&names.has(viewer.focusId)&&(!viewer.detailId||names.has(viewer.detailId)),'PIVOT_MISSING','检查焦点与近看节点',3)
  check(clips.length&&clips[0].name===viewer.defaultClip&&Math.abs(clips[0].duration-duration)<.001&&new Set(clips.map(c=>c.name)).size===clips.length,'CLIP_INVALID','片段名或时长不一致',4)
  check(actions?.length===clips.length&&new Set(actions.map(a=>a.id)).size===actions.length,'ACTION_INVALID','每个片段需要独立动作',4)
  clips.forEach((c,i)=>{
    const a=actions[i],d=c.duration,beats=a.beats??(!i&&viewer.beats)
    check(a.id&&a.label&&a.feedback&&a.clip===c.name&&Number.isFinite(a.startSec)&&a.startSec>=0&&a.startSec<d&&
      (a.peakSec==null||a.peakSec>=0&&a.peakSec<=d)&&beats?.length&&beats.every(([t,label],j)=>t>=0&&t<d&&label&&(j?t>beats[j-1][0]:t===0)),
      'ACTION_INVALID','检查动作、节拍和起始时间 '+c.name,4)
  })
}
function value(track,t){
  return Array.from(track.createInterpolant().evaluate(t))
}
function delta(a,b,rot=false){
  if(rot){
    const unit=p=>new T.Quaternion().fromArray(p).normalize()
    return T.MathUtils.radToDeg(unit(a).angleTo(unit(b)))
  }
  return Math.hypot(...a.map((x,i)=>x-b[i]))
}
export async function validate(bytes,plan,source){
  const {scene,animations,parser}=await readGLB(bytes).catch(e=>{check(false,'GLB_INVALID',e.message,5)})
  const names=inspect(scene)
  const evidence=plan.viewer.artifact?(await import('./proof.mjs')).proof(scene,animations,plan.viewer.artifact,plan.viewer.seed):undefined
  bindings(names,plan.viewer,animations,plan.duration)
  if(plan.clips)check(plan.clips.length===animations.length&&plan.clips.every((c,i)=>c.name===animations[i].name&&Math.abs(c.duration-animations[i].duration)<.001),'CLIP_INVALID','清单与片段不一致',4)
  const data=parser.json
  const textureMaps=checkMaps(scene,data,plan)
  check(!data.images?.some(x=>x.uri)&&!data.buffers?.some(x=>x.uri),'GLB_INVALID','资源必须内嵌。',5)
  if(!source||plan.assembly?.length||source?.modules){
    const {default:validator}=await import('gltf-validator')
    const {issues}=await validator.validateBytes(bytes)
    check(!issues.numErrors&&!issues.numWarnings,'GLB_INVALID',JSON.stringify(issues.messages.filter(x=>x.severity<2).slice(0,3)),5)
  }
  const skins=[],morphs=[],observations=[],clips=[]
  scene.traverse(o=>{
    if(o.isSkinnedMesh){
      const {skinIndex:j,skinWeight:w,position:p}=o.geometry.attributes,b=o.skeleton
      check(b.bones.length&&b.bones.every(x=>x.isBone)&&b.boneInverses.length===b.bones.length&&b.boneInverses.every(m=>m.elements.every(Number.isFinite)&&Math.abs(m.determinant())>1e-12)&&
        j.itemSize===4&&w.itemSize===4&&p.count===w.count&&p.count===j.count&&j.array.every(k=>k>=0&&k<b.bones.length)&&w.array.every(v=>v>=0&&Number.isFinite(v)),'SKIN_INVALID',o.name,4)
      for(let i=0;i<w.count;i++)check(Math.abs(w.getX(i)+w.getY(i)+w.getZ(i)+w.getW(i)-1)<1e-4,'SKIN_INVALID',o.name+' @ '+i,4)
      skins.push({part:o.name,joints:b.bones.length,vertices:p.count})
    }
    const count=o.morphTargetInfluences?.length
    if(!count)return
    const targets=o.geometry.morphAttributes
    check(animations.some(c=>c.tracks.some(t=>t.name===o.name+'.morphTargetInfluences'&&t.getValueSize()===count))&&
      ['position','normal'].every(k=>targets[k]?.length===count&&targets[k].every(a=>a.array.every(Number.isFinite))),'BINDING_INVALID',o.name+' 缺少形变或权重。',4)
    morphs.push({part:o.name,targets:count})
  })
  if(plan.baked?.skins)check(JSON.stringify(skins)===JSON.stringify(plan.baked.skins),'SKIN_INVALID','蒙皮清单与实模不符',4)
  for(const [i,clip] of animations.entries()){
    const byName=new Map(clip.tracks.map(t=>[t.name,t]))
    for(const track of clip.tracks){
      const path=track.name
      check(names.has(path.split('.')[0])&&track.validate()&&track.times.length>1,'BINDING_INVALID',path,4)
      if(plan.viewer.actions[i].control?.loop!==false)check(delta(value(track,0),value(track,clip.duration),path.endsWith('.quaternion'))<(path.endsWith('.quaternion')?.5:.001),'LOOP_SEAM',path,4)
    }
    for(const {obj,path,sample} of (i?source?.extra[i-1]:source)?.channels??[]){
      const name=obj.name+'.'+path,track=byName.get(name)
      check(track,'BINDING_INVALID',name,4)
      for(const j of [0,Math.floor(track.times.length/2),track.times.length-1]){
        const t=track.times[j]
        check(delta(sample(t,t/clip.duration),value(track,t),path==='quaternion')<(path==='quaternion'?.05:.0002),'POSE_MISMATCH',name+' @ '+t,4)
      }
    }
    observations.push(...measureStroke(scene,clip,plan,byName))
    clips.push({name:clip.name,duration:clip.duration,tracks:clip.tracks.length})
  }
  check(observations.length===plan.checks.length,'CLIP_INVALID','存在未绑定的动作检查',4)
  for(const target of plan.shading??plan.baked?.shading??[]){
    const a=scene.getObjectByName(target.part)?.geometry?.attributes.color
    check(a&&a.count===target.vertices&&Math.abs(a.array.reduce((x,y)=>x+y,0)/a.array.length-target.mean)<.0001,'OCCLUSION_INVALID','顶点遮蔽回读失败 '+target.part,5)
  }
  for(const item of plan.assembly??[]){
    const o=scene.getObjectByName(item.id)
    check(o&&o.parent?.name===item.parent&&o.userData.function===item.role,'ASSEMBLY_INVALID','分件角色或父级不符 '+item.id,4)
  }
  const relations=plan.relations?(await import('./relations.mjs')).evaluate(scene,animations,plan.relations):{status:'not_declared'}
  if(relations.status==='failed'){
    const e=relations.reports.find(r=>r.failures)
    throw Object.assign(Error(e.clip+' / '+e.id+' @ '+e.first+'s '+e.message),{code:'RELATION_FAILED',exit:4,details:relations})
  }
  return {relations,evidence,asset:'passed',motion:'passed',tracks:clips.reduce((s,c)=>s+c.tracks,0),clips,observations,textureMaps,morphs,skins}
}

export function measureStroke(scene,clip,plan,byName=new Map(clip.tracks.map(t=>[t.name,t]))){
    const observations=[]
    const tests=plan.checks?.filter(c=>(c.clip??plan.viewer.defaultClip)===clip.name)
    check(tests?.length,'MOTION_STATIC','缺少片段动作检查 '+clip.name,4)
    const mix=new T.AnimationMixer(scene),anim=mix.clipAction(clip)
    anim.setLoop(T.LoopOnce,1);anim.clampWhenFinished=true;anim.play()
    for(const {part,path='quaternion',times,min,axis,sign=1,vertex} of tests){
      const isPoint=path==='vertex'||path==='skinVertex',o=scene.getObjectByName(part)
      check(o&&part!=='body'&&(isPoint||byName.has(part+'.'+path))&&min>0&&times.length===2&&times.every(t=>t>=0&&t<=clip.duration+.00001),'MOTION_STATIC',part+' 无有效局部动作目标。',4)
      const [a,b]=times.map(t=>{
        if(!isPoint)return value(byName.get(part+'.'+path),t)
        check((path==='skinVertex'?o.isSkinnedMesh:o.morphTargetInfluences)&&Number.isInteger(vertex)&&vertex>=0&&vertex<o.geometry.attributes.position.count,'BINDING_INVALID',part+' 顶点编号无效。',4)
        anim.paused=false;mix.setTime(t);scene.updateMatrixWorld(true)
        return o.getVertexPosition(vertex,new T.Vector3()).toArray()
      })
      const actual=axis==null?delta(a,b,path==='quaternion'):(b[axis]-a[axis])*sign
      check(actual>=min,'MOTION_STATIC',clip.name+' '+part+' 变化量 '+actual+' 应至少达到 '+min,4)
      observations.push({part,clip:clip.name,actual,min})
    }
    mix.stopAllAction()
    mix.uncacheRoot(scene);scene.updateMatrixWorld(true)
    return observations
}
