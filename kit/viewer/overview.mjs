import {section} from './section.mjs'
import {surfacePin} from './surface-pin.mjs'
import {actuatorLength} from '../shared/stroke-length.mjs'
import {driveOverlay} from './drive-overlay.mjs'
import {snapshot} from './transition.mjs'
import {stroke,links,wristPose} from '../shared/transmission.mjs'
import {displayMotion} from '../shared/display-motion.mjs'
import {railPlacement,routedLine} from './leader-route.mjs'
import {lens} from './lens.mjs'
import {pathOf} from '../vendor/anatomy/projection.mjs'
import * as T from 'three'
import {separation,phase,offset} from '../shared/separation.mjs'
const el=id=>document.getElementById(id),V=T.Vector3
export function overview({clips,cfg,root,cam,orbit,renderer,play,write,read,live,reduced,local,cancel}){
 const plan=cfg.enabled?.global95&&cfg.inspectionPlan?.global
 if(!plan)return
 const control=separation(root,plan.units,plan),canvas=renderer.domElement
 const open=el('whole'),back=el('assemble'),range=el('amount'),svg=el('leaders'),hint=el('identified'),dive=el('connect')
 const byNode=new Map(control.entries.map(e=>[e.o,e.g]))
 const {groups,pose}=plan
 const diagram=el('diagram'),picker=el('groupPicker'),tour=el('walkthrough'),narration=el('transmission'),hold=el('holdMotion')
 const clip=clips.find(c=>c.name===pose.clip)
 const drives=groups.filter(g=>g.demo).map(g=>({g,drive:displayMotion(root,clip,g.demo.nodes)}))
 // Older plans already verified the swept pair, but did not store its input.
 for(const {g} of drives)if(!g.demo.control){
  const port=cfg.behavior?.drive?.mechanisms.find(m=>!m.requires?.length&&[m.shaft??m.wheel,m.carriage??m.rod,m.shoe??m.shaft].every(k=>k&&g.demo.nodes.includes(k)))
  if(port)g.demo.control={primary:port.shaft??port.wheel,input:port.input,label:g.label,linked:true,periodic:true}
 }
 const primary=drives.find(d=>cfg.behavior?.drive?.mechanisms.some(m=>(m.unit?.link||m.actuator)&&d.g.demo.control?.input===m.input))?.g??drives.find(d=>d.g.demo.control?.linked)?.g??drives.find(d=>d.g.demo.control)?.g
 const guided=cfg.enabled?.dynamic10
 const story=cfg.explanation??{}
 const chain=story.order?.map(id=>groups.find(g=>g.id===id)).filter(Boolean)??plan.labels.map(id=>groups.find(g=>g.id===id))
 let tourStart,paused=false,elapsed=0,last=0
 const interrupt=()=>{if(tourStart!=null&&u===0){write(pose.time)}tourStart=null}
 const terminals=driveOverlay(svg,root,live,interrupt)
 const detail=lens({cfg,groups,root,renderer,live,interrupt,primary})
 picker.add(new Option('全部组件 · '+groups.length,''))
 for(const g of groups)picker.add(new Option(g.label,g.id))
 picker.onchange=()=>{interrupt();select(groups.find(g=>g.id===picker.value))}
 hold.hidden=!guided||reduced||!drives.length
 hold.onclick=()=>{interrupt();paused=live?.manualDemo?false:!paused;if(!paused)live?.resumeDemo?.();hold.textContent=paused?'继续传动':'暂停传动'}
 el('assemblyTitle').textContent=cfg.title+'　/　'
 const showText=(e,x)=>{if(e.textContent!==x)e.textContent=x}
 const lines=new Map()
 const reveal=cfg.sceneTask?.presentation?.reveal
 const stack=(Array.isArray(reveal?.layers)?reveal.layers.slice(0,18):[]).flatMap(([id,...delta],i)=>{
  const node=root.getObjectByName(id)
  return node&&node!==root&&delta.length===3&&delta.every(Number.isFinite)?
   [{node,delta:new V(...delta),phase:[.37+i*.025,.82+i*.01]}]:[]
 })
 const rotors=control.entries.filter(e=>e.g.spin)
 let spinStart
 function restore(){
  for(const layer of stack)if(layer.base){layer.node.position.copy(layer.base);layer.base=null}
  for(const e of rotors)if(e.initial){e.o.quaternion.copy(e.initial);e.initial=null}
  control.restore()
  for(const d of drives)d.drive.restore()
 }
 function localTarget(g){
  const options=cfg.inspectionPlan.local??{}
  if(!g)return Object.keys(options)[0]
  return cfg.artifact.parts.find(p=>options[p.id]&&control.entries.some(e=>e.g===g&&e.o.name===p.node))?.id
 }
 function element(tag,attributes){
  const o=document.createElementNS(svg.namespaceURI,tag)
  for(const [k,v] of Object.entries(attributes))o.setAttribute(k,v)
  svg.append(o);return o
 }
 for(const g of groups){
  const line=element('path',{fill:'none',stroke:'currentColor','stroke-dasharray':'3 5',opacity:'.4'})
  const item={line}
  if(g.attachment){
   item.tether=element('path',{fill:'none',stroke:'var(--accent)','stroke-width':'1.2','stroke-dasharray':g.tether==='cable'?'3 5':'none'})
   item.ends=Array.from({length:2},()=>element('circle',{r:2.5,fill:'var(--accent)'}))
  }
  if(guided||plan.labels.includes(g.id)){
   item.lead=element('path',{fill:'none',stroke:'var(--accent)'})
   item.dot=element('circle',{r:3,fill:'var(--accent)'})
   item.text=element('text',{fill:'currentColor','font-size':13})
   item.text.textContent=g.label;item.text.dataset.group=g.id
   item.text.style.pointerEvents='auto';item.text.style.cursor='pointer'
   item.text.onclick=()=>{interrupt();select(g)}
  }
  lines.set(g,item)
 }
 const snapCam=()=>({pos:cam.position.clone(),target:orbit.target.clone(),zoom:cam.zoom,min:orbit.minDistance,max:orbit.maxDistance,view:{...cam.view},w:innerWidth,h:innerHeight})
 function restoreCam(s){
  orbit.minDistance=s.min;orbit.maxDistance=s.max
  cam.position.copy(s.pos);orbit.target.copy(s.target);cam.zoom=s.zoom;cam.view={...s.view};cam.updateProjectionMatrix();orbit.update()
  if(s.w!==innerWidth||s.h!==innerHeight)window.dispatchEvent(new Event('resize'))
 }
 const pathReadout=document.createElement('output')
 pathReadout.id='drivePath';pathReadout.hidden=true;diagram.append(pathReadout)
 let blend,driver,driveNodes=[]
 function follow(g){
  terminals.clear()
  const linked=cfg.behavior?.drive?.mechanisms.filter(m=>m.input&&m.input===g?.demo?.control?.input)??[]
  driver=linked.find(m=>m.type==='crank')
  const hydraulic=linked.find(m=>m.actuator&&m.outputs.every(k=>g.demo.nodes.includes(k)))
  if(hydraulic)driver={input:hydraulic.input,hinges:[hydraulic]}
  if(!driver&&linked.length>1&&linked.every(m=>m.type==='hinge'&&g.demo.nodes.includes(m.node)))driver={input:linked[0].input,hinges:linked}
  driveNodes=driver?(driver.hinges?.flatMap(m=>m.outputs??[m.node])??links(driver)).map(id=>root.getObjectByName(id)).filter(Boolean):[]
  pathReadout.hidden=true
 }
 function explainDrive(){
  if(!driver||u!==1||!live){pathReadout.hidden=true;return}
  const turns=live.value(driver.input)
  if(driver.hinges){
   const angles=driver.hinges.map(m=>m.wrist?wristPose(m.wrist,m.sweep*turns).elbow:m.min+turns*(m.max-m.min))
   pathReadout.hidden=false
   const deg=x=>Math.round(x*180/Math.PI)+'°'
   const unit=driver.hinges[0].unit
   const source=driver.hinges[0].actuator?'轴距 '+actuatorLength(driver.hinges[0],turns).toFixed(3):unit?.kind==='gears'?'小齿轮 '+deg(unit.ratio*angles[0]):unit?.kind==='ram'?'推杆轴距 '+Math.hypot(-unit.pivot[0]+unit.eye[2]*Math.sin(angles[0]),unit.eye[2]*Math.cos(angles[0])).toFixed(3):'输入 '+Math.round(turns*100)+'%'
   showText(pathReadout,source+' → 近轴 '+deg(angles[0])+' → 末段方向 '+deg(angles.reduce((a,b)=>a+b,0))+' · 机身已断开')
   return
  }
  const d=stroke(driver,turns)
  const phase=100*(d.travel+driver.r)/(2*driver.r)
  pathReadout.hidden=false
  const pinion=driver.pinions?.[0]
  showText(pathReadout,'手轮 → 连杆 → 滑块 '+phase.toFixed(0)+'%'+(pinion?' → 齿条 → 摆臂 '+Math.round((pinion.sign??1)*d.travel/pinion.radius*180/Math.PI)+'°':'')+' · 外部连接已断开')
 }
 const slice=section(picker,root,owner,cam,interrupt),pinAt=surfacePin(root,owner,cam)
 const highlighted=[]
 function clear(){slice.select(null);for(const [o,m] of highlighted){o.material.dispose();o.material=m}highlighted.length=0}
 let saved,u=0,speed=0,stamp=0,manual=false,resume,tap,selected
 function select(g){
  clear()
  selected=g
  follow(g??primary)
  live?.selectDemo?.((g??primary)?.id)
  picker.value=g?.id??''
  if(g||driver)root.traverse(o=>{
   if(!o.isMesh||!o.material?.emissive)return
   let owner=o
   while(owner&&!byNode.has(owner))owner=owner.parent
   if(byNode.get(owner)!==(g??primary))return
   if(driver){
    let n=o
    while(n&&!driveNodes.includes(n))n=n.parent
    if(!n)return
   }
   highlighted.push([o,o.material]);o.material=o.material.clone()
   o.material.emissive.set(cfg.accent??'#ff7842').multiplyScalar(.32)
  })
  slice.select(g)
  hint.textContent=g?g.label+(g.mount&&g.mount!==g.id?' · 连接到'+groups.find(x=>x.id===g.mount).label:' · 固定参照'):'点选部件查看连接'
  dive.hidden=!localTarget(g)
  if(guided){
   const upstream=groups.find(x=>x.id===g?.mount)
   showText(narration,story[g?.id]??g?.demo?.caption??(g?(g.fixed?'固定参照。其他组件沿安装方向离座。':g.label+' · 原安装位置在'+(upstream?.label??'机架')+'，虚线指回原位。'):story.summary??(driver?.hinges?.[0].unit?`拖动输入轴或反拖腕端。虚线连到原安装位置。`:primary?.demo.caption)??'沿虚线找到原位。选择组件可高亮它的安装关系。'))
  }
 }
 function run(sign){
  speed=sign;stamp=performance.now()
  if(reduced){u=sign>0?1:0;speed=0;if(!u)exit()}
 }
 function enter(restore){
  cancel?.()
  traceOperation(canvas.dataset.lastTask)
  blend=cfg.sceneTask&&!restore&&!reduced?{pose:snapshot(root),started:performance.now()}:null
  saved={...read(),live:live?.snapshot(),cam:snapCam()}
  const input=live?.current?.()
  play(false);write(pose.time,cfg.actions.findIndex(a=>a.clip===pose.clip))
  if(input)live.openDemo(Object.keys(input).length?input:live.current())
  manual=false;u=0;speed=0;tap=null;elapsed=0;last=performance.now();paused=false;hold.textContent='暂停传动'
  diagram.hidden=!guided
  document.body.classList.add('overview')
  footprints=null
  for(const r of lines.values())r.lastY=null
  el('globalDock').hidden=false;svg.style.display='block'
  select(null)
  orbit.maxDistance=Math.max(saved.cam.max,plan.frame.span*6)
  if(restore){u=restore.u;manual=restore.manual;restoreCam(restore.cam);select(restore.selected)}
  else run(1)
  back.focus({preventScroll:true})
 }
 function exit(){
  if(!saved)return false
  blend=null;follow(null)
  tourStart=null;diagram.hidden=true;clear();const s=saved;saved=null;speed=u=0;restore();spinStart=null
  document.body.classList.remove('overview')
  el('globalDock').hidden=true;svg.style.display='none'
  restoreCam(s.cam);write(s.t,s.i,s.triggered);live?.restore(s.live);play(s.playing)
  open.focus({preventScroll:true})
  return true
 }
 function toggle(){
  interrupt()
  if(!saved)enter()
  else run(speed<0?1:-1)
 }
 tour.hidden=!guided||reduced
 tour.onclick=()=>{enter();speed=0;tourStart=performance.now()}
 open.hidden=false;open.onclick=toggle;back.onclick=toggle
 document.body.classList.add('hasGlobal')
 range.oninput=()=>{interrupt();speed=0;u=+range.value/1000}
 range.onchange=()=>{if(!u)exit()}
 orbit.addEventListener('start',()=>{if(saved){interrupt();manual=true}})
 const ret=el('leave'),caption=ret.textContent
 dive.onclick=()=>{
  interrupt();resume={u,manual,cam:snapCam(),selected}
  const target=localTarget(selected)
  const node=cfg.artifact.parts.find(p=>p.id===target)?.node
  exit();local();ret.textContent='返回整机'
  const selector=el('part')
  if(node){selector.value=node;selector.dispatchEvent(new Event('change'))}
 }
 function returnToGlobal(){
  const prev=resume;resume=null;ret.textContent=caption
  if(prev)enter(prev)
 }
 canvas.addEventListener('pointerdown',e=>{tap=saved&&e.isPrimary?[e.clientX,e.clientY,e.pointerId]:null})
 canvas.addEventListener('pointercancel',()=>tap=null)
 canvas.addEventListener('pointerup',e=>{
  if(!saved||!tap||tap[2]!==e.pointerId||Math.hypot(e.clientX-tap[0],e.clientY-tap[1])>5)return
  const ray=new T.Raycaster(),box=canvas.getBoundingClientRect()
  ray.setFromCamera({x:(e.clientX-box.left)*2/box.width-1,y:1-2*(e.clientY-box.top)/box.height},cam)
  let o=ray.intersectObject(root,true).find(hit=>hit.object.isMesh)?.object
  while(o&&!byNode.has(o))o=o.parent
  select(byNode.get(o));tap=null
 })
 let footprints
 function owner(o){
  while(o&&!byNode.has(o))o=o.parent
  return byNode.get(o)
 }
 const peeling=stack.map(e=>owner(e.node)).find(Boolean)
 let path=[]
 function traceOperation(target){
  const t=cfg.sceneTask
  const input=t?.interaction
  const responses=t?.responses?.filter(r=>r.object===target||input?.contour?.includes(target)&&input.contour.includes(r.object)).sort((a,b)=>a.lag-b.lag)??[]
  const nodes=responses.flatMap(r=>cfg.behavior?.drive?.mechanisms.filter(m=>m.input===r.input).flatMap(m=>m.outputs??[m.node])??[])
  if(target&&input?.target===target)nodes.unshift(input.node)
  path=[...new Set(nodes.map(id=>id&&owner(root.getObjectByName(id))).filter(Boolean))]
  if(path.length>5)path=path.filter((g,i)=>!i||i===path.length-1||!path.slice(0,i).some(k=>k.label.replace(/\d+$/,'')===g.label.replace(/\d+$/,'')))
  svg.dataset.sequence=path.map(g=>g.id).join(' ')
 }
 const activeChain=()=>selected??path[Math.min(path.length-1,Math.max(0,Math.floor((u-.34)*path.length/.65)))]??(u>.34&&peeling?peeling:null)??(u<.83?chain.find(g=>!g.fixed&&u>=g.phase[0]&&u<g.phase[1]):null)??primary??chain[0]
 // A convex bound at the *current* pose, including intermediate layer motion.
 // Use one clip matrix per object and stream its eight corners, not its triangles.
 const bounds=new T.Box3(),point=new V(),proj=new T.Matrix4(),mvp=new T.Matrix4()
 function envelope(){
  const boxes=new Map(groups.map(g=>[g,new T.Box3()]))
  root.updateMatrixWorld(true);bounds.makeEmpty()
  proj.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
  root.traverseVisible(o=>{
   if(!o.isMesh)return
   const geom=o.isInstancedMesh?o:o.geometry
   if(!geom.boundingBox)geom.computeBoundingBox()
   const box=geom.boundingBox
   if(!box||box.isEmpty())return
   const g=owner(o)
   if(g)boxes.get(g).union(box.clone().applyMatrix4(o.matrixWorld))
   if(manual)return
   mvp.multiplyMatrices(proj,o.matrixWorld)
   const {min:a,max:b}=box
   for(let i=0;i<8;i++)bounds.expandByPoint(point.set(i&1?a.x:b.x,i&2?a.y:b.y,i&4?a.z:b.z).applyMatrix4(mvp))
  })
  footprints=[...boxes].filter(([,b])=>!b.isEmpty()).map(([owner,{min:a,max:b}])=>[owner,
   Array.from({length:8},(_,i)=>new V(i&1?a.x:b.x,i&2?a.y:b.y,i&4?a.z:b.z))])
  if(manual||bounds.isEmpty())return
  const w=innerWidth,h=innerHeight,pad=Math.max(12,Math.min(w,h)*.032)
  const top=diagram.getBoundingClientRect().bottom+pad,bottom=el('globalDock').getBoundingClientRect().top-pad
  const {min:a,max:b}=bounds
  const width=(b.x-a.x)*w/2,height=(b.y-a.y)*h/2
  const scale=Math.min(1,(w-2*pad)/Math.max(1,width),Math.max(h*.22,bottom-top)/Math.max(1,height))
  const ox=cam.view?.offsetX??0,oy=cam.view?.offsetY??0
  let x=(w*.25*(a.x+b.x)+ox)*scale,y=(-h*.25*(a.y+b.y)+oy)*scale
  const offX=x-T.MathUtils.clamp(x-ox,pad+width*scale*.5-w/2,w/2-pad-width*scale*.5)
  const offY=y-T.MathUtils.clamp(y-oy,top+height*scale*.5-h/2,bottom-height*scale*.5-h/2)
  cam.zoom*=scale
  cam.setViewOffset(w,h,offX,offY,w,h);cam.updateProjectionMatrix()
  svg.dataset.bounds=[w/2+x-offX-width*scale/2,h/2+y-offY-height*scale/2,w/2+x-offX+width*scale/2,h/2+y-offY+height*scale/2].map(n=>n.toFixed(1)).join(',')
 }
 function labels(){
  const w=innerWidth,h=innerHeight,cols=[[],[]]
  const pt=v=>{const p=v.project(cam);return [w*(1+p.x)/2,h*(1-p.y)/2]}
  const occupied=u>.31&&footprints?footprints.map(([owner,corners])=>{
   const q=corners.map(v=>pt(v.clone())),x=q.map(v=>v[0]),y=q.map(v=>v[1])
   return [Math.min(...x),Math.max(...x),Math.min(...y),Math.max(...y),owner]
  }):[]
  for(const [g,r] of lines){
   const [a,b]=pt(new V(...(g.pin??g.origin)))
   const pin=g===peeling&&stack.length?stack[0].node.getWorldPosition(new V()):new V(...(g.pin??g.origin)).add(offset(g,u))
   const [x,y]=pt(pin.clone())
   r.line.setAttribute('opacity',selected===g?'1':'.32')
   r.line.setAttribute('stroke',selected===g?'var(--accent)':'currentColor')
   r.line.setAttribute('stroke-width',selected===g?'2.2':'1')
   r.line.setAttribute('d',u>.31&&!g.fixed&&(selected?selected===g:g===activeChain()||w>740&&u<.79&&g.phase[0]<=u&&g.phase[1]>=u)?routedLine(a,b,x,y,occupied,g):'')
   if(r.tether){
    const start=pt(new V(...g.attachment).add(offset(groups.find(x=>x.id===g.mount)??g,u)))
    const end=pt(new V(...g.attachment).add(offset(g,u)))
    const d=Math.hypot(end[0]-start[0],end[1]-start[1]),on=d>6&&(!selected||selected===g)
    const mid=[(start[0]+end[0])/2,(start[1]+end[1])/2+.106*d]
    r.tether.setAttribute('d',on?'M'+start+'Q'+mid+' '+end:'')
    r.tether.setAttribute('opacity',selected?1:.52)
    r.ends.forEach((e,i)=>{const [x,y]=i?end:start;e.setAttribute('cx',x);e.setAttribute('cy',y);e.setAttribute('opacity',+on)})
   }
   if(!r.text)continue
   const focus=selected??(w<=740||w/h<=1.13?activeChain():null)
   const show=(focus?focus===g:plan.labels.includes(g.id)||activeChain()===g)&&u>.31&&x>0&&x<w&&y>0&&y<h
   const hit=show&&pinAt(g,pin,r)
   r.dot.dataset.surface=hit?.node??''
   for(const o of [r.lead,r.dot,r.text])o.style.display=hit?'':'none'
   if(hit)cols[+(hit.x>w/2)].push({...hit,r})
  }
  if(w>740&&!selected){
   const side=cols[0].length>cols[1].length?0:1
   while(cols[side].length-cols[1-side].length>1){
    cols[side].sort((a,b)=>Math.abs(a.x-w/2)-Math.abs(b.x-w/2))
    const candidate=cols[side][0]
    if(Math.abs(candidate.x-w/2)>w*.19)break
    cols[1-side].push(cols[side].shift())
   }
  }
  for(const e of [diagram,el('globalDock')]){
   if(e.hidden)continue
   const b=e.getBoundingClientRect()
   occupied.push([b.left,b.right,b.top-6,b.bottom+6,'ui'])
  }
  const leaders=[]
  for(const [side,col] of cols.entries()){
   col.sort((a,b)=>a.y-b.y)
   for(const [i,{x,y,r}] of col.entries()){
    const preferred=w<741?Math.max(h*.26,Math.min(h*.766,y+(y<h*.5?-88:88))):Math.max(h*.18+i*31,Math.min(h*.81-31*(col.length-1-i),col.last?Math.max(col.last+31,y):y)),s=side?1:-1
    const width=Math.min(142,r.text.textContent.length*14+13)
    const ty=railPlacement(x,y,side,width,preferred,w,h,occupied,r.lastY,leaders)
    r.lastY=ty
    const dx=w
    let tx=x+s*dx
    for(const [lo,hi,top,bottom] of occupied)if(ty>=top-10&&ty<=bottom+10){
     if(side)tx=Math.max(tx,hi+width+12)
     else tx=Math.min(tx,lo-width-12)
    }
    tx=side?Math.min(w-26,tx):Math.max(26,tx)
    const edge=tx-s*width
    leaders.push([x,y,edge-s*22,ty]);col.last=ty
    r.text.setAttribute('x',tx);r.text.setAttribute('y',ty+4);r.text.setAttribute('text-anchor',side?'end':'start')
    r.dot.setAttribute('cx',x);r.dot.setAttribute('cy',y)
    r.lead.setAttribute('d',pathOf([[x,y],[edge-s*22,ty],[edge,ty]]))
   }
  }
 }
 function update(){
  const now=performance.now(),frame=innerWidth<innerHeight&&plan.portrait?plan.portrait:plan.frame
  const dt=Math.min(100,now-last)/1000;last=now
  let focus=0
  if(tourStart!=null){
   const t=(now-tourStart)*.001
   if(t>=18){exit();return cam}
   if(t<5){
    write((pose.time+Math.min(t,3)*clip.duration/3)%clip.duration)
    focus=phase(t,[3,4])*(1-phase(t,[4,5]))
   }else{
    u=t<8?(t-5)/3:t<15?1:(18-t)/3
    const item=t>=8&&t<15?(path.length?path[Math.floor((t-8)*path.length/7)]:t<12?drives[0]?.g??chain[0]:chain[Math.min(chain.length-1,Math.floor((t-12)*chain.length/3))]):null
    if(item!==selected)select(item)
   }
  }
  if(blend&&speed>0){
   const w=Math.min(1,(now-blend.started)/260)
   blend.pose(w*w*(3-2*w));stamp=now
   if(w===1)blend=null
  }else if(blend)blend=null
  if(speed){
   u=T.MathUtils.clamp(u+speed*Math.min(85,now-stamp)/2600,0,1);stamp=now
   if(u===0&&speed<0){exit();return cam}
   if(u===1)speed=0
  }
  restore()
  if(u===1&&!speed){
   const step=paused||reduced?0:dt
   elapsed+=step
   for(const {g,drive} of drives)if(!live?.display?.(g,step*g.demo.rate,clip.name,clip.duration,pose.time)&&!reduced)drive.apply((pose.time+elapsed*g.demo.rate)%clip.duration)
  }else elapsed=0
  control.apply(u)
  for(const layer of stack){
   layer.base=layer.node.position.clone()
   layer.node.position.addScaledVector(layer.delta,phase(u,layer.phase))
  }
  if(stack.length)root.updateMatrixWorld(true)
  const current=activeChain()
  svg.dataset.focus=hint.dataset.group=current?.id??''
  if(!selected&&guided&&u>.34&&current){
   showText(hint,current===peeling&&reveal?.label?current.label+' · '+reveal.label:current.label+' · 点选查看连接')
   const parent=groups.find(g=>g.id===current.mount)
   const index=path.indexOf(current)
   const action=index<0?'':index?'响应 '+index+' · ':'刚才的操作 · '
   const route=path.length>1?[path[0],current,path.at(-1)].filter((e,i,a)=>a.indexOf(e)===i).map(x=>x.label).join(' → '):null
   showText(narration,action+(route??story[current.id]??current.demo?.caption??current.label+' · '+(parent?'连接到'+parent.label:'固定参照')))
  }
  else if(!selected&&u<=.34)showText(hint,'演示姿态 · 固定主体，沿装配方向展开')
  explainDrive()
  if(live?.manualDemo)showText(hold,'继续传动')
  hold.disabled=u!==1
  if(guided)showText(el('phaseName'),tourStart!=null&&u===0?'动力输入':speed<0?'复原':u===1?'总装展开':u<.14?'松开安装座':u<.52?'释放外层':u<.86?'支路离座':'显露传动')
  if(!reduced&&u===1&&!speed&&rotors.length){
   spinStart??=now
   for(const e of rotors){
    e.initial=e.o.quaternion.clone()
    e.o['rotate'+e.g.spin.axis.toUpperCase()](elapsed*e.g.spin.rate)
   }
  }else spinStart=null
  if(!manual){
   const f=phase(u,[0,.94]),s=saved.cam
   const axis=new V(...frame.direction)
   if(frame===plan.portrait&&cfg.sceneTask?.presentation?.frontView&&axis.dot(new V(...(cfg.sceneTask.eye??[0,0,1])).normalize())<.2)axis.set(-.6,.39,.91).normalize()
   const dir=s.pos.clone().sub(s.target).normalize().lerp(axis,f).normalize()
   const dist=frame.span*3.8
   const narrow=innerWidth<innerHeight
   const top=diagram.getBoundingClientRect().bottom+8,bottom=el('globalDock').getBoundingClientRect().top-8
   const fit=(narrow&&cfg.sceneTask?.presentation?.frontView ? .636 : 1)*Math.min(innerWidth*(innerWidth>740?.81:.965)/frame.width,Math.max(innerHeight*.4,bottom-top)/frame.height)
   const zoom=2*(dist-frame.depth*(narrow?.28:.39))*Math.tan(cam.fov*Math.PI/360)*fit/innerHeight
   orbit.target.copy(s.target).lerp(new V(...frame.center),f)
   cam.position.copy(orbit.target).addScaledVector(dir,T.MathUtils.lerp(s.pos.distanceTo(s.target),dist,f))
   cam.zoom=T.MathUtils.lerp(s.zoom,zoom,f)
   const subject=focus?chain[0]:tourStart!=null&&u===1&&selected?selected:null
   if(subject){
    const a=focus||.19
    const center=new V(...subject.origin).add(offset(subject,u))
    const shift=center.sub(orbit.target).multiplyScalar(a*.61)
    orbit.target.add(shift);cam.position.add(shift);// Teardown director.pre, bounded event accent and drift only during the guided close-up.
    const punch=1+Math.sin(Math.PI*focus)*.023
    cam.zoom*=(1+a*.41)*(tourStart!=null&&!reduced?punch:1)
   }
   cam.setViewOffset(innerWidth,innerHeight,(s.view.offsetX??0)*(1-f),(s.view.offsetY??0)*(1-f)+f*(innerHeight-top-bottom)*.5,innerWidth,innerHeight)
   cam.updateProjectionMatrix();orbit.update()
  }
  cam.updateMatrixWorld();envelope();slice.update();labels();terminals.draw(u===1&&!speed?driver:null,cam)
  range.value=Math.round(u*1000);el('amountText').textContent=Math.round(100*u)+'%'
  back.textContent=speed<0?'重新展开':'一键复原'
  return cam
 }
 return {exit,update,returnToGlobal,before:restore,inset:scene=>detail?.(scene,selected,saved&&u===1&&!speed),get active(){return !!saved},get amount(){return u},
  allows(node){return !!saved&&u===1&&!speed&&drives.some(d=>d.g===(selected??primary)&&d.g.demo.control&&d.g.demo.nodes.includes(node))},
  interrupt}
}

