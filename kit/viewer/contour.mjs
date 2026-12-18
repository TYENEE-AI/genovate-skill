import {sampleOutline,fraction} from '../shared/operation.mjs'
// Store the ordered controls in sceneTask. The drawing is an input surface, never a script in a project.
export function contour({t,state,apply,say,active}){
 const ids=t.interaction?.contour
 if(!ids)return
 const ports=ids.map(id=>t.objects.find(o=>o.id===id))
 const frame=document.createElement('div'),paper=document.createElement('canvas'),toggle=document.createElement('button')
 frame.id='outlineField';paper.id='paper';paper.width=paper.height=640;paper.tabIndex=0;paper.setAttribute('role','group')
 paper.setAttribute('aria-label','画闭合轮廓，左右选择方向，上下调整长短，回车展开，Home 收回')
 toggle.textContent='转动视角';toggle.type='button'
 frame.append(paper,toggle);document.body.append(frame)
 const ctx=paper.getContext('2d')
 let id=null,path=[],slot=0,free=false,last=''
 const values=()=>ports.map(o=>fraction(o,state().objects[o.id]))
 function draw(){
  ctx.clearRect(0,0,640,640)
  ctx.strokeStyle=getComputedStyle(document.body).getPropertyValue('--pulse')||'#99dbd9'
  ctx.lineWidth=4;ctx.lineJoin='round'
  ctx.beginPath()
  for(const [x,y] of path)ctx.lineTo(x*640,y*640)
  ctx.stroke()
  values().forEach((u,i)=>{
   const a=2*Math.PI*i/ports.length
   ctx.save();ctx.translate(320,320);ctx.rotate(-a)
   ctx.beginPath();ctx.lineWidth=slot===i?6:2
   ctx.moveTo(298-u*25,0);ctx.lineTo(312,0);ctx.stroke();ctx.restore()
  })
 }
 function cancel(){
  const prev=id;id=null;path=[]
  if(prev!=null&&paper.hasPointerCapture(prev))paper.releasePointerCapture(prev)
  draw()
 }
 toggle.onclick=()=>{cancel();free=!free;paper.hidden=free;toggle.textContent=free?'画轮廓':'转动视角'}
 function add(e){
  const b=paper.getBoundingClientRect(),x=(e.clientX-b.left)/b.width,y=(e.clientY-b.top)/b.height
  if(path.length>1024)path=path.filter((_,i)=>!(i%2))
  path.push([x,y]);draw()
 }
 function commit(a){
  const r=apply(a.map((v,i)=>[ports[i].id,v]))
  say(r.ok?(a.some(x=>x>.02)?'已记录轮廓 · 可再画一次':'轮廓已收起'):r.reason)
  draw()
 }
 paper.onpointerdown=e=>{
  if(!active()||id!==null||!e.isPrimary||e.button!==0)return
  e.preventDefault();id=e.pointerId;paper.setPointerCapture(id);paper.focus({preventScroll:true});path=[];add(e)
 }
 paper.onpointermove=e=>{if(e.pointerId===id)add(e)}
 paper.onpointerup=e=>{
  if(e.pointerId!==id)return
  add(e);const a=sampleOutline(path,ports.length)
  cancel()
  if(!a)return say('请画大一些，回到起点闭合')
  commit(a)
 }
 paper.onpointercancel=paper.onlostpointercapture=e=>{if(e.pointerId===id)cancel()}
 window.addEventListener('blur',cancel)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel()})
 paper.onkeydown=e=>{
  if(!active()||!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Enter','Home','End'].includes(e.key))return
  e.preventDefault();e.stopPropagation()
  if(id!==null)return
  const a=values()
  if(e.key==='ArrowLeft'||e.key==='ArrowRight')slot=(slot+(e.key==='ArrowLeft'?-1:1)+ports.length)%ports.length
  else{
   if(e.key==='Home'||e.key==='End'||e.key==='Enter')a.fill(e.key==='Home'?0:1)
   else a[slot]=Math.max(0,Math.min(1,a[slot]+(e.key==='ArrowDown'?-.08:.08)))
   commit(a)
  }
  say('方向 '+(slot+1)+' · '+Math.round(a[slot]*100)+'%');draw()
 }
 return {cancel,get dragging(){return id!==null},paint(hidden){
  frame.hidden=hidden
  if(hidden&&id!==null)cancel()
  if(!hidden&&id===null){
   const sig=values().map(x=>Math.round(x*100)).join(',')
   if(last!==sig){last=sig;draw()}
  }
 }}
}
