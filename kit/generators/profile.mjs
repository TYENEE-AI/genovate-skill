import {GEO} from '../vendor/machine-skill/rotary.mjs'
import {traced} from '../vendor/anatomy/traced.mjs'
import {valid,rings} from './loft.mjs'
import {Vector3 as V} from 'three'
export function points(path,opts){
 const clean=[]
 for(const p of path){
  valid(p?.length===2&&p.every(Number.isFinite)&&p[0]>=0,'母线半径或高度无效')
  if(!clean.length||Math.hypot(...p.map((v,i)=>v-clean.at(-1)[i]))>1e-8)clean.push(p)
 }
 valid(clean.length>=2,'母线过短')
 if(!opts.radius)return clean
 const s=clean.map(([r,y])=>[y,r])
 return [s[0],...s.slice(1).flatMap((p,i)=>[s[i],p].every(([y,r])=>Math.abs(opts.radius(y)-r)<1e-7)?traced([s[i],p],{...opts,error:Math.min(opts.error??.002,(opts.span??2)/(opts.screenPx??320))}).slice(1):[p])].map(([y,r])=>{valid(r>=0&&Number.isFinite(r),'曲线穿轴');return [r,y]})
}
export function cleanLathe(g){
 const p=g.attributes.position,idx=g.index.array,out=[],a=new V(),b=new V(),c=new V()
 for(let i=0;i<idx.length;i+=3){
  a.fromBufferAttribute(p,idx[i]);b.fromBufferAttribute(p,idx[i+1]);c.fromBufferAttribute(p,idx[i+2])
  if(b.sub(a).cross(c.sub(a)).lengthSq()>1e-24)out.push(idx[i],idx[i+1],idx[i+2])
 }
 valid(out.length>0,'旋转面已坍缩')
 g.setIndex(out)
 const n=g.attributes.normal
 for(let i=0;i<n.count;i++)if(a.fromBufferAttribute(n,i).lengthSq()<.1)n.setXYZ(i,0,1,0)
 return g
}
export function segments(p,o){
 const n=o.segments??Math.min(256,Math.max(24,Math.ceil(Math.PI/Math.acos(1-Math.min(1,(o.error??.002)/Math.max(...p.map(a=>a[0])))))))
 valid(Number.isInteger(n)&&n>=3&&n<=1024&&n*p.length<500000,'旋转细分超过范围');return n
}
export function profile(path,o={}){
 const p=points(path,o)
 valid(p.length>=3,'旋转体需要闭合截面')
 return cleanLathe(GEO.lathe(p,segments(p,o),o))
}
export function blade(o={}){
 const {nS=14,nC=16}=o
 valid([nS,nC].every(n=>Number.isInteger(n)&&n>=3&&n<=256)&&(o.r1??.5)>(o.r0??.1),'翼面参数无效')
 const p=GEO.blade(o).attributes.position
 const rows=Array.from({length:nS+1},(_,i)=>Array.from({length:nC*2-2},(_,j)=>new V().fromBufferAttribute(p,i*nC*2+j+(j>=nC?1:0))).reverse())
 return rings(rows,{caps:true})
}
