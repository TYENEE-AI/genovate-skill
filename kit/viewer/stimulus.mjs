import {Group,Mesh,MeshBasicMaterial,RingGeometry,Box3,Vector3} from 'three'
import {worlds} from '../shared/world.mjs'
export function stimulusPanel({cfg,live,root,scene,read}){
 const spec=live.stimulus
 if(!spec||cfg.reviewOnly)return
 const el=s=>document.getElementById(s),panel=document.createElement('div')
 panel.id='challenge'
 panel.innerHTML='<button id="trySignal"></button><div id="signalTools" hidden><select aria-label="环境" id="signalWorld"></select><input aria-label="移动刺激源" id="signalX" type="range" min="-100" max="100" value="-62"><button id="releaseSignal">撤去</button><button id="keepSignal">按此环境继续</button><output id="signalEffect"></output></div>'
 el('intro').append(panel)
 for(const [id,w] of Object.entries(worlds))el('signalWorld').add(new Option(w.title,id))
 el('signalWorld').value=spec.world
 el('trySignal').textContent=spec.verb
 const change=(strength=1)=>live.stimulate({x:+el('signalX').value/100,world:el('signalWorld').value,strength})
 el('trySignal').onclick=()=>{el('signalTools').hidden=!el('signalTools').hidden;change(el('signalTools').hidden?0:1)}
 el('releaseSignal').onclick=()=>change(0)
 el('signalWorld').onchange=el('signalX').oninput=()=>change()
 el('keepSignal').onclick=()=>{
  const s=live.perturbation
  const request={source:cfg.revisionRef,mode:'evolve',intent:'按此环境提出新的结构和响应，保留原件',environment:{world:s.world,x:s.x,strength:s.strength},observed:spec.ports.map((p,i)=>({input:p.input,response:s.values?.[i]}))}
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(request,null,2)],{type:'application/json'}));a.download='environment.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
 }
 const bounds=new Box3().setFromObject(root),center=bounds.getCenter(new Vector3()),size=bounds.getSize(new Vector3())
 const marker=new Group();scene.add(marker)
 const material=new MeshBasicMaterial({transparent:true,opacity:.8,depthTest:false,depthWrite:false})
 const r=.035*size.length()
 for(const f of [.5,1])marker.add(new Mesh(new RingGeometry(r*f*.88,r*f,40),material))
 marker.visible=false
 return {update(dt,inside,cam){
  const s=live.perturbation
  panel.hidden=inside||read().a.clip==='Gesture'
  marker.visible=!panel.hidden&&!!s.strength
  if(!s.values){el('signalTools').hidden=true;return}
  el('keepSignal').disabled=!s.strength
  const w=worlds[s.world],n=s.values.map(Math.abs).indexOf(s.level)
  marker.position.copy(center).add(new Vector3(s.x*size.x*.49,size.y*.18,0).applyQuaternion(cam.quaternion))
  marker.quaternion.copy(cam.quaternion);material.color.setHex(w.tint)
  const phase=s.stopped?'支承已锁定，撤去后继续':{ready:'已恢复，可再试',recover:'正在回位',sense:'感知',compensate:'补偿'}[s.stage]
  const label=cfg.behavior.drive.inputs.find(k=>k.id===spec.ports[n]?.input)?.label??''
  const text='程序响应 · '+w.label+' · '+phase+(s.level?' · '+label+' '+Math.round(s.values[n]*100)+'%':'')
  if(el('signalEffect').textContent!==text)el('signalEffect').textContent=text
 }}
}
