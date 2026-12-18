import {points,segments,cleanLathe} from './profile.mjs'
import {valid,rings} from './loft.mjs'
import {Vector3} from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {GEO} from '../vendor/machine-skill/rotary.mjs'
export function shell(path,thickness,opts={}){
 const p=points(path,opts)
 if(p[0][1]>p.at(-1)[1])p.reverse()
 if(opts.adaptive||typeof thickness==='function')return wall(p,thickness,opts)
 valid(thickness>0&&Number.isFinite(thickness)&&p.every(([r,y],i)=>r>thickness&&(!i||y>p[i-1][1])),'厚度封住孔口或截面反折')
 return cleanLathe(GEO.shell(p,thickness,segments(p,opts),opts.inward!==false))
}

// Monotone lathe profiles only. Keep the lip separate so the lining can have its own finish.
function wall(p,thickness,opts){
 const n=segments(p,opts),sign=opts.inward===false?1:-1
 const line=p.map(([r,y],i)=>{
  const a=p[Math.max(0,i-1)],b=p[Math.min(i+1,p.length-1)]
  valid(r>0&&(!i||y>a[1]),'开口应当沿轴向递增')
  const t=typeof thickness==='function'?thickness(i/(p.length-1),r,y):thickness
  valid(Number.isFinite(t)&&t>0,'壁厚须为正数')
  const dr=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dr,dy)
  const limit=Math.min(t,r*.85)
  return {r,y,t,limit,x:sign*dy/len,z:-sign*dr/len}
 })
 // Limit adjacent offsets together until both the inner wall and connecting strips are ordered.
 for(let pass=0;pass<12;pass++){
  let changed=false
  for(let i=1;i<line.length;i++){
   const a=line[i-1],b=line[i],dy=b.y-a.y,dr=b.r-a.r
   const gap=dy+b.limit*b.z-a.limit*a.z
   const safe=v=>sign*(v.x*dy-v.z*dr)>0&&sign*(v.x*gap-v.z*(dr+b.limit*b.x-a.limit*a.x))>0
   if(gap>.05*dy&&safe(a)&&safe(b))continue
   a.limit*=.65;b.limit*=.65;changed=true
  }
  if(!changed)break
  valid(pass<11,'内壁发生反折，请减小厚度或放缓母线变化')
 }
 const circle=(r,y)=>Array.from({length:n},(_,j)=>new Vector3(r*Math.sin(j*2*Math.PI/n),y,r*Math.cos(j*2*Math.PI/n)))
 const base=line.map(v=>circle(v.r,v.y)),offset=line.map(v=>circle(v.r+v.x*v.limit,v.y+v.z*v.limit))
 const [outer,inner]=sign<0?[base,offset]:[offset,base]
 const pieces=[rings(outer),rings([...inner].reverse()),rings([outer.at(-1),inner.at(-1)]),rings([inner[0],outer[0]])]
 const g=mergeGeometries(pieces,!!opts.groups)
 g.userData.wall={thickness:line.map(v=>v.limit),limited:line.some(v=>v.t!==v.limit)}
 return g
}
