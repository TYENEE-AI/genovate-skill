import * as T from 'three'
import {solveCarrier,toControls} from '../shared/carrier.mjs'
const el=id=>document.getElementById(id)
export function handling({rig,scene,live,read,play,grips}){
 const m=rig.mechanisms.find(x=>x.type==='carrier')
 if(!m)return
 const ui=document.createElement('div');ui.id='handling'
 ui.innerHTML=`<div><button id="aim">对准热锭</button> <button id="clasp">收爪</button> <button id="deliver">移到腹下</button></div><output id="outcome" role="status"></output>`
 document.body.append(ui)
 const group=new T.Group();scene.add(group)
 const indicator=new T.Mesh(new T.TorusGeometry(.245,.024,7,40),new T.MeshBasicMaterial({color:0x24bbba,transparent:true,opacity:.9,depthTest:false}))
 indicator.renderOrder=10
 group.add(indicator)
 const line=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3()]),new T.LineDashedMaterial({color:0xd9471f,dashSize:.081,gapSize:.06,depthTest:false,transparent:true}))
 group.add(line);line.renderOrder=9;line.frustumCulled=false
 const target=[m.shoulder,-1.36,m.front-1.7]
 const aim=point=>{
  play(false);grips.choose('craneR')
  const entries=Object.entries(toControls(m,point))
  live.send('elbow',.5)
  for(const [k,v] of entries)live.send(k,v)
 }
 el('aim').onclick=()=>aim(live.current().cargo)
 el('clasp').onclick=()=>live.send('grip',live.value('grip')>.6?0:1)
 el('deliver').onclick=()=>aim(target)
 return (inside,cam)=>{
  group.visible=!(ui.hidden=inside||read().a.clip==='Gesture')
  if(!group.visible)return
  const s=live.current(),r=solveCarrier(m,s)
  const place=r.held?target:r.payload
  indicator.position.fromArray(place);indicator.quaternion.copy(cam.quaternion)
  const miss=r.right.error>.035
  line.visible=miss
  if(miss){
   const v=line.geometry.attributes.position
   v.setXYZ(0,...r.right.actual);v.setXYZ(1,...r.goal);v.needsUpdate=true;line.computeLineDistances()
  }
  indicator.material.color.setHex(miss?0xeb652d:r.gap<.086?0x309563:0x128f99)
  const result=miss?'超出行程 · 还差 '+r.right.error.toFixed(2)+' 模型单位':r.held?
   Math.hypot(...target.map((v,i)=>v-r.payload[i]))<.115?'已送至腹下 · 可以松爪':'已握住 · 负载 '+Math.round(s.load*100)+'%':
   s.grip>.96?'空抓 · 先松爪对准':r.gap<.086?'已接触 · 可以收爪':'拖右爪到标记处，或点对准'
  if(el('outcome').textContent!==result)el('outcome').textContent=result
  el('clasp').textContent=s.grip>.6?'松爪':'收爪'
 }
}
