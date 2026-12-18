import * as T from 'three'
import {stimulusPanel} from './stimulus.mjs'
import {worlds,movingSource,sampleWorld} from '../shared/world.mjs'
import {tidePose} from '../shared/tidal.mjs'
import {lineage} from './lineage.mjs'
const el=id=>document.getElementById(id)
const V=T.Vector3
export function installWorld({root,scene,cam,cfg,live,orbit,canvas,play,read,reduced,shell,seekTime,grips}){
 const m=cfg.behavior?.drive?.mechanisms.find(x=>x.type==='mantle')
 if(!m)return stimulusPanel({cfg,live,root,scene,read})
 const host=document.createElement('div')
 host.id='habitat'
 host.innerHTML=`<div class="world-line"><select aria-label="切换世界" id="biome"></select><button id="showField">回展台</button><button id="resetField">重置环境</button></div>
 <label id="worldDial"><span></span><input id="force" type="range" min="0" max="1000"><output></output></label>
 <div class="world-line"><button id="peel">剥离外壳</button><button id="keepForm">沿此形态继续</button></div>
 <p id="responseNote"></p>`
 el('intro').append(host)
 if(cfg.actions.length>1){
  const row=document.createElement('div');row.className='world-line'
  for(const id of ['act',...cfg.actions.slice(1).map((_,i)=>'action'+(i+1))]){
   const original=el(id),b=document.createElement('button')
   b.textContent=original.textContent;b.id='field-'+id
   const sync=()=>b.setAttribute('aria-pressed',original.getAttribute('aria-pressed')??'false')
   sync();new MutationObserver(sync).observe(original,{attributes:true,attributeFilter:['aria-pressed']})
   b.onclick=()=>original.click();row.append(b)
  }
  host.prepend(row)
 }
 document.body.classList.add('field')
 const moved=document.createElement('button')
 moved.id='fieldSource';moved.type='button';document.body.append(moved)
 moved.title='拖动局部刺激源 · 方向键微调'
 const selector=el('biome'),dial=el('force'),note=el('responseNote')
 for(const [key,world] of Object.entries(worlds))selector.add(new Option(world.title,key))
 let id=m.world.id,visible=true,layer=0,drag,now=0,last
 const stage=new T.Group();scene.add(stage)
 const source=new T.Group();stage.add(source)
 const color=new T.Color()
 const ring=new T.Mesh(new T.TorusGeometry(.13,.008,8,48),new T.MeshBasicMaterial({transparent:true,opacity:.84}))
 source.add(ring)
 const pos=new Float32Array(480*3),base=new Float32Array(pos.length)
 let seed=cfg.seed>>>0
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 for(let i=0;i<pos.length;i+=3){
  base[i]=7*(random()-.5);base[i+1]=5.5*(random()-.5);base[i+2]=2*random()-.8
 }
 pos.set(base)
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(pos,3))
 const current=new T.Points(geo,new T.PointsMaterial({transparent:true,opacity:.6,size:.018,depthWrite:false}))
 stage.add(current)
 let obstacle
 const landscape=new T.Group();stage.add(landscape)
 function landscapeFor(){
  for(const o of landscape.children){o.geometry.dispose();o.material.dispose()}
  landscape.clear()
  const mesh=(g,c,opacity=1)=>{
   const o=new T.Mesh(g,new T.MeshStandardMaterial({color:c,side:T.DoubleSide,roughness:.67,flatShading:true,transparent:true,opacity,depthWrite:false}))
   landscape.add(o);return o
  }
  if(id==='iceSea'||id==='cave'){
   if(id==='cave'){
    obstacle=mesh(new T.DodecahedronGeometry(.47,0),0x8e718c,.69)
    obstacle.position.set(1.54,.32,.15)
   }
   const ice=id==='iceSea'
   for(let j=0;j<(ice?1:2);j++){
    const g=new T.PlaneGeometry(18,14,34,24)
    g.rotateX(Math.PI/2)
    const p=g.attributes.position
    for(let i=0;i<p.count;i++){
     const x=p.getX(i),z=p.getZ(i),crack=Math.abs(Math.sin(.64*x+.17*z))
     p.setY(i,(j?-1:1)*(2.47+.32*Math.sin(x*1.3+z*.5)+random()*(ice?.36:.88)+crack*.22))
    }
    g.computeVertexNormals()
    mesh(g,ice?0x487783:0x352834,.62)
   }
   if(ice)for(let j=0;j<20;j++){
    const x=(random()-.5)*11
    const plane=new T.PlaneGeometry(.15+random()*.55,6,8,10),rgba=[]
    for(let i=0;i<plane.attributes.uv.count;i++){
     const u=plane.attributes.uv.getX(i),v=plane.attributes.uv.getY(i)
     rgba.push(1,1,1,Math.sin(u*Math.PI)**3*v*v)
    }
    plane.setAttribute('color',new T.Float32BufferAttribute(rgba,4))
    const o=mesh(plane,0x80efea,.21);o.material.vertexColors=true
    o.material.emissive.set(0x579aa7);o.position.set(x,1.7,-2.8-random());o.rotation.z=-.27
   }
  }else if(id==='orbit'){
   for(let i=0;i<12;i++){
    const t=i*Math.PI/6
    const o=mesh(new T.OctahedronGeometry(.11),0x958cb7,.62)
    o.position.set(2.75*Math.cos(t),2.55*Math.sin(t),-.6)
   }
  }else{
   for(let i=0;i<10;i++){
    const o=mesh(new T.PlaneGeometry(id==='gale'?13:.038,id==='gale'?.012:8),i%2?0xceb590:0xe49450,.27)
    o.position.set(id==='gale'?0:(i-5)*.13, id==='gale'?(i-5)*.58:0,-2.2)
    o.rotation.z=id==='gale'?.17:-.36
   }
  }
 }
 function switchField(key){
  id=key;selector.value=id;live.setWorld(id)
  const w=worlds[id]
  color.set(w.tint);ring.material.color.copy(color);current.material.color.copy(color)
  el('story').textContent=key==='iceSea'?cfg.subtitle:w.effect+(id==='cave'?'。拖动回声源，也可在环境与刺激中移动凸岩。':'。拖动光标改变局部刺激，观察哪一侧先响应。')
  document.body.style.setProperty('--glow',w.bg)
  el('worldDial').querySelector('span').textContent='模拟'+w.label
  dial.ariaLabel='模拟'+w.label;moved.ariaLabel='移动'+({cave:'回声源',iceSea:'水流源',orbit:'浮标',gale:'风源',terminator:'热锋'})[id]
  if(el('in-rock'))el('in-rock').parentElement.hidden=id!=='cave'
  landscapeFor()
 }
 function tweak(k,v){live.send(k,v);live.setWorld(id)}
 selector.onchange=()=>{switchField(selector.value);tweak('strength',.82)}
 switchField(id)
 dial.oninput=()=>tweak('pressure',+dial.value/1000)
 const overlay=()=>{stage.visible=visible;moved.hidden=!visible;el('showField').textContent=visible?'回展台':'显示场景'}
 el('showField').onclick=()=>{visible=!visible;overlay()}
 const leaves=m.graph.nodes.map(n=>[root.getObjectByName('veil_'+n.id),root.getObjectByName('lamina_'+n.id)])
 function peel(n){
  layer=n
  for(const [leaf,inner] of leaves){
   leaf.visible=layer!==2
   for(const child of leaf.children[0].children)child.visible=layer===0||child===inner
  }
  el('peel').textContent=['剥离外壳','移开内膜','恢复外壳'][layer]
 }
 el('peel').onclick=()=>{play(false);peel((layer+1)%3)}
 el('resetField').onclick=()=>{live.reset();switchField(m.world.id);visible=true;overlay();peel(0)}
 el('reset').addEventListener('click',()=>{switchField(m.world.id);visible=true;overlay();peel(0)})
 function setPos(e){
  const r=canvas.getBoundingClientRect(),ray=new T.Raycaster()
  ray.setFromCamera({x:(e.clientX-r.left)/r.width*2-1,y:1-(e.clientY-r.top)/r.height*2},cam)
  const p=ray.ray.intersectPlane(new T.Plane(new V(0,0,1),-.22),new V())
  if(!p)return
  tweak('sourceX',p.x/5.2+.5);tweak('sourceY',p.y/5.2+.5)
 }
 moved.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return
  drag={id:e.pointerId,s:live.snapshot(),playing:read().playing};moved.setPointerCapture(e.pointerId);play(false)
 }
 moved.onpointermove=e=>{if(e.pointerId===drag?.id)setPos(e)}
 function end(cancel){
  if(!drag)return
  const d=drag;drag=null
  if(moved.hasPointerCapture(d.id))moved.releasePointerCapture(d.id)
  if(cancel){live.restore(d.s);play(d.playing)}
 }
 moved.onpointerup=()=>end(false);moved.onpointercancel=moved.onlostpointercapture=()=>end(true)
 window.addEventListener('blur',()=>end(true))
 window.addEventListener('keydown',e=>{if(drag&&e.key==='Escape'){e.stopImmediatePropagation();end(true)}},true)
 moved.onkeydown=e=>{
  if(!e.key.startsWith('Arrow'))return
  const k=['ArrowLeft','ArrowRight'].includes(e.key)?'sourceX':'sourceY'
  tweak(k,live.value(k)+(['ArrowRight','ArrowUp'].includes(e.key)?1:-1)*(e.shiftKey?.1:.02))
  e.preventDefault()
 }
 function mark(){
  const input=structuredClone(live.current())
  return {schema:'genovate.bookmark/1',seed:cfg.seed,node:cfg.lineage?.current??0,clip:read().a.clip,time:read().t,
   world:id,input,events:live.snapshot().take?.events,observation:{layer,camera:cam.position.toArray(),target:orbit.target.toArray(),visible,part:grips?.selected?.part},
   silhouette:{contraction:input.outer??input.pressure},order:m.graph.nodes.map(n=>n.id)}
 }
 function recall(b){
  play(false);seekTime(b.time);live.reset();switchField(b.world)
  live.restore({...live.snapshot(),state:structuredClone(b.input),accumulator:0})
  const o=b.observation;visible=o.visible;overlay();peel(o.layer);grips?.choose(o.part)
  cam.position.fromArray(o.camera);orbit.target.fromArray(o.target);orbit.update()
 }
 if(__COLONY__&&shell)lineage({cfg,m,host,cam,shell,mark,recall,read,play,visit:key=>{switchField(key);tweak('strength',.88)}})
 else el('keepForm').hidden=true
 function update(dt,inside,camera){
  host.hidden=inside
  moved.hidden=inside||!visible
  stage.visible=visible&&!inside
  const replay=read().a.clip==='Gesture'
  for(const node of [dial,selector,el('keepForm')])node.disabled=replay
  if(inside||replay){moved.hidden=true;return}
  if(!document.hidden)now+=dt
  const state=live.current(),world=movingSource(state,m.world)
  if(id!==state.world&&state.world)switchField(state.world)
  dial.value=Math.round(state.pressure*1000)
  el('worldDial').querySelector('output').textContent=Math.round(state.pressure*100)+'%'
  const signals=tidePose(m,{...state,world:id},()=>{})
  const lead=signals.reduce((a,b)=>b.energy>a.energy?b:a)
  const fired=signals.filter(x=>x.impulse>.03)
  if(fired.length){note.textContent='触碰传递到 '+fired.map(x=>signals.indexOf(x)+1).join('、')+' 号';last=now+1}
  else if(!(last>now))note.textContent='模拟'+worlds[id].label+' · '+(lead.energy>.0001?(signals.indexOf(lead)+1)+' 号感受最强':'局部刺激在范围外')
  if(!visible)return
  if(id==='cave')obstacle.position.x=world.rock
  source.position.fromArray(world.position);source.quaternion.copy(camera.quaternion)
  const p=source.position.clone().project(camera)
  moved.hidden=Math.abs(p.x)>.96||Math.abs(p.y)>.96||Math.abs(p.z)>1
  moved.style.left=innerWidth*(p.x+1)/2+'px';moved.style.top=innerHeight*(1-p.y)/2+'px'
  if(reduced)dt=0
  for(let i=0;i<pos.length;i+=3){
   const x=pos[i],y=pos[i+1],z=pos[i+2]
   const {flow,energy}=sampleWorld(world,[x,y,z])
   const radius=Math.hypot(x,y),deflect=Math.max(0,1-Math.abs(radius-1.22)*3)
   pos[i]+=dt*(flow[0]*2.5-.19*y*deflect+(id==='gale'?.29:.017))
   pos[i+1]+=dt*(flow[1]*2.5+.19*x*deflect+.062)
   pos[i+2]+=dt*(.22*energy+.07*deflect)
   if(Math.abs(pos[i])>3.6||Math.abs(pos[i+1])>2.85||pos[i+2]>1.75){
    pos[i]=base[i];pos[i+1]=base[i+1];pos[i+2]=base[i+2]
   }
  }
  geo.attributes.position.needsUpdate=true
 }
 return {update,switchField,peel,get layer(){return layer}}
}
