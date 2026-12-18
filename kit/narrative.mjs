import * as T from 'three'
import {render} from './concept.mjs'
import {requireThat as check} from './scene.mjs'
export function subjectList(v){
 const list=(v.artifact?.parts??[]).map(p=>({...p,label:p.inspect?.label??v.lab?.markers.find(m=>m.part===p.node)?.label??(p.role&&/[^\x00-\x7F]/.test(p.role)?p.role+' · '+p.id:p.id)}))
 for(const m of v.lab?.markers??[])if(!list.some(p=>p.node===m.part))list.push({node:m.part,id:m.part,label:m.label})
 if(!list.length)list.push({node:v.focusId,id:v.focusId,label:v.focusId})
 return list
}
export function sampler(root,clip){
 const mix=new T.AnimationMixer(root),a=mix.clipAction(clip).setLoop(T.LoopOnce,1)
 a.clampWhenFinished=true;a.play()
 const at=t=>{a.paused=false;mix.setTime(t);root.updateMatrixWorld(true)}
 const close=()=>{mix.stopAllAction();mix.uncacheRoot(root);root.updateMatrixWorld(true)}
 return {at,close}
}
export function capture(root,parts,N){
 const owners=new Map(),by=new Map(parts.map((p,i)=>[p.node,i+1]))
 root.traverse(o=>{if(o.isMesh){let p=o;while(p&&!by.has(p.name))p=p.parent;if(p)owners.set(o,by.get(p.name))}})
 return {owners,ids:new Uint16Array(N*N)}
}
export function buildNarrative(root,clip,v){
 const parts=subjectList(v),part=id=>parts.find(p=>p.id===id||p.node===id)
 const {at,close}=sampler(root,clip),bounds=new T.Box3()
 const peak=v.peakSec??clip.duration*.5
 for(const t of [0,peak,clip.duration]){at(t);bounds.expandByObject(root)}
 const center=bounds.getCenter(new T.Vector3()).toArray(),span=bounds.getSize(new T.Vector3()).length()*1.075
 at(peak)
 const direction=v.camera??[.34,.16,1]
 v.poster=render(root,{span,center,direction,colored:true},'hero',256).png
 if(!v.artifact&&!v.lab){close();return}
 const events=[],focus=part(v.focusId)??parts[0],d=clip.duration
 for(const [i,[t,text]] of v.actions[0].control.events.entries()){
  events.push({id:'cue'+i,source:'author',part:focus.id,fromSec:t,toSec:v.actions[0].control.events[i+1]?.[0]??d,condition:'时间轴',text})
 }
 for(const [i,e] of (v.behaviorEvents??[]).entries())events.push({...e,id:'signal'+i,fromSec:e.tSec,toSec:Math.min(d,e.tSec+1.25),condition:e.signal+(e.down?' ≤ ':' ≥ ')+e.threshold})
 for(const [i,m] of (v.lab?.markers??parts.slice(0,3).map(p=>({part:p.node,label:p.label,at:p.anchors?.tip}))).slice(0,3).entries()){
  const o=root.getObjectByName(m.part),p=part(m.part)
  if(!p||!o)continue
  const points=Array.from({length:61},(_,j)=>{at(j*d/60);return o.localToWorld(new T.Vector3(...m.at??[0,0,0]))})
  const path=points.map(x=>x.distanceTo(points[0])),max=Math.max(...path),iPeak=path.indexOf(max)
  if(max<span*.002)continue
  const cross=path.findIndex(x=>x>=max*.5)
  events.push({id:'move'+i,source:'sampled',fromSec:cross*d/60,toSec:Math.min(d,Math.max(iPeak*d/60,cross*d/60+.3)),part:p.id,signal:'worldDistance',condition:'达到最大位移的一半',value:path[cross],anchor:m.at??[0,0,0],text:m.label+' · 位移过半'})
 }
 check(events.length<=256,'BEHAVIOR_INVALID','事件过多')
 events.sort((a,b)=>a.fromSec-b.fromSec)
 const shots=[0,peak*.55,peak].map((t,i)=>{
  at(t)
  const target=i===0?focus:i===1?part(v.artifact?.handles?.[0]?.part)??part(v.detailId)??focus:part(events.filter(e=>e.source!=='author'&&e.fromSec<=t).at(-1)?.part)??focus
  const obj=root.getObjectByName(target.node)
  const local=new T.Box3().setFromObject(obj)
  const aim=local.isEmpty()?obj.getWorldPosition(new T.Vector3()):local.getCenter(new T.Vector3())
  let best
  for(const dir of i?[direction,[-.57,.31,1],[.2,.83,.65]]:[direction]){
   const f=render(root,{span,center,core:target.node,direction:dir},'hero',96,true)
   const visibility=f.visible??0,cos=new T.Vector3(...dir).normalize().dot(new T.Vector3(...direction).normalize())
   const score=visibility+.16*cos-.5*Number(f.clipped)
   if(!best||score>best.score)best={dir,visibility,score,clipped:f.clipped}
  }
  const wide=!i||best.visibility<.08||best.clipped
  return {time:t,part:target.id,direction:wide?direction:best.dir,aim:wide?center:aim.toArray(),distance:wide?1:i===1?.64:.83,visibility:best.visibility,fallback:!!i&&wide}
 })
 close()
 v.guide={schema:'genovate.explanation/1',clip:clip.name,events,shots}
}
