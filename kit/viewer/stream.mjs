// An explicit stroke surface leaves orbiting and two-finger zoom on the model.
export function stream(live,read,play,reduced){
 const field=document.createElement('button')
 field.id='stream';field.ariaLabel='划动水流，方向键可微调';field.setAttribute('role','slider')
 field.innerHTML='<span></span><b></b>'
 document.body.append(field)
 let drag,offset=0
 field.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return
  drag={x:e.clientX,id:e.pointerId,playing:read().playing,s:live.snapshot()}
  field.setPointerCapture(e.pointerId);play(false)
 }
 field.onpointermove=e=>{
  if(e.pointerId===drag?.id)live.send('flow',.5+(e.clientX-drag.x)/146)
 }
 function end(cancel){
  if(!drag)return
  const d=drag;drag=null
  if(field.hasPointerCapture(d.id))field.releasePointerCapture(d.id)
  if(cancel){live.restore(d.s);play(d.playing)}
 }
 window.addEventListener('keydown',e=>{if(drag&&e.key==='Escape'){e.stopImmediatePropagation();end(true)}},true)
 field.onpointerup=()=>end(false);field.onpointercancel=field.onlostpointercapture=()=>end(true)
 window.addEventListener('blur',()=>end(true))
 field.onkeydown=e=>{
  if(e.key.startsWith('Arrow')){
   e.preventDefault();live.send('flow',live.value('flow')+(['ArrowRight','ArrowUp'].includes(e.key)?.06:-.06))
  }
 }
 return (dt,inside)=>{
  field.hidden=inside||read().a.clip==='Gesture'
  if(field.hidden)return
  const v=live.value('flow')*2-1
  field.setAttribute('aria-valuenow',Math.round(50+50*v))
  field.lastChild.textContent=Math.abs(v)<.02?'左右划动水流':(v<0?'← 来流 ':'来流 → ')+Math.round(100*Math.abs(v))+'%'
  if(!reduced)offset=(offset+dt*85*v)%30
  field.firstChild.style.backgroundPositionX=offset+'px'
 }
}
