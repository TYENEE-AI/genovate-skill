// Runtime-facing API. Never pass live Three objects or writable solver state to the host.
import {saveTake} from '../shared/scene-take.mjs'
import {Raycaster,Vector2,Box3,Box3Helper,Vector3} from 'three'

export function connectRuntime({host,cfg,scene,root,canvas,read,play,cam,orbit,camera,lab,task,grips,renderer,el,drawStill,dispose}){
 const ref=host.ref,parts=cfg.artifact?.parts??[],byNode=new Map(parts.map(p=>[p.node,p]))
 const handles=cfg.artifact?.handles??[],t=cfg.sceneTask
 const ray=new Raycaster(),bounds=new Box3(),box=new Box3Helper(bounds,0x60e4cb)
 box.visible=false;box.material.depthTest=false;box.renderOrder=999;scene.add(box)
 let selected=null,last=[],tap,highlight=0
 const targets=t?.responds?t.objects.filter(o=>o.dragAxis&&o.range[1]>o.range[0]):[]
 const copy=x=>structuredClone(x)
 const emit=(type,detail)=>host.event(type,copy({artifact:ref,...detail}))
 function select(id,point,notify=true){
  const p=parts.find(x=>x.id===id),node=p&&root.getObjectByName(p.node)
  if(id!=null&&!node)throw Error('选择已过期，请重新点选')
  selected=node?{instance:p.id,role:p.role,parent:byNode.get(node.parent?.name)?.id,
   hit:point,layer:p.layer,controls:handles.filter(x=>x.part===p.id).map(x=>x.input)}:null
  box.visible=!!node
  if(node){bounds.setFromObject(node,true);highlight=performance.now()+850}
  if(notify)emit('partSelected',{selection:selected})
 }
 canvas.addEventListener('pointerdown',e=>{tap=e.isPrimary&&e.button===0?[e.clientX,e.clientY,e.pointerId]:null},true)
 canvas.addEventListener('pointerup',e=>{
  if(!tap||e.pointerId!==tap[2]||Math.hypot(e.clientX-tap[0],e.clientY-tap[1])>5)return
  tap=null
  const r=canvas.getBoundingClientRect()
  ray.setFromCamera(new Vector2((e.clientX-r.x)*2/r.width-1,1-(e.clientY-r.y)*2/r.height),camera())
  for(const hit of ray.intersectObject(root,true)){
   let o=hit.object,p,hidden=false
   while(o){if(!o.visible)hidden=true;p??=byNode.get(o.name);o=o.parent}
   if(p&&!hidden){select(p.id,hit.point.toArray());return}
  }
  select(null)
 },true)
 const event=e=>{
  const s=task.state
  if(e.op==='adopt')emit('takeAdopted',{source:ref})
  if(e.op==='outcome'||e.op==='release'||e.op==='mode'||e.op==='play'){
   const row={...e,tick:s.tick,position:e.object?s.objects[e.object]:undefined,value:e.channel?s.input[e.channel]:e.value}
   if(e.op!=='outcome')last=[...last.slice(-3),copy(row)]
   emit('interaction',{action:row,status:s.status,result:s.result})
  }
 }
 if(task)task.subscribe(event)
 function context(){
  const c=camera(),s=task?.state,r=read()
  return copy({artifact:ref,selection:selected,
   view:{position:c.position.toArray(),target:orbit.target.toArray(),projection:c.isOrthographicCamera?'orthographic':'perspective',
    fov:c.fov,zoom:c.zoom,viewport:[innerWidth,innerHeight]},
   pose:{clip:r.a.clip,time:r.t,tick:s?.tick,playing:r.playing,exploded:lab.active,amount:lab.amount},
   scene:s&&{goal:t.goal,stimulus:task.stimulus(),status:s.status,result:s.result,objects:s.objects,locks:s.owned,field:t.field,flow:t.flow,sun:t.sun,interference:t.interference,world:t.world,contactPart:s.result?.contactPart},
   recent:last})
 }
 function move(values){
  if(!task?.active||!values||!Object.keys(values).length)return {ok:false,reason:'请先回到可操作的现场'}
  const entries=Object.entries(values)
  for(const [key,u] of entries)if(!targets.some(o=>o.id===key)||!Number.isFinite(u)||u<0||u>1)
   return {ok:false,reason:'不支持该目标或超出 0–1 行程',key}
  return task.move(entries)
 }
 const compatible=host.previous
 if(compatible&&compatible.artifact.id===ref.id&&compatible.scene?.goal===t?.goal&&!compatible.pose.exploded){
  const {position,target}=compatible.view
  const delta=new Vector3(...position).sub(new Vector3(...target))
  if(delta.length()<=orbit.maxDistance&&delta.length()>=orbit.minDistance){
   cam.position.fromArray(position);orbit.target.fromArray(target);orbit.update()
  }
  if(parts.some(p=>p.id===compatible.selection?.instance&&p.role===compatible.selection.role))select(compatible.selection.instance,undefined,false)
 }
 const ready={
  getContext:context,selectPart:select,setEnvironment:move,
  getCapabilities:()=>copy({interaction:t?.interaction,environment:targets.map(o=>o.id),goal:t?.goal,adapts:!!t?.adapts,
    targets:targets.map(o=>({id:o.id,label:o.label,range:o.range,axis:o.dragAxis,center:o.center})),
    parts:parts.map(p=>({id:p.id,role:p.role})),handles:handles.map(h=>h.part),
    explode:!el('whole').hidden,inspect:!el('inside').hidden,record:!!t?.responds,exports:['glb','html']}),
  play:()=>{if(!read().playing)el('play').click()},pause:()=>{if(read().playing)el('play').click()},
  reset:()=>{if(lab.active)lab.exit();task?.update(0);el('reset').click();last=[];select(null)},
  explode:()=>{if(el('whole').hidden)return {ok:false,reason:'没有整机分组'};if(!lab.active)el('whole').click();return {ok:true}},
  restore:()=>{grips?.cancel();lab.exit();if(lab.active)lab.exit();task?.update(0);return {ok:true}},
  getTake:()=>task?.take?copy(saveTake(cfg,task.take)):null,
  capture:()=>{drawStill();return canvas.toDataURL('image/png')},dispose
 }
 return {tick(){
  if(box.visible&&performance.now()>highlight)box.visible=false
 },ready:()=>host.ready(ready)}
}

