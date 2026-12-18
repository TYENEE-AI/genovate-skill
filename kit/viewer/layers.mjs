import * as T from 'three'
import {separation,offset} from '../shared/separation.mjs'
import {explodePlan} from '../shared/explode.mjs'
const el=id=>document.getElementById(id)
const words={skin:'表皮',structure:'结构',core:'核心',drive:'驱动',joint:'连接',link:'连接',shell:'外壳',membrane:'薄膜',signal:'信号',connector:'连接',detail:'细部',body:'主体'}
export function layers({root,cfg,parts,span,play,scene,cam,orbit,reduced,selected,alignPose}){
 const map=new Map(parts.map(p=>[p.node,p])),visible=new Map(),meshOwners=new Map(),hidden=new Set()
 const box=el('layers'),slider=el('explode'),isolate=el('isolate'),related=el('related')
 const data=cfg.enabled?.inspection93===false?null:cfg.inspectionPlan,spread=el('spread')
 let plan,solo=false,active,auto=0,last,amount=0,lastAmount=0,interrupt=false,base,lines=[],faded=[]
 function stop(){auto=0;spread.textContent=+slider.value>=100?'自动装回':+slider.value>0?'继续拆开':'看它拆开'}
 function dispose(){
  for(const {line} of lines){scene.remove(line);line.material.dispose();line.geometry.dispose()}
  lines=[]
  for(const {o,m,t} of faded){if(o.material===t)o.material=m;t.dispose()}
  faded=[]
 }
 function select(){
  const id=map.get(selected())?.id
  const chosen=data?.local[id]??Object.values(data?.local??{}).find(p=>p.groups.some(g=>g.local&&g.parts.includes(id)))??data?.local[data?.active]
  if(chosen===active&&plan)return
  if(active&&chosen&&active!==chosen){
   slider.value=0;amount=0;lastAmount=0
   if(base&&!interrupt){cam.position.copy(base.pos);orbit.target.copy(base.target);orbit.update()}
  }
  plan?.restore();dispose();active=chosen;stop()
  if(!data)plan=explodePlan(root,parts,span,cfg.camera)
  else if(!chosen)plan={entries:[],reason:data.reason,apply(){},restore(){}}
  else{
   plan=separation(root,parts,chosen)
   const goal=parts.find(p=>p.id===chosen.goal.part)
   plan.localFocus=Object.keys(data.local).length>1?root.getObjectByName(goal.node):null
   for(const g of chosen.groups){
    if(g.peel)for(const [o,p] of meshOwners)if(g.parts.includes(p.id)&&!Array.isArray(o.material)){
     const m=o.material,t=m.clone();t.transparent=true;t.depthWrite=false;o.material=t;faded.push({o,m,t,g})
    }
    if(!g.delta.some(Boolean))continue
    const geo=new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3()])
    const pivot=root.getObjectByName(parts.find(p=>p.id===(g.mount?.part??g.parts[0])).node)
    const local=pivot.worldToLocal(new T.Vector3(...g.origin))
    const line=new T.Line(geo,new T.LineDashedMaterial({color:cfg.accent??'#92e6da',dashSize:span*.012,gapSize:span*.006,opacity:.91,transparent:true,depthWrite:false,depthTest:false}))
    line.visible=false;line.frustumCulled=false;line.renderOrder=4
    scene.add(line);lines.push({line,g,pivot,local})
   }
  }
  slider.parentNode.hidden=!plan.entries.some(e=>e.delta.lengthSq()||e.g?.peel)
  spread.hidden=!active||slider.parentNode.hidden||reduced
  el('reason').textContent=active?.reason??data?.reason??plan.reason??''
 }
 function update(){
  const now=performance.now()
  if(auto){
   amount=T.MathUtils.clamp(amount+auto*Math.min(80,now-last)/2900,0,1);last=now
   slider.value=Math.round(100*amount)
   if(amount===1||!amount)stop()
  }else amount=+slider.value/100
  plan?.apply(amount)
  for(const {line,g,pivot,local} of lines){
   const d=offset(g,amount),a=pivot.localToWorld(local.clone())
   if(!g.mount)a.sub(d)
   line.visible=!solo&&d.lengthSq()>1e-9
   if(line.visible){
    const p=line.geometry.attributes.position
    p.setXYZ(0,...a.toArray());p.setXYZ(1,...a.add(d).toArray());p.needsUpdate=true
    line.computeLineDistances()
   }
  }
  for(const {o,t,m,g} of faded){
   if(o.material===m||o.material===t)o.material=amount>0?t:m
   t.opacity=m.opacity*(1-(active.mode==='peel'?.945:1)*T.MathUtils.smootherstep(amount,g.phase[0],g.release))
  }
  if(active&&base&&!interrupt&&(amount>0||lastAmount>0)){
   const s=T.MathUtils.smootherstep(amount,0,1)
   const distance=base.pos.distanceTo(base.target)
   const center=plan.localFocus?plan.localFocus.getWorldPosition(new T.Vector3()):new T.Vector3(...active.frame.center)
   const d=plan.localFocus?Math.min(1,Math.max(.48,active.frame.span/span*.42)):Math.max(.87,active.frame.span/(span*1.52))
   orbit.target.copy(base.target).lerp(center,s)
   cam.position.copy(base.pos).sub(base.target).normalize().multiplyScalar(distance*(1+(d-1)*s)).add(orbit.target);orbit.update()
  }
  if(active&&amount>0){
   const steps=active.groups.filter(g=>g.peel||g.delta.some(Boolean)),current=steps.filter(g=>amount>=g.phase[0]&&amount<=g.phase[1])
   const label=g=>{const p=parts.find(p=>p.id===g.parts[0]);return p.inspect?.label??p.role}
   const text=amount>=1?'已展开，拖回即可装好':current.slice(0,2).map(g=>(g.peel?'淡出 · ':'移开 · ')+label(g)).join('，')
   if(text)el('stepName').textContent=text
  }else el('stepName').textContent=''
  if(!auto&&amount!==lastAmount)stop()
  lastAmount=amount;el('percent').textContent=slider.value+'%'
 }
 orbit.addEventListener('start',()=>{interrupt=true;stop()})
 function align(){
  if(active&&alignPose?.()){
   plan?.restore();plan=null
   select()
   el('reason').textContent='已对准拆解姿态，退出时回到刚才的动作。'+(active?.reason??'')
  }
 }
 spread.onclick=()=>{
  if(auto)return stop()
  play(false);align();last=performance.now();amount=+slider.value/100;auto=amount>=1?-1:1;spread.textContent='暂停'
 }
 root.traverse(o=>{
  if(!o.isMesh)return
  visible.set(o,o.visible)
  let x=o;while(x&&!map.has(x.name))x=x.parent
  if(x)meshOwners.set(o,map.get(x.name))
 })
 const levels=[...new Set(parts.map(p=>p.layer))]
 for(const k of levels){
  const l=document.createElement('label'),r=document.createElement('input')
  r.type='checkbox';r.checked=true;r.onchange=()=>{r.checked?hidden.delete(k):hidden.add(k);refresh()}
  l.append(r,words[k]??k);box.append(l)
 }
 box.hidden=levels.length<2
 function refresh(){
  const node=selected(),p=map.get(node)
  const allowed=new Set([p?.id])
  if(related.checked&&p)for(const edge of cfg.artifact?.edges??[]){
   if(edge.from.part===p.id)allowed.add(edge.to.part)
   if(edge.to.part===p.id)allowed.add(edge.from.part)
  }
  const targets=new Set()
  let o=root.getObjectByName(node)
  while(o&&targets.size===0){o.traverse(c=>{if(c.isMesh)targets.add(c)});o=o.parent}
  for(const [obj,original] of visible){
   const owner=meshOwners.get(obj)
   const match=targets.has(obj)||owner&&allowed.has(owner.id)
   obj.visible=original&&(solo?!!match:!hidden.has(owner?.layer))
  }
  isolate.setAttribute('aria-pressed',String(solo));related.parentNode.hidden=!solo||!cfg.artifact?.edges?.length
 }
 function init(){
  for(const o of visible.keys())visible.set(o,o.visible)
  base={pos:cam.position.clone(),target:orbit.target.clone()};interrupt=false
  plan=null;active=null;select();stop()
  refresh()
 }
 function clear(){
  el('stepName').textContent=''
  plan?.restore();slider.value=0;solo=related.checked=false;stop();dispose()
  if(data&&base){cam.position.copy(base.pos);orbit.target.copy(base.target);orbit.update()}
  active=null;plan=null;base=null
  hidden.clear();for(const x of box.querySelectorAll('input'))x.checked=true
  for(const [o,v] of visible)o.visible=v
  isolate.setAttribute('aria-pressed','false');related.parentNode.hidden=true
 }
 isolate.onclick=()=>{solo=!solo;refresh()}
 related.onchange=refresh
 slider.oninput=()=>{if(!plan)init();stop();play(false);if(+slider.value)align();el('percent').textContent=slider.value+'%'}
 return {init,clear,refresh,select,before:()=>plan?.restore(),update:()=>{if(!plan&&+slider.value)init();update()},get amount(){return +slider.value/100}}
}
