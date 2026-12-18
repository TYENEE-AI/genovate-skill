import {Vector3,Matrix4} from 'three'
import {pathOf} from '../vendor/anatomy/projection.mjs'
import {distances} from '../shared/organism.mjs'
import {movingSource,worlds} from '../shared/world.mjs'
const el=id=>document.getElementById(id)
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const V=Vector3
export function installPlate({cfg,root,read,grips,live,renderer,scene,camera,world,lab}){
 if(!cfg.behavior?.drive||!grips)return
 const rig=cfg.behavior.drive
 const ui=document.createElement('div')
 ui.innerHTML=`<button id="why" aria-pressed="false">为什么动</button><button id="relative" hidden>世界轨迹</button>
 <button id="plate">现态图 ↓</button><button id="plainPlate">无标注 ↓</button><output id="cause"></output>`
 el('environment').append(ui)
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
 svg.id='responsePath';document.body.append(svg)
 let active=false,relative=false
 el('why').onclick=()=>{active=!active;el('why').setAttribute('aria-pressed',active);el('relative').hidden=!active}
 el('relative').onclick=()=>{relative=!relative;el('relative').textContent=relative?'主体轨迹':'世界轨迹'}
 function describe(){
  const h=grips.selected
  if(!h)return
  const o=h.obj,cam=camera(),s=live.current(),m=rig.mechanisms.find(x=>x.type==='mantle'||x.input===h.input||x.slider===h.input)??rig.mechanisms[0]
  const project=v=>{const p=v.clone().project(cam);return [innerWidth*(1+p.x)/2,innerHeight*(1-p.y)/2]}
  const point=o.localToWorld(new V(...h.at)),target=project(point)
  const at=id=>root.getObjectByName(id).getWorldPosition(new V())
  let path=[point],caption=h.label,output
  if(m.type==='mantle'){
   const g=m.graph,start=s.origin??h.stimulus,dist=distances(g,start)
   const next=g.edges.find(([p,q])=>p===start&&dist[q]===1)?.[1]
   const number=id=>g.nodes.findIndex(x=>x.id===id)+1
   caption=worlds[s.world??m.world.id].label+' '+Math.round(s.pressure*100)+'% · '+(s.origin?'触碰 '+number(start)+' 号':'局部场源')
   path=[s.origin?at('organ_'+start):new V(...movingSource(s,m.world).position),point]
   if(next){
    path.push(at('organ_'+next))
    output='沿连接抵达 '+number(next)+' 号 · 设定延时 '+Math.round(m.lag*1000)+' ms'
   }else output='末端光囊 · 此处无下游'
  }else if(m.type==='slot'){
   caption=(h.input===m.slider?'反推主轴':'偏心带动滑架')+' · '+Math.round(s[m.input]*360)+'°'
   output='滑架 '+(100*s[m.slider]).toFixed(1)+'% · 两翼反向摆动'
   path=[at(h.input===m.slider?m.carriage:m.shaft),at(h.input===m.slider?m.shaft:m.carriage),at(m.levers[0].node)]
  }else{
   output=rig.inputs.filter(n=>Number.isFinite(s[n.id])).map(n=>n.label+' '+Math.round(s[n.id]*100)+'%').join(' · ')
   path=[at(o.name),point]
  }
  const trail=live.history.filter(x=>x[o.name]).map(x=>{
   const v=new V(...x[o.name])
   if(relative)v.applyMatrix4(new Matrix4().fromArray(x.$root)).applyMatrix4((root.getObjectByName(cfg.focusId)??root).matrixWorld)
   return project(v)
  })
  const coords=path.map(project)
  return {caption,output,trail,coords,target,part:h.part,tip:point.toArray(),input:s,view:cam.matrixWorld.toArray(),projection:cam.projectionMatrix.toArray(),clip:read().a.clip,time:read().t,seed:cfg.seed,version:cfg.lineage?.current??0,layer:world?.layer??0,relative}
 }
 function lines(a){
  const marks=[]
  if(a.trail.length>2){
   const [x0,y0]=a.trail[0]
   const peak=a.trail.reduce((b,p)=>Math.hypot(p[0]-x0,p[1]-y0)>Math.hypot(b[0]-x0,b[1]-y0)?p:b)
   marks.push([a.trail[0],'起'],[peak,'峰'])
  }
  return `<g fill="none" stroke-linejoin="round" stroke-width="2.4"><path d="${pathOf(a.trail)}" stroke="#36bfb2"/><path d="${pathOf(a.coords)}" stroke="#ee8740" stroke-dasharray="6 4"/><circle cx="${a.target[0]}" cy="${a.target[1]}" r="9" stroke="#ec7039"/></g>`+a.coords.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="4" fill="#ff9a55"/>`).join('')+marks.map(([[x,y],label],i)=>`<text x="${x+8}" y="${y+(i?-9:15)}" stroke="#fff" stroke-width="3" paint-order="stroke" fill="#164557" font-size="13">${label}</text>`).join('')
 }
 function save(plain){
  const a=describe();if(!a)return
  const w=innerWidth,h=innerHeight,[x,y]=a.target,cam=camera()
  renderer.render(scene,cam)
  const data=renderer.domElement.toDataURL('image/png')
  const W=plain?w:w+370,H=plain?h:Math.max(540,h)
  const fill=cfg.stage==='atelier'?'#ebece8':'#102833'
  const text=(j,v,size=15)=>`<text x="${w+25}" y="${j}" font-size="${size}" fill="#203c42">${esc(v)}</text>`
  const body=`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="sans-serif">
   <metadata>${esc(JSON.stringify(a))}</metadata><defs><clipPath id="crop"><rect x="${w+25}" y="140" width="316" height="208" rx="10"/></clipPath></defs>
   <rect width="100%" height="100%" fill="#f8f7f2"/><g id="scene"><rect width="${w}" height="${h}" fill="${fill}"/><image href="${data}" width="${w}" height="${h}"/></g>`
  const labels=lines(a)+`<path d="${pathOf([a.target,[w-13,y],[w+22,244]])}" stroke="#e98640" fill="none"/><g clip-path="url(#crop)"><use href="#scene" transform="translate(${w+183} 244) scale(3) translate(${-x} ${-y})"/></g>`+
   text(46,cfg.title+'  /  '+a.part,22)+text(78,a.clip+'   '+a.time.toFixed(3)+' s   ·   #'+a.version+'   ·   剥层 '+a.layer)+text(114,'当前端点 ×3   /   '+a.tip.map(x=>x.toFixed(3)).join('   '))+
   text(388,a.caption)+text(418,a.output)+text(454,'橙色虚线为传递方向   ·   青线为'+(relative?'主体':'世界')+'轨迹',13)+text(485,'当前输入  →  联动  →  输出',13)
  const blob=new Blob([body,plain?'':labels,'</svg>'],{type:'image/svg+xml'})
  const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=plain?'plain.svg':'plate.svg';link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),1500)
 }
 el('plate').onclick=()=>save(false);el('plainPlate').onclick=()=>save(true)
 return ()=>{
  const on=active&&!lab.active&&read().a.clip!=='Gesture'
  svg.style.display=on?'block':'none'
  if(!on){el('cause').textContent='';return}
  const a=describe()
  if(!a)return
  svg.innerHTML=lines(a)
  el('cause').textContent=a.caption+' → '+a.output
 }
}
