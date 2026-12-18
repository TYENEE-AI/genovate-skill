import {Vector3 as V, Quaternion as Q, Matrix4} from 'three'
const unitX=new V(1,0,0),clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const error=message=>Object.assign(Error(message),{code:'MOTION_UNREACHABLE'})
// Local +X bones. Pole is a direction in root space. The third rotation cancels the distal orientation.
export function twoBone(target,a,b,pole=[1,0,0],previous,limits=[0,Math.PI]){
 const axis=new V(...target),d=axis.length()
 if(!(a>0&&b>0&&d>1e-8&&d<=a+b+1e-8&&d>=Math.abs(a-b)-1e-8))throw error('足端超出两段链的范围，目标 '+target)
 axis.normalize()
 const project=v=>v.addScaledVector(axis,-v.dot(axis))
 let side=project(new V(...pole))
 if(side.lengthSq()<1e-8&&previous)side=project(new V(...previous))
 if(side.lengthSq()<1e-8)side=project(Math.abs(axis.z)<.9?new V(0,0,1):new V(0,1,0))
 side.normalize()
 const x=(a*a-b*b+d*d)/(2*d),y=Math.sqrt(Math.max(0,a*a-x*x))
 const elbow=axis.clone().multiplyScalar(x).addScaledVector(side,y)
 const u=elbow.clone().normalize(),v=new V(...target).sub(elbow).normalize()
 const angle=u.angleTo(v)
 if(angle<limits[0]-1e-7||angle>limits[1]+1e-7)throw error('屈曲角超过关节限位')
 const z=axis.clone().cross(side).normalize()
 if(z.z<0)z.negate()
 const upper=new Q().setFromRotationMatrix(new Matrix4().makeBasis(u,z.clone().cross(u),z))
 const lower=new Q().setFromUnitVectors(u,v).multiply(upper)
 return {elbow:elbow.toArray(),pole:side.toArray(),rotations:[upper,upper.clone().invert().multiply(lower),lower.clone().invert()].map(q=>q.toArray())}
}
export function center(samples){
 const p=new V();let total=0
 for(const [xyz,w] of samples){if(!(w>=0))throw error('移重权重无效');p.addScaledVector(new V(...xyz),w);total+=w}
 if(!total)throw error('缺少有效的支撑点')
 return p.divideScalar(total).toArray()
}
// Fixed root FABRIK, cone limits about the preceding segment. Keep best legal pose.
export function chain(points,target,{angles=[],iterations=18,tolerance=1e-4}={}){
 const p=points.map(x=>new V(...x)),root=p[0].clone(),goal=new V(...target)
 const L=p.slice(1).map((x,i)=>x.distanceTo(p[i]))
 if(!L.length||!L.every(x=>x>0))throw error('链节长度无效')
 let best={residual:Infinity}
 for(let k=0;k<clamp(iterations,1,64);k++){
   p.at(-1).copy(goal)
   for(let i=L.length-1;i>=0;i--)p[i].sub(p[i+1]).normalize().multiplyScalar(L[i]).add(p[i+1])
   p[0].copy(root)
   let prev
   for(let i=0;i<L.length;i++){
     const dir=p[i+1].clone().sub(p[i]).normalize()
     if(!dir.lengthSq())dir.copy(prev??unitX)
     if(prev&&prev.angleTo(dir)>(angles[i-1]??Math.PI)){
       const q=new Q().setFromUnitVectors(prev,dir)
       dir.copy(prev).applyQuaternion(new Q().slerp(q,angles[i-1]/q.angleTo(new Q())))
     }
     p[i+1].copy(p[i]).addScaledVector(dir,L[i]);prev=dir
   }
   const residual=p.at(-1).distanceTo(goal)
   if(residual<best.residual)best={points:p.map(x=>x.toArray()),residual,iterations:k+1,reached:residual<=tolerance}
   if(best.reached)break
 }
 return best
}
// Neighbour-coupled phase oscillators, precomputed once so random access does not depend on playback order.
export function rhythm(count,period,{offset=.45,coupling=2,cycles=3}={}){
 if(!(Number.isInteger(count)&&count>0&&count<=128&&period>0&&Number.isInteger(cycles)&&cycles>0&&cycles<=12))throw error('振荡器超出范围')
 const ticks=240,dt=period/ticks,omega=2*Math.PI*cycles/period
 let phase=Array.from({length:count},(_,i)=>-.6*i*offset)
 const frame=[]
 for(let k=-ticks*2;k<=ticks;k++){
   if(k>=0)frame.push(phase.map(Math.sin))
   phase=phase.map((a,i)=>{
     const left=i>0?Math.sin(phase[i-1]-a-offset):0
     const right=i+1<count?Math.sin(phase[i+1]-a+offset):0
     return a+dt*(omega+coupling*(left+right))
   })
 }
 return (i,t)=>{
   const u=((t%period+period)%period)/period*ticks,k=Math.floor(u)
   const sample=j=>frame[j][i]+(frame[0][i]-frame[ticks][i])*j/ticks
   return sample(k)+(sample(k+1)-sample(k))*(u-k)
 }
}
export function relay(count,duration,{reverse=false,power=1,starts}={}){
 const times=starts??Array.from({length:count},(_,i)=>duration*(i/Math.max(1,count-1))**power)
 if(times.length!==count||!times.every(t=>Number.isFinite(t)&&t>=0&&t<=duration+1e-7))throw error('启动时间超出了可用窗口')
 return reverse?[...times].reverse():times
}
// Adapted from teardown's Jansen linkage. Select the previous assembly branch when possible.
export function linkage([ax,ay],r,[bx,by],s,{side=1,previous}={}){
 const x=bx-ax,y=by-ay,d=Math.hypot(x,y)
 if(!Number.isFinite(d+r+s)||Math.min(r,s,d)<=1e-10||d>r+s+1e-9||d<Math.abs(r-s)-1e-9)throw error('连杆超出可装配范围')
 const a=(r*r-s*s+d*d)/(2*d),b=Math.sqrt(Math.max(0,r*r-a*a))
 const at=k=>[ax+(x*a-k*y*b)/d,ay+(y*a+k*x*b)/d]
 const p=at(Math.sign(side)||1),q=at(-Math.sign(side)||-1)
 const dist=z=>Math.hypot(z[0]-previous[0],z[1]-previous[1])
 return previous&&dist(q)<dist(p)?q:p
}
export function boundedIK(target,a,b,...options){
 const p=new V(...target),d=p.length()
 if(!Number.isFinite(d)||!d)throw error('缺少方向')
 const extent=clamp(d,Math.abs(a-b)+1e-5,a+b-1e-5),goal=p.setLength(extent).toArray()
 return {...twoBone(goal,a,b,...options),goal,residual:Math.abs(d-extent)}
}
