import * as T from 'three'
import {PNG} from 'pngjs'
import {bake,requireThat as check} from './scene.mjs'
import {swatch} from './texture.mjs'
import {construct} from './project.mjs'
import {optional} from './artifact.mjs'
import {proof,enforce} from './proof.mjs'
import {measureScene,enforceFit} from './views.mjs'
import {framing} from './framing.mjs'
import {structure,bodyGeometry} from './morphology.mjs'
// A small CPU z-buffer. Each view uses the same calibration across a family.
const axes={hero:[.34,.16,1],side:[0,0,1],front:[1,0,0],top:[0,1,0]}
export function render(scene,config,view,N=160,maskOnly=false){
 const {span,center,core}=config,depth=new Float32Array(N*N).fill(-Infinity),own=new Uint8Array(N*N),all=new Uint8Array(N*N)
 const pixels=new PNG({width:N,height:N}),camera=new T.OrthographicCamera()
 camera.position.fromArray(config.direction??axes[view]??axes.hero).normalize();if(view==='top')camera.up.set(0,0,-1)
 camera.lookAt(0,0,0);camera.updateMatrixWorld()
 const base=camera.matrixWorldInverse.clone().multiply(new T.Matrix4().makeTranslation(...center.map(x=>-x)))
 if(config.capture)config.capture.matrix=base.toArray()
 const focus=scene.getObjectByName(core??'nonexistent'),family=new Set()
 focus?.traverse(o=>family.add(o))
 let left=N,right=-1,top=N,bottom=-1,clipped=false
 const pt=new T.Vector3(),mat=new T.Matrix4()
 scene.traverse(o=>{
  if(!o.isMesh||!o.visible||config.include&&!config.include.has(o))return
  const g=o.geometry,idx=g.index?.array,count=g.attributes.position.count,pts=new Float32Array(count*3)
  const owner=config.capture?.owners.get(o)??0
  const tex=config.sampleMaps?o.material?.map?.image:null,uv=g.attributes.uv
  const tint=o.material.vertexColors&&!config.gray&&(view==='hero'||config.colored)&&g.attributes.color
  const linear=new T.Color()
  const isCore=family.has(o),color=o.material.color?.clone().convertLinearToSRGB()??new T.Color(.5,.5,.5)
  mat.multiplyMatrices(base,o.matrixWorld)
  const pos=g.attributes.position,rigid=!o.isSkinnedMesh&&!o.morphTargetInfluences
  for(let i=0;i<count;i++){
   if(rigid)pt.fromBufferAttribute(pos,i)
   else o.getVertexPosition(i,pt)
   pt.applyMatrix4(mat)
   const zoom=config.perspective?1/(1-pt.z/(config.perspective*span)):1
   pts[3*i]=N*(.5+pt.x*zoom/span);pts[3*i+1]=N*(.5-pt.y*zoom/span);pts[3*i+2]=pt.z*N*zoom/span
  }
  for(let j=0;j<(idx?.length??count);j+=3){
   const a=(idx?.[j]??j)*3,b=(idx?.[j+1]??j+1)*3,c=(idx?.[j+2]??j+2)*3
   const x=pts[a],y=pts[a+1],z=pts[a+2],bx=pts[b]-x,by=pts[b+1]-y,bz=pts[b+2]-z,cx=pts[c]-x,cy=pts[c+1]-y,cz=pts[c+2]-z
   const det=bx*cy-cx*by
   if(Math.abs(det)<1e-7)continue
   const l=Math.ceil(Math.min(x,x+bx,x+cx)),r=Math.max(x,x+bx,x+cx),t=Math.ceil(Math.min(y,y+by,y+cy)),bot=Math.max(y,y+by,y+cy)
   if(l<0||r>=N||t<0||bot>=N)clipped=true
   const nx=by*cz-bz*cy,ny=bz*cx-bx*cz
   const light=.49+.64*Math.max(0,Math.sign(det)*(config.rim ? .93*nx-.34*ny-.12*det:-.37*nx-.68*ny+.62*det)/Math.hypot(nx,ny,det))
   for(let v=Math.max(0,t);v<=Math.min(bot,N-1);v++)for(let u=Math.max(0,l);u<=Math.min(r,N-1);u++){
    const i=v*N+u,s=((u-x)*cy-(v-y)*cx)/det,w=((v-y)*bx-(u-x)*by)/det
    if(s<0||w<0||s+w>1)continue
    if(isCore)all[i]=1
    if(config.capture?.masks){
     config.capture.masks[owner][i]=1
     if(config.capture.target.has(o))config.capture.isolated[i]=1
     if(config.capture.ends?.has(o))config.capture.near[i]|=config.capture.ends.get(o)
    }
    const d=z+s*bz+w*cz
    if(d<=depth[i])continue
    depth[i]=d;own[i]=+isCore
    if(config.capture){
     config.capture.ids[i]=owner
     if(config.capture.ends)config.capture.visible[i]=config.capture.ends.get(o)??0
     if(config.capture.actual)config.capture.actual[i]=+config.capture.target.has(o)
    }
    left=Math.min(left,u);right=Math.max(right,u);top=Math.min(top,v);bottom=Math.max(bottom,v)
    const p=i*4
    if(maskOnly)continue
    let rgb=!config.gray&&(view==='hero'||config.colored)?[color.r,color.g,color.b]:[.78,.78,.78]
    if(tint){
     const sample=k=>tint.getComponent(a/3,k)*(1-s-w)+tint.getComponent(b/3,k)*s+tint.getComponent(c/3,k)*w
     rgb=linear.setRGB(sample(0),sample(1),sample(2)).multiply(o.material.color).convertLinearToSRGB().toArray()
    }
    if(tex?.data&&uv){
     const sample=k=>uv.array[a/3*2+k]*(1-s-w)+uv.array[b/3*2+k]*s+uv.array[c/3*2+k]*w
     const offset=4*(Math.round(Math.max(0,Math.min(1,sample(0)))*(tex.width-1))+tex.width*Math.round(Math.max(0,Math.min(1,sample(1)))*(tex.height-1)))
     rgb=rgb.map((v,k)=>v*tex.data[offset+k]/255)
    }
    for(let h=0;h<3;h++)pixels.data[p+h]=Math.min(255,Math.round(18+228*light*rgb[h]))
    pixels.data[p+3]=255
   }
  }
 })
 check(right>left&&bottom>top,'EMPTY_VIEW','小样没有落入相机，请检查尺度和中心。')
 const area=depth.reduce((n,z)=>n+Number.isFinite(z),0),sum=x=>x.reduce((a,b)=>a+b,0)
 const mask=Buffer.alloc(512)
 depth.forEach((z,i)=>{if(Number.isFinite(z)){const j=Math.floor(i/N*64/N)*64+Math.floor((i%N)*64/N);mask[j>>3]|=1<<(j%8)}})
 return {png:maskOnly?null:PNG.sync.write(pixels,{deflateLevel:2}).toString('base64'),mask:mask.toString('base64'),clipped,
    bounds:[left/N,top/N,(right+1)/N,(bottom+1)/N],width:(right-left+1)*span/N,height:(bottom-top+1)*span/N,aspect:(right-left+1)/(bottom-top+1),
    fill:area/((right-left+1)*(bottom-top+1)),visible:sum(all)?sum(own)/sum(all):null}
}
export function phases(clip,relay,count){
 if(!relay)return []
 const times=[]
 for(let i=0;i<count;i++){
  const tr=clip.tracks.find(t=>t.name===relay.prefix+i+'.quaternion')
  check(tr,'NO_ADAPTER','找不到传播节点 '+relay.prefix+i)
  const initial=new T.Quaternion().fromArray(tr.values),q=new T.Quaternion()
  let last=0,hit
  for(let k=1;k<tr.times.length;k++){
   const angle=initial.angleTo(q.fromArray(tr.values,k*4))*180/Math.PI
   if(angle>=relay.level){hit=tr.times[k-1]+(tr.times[k]-tr.times[k-1])*(relay.level-last)/(angle-last);break}
   last=angle
  }
  check(hit!=null,'MOTION_UNREACHABLE','第 '+(i+1)+' 片没有打开到可见角度。')
  times.push(hit)
 }
 return times
}
export async function preview(project,genome,{assembly=false,full=false,layout=false,traits=[],plan,sceneTest}={}){
 const {design,config,source}=project,brief=structuredClone(project.brief)
 if(!full)brief.behavior.sampleHz=10
 const {ctx:c,viewer,relations,artifact,checks,motionRegions}=await construct(project,brief,genome,{proxy:!full})
 const clips=bake(c,viewer,brief)
 if(assembly&&c.spec?.inspection?.global){
  const {planGlobal}=await import('./inspection/global.mjs')
  const {plan:assemblyPlan}=planGlobal(c.root,clips,viewer,c.spec.inspection.global)
  viewer.trialAssembly={groups:assemblyPlan.groups.length,reference:assemblyPlan.reference}
 }
 const geometry=plan?.behaviorOnly?bodyGeometry(c.root):undefined
 const protection=full&&optional(source,'protect')
 const evidence=full&&artifact?proof(c.root,clips,artifact,brief.seed):undefined
 if(protection)enforce(protection,optional(source,'baseline'),evidence,'design')
 const recipe=plan??traits.map(k=>project.observation?.traits[k]).find(Boolean)
 const clip=clips.find(x=>x.name===(recipe?.clip??config.clip))||clips[0]
 if(recipe?.clip)check(clip.name===recipe.clip,'NO_EDITABLE_TRAIT','缺少动作 '+recipe.clip+'，请先启用相关部件或换一个方向。')
 if(full&&relations?.rules){
   const inspected=plan?clips.filter(x=>x===clip||plan.extra?.some(y=>y.clip===x.name)):[clip]
   const rules=relations.rules.filter(x=>(plan||x.kind==='sequence')&&(x.clip==='*'||inspected.some(c=>c.name===x.clip)))
   if(rules.length){
     const {evaluate}=await import('./relations.mjs')
     const report=evaluate(c.root,inspected,{hz:Math.min(30,relations.hz??30),rules})
     check(report.status==='passed','MOTION_UNREACHABLE','动作关系未通过 '+report.reports.filter(x=>x.failures).map(x=>x.id).join('、'))
   }
 }
 let tested
 const regions=full&&(motionRegions??optional(source,'motion-regions'))
 if(regions?.length){
  const result=(await import('./inspection/motion-pairs.mjs')).inspectRegions(c.root,clips,viewer,regions)
  check(result.status==='pass','MOTION_CLEARANCE','局部运动有干涉 '+JSON.stringify(result.rows.find(x=>x.first)?.first??'检查对应端口'))
 }
 if(full&&checks?.length){
  const {measureStroke}=await import('./verify.mjs')
  const strokes=clips.flatMap(x=>measureStroke(c.root,x,{viewer,checks}))
  const global=c.spec?.inspection?.global
  if(global){
   const {owners}=await import('./inspection/owners.mjs')
   c.root.updateMatrixWorld(true)
   const data=owners(c.root,artifact,global)
   if(global.schedule!=='legacy')(await import('./inspection/schedule.mjs')).schedule(data)
  }
  tested={depth:'trial',regions:regions?.length??0,strokes:strokes.length,assembly:global?'attachments-and-order':'not-declared',paths:'pending'}
 }
 const shot=observe(c.root,clip,config,genome,{layout,ref:recipe?.skipFit&&!Object.values(c.reference?.details??{}).some(m=>m.spec.tolerance||m.spec.lockedRegions?.length||m.spec.minVisible!=null||m.spec.anchors?.length)?null:c.reference,full,recipe,clips,artifact})
 shot.trial=tested??{depth:'preview'}
 if(viewer.trialAssembly)Object.assign(shot.trial,{assembly:viewer.trialAssembly,paths:'planned'})
 if(full)shot.metrics.actual=(await import('./observations.mjs')).observations(c.root,clip,viewer)
 enforceFit(shot.metrics.reference)
 const quality=full&&optional(source,'quality')
 if(quality&&(quality.relations||quality.rules?.some(r=>r.hard))){
   const {diagnoseScene}=await import('./quality.mjs')
   const q=diagnoseScene({scene:c.root,animations:clips},viewer,brief.revision,quality,shot.metrics.reference)
   check(!q.issues.some(x=>x.hard),'QUALITY_FAILED','候选未通过硬性画面检查 '+q.issues.find(x=>x.hard)?.issue)
 }
 if(layout){
  const kinds=xs=>[...new Set(xs.filter(Boolean))].sort()
  shot.metrics.topology={roles:kinds(artifact?.parts.map(p=>p.role)??[]),edges:kinds(artifact?.edges.map(e=>e.type)??[]),
   joints:kinds(artifact?.parts.map(p=>p.joint?.type)??[]),channels:kinds(clip.tracks.map(t=>t.name.split('.')[1])),depth:structure(c.root,clip).depth}
 }
 if(evidence)shot.metrics.evidence=evidence
 if(plan?.diversity){
   const action=viewer.actions.find(a=>a.clip===clip.name)
   shot.metrics.events=action?.control?.events??action?.beats??viewer.beats
   shot.metrics.structure=structure(c.root,clip)
   shot.metrics.calibration=[config.center,config.direction,plan.focus,plan.track,plan.extra?.map(r=>[r.focus,r.track])]
   if(artifact){
    const graph=shot.metrics.graph={}
    for(const p of artifact.parts)graph['role:'+p.role]=(graph['role:'+p.role]??0)+1
    const roles=new Map(artifact.parts.map(p=>[p.id,p.role]))
    for(const e of artifact.edges){
     const key=['edge',roles.get(e.from.part),e.type,roles.get(e.to.part)].join(':')
     graph[key]=(graph[key]??0)+1
    }
   }
   if(plan.behaviorOnly)shot.metrics.geometry=geometry
 }
 if(recipe?.extra){
   for(const other of recipe.extra){
     const second=clips.find(x=>x.name===other.clip)
     check(second,'NO_EDITABLE_TRAIT','缺少观察动作 '+other.clip)
     const extra=observe(c.root,second,config,genome,{full,recipe:other})
     shot.pictures.push(...extra.pictures)
     shot.masks.push(...extra.masks)
     shot.metrics.views.push(...extra.metrics.views)
     shot.metrics.traces.push(...extra.metrics.traces)
     shot.metrics.trajectory.push(...extra.metrics.trajectory)
     shot.metrics.clipped||=extra.metrics.clipped
   }
 }
 if(recipe?.scan&&clips.length>1)shot.channels=Object.fromEntries(clips.map(x=>[x.name,x.tracks.map(t=>[t.name,...[.12,.28,.5,.74,.92].flatMap(f=>Array.from(t.createInterpolant().evaluate(f*x.duration)))])]))
 shot.metrics.available=clips.map(x=>x.name)
 if(c.sampleColors){
   const data=c.sampleColors()
   if(data)shot.fabric=PNG.sync.write({width:96,height:96,data}).toString('base64')
 }else if(config.fabric){
   const data=swatch(c.parts.get(config.fabric)?.material,96,brief.seed)
   if(data)shot.fabric=PNG.sync.write({width:96,height:96,data}).toString('base64')
 }
 if(sceneTest)shot.encounter=(await import('./scene-design.mjs')).sceneTrial(c,viewer,config,sceneTest)
 return shot
}
import {signalEvents} from './transfer.mjs'
export function observe(scene,clip,config,genome,{layout=false,ref,full=true,recipe,clips=[clip],artifact}={}){
 const mixer=new T.AnimationMixer(scene)
 const fit=ref?measureScene(ref,scene,undefined,clips,artifact):null
 const action=mixer.clipAction(clip)
 action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;action.play()
 const times=phases(clip,config.relay,genome.count),pictures=[],masks=[],views=[]
 const stage=recipe?.seconds??recipe?.phases?.map(t=>t*clip.duration)??config.stage
 const camera=recipe?.view??'hero',trajectory=[],projections=[]
 const local=recipe?.focus
 let region
 if(local){
  const node=scene.getObjectByName(local.node),include=new Set()
  check(node&&Number.isFinite(local.span)&&local.span>0&&local.center?.length===3&&local.center.every(Number.isFinite),'NO_ADAPTER','局部取景需要部件、共同中心和尺度。')
  node.traverse(o=>include.add(o))
  region={include,center:local.center,span:local.span}
 }
 check(Object.hasOwn(axes,camera)&&stage.length>=3&&stage.length<=12&&stage.every(t=>Number.isFinite(t)&&t>=0),'NO_ADAPTER','观察时间或视角无效。')
 const target=recipe?.track&&scene.getObjectByName(recipe.track)
 if(recipe?.track)check(target,'NO_ADAPTER','找不到轨迹观测点 '+recipe.track)
 for(const t of stage){
  action.paused=false;mixer.setTime(Math.min(t,clip.duration));scene.updateMatrixWorld(true)
  if(target)trajectory.push(target.getWorldPosition(new T.Vector3()).toArray())
  if(recipe?.diversity&&(t===stage[0]||t===stage.at(-1))&&!recipe.behaviorOnly){
    for(const view of ['side','top','front'].filter(v=>v!==camera).slice(t===stage[0]?0:1,t===stage[0]?2:3)){
      projections.push(render(scene,{...config,span:config.span*1.25},view,96,true).mask)
    }
  }
  for(const view of layout?['hero','side','front','top']:[camera]){
   const {png,mask,...info}=render(scene,recipe?{...config,...region,colored:true}:config,view,layout||full?256:144)
   pictures.push({view,t,png,clip:clip.name});masks.push(mask);views.push({view,t,clip:clip.name,...info})
  }
 }
 mixer.stopAllAction();mixer.uncacheRoot(scene)
 const main=views.filter(v=>v.view===(layout?'hero':camera)),peak=main.at(-1)
 const metrics={signal:signalEvents(clip,config.signal,genome),clip:clip.name,trajectory,fidelity:full?'full':'proxy',duration:clip.duration,threshold:config.relay?.level,
   midHeight:main[1].height,openHeight:peak.height,restWidth:main[0].width,
   poseChange:distance([masks[0]],[masks[(stage.length-1)*(layout?4:1)]]),openAspect:peak.aspect,coreVisibleAtPeak:peak.visible,openWidth:peak.width,restAspect:main[0].aspect,
   fill:peak.fill,relayFraction:times.length?(Math.max(...times)-Math.min(...times))/clip.duration:0,
   relayTimes:times,clipped:views.some(v=>v.clipped),views}
 if(fit){
   metrics.reference=fit
   for(const [id,entry] of Object.entries(fit.details))metrics['iou.'+id]=entry.clipped?null:entry.iou
 }
 metrics.framing=framing(views)
 if(recipe?.diversity)metrics.projections=projections
 metrics.traces=target?[{clip:clip.name,view:camera,part:recipe.track,points:trajectory.slice()}]:[]
 return {metrics,pictures,masks}
}
export function distance(a,b){
 let shared=0,union=0
 for(let i=0;i<a.length;i++){
  const x=Buffer.from(a[i],'base64'),y=Buffer.from(b[i],'base64')
  for(let k=0;k<x.length;k++){
   for(let n=x[k]&y[k];n;n&=n-1)shared++
   for(let n=x[k]|y[k];n;n&=n-1)union++
  }
 }
 return 1-shared/Math.max(1,union)
}
