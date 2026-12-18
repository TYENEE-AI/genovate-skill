import {Euler,Quaternion,Vector3} from 'three'
import {step,limb} from './gait.mjs'
import {pulse,ease,linkage} from './coordination.mjs'
import {twoLink} from './constraints.mjs'
const {sin,cos,hypot,PI}=Math,tau=2*PI
const q=(...angles)=>new Quaternion().setFromEuler(new Euler(...angles)).toArray()
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
const lerp=(a,b,u)=>a+(b-a)*u
export const toWorld=(m,s)=>[lerp(...m.x,s.lateral),lerp(...m.y,s.height),lerp(...m.z,s.forward)]
export const toControls=(m,[x,y,z])=>Object.fromEntries([['lateral',x,m.x],['height',y,m.y],['forward',z,m.z]].map(([k,v,[lo,hi]])=>[k,clamp((v-lo)/(hi-lo))]))
const mix=(a,b,u)=>a.map((x,i)=>lerp(x,b[i],u))
export function carrierInput(m,clip,u){
 const task=m.tasks[clip],haul=task==='carry',walking=task==='walk',survey=task==='survey',press=task==='press'
 const lead=m.response?.observe??.095,close=.31+(lead-.095)*.55
 const wait=m.response?.hold??.074
 const look=haul?pulse(u,.018,lead,.7,.96):0
 const reach=haul?pulse(u,lead+.024,close,.72,.94):0
 const grip=haul?pulse(u,close,close+.047,.65,.71):0
 const lift=haul?pulse(u,close+.047+wait,.53,.571,.65):0
 const transfer=haul&&m.slide?pulse(u,close+.047+wait,.535,.565,.65):0
 const sweep=survey?pulse(u,.035,.32,.56,.93):0
 const die=press?pulse(u,.03,.31,.61,.94):0
 const rest=[1.21+.12*sweep,-.05+.09*sin(tau*u)-.71*die,m.front+1.92+.18*cos(tau*u)+.21*sweep]
 const target=mix(rest,m.pickup,reach)
 target[1]+=(m.slide?.39:.86)*lift;target[2]-=.69*lift
 if(transfer){
  target[0]=lerp(target[0],m.shoulder,transfer)
  target[2]=lerp(target[2],m.front-1.7,transfer)
 }
 const walkingPart=walking?1:haul?1-pulse(u,0,.145,.856,1):0
 return {...toControls(m,target),clock:u,walk:walkingPart,cycle:walking?3*u:haul?u<.15?.5*ease(u/.15):u>.85?.5+.5*ease((u-.85)/.15):.5:0,
  gaze:look,sweep,die,grip:press?.78*die:grip,load:.73,
  carrying:haul&&grip>.965?1:0,contact:haul&&grip>.965?1:0,coupling:haul?pulse(u,close+.047,close+.047+wait,.607,.65):0,
  cargo:m.pickup.slice(),elbow:.5,service:0,role:task}
}
const cross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])
export function support(points,center){
 const sorted=points.map(([x,,z])=>[x,z]).sort((a,b)=>a[0]-b[0]||a[1]-b[1])
 function half(arr){
  const result=[]
  for(const p of arr){
   while(result.length>1&&cross(result.at(-2),result.at(-1),p)<=0)result.pop()
   result.push(p)
  }
  return result.slice(0,-1)
 }
 const hull=half(sorted).concat(half(sorted.slice().reverse()))
 if(hull.length<3)return {hull,margin:-1}
 const margin=Math.min(...hull.map((a,i)=>{
  const b=hull[(i+1)%hull.length]
  return cross(a,b,center)/hypot(a[0]-b[0],a[1]-b[1])
 }))
 return {hull,margin}
}
function arm(m,mount,goal,elbow){
 const d=goal.map((x,i)=>x-mount[i])
 const yaw=clamp(Math.atan2(d[0],Math.max(.01,d[2])),-.86,.86)
 const forward=Math.max(.62,d[0]*sin(yaw)+d[2]*cos(yaw))
 const ik=twoLink(forward,-d[1]-m.gripDepth,...m.links,1)
 const curl=clamp(ik.elbow+(elbow-.5)*1.4,.24,2.57)
 const shoulder=clamp(ik.base,-1.25,.93)
 const r=m.links[0]*cos(shoulder)+m.links[1]*cos(shoulder+curl)
 const actual=[mount[0]+r*sin(yaw),mount[1]-m.links[0]*sin(shoulder)-m.links[1]*sin(shoulder+curl)-m.gripDepth,mount[2]+r*cos(yaw)]
 return {yaw,curl,shoulder,actual,error:hypot(...goal.map((v,i)=>v-actual[i]))}
}
export function solveCarrier(m,s){
 const goal=toWorld(m,s),cargo=s.cargo??m.pickup,held=s.carrying>.5
 const weight=held?s.load*(s.coupling??1):0
 const samples=m.legs.map(l=>step(s.cycle,{phase:l.phase,duty:.69,stride:m.stride,height:m.lift}))
 const feet=s.planted??m.legs.map((l,i)=>[l.foot[0],l.foot[1]+s.walk*samples[i].lift,l.foot[2]+s.walk*samples[i].z])
 const active=feet.filter((_,i)=>s.planted?!s.swing.includes(i):s.walk<1e-6||samples[i].stance)
 const center=k=>m.legs.reduce((sum,l,i)=>sum+l.foot[k]*Math.max(0,sin(PI*((s.cycle+l.phase)%1)/.69))**2,0)/feet.length
 const reach=goal[2]-m.front
 const rail=clamp(1.21-reach,0,m.slide)
 const ext=hypot(goal[0]-m.shoulder,goal[1]+m.gripDepth-.215,reach+rail)
 const shift=[.155*center(0)*s.walk+clamp((goal[0]-m.shoulder)*.21,-.14,.14)-.095*weight,
  .042*cos(2*tau*s.cycle)*s.walk-.245*s.die-.138*weight-.135*s.gaze-.23*clamp((ext-2.27)*1.55),
  .07*center(2)*s.walk+clamp((reach+rail-2.05)*.34,-.21,.25)-.117*weight]
 if(s.planted){shift[0]+=s.lean;shift[1]-=.048*s.preload}
 const com=()=>[(shift[0]*14+goal[0]*(.36+1.8*weight))/(14.36+1.8*weight),(shift[2]*14+goal[2]*(.36+1.8*weight))/(14.36+1.8*weight)]
 const stable=()=>support(active,com())
 if(stable().margin<.14){
  const safe=k=>active.reduce((v,p)=>v+p[k],0)/active.length
  shift[0]=clamp(safe(0),-.17,.17);shift[2]=clamp(safe(2),-.18,.18)
 }
 const supportState=stable()
 if(supportState.margin<.06)throw Error('支撑不足，保持前一组接地点')
 const tilt=new Quaternion().setFromEuler(new Euler(...(s.incline??[0,0,0])))
 const base=p=>new Vector3(...p).applyQuaternion(tilt).add(new Vector3(...shift)).toArray()
 const joints=m.legs.map((l,i)=>{
  const hip=base(l.hip)
  return limb(feet[i].map((v,k)=>v-hip[k]),l.lengths,-1)
 })
 const mount=side=>base([side*m.shoulder,.215,m.front-(side>0?rail:0)])
 const right=arm(m,mount(1),goal,s.elbow)
 const other=[-1.35-.89*s.sweep-.42*weight,.02-.64*s.die+.3*s.gaze+.21*weight,m.front+1.95-.37*s.sweep+.09*sin(tau*s.clock)]
 const left=arm(m,mount(-1),other,.5)
 const gap=hypot(...right.actual.map((x,i)=>x-cargo[i]))
 return {right,left,rail,feet,joints,tilt,shift,goal,weight,gap,held,margin:supportState.margin,com:com(),support:active,travel:s.cycle*m.stride,
  payload:held?right.actual.map((x,i)=>x+(s.offset?.[i]??0)):cargo}
}
export function applyCarrierInput(m,next,prior,key){
 const frame=solveCarrier(m,prior)
 if(prior.carrying>.5){
  if(next.grip<.6){next.carrying=0;next.cargo=frame.payload;next.offset=null;next.contact=0;next.dropSpeed=0;next.placed=true}
 }else if(key==='grip'&&next.grip>=.965){
  const contact=frame.gap<.086
  next.contact=next.carrying=next.coupling=+contact
  if(contact)next.offset=frame.payload.map((x,i)=>x-frame.right.actual[i])
 }
 return next
}
export function settleCarrier(m,s,dt){
 if(!s.carrying&&s.dropSpeed!=null){
  s.dropSpeed+=dt*4.6
  s.cargo[1]=Math.max(m.pickup[1],s.cargo[1]-s.dropSpeed*dt)
  if(s.cargo[1]===m.pickup[1])delete s.dropSpeed
 }
}
export function carrierPose(m,s,put){
 const frame=solveCarrier(m,s),{shift,joints}=frame
 const pos=(id,p)=>put(id,'position',p),rot=(id,...args)=>put(id,'quaternion',q(...args))
 const piston=(rod,tube,start,end,rodLength,tubeLength)=>{
  const a=linkage(start,end),b=linkage(end,start)
  put(rod,'quaternion',a.rotation);pos(tube,end);put(tube,'quaternion',b.rotation)
  // Match the two eyes, keep overlap at every stroke, never protrude past either clevis.
  put(rod,'scale',[1,clamp((a.length*.61)/rodLength,.35,1.24),1])
  put(tube,'scale',[1,clamp((a.length*.69)/tubeLength,.35,1.26),1])
 }
 pos(m.body,shift)
 const counter=(id,yaw)=>put(id,'quaternion',frame.tilt.clone().invert().multiply(new Quaternion().setFromEuler(new Euler(0,yaw,0))).toArray())
 if(m.terrainPose)put(m.body,'quaternion',frame.tilt.toArray())
 for(const [i,l] of m.legs.entries()){
  const {yaw,pitch,elbow}=joints[i]
  counter(l.h,yaw);rot(l.a,0,0,pitch);rot(l.b,0,0,elbow)
  const pad=new Quaternion().setFromEuler(new Euler(0,yaw,0)).multiply(new Quaternion().setFromEuler(new Euler(0,0,pitch+elbow))).invert()
  if(s.normals)pad.multiply(new Quaternion().setFromUnitVectors(new Vector3(0,1,0),new Vector3(...s.normals[i])))
  if(s.headings)pad.multiply(new Quaternion().setFromEuler(new Euler(0,s.headings[i],0)))
  put(l.pad,'quaternion',pad.toArray())
  piston(l.rod,l.tube,[.38,-.16,0],[1.08+.54*cos(elbow),.54*sin(elbow),0],.693,.585)
 }
 for(const a of m.arms){
  const right=a.side>0,r=right?frame.right:frame.left
  const {curl,shoulder,yaw}=r
  if(right&&m.slide)pos(a.crane,[a.side*m.shoulder,.01,-frame.rail])
  counter(a.crane,yaw);rot(a.shoulder,shoulder,0,0);rot(a.fore,curl,0,0)
  rot(a.tool,PI/2-shoulder-curl,0,0)
  piston(a.lever,a.rod,[0,.186,.42],[0,-.39*sin(curl),1.42+.39*cos(curl)],.832,.79)
  for(const [id,sign] of a.fingers)rot(id,0,sign*(.52-.47*(right?s.grip:.34+.31*s.die-.17*s.gaze)),0)
 }
 if(m.counter)pos(m.counter,[-frame.weight*.48,.36,m.back-.17*frame.weight])
 if(m.sensor)rot(m.sensor,.29*s.gaze-(s.incline?.[0]??0)*.76,frame.right.yaw*s.gaze,-(s.incline?.[2]??0)*.85)
 if(m.payload)pos(m.payload,frame.payload)
 if(m.feed){
  const {screw,stages}=m.feed
  if(screw)rot(screw,0,0,-frame.rail*5.5)
  stages.forEach((node,i)=>pos(node,[m.shoulder,.215,m.front-.14-(i+1)*frame.rail/(stages.length+1)]))
 }
 for(const [id,angle,side] of m.covers??[])rot(id,0,0,angle+side*s.service*1.35)
 return frame
}
