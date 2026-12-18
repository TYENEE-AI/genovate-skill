import {wristPose,wristInput} from '../shared/transmission.mjs'
import {picker,mapping} from './picking.mjs'
import {timeAt,inputAt} from '../channels.mjs'
import {clamp,table} from '../vendor/machine-skill/math.mjs'
import {Vector3} from 'three'
const el=id=>document.getElementById(id)
export function installGestures({cfg,canvas,camera,root,orbit,lab,read,write,play,live,reduced}){
 const a=cfg.artifact
 if(!a?.handles.length)return
 const part=id=>a.parts.find(p=>p.id===id)
 const handles=a.handles.filter(h=>!h.unavailable).map(h=>{
  const p=part(h.part),j=p.joint??{},at=x=>typeof x==='string'?p.anchors[x]:x
  const wrist=cfg.behavior?.drive?.mechanisms.find(m=>m.wrist&&m.node===h.track)
  const chain=cfg.behavior?.chains?.find(c=>c.x===h.input)
  return {...h,wrist,at:at(h.anchor),axis:h.axis??j.axis,travel:h.travel??(j.limits?j.limits[1]-j.limits[0]:1),pivot:at(j.pivot),sweep:h.sweep??(j.limits?j.limits[1]-j.limits[0]:Math.PI),obj:root.getObjectByName(h.track??p.node),chain,space:chain&&root.getObjectByName(chain.bound[0].node).parent,
   label:h.label??p.inspect?.label??h.part,clip:a.controls.find(x=>x.id===h.control).clip}
 })
 const picker3=picker(root,canvas,camera,handles),tag=el('handle'),hint=el('hint'),original=hint.textContent
 const carrier=cfg.behavior?.drive?.mechanisms.find(m=>m.type==='carrier')
 let drag,selected=handles[0],hover=0
 const value=h=>h.input?live.value(h.input):inputAt(read().a.control,read().t)
 const periodic=h=>cfg.behavior?.inputs?.some(n=>n.id===h.input&&n.periodic)
 const allowed=h=>h&&(h.clips??[h.clip]).includes(read().a.clip)&&(!lab.active||h.demo&&lab.allows(h.obj.name))
 const set=(h,u,y)=>{if(!periodic(h))u=clamp(u);if(!live?.sceneDriver)play(false)
  if(h.input){live.send(h.input,u);if(y!=null)live.send(h.inputY,clamp(y))}
  else write(timeAt(read().a.control,u,read().t))
 }
 function finish(cancel=true){
  if(!drag)return false
  const d=drag;drag=null;orbit.enabled=d.orbit
  if(canvas.hasPointerCapture(d.id))canvas.releasePointerCapture(d.id)
  if(cancel&&d.site){live.sceneDriver?.restore(d.site)}
  else if(d.site&&d.moved){live.sceneDriver?.lift(d.h.input);if(d.h.inputY)live.sceneDriver?.lift(d.h.inputY)}
  else if(cancel){write(d.state.t);live?.restore(d.live);play(d.state.playing)}
  else if(d.h.stimulus)live.lift()
  else if(!d.moved)play(d.state.playing)
  else if(d.h.release==='spring'&&!reduced&&d.h.input)live.release(d.h.input)
  canvas.style.cursor='';tag.classList.remove('held')
  return true
 }
 function down(e){
  if(drag){if(e.pointerId!==drag.id)finish();return}
  if(e.button!==0||!e.isPrimary||live?.sceneDriver?.blocked)return
  const h=e.target===tag?selected:picker3.hit(e)
  if(!allowed(h))return
  if(lab.active)lab.interrupt()
  e.stopImmediatePropagation();e.preventDefault();selected=h
  drag={site:live?.sceneDriver?.snapshot(),state:read(),id:e.pointerId,x:e.clientX,y:e.clientY,at:value(h),h,move:mapping(h,picker3,e),orbit:orbit.enabled,live:live?.snapshot()}
  orbit.enabled=false;if(!drag.site)play(false);tag.focus({preventScroll:true})
  if(h.stimulus)live.touch(h.stimulus)
 }
 function move(e){
  if(!drag){
   if(e.target===canvas&&(!lab.active||lab.amount===1)&&e.buttons===0&&e.timeStamp-hover>50){
    hover=e.timeStamp
    const h=picker3.hit(e)
    if(allowed(h))selected=h
    canvas.style.cursor=allowed(h)?'pointer':''
   }
   return
  }
  const d=drag,h=d.h
  if(e.pointerId!==d.id)return
  if(!d.moved){
   if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<(e.pointerType==='touch'?8:4))return
   d.moved=true
   if(canvas.isConnected)try{canvas.setPointerCapture(e.pointerId)}catch{}
   tag.classList.add('held')
  }
  const {delta,xy,fallback,angle}=d.move(e)
  if(h.mode==='reach'){
   const start=drag.live.state??live.current()
   const origin=h.obj.localToWorld(new Vector3(...h.at))
   const ray=picker3.cast(e.clientX,e.clientY)
   const horizontal=Math.abs(ray.direction.x)>.12
   const dist=(origin.x-ray.origin.x)/ray.direction.x
   const p=ray.at(dist,new Vector3())
   if(horizontal){
    set(h,(p.z-carrier.z[0])/(carrier.z[1]-carrier.z[0]),(p.y-carrier.y[0])/(carrier.y[1]-carrier.y[0]))
   }else{
    set(h,d.at-(e.clientX-d.x)/320,(d.vertical??=start[h.inputY])-(e.clientY-d.y)/220)
   }
  }else if(xy){
   const remap=(x,[l,r])=>(x-l)/(r-l)
   set(h,remap(xy[0],h.chain.xRange),remap(xy[1],h.chain.yRange))
  }else if(h.tables&&!fallback){
   const curve=d.state.a.control.input,j=curve.findIndex(x=>x[1]>d.state.t)
   const b=h.tables[j<0?curve.length-2:Math.max(0,j-1)]
   const actual=table(b.x,b.y,d.at),target=actual+(angle??delta*h.travel)*b.sign
   set(h,Math.abs(actual-target)<1e-7?d.at:table(b.y,b.x,target))
  }else if(h.wrist&&angle!=null){
   const {wrist,sweep}=h.wrist
   set(h,wristInput(wrist,sweep,wristPose(wrist,d.at*sweep).elbow+angle))
  }else if(h.lookup&&angle!=null){
   const [xs,ys]=h.lookup
   set(h,table(ys,xs,table(xs,ys,d.at)+angle*Math.sign(h.sweep)))
  }else set(h,d.at+delta)
  if(fallback)hint.textContent='侧视方向 · 可用方向键微调'
  e.preventDefault()
 }
 const end=e=>{
  if(e.type==='lostpointercapture'&&e.target!==canvas&&canvas.hasPointerCapture(e.pointerId))return
  if(e.pointerId===drag?.id)finish(e.type!=='pointerup')}
 for(const n of [canvas,tag])n.addEventListener('pointerdown',down,true)
 window.addEventListener('wheel',e=>{
  if(drag?.h.mode!=='reach')return
  e.preventDefault();e.stopImmediatePropagation();live.send('lateral',live.value('lateral')-Math.sign(e.deltaY)*.04)
 },{capture:true,passive:false})
 window.addEventListener('pointerdown',e=>{if(drag&&e.pointerId!==drag.id)e.stopImmediatePropagation()},true)
 window.addEventListener('pointermove',move,{capture:true,passive:false})
 for(const name of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(name,end,true)
 for(const name of ['blur','pagehide'])window.addEventListener(name,()=>finish())
 document.addEventListener('visibilitychange',()=>{if(document.hidden)finish()})
 window.addEventListener('keydown',e=>{if(e.key==='Escape'&&finish()){e.stopImmediatePropagation();e.preventDefault()}},true)
 tag.onkeydown=e=>{
  const k=e.key,h=selected
  if(!allowed(h))return
  if(k==='Enter'){
   const list=handles.filter(allowed)
   selected=list[(list.indexOf(h)+1)%list.length];update()
   e.preventDefault();return
  }
  if(!['ArrowRight','ArrowUp','ArrowLeft','ArrowDown','Home','End'].includes(k))return
  e.preventDefault();e.stopPropagation()
  const delta=(k==='ArrowLeft'||k==='ArrowDown'?-1:1)*(e.shiftKey?.1:.01)
  if(h.inputY&&['ArrowUp','ArrowDown'].includes(k))set(h,value(h),live.value(h.inputY)+delta)
  else set(h,k==='Home'?0:k==='End'?1:value(h)+delta)
 }
 tag.onkeyup=e=>{
  if(!selected?.input||!['ArrowRight','ArrowUp','ArrowLeft','ArrowDown','Home','End'].includes(e.key))return
  if(live?.sceneDriver)live.sceneDriver.lift(selected.input)
  else if(selected.release==='spring'&&!reduced&&live?.active)live.release(selected.input)
 }
 // The guide follows the same pivot, axis and travel as the actual gesture, even as the camera turns.
 let route
 function guide(h,p,u){
  if(cfg.sceneTask||!h?.input||lab.active||!['rotate','slide'].includes(h.mode)||h.space||h.wrist||h.lookup||h.tables||h.stimulus||tag.hidden){
   if(route)route.style.display='none'
   return
  }
  if(!route){
   route=document.createElementNS('http://www.w3.org/2000/svg','svg')
   route.id='gestureRoute';route.setAttribute('aria-hidden','true')
   route.innerHTML='<polyline/><path/>'
   tag.before(route)
  }
  route.style.display=''
  const local=h.obj.parent,point=local.worldToLocal(p.clone()),center=new Vector3(...(h.pivot??[0,0,0])).applyMatrix4(h.obj.matrix)
  const axis=new Vector3(...h.axis).normalize(),rotate=h.mode==='rotate',points=[]
  for(let i=0;i<=16;i++){
   const d=i/16-u
   const q=rotate?point.clone().sub(center).applyAxisAngle(axis,d*h.sweep).add(center):point.clone().addScaledVector(axis,d*h.travel)
   const [x,y,z]=picker3.screen(local.localToWorld(q))
   if(!Number.isFinite(x+y+z)||Math.abs(z)>1){route.style.display='none';return}
   points.push([x,y])
  }
  route.firstElementChild.setAttribute('points',points.join(' '))
  let ticks=''
  for(let i=0;i<=16;i+=rotate?4:2){
   const [x,y]=points[i],[a,b]=points[i===16?15:i+1],k=(i%16?2:5)/(Math.hypot(a-x,b-y)||1)
   const dx=(b-y)*k,dy=(x-a)*k
   ticks+='M'+(x-dx)+' '+(y-dy)+'l'+(2*dx)+' '+(2*dy)
  }
  route.lastElementChild.setAttribute('d',ticks)
 }
 function update(){
  if(!allowed(selected))selected=handles.find(allowed)
  if(selected?.stimulus&&!drag&&handles.length>1){
   const limit=el('bar').parentElement.getBoundingClientRect().top-24
   const visible=h=>{
    const [x,y,z]=picker3.screen(h.obj.localToWorld(new Vector3(...h.at)))
    return Math.abs(z)<1&&x>28&&x<innerWidth-28&&y>80&&y<limit
   }
   if(!visible(selected))selected=handles.find(h=>h.stimulus&&allowed(h)&&visible(h))??selected
  }
  const h=selected
  tag.hidden=!h
  if(tag.hidden){if(route)route.style.display='none';return}
  const p=h.obj.localToWorld(new Vector3(...h.at)),[x,y,z]=picker3.screen(p)
  tag.hidden=Math.abs(z)>1||x<12||y<12||x>innerWidth-12||y>innerHeight-12
  tag.style.left=x+'px';tag.style.top=y+'px'
  tag.ariaLabel=h.label;tag.title=h.label+' · 拖动或按方向键'+(handles.length>1?' · Enter 换部件':'')
  const u=value(h)
  guide(h,p,u)
  tag.setAttribute('aria-valuenow',Math.round((periodic(h)?u-Math.floor(u):u)*100))
  tag.setAttribute('aria-valuetext',periodic(h)?Math.round(u*360)+'°':Math.round(u*100)+'%')
  if(!drag)hint.textContent='拖动圆点 · '+h.label+'　'+original
 }
 return {update,cancel:finish,get active(){return !!drag},handles,get selected(){return selected},choose(part){selected=handles.find(h=>h.part===part&&allowed(h))??selected}}
}
