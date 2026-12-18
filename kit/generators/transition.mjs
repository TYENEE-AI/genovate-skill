import {rings,vec,valid} from './loft.mjs'
import {Vector3 as V} from 'three'
export function transition(a,b,{rows=24,continuity='G1',tension=.75}={}){
 valid(a.ring.length===b.ring.length&&['G0','G1'].includes(continuity)&&Number.isInteger(rows)&&rows>=2&&rows<=256&&tension>0&&tension<=2,'过渡环需要相同采样数及对齐的首点')
 const start=a.ring.map(vec),end=b.ring.map(vec),der=(p,j)=>vec(p.tangents?.[j]??p.axis).normalize(),angles=[]
 const grid=Array.from({length:rows+1},(_,i)=>start.map((v,j)=>{
  const u=i/rows,w=1-u,d=v.distanceTo(end[j])
  valid(d>1e-7,'端口重合')
  if(continuity==='G0')return v.clone().lerp(end[j],u)
  return v.clone().lerp(end[j],u*u*(3-2*u)).addScaledVector(der(a,j),u*w*w*d*tension).addScaledVector(der(b,j),-u*u*w*d*tension)
 }))
 for(const [i,k,p] of [[0,1,a],[rows,rows-1,b]])grid[i].forEach((v,j)=>{
  const x=grid[i][(j+1)%start.length].clone().sub(v),line=grid[k][j].clone().sub(v).multiplyScalar(Math.sign(k-i))
  const actual=new V().crossVectors(x,line),expected=new V().crossVectors(x,der(p,j))
  angles.push(actual.angleTo(expected)*180/Math.PI)
 })
 angles.sort((a,b)=>a-b)
 const g=rings(grid),p95=angles[Math.ceil(.95*angles.length)-1]
 valid(continuity!=='G1'||p95<=5,'过渡角度超标，增加采样或修改端口')
 g.userData.junction={continuity,p95,maxGap:Math.max(...start.map((v,j)=>Math.max(v.distanceTo(grid[0][j]),end[j].distanceTo(grid.at(-1)[j]))))}
 return g
}
