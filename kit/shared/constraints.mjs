import {clamp} from '../vendor/machine-skill/math.mjs'
export function twoLink(x,y,a,b,bend=1){
 const len=Math.hypot(x,y),r=clamp(len,Math.abs(a-b)+1e-7,a+b-1e-7)
 const elbow=Math.sign(bend||1)*Math.acos(clamp((r*r-a*a-b*b)/(2*a*b),-1,1))
 return {base:Math.atan2(y,x)-Math.atan2(b*Math.sin(elbow),a+b*Math.cos(elbow)),elbow,residual:Math.abs(len-r)}
}
// Planar FABRIK. Keep the base fixed, always measure the residual.
export function reach(points,target,lengths,iterations=8){
 const p=points.map(a=>a.slice()),origin=p[0],n=p.length-1
 const fit=(a,b,d)=>{const angle=Math.atan2(b[1]-a[1],b[0]-a[0]);return [a[0]+d*Math.cos(angle),a[1]+d*Math.sin(angle)]}
 for(let i=0;i<Math.min(16,iterations);i++){
  p[n]=target.slice()
  for(let j=n-1;j>=0;j--)p[j]=fit(p[j+1],p[j],lengths[j])
  p[0]=origin
  for(let j=1;j<=n;j++)p[j]=fit(p[j-1],p[j],lengths[j-1])
  if(Math.hypot(p[n][0]-target[0],p[n][1]-target[1])<1e-5)break
 }
 return {points:p,residual:Math.hypot(p[n][0]-target[0],p[n][1]-target[1])}
}
