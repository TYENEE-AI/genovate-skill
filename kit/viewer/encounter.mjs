import * as T from 'three'
import {bindOperation} from '../shared/operation.mjs'
import {workface} from './workface.mjs'
import {layoutTargets} from './label-layout.mjs'
import {instruments} from './field-ui.mjs'
import {site} from './site.mjs'
import {startTask,inheritWorld,applyEvent,stepTask,taskPose,dt} from '../shared/encounter.mjs'
import {saveTake,replay} from '../shared/scene-take.mjs'
import {guideState} from './guide.mjs'
import {origins} from './origins.mjs'
const el=id=>document.getElementById(id)
const V=T.Vector3
function button(box,id,text,fn){
 const b=document.createElement('button');b.id=id;b.textContent=text;b.onclick=fn;box.append(b);return b
}
function area(id,kind='div'){
 const x=document.createElement(kind);x.id=id;document.body.append(x);return x
}
const labels={probe:'探到岩壁，收拢探路',approach:'正在靠近目标',arrived:'到达标记',patrol:'正在寻找方向',coast:'停推滑行',recover:'通路恢复',blocked:'受阻，正在退让',brake:'减速对接',shaded:'桌面已在阴影里',sun:'光落在桌面上',idle:'等待变化'}
import {contour} from './contour.mjs'
export function encounter(opts){
 const {cfg,cam,read,play,live,lab,canvas,orbit,root,grips,seekTime}=opts,t=cfg.sceneTask,rig=cfg.behavior?.drive
 bindOperation(t,(ok,msg)=>{if(!ok)throw Error(msg)})
 const world=site(opts),ray=new T.Raycaster(),panel=el('environment'),nav=document.querySelector('nav')
 const more=area('taskMenu'),tools=area('taskTools'),notice=area('taskHint'),recordBar=area('takeBar')
 document.body.classList.add('playable')
 document.body.classList.toggle('sunny',t.goal==='shade'||t.lightUI===true)
 notice.role='status';notice.ariaLive='polite'
 const draggable=[...world.objects.values()].filter(x=>x.o.dragAxis)
 let s=startTask(t,rig),studio=false,shown=false,hidden=false,carry=0,undo,drag,lastHint,returnTo,rec,preview,kept=cfg.recording,player
 let past=0,interacted=false,hideLater,first=true,playing=read().playing
 const active=()=>!studio&&!hidden&&!lab.active
 const say=(text,ms=3000)=>{
  clearTimeout(hideLater);notice.textContent=text;notice.hidden=!text
  if(ms)hideLater=setTimeout(()=>notice.hidden=true,ms)
 }
 function menu(open){if(open)ui();more.hidden=!open;toggle.setAttribute('aria-expanded',String(open))}
 const toggle=button(nav,'moreTask','更多',()=>menu(more.hidden));menu(false)
 const history=cfg.ancestry&&origins({root,cam,canvas,cfg,menu,more,say,button,play,read,active,grips})
 const back=button(more,'studio','纯色展台',()=>switchStudio(!studio))
 const repeat=t.trace||t.terrain&&!t.terrain.travel&&t.terrain.crust!==false&&t.goal==='carry'
 if(repeat)button(more,'repeatWorld','保留痕迹再来一次',()=>{
  menu(false);const old=s
  el('reset').click()
  inheritWorld(s,old)
  say('已回到起点，留下的痕迹仍会起作用。复位可清空。')
 })
 const guide=guideState(t)
 let wasPlaying=read().playing
 let muted=false
 const hint=()=>guide.prompt(read().playing)??(t.responds?t.hint:'拖动背景旋转，滚轮靠近')
 button(more,'guideNow','带我试一次',()=>{
  menu(false);say(hint(),8000)
  const tag=draggable.find(x=>x.o.id===(t.presentation?.guide?.target??t.target))?.tag
  if(tag&&!tag.hidden){tag.focus({preventScroll:true});if(!opts.reduced)tag.animate([{outline:'3px solid currentColor',outlineOffset:'8px'},{outline:'1px solid transparent',outlineOffset:'0px'}],{duration:620,iterations:2})}
 })
 const quiet=button(more,'guideQuiet','少些提示',()=>{
  muted=!muted;quiet.textContent=muted?'恢复提示':'少些提示';quiet.setAttribute('aria-pressed',String(muted));menu(false);say(muted?'':hint())
 })
 if(!opts.host)button(more,'handoffNote','带回对话的续作说明',()=>{
  menu(false)
  const n=cfg.title||cfg.name||'当前作品',label=t.interaction?.feedback?.label
  const value=s.result[t.interaction?.feedback?.metric]
  const text=['作品《'+n+'》',grips?.selected?.part?'选中 '+grips.selected.part:'',label&&Number.isFinite(value)?label+' '+value.toFixed(2):'',read().playing?'正在播放':'已暂停','希望保留…，接下来想改…','要延续版本和动作，请同时提供原工程或操作记录。'].filter(Boolean).join('\n')
  const a=document.createElement('a');a.download='continue.txt';a.href=URL.createObjectURL(new Blob([text],{type:'text/plain'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)
 })
 let recent,lastKey,lastValue,studioClip,lastTrial
 const simple=button(more,'basicView','简化场景',()=>{
  const basic=simple.getAttribute('aria-pressed')!=='true'
  world.simplify(basic);simple.setAttribute('aria-pressed',String(basic))
  simple.textContent=basic?'恢复场景细节':'简化场景';menu(false)
 })
 if(t.lighting)button(more,'fieldLens','近景取景',()=>{})
 const instant=button(more,'lastMoment','回看刚才',()=>{menu(false);watch({...recent,until:Math.min(3600,Math.max(recent.until,1+(recent.events.at(-1)?.tick??0)))})})
 const pin=button(more,'lockLeaf','固定这组百叶',()=>{
  menu(false);checkpoint()
  if(lastKey in s.owned)dispatch({op:'release',channel:lastKey})
  else dispatch({op:'set',channel:lastKey,u:lastValue??s.input[lastKey]})
  say((lastKey in s.owned?'已固定':'已放开')+' · '+rig.inputs.find(n=>n.id===lastKey).label);ui()
 })
 button(more,'sceneSample','保留现场用于选育 ↓',()=>{
  menu(false)
  const a=document.createElement('a'),scene={source:cfg.revisionRef,stimulus:stimulus(),objects:s.objects,locks:s.owned,world:t.world,flow:t.flow,field:t.field,sun:t.sun,interference:t.interference}
  a.href=URL.createObjectURL(new Blob([JSON.stringify(scene)],{type:'application/json'}));a.download='scene.json';a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);say('将 scene.json 交给 Agent，沿用刚才的操作和固定关节')
 })
 const start=button(more,'startTake','录一段',begin)
 const replayBtn=button(more,'myTake','我的动作',()=>{menu(false);watch(kept)})
 const save=button(more,'saveTake','下载操作记录 ↓',()=>{
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(saveTake(cfg,kept))],{type:'application/json'}));a.download='take.json';a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);say('将 take.json 交给 Agent，保存到当前版本')
 })
 const erase=button(more,'undoTask','撤销操作',()=>{menu(false);if(undo){restore(undo);undo=null;recent=null;say('已回到操作前')}})
 for(const id of ['light','inside','walkthrough','detail'])more.append(el(id))
 for(const a of nav.querySelectorAll('a'))if(a.id!=='save')more.append(a)
 if(panel)more.append(panel)
 el('save').textContent=cfg.externalMaster?'轻量 GLB':'下载 GLB';el('whole').textContent='拆解'
 if(el('whole').hidden&&!el('inside').hidden)nav.prepend(el('inside'))
 const dock=el('play').parentElement;tools.append(el('play'),el('reset'))
 const mode=button(tools,'changePace',t.goal==='passGap'?'停桨':t.goal==='dock'?'停推':t.goal==='carry'?'驻停':'收起',()=>{
  checkpoint()
  dispatch({op:'mode',value:s.mode==='stop'?'auto':'stop'});play(true)
 })
 const modeText=mode.textContent
 const actionText=area('taskResult');actionText.setAttribute('aria-live','polite');el('intro').append(actionText)
 const duration=document.createElement('span');recordBar.append(duration)
 const pauseTake=button(recordBar,'pauseTake','暂停现场',()=>el('play').click())
 const stop=button(recordBar,'stopTake','停止',finish)
 const adopt=button(recordBar,'adoptTake','采用',()=>{kept=preview;observer?.({op:'adopt'});cancelTake();say(opts.host?'本页已采用 · 在工作区点「保存已采用动作」':'已采用，本页可回看 · 下载操作记录后交给 Agent 保存',6000)})
 const redo=button(recordBar,'redoTake','重录',()=>{cancelTake();begin()})
 button(recordBar,'cancelTake','返回',cancelTake)
 const again=button(recordBar,'againTake','再看',()=>watch(preview))
 const field=instruments({body:canvas.ownerDocument.body,t,tools,draggable,checkpoint,dispatch,snapshot:()=>prior(),restore,read,state:()=>s,active,reduced:opts.reduced,say,replay:()=>instant.click()})
 let showState
 function ui(){
  const viewing=!!(rec||preview)
  if(!viewing)recordBar.hidden=true
  else recordBar.hidden=false
  instant.hidden=studio||viewing||!recent?.events.length
  pin.hidden=studio||viewing||!lastKey||![...t.shades,...t.fins,t.branch].some(a=>a?.input===lastKey)
  pin.textContent=(lastKey in s.owned?'放开':'固定')+(rig?.inputs.find(n=>n.id===lastKey)?.label??'所选部件')
  el('sceneSample').hidden=studio||viewing||!t.adapts
  start.hidden=studio||!t.responds||viewing
  save.hidden=replayBtn.hidden=studio||!kept||viewing
  erase.hidden=studio||!undo||viewing
  pauseTake.hidden=stop.hidden=!rec;pauseTake.textContent=read().playing?'暂停现场':'继续现场';adopt.hidden=redo.hidden=again.hidden=!preview||!!player
  tools.hidden=!active()||!!preview
  mode.hidden=!t.responds||t.bench||!['passGap','shade','dock','carry'].includes(t.goal)
  mode.textContent=s.mode==='stop'?'继续':modeText
  for(const id of ['whole','inside','walkthrough','reset','studio','moreTask'])el(id).disabled=viewing
  if(preview)duration.textContent=player?'正在回看':preview===kept?'我的动作':'还未采用'
  if(rec)duration.textContent='● '+(rec.until*dt).toFixed(1)+' 秒'+(rec.until>3300||rec.events.length>3750?' · 即将结束':'')
 }
 function checkpoint(){
  if(rec||preview)return
  undo=snapshot()
  recent={initial:structuredClone(s),playing:read().playing,events:[],until:0}
 }
 const prior=()=>({...snapshot(),prior:{undo,recent,lastKey,lastValue,lastTrial}})
 function snapshot(){return {task:canvas.dataset.lastTask,state:structuredClone(s),time:read().t,playing:read().playing,carry,until:rec?.until,length:rec?.events.length}}
 function restore(x){
  if(!x.prior)lastTrial=undefined
  if(x.prior)({undo,recent,lastKey,lastValue,lastTrial}=x.prior)
  canvas.dataset.lastTask=x.task??'';guide.reset();s=structuredClone(x.state);carry=x.carry;seekTime(x.time);play(x.playing)
  if(rec&&x.until!=null){rec.until=x.until;rec.events.length=x.length}
  world.clear();ui()
 }
 let observer
 function dispatch(e){
  if(!active()||preview||!t.responds)return false
  if(rec&&rec.events.length>=4096-rig.inputs.length-2){finish();return false}
  if(!rec&&recent&&recent.until<480&&recent.events.length<3900)recent.events.push({...e,tick:recent.until})
  if(rec){
   const last=rec.events.at(-1),prior=rec.events.at(-2)
   const same=x=>x&&x.op===e.op&&x.channel===e.channel&&x.object===e.object&&x.tick===rec.until
   const values=a=>a.position??[a.u]
   if(['move','set'].includes(e.op)&&same(last)&&same(prior)&&values(e).every((x,i)=>(x-values(last)[i])*(values(last)[i]-values(prior)[i])>=0))rec.events.pop()
   rec.events.push({...e,tick:rec.until})
  }
  if(e.op==='grab'&&!rec)say('')
  if(e.op==='move'){interacted=true;canvas.dataset.lastTask=e.object}
  guide.change(e,s)
  if(e.op!=='play')applyEvent(t,rig,s,e)
  if(e.op==='release')s.dirty=true
  observer?.(e)
  return true
 }
 function begin(){
  menu(false);cancelDrag();grips?.cancel()
  returnTo=snapshot()
  rec={initial:structuredClone(s),playing:read().playing,events:[],until:0}
  play(rec.playing);carry=0;ui();say('拖动场景或部件，结束后会自动回看')
 }
 function finish(){
  if(!rec)return
  if(drag&&rec.until<3600&&rec.events.length<4096-rig.inputs.length-2)cancelDrag(false)
  else if(drag){document.body.classList.remove('dragField');const d=drag;drag=null;orbit.enabled=d.orbit;if(canvas.hasPointerCapture(d.id))canvas.releasePointerCapture(d.id)}
  if(!rec.events.some(e=>['set','move','mode'].includes(e.op))){
   cancelTake();say('还没有录到操作，请再试一次');return
  }
  if(rec.events.at(-1)?.tick===rec.until&&rec.until<3600)rec.until++
  const take=rec;rec=null;watch(take)
  if(take.until>=3600||take.events.length>=4096-rig.inputs.length-2)say('已到录制上限，保留可回看的片段。')
 }
 function watch(x){
  if(!returnTo)returnTo=snapshot()
  guide.reset();preview=x;player=replay(t,rig,x);s=player.state;carry=0;world.clear();play(false);say('');ui()
 }
 function cancelTake(){
  const back=returnTo;rec=preview=player=returnTo=null
  if(back)restore(back)
  ui()
 }
 function switchStudio(on){
  menu(false);studio=on
  if(on){studioClip=read();playing=studioClip.playing;play(false);leave()}
  else{opts.restoreClip(studioClip);hidden=false;play(playing);resume()}
  back.textContent=studio?'回到场景':'纯色展台'
  document.body.classList.toggle('studioOnly',studio)
  if(studio)dock.prepend(el('play'),el('reset'));else tools.prepend(el('play'),el('reset'))
  ui()
 }
 function suspend(){
  if(!shown)return
  outline?.cancel();guide.reset();face?.cancel();field.end();cancelDrag();grips?.cancel();menu(false)
  face?.cancel()
  history?.clear()
  hidden=true;shown=false
  world.show(false);document.body.classList.remove('onSite')
  tools.hidden=notice.hidden=actionText.hidden=true
  for(const item of draggable){item.tag.hidden=true;if(item.leader)item.leader.hidden=true}
 }
 let cameraMemo,justRestored=false
 function resume(){
  if(shown||studio||lab.active)return
  hidden=false;shown=true
  world.show(true);world.paint(s,0)
  if(cameraMemo){
   const m=cameraMemo
   cam.position.fromArray(m.eye);orbit.target.fromArray(m.at)
   if(m.w===innerWidth&&m.h===innerHeight){
    cam.zoom=m.zoom;cam.view=m.view;cam.updateProjectionMatrix()
    orbit.minDistance=m.min;orbit.maxDistance=m.max
   }
   orbit.update();justRestored=true
   cameraMemo=null
  }
  document.body.classList.add('onSite')
  if(first&&world.group.userData.siteWarnings?.length)say(world.group.userData.siteWarnings[0]+` · 已使用简化表面`,6000)
  else if(first&&cfg.recordingGap)say(cfg.recordingGap,6000)
  else if(first)say(t.responds?hint():'此构型只支持观察场景 · 缺少 '+t.gaps.join('、'),0)
  first=false;ui()
 }
 function leave(){
  if(shown)cameraMemo={eye:cam.position.toArray(),at:orbit.target.toArray(),zoom:cam.zoom,view:structuredClone(cam.view),min:orbit.minDistance,max:orbit.maxDistance,w:innerWidth,h:innerHeight}
  suspend()
 }
 function cast(e){
  const b=canvas.getBoundingClientRect()
  ray.setFromCamera(new T.Vector2((e.clientX-b.x)/b.width*2-1,1-(e.clientY-b.y)/b.height*2),cam)
  return ray
 }
 const screen=p=>{const x=p.clone().project(cam);return new T.Vector2((x.x+1)*innerWidth/2,(1-x.y)*innerHeight/2)}
 function down(e,item){
  if(!active()||preview||!t.responds||!e.isPrimary||e.button!==0||grips?.active||drag)return
  if(!item){
   const hit=cast(e).intersectObjects(world.occluders,false)[0]
   const front=ray.intersectObject(root,true).find(x=>x.object.isMesh&&x.object.visible&&x.object.material.opacity>.45)
   if(front&&(!hit||front.distance<hit.distance)){if(face?.hit(front.object,e))e.stopImmediatePropagation();return}
   if(!hit)return
   e.stopImmediatePropagation()
   item=world.objects.get(hit.object.userData.taskId)
   if(!item?.o.dragAxis)return
  }
  e.preventDefault();e.stopImmediatePropagation()
  const o=item.o,origin=item.holder.getWorldPosition(new V()),axis=new V(...o.dragAxis).transformDirection(item.holder.parent.matrixWorld)
  const direction=screen(origin.clone().add(axis)).sub(screen(origin))
  const saved=prior();field.target(o);checkpoint();drag={id:e.pointerId,saved,item,direction,p:new V(...s.objects[o.id]),start:new T.Vector2(e.clientX,e.clientY),orbit:orbit.enabled}
  document.body.classList.add('dragField');orbit.enabled=false;canvas.setPointerCapture(e.pointerId)
  dispatch({op:'grab',object:o.id});menu(false);say(o.label+' · 沿亮线拖动')
 }
 function cancelDrag(cancel=true){
  if(!drag)return
  const d=drag;drag=null;document.body.classList.remove('dragField');orbit.enabled=d.orbit
  if(canvas.hasPointerCapture(d.id))canvas.releasePointerCapture(d.id)
  if(cancel)restore(d.saved)
  else{dispatch({op:'release',object:d.item.o.id});interacted=true;say(read().playing?'':'正在暂停，点播放看反应')}
 }
 window.addEventListener('pointerdown',e=>{
  if((drag||grips?.active||face?.dragging)&&!e.isPrimary){e.stopImmediatePropagation();return}
  if(!more.contains(e.target)&&e.target!==toggle)menu(false)
  if(preview&&[canvas,el('handle')].includes(e.target)){e.stopImmediatePropagation();return}
  if(e.target===canvas&&active())down(e)
 },true)
 window.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id)return
  const {item,direction,p,start}=drag,o=item.o
  const delta=new T.Vector2(e.clientX,e.clientY).sub(start)
  const u=direction.lengthSq()>16?delta.dot(direction)/direction.lengthSq():-delta.y*(o.range[1]-o.range[0])/220
  dispatch({op:'move',object:o.id,position:p.clone().addScaledVector(new V(...o.dragAxis),u).toArray()})
  const at=new V(...s.objects[o.id]).sub(new V(...o.center)).dot(new V(...o.dragAxis))
  say(o.range.some(x=>Math.abs(at-x)<1e-5)?o.label+' · 已到边界':'')
  e.preventDefault();e.stopImmediatePropagation()
 },{capture:true,passive:false})
 for(const type of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(type,e=>{
  if(drag&&e.pointerId===drag.id){cancelDrag(type!=='pointerup');e.stopImmediatePropagation()}
 },true)
 for(const name of ['blur','pagehide'])window.addEventListener(name,()=>cancelDrag())
 document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelDrag()})
 window.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&preview&&!player&&!/INPUT|BUTTON|TEXTAREA/.test(e.target.tagName)){adopt.click();return}
  if(e.key!=='Escape')return
  if(outline?.dragging||face?.dragging){outline?.cancel();face?.cancel();e.stopImmediatePropagation();return}
  if(el('endLens')){el('endLens').click();e.stopImmediatePropagation();return}
  if(drag)cancelDrag()
  else if(rec||preview)cancelTake()
  else if(!more.hidden)menu(false)
  else if(studio&&!lab.active)switchStudio(false)
  else if(active())say('')
  else return
  e.stopImmediatePropagation()
 },true)
 for(const item of draggable){
  const o=item.o,b=button(document.body,'task-'+o.id,o.label??o.id,()=>{})
  item.tag=b;b.className='siteTarget';b.ariaLabel=(o.label??o.id)+'，拖动或用方向键微调'
  b.onpointerdown=e=>{if(!b.matches('.behind,.outside'))down(e,item)}
  b.onclick=()=>{
   if(b.classList.contains('outside')){
    const shift=item.holder.getWorldPosition(new V()).sub(orbit.target)
    orbit.target.add(shift);cam.position.add(shift);orbit.update();say('已居中 · 拖动调整');return
   }
   if(!b.classList.contains('behind'))return
   const eye=cam.position.clone().sub(orbit.target),d=Math.hypot(eye.x,eye.z)
   const delta=item.holder.getWorldPosition(new V()).sub(orbit.target);delta.y=0;delta.normalize()
   cam.position.copy(orbit.target).addScaledVector(delta,d);cam.position.y+=eye.y;orbit.update()
   say('已转向'+(o.label??o.id)+' · 拖动调整')
  }
  b.onkeyup=e=>{if(e.key.startsWith('Arrow'))dispatch({op:'release',object:o.id})}
  b.onkeydown=e=>{
   const dir={ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1}[e.key]
   if(!dir||!active()||preview)return
   e.preventDefault();field.target(o);if(!e.repeat){checkpoint();dispatch({op:'grab',object:o.id})}
   const position=new V(...s.objects[o.id]).addScaledVector(new V(...o.dragAxis),dir*(o.range[1]-o.range[0])*(e.shiftKey?.2:.04)).toArray()
   dispatch({op:'move',object:o.id,position});interacted=true;say('')
  }
 }
 for(const id of ['whole','inside','walkthrough'])el(id).addEventListener('click',leave,true)
 for(const id of ['light','detail'])el(id).addEventListener('click',()=>{if(active())switchStudio(true)},true)
 el('play').addEventListener('click',()=>{if(active()&&!muted&&!interacted)queueMicrotask(()=>say(hint(),5000));if(active()&&(rec||recent))dispatch({op:'play',value:!read().playing})},true)
 el('reset').addEventListener('click',e=>{
  if(!active())return
  e.stopImmediatePropagation();outline?.cancel();face?.cancel();grips?.cancel();cancelDrag();checkpoint()
  lastTrial=undefined;canvas.dataset.lastTask='';s=startTask(t,rig);recent=null;lastKey=null;carry=0;seekTime(0);world.clear();play(!opts.reduced);interacted=false;guide.reset();say(muted?'':hint(),0)
 },true)
 function update(delta){
  if(lab.active||studio){suspend();return}
  resume()
  if(!active())return
  history?.update()
  if(justRestored){delta=0;justRestored=false}
  const step=read().playing&&!preview
  if(!document.hidden&&(step||rec||player||recent&&recent.until<480&&!preview))carry+=Math.min(delta,.1)
  let advanced=false
  while(carry+1e-8>=dt){
   carry-=dt;advanced=true
   if(player){
    player.next()
    if(player.done){
     player=null;carry=0
     if(returnTo)restore(returnTo)
     ui();break
    }
   }else{
    stepTask(t,rig,s,step)
    if(!rec&&!preview&&recent&&recent.until<480)recent.until++
    if(s.contact&&recent&&!recent.firstHit&&recent.until<480)recent.firstHit={tick:recent.until,part:s.result.contactPart,side:s.contact}
    if(rec&&++rec.until>=3600){finish();break}
   }
  }
  if(!advanced&&!preview)stepTask(t,rig,s,false)
  if(t.responds){
   live.apply(taskPose(t,rig,s))
   seekTime(s.tick*dt%t.duration)
  }
  world.paint(s,delta,drag||face?.dragging||grips?.active||!orbit.enabled)
  field.paint(s,!!(rec||preview),!!recent?.events.length)
  if(rec||showState!==s.mode||erase.hidden===!!undo){ui();showState=s.mode}
  outline?.paint(!!preview)
  face?.paint(s,!!preview||!!outline)
  layoutTargets(draggable,item=>{
   if(item.o.id===t.interaction?.target&&t.interaction.binding==='task'&&face&&!el('surfaceGrip').hidden)return null
   const at=item.holder.getWorldPosition(new V()),p=screen(at)
   if(!drag&&Math.abs(at.clone().project(cam).z)>1)return null
   const key=[...cam.matrixWorld.elements,cam.zoom,...at.toArray(),Math.floor(s.tick/6)].join('/')
   if(!drag&&item.memo!==key){
    item.memo=key
    const direction=at.clone().sub(cam.position)
    ray.set(cam.position,direction.normalize())
    ray.far=Math.max(.01,at.distanceTo(cam.position)-opts.span*.014)
    item.behind=ray.intersectObject(root,true).some(h=>h.object.visible&&h.object.material?.opacity>.55)
    ray.far=Infinity
   }
   p.behind=item.behind;return p
  },t.responds&&!preview&&!outline,drag,t.interaction?.target)
  let line=t.messages?.[s.status]??labels[s.status]??''
  if(t.goal==='shelter'&&t.grip)line='纸带记行程 · 外圈负载 '+Math.round(100*(s.result.exposure??0)/t.grip)+'%'+(s.result.slipping?s.relief?' · 正在卸荷':' · 过载保护':s.unloading?' · 回稳中':'')
  if(s.result.impassable)line='通道 '+s.result.impassable.width.toFixed(2)+'，小于机身 '+s.result.impassable.required.toFixed(2)+' · 请让开通道'
  else if(s.result.reason)line=s.result.reason
  else if(t.interference&&s.result.drift!=null)line+=' · 磁偏 '+(s.result.drift*57.296).toFixed(1)+'°'
  else if(s.result.role==='anchor')line='外桨撑住岩壁 · 内膜蓄力'
  else if(s.result.role==='release')line='内膜回弹 · 恢复推进'
  else if(s.result.withdraw)line='触臂回收 · 支撑足纠偏'
  else if(s.result.contactPart)line=(s.result.foldAtLimit?'已收到底，后退':'触壁收拢')+' · 净空 '+s.result.clearance.toFixed(2)
  if(s.waiting)line=s.waiting==='unlock'?'先松开锁止，再移动':'等待活动面让出通道'
  else if(s.result.locked)line='已锁止 · 移动目标可重新定位'
  else if(s.result.touch)line=t.messages?.touch??'接触 · 推动中'
  if(actionText.textContent!==line)actionText.textContent=line
  actionText.hidden=!!preview||!!rec||!t.responds
  if(grips?.active){
   const h=grips.selected,n=rig.inputs.find(n=>n.id===h.input)
   if(n){
    const u=s.input[h.input],limit=!n.periodic&&(u<=0||u>=1)
    const hinge=rig.mechanisms.find(m=>m.input===h.input&&m.type==='hinge')
    const detail=hinge?Math.round((hinge.min+(hinge.max-hinge.min)*u)*180/Math.PI)+'°':n.periodic?Math.round(u*360)+'°':Math.round(u*100)+'%'
    say(n.label+' · '+detail+(limit?' · 已到行程边界':''),900)
   }
  }
  if(wasPlaying&&!read().playing)guide.reset()
  wasPlaying=read().playing
  if(!rec&&!preview&&!drag&&!grips?.active&&!face?.dragging&&read().playing&&more.hidden){
   const outcome=guide.assess(s)
   if(outcome){
    observer?.({op:'outcome',kind:outcome.kind,message:outcome.text})
    if(outcome.kind==='clear')say('')
    else if(outcome.kind==='blocked'||(!muted&&outcome.once))say(outcome.text,4800)
    if(outcome.kind==='result'){
     lastTrial=currentTrial()??lastTrial
     if(!muted&&outcome.once&&lastTrial&&!el('whole').hidden){
      button(notice,'showLink','看它怎么联动',()=>{say('');el('whole').click()})
     }
    }
   }
  }
 }
 const outline=contour({t,state:()=>s,apply:move,say,active:()=>active()&&!preview})
 const face=workface({t,rig,root,cam,orbit,read,active:()=>active()&&!preview&&t.responds,state:()=>s,checkpoint,dispatch,snapshot:prior,restore,say,reduced:opts.reduced,more,menu})
 const channel={
  get enabled(){return active()&&t.responds},get input(){return s.input},get blocked(){return !!preview},
  send(key,u){lastKey=key;lastValue=u;if(!(key in s.owned))checkpoint();return dispatch({op:'set',channel:key,u})},
  lift(key){dispatch({op:'release',channel:key});interacted=true},
  snapshot,restore
 }
 live?.attach?.(channel)
 if(panel)for(const slider of panel.querySelectorAll('input[type=range]'))slider.addEventListener('change',()=>{if(active())channel.lift(slider.id.slice(3))})
 resume()
 function move(entries){
  if(!active()||preview||drag||face?.dragging||grips?.active||outline?.dragging)return {ok:false,reason:'请先结束当前操作'}
  checkpoint()
  for(const [id,value] of entries){
   const o=t.objects.find(o=>o.id===id),u=o.range[0]+value*(o.range[1]-o.range[0])
   if(entries.length===1||id===t.interaction?.target)field.target(o)
   dispatch({op:'grab',object:id})
   dispatch({op:'move',object:id,position:o.center.map((v,i)=>v+o.dragAxis[i]*u)})
   dispatch({op:'release',object:id})
  }
  interacted=true;update(0);return {ok:true}
 }
 function stimulus(){return !rec&&!preview?(lastTrial??currentTrial()):undefined}
 function currentTrial(){
  const ops=recent?.events.filter(e=>e.object&&e.op==='move')??[]
  if(!ops.length||rec||preview)return
  const stride=Math.ceil(ops.length/24),last=new Map(ops.map((e,i)=>[e.object,i]))
  return {memory:{soil:recent.initial.soil,cells:recent.initial.trace?.cells},objects:recent.initial.objects,events:ops.filter((e,i)=>i%stride===0||i===last.get(e.object)).map(({object,position,tick})=>({op:'move',object,position,tick}))}
 }
 return {...__AUDIT__&&{inspect(tick,events=[]){
   play(false);world.clear();s=startTask(t,rig);carry=0
   let j=0
   for(let i=0;i<=tick;i++){
    while(events[j]?.tick===i)applyEvent(t,rig,s,events[j++])
    stepTask(t,rig,s,i<tick)
   }
   update(0)
  }},update,leave,move,stimulus,get moving(){return !!(drag||outline?.dragging||face?.dragging||rec||player)},subscribe(fn){observer=fn},get state(){return s},get active(){return active()},get world(){return world},get take(){return kept},get recording(){return rec}}
}

