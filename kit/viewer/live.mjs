import {membrane} from './membrane.mjs'
import {Quaternion,Vector3} from 'three'
import {controller,replay,poseAt} from '../shared/behavior.mjs'
import {clamp,lerp} from '../vendor/machine-skill/math.mjs'
const el=id=>document.getElementById(id)
export function installLive({cfg,root,read,play,reduced}){
 const g=cfg.behavior
 if(!g)return
 const film=g.runoff?.skin&&membrane(g,root)
 const at=replay(g),bindings=g.bindings.map(b=>({...b,obj:root.getObjectByName(b.node)}))
 const markers=[...(cfg.lab?.markers??[])]
 for(const p of cfg.artifact.parts)if(!markers.some(m=>m.part===p.node))markers.push({part:p.node,at:p.anchors?.tip??p.anchors?.rim??p.anchors?.center})
 const anchors=markers.slice(0,96).map(m=>({...m,obj:root.getObjectByName(m.part)}))
 const exact=t=>poseAt(g,at,t)
 const lamps=new Map(),ranges=new Map(),panel=el('environment'),log=[]
 let sim,truncated=false,acc=0,seq=0,blend,active=true,history=[],lastTick=-1
 for(const o of g.outputs.filter(x=>x.property==='light')){
  const m=root.getObjectByName(o.node)
  if(!lamps.has(o.node)){m.material=m.material.clone();lamps.set(o.node,m.material)}
 }
 function snapshot(){return {film:film?.snapshot(),truncated,state:sim?.snapshot(),seq,acc,log:log.slice(),history:history.slice(),lastTick,blend:structuredClone(blend)}}
 function restore(x){film?.restore(x?.film);truncated=x?.truncated??false;sim=x?.state?controller(g,x.state):undefined;acc=x?.acc??0;seq=x?.seq??0;blend=x?.blend;history=x?.history?.slice()??[];lastTick=x?.lastTick??-1;log.length=0;log.push(...x?.log??[])}
 function reset(align=false){
  const start=align&&sim&&!reduced?sim.pose().groups:null
  restore();if(start)blend={start,elapsed:0}
 }
 function send(channel,u,event){
  const {a,t}=read()
  if(!active||a.clip!==g.clip||!Number.isFinite(u)||!g.inputs.some(n=>n.id===channel))return false
  film?.interrupt()
  const c=sim??at(t)
  if(!sim)film?.sample(c)
  const input=event??{channel,u,seq:++seq,tSec:c.state.tick/g.tickHz}
  if(!c.send(input))return false
  if(!sim){play(false);sim=c;blend=reduced?null:{start:exact(t).groups,elapsed:0};history=[]}
  seq=Math.max(seq,input.seq);log.push({...input,tick:c.state.tick});if(log.length>4096){log.shift();truncated=true}
  return true
 }
 const eventInput=e=>{
  const v=e.detail
  if(!v||typeof v!=='object'||Object.keys(v).sort().join()!=='channel,seq,tSec,u'||!g.inputs.some(n=>n.source==='host'&&n.id===v.channel))return
  send(v.channel,v.u,{...v})
 }
 window.addEventListener('genovate-input',eventInput)
 panel.hidden=false
 for(const n of g.inputs){
  const label=document.createElement('label'),r=document.createElement('input'),out=document.createElement('output')
  Object.assign(r,{type:'range',min:0,max:1000,step:1,value:n.defaultU*1000,id:'in-'+n.id,ariaLabel:n.label??n.id})
  label.append(n.label??n.id,out,r);panel.append(label);ranges.set(n.id,{r,out})
  r.oninput=()=>send(n.id,+r.value/1000)
 }
 const back=document.createElement('button');back.textContent='回到原表演';back.id='resumeClip'
 back.onclick=()=>{reset(true);play(!reduced)};panel.append(back)
 const save=document.createElement('button');save.textContent='保存输入';save.id='record'
 save.onclick=()=>{
  const a=document.createElement('a');a.download='input.json';a.href=URL.createObjectURL(new Blob([JSON.stringify({schema:'genovate.input/1',truncated,clip:g.clip,tickHz:g.tickHz,seed:cfg.seed,events:log,untilTick:sim?.state.tick})],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
 };panel.append(save)
 // Three's property mixer caches the previous sample. Restore it before each seek,
 // including a cancelled pointer at an unchanged playhead.
 let base
 function before(){
  if(!base)return
  for(const {obj,path,key} of bindings){
   if(path==='morphTargetInfluences')obj[path].splice(0,base[key].length,...base[key])
   else obj[path].fromArray(base[key])
  }
  base=null
 }
 function apply(pose,f=1){
  base??=Object.fromEntries(bindings.map(({obj,path,key})=>[key,path==='morphTargetInfluences'?obj[path].slice():obj[path].toArray()]))
  for(const {key,path,obj} of bindings){
   const target=pose?.groups[key]??(path==='morphTargetInfluences'?obj[path]:obj[path].toArray())
   const v=blend?.start[key]
   const values=!v?target:path==='quaternion'?new Quaternion().fromArray(v).slerp(new Quaternion().fromArray(target),f).toArray():target.map((u,i)=>lerp(v[i],u,f))
   if(path==='morphTargetInfluences')obj[path].splice(0,values.length,...values)
   else obj[path].fromArray(values)
  }
  root.updateMatrixWorld(true)
 }
 function update(dt,freeze=false){
  const {t,a}=read();active=a.clip===g.clip;panel.hidden=!active||freeze
  if(!active)return
  if(sim&&!freeze&&!document.hidden&&!film?.reading){
   acc=Math.min(4,acc+dt*g.tickHz)
   while(acc>=1){sim.step();acc--}
  }
  const frame=sim&&film?.sample(sim)
  const c=frame?controller(g,frame):sim??at(t),pose=c.pose()
  if(blend){
   const duration=sim?.07:.28
   blend.elapsed+=dt;apply(sim?pose:null,clamp(blend.elapsed/duration));if(blend.elapsed>=duration)blend=null
  }else if(sim)apply(pose)
  for(const [k,m] of lamps)m.emissiveIntensity=pose.lights[k]??1
  for(const [id,{r,out}] of ranges){
   const u=c.state.v[id]
   if(!r.matches(':active'))r.value=Math.round(1000*u)
   out.textContent=Math.round(u*100)+'%'
  }
  const tick=c.state.tick
  if(sim&&!frame&&lastTick!==tick){
   history.push({tick,values:{...c.state.v},xyz:Object.fromEntries(anchors.map(m=>[m.part,m.obj.localToWorld(new Vector3(...m.at??[0,0,0])).toArray()]))});if(history.length>240)history.shift();lastTick=tick
  }
  save.disabled=!sim;back.disabled=!sim
  const state=el('liveStatus'),residual=Math.max(0,...Object.values(c.state.residual))
  const signal=sim&&g.events?.filter(e=>e.down?c.state.v[e.signal]<=e.threshold:c.state.v[e.signal]>=e.threshold).at(-1)
  state.textContent=sim?(residual>.001?'已达边界 · 末端差 '+residual.toFixed(3):signal?.text??'模拟输入 · 正在响应'):'代表动作 · 可接管'
  const d=pose.drainage
  if(d)state.textContent=(frame?'回看 '+Math.round(c.state.v[g.runoff.draw]*100)+'% · ':'')+'归井 '+d.caught+' · 滞留 '+d.stalled+' · 溢出 '+d.spill
  return c
 }
 return {before,send,reset,update,snapshot,restore,at,exact,trail:part=>history.map(h=>h.xyz[part]).filter(Boolean),get time(){return sim?.state.tick/g.tickHz},
 release:id=>{if(!sim)return;sim.release(id);log.push({channel:id,tick:sim.state.tick,release:true});if(log.length>4096){log.shift();truncated=true}},value:id=>(sim??at(read().t)).state.v[id],get active(){return !!sim},apply}
}
