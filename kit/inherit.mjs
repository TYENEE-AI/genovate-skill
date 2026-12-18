import {requireThat as check} from './scene.mjs'

// Resample on module rank, not elapsed time. Repeated times mean simultaneous starts.
export function retime(times,n,span) {
 check(Number.isInteger(n)&&n>0&&times.length>0&&times.every(Number.isFinite)&&Number.isFinite(span)&&span>=0,'LOCK_CONFLICT','时序、模块数或跨度无效。')
 const first=times[0],width=times.at(-1)-first
 check(times.every((v,i)=>!i||v>=times[i-1]),'LOCK_CONFLICT','反向或多峰时序需要指定映射，保留原稿。')
 if(n===1||!width)return Array(n).fill(first)
 return Array.from({length:n},(_,i)=>{
   const at=i*(times.length-1)/(n-1),j=Math.floor(at)
   return first+(times[j]-first+((times[j+1]??times[j])-times[j])*(at-j))*span/width
 })
}
export function repair(p,r,g,keys,frozen,repairs){
 const old=p.genome,cfg=p.config.relay
 const set=(key,to,why,detail={})=>{
   if(JSON.stringify(g[key])===JSON.stringify(to))return
   check(!frozen.has(key),'LOCK_CONFLICT','需要同步改变已锁定的 '+key)
   repairs.push({key,from:g[key]??null,to,why,...detail});g[key]=to
 }
 if(cfg&&g.count&&g.lag&&(old.count!==g.count||old.lag!==g.lag)){
   const moved=old.count!==g.count,can=keys.includes('lag')&&!frozen.has('lag')
   const [lo,hi]=r.ranges?.lag??[p.config.traits.lag.min,p.config.traits.lag.max]
   const span=old.lag*(old.count-1),m=g.count-1
   if(moved&&can&&m){
     const next=Math.min(hi,Math.max(lo,span/m))
     set('lag',next,'按新瓣数保持接力总时长',{before:Math.abs(g.lag*m-span),after:Math.abs(next*m-span)})
   }
   if(g.lag*m>cfg.window+1e-8){
     const next=Math.floor(1000*cfg.window/m)/1000
     check(can&&next>=lo,'LOCK_CONFLICT','锁定节奏超出开启时间窗。')
     set('lag',next,'让最后一片在停顿前打开')
   }
   if(old.starts?.length){
     check(!moved||can,'LOCK_CONFLICT','改变瓣数需要允许重排传播间隔。')
     const range=old.starts.at(-1)-old.starts[0]
     const next=retime(old.starts,g.count,range*g.lag*m/(span||1))
     check(next.at(-1)<=cfg.window+1e-6,'LOCK_CONFLICT','继承时序超出开启时间窗。')
     set('starts',next,'按模块位置保留继承的相对节奏')
     if(cfg.independentReturn){
       const back=old.returns??Array.from({length:old.count},(_,i)=>i*old.lag+(i===2?Math.min(.11,old.lag*.36):0))
       set('returns',retime(back,g.count,back.at(-1)-back[0]),'保留回收动作的时间分布')
     }
   }
 }
 return g
}
export function eventProof(g,metrics,origin){
 if(!g.starts?.length||!origin?.length||!metrics.relayTimes.length)return
 const src=origin,actual=metrics.relayTimes
 if(src.length<2||src.at(-1)===src[0]||actual.length<2)return
 const target=retime(src,actual.length,1).map(t=>t-src[0])
 const span=actual.at(-1)-actual[0]
 check(span>0&&actual.every((x,i)=>!i||x>=actual[i-1]),'MOTION_UNREACHABLE','实测事件顺序改变。')
 const residual=target.map((v,i)=>v*span-(actual[i]-actual[0]))
 return {target,actual,span,residual,maxError:Math.max(...residual.map(Math.abs))/span}
}
export function verifyEvents(proof,m){
 const measured=eventProof({starts:[1]},m,proof.target)
 check(measured&&measured.maxError<=.035&&Math.abs(measured.span-proof.span)<.015,'MOTION_UNREACHABLE','导出后继承时序与选择不一致。')
 return measured.maxError
}
