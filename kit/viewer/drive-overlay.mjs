import {actuatorInput,actuatorLength} from '../shared/stroke-length.mjs'
import {Vector3} from 'three'
import {wristPose,wristInput} from '../shared/transmission.mjs'
// Only enable manipulation for whole, verified transmission groups. No writes to the field.
export function driveOverlay(svg,root,live,interrupt){
 const line=document.createElementNS(svg.namespaceURI,'path')
 line.setAttribute('fill','none');line.setAttribute('stroke','var(--accent)');line.setAttribute('stroke-width','2')
 svg.append(line)
 let drive,drag,prior
 const buttons=[0,1].map(i=>{
  const b=document.createElement('button')
  b.className='driveEnd';b.id=i?'reverseDrive':'forwardDrive';b.hidden=true
  b.textContent=i?'反拖':'输入';b.title=i?'拖末端反驱 · 方向键调整':'拖输入轴 · 方向键调整'
  document.body.append(b)
  const set=x=>live.send(drive.input,Math.max(0,Math.min(1,x)))
  b.onpointerdown=e=>{
   if(!drive||drag||e.button!==0||!e.isPrimary)return
   interrupt();e.preventDefault()
   drag={id:e.pointerId,button:b,x:e.clientX,u:live.value(drive.input),saved:live.snapshot()}
   b.setPointerCapture(e.pointerId);set(drag.u)
  }
  b.onpointermove=e=>{
   if(e.pointerId!==drag?.id)return
   const d=(e.clientX-drag.x)/Math.min(162,innerWidth*.32)
   const m=drive.hinges.at(-1)
   if(i&&m.actuator){
    const dL=actuatorLength(m,1)-actuatorLength(m,0)
    set(actuatorInput(m,actuatorLength(m,drag.u)+d*dL))
   }else if(i&&m.wrist){
    const angle=wristPose(m.wrist,m.sweep*drag.u).elbow+wristPose(m.wrist,m.sweep).elbow*d
    set(wristInput(m.wrist,m.sweep,angle))
   }else set(drag.u+d)
  }
  b.onpointerup=e=>{if(e.pointerId===drag?.id)end(false)}
  b.onpointercancel=b.onlostpointercapture=()=>end(true)
  b.onkeydown=e=>{
   if(!drive||!['Home','End','ArrowLeft','ArrowRight','Enter'].includes(e.key))return
   e.preventDefault();e.stopPropagation();interrupt()
   set(e.key==='Home'?0:e.key==='End'?1:live.value(drive.input)+(e.key==='ArrowLeft'?-1:1)*.04)
  }
  return b
 })
 function end(cancel){
  if(!drag)return
  const d=drag;drag=null
  if(d.button.hasPointerCapture(d.id))d.button.releasePointerCapture(d.id)
  if(cancel)live.restore(d.saved)
 }
 window.addEventListener('blur',()=>end(true))
 window.addEventListener('keydown',e=>{if(drag&&e.key==='Escape'){end(true);e.stopImmediatePropagation()}},true)
 function clear(){
  end(true);drive=null;prior=null;line.removeAttribute('d')
  for(const b of buttons)b.hidden=true
 }
 function draw(driver,cam){
  const m=driver?.hinges?.[0],unit=m?.unit
  if(!unit?.link&&!m?.actuator){if(drive)clear();return}
  drive=driver
  const project=o=>{
   const p=o.getWorldPosition(new Vector3()).project(cam)
   return [(1+p.x)*innerWidth/2,(1-p.y)*innerHeight/2]
  }
  const points=(m.actuator?[m.actuator.body,m.actuator.rod,m.node]:[unit.motor??unit.body,m.node,driver.hinges.at(-1).node]).map(id=>project(root.getObjectByName(id)))
  const a=points[0],z=points.at(-1),pad=innerWidth<741?35:45
  const clamp=(x,min,max)=>Math.min(max,Math.max(min,x))
  const pins=[a,z].map(([x,y],i)=>[clamp(x+((z[0]>=a[0])===!!i?pad:-pad),32,innerWidth-32),clamp(y+(i?31:-31),innerWidth<741?175:130,innerHeight-142)])
  if(Math.abs(pins[0][0]-pins[1][0])<63&&Math.abs(pins[0][1]-pins[1][1])<48)pins[0][1]=pins[1][1]+(pins[1][1]<innerHeight/2?52:-52)
  const u=live.value(driver.input)
  if(prior!=null&&Math.abs(u-prior)>.00001)line.style.strokeDashoffset=String(-u*100)
  line.setAttribute('stroke-dasharray','6 3');prior=u
  line.setAttribute('d','M'+[pins[0],...points,pins[1]].map(a=>a.join(' ')).join('L'))
  buttons.forEach((b,i)=>{
   b.hidden=false
   if(b!==drag?.button){b.style.left=pins[i][0]+'px';b.style.top=pins[i][1]+'px'}
  })
 }
 return {draw,clear}
}
