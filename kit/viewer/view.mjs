import {grain} from './grain.mjs'
import {imaging} from './imaging.mjs'
import {rigidBatches} from './rigid-batches.mjs'
import {connectRuntime} from './bridge.mjs'
import {snapshot} from './transition.mjs'
import {separation} from '../shared/separation.mjs'
import {installGestures} from './gestures.mjs'
import {installLive} from './live.mjs'
import {installDrive} from './drive.mjs'
import {encounter} from './encounter.mjs'
import {installWorld} from './world.mjs'
import {template} from './lineage.mjs'
import {installPlate} from './plate.mjs'
import {stream} from './stream.mjs'
import {handling} from './handling.mjs'
import {channelState} from '../channels.mjs'
import {install} from './inspect.mjs'
import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'

const el=id=>document.getElementById(id)
const host=window.__genovateMount
const cfg=host?.viewer??JSON.parse(el('config').textContent)
const shell=__COLONY__&&cfg.behavior?.drive?.mechanisms.some(m=>m.type==='mantle'&&m.design)?template():null
let action=cfg.actions[0]
const paper=cfg.stage==='atelier',tuning=cfg.art??{}
const en=cfg.locale?.startsWith('en'),say=(zh,english)=>en?english:zh
const bytes=host?new Uint8Array(host.model):Uint8Array.from(atob(el('model').textContent),ch=>ch.charCodeAt(0))
el('save').href=URL.createObjectURL(new Blob([bytes],{type:'model/gltf-binary'}))
document.documentElement.lang=cfg.locale||'zh-CN'
document.title=cfg.title+' · Genovate'
document.body.dataset.stage=cfg.stage
document.body.style.setProperty('--accent',cfg.accent||'#ffd399')
document.querySelector('h1').textContent=cfg.title
el('name').textContent=cfg.name
el('story').textContent=cfg.subtitle
el('act').textContent=action.label
el('act').title=cfg.hint||action.feedback
el('reset').textContent=say('复位','Reset')
el('save').textContent=say('下载 GLB ↓','Save GLB ↓')
if(cfg.externalMaster==='model.glb'){
 el('save').textContent=say('轻量 GLB','Light GLB');el('save').download='preview.glb'
 const hd=document.createElement('a');hd.href='model.glb';hd.download='model.glb'
 hd.textContent=say('高精 GLB','Full GLB');hd.title=say('打开同目录的完整贴图文件','Original textures in the adjacent file')
 const hint=document.createElement('span')
 hint.id='masterHint';hint.textContent='高清需同目录 model.glb，缺失时可用轻量版'
 hd.setAttribute('aria-describedby',hint.id)
 el('save').after(hd,hint)
 hd.hidden=true
  if(location.protocol==='http:'||location.protocol==='https:'){
  fetch(hd.href,{method:'HEAD',mode:'same-origin'}).then(r=>{if(r.ok&&!(r.headers.get('content-type')||'').includes('text/html')){hd.hidden=false;hint.hidden=true;return}throw Error()}).catch(()=>{hd.hidden=true;hint.textContent='未找到高清文件，仍可浏览和下载轻量版'})
 }
}
el('bar').ariaLabel=say('动画进度','Timeline')
el('hint').textContent=[cfg.hint,say('拖动旋转 · 滚轮缩放','Drag to orbit · Scroll to zoom')].filter(Boolean).join('　')
if(cfg.enabled&&!cfg.enabled.live&&cfg.behavior)el('story').textContent+=' · 当前仅播放已烘焙动作'
const canvas=document.querySelector('canvas')
canvas.ariaLabel=cfg.title+' · '+say('拖动旋转，双指缩放','Drag to orbit, pinch to zoom')
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
async function start(){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:!!cfg.reviewOnly})
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.6))
 renderer.toneMapping=T.ACESFilmicToneMapping
 renderer.toneMappingExposure=tuning.exposure??(paper?.92:1)
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(33,1,.01,1000)
 const orbit=new OrbitControls(cam,canvas)
 orbit.enablePan=true
 const env=new RoomEnvironment(),pmrem=new T.PMREMGenerator(renderer)
 scene.environment=pmrem.fromScene(env,.04).texture
 env.dispose();pmrem.dispose();scene.environmentIntensity=.6
 const studio=new T.Group();scene.add(studio)
 function light(x,y,z,c,n){const l=new T.DirectionalLight(c,n);l.position.set(x,y,z);studio.add(l);return l}
 const key=paper?light(-4,7,4,0xfff7e9,2.05):light(4,5,3,0xffdfbd,2.1)
 if(paper){light(3,3,-4,0xe5f0ff,2.2);scene.environmentIntensity=.86}
 else light(-2,2,-4,0x82ffff,3.1)
 // Neutral fill, grazing strip and rim can be set per material study.
 if(tuning.lighting){
  const l=tuning.lighting
  if(l.key)key.color.set(l.key)
  if(l.intensity!=null)key.intensity=T.MathUtils.clamp(l.intensity,0,5)
  const rim=studio.children[1]
  rim.color.set(l.rim??'#f7f9ff');rim.intensity=T.MathUtils.clamp(l.edge??2,0,5)
  light(-2,.5,4,l.fill??'#f2f2ff',T.MathUtils.clamp(l.bounce??.62,0,3))
  scene.environmentIntensity=T.MathUtils.clamp(l.environment??.7,0,2)
 }
 const environmentLevel=scene.environmentIntensity
 const g=await new GLTFLoader().parseAsync(bytes.buffer,'')
 scene.add(g.scene)
 const neutral=new T.HemisphereLight(0xffffff,0xe9eeff,2.45)
 neutral.visible=false;scene.add(neutral)
 const mode=el('light')
 g.scene.traverse(o=>{
   if(!o.material?.map)return
   if(o.geometry?.attributes.uv1)grain(o.material)
   mode.hidden=false
   for(const tex of [o.material.map,o.material.normalMap,o.material.roughnessMap])
     if(tex)tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
 })
 mode.textContent=say('平光看纹理','Flat light')
 mode.onclick=()=>{
   neutral.visible=!neutral.visible
   studio.visible=point.visible=glow.visible=!neutral.visible
   stars.visible=!paper&&!neutral.visible
   scene.environmentIntensity=neutral.visible?.28:environmentLevel
   mode.textContent=neutral.visible?say('恢复棚光','Studio light'):say('平光看纹理','Flat light')
 }
 const mix=new T.AnimationMixer(g.scene),anchor=g.scene.getObjectByName(cfg.focusId)
 const list=cfg.actions.map(a=>{
   const clip=T.AnimationClip.findByName(g.animations,a.clip)
   const anim=mix.clipAction(clip)
   anim.setLoop(T.LoopOnce,1);anim.clampWhenFinished=true
   return {a,anim,d:clip.duration}
 })
 const buttons=list.map(({a},i)=>{
   const btn=i?document.createElement('button'):el('act')
   if(i){btn.id='action'+i;el('choices').append(btn)}
   btn.textContent=a.label;btn.title=a.feedback
   return btn
 })
 document.body.classList.toggle('multi',list.length>1)
 let duration,anim,fade,undoDisplay
 function select(i,blend=false){
   fade=anim&&blend&&!reduced?{apply:snapshot(g.scene,cfg.body?.contacts),u:0}:null
   mix.stopAllAction()
   action=list[i].a;duration=list[i].d;anim=list[i].anim
   anim.reset().setEffectiveWeight(1).play();anim.paused=true
   el('bar').max=duration
   buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)))
 }
 function seek(t,dt=0){
   if(typeof undoDisplay==='function')undoDisplay()
   anim.time=t;mix.update(0);g.scene.updateMatrixWorld(true)
   if(fade){
     fade.u=Math.min(1,fade.u+dt/.24)
     if(fade.u>=1)fade=null
     else fade.apply(fade.u**2*(3-2*fade.u))
   }
 }
 const box=new T.Box3()
 for(let j=0;j<list.length;j++){
   select(j)
   for(let i=0;i<=8;i++){seek(duration*i/8);box.expandByObject(g.scene,true)}
 }
 select(0);seek(channelState(action).tSec)
 const center=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3())
 const span=Math.max(size.x,size.y,size.z),dir=new T.Vector3(...(cfg.camera||[.25,.2,1])).normalize()
 const dist=span*(paper?3:2.25)
 let floor
 if(paper&&cfg.ground!=null){
   renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.VSMShadowMap
   key.castShadow=true
   key.position.normalize().multiplyScalar(span*3).add(center);key.target.position.copy(center);scene.add(key.target)
   key.shadow.mapSize.set(768,768);key.shadow.radius=6;key.shadow.blurSamples=6
   const s=span*.86
   Object.assign(key.shadow.camera,{left:-s,right:s,top:s,bottom:-s,near:.05*span,far:6*span})
   key.shadow.camera.updateProjectionMatrix()
   key.shadow.normalBias=.002*span;key.shadow.bias=-.00025
   g.scene.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true})
   floor=new T.Mesh(new T.PlaneGeometry(span*9,span*9),new T.ShadowMaterial({color:0x263038,opacity:.23,depthWrite:false}))
   floor.rotation.x=-Math.PI/2;floor.position.set(center.x,cfg.ground,center.z);floor.receiveShadow=true;scene.add(floor)
 }
 function home(){
   orbit.target.copy(center)
   cam.position.copy(center).addScaledVector(dir,dist)
   orbit.minDistance=.69*span;orbit.maxDistance=4*span
   cam.near=span*.01;cam.far=span*30;cam.updateProjectionMatrix();orbit.update()
 }
 function resize(){
   const w=innerWidth,h=innerHeight,compact=w<=760||w<=h
   renderer.setSize(w,h)
   const available=Math.min(w*(compact?.84:.59),h*(compact?.47:.69))*(compact?(tuning.mobileScale??1):(tuning.scale??1))
   cam.zoom=2*dist*Math.tan(T.MathUtils.degToRad(cam.fov/2))*available/(span*h)
   cam.setViewOffset(w,h,compact?0:-w*.124,compact?-.048*h:.015*h,w,h)
   cam.updateProjectionMatrix()
 }
 home();resize();window.addEventListener('resize',resize)
 const viewport=new ResizeObserver(()=>{if(!task?.active)resize()})
 viewport.observe(document.documentElement)
 let seed=cfg.seed>>>0
 const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
 const dots=Array.from({length:960},()=>[(rand()-.5)*span*5,(rand()-.5)*span*4,-span*(.6+rand()*2)]).flat()
 const dust=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(dots,3))
 const stars=new T.Points(dust,new T.PointsMaterial({size:span*.004,color:0xc5e4ff,transparent:true,opacity:.52}))
 stars.position.copy(center);stars.visible=!paper;scene.add(stars)
 const point=new T.PointLight(cfg.accent||0xffaa55,1,span*.7)
 scene.add(point)
 const glowCanvas=document.createElement('canvas');glowCanvas.width=glowCanvas.height=128
 const ctx=glowCanvas.getContext('2d'),grad=ctx.createRadialGradient(64,64,0,64,64,64)
 grad.addColorStop(0,'#ffffffff');grad.addColorStop(.42,'#ffffff37');grad.addColorStop(1,'#ffffff00')
 ctx.fillStyle=grad;ctx.fillRect(0,0,128,128)
 const glow=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(glowCanvas),color:cfg.accent,blending:T.AdditiveBlending,depthWrite:false,transparent:true}))
 scene.add(glow)
 const waves=new T.Group();scene.add(waves)
 for(let i=0;i<3;i++){
   const m=new T.Mesh(new T.TorusGeometry(1,.003,6,96),new T.MeshBasicMaterial({color:cfg.accent,transparent:true}))
   m.rotation.x=action.effect==='inward-wave'?1.35:0;waves.add(m)
 }
 let playing=!reduced&&!action.control.default,t=channelState(action).tSec,triggered=false,last=performance.now(),idle=0,drag=false
 const close=el('detail'),focus=cfg.detailId&&g.scene.getObjectByName(cfg.detailId)
 const target=new T.Vector3()
 let near=false
 function inspect(on){
   near=on;idle=0
   document.body.classList.toggle('closeup',near)
   close.textContent=near?say('全貌','Full'):say('近看','Detail')
   close.setAttribute('aria-pressed',String(near))
   home()
   if(near){
     orbit.minDistance=.19*span
     focus.getWorldPosition(orbit.target)
     cam.position.copy(orbit.target).addScaledVector(dir,dist/(cfg.detailScale??2.9))
     orbit.update()
   }
 }
 if(focus){
   close.hidden=false;close.textContent=say('近看','Detail')
   close.onclick=()=>inspect(!near)
 }
 function play(on){
   playing=on
   el('play').dataset.paused=String(!on)
   el('play').textContent=on?say('暂停','Pause'):say('播放','Play')
 }
 play(playing)
 const bar=el('bar');bar.max=duration
 el('play').onclick=()=>{if(live?.resume)live.resume();else if(live?.active)live.reset(true);if(!playing&&t===duration)t=0;play(!playing)}
 const read=()=>({a:action,t,d:duration,playing,triggered,i:cfg.actions.indexOf(action)})
 const live=__LIVE__&&cfg.enabled?.live&&cfg.behavior?(cfg.behavior?.drive?installDrive:installLive)({cfg,root:g.scene,read,play,reduced,seekTime:v=>{t=v}}):null
 const lab=install({clips:g.animations,cancel:()=>grips?.cancel(),live,cfg,scene,root:g.scene,cam,renderer,orbit,span,play,seek,reduced,say,
   read,
   write:(time,i,trigger=false)=>{if(i!=null){live?.reset();select(i)}t=time;idle=0;triggered=trigger;seek(t)}
 })
 undoDisplay=()=>{lab.before();live?.before()}
 let camera=cam
 const grips=__GRIPS__&&cfg.enabled?.handles&&cfg.artifact?.handles?.length?installGestures({cfg,canvas,camera:()=>camera,root:g.scene,orbit,lab,read,live,play,reduced,write:value=>{t=value;idle=0;triggered=false;seek(t)}}):null
 bar.onpointerdown=()=>play(false)
 bar.oninput=()=>{live?.reset();play(false);t=+bar.value;triggered=false}
 buttons.forEach((button,i)=>button.onclick=()=>{
   grips?.cancel();lab.exit();lab.reset()
   const previous=live?.current?.()
   live?.reset(true)
   const stayPaused=!playing&&list.length>1
   const switching=action!==list[i].a
   const synced=switching&&action.sync&&action.sync===list[i].a.sync,progress=t/duration
   select(i,switching&&!stayPaused&&cfg.enabled?.body95)
   t=channelState({...action,peakSec:action.peakSec??cfg.peakSec},switching&&action.control.default?'switch':'trigger',{reduced}).tSec
   if(synced)t=progress*duration
   if(previous&&synced)live.align(previous)
   if(switching&&action.control.default){triggered=false;play(false);idle=0;return}
   triggered=true;play(!reduced&&!stayPaused);idle=0
 })
 el('reset').onclick=()=>{grips?.cancel();lab.exit();lab.reset();live?.reset();select(0);t=channelState(action,'reset').tSec;if(action.control.default)play(false);triggered=false;idle=0;inspect(false)}
 const task=cfg.sceneTask&&!cfg.reviewOnly?encounter({cfg,host,studio,root:g.scene,scene,cam,orbit,live,grips,renderer,span,center,stars,floor,canvas,reduced,lab,read,play,restoreClip:x=>{live?.reset();select(Math.max(0,x.i));t=x.t;triggered=x.triggered;if(near)inspect(false)},seekTime:v=>{t=v}}):null
 const world=!task&&live&&__LIVE__?installWorld({root:g.scene,scene,cam,cfg,live,orbit,canvas,play,read,reduced,shell,grips,seekTime:v=>{t=v}}):null
 const plate=task?null:live&&installPlate({cfg,root:g.scene,read,grips,live,renderer,scene,camera:()=>camera,world,lab})
 const water=!task&&live&&cfg.behavior?.drive?.mechanisms.some(m=>m.type==='swimmer')?stream(live,read,play,reduced):null
 if(cfg.revisionRef&&!cfg.reviewOnly){
  const button=document.createElement('button')
  button.id='refineRequest';button.textContent=say('导出精修请求','Refinement request')
  button.title=say('保存选中的部位与姿态，交给 Agent 确认预算','Save selected area and pose for the agent')
  button.onclick=()=>{
   const group=lab.active&&el('groupPicker')?.value
   const data={source:cfg.revisionRef,scope:[group||grips?.selected?.part||'body'],text:'精修当前选择',
    bookmark:{clip:read().a.clip,time:read().t,pose:live?.current?.(),group:group||undefined,eye:camera.position.toArray()}}
   const a=document.createElement('a');a.download='refine-request.json'
   a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.click()
   setTimeout(()=>URL.revokeObjectURL(a.href),1000)
  }
  el('environment').append(button)
  const second=button.cloneNode(true);second.id='refineGroup';second.onclick=button.onclick;el('diagram').append(second)
 }
 const handleLoad=live&&cfg.behavior?.drive&&handling({rig:cfg.behavior.drive,scene,live,read,play,grips})
 window.addEventListener('keydown',e=>{
   if(e.altKey||e.metaKey||e.ctrlKey||document.querySelector('dialog[open]'))return
   if(e.key==='Escape'){if(lab.exit())return;el('reset').click();return}
   if(e.target!==document.body)return
   if(e.code==='Space'){e.preventDefault();el('play').click()}
 })
 orbit.addEventListener('start',()=>{drag=true;idle=0})
 orbit.addEventListener('end',()=>{drag=false;idle=0})
 document.addEventListener('visibilitychange',()=>{last=performance.now()})
 const batches=task&&rigidBatches(g.scene,g.animations,span)
 let staticSince=0,crisp=false,stopped=false,frame,initialized=false
 function lost(e){
  if(stopped)return
  e.preventDefault()
  play(false)
  const msg=document.createElement('button')
  msg.id='recoverGraphics';msg.textContent=say('画面中断 · 重新打开作品','Graphics paused · Reopen')
  msg.style.cssText='position:fixed;inset:45% auto auto 50%;transform:translateX(-50%);padding:16px;background:#fff;color:#222;z-index:999'
  msg.onclick=()=>location.reload()
  document.body.append(msg)
 }
 function restored(){
  lens?.reset();document.getElementById('recoverGraphics')?.remove()
  wake()
 }
 canvas.addEventListener('webglcontextlost',lost)
 canvas.addEventListener('webglcontextrestored',restored)
 function dispose(){
  if(stopped)return
  stopped=true;cancelAnimationFrame(frame);viewport.disconnect();window.removeEventListener('resize',resize)
  canvas.removeEventListener('webglcontextlost',lost);canvas.removeEventListener('webglcontextrestored',restored)
  lens?.dispose();batches?.dispose();task?.world.dispose()
  grips?.cancel();orbit.dispose();mix.stopAllAction();mix.uncacheRoot(g.scene)
  const resources=new Set([scene.environment])
  scene.traverse(o=>{
   if(o.geometry)resources.add(o.geometry)
   if(o.isInstancedMesh)resources.add(o)
   if(o.skeleton)resources.add(o.skeleton)
   if(o.shadow)resources.add(o.shadow)
   for(const m of [o.material].flat().filter(Boolean)){
    resources.add(m)
    for(const map of Object.values(m))if(map?.isTexture)resources.add(map)
   }
  })
  for(const resource of resources)resource?.dispose?.()
  URL.revokeObjectURL(el('save').href);renderer.dispose();renderer.forceContextLoss()
 }
 const bridge=host&&connectRuntime({host,cfg,scene,root:g.scene,canvas,read,play,cam,orbit,camera:()=>camera,
  lab,task,grips,renderer,el,drawStill:()=>renderer.render(scene,camera),dispose})
 if(host)host.release=dispose
 // A paused artifact needs no repeated GPU draws. Give damping and transitions time to settle.
 let awakeUntil=performance.now()+1800
 const wake=()=>{awakeUntil=performance.now()+1200}
 const lens=task&&cfg.sceneTask?.lighting?imaging(renderer,scene,cam,orbit,task,g.scene,cfg.sceneTask,reduced,read,play,wake):null
 if(lens)el('fieldLens').onclick=()=>{el('moreTask').click();lens.start()}
 orbit.addEventListener('change',wake)
 for(const k of ['pointerdown','pointermove','pointerup','keydown','input','click','resize','wheel','pageshow','visibilitychange'])window.addEventListener(k,wake,{capture:true,passive:true})
 function draw(now){
   if(stopped)return
   bridge?.tick()
   const dt=Math.max(0,Math.min(.1,(now-last)/1000));last=now
   if(playing&&!document.hidden&&!task?.active){
     t+=live?.advance?.(dt)??dt
     if(t>=duration){if(action.returnTo){const next=cfg.actions.findIndex(a=>a.clip===action.returnTo);t-=duration;select(next,true)}else if(action.control?.loop===false){t=duration;play(false)}else t%=duration;triggered=false}
     if(!drag)idle+=dt
   }
   seek(t,playing?dt:0)
   if(lab.active&&cfg.behavior?.drive&&live?.active&&!document.body.classList.contains('overview'))live.update(0,false)
   else live?.update(dt,lab.active)
   task?.update(dt)
   if(near&&!lab.active&&!task?.active){
     focus.getWorldPosition(target)
     cam.position.add(target.clone().sub(orbit.target))
     orbit.target.copy(target)
   }
   const p=Math.pow(Math.sin(Math.PI*t/duration),4)
   anchor.getWorldPosition(point.position);glow.position.copy(point.position);waves.position.copy(point.position)
   const strength=lab.active&&lab.amount>0?0:cfg.glow??(paper?0:1)
   glow.material.opacity=strength
   glow.scale.setScalar(span*(.32+p*.28));point.intensity=span*span*(.032+.11*p)*strength
   const elapsed=t-action.startSec
   waves.visible=!neutral.visible&&triggered&&!reduced&&['pulse','inward-wave'].includes(action.effect)
   waves.children.forEach((m,i)=>{
     const u=T.MathUtils.clamp(elapsed/duration*3.5-i*.13,0,1)
     m.scale.setScalar(span*(.04+.7*(action.effect==='inward-wave'?1-u:u)))
     m.material.opacity=.76*Math.sin(Math.PI*u)
   })
   const beat=(action.beats??cfg.beats)?.filter(([s])=>s<=t).at(-1)?.[1]||''
   const status=triggered&&elapsed<.8&&!reduced?action.feedback:beat
   const message=live?.active?el('liveStatus').textContent:status
   if(el('status').textContent!==message)el('status').textContent=message
   bar.value=t;el('time').textContent=live?.active?'实时 · '+live.time.toFixed(1)+' s':t.toFixed(1)+' / '+duration.toFixed(1)+' s'
   orbit.autoRotate=!task?.active&&!lab.active&&!lab.manual&&!near&&!drag&&playing&&!reduced&&idle>25
   orbit.autoRotateSpeed=.48;orbit.update(dt)
   camera=lab.update()
   world?.update(dt,lab.active,camera)
   grips?.update()
   plate?.()
   water?.(dt,lab.active)
   handleLoad?.(lab.active||task?.active,camera)
   if(cfg.externalMaster&&innerWidth>=850&&renderer.capabilities.maxTextureSize>=4096){
    const busy=playing||drag||grips?.active||lab.active
    staticSince=busy?0:staticSince+dt
    const next=staticSince>.45
    if(next!==crisp){
     crisp=next
     const limit=Math.sqrt(4200000/(innerWidth*innerHeight))
     renderer.setPixelRatio(crisp?Math.max(1,Math.min(2,limit)):Math.min(devicePixelRatio,1.6))
    }
   }
   if(playing||lab.active||task?.moving||grips?.active||live?.active||drag||fade)wake()
   if(!initialized||now<awakeUntil){
    if(task?.active)batches.draw(camera,orbit,task.world.quality>0,()=>lens?lens.shot(now,playing||drag||grips?.active||task.moving||!orbit.enabled,[task.state.tick,task.world.quality,...Object.values(task.state.input),...Object.values(task.state.objects)].join('|')):renderer.render(scene,camera))
    else {if(lens?.capturing)lens.stop();renderer.render(scene,camera)}
    lab.inset?.(scene)
   }
   if(__AUDIT__)window.audit={lens,task,read,live,lab,grips,root:g.scene,cam:camera,renderer,orbit,wake,dispose,scene}
   if(!initialized){initialized=true;bridge?.ready()}
   if(!stopped)frame=requestAnimationFrame(draw)
 }
 if(cfg.reviewOnly){
   // Only in the private preview assembled by the review command.
   document.body.querySelectorAll('header,footer,#intro,#hint').forEach(n=>n.hidden=true)
   document.body.querySelectorAll('header,footer').forEach(n=>n.style.display='none')
   const clay=new T.MeshStandardMaterial({color:0x71807f,metalness:.1,roughness:.56,side:T.DoubleSide})
   window.readSolver=(time,markers)=>{
     live.before();const sampled=live.exact(time);live.apply(cfg.behavior?.drive?sampled.groups:sampled)
     return markers.map(({part,at})=>{const o=g.scene.getObjectByName(part);return {p:o.localToWorld(new T.Vector3(...at)).toArray(),q:o.getWorldQuaternion(new T.Quaternion()).toArray(),weights:o.morphTargetInfluences?.slice()}})
   }
   window.readPose=(time,markers,index=0)=>{
     select(index);seek(time)
     return markers.map(({part,at})=>{
       const o=g.scene.getObjectByName(part)
       return {p:o.localToWorld(new T.Vector3(...at)).toArray(),q:o.getWorldQuaternion(new T.Quaternion()).toArray(),weights:o.morphTargetInfluences?.slice()}
     })
   }
   const localPlan=cfg.inspectionPlan?.local?.[cfg.inspectionPlan.active],wholePlan=cfg.inspectionPlan?.global
   const peeled=new Set()
   for(const unit of localPlan?.groups??[])if(unit.peel)for(const id of unit.parts){
    g.scene.getObjectByName(cfg.artifact.parts.find(p=>p.id===id).node)?.traverse(o=>{if(o.isMesh&&o.visible)peeled.add(o)})
   }
   const localOffsets=localPlan&&separation(g.scene,cfg.artifact.parts,localPlan),wholeOffsets=wholePlan&&separation(g.scene,wholePlan.units,wholePlan)
   const lightMaterials=new Map()
   g.scene.traverse(o=>{if(o.material?.emissive)lightMaterials.set(o.material,o.material.emissiveIntensity)})
   const originalKey=key.position.clone(),surfaces=[]
   g.scene.traverse(o=>{
     if(o.isMesh&&o.material?.normalMap&&o.material.map)surfaces.push({o,mat:o.material,variants:new Map()})
   })
   const masks=new Map(),originalVisibility=new Map()
   g.scene.traverse(o=>{if(o.isMesh)originalVisibility.set(o,o.visible)})
   window.renderStudy=({time,direction,detail,scale,exposure,clip,locked,gray,apart,unlit,normals,finishLayer='full',finishPart,lightFrom,bare=false,pixelRatio,regions})=>{
     if(pixelRatio)renderer.setPixelRatio(pixelRatio)
     for(const [o,visible] of originalVisibility)o.visible=visible&&(!bare||!/^(arch|shell|shield|visor|cheek|access|shutter|hood|plate|gate|fairing|case|cover|seam|etch|scute|canopy|fringe|rail\d+e)/i.test(o.name))
     key.position.copy(originalKey)
     if(lightFrom)key.position.fromArray(lightFrom)
     for(const {o,mat,variants} of surfaces){
       o.material=mat
       if(finishLayer==='full'||finishPart&&o.name!==finishPart)continue
       if(!variants.has(finishLayer)){
         const m=mat.clone()
         if(finishLayer==='unbaked'){
          m.metalnessMap=m.roughnessMap=m.normalMap=m.aoMap=null
         }else{
         m.map=null;m.color.setRGB(.38,.38,.38)
         m.metalnessMap=m.roughnessMap=null;m.roughness=.62;m.metalness=.14
         if(finishLayer==='plain'||finishLayer==='ao')m.normalMap=null
         if(finishLayer!=='ao')m.aoMap=null
         }
         variants.set(finishLayer,m)
       }
       o.material=variants.get(finishLayer)
     }
     localOffsets?.restore();wholeOffsets?.restore()
     const full=apart==='global',reviewPlan=full?wholePlan:localPlan,reviewOffsets=full?wholeOffsets:localOffsets
     for(const o of peeled)o.visible=!apart||full
     for(const [m,x] of lightMaterials)m.emissiveIntensity=unlit?0:x
     scene.overrideMaterial=normals?new T.MeshNormalMaterial({side:T.DoubleSide}):gray?clay:null
     select(clip?list.findIndex(x=>x.a.clip===clip):0)
     seek(time)
     if(apart)reviewOffsets?.apply(1)
     const detailPoint=id=>{
      const o=g.scene.getObjectByName(id),box=new T.Box3().setFromObject(o,true)
      return box.isEmpty()||id===cfg.detailId?o.getWorldPosition(new T.Vector3()):box.getCenter(new T.Vector3())
     }
     const target=locked?new T.Vector3(...locked.target):apart&&reviewPlan?new T.Vector3(...reviewPlan.frame.center):detail?detailPoint(detail):center
     const distance=locked?.distance??dist,span0=locked?.span??(apart&&reviewPlan?reviewPlan.frame.span:span)
     cam.clearViewOffset();cam.aspect=innerWidth/innerHeight
     cam.near=locked?.near??span*.01;cam.far=locked?.far??span*30
     cam.zoom=locked?.zoom??(2*distance*Math.tan(T.MathUtils.degToRad(cam.fov/2))*.79*scale/span0)
     cam.position.copy(target).addScaledVector(direction?new T.Vector3(...direction).normalize():dir,distance)
     cam.lookAt(target);cam.updateProjectionMatrix()
     renderer.toneMappingExposure=exposure
     point.visible=stars.visible=glow.visible=waves.visible=false
     if(floor)floor.visible=false
     if(regions){
      const original=new Map(),ids=new Map(regions.map((id,i)=>[id,i+1]))
      g.scene.traverse(o=>{
       if(!o.isMesh)return
       const index=ids.get(o.name)??0
       if(!masks.has(index))masks.set(index,new T.MeshBasicMaterial({color:index*0x110000,side:T.DoubleSide,toneMapped:false}))
       original.set(o,o.material);o.material=masks.get(index)
      })
      renderer.render(scene,cam)
      const ctx=document.createElement('canvas');ctx.width=canvas.width;ctx.height=canvas.height
      const dest=ctx.getContext('2d');dest.drawImage(canvas,0,0)
      const data=dest.getImageData(0,0,ctx.width,ctx.height).data,counts=regions.map(()=>0)
      for(let i=0;i<data.length;i+=4){const n=Math.round(data[i]/17)-1;if(n>=0&&n<counts.length&&data[i+3]>225)counts[n]++}
      for(const [o,m] of original)o.material=m
      return Object.fromEntries(regions.map((id,i)=>[id,counts[i]]))
     }
     renderer.render(scene,cam)
     const thumb=document.createElement('canvas');thumb.width=200;thumb.height=160
     const c=thumb.getContext('2d');c.drawImage(canvas,0,0,200,160)
     const pixels=c.getImageData(0,0,200,160).data
     let l=200,r=0,b=0,t=160,ink=0,bright=0,dark=0
     for(let i=0;i<pixels.length;i+=4){
       if(pixels[i+3]<125)continue
       const x=i/4%200,y=Math.floor(i/800),lum=(pixels[i]*.21+pixels[i+1]*.72+pixels[i+2]*.07)
       l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)
       ink++;if(lum>249)bright++;if(lum<12)dark++
     }
     if(!ink)throw Error('主角不在取景范围内。')
     if(floor)floor.visible=true
     renderer.render(scene,cam)
     const capture={matrix:cam.matrixWorld.toArray(),projection:cam.projectionMatrix.toArray(),
      size:[canvas.width,canvas.height],viewport:[innerWidth,innerHeight],exposure:renderer.toneMappingExposure,
      light:studio.children.map(l=>[l.position.toArray(),l.color.toArray(),l.intensity]),environment:scene.environmentIntensity,
      stage:cfg.stage,clip:action.clip,time,apart:apart||false,gray:!!gray,normals:!!normals,unlit:!!unlit,
      finishLayer,finishPart,detail,disturbance:cfg.sceneTask?.start??null}
     return {capture,locked:{target:target.toArray(),distance,span:span0,near:cam.near,far:cam.far,zoom:cam.zoom},width:(r-l+1)/200,height:(b-t+1)/160,margin:Math.min(l,199-r,t,159-b),bright:bright/ink,dark:dark/ink}
   }
 }else frame=requestAnimationFrame(draw)
}
start().catch(e=>{
 if(host){host.fail(e);return}
 console.error(e)
 el('error').hidden=false
 if(cfg.poster){const img=new Image();img.src='data:image/png;base64,'+cfg.poster;img.alt=cfg.title+' · 静态预览';img.id='poster';document.body.prepend(img)}
 for(const id of ['play','choices','bar','reset','detail','inside','light','environment','handle','hint'])el(id).hidden=true
 el('error').textContent=say('当前浏览器无法显示 3D。可下载模型，在支持动画的 GLB 查看器打开。','3D unavailable. Download the GLB to play it in an animation viewer.')
 for(const id of ['play','act','bar','reset'])el(id).disabled=true
})

