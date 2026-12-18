import {Vector3,Quaternion} from 'three'
import {before} from '../vendor/teardown/clock.mjs'
const el=id=>document.getElementById(id)
export function director({cfg,cam,orbit,span,read,write,play,reduced,select,resetView}){
 const nav=el('chapters'),list=el('chapter'),short=el('tour'),long=el('film'),g=cfg.guide
 if(!g){nav.hidden=true;return}
 let mode='',last=0,elapsed=0,until,original,pinned
 const startTimes=g.shots.map(x=>x.time)
 const title={author:'叙述',sampled:'实测',solver:'状态'}
 const note=el('event')
 const valid=()=>read().a.clip===g.clip
 for(const e of g.events)list.add(new Option(e.fromSec.toFixed(2)+'s · '+e.text,e.id))
 function stop(){
  if(mode==='film'||mode==='part')play(false)
  mode='';short.setAttribute('aria-pressed','false');long.setAttribute('aria-pressed','false')
 }
 function framing(t,instant=false,dt=0){
  const i=Math.max(0,before(startTimes,t)),s=g.shots[i]
  const distance=span*(cfg.stage==='atelier'?3:2.25)*s.distance
  const goal=new Vector3(...s.aim),direction=new Vector3(...s.direction).normalize()
  const old=cam.position.clone().sub(orbit.target),length=old.length()
  old.normalize()
  const rot=new Quaternion().setFromUnitVectors(old,direction),angle=2*Math.acos(Math.min(1,Math.abs(rot.w)))
  const u=instant?1:Math.min(1,dt*1.35/Math.max(.0001,angle))
  const look=old.applyQuaternion(new Quaternion().slerp(rot,u))
  orbit.target.lerp(goal,instant?1:Math.min(1,dt*4))
  const delta=distance-length,speed=span*dt*1.8
  cam.position.copy(orbit.target).addScaledVector(look,length+(instant?delta:Math.max(-speed,Math.min(speed,delta))))
  orbit.update()
  return s
 }
 function jump(e,segment=false){
  if(!valid())return
  original??={...read(),pos:cam.position.clone(),target:orbit.target.clone()}
  stop();resetView();play(false);write(e.fromSec);select(e.part);framing(e.fromSec,true)
  pinned=e;until=e.toSec
  if(segment&&!reduced){mode='part';play(true)}
  note.textContent=title[e.source]+' · '+e.condition+' · '+e.text
 }
 const event=()=>g.events.find(e=>e.id===list.value)
 list.onchange=()=>jump(event())
 el('excerpt').onclick=()=>jump(event(),true)
 el('previous').onclick=()=>{
  stop()
  pinned=null
  if(original){write(original.t);cam.position.copy(original.pos);orbit.target.copy(original.target);orbit.update();play(original.playing);original=null}
 }
 function begin(next){
  if(mode===next)return stop()
  stop();if(!valid())return
  pinned=null;resetView();mode=next;elapsed=0;last=performance.now()
  short.setAttribute('aria-pressed',String(next==='short'));long.setAttribute('aria-pressed',String(next==='film'))
  write(0);play(next==='short');framing(0,true)
 }
 short.onclick=()=>begin('short');long.onclick=()=>begin('film')
 long.hidden=short.hidden=reduced
 for(const name of ['pointerdown','wheel','keydown','blur'])window.addEventListener(name,e=>{if(!['pointerdown','keydown'].includes(name)||e.target!==short&&e.target!==long||name==='keydown'&&!['Enter',' '].includes(e.key))stop()},{capture:true})
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
 function update(){
  const {t,d,playing}=read()
  nav.hidden=!valid();short.hidden=reduced||!valid()
  if(!valid())return
  const now=performance.now(),dt=Math.min(.1,(now-last)/1000);last=now
  if(mode==='film'){
   elapsed+=dt;write(Math.min(d,d*elapsed/18));if(elapsed>=18)stop()
  }
  if(mode==='short'&&(!playing||t>=d-.08))stop()
  if(mode==='part'&&(t>=until-.015||!playing)){write(until);stop()}
  const time=read().t,s=mode&&mode!=='part'?framing(time,false,dt):null
  if(pinned&&(time<pinned.fromSec-.001||time>pinned.toSec+.001))pinned=null
  const e=pinned??g.events.filter(x=>x.fromSec<=time+.001&&x.toSec>=time).at(-1)
  if(e){
   note.textContent=title[e.source]+' · '+e.text+' · '+e.condition+(e.value!=null?' ('+e.value.toFixed(3)+')':'')+(s?.fallback?' · 可隔离查看':'')
   if(document.activeElement!==list)list.value=e.id
  }
 }
 return {update,stop,reset(){stop();original=null;pinned=null},get mode(){return mode}}
}
