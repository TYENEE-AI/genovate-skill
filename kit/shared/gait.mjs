// AnyMachine d7b9bbd spider_lib.walk_state and quadruped/gait stance anchoring.
// MIT, see THIRD_PARTY_NOTICES.md. Y-up, +Z travel, arbitrary contact frame.
export {bridge,response} from './dynamics.mjs'
import {contact} from './dynamics.mjs'
export const tau=2*Math.PI
export function step(cycle,{phase=0,duty=.62,stride=.75,height=.22}={}){
 if(!(duty>0&&duty<1&&height>=0))throw RangeError('支撑占比应在 0 和 1 之间，抬足高度应非负。')
 const x=cycle+phase,n=Math.floor(x),p=x-n,s=Math.max(0,(p-duty)/(1-duty))
 const swing=s-Math.sin(tau*s)/tau
 return {stance:p<duty,plant:n,travel:cycle*stride,z:stride*(duty/2-p+swing),lift:height*.5*(1-Math.cos(tau*s)),bob:Math.cos(2*tau*(cycle-duty/2))}
}
// Local +X down the limb, yaw around Y followed by local Z rotations.
export function limb([x,y,z],lengths,bend=1,limits){
 const r=contact([x,z,y],lengths,0,bend)
 r.yaw=-r.yaw
 const bad=Object.keys(limits??{}).find(k=>!(r[k]>=limits[k][0]&&r[k]<=limits[k][1]))
 if(!r.reachable||bad)throw Object.assign(Error(bad?'关节越限 '+bad:'末端超出可达范围，调整安装点或步长。'),{code:'CONTACT_RANGE',details:{target:[x,y,z],lengths,...r}})
 return r
}
export function wave(u,i,count,{cycles=1,lag=1,closed=false}={}){
 if(!(count>0)||closed&&!Number.isInteger(lag))throw RangeError('闭环波数必须为整数')
 return Math.sin(tau*(u*cycles-lag*i/(closed?count:Math.max(1,count-1))))
}
export function relay(points,seed,speed=1,neighbors=3){
 if(!(speed>0&&points[seed]&&neighbors>=1))throw RangeError('请指定触发单元、邻接数和正传播速度。')
 const d=points.map(()=>Infinity),links=points.map(()=>new Map()),used=new Set()
 points.forEach((a,i)=>points.map((b,j)=>[j,Math.hypot(...a.map((v,k)=>v-b[k]))]).filter(([j])=>j!==i).sort((a,b)=>a[1]-b[1]).slice(0,neighbors).forEach(([j,l])=>{links[i].set(j,l);links[j].set(i,l)}))
 d[seed]=0
 while(used.size<points.length){
  let j=-1
  d.forEach((v,i)=>{if(!used.has(i)&&v<(d[j]??Infinity))j=i})
  if(j<0)break
  used.add(j);for(const [k,l] of links[j])d[k]=Math.min(d[k],d[j]+l/speed)
 }
 return d
}