import * as T from 'three'
import {sheet} from './shape.mjs'
import {sweep} from './organic.mjs'
import {relief} from './detail.mjs'
import {surface} from './texture.mjs'

// Rounded tube corners ported from AnyMachine lkit.py, see THIRD_PARTY_NOTICES.md.
export function routed(points,{bend=.08,steps=6,radius=.02,sides=12,section}={}){
 const p=points.map(a=>new T.Vector3(...a)),out=[p[0]]
 if(p.length<2||p.some((v,i)=>i&&v.distanceTo(p[i-1])<1e-7))throw Error('管线至少需要两个不重合的点。')
 for(let i=1;i<p.length-1;i++){
   const a=p[i-1],b=p[i],d=p[i+1],u=a.clone().sub(b).normalize(),w=d.clone().sub(b).normalize()
   const angle=u.angleTo(w)
   if(angle<.001)throw Error('管线不能在同一点折返。')
   if(!bend||angle>Math.PI-.001){out.push(b);continue}
   const t=Math.min(bend/Math.tan(angle/2),a.distanceTo(b)*(i>1?.49:.98),d.distanceTo(b)*(i<p.length-2?.49:.98))
   const center=b.clone().addScaledVector(u.clone().add(w).normalize(),t/Math.cos(angle/2))
   const x=b.clone().addScaledVector(u,t).sub(center),y=b.clone().addScaledVector(w,t).sub(center)
   const axis=x.clone().cross(y).normalize()
   for(let j=0;j<=steps;j++)out.push(x.clone().applyAxisAngle(axis,x.angleTo(y)*j/steps).add(center))
 }
 out.push(p.at(-1))
 return sweep(out.length-1,sides,v=>out[Math.round(v*(out.length-1))].toArray(),section??((v,a)=>[radius*Math.cos(a),radius*Math.sin(a)]))
}
// Directional finishes from machine-skill lab-kit.js, evaluated in UV space on CPU.
export function finishMap(kind,{base=[.68,.72,.73],frequency=1,roughness=.46,metal=.68}={}){
 if(!['turned','knurl','brushed','cast'].includes(kind))throw Error('未知表面工艺')
 return (u,v,seed=1)=>{
   const x=u*frequency,y=v*frequency
   const rand=(a,b)=>{const z=Math.sin(127.1*Math.floor(a)+311.7*Math.floor(b)+seed)*43758.5453;return z-Math.floor(z)-.5}
   const noise=rand(x*256,y*256)
   const cut=t=>Math.pow(.5+.5*Math.cos(2*Math.PI*t),9)
   const grain=kind==='turned'?(112+40*(rand(0,y*256)+.5)+10*Math.sin(y*230.4)-132)/45:
     kind==='brushed'?.65*rand(x*3,y*260)+.35*rand(x*8,y*140):
     kind==='cast'?.52*noise+.18*Math.sin(32*x+4*Math.cos(7*y))*Math.cos(y*19):
     .32-Math.max(cut((x+y)*12),cut((x-y)*12))
   const gain=1+grain*(kind==='knurl'?.34:.16)
   return [...base.map(c=>c*gain),grain*(kind==='knurl'?.38:.08),roughness+grain*.24,metal,1+Math.min(0,grain)*.23]
 }
}
// Each patch owns its BVH. The dense surface exists only while its pixels are baked.
export function zones({point,paint,height,group,tiles=[1,1],grid=[28,24],high=[116,112],size=256,cage=.025,fallback=0x97afb8,allowFallback=false,proxy=false}){
 const [nx,ny]=tiles,result=[]
 if(![nx,ny,...grid,...high].every(n=>Number.isInteger(n)&&n>0)||nx*ny>16||grid[0]*grid[1]>65536||high[0]*high[1]>220000)throw Error('请减少曲面分区或采样数。')
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
   const at=(u,v)=>point((u+i)/nx,(v+j)/ny)
   const low=sheet(proxy?Math.min(10,grid[0]):grid[0],proxy?Math.min(10,grid[1]):grid[1],at)
   const name=group+'_'+i+'_'+j
   const recipe=(u,v,seed,p,n,hit)=>{
     const a=((hit?.x??u)+i)/nx,b=((hit?.y??v)+j)/ny
     return paint(a,b,seed,p,n)
   }
   const source=()=>relief(at,(u,v)=>height((u+i)/nx,(v+j)/ny),...high)
   const material=proxy?new T.MeshStandardMaterial({color:fallback,side:T.DoubleSide}):surface(name,recipe,{size,spatial:true,fallback,projection:{target:low,source,cage,group:name,allowFallback,tile:[i,j,nx,ny]}})
   result.push({geometry:low,material,name})
 }
 return result
}
