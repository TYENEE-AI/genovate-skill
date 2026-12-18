import * as dynamics from '../shared/dynamics.mjs'
import {valid} from './loft.mjs'
export function motion(ctx){
 function unfurl(mesh,{distance,offset,progress,count=6}){
  valid(Number.isInteger(count)&&count>=2&&count<=8,'渐进释放需要 2 至 8 个形状')
  const poses=Array.from({length:count},(_,j)=>(x,y,z,u,v,i)=>{
   const d=distance(u,v,i),t=(j+1)/count
   valid(d>=0&&d<=1,'固定边距离必须归一化')
   const w=dynamics.release(t,d)
   const delta=offset(t,u,v,i)
   return [x,y,z].map((a,k)=>a+w*delta[k])
  })
  ctx.flex(mesh,poses,progress?(t,u)=>{
   const f=Math.min(1,Math.max(0,progress(t,u)))*count
   return poses.map((_,i)=>Math.max(0,1-Math.abs(f-i-1)))
  }:null)
 }
 function chain({anchor,lengths,hz=60,warmup=3,...options}){
  const steps=Math.round(ctx.duration*hz),state={},frames=[]
  valid([30,60,120].includes(hz)&&steps>0&&steps<=36000&&Number.isInteger(warmup)&&warmup>=0&&warmup<=8&&lengths.length<=32&&lengths.every(x=>x>0),'链长或采样超限')
  for(let i=-warmup*steps;i<=steps;i++){
   const t=(i<0?(i%steps+steps)%steps:i)/hz
   const value=dynamics.strand(state,anchor(t),lengths,1/hz,options)
   if(i>=0)frames.push(value)
  }
  const residual=Math.max(...frames[0].map((p,j)=>Math.hypot(...p.map((v,k)=>v-frames.at(-1)[j][k]))))
  ctx.generatorReports.push({kind:'strand',steps,hz,warmup,residual})
  return (t,j)=>{const f=Math.max(0,Math.min(steps,t*hz)),i=Math.floor(f)
   return frames[i][j].map((v,k)=>v+(frames[Math.ceil(f)][j][k]-v)*(f-i))}
 }
 return {...dynamics,unfurl,chain}
}
