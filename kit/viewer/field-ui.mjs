// Field instruments read the solver, and send the exact same move events as scene drags.
import {dial} from './field-dial.mjs'
import {Vector3} from 'three'
export function instruments({body,t,tools,draggable,checkpoint,dispatch,snapshot,restore,read,state,active,reduced,say,replay}){
 const doc=body.ownerDocument
 const kind=t.irradiance?'prism':t.medium==='vacuum'?'orbit':t.medium==='water'?(t.world==='cave'?'cave':'ice'):t.goal==='shade'?'solar':t.goal==='shelter'?'wind':'field'
 body.dataset.field=kind
 const style=t.presentation??{}
 const form=style.instrument??(style.readout==='fold'&&t.interaction?.feedback?.metric==='response'?'fulcrum':style.readout==='pulse'&&t.goal==='shade'?'occlusion':style.readout)
 if(['fulcrum','occlusion','load','travel','fold','pulse'].includes(form))body.dataset.instrument=form
 // Orthogonal art direction tokens. Arbitrary markup never crosses into this page.
 for(const [key,values] of Object.entries({titleAxis:['spine','rail','stamp','baseline'],gauge:['keel','seal','halo','axle'],controlEdge:['inset','port','rail','ledger']})){
  if(values.includes(style[key]))body.dataset[key]=style[key]
 }
 if(/^#[0-9a-f]{6}$/i.test(t.presentation?.accent))body.style.setProperty('--pulse',t.presentation.accent)
 const themes={prism:'SOLAR   /   CRYSTAL RANGE',orbit:'ORBITAL   /   DOCKING',ice:'SUBGLACIAL   /   TRANSIT',cave:'PELAGIC   /   CAVERN',solar:'LIGHT   /   EXPOSURE',wind:'AEOLIAN   /   LOAD',field:'FIELD   /   OBSERVATION'}
 const make=(tag,parent,cls,text)=>{
  const n=doc.createElement(tag);n.className=cls;if(text)n.textContent=text
  parent.append(n);return n
 }
 const key=make('div',body.querySelector('#intro'),'fieldKey',t.presentation?.eyebrow??themes[kind])
 key.parentNode.prepend(key)
 const metric=make('div',body,'fieldMetric')
 const draw=dial(metric,t,kind,form)
 const data=make('strong',metric,'fieldData')
 const caption=make('span',metric,'fieldCaption')
 const ticks=make('div',metric,'fieldTicks')
 const instrument=make('label',body,'fieldInput')
 const label=make('span',instrument,'fieldLabel')
 const number=make('span',instrument,'fieldValue')
 const slider=make('input',instrument,'fieldRange')
 slider.type='range';slider.min=0;slider.max=100;slider.step=1
 let peak=0
 let selected=draggable.find(x=>x.o.id===t.interaction?.target)?.o??draggable[0]?.o,busy=false,lastStatus
 function target(o){
  if(!o||busy)return
  selected=o;label.textContent=(o.label||o.id)+'位置'
  slider.setAttribute('aria-label',label.textContent);slider.id='fieldPosition'
 }
 target(selected)
 const again=make('button',tools,'fieldReplay','回看')
 again.type='button';again.hidden=true;again.onclick=replay
 let saved
 function begin(){
  if(!selected||busy||!active())return
  saved=snapshot();checkpoint();busy=true
  dispatch({op:'grab',object:selected.id})
 }
 function end(){
  if(!busy)return
  saved=null;busy=false;dispatch({op:'release',object:selected.id})
  if(!read().playing)say('已移动 · 播放后观察响应')
 }
 slider.oninput=()=>{
  begin();if(!busy)return
  const {center,range,dragAxis,id}=selected
  const u=range[0]+Number(slider.value)/100*(range[1]-range[0])
  dispatch({op:'move',object:id,position:center.map((a,i)=>a+u*dragAxis[i])})
  say('')
 }
 function cancel(){
  if(!busy)return
  busy=false;restore(saved);saved=null
 }
 slider.addEventListener('pointercancel',cancel)
 window.addEventListener('keydown',e=>{if(busy&&e.key==='Escape'){e.stopImmediatePropagation();cancel()}},true)
 slider.addEventListener('pointerdown',()=>{if(active())begin()})
 for(const type of ['change','blur','lostpointercapture'])slider.addEventListener(type,end)
 function paint(s,viewing,canReplay){
  instrument.hidden=viewing||!selected||!t.responds||!(selected.range[1]>selected.range[0])
  slider.disabled=instrument.hidden
  again.hidden=!canReplay||viewing
  if(!instrument.hidden){
   const {range,center,dragAxis,id}=selected
   const d=new Vector3(...s.objects[id]).sub(new Vector3(...center)).dot(new Vector3(...dragAxis))
   const u=Math.round(100*(d-range[0])/(range[1]-range[0]))
   if(!busy)slider.value=u
   if(number.textContent!==u+'%'){
    number.textContent=u+'%';slider.style.setProperty('--ratio',u+'%')
    slider.setAttribute('aria-valuetext','行程 '+u+'%')
   }
  }
  const r=s.result
  if(form==='load'&&s.loads?.length){
   const lean=s.loads.reduce((v,f,i)=>v+f*Math.sign(s.input.planted[i][0]),0)
   metric.style.setProperty('--bias',lean*35+'deg')
  }
  if(form==='fulcrum')metric.style.setProperty('--angle',(s.result.response??0)*-32+'deg')
  const fb=t.interaction?.feedback
  const [title,n]=fb&&Number.isFinite(r[fb.metric])?[fb.label??fb.metric,r[fb.metric]]:t.goal==='dock'?['对接距离',r.error]:
    t.goal==='passGap'?['展开宽度',r.width]:
    t.goal==='shade'?['直晒采样点',r.sun]:
    t.irradiance?['光敏载荷',r.load]:
    t.goal==='carry'?['支撑余量',r.margin]:
    t.goal==='shelter'?['相对负载',r.exposure]:
    ['迎风投影',r.area]
  metric.hidden=viewing||!Number.isFinite(n)
  if(!metric.hidden){
   draw?.(s)
   metric.style.setProperty('--stroke', Math.min(1,Math.max(0,s.result.response??0)))
   body.style.setProperty('--effort',String(Math.min(1,Math.abs(s.result.wake??s.result.trace??0))))
   peak=Math.max(peak,n)
   const max=t.goal==='shade'?s.samples.length:peak
   const level=max>0?n/max:0
   ticks.setAttribute('aria-label',t.goal==='shade'?'直晒点占比':'相对本次观测峰值 '+peak.toFixed(2))
   const text=t.goal==='shade'?n+' / '+max:n.toFixed(2)
   if(data.textContent!==text)data.textContent=text
   const label=t.irradiance&&!t.surfaces?.length?title+' · 估算':title
   if(caption.textContent!==label)caption.textContent=label
   ticks.style.setProperty('--ratio',Math.round(100*Math.max(0,Math.min(level||0,1)))+'%')
  }
  if(s.status!==lastStatus){
   body.dataset.response=s.status
   if(!draw&&!reduced&&lastStatus)body.querySelector('#taskResult').animate([{opacity:.35,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:240,easing:'ease-out'})
   lastStatus=s.status
  }
 }
 return {paint,target,end}
}

