import {overview} from './overview.mjs'
import {director} from './director.mjs'
import {layers} from './layers.mjs'
import * as T from 'three'
import {inputAt,timeAt} from '../channels.mjs'
const el=id=>document.getElementById(id)
// Only accept a watertight, rigid mesh with one convex equatorial section.
// Unsupported geometry keeps the ghost view instead of displaying a false cut surface.
function section(o,fraction=0){
 if(!o?.isMesh||o.morphTargetInfluences||o.isSkinnedMesh||o.material.transparent)return
 const g=o.geometry,p=g.attributes.position,idx=g.index
 if(p.count>12000)return
 const vertex=i=>new T.Vector3().fromBufferAttribute(p,idx?idx.getX(i):i)
 const key=v=>v.toArray().map(x=>Math.round(x*1e5)).join(',')
 if(!g.boundingBox)g.computeBoundingBox()
 const offset=(g.boundingBox.min.z+g.boundingBox.max.z)*.5+fraction*(g.boundingBox.max.z-g.boundingBox.min.z)
 const edges=new Map(),cuts=new Map()
 for(let i=0;i<(idx?.count??p.count);i+=3){
   const tri=[vertex(i),vertex(i+1),vertex(i+2)]
   for(const [j,a] of tri.entries()){
     const b=tri[(j+1)%3],k=[key(a),key(b)].sort().join('/')
     edges.set(k,(edges.get(k)??0)+1)
     if((a.z>=offset)!==(b.z>=offset)){
       const v=a.clone().lerp(b,(a.z-offset)/(a.z-b.z));cuts.set(key(v),v)
     }
   }
 }
 if([...edges.values()].some(x=>x!==2)||cuts.size<3)return
 const points=[...cuts.values()],center=points.reduce((a,b)=>a.add(b),new T.Vector3()).divideScalar(points.length)
 points.sort((a,b)=>Math.atan2(a.y-center.y,a.x-center.x)-Math.atan2(b.y-center.y,b.x-center.x))
 if(points.some((a,i)=>points.some(b=>points[(i+1)%points.length].clone().sub(a).cross(b.clone().sub(a)).z< -1e-6)))return
 const cap=new T.Mesh(new T.ShapeGeometry(new T.Shape(points.map(v=>new T.Vector2(v.x,v.y)))),new T.MeshBasicMaterial({color:0xffbd71,side:T.DoubleSide}))
 const plane=new T.Plane()
 cap.position.z=offset;cap.visible=false;o.add(cap)
 return {o,plane,cap}
}
export function install({clips,cancel,live,cfg,cam,scene,root,renderer,orbit,span,read,write,seek,play,reduced,say}){
 const parts=cfg.enabled?.layers===false?[]:cfg.artifact?.parts??[]
 const lab=cfg.lab??(parts.length?{markers:[],shells:parts.filter(p=>p.layer==='skin').map(p=>p.node)}:null),get=id=>root.getObjectByName(id)
 if(!cfg.lab&&lab)el('inside').textContent='看结构'
 const bar=el('effort'),toggle=el('inside'),panel=el('panel'),tools=el('tools'),label=el('tag')
 const ortho=new T.OrthographicCamera()
 let saved,ptr,direct=false,track,orth=false,mode='',current=0,drag=false,was,manual=false
 const markers=[...lab?.markers??[]],shells=new Set()
 for(const p of parts)if(!markers.some(m=>m.part===p.node))markers.push({part:p.node,label:p.inspect?.label??(/[\u3400-\u9fff]/.test(p.role)?p.role+(parts.filter(x=>x.role===p.role).length>1?' '+(1+parts.filter(x=>x.role===p.role).indexOf(p)):''):p.id),at:p.anchors?.tip??p.anchors?.rim??p.anchors?.center})
 const layer=layers({cfg,parts,span,root,scene,cam,orbit,reduced,play,alignPose(){
   const {t,i}=read(),a=cfg.actions[0]
   const at=cfg.inspectionPlan?.time??(a.peakSec??cfg.peakSec??a.control?.input?.at(-1)?.[1]/2)*.68
   if(!Number.isFinite(at)||(!live?.active&&!i&&Math.abs(t-at)<.0011))return false
   write(at,0)
   return true
 },selected:()=>markers[current]?.part})
 if(cfg.enabled?.layers===false){el('isolate').hidden=el('restoreView').hidden=true}
 const clone=(m,params)=>Array.isArray(m)?m.map(x=>clone(x,params)):Object.assign(m.clone(),params)
 const dispose=m=>Array.isArray(m)?m.forEach(dispose):m.dispose()
 for(const id of lab?.shells??[])get(id).traverse(o=>{if(o.isMesh)shells.add(o)})
 let cuts=(lab?.section??[]).map(id=>section(get(id))).filter(Boolean)
 const sectionRange=el('slice')
 sectionRange.oninput=()=>{
   const next=(lab.section??[]).map(id=>section(get(id),+sectionRange.value/100)).filter(Boolean)
   for(const {o,cap} of cuts){o.remove(cap);cap.geometry.dispose();cap.material.dispose()}
   cuts=next;style(cuts.length?'cut':'ghost')
   if(!cuts.length)el('reason').textContent='此处无法可靠封口，已改为淡化。'
 }
 // Select directly on the displayed pose. A camera drag never counts as a tap.
 let tap
 const canvas=renderer.domElement
 canvas.addEventListener('pointerdown',e=>{tap=saved&&e.isPrimary?[e.clientX,e.clientY,e.pointerId]:null})
 canvas.addEventListener('pointercancel',()=>{tap=null})
 canvas.addEventListener('pointerup',e=>{
  if(!saved||!tap||tap[2]!==e.pointerId||Math.hypot(e.clientX-tap[0],e.clientY-tap[1])>5)return
  tap=null
  const r=canvas.getBoundingClientRect(),ray=new T.Raycaster()
  ray.setFromCamera({x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height},orth?ortho:cam)
  let o=ray.intersectObjects([...original.keys()].filter(o=>o.visible&&o.material.opacity>.1),false)[0]?.object
  while(o){
   const idx=markers.findIndex(m=>m.part===o.name)
   if(idx>=0){el('part').selectedIndex=idx;el('part').dispatchEvent(new Event('change'));return}
   o=o.parent
  }
 })
 const original=new Map()
 root.traverse(o=>{if(o.isMesh)original.set(o,o.material)})
 function clear(){
   renderer.localClippingEnabled=false
   for(const {cap} of cuts)cap.visible=false
   for(const [o,m] of original)if(o.material!==m){dispose(o.material);o.material=m}
 }
 function style(next){
   clear();mode=next;sectionRange.hidden=mode!=='cut'
   const set=new Set()
   let selected=get(markers[current].part)
   while(selected){
     selected.traverse(x=>{if(x.isMesh)set.add(x)})
     if(set.size||selected===root)break
     selected=selected.parent
   }
   if(mode==='focus')for(const o of original.keys())if(!set.has(o))o.material=clone(o.material,{transparent:true,opacity:.075,depthWrite:false})
   if(mode==='ghost'||mode==='cut')for(const o of shells){
     if(mode==='cut'&&cuts.some(x=>x.o===o))continue
     o.material=clone(o.material,{transparent:true,opacity:.125,depthWrite:false})
   }
   if(mode==='cut')for(const {o,cap,plane} of cuts){
     renderer.localClippingEnabled=true;cap.visible=true
     o.material=clone(o.material,{clippingPlanes:[plane]})
   }
   for(const id of ['ghost','focus','cut'])el(id).setAttribute('aria-pressed',String(mode===id))
 }
 function trace(show){
   if(track){scene.remove(track);track.traverse(x=>{x.geometry?.dispose();x.material?.dispose()});track=null}
   el('trace').setAttribute('aria-pressed',String(show))
   if(!show){el('reason').textContent='';return}
   layer.before()
   const {t,d}=read(),m=markers[current],items=[m]
   const id=parts.find(p=>p.node===m.part)?.id
   const edge=cfg.artifact?.edges.find(e=>e.from.part===id||e.to.part===id)
   if(edge){
    const other=edge.from.part===id?edge.to:edge.from,p=parts.find(x=>x.id===other.part)
    items.push({part:p.node,at:Array.isArray(other.anchor)?other.anchor:p.anchors?.[other.anchor]})
   }
   track=new T.Group();scene.add(track)
   for(const [index,item] of items.entries()){
    const pts=[]
    if(live?.active)for(const row of live.trail(item.part))pts.push(new T.Vector3(...row))
    else{
     for(let i=0;i<=80;i++){seek(d*i/80);pts.push(anchor(item))}
     seek(t)
    }
    if(pts.length<2)continue
    const colors=pts.flatMap((_,i)=>new T.Color(index?0x5791bc:cfg.accent).lerp(new T.Color(0xfff2bb),i/pts.length*.65).toArray())
    const geo=new T.BufferGeometry().setFromPoints(pts)
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    const line=new T.Line(geo,new T.LineBasicMaterial({vertexColors:true,depthTest:false,transparent:true}))
    const dots=new T.Points(new T.BufferGeometry().setFromPoints([pts[0],pts[Math.floor(pts.length/2)],pts.at(-1)]),new T.PointsMaterial({size:5,sizeAttenuation:false,color:cfg.accent,transparent:true,depthTest:false}))
    line.renderOrder=dots.renderOrder=30;track.add(line,dots)
   }
   el('reason').textContent=live?.active?'实时轨迹 · 展开前的位置':'代表动作 · 展开前的位置'
 }
 function anchor(m=markers[current]){
   if(Number.isInteger(m.vertex)){
    const obj=get(m.part)
    return obj.localToWorld(obj.getVertexPosition(m.vertex,new T.Vector3()))
   }
   return get(m.part).localToWorld(new T.Vector3(...(m.at??[0,0,0])))
 }
 function stop(){direct=false;el('tour').setAttribute('aria-pressed','false')}
 function exit(){
   if(whole?.active)return whole.exit()
   if(!saved)return false
   guide?.reset()
   const s=saved;saved=null;layer.clear();sectionRange.hidden=true;stop();trace(false);clear()
   cam.position.copy(s.pos);orbit.target.copy(s.target);orbit.update()
   write(s.t,s.i,s.triggered);live?.restore(s.live);play(s.playing);current=s.current;manual=s.manual;orth=false
   label.hidden=panel.hidden=true;document.body.classList.remove('inside')
   toggle.focus({preventScroll:true});whole?.returnToGlobal()
   return true
 }
 toggle.hidden=!lab
 if(lab){
   document.body.classList.add('lab')
   el('bar').hidden=true;bar.hidden=false
   el('quantity').hidden=false
   el('quantity').onclick=()=>{bar.hidden=!bar.hidden;el('bar').hidden=!bar.hidden}
 }
 toggle.onclick=()=>{
   el('advanced').open=!parts.length
   saved={live:live?.snapshot(),...read(),pos:cam.position.clone(),target:orbit.target.clone(),current,manual}
   const target=parts.find(p=>p.id===cfg.inspectionPlan?.active)
   if(target)current=Math.max(0,markers.findIndex(m=>m.part===target.node))
   layer.init()
   document.body.classList.add('inside');play(false);panel.hidden=false
   el('flat').setAttribute('aria-pressed','false');el('part').selectedIndex=current;style(!cfg.inspectionPlan&&shells.size?'ghost':'');el('part').focus({preventScroll:true})
 }
 const whole=overview({clips,cfg,root,cam,orbit,renderer,play,write,read,live,reduced,cancel,local:()=>toggle.click()})
 if(whole&&!Object.keys(cfg.inspectionPlan.local).length)toggle.hidden=true
 el('leave').onclick=exit
 markers.forEach(m=>el('part').add(new Option(m.label,m.part)))
 el('part').onchange=e=>{current=e.target.selectedIndex;layer.select();layer.refresh();style(mode);if(track)trace(true)}
 for(const id of ['ghost','focus','cut'])el(id).onclick=()=>style(mode===id?'':id)
 el('ghost').hidden=!shells.size;el('cut').hidden=!cuts.length
 el('trace').onclick=()=>trace(!track)
 el('flat').onclick=()=>{orth=!orth;el('flat').setAttribute('aria-pressed',String(orth))}
 el('tour').hidden=reduced
 el('tour').onclick=()=>{if(direct)return stop();direct=true;el('tour').setAttribute('aria-pressed','true');write(0);play(true)}
 for(const event of ['pointerdown','wheel','keydown'])window.addEventListener(event,e=>{if(e.target!==el('tour'))stop()},{capture:true})
 const guide=__GUIDE__&&cfg.enabled?.guide&&cfg.guide?director({cfg,cam,orbit,span,read,write,play,reduced,resetView:()=>el('restoreView').click(),select:id=>{
  const idx=markers.findIndex(m=>m.part===(parts.find(p=>p.id===id)?.node??id))
  if(idx>=0){current=idx;el('part').selectedIndex=idx;layer.refresh();style(mode);if(track)trace(true)}
 }}):null
 if(!guide){el('chapters').hidden=true;if(cfg.enabled?.guide===false)el('tour').hidden=true}
 function release(){
   if(ptr!=null&&bar.hasPointerCapture(ptr))bar.releasePointerCapture(ptr)
   drag=false;ptr=null
 }
 bar.onpointerdown=e=>{release();ptr=e.pointerId;bar.setPointerCapture(ptr);drag=true;manual=true;play(false)}
 for(const event of ['pointerup','pointercancel','lostpointercapture'])bar.addEventListener(event,release)
 window.addEventListener('blur',release);document.addEventListener('visibilitychange',release)
 // A single manual handle may drive a different input than its authored clip.
 function hand(a){
  if(saved||cfg.sceneTask||!live||!cfg.behavior?.inputs||cfg.behavior.clip!==a.clip)return
  const port=cfg.artifact?.controls?.find(x=>x.clip===a.clip)
  const controls=cfg.artifact?.handles?.filter(h=>!h.unavailable&&h.control===port?.id&&h.input&&!h.inputY)??[]
  const id=controls.length===1?controls[0].input:port?.id
  return cfg.behavior.inputs.find(n=>n.id===id&&n.source==='manual')?.id
 }
 bar.oninput=()=>{
   play(false);manual=true
   const {a,t}=read()
   const id=hand(a)
   if(id&&live.send(id,+bar.value/1000))return
   live?.reset()
   write(a.control?timeAt(a.control,+bar.value/1000,t):+bar.value)
 }
 function update(){
   if(whole?.active)return whole.update()
   const {a,t,d,playing}=read(),c=a.control
   if(lab&&c){
     if(was!==a){bar.max=1000;bar.step=1;bar.ariaLabel=c.label;was=a}
     const id=live?.active&&!saved&&(hand(a)??cfg.behavior.inputs.find(n=>n.id===cfg.artifact.controls.find(x=>x.clip===a.clip)?.id)?.id)
     const u=id?live.value(id):inputAt(c,t)
     if(!drag)bar.value=Math.round(u*1000)
     const v=c.range[0]+u*(c.range[1]-c.range[0])
     el('quantity').textContent=bar.hidden?'按秒定位 ↔':c.label+' '+Number(v.toFixed(1))+c.unit
     bar.setAttribute('aria-valuetext',el('quantity').textContent)
   }
   if(!saved)return cam
   if(playing&&layer.amount)layer.clear()
   guide?.update();layer.update()
   if(direct){
     const peak=a.peakSec??d/2
     if(!playing||t>d-.12)stop()
     else{
       const v=t<peak*.62?[.52,.35,1]:t<peak*1.3?[-.37,.15,1]:[.65,.48,1]
       orbit.target.copy(saved.target)
       cam.position.copy(orbit.target).addScaledVector(new T.Vector3(...v).normalize(),saved.pos.distanceTo(saved.target))
       orbit.update()
     }
   }
   let camera=cam
   cam.updateMatrixWorld()
   if(orth){
     const half=cam.position.distanceTo(orbit.target)*Math.tan(cam.fov*Math.PI/360)/cam.zoom
     Object.assign(ortho,{left:-half*cam.aspect,right:half*cam.aspect,top:half,bottom:-half,near:cam.near,far:cam.far})
     ortho.position.copy(cam.position);ortho.quaternion.copy(cam.quaternion)
     const v=cam.view;ortho.setViewOffset(v.fullWidth,v.fullHeight,v.offsetX,v.offsetY,v.width,v.height)
     ortho.updateProjectionMatrix();ortho.updateMatrixWorld();camera=ortho
   }
   for(const {o,plane,cap} of cuts)plane.setComponents(0,0,-1,cap.position.z).applyMatrix4(o.matrixWorld)
   const v=anchor().project(camera),x=(v.x+1)*innerWidth/2,y=(1-v.y)*innerHeight/2
   label.hidden=layer.amount>0||Math.abs(v.z)>1||x<0||x>innerWidth||y<0||y>innerHeight
   label.textContent=markers[current].label
   label.style.left=x+'px';label.style.top=y+'px'
   label.classList.toggle('flip',x>innerWidth*.68)
   if(!guide||a.clip!==cfg.guide.clip)el('event').textContent=c?.events.filter(([s])=>s<=t).at(-1)?.[1]??''
   return camera
 }
 el('restoreView').onclick=()=>{layer.clear();trace(false);style('');if(saved)layer.init();orth=false;el('flat').setAttribute('aria-pressed','false')}
 el('keepPose').onclick=()=>{if(saved){Object.assign(saved,read(),{live:live?.snapshot(),playing:false});exit()}}
 return {exit,update,guide,inset:scene=>whole?.inset(scene),allows:node=>whole?.allows(node),interrupt:()=>whole?.interrupt(),before(){layer.before();whole?.before()},get amount(){return whole?.active?whole.amount:layer.amount},get active(){return whole?.active||!!saved},get manual(){return manual},reset(){manual=false;was=null;release()}}
}
