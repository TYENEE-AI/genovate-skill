import {Vector3,Plane,Raycaster} from 'three'
import {primary,command,fraction} from '../shared/operation.mjs'
export function workface({t,rig,root,cam,orbit,read,active,state,checkpoint,dispatch,snapshot,restore,say,reduced,more,menu}){
 const task=primary(t),a=t.interaction??{},b=t.branch,anchor=b?.role==='anchor'
 const mode=anchor?'brace':a.gesture==='axis'&&t.irradiance?'shutter':a.gesture??(t.control.scan?'probe':null)
 const channel=anchor?b.input:a.channel??(mode==='shutter'?t.irradiance?.shutters:t.control.scan)
 const hinge=rig?.mechanisms.find(m=>m.input===channel&&m.type==='hinge'&&(!a.node||a.node===m.node))
 const obj=root.getObjectByName(anchor?b.node:a.node??(mode==='probe'?t.sensors[0]?.node:hinge?.node))
 if(!obj||!channel||!['shutter','probe','brace','rotate'].includes(mode)||!rig.inputs.some(i=>i.id===channel))return
 const at=anchor?b.at:a.at??[0,0,0]
 const label=anchor?'压住支桨':a.verb??({shutter:'拨动陶翼',probe:'探测冰隙',rotate:'转动关节'})[mode]
 const el=document.createElement('button')
 el.id='surfaceGrip';el.type='button';el.setAttribute('aria-label',label+(task?'，按住拖动，方向键调节，回车切换两端':'，按住拖动，方向键调节，回车锁定或放开'))
 el.dataset.tool=mode
 const track=document.createElementNS('http://www.w3.org/2000/svg','svg')
 track.setAttribute('viewBox','0 0 68 68');track.setAttribute('aria-hidden','true')
 const arc=mode==='brace'?'M8 15H16V53H8 M60 15H52V53H60 M23 34H45':mode==='probe'?'M10 34A24 24 0 0 1 58 34 M16 34A18 18 0 0 1 52 34 M22 34A12 12 0 0 1 46 34':'M13 49A26 26 0 1 1 55 49 M34 3V12 M10 23L17 26 M58 23L51 26'
 track.innerHTML='<path d="'+arc+'"/><path class="needle" d="M34 34V12"/><circle cx="34" cy="34" r="5"/>'
 const path=document.createElementNS(track.namespaceURI,'svg')
 path.id='jointPath';path.setAttribute('aria-hidden','true')
 const mark=document.createElementNS(track.namespaceURI,'polyline')
 path.append(mark);document.body.append(path);path.style.display='none'
 let hovering=false
 el.onpointerenter=()=>hovering=true;el.onpointerleave=()=>hovering=false
 const caption=document.createElement('span')
 caption.textContent=label
 el.append(track,caption);document.body.append(el)
 const alt=document.createElement('button')
 alt.textContent=label;alt.id='toggleTool';more.append(alt)
 let drag=null,locked=false
 const sensor=t.interaction?.feedback
 const result=document.createElement('span')
 result.className='fieldReading';result.hidden=true;result.setAttribute('aria-hidden','true');document.body.append(result)
 const ray=new Raycaster()
 function pointer(e,plane,pivot){
  ray.setFromCamera({x:2*e.clientX/innerWidth-1,y:1-2*e.clientY/innerHeight},cam)
  if(Math.abs(ray.ray.direction.dot(plane.normal))<.12)return
  const v=ray.ray.intersectPlane(plane,new Vector3())?.sub(pivot)
  if(v&&v.lengthSq()>1e-6)return v.normalize()
 }
 const current=()=>task?fraction(task,state().objects[task.id]):state().input[channel]
 const grab=()=>task&&dispatch({op:'grab',object:task.id})
 const set=u=>task?dispatch(command(task,u)):dispatch({op:'set',channel,u:Math.max(0,Math.min(1,u))})
 const release=()=>task?dispatch({op:'release',object:task.id}):dispatch({op:'release',channel})
 const toggle=()=>{
  if(!active()||drag)return
  checkpoint()
  if(task){grab();set(current()<.5?1:0);release()}
  else if(channel in state().owned)release()
  else set(anchor?1:mode==='probe'?.82:state().input[channel])
  menu(false)
 }
 alt.onclick=toggle
 el.onkeydown=e=>{
  if(!active())return
  if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.key)){
   e.preventDefault()
   if(!e.repeat){checkpoint();grab()}
   set(e.key==='Home'?0:e.key==='End'?1:current()+(['ArrowUp','ArrowRight'].includes(e.key)?1:-1)*(e.shiftKey?.2:.04))
  }
 }
 el.onkeyup=e=>{if(task&&/^(Arrow|End|Home)/.test(e.key))release()}
 el.onclick=e=>{if(e.detail===0)toggle()}
 el.onpointerdown=e=>{
  if(drag||!active()||!e.isPrimary||e.button!==0)return
  e.stopPropagation();e.preventDefault()
  const saved=snapshot()
  checkpoint()
  grab()
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,initial:current(),saved,orbit:orbit.enabled}
  if(task){
   const p=obj.localToWorld(new Vector3(...at))
   const a=p.clone().project(cam),b=p.addScaledVector(new Vector3(...task.dragAxis),task.range[1]-task.range[0]).project(cam)
   const x=(b.x-a.x)*innerWidth/2,y=(b.y-a.y)*innerHeight/2,l=Math.hypot(x,y)
   if(l>16)drag.axis=[x/l,y/l,Math.max(62,Math.min(180,l))]
  }
  if(hinge&&!anchor&&mode!=='probe'){
   const pivot=obj.getWorldPosition(new Vector3()),axis=new Vector3(...hinge.axis).transformDirection(obj.parent.matrixWorld)
   const plane=new Plane().setFromNormalAndCoplanarPoint(axis,pivot)
   const v=pointer(e,plane,pivot)
   if(v&&Math.abs(hinge.max-hinge.min)>.001)Object.assign(drag,{v,plane,pivot,total:0})
  }
  orbit.enabled=false;el.setPointerCapture(e.pointerId)
  if(!task)set(anchor?1:mode==='probe'?.82:drag.initial)
  say('')
 }
 el.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId)return
  const dx=e.clientX-drag.x,dy=drag.y-e.clientY
  const u=task?drag.initial:mode==='probe'?.82:anchor?1:drag.initial
  if(drag.v){
   const next=pointer(e,drag.plane,drag.pivot)
   if(!next)return
   const angle=Math.atan2(drag.plane.normal.dot(drag.v.clone().cross(next)),drag.v.dot(next))
   drag.total+=angle/(hinge.max-hinge.min)
   const value=Math.max(0,Math.min(1,u+drag.total))
   drag.total=value-u;drag.v=next;set(value)
  }else if(drag.axis){const [x,y,l]=drag.axis;set(u+(dx*x+dy*y)/l)}
  else set(u+(anchor?dy:dx+dy*.65)/135)
  if([0,1].includes(current()))say('已到行程边界',650)
 }
 function end(cancel=false){
  if(!drag)return
  const d=drag;drag=null;orbit.enabled=d.orbit
  if(el.hasPointerCapture(d.id))el.releasePointerCapture(d.id)
  if(cancel)restore(d.saved)
  else release()
 }
 el.onpointerup=e=>{if(e.pointerId===drag?.id)end()}
 el.onpointercancel=el.onlostpointercapture=e=>{if(e.pointerId===drag?.id)end(true)}
 window.addEventListener('blur',()=>end(true))
 window.addEventListener('keydown',e=>{if(drag&&e.key==='Escape'){e.stopImmediatePropagation();end(true)}},true)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)end(true)})
 let last=''
 function paint(s,hidden){
  const measureAt=sensor?.anchor
  result.hidden=true
  if(!hidden&&measureAt&&Number.isFinite(s.result[sensor.metric])&&(drag||channel in s.owned||s.contact||s.brace)){
   const point=s.objects[measureAt]?new Vector3(...s.objects[measureAt]):root.getObjectByName(measureAt)?.getWorldPosition(new Vector3())
   if(point){
    const q=point.project(cam),x=(1+q.x)*innerWidth/2,y=(1-q.y)*innerHeight/2
    result.hidden=Math.abs(q.z)>1||x<48||x>innerWidth-48||y<134||y>innerHeight-160
    result.style.left=x+'px';result.style.top=y+'px'
    result.textContent=s.result[sensor.metric].toFixed(2)
   }
  }
  const v=obj.localToWorld(new Vector3(...at)).project(cam)
  const x=(v.x+1)*innerWidth/2,y=(1-v.y)*innerHeight/2
  el.hidden=hidden||!active()||(!drag&&(Math.abs(v.z)>1||x<0||x>innerWidth||y<0||y>innerHeight||!task&&(x<38||x>innerWidth-38||y<92||y>innerHeight-134)))
  path.style.display='none'
  if(el.hidden)return
  if(hinge&&mode==='rotate'&&(hovering||drag||document.activeElement===el)){
   const pivot=obj.position,axis=new Vector3(...hinge.axis).normalize()
   const pts=Array.from({length:25},(_,i)=>{
    const p=new Vector3(...at).applyAxisAngle(axis,hinge.min+(hinge.max-hinge.min)*i/24).add(pivot)
    obj.parent.localToWorld(p);p.project(cam)
    return [(1+p.x)*innerWidth*.5,(1-p.y)*innerHeight*.5]
   })
   mark.setAttribute('points',pts.join(' '));path.style.display='block'
  }
  const value=current()
  locked=task?!!drag:channel in s.owned
  if(!drag){el.style.left=Math.max(39,Math.min(innerWidth-39,x))+'px';el.style.top=Math.max(95,Math.min(innerHeight-136,y))+'px'}
  el.style.setProperty('--turn',(hinge?(hinge.min+(hinge.max-hinge.min)*value)*180/Math.PI:(value-.5)*(mode==='probe'?150:240))+'deg')
  el.setAttribute('aria-pressed',String(locked))
  alt.textContent=locked?'释放 · '+label:label
  const distances=s.probes.flatMap(p=>[p.block,...(p.edges??[])]).filter(Boolean).map(h=>h.distance)
  const measure=mode==='probe'&&!task?(distances.length?'回波 '+Math.min(...distances).toFixed(2):'未触壁'):anchor?(s.brace?'支撑中':'伸展 '+Math.round(value*100)+'%'):hinge?Math.round((hinge.min+(hinge.max-hinge.min)*value)*180/Math.PI)+'°':Math.round(value*100)+'%'
  const text=locked?measure:label
  if(text!==last){caption.textContent=text;last=text}
 }
 return {paint,hit(o,e){
  if(!task||el.hidden)return false
  while(o&&o!==obj)o=o.parent
  if(!o)return false
  el.onpointerdown(e);return !!drag
 },cancel:()=>end(true),get dragging(){return !!drag}}
}
