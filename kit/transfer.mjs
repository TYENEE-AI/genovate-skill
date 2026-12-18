import {isDeepStrictEqual as same} from 'node:util'
import {optional} from './artifact.mjs'
import {readEditGraph,mate} from './edit-graph.mjs'
import {applyEdit,protectedParts} from './variation.mjs'
import {flags} from './features.mjs'
import {requireThat as check} from './scene.mjs'
const match=(x,msg)=>check(x,'PORT_MISMATCH',msg)
const clamp=x=>Math.max(0,Math.min(1,x))
export function resampleEvents(values,n){
 match(values?.length&&values.every(Number.isFinite)&&Number.isInteger(n)&&n>0&&n<=512,'缺少有效的事件或接收者')
 const m=values.length
 return Array.from({length:n},(_,j)=>{
  const x=n===1?0:j*(m-1)/(n-1),a=Math.floor(x)
  return values[a]+(values[Math.min(m-1,a+1)]-values[a])*(x-a)
 })
}
export function signalEvents(clip,config,g){
 if(!config)return
 const n=g[config.count]??config.count
 match(Number.isInteger(n)&&n>0&&n<=512,'传播域数量无效')
 return Array.from({length:n},(_,j)=>{
  const track=config.tracks.map(name=>clip.tracks.find(t=>t.name===name.replace('{i}',j))).find(Boolean)
  match(track,'缺少动作轨道 '+j)
  const interp=track.createInterpolant(),index=config.component??0
  const values=Array.from({length:481},(_,i)=>interp.evaluate(clip.duration*i/480)[index]*(config.sign??1))
  const lo=Math.min(...values),hi=Math.max(...values)
  match(hi-lo>1e-5,'零振幅，无法借用传播节奏')
  const normalized=values.map(x=>config.receive&&Math.abs(lo)>Math.abs(hi)?(hi-x)/(hi-lo):(x-lo)/(hi-lo))
  if(config.cyclic){
   const peak=normalized.indexOf(1)/480
   return [peak-.25,peak,peak,peak+.25]
  }
  const at=(v,back=false)=>{
   const a=back?normalized.slice().reverse():normalized
   const k=a.findIndex(x=>x>=v)
   match(k>0,'缺失起动或恢复事件')
   const t=(k-1+(v-a[k-1])/(a[k]-a[k-1]))/480
   return back?1-t:t
  }
  return [at(.1),at(.9),at(.9,true),at(.1,true)]
 })
}
function normalize(v){
 const min=Math.min(...v),span=Math.max(...v)-min
 return v.map(x=>span>1e-6?(x-min)/span:0)
}
function error(a,b){return Math.max(...a.map((x,i)=>Math.abs(x-b[i])))}
function eventDistance(a,b){
 if(a.length!==b.length)return Infinity
 return Math.max(...a.map((row,j)=>error(row,b[j])))
}
export function verifySignal(proof,metrics){
 const v=metrics.signal
 match(v?.length===proof.target.length,'导出后接收者数量改变')
 const after=eventDistance(v,proof.target)
 check(after<=.035&&after+.005<proof.before,'MOTION_UNREACHABLE','导出事件没有达到指定节律，请保留原稿并调整接收时间窗。')
 return after
}
function transferSignal(p,b,base,view,g,op){
 const cfg=p.config.signal,rows=view.metrics.signal
 match(rows?.length&&cfg?.receive&&base.metrics.signal,'缺少传播接口或受体不允许改写')
 const n=base.metrics.signal.length
 match(rows.length>1||op.synchronous||n===1,'单点波形需指定同步广播')
 const [offset,window]=cfg.receive
 match(window>0&&offset>=0,'接收时间窗无效')
 const starts=rows.map(a=>a[0])
 // Preserve spatial order, including negative slopes and simultaneous groups.
 const order=resampleEvents(normalize(starts),n)
 const span=rows.map(a=>a[3]-a[0])
 const widths=resampleEvents(span,n)
 if(cfg.delaySeconds){
  const secs=resampleEvents(starts.map(x=>(x-Math.min(...starts))*view.metrics.duration),n)
  const hi=Math.max(...secs)
  match(hi>0&&hi<=window,'传播超出机构延迟范围')
  const previous=g.signalDelays??Array.from({length:n},(_,i)=>offset+i*g.delay)
  g.signalDelays=secs.map(t=>offset+t)
  const target=base.metrics.signal.map((r,i)=>r.map(t=>t+(g.signalDelays[i]-previous[i])/base.metrics.duration))
  const before=eventDistance(base.metrics.signal,target)
  check(before>.005,'NO_VARIATION','节律已相同。')
  return {source:rows,target,before,order}
 }
 const envelope=order.map((x,j)=>{
  const w=widths[j],a=offset+x*window
  const rise=resampleEvents(rows.map(r=>r[1]-r[0]),n)[j]
  const fall=resampleEvents(rows.map(r=>r[3]-r[2]),n)[j]
  match(w>0&&rise>0&&fall>0,'丢失波峰或恢复段')
  const support=(rise+fall)/.506727
  const fullWidth=support+Math.max(0,w-rise-fall-.246636*support)
  const scale=Math.min(1,(1-offset-window-.008)/fullWidth)
  match(scale>.25,'时间窗过短，无法保留必要事件')
  const up=rise*scale/.506727,down=fall*scale/.506727
  const hold=Math.max(0,(w-rise-fall)*scale-.246636*(up+down))
  return [a,a+up,a+up+hold,a+up+hold+down]
 })
 match(envelope.every(x=>x[3]<=1),'接收窗口越界')
 g.eventEnvelope=envelope
 const target=envelope.map(([a,b,c,d])=>[a+.246636*(b-a),b-.246636*(b-a),c+.246636*(d-c),d-.246636*(d-c)])
 const before=eventDistance(base.metrics.signal,target)
 check(before>.005,'NO_VARIATION','节律已相同。')
 return {source:rows,target,before,order}
}
function transferSurface(p,b,g,op){
 if(!op.sourceRole&&b.config.offerPattern&&p.config.acceptPatterns?.includes(b.config.offerPattern)){
  g.uvPattern=b.config.offerPattern
  return {from:b.config.fabric,to:p.config.fabric,fields:['uvPattern'],recipe:g.uvPattern}
 }
 const target=optional(p.source,'appearance'),source=optional(b.source,'appearance')
 const from=op.sourceRole??source?.offer,to=op.targetRole??target?.receive
 match(from&&to&&Object.hasOwn(source?.roles??{},from)&&Object.hasOwn(target?.roles??{},to),'没有共同区域，请指定供体与受体的材料角色。')
 const recipe={...source.roles[from]},protectedSource=new Set(source.inherit?.protected)
 for(const [k,value] of Object.entries({...source.palettes?.[b.genome[source.trait??'palette']]?.roles?.[from],...b.genome.surfaceOverrides?.[from]})){
  if(!protectedSource.has(from)&&!protectedSource.has(from+'.'+k))recipe[k]=value
 }
 const lock=new Set(target.inherit?.protected)
 const fields=op.fields??['pattern','angle','frequency','amount','roughness','metalness','base']
 const patch={}
 for(const field of fields){
  match(['pattern','angle','frequency','amount','roughness','metalness','base','relief'].includes(field),'未知的材料分量')
  check(!lock.has(to)&&!lock.has(to+'.'+field),'LOCK_CONFLICT','该颜色或材料区域已受保护 '+to)
  if(recipe[field]!=null)patch[field]=recipe[field]
 }
 match(Object.keys(patch).length,'供体无对应的源配方，需要用户同意后另作近似设计')
 g.surfaceOverrides??={}
 g.surfaceOverrides[to]={...g.surfaceOverrides[to],...patch}
 return {from,to,fields:Object.keys(patch)}
}
function transferModule(p,b,g,op){
 const a=readEditGraph(p.source,g),donor=readEditGraph(b.source,b.genome)
 match(a&&donor,'需要两份带有真实端口的源工程')
 const targets=a.instances.filter(x=>!op.receiver||x.id===op.receiver||x.port.pair===op.receiver)
 match(targets.length,'受体没有这个端口')
 const maps=[],done=new Set()
 for(const t of targets){
  const am=a.spec.modules.find(x=>x.rootPart===t.id),src=donor.instances.find(x=>x.id===(op.map?.[t.id]??t.id))??(!op.map?.[t.id]&&donor.instances.filter(x=>x.typeSpec.role===t.typeSpec.role).length===1?donor.instances.find(x=>x.typeSpec.role===t.typeSpec.role):undefined)
  const bm=donor.spec.modules.find(x=>x.rootPart===src?.id)
  match(am&&bm&&am.role===bm.role&&am.builder===bm.builder&&src.typeSpec.driver===t.typeSpec.driver,'功能、构造器或驱动不匹配 '+t.id)
  const h=am.ports.find(x=>x.slot===t.slot),s=bm.ports.find(x=>x.slot===src.slot)
  match(h&&s&&Object.hasOwn(a.modules.types,src.type),'受体未注册对应的本地构造器')
  const transform=mate(h,s,{receiverUnit:a.spec.metersPerUnit,donorUnit:donor.spec.metersPerUnit,diameter:src.typeSpec.size})
  const adapted=a.modules.types[src.type]
  match(adapted.connector===h.type&&adapted.driver===src.typeSpec.driver,'驱动不同，需重新设计连接件')
  maps.push({from:src.id,to:t.id,type:src.type,transform})
  if(done.has(t.slot))continue
  if(t.type!==src.type){
   const change=applyEdit(a.modules,g,{schema:'genovate.edit/1',source:t.id,operation:'replace',type:src.type},protectedParts(p.source))
   Object.assign(g,change.genome)
  }
  done.add(t.slot);done.add(t.port.pair)
 }
 const final=g.moduleGraph??a.modules.initial
 match(maps.every(m=>final.some(x=>x.id===m.to&&x.type===m.type)),'镜像配对不一致')
 return maps
}
export function transfer(p,b,base,view,g,op,proof){
 check(flags().breed10,'FEATURE_DISABLED','跨工程借用已关闭')
 if(op.from==='moduleGraph'){
  proof.modules=transferModule(p,b,g,op)
  return '借入 '+proof.modules.map(x=>x.type).join(' / ')+' 机构'
 }
 if(op.from==='surface'){
  proof.surface=transferSurface(p,b,g,op)
  return '迁移局部材料 · '+proof.surface.to
 }
 match(op.from==='motion.frontPhase','未注册的行为类型')
 proof.signal=transferSignal(p,b,base,view,g,op)
 return proof.signal.source.length+' 个事件 → '+proof.signal.target.length+' 个接收端'
}
