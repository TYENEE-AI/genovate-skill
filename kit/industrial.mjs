import * as T from 'three'
import {sheet} from './shape.mjs'
// Sample a raised surface with a returned edge. point(u,v,offset) uses model units.
export function panel(cols,rows,point,depth=.01,bevel=.04){
 if(!(depth>0&&bevel>0&&bevel<.5&&cols>1&&rows>1))throw Error('面板参数无效')
 const remap=(i,n)=>i===0?0:i===1?bevel*.28:i===n+4?1:i===n+3?1-bevel*.28:bevel+(1-2*bevel)*(i-2)/n
 return sheet(cols+4,rows+4,(u,v)=>{
   const i=Math.round(u*(cols+4)),j=Math.round(v*(rows+4))
   const d=Math.min(i,cols+4-i,j,rows+4-j)
   return point(remap(i,cols),remap(j,rows),d===0?-depth:d===1?-depth*.24:0)
 })
}
export function rail(fn,radius,steps=32,sides=8){
 const points=Array.from({length:steps+1},(_,i)=>new T.Vector3(...fn(i/steps)))
 if(!(radius>0)||points.some((p,i)=>i&&p.distanceTo(points[i-1])<1e-9))throw Error('收边路径或半径无效')
 return new T.TubeGeometry(new T.CatmullRomCurve3(points),steps,radius,sides,false)
}
export function cap(radius,height,segments=24){
 const g=new T.LatheGeometry([[radius*.001,0],[radius,0],[radius,.7*height],[radius*.88,height],[radius*.001,height]].map(p=>new T.Vector2(...p)),segments)
 g.normalizeNormals()
 return g
}
