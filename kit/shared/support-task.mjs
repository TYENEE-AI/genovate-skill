import {platform,seat,surface} from './footing.mjs'
import {Vector3 as V} from 'three'
import {support,solveCarrier,toControls} from './carrier.mjs'
import {rk4} from '../vendor/machine-skill/math.mjs'
const up=new V(0,1,0),clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
const smooth=x=>x*x*(3-2*x)
const world=(a,p,yaw)=>new V(...a).applyAxisAngle(up,yaw).add(new V(...p)).toArray()
const local=(a,p,yaw)=>new V(...a).sub(new V(...p)).applyAxisAngle(up,-yaw).toArray()
const mix=(a,b,k)=>a.map((x,i)=>x+(b[i]-x)*k)
const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]))
// Contact planner for a carrier with four or more feet. Only one diagonally
// distributed set swings. The other anchors stay in world space until touchdown.
export function advanceSupport(t,m,s,u,previousLight){
 let target=s.objects[t.target],c=t.control
 const ground=t.terrain
 const w=s.walker??={}
 if(!w.feet)Object.assign(w,{feet:m.legs.map(l=>{
  const p=world(l.foot,s.position,s.yaw)
  return ground?seat(t,p,s.tick):p
 }),caught:false,half:0,reach:0,lift:0,steps:0,preload:0})
 if(ground?.travel){
  const old=platform(t,s.tick),d=platform(t,s.tick+1).map((v,i)=>v-old[i])
  const move=p=>p.map((v,i)=>v+d[i])
  w.feet=w.feet.map(move);s.position=move(s.position)
  if(!w.caught)target=s.objects[t.target]=move(target)
  if(w.setDown)w.setDown=move(w.setDown)
  if(w.swing){
   for(const key of ['from','to'])w.swing[key]=move(w.swing[key])
   for(const key of ['src','dest'])w.swing[key]=w.swing[key].map(move)
  }
 }
 const owned=['height','elbow','forward','lateral','grip'].some(k=>k in s.owned||k in s.release)
 const field=t.irradiance
 if(field){
  const source=s.objects[field.source]
  const direct=clamp(1-Math.hypot(source[0]-target[0],source[2]-target[2])/field.radius)
  const closure=s.input[field.shutters]
  // Use the preceding committed measurement. Older recipes keep their original estimate.
  w.light=t.surfaces?.length?(previousLight??0):direct*(1-.63*closure)
  w.charge=(w.charge??0)+.025*(w.light-(w.charge??0))
  u[field.shutters]=closure+.042*(clamp(1.7*w.charge)-closure)
 }
 if(c.ballast){
  const demand=clamp(.31+(w.caught?.42*w.lift:0)+.14*(s.input.load??0)-.09*(w.half?1:-1))
  u[c.ballast]=(s.input[c.ballast]??0)+.05*(demand-(s.input[c.ballast]??0))
 }
 const here=local(target,s.position,s.yaw)
 const remaining=w.caught?(c.carryTo??3)-s.position[2]:here[2]-m.pickup[2]
 const active=remaining>.035&&s.mode!=='stop'&&!owned
 const crust=ground&&ground.crust!==false&&!ground.travel
 const soil=crust?(s.soil??=[]):[]
 const pressure=p=>soil.reduce((v,b)=>Math.max(v,b.strength*clamp(1-Math.hypot(p[0]-b.x,p[2]-b.z)/.56)),0)
 const readings=w.feet.map(pressure)
 w.risk=Math.max(0,...readings)
 const stride=(1-.19*w.risk)*Math.min(m.stride*.31,c.step??.32)
 const shield=c.screen??0,disturbance=t.interference
 // Fictional compass coupling. The same field phase applies to all candidates.
 w.drift=disturbance?disturbance.angle*(1-.88*shield)*Math.sin(disturbance.phase+s.tick*disturbance.rate/60):0
 const desiredYaw=clamp(Math.atan2(target[0]-m.pickup[0]-s.position[0],Math.max(1,target[2]-s.position[2]))+w.drift,-.18,.18)
 const manual=owned&&!w.wasOwned
 if(manual)w.replant=true
 w.wasOwned=owned
 if(!w.swing&&(w.replant||active&&(!w.caught||w.lift>.86))){
  const adjust=!!w.replant,load=s.input.load??.7
  const step=adjust?0:Math.min(remaining,stride/(1+.32*load))
  const yaw=s.yaw+clamp((w.caught?0:desiredYaw)-s.yaw,-.036,.036)
  const to=world([0,0,step],s.position,yaw)
  if(ground)to[1]=surface(t,to[0],to[2],s.tick+1).y-t.floor
  const com=world([w.caught?.12*load:0,0,w.caught?.44*load:0],s.position,s.yaw)
  const moving=m.legs.map((l,i)=>i).filter(i=>Math.floor(m.legs[i].phase*2)%2===w.half)
  const stable=()=>[0,1].every(k=>support(w.feet.filter((_,i)=>!moving.includes(i)),[com[0]+k*(to[0]-s.position[0]),com[2]+k*(to[2]-s.position[2])]).margin>.15)
  if(ground&&w.caught&&moving.length>2){
   const loaded=moving.filter(i=>Math.sign(m.legs[i].foot[0])===Math.sign(w.at[0]))
   if(loaded.length>1&&load>.36)moving.splice(moving.indexOf(loaded[Math.floor(w.steps/2)%loaded.length]),1)
  }
  while(moving.length&&!stable())moving.pop()
  if(moving.length){
   const dest=w.feet.map((p,i)=>{
    if(!moving.includes(i))return p
    const a=m.legs[i].foot.slice()
    a[2]+=.45*step
    if(crust){
     const contact=pressure(world(a,to,yaw))
     a[0]+=.058*contact*Math.sign(a[0])
    }
    if(ground)a[2]+=clamp(s.velocity[2]*.04-.5*a[0]*(yaw-s.yaw),-.08,.08)
    if(adjust)a[0]+=.11*Math.sign(a[0])
    const next=world(a,to,yaw)
    return ground?seat(t,next,s.tick+1):next
   })
   const bias=ground?clamp(-moving.reduce((sum,i)=>sum+m.legs[i].foot[0],0)/moving.length*.063-.022*load,-.079,.079):0
   w.headings??=w.feet.map(()=>s.yaw)
   // Front-to-rear roll. Plan conservatively on the entire support set.
   moving.sort((i,j)=>m.legs[j].foot[2]-m.legs[i].foot[2]||m.legs[i].foot[0]-m.legs[j].foot[0])
   const wave=ground&&c.wave!==false?.17+.09*load:0
   w.swing={wave,bias,headings:w.headings,from:s.position,old:s.yaw,to,yaw,age:0,duration:Math.round((c.stepTicks??32)*(field?1+.64*w.charge:1)*(ground&&w.caught?1+.16*load:1)),src:w.feet,dest,moving,adjust}
   w.replant=false
  }
 }
 const a=w.swing,lifting=[],angles=[]
 if(a){
  const q=clamp(++a.age/(a.duration??c.stepTicks??32)),k=smooth(ground?clamp((q-.12)/.88):q)
  const before=s.position
  s.position=mix(a.from,a.to,k);s.yaw=a.old+(a.yaw-a.old)*k
  s.velocity=s.position.map((x,i)=>(x-before[i])*60)
  w.feet=a.src.map((p,i)=>{
   const j=a.moving.indexOf(i)
   if(j<0)return p
   const delay=(a.wave??0)*j/Math.max(1,a.moving.length-1)
   const f=clamp((q-.12-delay)/(.88-(a.wave??0)))
   angles[i]=smooth(f)
   const v=mix(p,a.dest[i],angles[i])
   v[1]+=m.lift*Math.sin(Math.PI*f)**2
   if(f>0&&f<1)lifting.push(i)
   return v
  })
  if(ground)w.headings=a.headings.map((x,i)=>x+(a.yaw-x)*(angles[i]??0))
  if(q===1){delete w.swing;w.half=1-w.half;w.steps++;if(a.adjust)w.corrections=(w.corrections??0)+1}
 }else s.velocity=[0,0,0]
 const reach=!a&&remaining<=.035&&!w.caught&&s.mode!=='stop'
 w.preload+=(Number(reach||w.caught)-w.preload)*.1
 if(!owned){
  w.reach+=clamp(Number(reach||w.caught)-w.reach,-.025,w.preload>.7?.025:0)
  w.lift+=clamp(Number(!!w.caught)-w.lift,-.02,.02)
 }
 const cargo=local(target,s.position,s.yaw)
 const handle=mix([m.shoulder,.12,m.front+1.68],w.at??cargo,smooth(w.reach))
 const height=smooth(w.lift)*(1-smooth(clamp((w.lower??0)/50)))
 handle[1]+=.79*height;handle[2]-=.45*height
 const prev=s.input
 Object.assign(u,toControls(m,handle),{walk:0,cycle:0,gaze:w.preload,clock:s.tick/360,grip:w.setDown?1-smooth(clamp((w.lower-51)/25)):w.caught?1:0,elbow:.5,
  cargo,carrying:+!!(w.caught&&!w.setDown),coupling:height,contact:+!!(w.caught&&!w.setDown),load:field?clamp(.31+.68*w.charge+.14*shield):c.load??.7,die:0,sweep:0,service:0,
  planted:w.feet.map(x=>local(x,s.position,s.yaw)),swing:lifting,
  preload:w.preload,lean:a?Math.sin(Math.PI*a.age/(a.duration??c.stepTicks??32))*.065*(w.half?1:-1):0})
 if(ground){
  const n=surface(t,s.position[0],s.position[2],s.tick+1).normal
  const normal=p=>new V(...p).applyAxisAngle(up,-s.yaw).toArray()
  u.headings=w.headings?.map(x=>x-s.yaw)
  u.normals=w.feet.map(p=>normal(surface(t,p[0],p[2],s.tick+1).normal))
  const [x,,z]=normal(n)
  const q=a?a.age/a.duration:1
  u.lean=a?a.bias*smooth(clamp(q/.12))*smooth(clamp((1-q)/.28)):0
  // A compliant load shifts towards the outside of a turn. Never displace planted feet.
  if(c.suspension){
   const turn=a?(a.yaw-a.old):0
   const steer=clamp(desiredYaw-s.yaw,-.18,.18)
   const side=s.objects[t.target][0]-s.position[0]-m.pickup[0]
   const load=u.load
   const moment=clamp(-turn*1.2-.12*steer-.035*side*load,-.084,.084)
   const brake=clamp((w.forwardSpeed??0)-s.velocity[2],-.16,.16)
   w.forwardSpeed=s.velocity[2]
   const stiffness=c.suspension.stiffness??74
   const damper=1.68*Math.sqrt(stiffness)
   w.balance=rk4((_,[x,dx,y,dy])=>[dx,stiffness*(moment-x)-damper*dx,dy,stiffness*(brake*.21-y)-damper*dy],0,w.balance??[0,0,0,0],1/60)
   u.lean+=w.balance[0]
   u.gaze=clamp(u.gaze+Math.abs(steer)*1.3)
  }
  // A moved workpiece applies a bounded moment only after a stable contact.
  const act=s.action
  if(act?.object===t.target&&Math.abs(act.delta)>.002&&s.mode!=='stop'&&!w.setDown){
   const side=Math.sign(act.delta)
   const bearing=m.legs.map((l,i)=>i).filter(i=>!lifting.includes(i)&&Math.sign(m.legs[i].foot[0])===side)
   if(bearing.length>0){
    act.impulse+=.16*(clamp(act.delta*.066,-.057,.057)-act.impulse)
    u.lean+=act.impulse
    w.bearing=bearing
   }else w.bearing=[]
  }else w.bearing=[]
  const torque=(w.balance?.[2]??0)+(w.caught?height*u.load:0)*.012
  if(c.ballast)u.lean+=.072*((s.input[c.ballast]??.5)-.5)
  u.incline=mix(prev.incline??[0,0,0],[z*.61+torque+.002*s.velocity[2],0,-x*.55-u.lean*.27-torque],.14)
 }
 for(const k of ['height','lateral','forward','elbow'])u[k]=prev[k]+clamp(u[k]-prev[k],-.026,.026)
 s.status=owned?'manual':a?a.adjust?'recover':'approach':w.caught?w.lift>.86&&remaining<=.04?'arrived':'lift':reach?'reach':'idle'
}
export function supportResult(t,m,s){
 const frame=solveCarrier(m,s.input),w=s.walker
 const tip=world(frame.right.actual,s.position,s.yaw),error=distance(tip,s.objects[t.target])
 if(!w.caught&&w.reach>.96&&error<.078&&!w.wasOwned&&s.mode!=='stop'){
  w.caught=true;w.at=local(s.objects[t.target],s.position,s.yaw)
 }
 if(w.caught)s.objects[t.target]=tip
 if(t.control.ballast||t.terrain){
  const forces=w.feet.map((p,i)=>s.input.swing.includes(i)?0:1/Math.max(.25,Math.hypot(s.position[0]+frame.com[0]-p[0],s.position[2]+frame.com[1]-p[2])))
  const act=s.action
  const moment=act?.impulse??0
  if(w.bearing?.length&&Math.abs(moment)>.00008&&frame.margin>0){
   const base=forces.reduce((x,y)=>x+y,0),prior=w.bearing.reduce((v,i)=>v+forces[i],0)/base
   for(const i of w.bearing)forces[i]*=1+Math.abs(moment)*4
   const gain=w.bearing.reduce((v,i)=>v+forces[i],0)/forces.reduce((x,y)=>x+y,0)-prior
   if(gain>.0002&&s.tick>act.at&&Math.sign(moment)===Math.sign(act.delta))
    act.ack??={id:act.id,tick:s.tick+1,side:Math.sign(moment),support:w.bearing.slice(),gain}
  }
  const total=forces.reduce((x,y)=>x+y,0)
  s.loads=forces.map(f=>f/Math.max(.01,total))
  if(s.soil&&t.terrain?.crust!==false&&s.mode!=='stop'&&!t.terrain.travel){
   for(const [i,load] of s.loads.entries()){
    if(!load||w.lastFeet&&!w.lastFeet.includes(i))continue
    const [x,y,z]=w.feet[i]
    const stamp=s.soil.find(b=>Math.hypot(b.x-x,b.z-z)<.11)
    if(stamp)stamp.strength=clamp(stamp.strength+load)
    else s.soil.push({x,z,y:surface(t,x,z).y,strength:clamp(.16+load*1.7),tick:s.tick})
    if(s.soil.length>96)s.soil.shift()
   }
   w.lastFeet=s.input.swing.slice()
  }
 }
 if(t.terrain&&w.caught&&s.status==='arrived'){
  w.lower=Math.min(76,(w.lower??0)+1)
  if(w.lower<=50)s.status='place'
  else if(!w.setDown){w.setDown=tip.slice();s.status='settle'}
  else if(w.lower<76)s.status='settle'
  if(w.setDown)s.objects[t.target]=w.setDown.slice()
 }
 s.result={risk:w.risk,tip,error,drift:w.drift,illumination:w.light,load:s.input.load,placed:!!w.setDown,held:!!w.caught&&!w.setDown,margin:frame.margin,com:frame.com,compression:frame.shift[1],feet:w.feet,
  swing:s.input.swing,steps:w.steps,corrections:w.corrections??0,arrived:s.status==='arrived'&&s.position[2]>=(t.control.carryTo??3)-.04}
 if(s.status==='reach'&&!w.caught&&w.reach>=1&&error>.078)s.status='blocked'
}

