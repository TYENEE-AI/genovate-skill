// Candidate coordinates are screen-space centres. A captured tag retains its
// offset relative to the dragged object, even when the other labels move.
export function layoutTargets(items,project,enabled,drag,priority){
 const reserved=[]
 for(const el of document.querySelectorAll('header,#intro,#taskTools,#takeBar,#taskMenu,#taskHint,.fieldMetric,.fieldInput,#handle,#surfaceGrip,.fieldReading')){
  if(el.hidden||!el.offsetWidth)continue
  const r=el.getBoundingClientRect()
  reserved.push([r.left,r.top,r.right,r.bottom])
 }
 const rank=x=>x===drag?.item?0:x.tag===document.activeElement?1:x.o.id===priority?2:3
 const fits=([x,y,r,b])=>x>=5&&y>=8&&r<=innerWidth-5&&b<=innerHeight-8&&!reserved.some(([l,t,w,h])=>x<w+5&&r>l-5&&y<h+5&&b>t-5)
 for(const item of items.slice().sort((a,b)=>rank(a)-rank(b))){
  const {tag,o}=item,p=project(item)
  const outside=!p||p.x<0||p.x>innerWidth||p.y<0||p.y>innerHeight
  tag.hidden=!enabled||!p
  if(item.leader)item.leader.hidden=true
  if(tag.hidden)continue
  const behind=!!p.behind&&item!==drag?.item
  tag.classList.toggle('outside',outside)
  tag.classList.toggle('behind',behind)
  tag.title=outside?'移回画面':behind?'目标在背面，点此转到正面':''
  tag.classList.remove('stowed')
  const w=Math.max(44,tag.offsetWidth),h=Math.max(44,tag.offsetHeight)
  const x=Math.max(w/2+6,Math.min(innerWidth-w/2-6,p.x)),y=Math.max(h/2+6,Math.min(innerHeight-h/2-6,p.y))
  const [dx,dy]=o.tagOffset??[0,o.shape==='desk'?43:0]
  const candidates=[[dx,dy],[dx,dy-h-7],[dx,dy+h+7],[dx+w+9,dy],[dx-w-9,dy],[0,-2*h-10],[0,2*h+10]]
  const edge=innerWidth/2>x?w/2+12:innerWidth-w/2-12
  if(behind||outside)candidates.length=0
  for(const d of [0,-1,1,-2,2,3,-3])candidates.push([edge-x,d*(h+8)])
  if(item.offset&&drag)candidates.unshift(item.offset)
  let placed=false
  for(const [u,v] of candidates){
   const r=[x+u-w/2,y+v-h/2,x+u+w/2,y+v+h/2]
   if(!fits(r))continue
   tag.style.left=x+u+'px';tag.style.top=y+v+'px'
   const dist=Math.hypot(u,v)
   if(!outside&&!behind&&dist>h*.7){
    const l=item.leader??=document.body.appendChild(document.createElement('i'))
    l.className='targetLead';l.hidden=false
    l.style.cssText=`left:`+' '+x+'px;top:'+y+'px;width:'+dist+'px;transform:rotate('+Math.atan2(v,u)+'rad)'
   }
   item.offset=[u,v];reserved.push(r);placed=true;break
  }
  if(placed)continue
  // Still reachable from the keyboard; focus promotes it to the first free slot.
  if(tag===document.activeElement||item===drag?.item){
   tag.style.left=innerWidth/2+'px';tag.style.top=innerHeight/2+'px'
  }else tag.classList.add('stowed')
 }
}
