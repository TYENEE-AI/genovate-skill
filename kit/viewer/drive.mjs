import {responsePorts,advanceResponse,respond} from '../shared/stimulus.mjs'
import {Vector3} from 'three'
import {tideStep} from '../shared/tidal.mjs'
import {perturb} from '../shared/swim.mjs'
import {settleCarrier} from '../shared/carrier.mjs'
import {excite} from '../shared/field-drive.mjs'
import {inputAtPose,driveInput,drivePose,phaseMatch} from '../shared/drive.mjs'
const el=id=>document.getElementById(id)
// The mixer remains the writer for unrelated tracks. Restore its cached values
// before seeking, then project all live constraints once, in assembled space.
export function installDrive({cfg,root,read,play,reduced}){
 const tide=cfg.behavior.drive.mechanisms.find(m=>m.type==='mantle')
 const subject=root.getObjectByName(cfg.focusId)??root
 const swim=cfg.behavior.drive.mechanisms.find(m=>m.type==='swimmer')
 const carrier=cfg.behavior.drive.mechanisms.find(m=>m.type==='carrier')
 const field=cfg.behavior.drive.mechanisms.find(m=>m.type==='field')
 let accumulator=0,world=tide?.world.id
 const rig=cfg.behavior.drive,objects=new Map(),saved=new Map(),history=[]
 const obj=id=>{if(!objects.has(id))objects.set(id,root.getObjectByName(id));return objects.get(id)}
 const stimulus=responsePorts(rig)
 let perturbation={}
 const supported=()=>read().a.clip!=='Gesture'
 const auto=()=>supported()?inputAtPose(rig,read().a.clip,read().t/read().d):{}
 let sceneDriver
 let state,owned=[],take,demo,clock=0,handover,payload
 const baseline=()=>{
  const input=respond(rig,stimulus,perturbation,auto())
  if(tide)input.world=world
  if(handover){
   const {from,t,keys}=handover,u=t*t*(3-2*t)
   for(const k of keys){
    const v=from[k],autoValue=input[k]
    if(!Number.isFinite(v)||!Number.isFinite(autoValue))continue
    const periodic=rig.inputs.find(n=>n.id===k)?.periodic
    const target=periodic?phaseMatch(v,autoValue):autoValue
    input[k]=v+u*(target-v)
   }
   for(const m of rig.mechanisms)if(m.type==='slot'&&keys.includes(m.input))input[m.slider]=.5+.5*Math.sin(input[m.input]*2*Math.PI)
   if(field&&from.hits){input.hits=from.hits.map(e=>({...e,delta:e.delta*(1-u)}));input.elapsed=clock}
   if(swim&&from.waves){input.waves=from.waves.map(e=>({...e,amplitude:e.amplitude*(1-u)}));input.elapsed=from.elapsed}
   if(tide&&from.outer!=null){
    input.outer=(1-u)*from.outer+u*input.pressure
    input.inner=(1-u)*from.inner+u*input.pressure
   }
  }
  if(payload)Object.assign(input,payload)
  return input
 }
 const current=()=>demo?.input??(sceneDriver?.enabled?sceneDriver.input:state??baseline())
 function snapshot(){return structuredClone({state,owned,take,demo,clock,world,accumulator,handover,payload,perturbation})}
 function restore(x){({state,owned,take,demo,clock,world,accumulator,handover,payload,perturbation}=x);show()}
 function before(){
  for(const [p,v] of saved)Array.isArray(p)?p.splice(0,p.length,...v):p.fromArray(v)
  saved.clear()
 }
 function apply(pose,only){
  for(const [k,v] of Object.entries(pose)){
   const [id,path]=k.split('.')
   if(only&&!only.includes(id))continue
   const p=obj(id)[path]
   if(!saved.has(p))saved.set(p,Array.isArray(p)?p.slice():p.toArray())
   if(Array.isArray(p))p.splice(0,p.length,...v)
   else p.fromArray(v)
  }
  root.updateMatrixWorld(true)
 }
 function reset(){before();owned=[];perturbation={};state=demo=take=handover=payload=null;history.length=0;clock=accumulator=0;show()}
 function align(previous,keys=rig.inputs.map(n=>n.id)){
  handover=null
  if(!supported())return
  if(carrier){
   payload=previous.carrying>.5?{carrying:1,contact:1,coupling:previous.coupling,offset:previous.offset?.slice(),grip:previous.grip,load:previous.load}
     :previous.dropSpeed!=null||previous.placed?{carrying:0,contact:0,coupling:0,cargo:previous.cargo.slice(),dropSpeed:previous.dropSpeed,placed:true}:null
  }
  if(!reduced)handover={from:structuredClone(previous),keys:[...keys],t:0}
 }
 function resume(){
  if(state){
   align(state,owned);state=null;owned=[]
  }
  show()
 }
 function record(key,value,prior){
  const {t,a}=read(),now=performance.now()
  if(!take||a.clip!==take.clip||take.time!==t||now-take.last>3500){
   take={schema:'genovate.input/1',clip:a.clip,seed:cfg.seed,time:t,tickHz:60,events:[],start:now,truncated:false}
   if(swim||tide||carrier||field){take.originClock=clock;take.initial=structuredClone(prior)}
   for(const n of rig.inputs)if(!rig.mechanisms.some(m=>m.slider===n.id))take.events.push({channel:n.id,u:prior[n.id],tick:0})
  }
  take.last=now
  const tick=Math.max(1,Math.round(take.initial?(clock-take.originClock)*60:(now-take.start)*.06))
  if(tick>3600||take.events.length>=4096){take.truncated=true;return}
  const e={tick,channel:key,u:value,...(tide?{world}:{})}
  if(!take.initial&&take.events.at(-1)?.tick===tick&&take.events.at(-1)?.channel===key)take.events.pop()
  take.events.push(e)
 }
 function send(key,value){
  if(!demo&&sceneDriver?.enabled)return sceneDriver.send(key,value)
  if(!supported()||!Number.isFinite(value))return false
  const prior=current(),next=driveInput(rig,prior,key,value)
  if(field){
   next.hits=structuredClone(prior.hits);next.elapsed=clock
   excite(field,{...prior,hits:next.hits},key,next[key],clock)
  }
  if(swim){
   const s={...prior,waves:prior.waves?.map(x=>({...x}))??[]}
   perturb(swim,s,key,next[key],clock);next.waves=s.waves;next.elapsed=clock
  }
  if(tide&&next.outer==null){next.outer=prior.pressure;next.inner=prior.pressure}
  if(demo){
   if(!demo.id)return false
   demo.input=next;demo.manual=true;demo.local[demo.id]=next
  }
  else {
   if(handover){owned=handover.keys.slice();handover=null}
   const owner=rig.mechanisms.find(m=>m.type==='slot'&&m.slider===key)?.input??key
   if(!owned.includes(owner))owned.push(owner)
   for(const {id} of rig.inputs)if(next[id]!==prior[id]&&!owned.includes(id)&&!rig.mechanisms.some(m=>m.slider===id))owned.push(id)
   play(false);state=next;record(key,state[key],prior)
  }
  show();return true
 }
 const panel=el('environment'),status=el('liveStatus')
 panel.hidden=false;panel.querySelector('summary').textContent=rig.title??'操纵部件'
 const sliders=new Map()
 for(const n of rig.inputs){
  const label=document.createElement('label'),r=document.createElement('input'),out=document.createElement('output')
  Object.assign(r,{type:'range',min:0,max:1000,step:1,id:'in-'+n.id,ariaLabel:n.label})
  label.append(n.label,out,r);panel.append(label);sliders.set(n.id,{r,out})
  r.oninput=()=>send(n.id,+r.value/1000+(n.periodic?Math.floor(current()[n.id]):0))
 }
 function button(id,text,fn){
  const b=document.createElement('button');b.id=id;b.textContent=text;b.onclick=fn;panel.append(b);return b
 }
 button('resumeClip','从这里继续',()=>{resume();play(true)})
 const download=button('record','保存这次操作',()=>{
  if(!take||take.truncated)return
  const {start,last,...data}=take
  if(take.initial)data.until=Math.min(3600,Math.max(take.events.at(-1).tick,Math.round((clock-take.originClock)*60)))
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));a.download='take.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
 })
 function show(){
  panel.hidden=!supported()
  if(panel.hidden)return
  const values=current(),labels=[]
  for(const n of rig.inputs){
   const {r,out}=sliders.get(n.id)
   const v=values[n.id],u=n.periodic?v-Math.floor(v):v
   const text=n.periodic?Math.round(u*360)+'°':Math.round(u*100)+'%'
   r.value=Math.round(1000*u);out.textContent=text
   labels.push(n.label+' '+text+(!n.periodic&&(u===0||u===1)?' · 限位':''))
  }
  download.disabled=!take||take.truncated
  status.textContent=take?.truncated?'操作过长，请重新录制':labels.join('　')
 }
 function update(dt,inside){
  if(inside||!supported())return
  if(sceneDriver?.enabled){if(panel.open)show();return}
  if(stimulus&&perturbation.time!=null&&!state)advanceResponse(stimulus,perturbation,dt)
  if(state||read().playing)clock+=dt
  if(take?.initial&&(clock-take.originClock)>60)take.truncated=true
  if(handover&&(read().playing||perturbation.time!=null)){
   const now=read(),phase=now.t/now.d
   const windows=rig.tasks?.[now.a.clip]
   const event=windows?.findLast(e=>e.at<=phase)
   if(!read().playing||event?.release!==false||!windows.some(e=>e.release!==false)){
    handover.t+=dt/(event?.handover??.34)
    if(handover.t>=1)handover=null
   }
  }
  if(swim&&state)state.elapsed=clock
  if(field&&state)state.elapsed=clock
  if(carrier&&(state||payload)){
   accumulator+=dt
   while(accumulator>=1/60){settleCarrier(carrier,state??payload,1/60);accumulator-=1/60}
  }
  if(tide&&state){
   accumulator+=dt
   while(accumulator>=1/60){tideStep(tide,state,1/60);accumulator-=1/60}
  }
  const input=current()
  apply(drivePose(rig,input))
  if(dt>0){
   const p={$root:subject.matrixWorld.clone().invert().toArray()}
   for(const h of rig.handles){
    const part=cfg.artifact.parts.find(x=>x.id===h.part)
    p[part.node]=p[h.track??part.node]=obj(h.track??part.node).localToWorld(new Vector3(...(typeof h.anchor==='string'?part.anchors[h.anchor]:h.anchor))).toArray()
   }
   if(!history.length||Object.keys(p).some(k=>!history.at(-1)[k]||p[k].some((v,i)=>Math.abs(v-history.at(-1)[k][i])>1e-5))){
    history.push(p);if(history.length>240)history.shift()
   }
  }
  show()
 }
 function openDemo(values){demo={input:structuredClone(values),manual:false,local:{},phase:{}}}
 function selectDemo(id){
  if(!demo)return
  demo.id=id
  demo.manual=!!id&&Object.hasOwn(demo.local,id)
  if(demo.manual)demo.input=demo.local[id]
 }
 function display(g,dt,clip,duration,time){
  if(!demo||!g.demo.control)return false
  const {id}=g
  const manual=Object.hasOwn(demo.local,id)
  const u=demo.phase[id]=((demo.phase[id]??time/duration)+(manual?0:dt/duration))%1
  const input=manual?demo.local[id]:inputAtPose(rig,clip,u)
  if(demo.id===id)demo.input=input
  apply(drivePose(rig,input),g.demo.nodes)
  return true
 }
 // Approach the next declared safe support before stopping. Only the autonomous
 // clock waits. The local mechanism, UI and environmental decay remain responsive.
 function advance(dt){
  if(demo)return dt
  if(!stimulus?.stopAt||!perturbation.strength||!supported()){
   delete perturbation.stopped
   return dt
  }
  const {d,t,a}=read()
  const stops=rig.tasks?.[a.clip]?.filter(e=>e.hold)??[]
  if(!stops.length)return dt
  const distance=Math.min(...stops.map(e=>{const delta=e.at*d-t;return Math.abs(delta)<1e-6?0:(delta+d)%d}))
  perturbation.stopped=distance<1e-6
  return Math.min(dt,distance)
 }
 return {stimulus,advance,attach(d){sceneDriver=d},get sceneDriver(){return sceneDriver?.enabled?sceneDriver:null},
  stimulate(change){
   if(!stimulus||demo||!supported())return
   if(state)resume()
   Object.assign(perturbation,change)
   advanceResponse(stimulus,perturbation,.016)
  },
  get perturbation(){return perturbation},
  before,apply,send,snapshot,restore,reset,update,align,resume,current,openDemo,selectDemo,display,
  setWorld(id){world=id;if(state)state.world=id},
  touch(id){if(field&&id){send(id,.96);state.held=id;return}if(swim&&id){send(id,.91);state.held=id;return}if(!tide||!id)return;send('pressure',current().pressure);Object.assign(state,{origin:id,age:0,energy:1,pressing:true});take.events.at(-1).touch=id},
  lift(){if(tide&&state){send('pressure',state.pressure);state.pressing=false;take.events.at(-1).lift=true}if((field||swim)&&state?.held){send(state.held,.5);delete state.held}},
  resumeDemo(){if(demo){delete demo.local[demo.id];demo.manual=false}},
  exact:t=>({groups:drivePose(rig,inputAtPose(rig,read().a.clip,t/read().d))}),
  release(k){if(field?.sites.includes(k)||swim?.sites[k])send(k,.5)},value:k=>current()[k],get time(){return clock},get active(){return !!state},get manualDemo(){return !!demo?.manual},
  get history(){return history},trail:node=>history.map(p=>p[node]).filter(Boolean)}
}
