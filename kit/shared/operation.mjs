// Object-space commands are the recording, SDK, hand and selection interchange.
const norm=u=>Math.min(1,Math.max(0,u))
export function positionAt(o,u){
 const d=o.range[0]+norm(u)*(o.range[1]-o.range[0])
 return o.center.map((x,i)=>x+d*o.dragAxis[i])
}
export function fraction(o,p){
 const d=o.dragAxis.reduce((v,a,i)=>v+(p[i]-o.center[i])*a,0)
 return norm((d-o.range[0])/(o.range[1]-o.range[0]))
}
export function primary(t){
 const a=t.interaction
 if(!a||t.branch?.role==='anchor'||a.binding==='joint')return
 const o=t.objects.find(x=>x.id===a.target&&x.dragAxis&&x.range[1]>x.range[0])
 if(o&&(a.binding==='task'||t.responses?.some(x=>x.object===o.id&&x.input===a.channel&&!x.other)))return o
}
export function bindOperation(t,demand){
 const a=t.interaction,o=primary(t)
 if(a?.binding==='task')demand(o,'主动作缺少可移动的目标')
 if(!o)return
 a.binding='task'
 const ports=[...new Set((t.responses??[]).map(x=>x.object))]
 // Older polar stages described independent axes without a gesture authoring field.
 if(!a.contour&&a.gesture==='probe'&&t.presentation?.gauge==='halo'&&ports.length>=6&&ports[0]===o.id&&ports.every(k=>t.objects.some(x=>x.id===k&&x.dragAxis)))a.contour=ports
 if(a.contour){
  demand(Array.isArray(a.contour)&&a.contour.length>=3&&a.contour.length<=16&&new Set(a.contour).size===a.contour.length&&a.contour[0]===o.id&&a.contour.every(k=>ports.includes(k)&&t.objects.some(x=>x.id===k&&x.dragAxis&&x.range[1]>x.range[0])),'轮廓采样点须从主动作开始，绑定不同响应对象')
  if(t.presentation?.guide)t.presentation.guide.gesture=a.drawHint??'在光环内画一个闭合轮廓'
 }
}
export function command(o,u,tick=0){
 return {op:'move',object:o.id,position:positionAt(o,u),tick}
}
// A recorded manipulation always takes precedence over the short authoring probe.
// This copy is for trials only. Never start a saved child midway through a probe.
export function testInput(t,scene={}){
 const o=primary(t)
 if(!o)return scene
 const events=(scene.events??[]).flatMap(e=>{
  if(e.op==='set'&&e.channel===t.interaction.channel&&Number.isFinite(e.u))return [command(o,e.u,e.tick)]
  return [e]
 })
 if(events.some(e=>e.op==='move')||scene.objects?.[o.id]&&fraction(o,scene.objects[o.id])>.001||scene.locks?.[t.interaction.channel]!=null||scene.probe===false)return {...scene,events}
 const ports=t.interaction.contour??[o.id]
 const test=ports.map((id,i)=>command(t.objects.find(x=>x.id===id),ports.length===1?1:.73+.23*Math.cos(4*Math.PI*i/ports.length),12))
 return {...scene,events:test,ticks:scene.ticks??160}
}
export function sampleOutline(path,count){
 if(path.length<7)return
 const low=[0,1].map(i=>Math.min(...path.map(p=>p[i]))),high=[0,1].map(i=>Math.max(...path.map(p=>p[i])))
 const [w,h]=high.map((x,i)=>x-low[i])
 if(Math.min(w,h)<.15||Math.hypot(...path[0].map((x,i)=>x-path.at(-1)[i]))>Math.max(.12,.32*Math.min(w,h)))return
 const pts=path.map(([x,y])=>[x-(low[0]+high[0])/2,(low[1]+high[1])/2-y])
 return Array.from({length:count},(_,i)=>{
  const a=i*2*Math.PI/count,u=Math.cos(a),v=Math.sin(a)
  let d=0
  for(let j=0;j<pts.length;j++){
   const [x,y]=pts[j],[b,c]=pts[(j+1)%pts.length],l=x*v-y*u,r=b*v-c*u
   if(l*r>0||Math.abs(l-r)<1e-6)continue
   const f=l/(l-r)
   d=Math.max(d,(x+f*(b-x))*u+(y+f*(c-y))*v)
  }
  return norm((d-.025)/.43)
 })
}
