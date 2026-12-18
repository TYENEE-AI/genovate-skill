import {OrthographicCamera,Vector3,Box3,Color,Vector4} from 'three'
// A second viewport on the same scene. Only meshes owned by the selected assembly
// enter the lens. In particular, never re-enable handles of a detached child.
export function lens({cfg,groups,root,renderer,live,interrupt,primary}){
 if(!primary||!live)return
 const cam=new OrthographicCamera(-1,1,1,-1,.001,100),region=document.createElement('button')
 region.id='gearLens';region.type='button';region.hidden=true
 region.title='双击或 B 翻面 · 横拖或环形拖动 · 方向键微调 · Esc 撤销拖动'
 document.body.append(region)
 const toggle=document.createElement('button')
 toggle.hidden=true;toggle.id='openGear'
 document.getElementById('diagram').append(toggle)
 let expanded=false
 const compact=()=>innerWidth<741||innerHeight<610
 function layout(){
  toggle.hidden=!m||!compact()
  toggle.textContent=expanded?'收起局部':'局部放大'
  region.hidden=!m||compact()&&!expanded
 }
 toggle.onclick=()=>{expanded=!expanded;layout();if(expanded)region.focus({preventScroll:true})}
 const center=new Vector3(),p=new Vector3(),box=new Vector4(),old=new Color(),layer=29
 const byRoot=new Map(),members=new Map()
 for(const g of groups){
  members.set(g,[])
  for(const unit of cfg.inspectionPlan.global.units)if(g.parts.includes(unit.id))byRoot.set(root.getObjectByName(unit.node),g)
 }
 root.traverse(o=>{
  if(!o.isMesh)return
  for(let a=o;a;a=a.parent)if(byRoot.has(a)){members.get(byRoot.get(a)).push(o);break}
 })
 let drag,active,m,size,driver,back=false,mechanism
 const angle=e=>{
  const r=region.getBoundingClientRect()
  return Math.atan2(r.y+r.height/2-e.clientY,e.clientX-r.x-r.width/2)
 }
 function end(revert){
  if(!drag)return
  const d=drag;drag=null
  if(revert)live.restore(d.saved)
  if(region.hasPointerCapture(d.id))region.releasePointerCapture(d.id)
 }
 region.onpointerdown=e=>{
  if(!m||drag||e.button!==0||!e.isPrimary)return
  interrupt();region.focus({preventScroll:true});region.setPointerCapture(e.pointerId)
  drag={id:e.pointerId,a:angle(e),x:e.clientX,y:e.clientY,saved:live.snapshot()}
  live.send(m.input,live.value(m.input))
 }
 region.onpointermove=e=>{
  if(drag?.id!==e.pointerId)return
  const a=angle(e),d=a-drag.a,dx=e.clientX-drag.x,dy=e.clientY-drag.y
  if(!drag.mode&&Math.hypot(dx,dy)>2)drag.mode=m.periodic&&(Math.abs(dy)>Math.abs(dx)*.55||m.kind==='slot'||!m.kind)?'rotate':'slide'
  if(!drag.mode)return
  const amount=drag.mode==='rotate'?Math.atan2(Math.sin(d),Math.cos(d))/(2*Math.PI):dx/region.clientWidth
  live.send(m.input,live.value(m.input)+amount)
  drag.a=a;drag.x=e.clientX;drag.y=e.clientY
 }
 region.onpointerup=e=>{if(e.pointerId===drag?.id)end(false)}
 region.onpointercancel=region.onlostpointercapture=()=>end(true)
 window.addEventListener('blur',()=>end(true))
 region.ondblclick=()=>{back=!back}
 region.onkeydown=e=>{
  if(e.key.toLowerCase()==='b'){back=!back;e.preventDefault();e.stopPropagation();return}
  if(e.key==='Escape'&&drag){end(true);e.stopPropagation();return}
  if(!m||!['ArrowLeft','ArrowRight','Enter',' ','Home','End'].includes(e.key))return
  e.stopPropagation();e.preventDefault();interrupt()
  live.send(m.input,e.key==='Home'?0:e.key==='End'?1:live.value(m.input)+(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?.1:1/24))
 }
 cam.layers.set(layer)
 return function draw(scene,current,open){
  const g=open?(current??primary):null
  if(g!==active){
   end(false)
   if(active)for(const o of members.get(active))o.layers.disable(layer)
   active=g;back=false;m=g?.demo?.control
   expanded=false;layout()
   if(!m)return
   driver=root.getObjectByName(m.primary)
   mechanism=cfg.behavior?.drive?.mechanisms.find(d=>d.input===m.input&&d.node===m.primary&&d.type==='hinge'&&d.unit)
   const bounds=new Box3()
   for(const o of members.get(g)){
    o.layers.enable(layer);if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
    bounds.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld))
   }
   bounds.getCenter(center);size=Math.max(.001,bounds.getSize(p).length()*.59)
   scene.traverse(o=>{if(o.isLight)o.layers.enable(layer)})
   region.setAttribute('aria-label',g.label+' · '+m.label+' · '+region.title)
   region.dataset.group=g.id
  }
  layout()
  if(!m||region.hidden)return
  const r=region.getBoundingClientRect()
  p.set(.13,.09,back?-1:1).transformDirection(driver.parent.matrixWorld)
  cam.up.set(0,1,0).transformDirection(driver.parent.matrixWorld)
  if(mechanism){
   const u=mechanism.unit
   driver.getWorldPosition(center)
   const k=u.kind==='gears'?.31:.55
   const scale=driver.parent.getWorldScale(new Vector3()).x
   size=k*scale
   center.addScaledVector(new Vector3(1,0,0).transformDirection(driver.parent.matrixWorld),u.kind==='gears'?-.098*scale:0)
   p.set(.12,back?-1:1,.18).transformDirection(driver.parent.matrixWorld)
   cam.up.set(0,0,-1).transformDirection(driver.parent.matrixWorld)
  }
  cam.position.copy(center).addScaledVector(p,size*4);cam.far=8*size;cam.near=size*.01;cam.lookAt(center)
  cam.zoom=.98/size;cam.updateProjectionMatrix()
  renderer.getViewport(box);renderer.getClearColor(old)
  const alpha=renderer.getClearAlpha(),bg=scene.background
  scene.background=null
  const args=[r.left,innerHeight-r.bottom+15,r.width,r.height-15]
  cam.right=r.width/(r.height-15);cam.left=-cam.right;cam.updateProjectionMatrix()
  renderer.setScissor(...args);renderer.setViewport(...args);renderer.setScissorTest(true)
  renderer.setClearColor(0xf3f0e8,.96)
  try{renderer.render(scene,cam)}finally{
   renderer.setViewport(box);renderer.setScissorTest(false)
   renderer.setClearColor(old,alpha);scene.background=bg
  }
  const v=live.value(m.input)
  const label=(back?'背面 · ':'')+(m.periodic?'转动':'横拖')+' · '+(m.periodic?Math.round((v%1+1)%1*360)+'°':Math.round(v*100)+'%')
  if(region.textContent!==label)region.textContent=label
 }
}
