import {BufferGeometry,Float32BufferAttribute} from 'three'
// Closed six-chart panel. Top and bottom share parameter samples, not normals or texels.
// Keep narrow side strips unwrapped too, so engraved edges can be seen after separation.
export function panel(surface,{rows=22,cols=14,thickness=.04,reverse=false}={}){
 if(!(rows>=2&&cols>=2&&rows*cols<125000&&thickness>0&&Number.isInteger(rows)&&Number.isInteger(cols)))throw RangeError('无效曲面细分或厚度')
 const pos=[],uv=[],idx=[],h=thickness/2
 function patch(n,k,fn,x,y,w,t,invert){
  const base=pos.length/3
  for(let i=0;i<=n;i++)for(let j=0;j<=k;j++){
   const u=i/n,v=j/k
   pos.push(...fn(u,v));uv.push(x+u*w,y+v*t)
   if(i===n||j===k)continue
   const a=base+i*(k+1)+j,b=a+k+1
   if(invert!==reverse)idx.push(a,a+1,b,a+1,b+1,b)
   else idx.push(a,b,a+1,a+1,b,b+1)
  }
 }
 patch(rows,cols,(u,v)=>surface(u,v,h),.025,.03,.45,.70,false)
 patch(rows,cols,(u,v)=>surface(u,v,-h),.525,.03,.45,.70,true)
 for(const side of [0,1]){
  patch(rows,1,(u,v)=>surface(u,side,(2*v-1)*h),.025+.5*side,.78,.45,.07,!!side)
  patch(cols,1,(v,u)=>surface(side,v,(2*u-1)*h),.025+.5*side,.90,.45,.07,!side)
 }
 const g=new BufferGeometry()
 g.setAttribute('position',new Float32BufferAttribute(pos,3));g.setAttribute('uv',new Float32BufferAttribute(uv,2))
 g.setIndex(idx);g.computeVertexNormals()
 return g
}