import {Vector3 as V} from 'three'
import {twoLink} from './constraints.mjs'
import {keyed} from '../vendor/teardown/curves.mjs'
// Evaluate a complete trigger envelope at any clock position, including reverse scrubbing.
export function response(t,{start=0,rise=.3,hold=0,fall=.5,echo=0,period}={}){
 const end=rise+hold+fall
 if(![t,start,rise,hold,fall,echo].every(Number.isFinite)||rise<=0||fall<=0||hold<0||echo<0||echo>1||
  period!=null&&(!Number.isFinite(period)||period<end))throw Object.assign(Error('起落时间要为正，完整动作须放进周期内。'),{code:'BEHAVIOR_INVALID'})
 let x=t-start
 if(period!=null)x=((x%period)+period)%period
 if(x<=0||x>=end)return 0
 const keys=[[0,0],[rise,1]]
 if(hold)keys.push([rise+hold,1])
 if(echo)keys.push([rise+hold+.54*fall,0],[rise+hold+.72*fall,echo])
 return keyed([...keys,[end,0]],x)
}
// Circle intersection adapted from Teardown's Jansen solver. Carry the chosen branch.
export function bridge(a,r,b,s,previous,side=1){
 const dx=b[0]-a[0],dy=b[1]-a[1],dist=Math.hypot(dx,dy),D=Math.max(1e-10,dist)
 const length=Math.min(r+s,Math.max(Math.abs(r-s),D)),x=(r*r-s*s+length*length)/(2*length),h=Math.sqrt(Math.max(0,r*r-x*x))
 const u=dist?dx/D:1,v=dist?dy/D:0
 const option=k=>[a[0]+x*u-h*v*k,a[1]+x*v+h*u*k]
 let point=option(side)
 if(previous){
  const diff=p=>Math.hypot(p[0]-previous[0],p[1]-previous[1]),other=option(-side)
  if(diff(other)<diff(point))point=other
 }
 const residual=Math.abs(dist-length)
 return {point,residual,reachable:dist>1e-9&&residual<1e-7,tangent:h<1e-7}
}
// AnyMachine leg_ik in a local orthonormal frame. Radial offset is separate from reach.
export function contact([u,w,z],[base,a,b],lateral=0,bend=1){
 const r2=u*u+w*w-lateral*lateral,rho=Math.sqrt(Math.max(1e-9,r2)),yaw=Math.atan2(w,u)-Math.atan2(-lateral,rho)
 const joint=twoLink(rho-base,z,a,b,bend),residual=Math.max(joint.residual,Math.max(0,Math.abs(lateral)-Math.hypot(u,w)))
 return {yaw,pitch:joint.base,elbow:joint.elbow,residual,reachable:r2>=0&&residual<1e-6}
}
export function release(progress,distance,softness=.2){
 const x=Math.min(1,Math.max(0,(progress*(1+softness)-(1-distance))/softness))
 return distance*x*x*(3-2*x)
}
// Serializable checkpoints. Integrate at the controller tick, never at the display refresh rate.
export function strand(state,anchor,lengths,dt,{force=[0,-1,0],drag=.09,iterations=12}={}){
 const root=new V(...anchor)
 if(!state.now){
  const axis=new V(...force)
  if(!axis.lengthSq())axis.y=-1
  axis.normalize()
  const base=[root]
  for(const d of lengths)base.push(base.at(-1).clone().addScaledVector(axis,d))
  state.now=base.map(v=>v.toArray());state.last=structuredClone(state.now)
 }
 const p=state.now.map(v=>new V(...v)),acc=new V(...force).multiplyScalar(dt*dt)
 for(let i=1;i<p.length;i++)p[i].addScaledVector(p[i].clone().sub(new V(...state.last[i])),1-drag).add(acc)
 state.last=state.now
 for(let j=0;j<iterations;j++){
  p[0].copy(root)
  for(let i=1;i<p.length;i++){
   const v=p[i].clone().sub(p[i-1]),d=v.length()
   if(!d)v.set(0,-1,0)
   v.normalize().multiplyScalar((d-lengths[i-1])*(i===1?1:.5))
   p[i].sub(v);if(i>1)p[i-1].add(v)
  }
 }
 for(let i=1;i<p.length;i++)p[i].sub(p[i-1]).normalize().multiplyScalar(lengths[i-1]).add(p[i-1])
 state.now=p.map(v=>v.toArray())
 return state.now
}
export function dynamical(n,s,x,dt){
 const st=(s.dynamics??={})[n.id]??={}
 const map=(v,[a,b])=>Math.min(1,Math.max(0,(v-a)/(b-a)))
 if(n.op==='release')return release(x,n.distance,n.softness)
 if(n.op==='response')return response(x,n)
 if(n.op==='bridge'){
  const a=n.origin,b=[n.target[0]+x*n.travel[0],n.target[1]+x*n.travel[1]]
  const result=bridge(a,n.lengths[0],b,n.lengths[1],st.point,n.side)
  st.point=result.point;s.residual[n.id]=result.residual
  return map(st.point[n.axis],n.bounds)
 }
 if(n.op==='strand'){
  const pos=n.origin.map((v,k)=>v+n.travel[k]*x)
  const chain=strand(st,pos,n.lengths,dt,n)
  return map(chain.at(-1)[n.axis],n.bounds)
 }
}
