import {locationLight} from './location-light.mjs'
import {medium} from './medium.mjs'
import {deposits,horizon} from './sediment.mjs'
import {traces} from './traces.mjs'
import {surface,platform} from '../shared/footing.mjs'
import * as T from 'three'
import {shoreline,skyLight} from './geology.mjs'
import {basin} from './basin.mjs'
import {putSite} from '../shared/scenery.mjs'
import {fieldAt} from '../shared/field.mjs'
import {habitat,dockDetail} from './habitat.mjs'
const V=T.Vector3
// Only the proxies in the task affect measurement. All decoration stays outside picking.
export function site({scene,studio,root,cam,orbit,renderer,cfg,span,center,stars,floor,reduced}){
 const t=cfg.sceneTask,group=new T.Group(),body=new T.Group(),decor=new T.Group()
 scene.add(group,body);body.add(root);group.add(decor)
 const rendererSize=renderer.getPixelRatio()
 const wet=t.medium==='water',cave=t.world==='cave',space=t.medium==='vacuum',dark=wet||space||cave
 const color=new T.Color(t.sky??(cave?0x201921:wet?0x094862:space?0x071425:0xe5e1d7))
 const fog=t.lighting?.mist?new T.Fog(color,span*t.lighting.mist[0],span*t.lighting.mist[1]):t.lighting?.horizon?new T.Fog(color,span*3.6,span*6.9):t.irradiance?new T.Fog(color,span*3.47,span*5.13):wet||cave?new T.Fog(color,span*2.85,span*5.35):null
 const outdoor=wet||t.irradiance||t.world==='veranda'||t.world==='tabletop'
 const reflection=outdoor&&!t.lighting?skyLight(t.radiance??(cave?[0x170e18,0x79554c,0xffc174]:wet?[0x042437,0x7ce8fb,0xbbfbff]:[0x473735,0xdfd5e3,0xffdeaa]),t.sun??t.irradiance?.direction??[-.6,1,-.37]):null
 const original={environment:scene.environment,background:scene.background,fog:scene.fog,stars:stars.visible,floor:floor?.visible}
 const mat=(color,opts)=>new T.MeshStandardMaterial({color,roughness:.68,...opts})
 const add=(p,g,m)=>{const node=new T.Mesh(g,m);p.add(node);return node}
 const sea=t.floor??center.y-span*.49
 const objects=new Map(),occluders=[],marks=[],echo=[],ribbons=[]
 let seed=t.seed??cfg.seed??13
 const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 let ridge,motes
 const terrain=mat(cave?0x46332c:wet?0x367383:0xa9afa9)
 const ice=mat(cave?0x927254:0x80ced9,{roughness:cave?.74:.31,flatShading:false})
 const accent=new T.MeshBasicMaterial({color:dark?0xffbd6b:0xd65323})
 const beacon=new T.MeshBasicMaterial({color:dark?0x7fffe5:0x009d88})
 const deck=add(group,new T.PlaneGeometry(span*16,span*10,1,t.terrain?512:1),terrain)
 deck.rotation.x=-Math.PI/2;deck.position.y=sea;deck.receiveShadow=true
 if(t.terrain){
  const p=deck.geometry.attributes.position
  for(let i=0;i<p.count;i++)p.setZ(i,surface(t,p.getX(i),-p.getY(i)).y-sea)
  deck.geometry.computeVertexNormals()
 }
 if(wet||cave){
  ridge=shoreline({group,decor,cave,span,sea,rnd,ice,terrain})
  const dust=new T.BufferGeometry(),p=Array.from({length:1200},()=>[(rnd()-.65)*6*span,(rnd()-.5)*1.5*span,(rnd()-.5)*2*span]).flat()
  dust.setAttribute('position',new T.Float32BufferAttribute(p,3))
  motes=new T.Points(dust,new T.PointsMaterial({size:span*.004,color:cave?0xffd08d:0xcbfff7,opacity:.55,transparent:true,depthWrite:false}))
  decor.add(motes)
  for(const f of t.fins){
   const line=new T.Line(new T.BufferGeometry(),new T.LineBasicMaterial({color:0x8cf8f5,transparent:true,opacity:.52,depthWrite:false}))
   group.add(line);ribbons.push({line,path:[]})
  }
  for(const a of t.sensors){
   const line=new T.Line(new T.BufferGeometry(),new T.LineDashedMaterial({color:0xfdc983,dashSize:span*.025,gapSize:span*.014,transparent:true,opacity:.77}))
   group.add(line);echo.push(line)
  }
 }else if(t.world==='veranda'){
  terrain.color.setHex(0x4d8787)
  const promenade=add(group,new T.BoxGeometry(span*1.17,.21,span*.64),mat(0xb3a88e))
  promenade.position.y=sea+.04;promenade.receiveShadow=true
  const waterline=new T.InstancedMesh(new T.BoxGeometry(1,.008,.034),mat(0xa2c8c4),115)
  decor.add(waterline)
  for(let i=0;i<115;i++){
   const a=new T.Object3D()
   a.scale.x=span*(.04+rnd()*.22)
   a.position.set((rnd()-.5)*span*8,sea+.024,(.38+rnd()*3.2)*span)
   a.updateMatrix();waterline.setMatrixAt(i,a.matrix)
  }
  const coast=mat(0x85a9ac,{flatShading:true})
  for(let i=0;i<25;i++){
   const ridge=add(decor,new T.IcosahedronGeometry(1,0),coast)
   ridge.scale.set(span*(.55+rnd()),span*(.35+rnd()*.64),span*.3)
   ridge.position.set((rnd()-.5)*span*10,sea-span*.3,(3+rnd())*span)
  }
 }else if(t.landscape?.kind==='basin'){
  terrain.color.setHex(t.landscape.ground??0xcebfa4)
  const line=new T.LineBasicMaterial({color:0xfff5d9,transparent:true,opacity:.61}),points=[]
  for(let i=-16;i<=16;i++)for(let j=-14;j<12;j++){
   const r=.176*span,x=i*1.5*r,z=(j+.5*(i&1))*1.73205*r
   for(let k=0;k<3;k++)for(const a of [k,k+1]){
    const u=a*Math.PI/3;points.push(x+r*Math.cos(u),sea+.004,z+r*Math.sin(u))
   }
  }
  const crust=new T.BufferGeometry()
  crust.setAttribute('position',new T.Float32BufferAttribute(points,3))
  decor.add(new T.LineSegments(crust,line))
  const stone=mat(t.landscape.stone??0xa29984,{flatShading:true})
  for(let i=0;i<52;i++){
   const theta=i*2.4,r=span*(2.1+rnd()*2.3)
   const o=add(decor,new T.IcosahedronGeometry(1,0),stone)
   o.position.set(Math.cos(theta)*r,sea-.034,Math.sin(theta)*r)
   o.scale.set(span*(.35+rnd()*.6),span*(.08+.4*rnd()),span*.32)
  }
 }else{
  const grid=new T.GridHelper(span*6,54,0x74888a,space?0x394b60:0xabb5ad)
  grid.position.y=sea+.002;if(!space&&!t.irradiance&&t.world!=='tabletop'&&t.grid!==false)group.add(grid)
  if(space)terrain.color.setHex(0x26333e)
 }
 const paintHabitat=habitat({group,deck,ice,ridge,span,t,wet,cave,space,reduced,sea,cam})
 for(const o of t.objects){
  const holder=new T.Group()
  ;(o.attached?body:group).add(holder)
  const ring=o.shape==='ring',size=o.size??[o.radius*2,o.radius*2,o.radius*2]
  let mesh
  if(ring){
   mesh=add(holder,new T.TorusGeometry(o.radius,o.radius*.042,8,64),beacon)
   mesh.rotation.y=Math.PI/2
   if(space)dockDetail(holder,o.radius)
  }else if(o.shape==='ice'||o.shape==='rock'){
   const g=new T.BoxGeometry(...size,18,32,22),a=g.attributes.position
   const side=Math.sign(o.center[2]||1)
   for(let i=0;i<a.count;i++){
    const x=a.getX(i),y=a.getY(i),z=a.getZ(i)
    const k=cave?.9+.06*Math.sin(8*y+1.6*z)+.04*Math.cos(21*y+z):.92+.061*Math.cos(y*2.6+z+x)+.019*Math.sin(11*x+13*y-9*z)
    // Preserve the inner work face through the swimming band. Erode the crown
    // and outer flank; the task uses the conservative inner slab for clearance.
    const outer=.5+side*z/size[2],top=Math.max(0,2*y/size[1]),height=Math.abs(y)*2/size[1]
    const crown=cave?.44*Math.sin(z*2.6+side)+.29*Math.cos(5*x+z):.37*Math.cos(2.6*z-x)+.17*Math.sin(5*x-z)
    const taper=cave?1-.32*height**2:.96-.14*top
    const toe=height<.54?0:Math.pow((height-.54)/.46,2)
    const edge=side*Math.min(.5,outer)*size[2]*(cave?.35+.17*Math.sin(4*y):.25+.18*Math.sin(7*x+2*z))
    const run=side*toe*(cave?-.4:.32)*size[2]*.34
    a.setXYZ(i,x*k*taper+height*height*(cave?.46:-.21)*side,
     y*(1-top*top*(.34-crown*.37)),z+edge+run)
   }
   g.computeVertexNormals();mesh=add(holder,g,ice)
  }else if(o.shape==='sphere')mesh=add(holder,new T.SphereGeometry(o.radius,32,16),o.color?mat(o.color):accent)
  else mesh=add(holder,new T.BoxGeometry(...size),mat(o.color??(o.dragAxis?0xcc7849:0x596363)))
  if(o.shape==='lamp'){
   mesh.material=mat(0xffeca9,{emissive:0xffb548,emissiveIntensity:1})
   const dark=mat(0x203342)
   add(holder,new T.CylinderGeometry(.18,.37,.35,32,1,true),dark).position.y=.2
   add(holder,new T.CylinderGeometry(.04,.04,2.37,16),dark).position.set(0,-.84,.4)
   add(holder,new T.CylinderGeometry(.32,.37,.07,32),dark).position.set(0,-2.03,.4)
   add(holder,new T.BoxGeometry(.061,.076,.45),dark).position.set(0,.33,.2)
  }
  if(o.shape==='desk'){
   const w=size[0],z=size[2],stand=mat(0x2c5356),paper=mat(0xfff4d6)
   const board=(x,y,z,w,h,d,m)=>add(holder,new T.BoxGeometry(w,h,d),m).position.set(x,y,z)
   board(0,-.44,0,.09,.835,.105,stand)
   board(0,-.36,-.69,.65,.066,.43,stand)
   board(0,-.61,-.69,.125,.55,.12,stand)
   board(0,-.18,-.911,.65,.37,.056,stand);board(0,-.787,0,.42,.096,.39,stand)
   for(const side of [-1,1]){
    board(side*w*.099,.052,0,w*.19,.018,z*.48,paper)
    board(side*w*.32,-.127,0,.047,.19,z*.71,stand)
   }
  }
  // A site-authored shell can follow the hit proxy without drawing the proxy itself.
  const shell=o.shape==='proxy'&&t.site?.placements?.some(p=>p.anchor===o.id)
  if(shell||t.interaction?.binding==='task'&&(o.id===t.interaction.target||t.interaction.contour?.includes(o.id))&&t.interaction.marker===false){mesh.material.visible=false;mesh.castShadow=false}
  if(!shell&&o.dragAxis&&o.shape!=='desk'&&!['rock','ice'].includes(o.shape)){
   const frame=new T.LineSegments(new T.EdgesGeometry(mesh.geometry,32),new T.LineBasicMaterial({color:dark?0xfad89c:0xffb57a,transparent:true,opacity:.6}))
   holder.add(frame)
   const ends=o.range.map(u=>new V().fromArray(o.center).addScaledVector(new V(...o.dragAxis),u).add(new V(0,size[1]*.51,0)))
   const track=new T.Line(new T.BufferGeometry().setFromPoints(ends),new T.LineDashedMaterial({color:0xffc87d,dashSize:span*.025,gapSize:span*.016}))
   track.computeLineDistances();holder.parent.add(track)
  }
  objects.set(o.id,{holder,mesh,o});occluders.push(mesh);mesh.userData.taskId=o.id
 }

 const marker=add(group,new T.SphereGeometry(span*.013,12,8),accent)
 marker.visible=false
 const probe=t.surfaces?.length&&t.irradiance
 const sun=t.lighting&&!t.light?null:probe?new T.DirectionalLight(0xffe6bf,2.15):t.goal==='shade'&&(t.light?new T.PointLight(0xffedb1,38):new T.DirectionalLight(0xffe4b5,2.4))
 if(sun){
  group.add(sun);if(sun.target)group.add(sun.target)
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
  Object.assign(sun.shadow.camera,{left:-span,right:span,top:span,bottom:-span,near:.03,far:span*12})
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.001*span;sun.castShadow=true
  if(probe){
   for(const f of t.surfaces)if(f.role==='occluder'){
    root.getObjectByName(f.node)?.traverse(o=>{if(o.isMesh&&(!f.meshes||f.meshes.includes(o.name)))o.castShadow=true})
   }
   sun.shadow.normalBias=.00035*span
   sun.shadow.bias=-.0001
  }else{
   root.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true})
   for(const {mesh,o} of objects.values())if(o.id!==t.light)mesh.castShadow=mesh.receiveShadow=true
  }
 }
 const stream=[]
 let streaks
 if(t.landscape?.drift&&!reduced){
  const m=new T.MeshBasicMaterial({color:t.landscape.drift,opacity:.64,transparent:true,depthWrite:false})
  const geo=new T.BoxGeometry(.008*span,.0015*span,.089*span)
  streaks=new T.InstancedMesh(geo,m,94)
  streaks.frustumCulled=false;streaks.instanceMatrix.setUsage(T.DynamicDrawUsage);decor.add(streaks)
  for(let i=0;i<94;i++){
   const o=new T.Object3D()
   o.position.set((rnd()-.5)*span*2,sea+.03+rnd()*span*.54,0)
   stream.push([o,rnd()])
  }
 }
 putSite(t.site,group,objects,decor)
 const waves=basin(group,t)
 if(t.warnings)group.userData.siteWarnings=[...t.warnings,...group.userData.siteWarnings??[]]
 if(t.lighting?.ownGround)deck.visible=false
 const local=locationLight({scene,renderer,group,root,studio,center,span,t})
 const pulse=[]
 for(const a of t.relays??[]){
  if(!a.emit)continue
  const o=root.getObjectByName(a.emit)
  if(!o?.material?.emissive)continue
  o.material=o.material.clone()
  pulse.push([o.material,a.channel])
 }
 const optics=medium(group,t)
 const paintTraces=traces(group,t.trace),paintSoil=deposits(group,t)
 if(t.terrain&&t.lighting?.horizon)horizon(group,t.terrain,t.floor,t.lighting.direction)
 let chart,gauge
 if(t.plot&&t.grip&&t.goal==='shelter'){
  const pivot=t.plot.gauge??t.binding.find(x=>x.node==='meter')?.p
  if(pivot){
   const arc=new T.RingGeometry(.294,.323,96,1,Math.PI*.76,Math.PI*1.47)
   gauge=new T.Mesh(arc,new T.MeshBasicMaterial({color:0x168b83,side:T.DoubleSide}))
   gauge.position.set(pivot[0],pivot[1],pivot[2]+.276);group.add(gauge)
  }
 }
 if(t.plot){
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(new Float32Array(360),3))
  chart=new T.Line(geo,new T.LineBasicMaterial({color:t.plot.color??0x821d13}))
  chart.frustumCulled=false;group.add(chart)
 }
 const prev=new V()
 // Draw only measured distances. Site lines never participate in picking or contact.
 const guides=[]
 if(wet||t.goal==='dock'){
  for(let i=0;i<(wet?2:1);i++){
   const m=new T.Line(new T.BufferGeometry().setFromPoints([new V(),new V()]),new T.LineBasicMaterial({color:0xe1e3b3,transparent:true,opacity:.89}))
   m.frustumCulled=false;m.visible=false;group.add(m);guides.push(m)
  }
 }
 const endpoints=(line,a,b,hit)=>{
  const p=line.geometry.attributes.position;p.setXYZ(0,...a);p.setXYZ(1,...b);p.needsUpdate=true
  line.visible=true;line.material.color.setHex(hit?0xf5764d:0x83f0d8)
 }
 let saved=null,slow=0,quality=0,stable=0,basic=false
 function simplify(on){
  basic=on;quality=on?2:0;stable=slow=0
  decor.visible=!on
  if(streaks)streaks.visible=!on
  renderer.setPixelRatio(on?Math.min(rendererSize,1):rendererSize)
 }
 let userView=false
 const takeOver=()=>{if(group.visible)userView=true}
 orbit.addEventListener('start',takeOver)
 renderer.domElement.addEventListener('pointerdown',takeOver,true)
 renderer.domElement.addEventListener('wheel',takeOver,{passive:true})
 function clear(){userView=false;for(const r of ribbons){r.path=[];r.line.visible=false}}
 function frame(){
  cam.clearViewOffset();cam.aspect=innerWidth/innerHeight
  cam.zoom=2*3.3*Math.tan(cam.fov*Math.PI/360)*Math.min(innerWidth/innerHeight*.91,.69)/((innerWidth<innerHeight?t.presentation?.portraitFrame:null)??t.frame??(wet?(innerWidth>760?1.44:1.73):1.45))
  cam.updateProjectionMatrix()
 }
 window.addEventListener('resize',()=>{
  if(!saved)return
  saved.zoom=cam.zoom;saved.view={...cam.view};frame()
 })
 function show(active){
  if(active===!!saved)return
  local?.show(active)
  group.visible=active
  for(const {o,holder} of objects.values())if(o.attached)holder.visible=active
  if(active){
   saved={eye:cam.position.clone(),at:orbit.target.clone(),zoom:cam.zoom,view:{...cam.view},max:orbit.maxDistance,min:orbit.minDistance}
   const offset=new V(...(t.lookAt??(wet?[-span*.29,0,0]:center.toArray())))
   orbit.target.copy(offset)
   const dir=new V(...(t.eye??(wet?[.27,.85,1]:[.62,.54,1]))).normalize()
   orbit.maxDistance=span*10;orbit.minDistance=span*.42
   cam.position.copy(offset).addScaledVector(dir,span*3.3)
   frame();orbit.update()
   if(local||reflection)scene.environment=local?.sky??reflection
   scene.background=color;scene.fog=fog;stars.visible=space
   if(floor)floor.visible=false
   prev.set(0,0,0);clear()
  }else{
   body.position.set(0,0,0);body.rotation.set(0,0,0);body.updateMatrixWorld(true)
   cam.position.copy(saved.eye);orbit.target.copy(saved.at);cam.zoom=saved.zoom;cam.view=saved.view
   orbit.maxDistance=saved.max;orbit.minDistance=saved.min;cam.updateProjectionMatrix();orbit.update()
   scene.environment=original.environment
   scene.background=original.background;scene.fog=original.fog;stars.visible=original.stars
   if(floor)floor.visible=original.floor
   saved=null
  }
 }
 function paint(s,dt,busy=false){
  waves?.(s,busy)
  optics(s,quality);paintTraces(s);paintSoil(s);local?.quality(quality)
  for(const [m,key] of pulse)m.emissiveIntensity=.31+Math.min(reduced?.7:2.55,(s.envelope?.[key]??0)*2.3+s.input[key]*.44)
  if(gauge){
   gauge.geometry.setDrawRange(0,Math.round(Math.min(1,(s.result.exposure??0)/(t.grip*1.4))*96)*6)
   gauge.material.color.setHex(s.result.slipping?0xe13c20:0x148c81)
  }
  if(chart){
   const {center:[x,y,z],width,height}=t.plot
   const p=chart.geometry.attributes.position
   for(const [i,u] of (s.strip??[]).entries())p.setXYZ(i,x-width*(i/119-.5),y+u*height*.5,z)
   p.needsUpdate=true;chart.geometry.setDrawRange(0,s.strip?.length??0)
  }
  let index=0
  if(streaks?.visible)for(const [o,phase] of stream){
   const flow=fieldAt(t,s,o.position)
   if(!o.userData.home)o.userData.home=o.position.clone()
   o.position.copy(o.userData.home)
   if(flow.lengthSq()){
    flow.normalize()
    o.quaternion.setFromUnitVectors(new V(0,0,1),flow)
    o.position.addScaledVector(flow,span*(((phase+(s.drift??0))%1)*2.1-1.35))
   }
   o.scale.z=.12+s.heat*2.7
   o.updateMatrix();streaks.setMatrixAt(index++,o.matrix)
  }
  if(index)streaks.instanceMatrix.needsUpdate=true
  body.position.fromArray(s.position);body.rotation.y=s.yaw;body.updateMatrixWorld(true)
  if(t.lighting?.tracking&&!reduced&&!userView&&!busy){
   // Piecewise camera accent driven by actual reach, not page time.
   const w=s.walker
   const q=Math.min(1,(w?.preload??0)*(1-(w?.lift??0)))
   const reach=q*q*(3-2*q)
   const aim=new V(...t.lookAt).addScaledVector(body.position,.53)
   const dir=new V(...t.eye).normalize()
   aim.x+=reach*.55;aim.y-=reach*.29;aim.z+=reach*.54
   dir.y-=.084*reach;dir.x-=.16*reach
   orbit.target.copy(aim);cam.position.copy(aim).addScaledVector(dir.normalize(),span*(3.3-.68*reach));cam.lookAt(aim)
  }else if(!userView&&(t.follow??wet)){
   const to=body.position.clone().multiplyScalar(t.followScale??.73)
   const d=to.clone().sub(prev);prev.copy(to);cam.position.add(d);orbit.target.add(d)
  }
  if(t.terrain?.travel)deck.position.fromArray(platform(t,s.tick)).y+=sea
  paintHabitat(s,quality)
  if(motes){
   const flow=fieldAt(t,s,motes.position.set(0,0,0))
   if(!reduced){
    motes.position.copy(flow).multiplyScalar((s.tick/60)%45)
    motes.position.y+=span*(s.trace?.sample??0)*.16
    motes.material.opacity=.38+.37*(s.trace?.sample??0)
   }
  }
  if(wet)for(const [i,line] of guides.entries()){
   line.visible=false
   const side=i?1:-1,edge=s.result.extents?.[i],distance=s.sideGap?.[side]
   if(Number.isFinite(distance)&&Number.isFinite(edge)){
    const [x,y]=s.position
    endpoints(line,[x,y+.22,edge],[x,y+.22,edge+side*distance],distance<0)
   }
  }
  if(t.goal==='dock')endpoints(guides[0],s.position,s.objects[t.target],false)
  for(const [id,{holder}] of objects)holder.position.fromArray(s.objects[id])
  for(const [i,p] of s.probes.entries()){
   const line=echo[i];if(!line)continue
   line.visible=!!p.block
   if(line.visible){
    line.geometry.setFromPoints([new V(...p.at),new V(...p.block.point)])
    line.geometry.computeBoundingSphere();line.computeLineDistances()
   }
  }
  marker.visible=!!s.probes.find(x=>x.block)||!!s.result.contactPoint
  if(marker.visible)marker.position.fromArray(s.result.contactPoint??s.probes.find(x=>x.block).block.point)
  for(const [i,x] of s.loads.entries()){
   const r=ribbons[i];if(!r||reduced)continue
   if(r.tick===s.tick)continue
   const n=s.tick-(r.tick??s.tick)
   if(n<0||n>10)r.path=[]
   const flow=fieldAt(t,s,new V(...x))
   for(const p of r.path)p.addScaledVector(flow,n/60)
   r.tick=s.tick;r.path.unshift(new V(...x));r.path.length=Math.min(r.path.length,16)
   r.line.visible=r.path.length>1
   if(!r.line.visible)continue
   if(!r.line.geometry.attributes.position)r.line.geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(48),3))
   const a=r.line.geometry.attributes.position
   r.path.forEach((p,j)=>a.setXYZ(j,p.x,p.y,p.z));a.needsUpdate=true
   r.line.geometry.setDrawRange(0,r.path.length);r.line.frustumCulled=false
  }
  if(sun){
   const target=objects.get(t.target)
   sun.target?.position.copy(target.holder.position)
   if(t.light)sun.position.fromArray(s.objects[t.light])
   else sun.position.copy(sun.target.position).addScaledVector(new V(...(t.sun??probe.direction)).normalize(),span*4)
   const n=target.o.grid??[5,3]
   for(const [i,sample] of (s.samples??[]).entries()){
    if(!marks[i]){
     const g=probe?new T.CircleGeometry(.023,8):new T.PlaneGeometry(target.o.size[0]/n[0]*.96,target.o.size[2]/n[1]*.96)
     marks[i]=add(group,g,new T.MeshBasicMaterial({color:0xffdc88,transparent:true,opacity:.57,depthWrite:false}))
     marks[i].rotation.x=-Math.PI/2
    }
    marks[i].position.fromArray(sample.point);marks[i].visible=!sample.blocker
    if(probe)marks[i].material.opacity=Math.min(1,sample.gain*1.6)
   }
  }
  if(basic||busy)return
  slow=dt>.044?slow+1:Math.max(0,slow-1)
  stable=dt>0&&dt<.024&&quality>0?stable+1:0
  if(stable>240){
   stable=0;quality--
   if(quality===1){renderer.setPixelRatio(rendererSize);decor.visible=true}
   else{if(streaks)streaks.visible=true;if(sun)sun.shadow.mapSize.set(1024,1024)}
  }
  if(slow>28&&quality<2){
   if(!quality){if(streaks)streaks.visible=false;if(sun)sun.shadow.mapSize.set(512,512)}
   else{decor.visible=false;renderer.setPixelRatio(Math.min(rendererSize,1))}
   quality++;slow=0
  }
 }
 group.visible=false
 return {dispose(){local?.dispose();local?.sky.dispose();reflection?.dispose();original.environment?.dispose()},show,paint,simplify,objects,occluders,clear,body,group,get quality(){return quality}}
}

