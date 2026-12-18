import * as T from 'three'
import {phrase,sheet} from './shape.mjs'
import {surface} from './texture.mjs'
const {sin,cos,PI,exp}=Math
function valid(b,msg){if(!b)throw Object.assign(Error(msg),{code:'LAYER_INVALID',exit:4})}
// A circular impulse response gives the same value and velocity on both sides of a loop.
export function score(duration,points){
 valid(Number.isFinite(duration)&&duration>0&&points.length>1&&points[0][0]===0&&points.at(-1)[0]===duration&&points[0][1]===points.at(-1)[1]&&points.every(a=>a.every(Number.isFinite)),'主节拍需要闭环并覆盖片长')
 const cycle=t=>((t%duration)+duration)%duration,curve=phrase(...points),main=t=>curve(cycle(t))
 function layer({source=main,delay=0,gain=1,bias=0,anticipation=0,lead=.18,inertia=0,damping=.68,counter,compensation=1}={}){
   valid([delay,gain,bias,anticipation,lead,inertia,damping,compensation].every(Number.isFinite)&&lead>=0&&inertia>=0&&inertia<=duration&&damping>0&&damping<1,'分层节拍参数无效')
   const tap=t=>{const v=source(cycle(t));return v+anticipation*(v-source(cycle(t+lead)))}
   const kernel=[]
   if(inertia){
     const w=PI/inertia,f=w*Math.sqrt(1-damping**2)
     for(let i=0;i<96;i++){const t=(i+.5)*8/(96*w*damping);kernel.push([t,exp(-damping*w*t)*sin(f*t)])}
   }else kernel.push([0,1])
   const norm=kernel.reduce((a,v)=>a+v[1],0)
   return t=>bias+gain*kernel.reduce((a,[dt,w])=>a+w*tap(t-delay-dt),0)/norm-(counter?compensation*counter(cycle(t)):0)
 }
 return {main,layer}
}
// Swept double-sided membrane. The two rails remain exact while arch, twist and pleats vary.
export function sail({left,right,bow=()=>0,twist=()=>0,up=[0,0,1],pleats=0,ripple=()=>0,cols=28,rows=48}){
 valid([cols,rows,pleats].every(Number.isInteger)&&cols>1&&rows>1&&cols*rows<=250000&&pleats>=0,'曲面采样无效')
 const V=T.Vector3
 const point=(u,v)=>{
   const a=new V(...left(v)),b=new V(...right(v)),axis=b.clone().sub(a)
   valid(axis.lengthSq()>1e-14,'两条边界重合，请保留有限尖端')
   axis.normalize()
   const n=new V(...up);n.addScaledVector(axis,-axis.dot(n))
   valid(n.lengthSq()>1e-12,'隆起方向与横截面平行')
   n.normalize().applyAxisAngle(axis,twist(v))
   return a.lerp(b,u).addScaledVector(n,sin(PI*u)*(bow(v)+ripple(v)*sin(2*PI*u*pleats))).toArray()
 }
 return {point,geometry:sheet(cols,rows,point)}
}
export function finish(name,{kind='nacre',base=[.058,.22,.31],accent=[.22,.69,.73],frequency=9,size=256,relief=1}={}){
 valid(['nacre','brushed','vein'].includes(kind)&&frequency>0&&frequency<=size/2&&[base,accent].every(a=>a.length===3&&a.every(Number.isFinite)),'表面参数无效')
 return surface(name,(u,v,seed)=>{
   const a=PI*2*u,b=PI*2*v,h=sin(31*a+79*b+seed)*sin(61*a-21*b)
   const vein=Math.abs(u-.5)
   const band=kind==='brushed'?sin(b*frequency+.18*sin(3*a)):kind==='vein'?cos(2*PI*frequency*(v-.4*vein-.08*vein**2)):sin(frequency*a+2*sin(b*2)+sin(3*a+4*b))
   const ridge=kind==='vein'?Math.max(exp(-vein*76),Math.max(0,band)**12):(.5+.5*band)**3
   const w=kind==='brushed'?.17*ridge+.04*h:kind==='vein'?ridge:.44*ridge+.1*sin(3*a+4*b)+.13+.055*h
   const rgb=base.map((x,i)=>x+(accent[i]-x)*w)
   return [...rgb,.04*h+.2*ridge,(kind==='brushed'?.36:.29)+.07*h-.08*ridge,kind==='vein'?.09:kind==='brushed'?.8:.48,.92+.08*ridge]
 },{size,relief,wrapU:kind!=='vein',fallback:new T.Color().setRGB(...base,T.SRGBColorSpace).getHex()})
}
