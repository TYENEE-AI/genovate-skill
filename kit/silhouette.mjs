// Four-connected background. Ignore holes smaller than the sampling precision.
export function holes(mask,width,height=width,minPixels=4){
 const seen=new Uint8Array(mask.length),queue=new Int32Array(mask.length),out=[]
 for(let i=0;i<mask.length;i++){
  if(mask[i]||seen[i])continue
  let end=1,xs=0,ys=0,border=false
  seen[i]=1;queue[0]=i
  function add(j){if(!mask[j]&&!seen[j]){seen[j]=1;queue[end++]=j}}
  for(let k=0;k<end;k++){
   const j=queue[k],x=j%width,y=Math.floor(j/width)
   xs+=x;ys+=y
   if(x===0||y===0||x===width-1||y===height-1)border=true
   if(x)add(j-1)
   if(x<width-1)add(j+1)
   if(y)add(j-width)
   if(y<height-1)add(j+width)
  }
  if(!border&&end>=minPixels)out.push({area:end/mask.length,center:[(xs/end+.5)/width,(ys/end+.5)/height]})
 }
 return out.sort((a,b)=>b.area-a.area)
}
export function voids(encoded){
 const bytes=Buffer.from(encoded,'base64')
 return holes(Uint8Array.from({length:4096},(_,i)=>(bytes[i>>3]>>(i&7))&1),64)
}
// Bidirectional chamfer transform on a common, calibrated image plane.
export function boundaryError(left,right,N){
 function field(mask){
  const d=new Float32Array(mask.length).fill(Infinity),edge=[]
  for(let i=0;i<mask.length;i++)if(mask[i]&&(!mask[i-1]||!mask[i+1]||!mask[i-N]||!mask[i+N]||i%N===0||i%N===N-1)){d[i]=0;edge.push(i)}
  for(const step of [1,-1])for(let i=step===1?0:d.length-1;i>=0&&i<d.length;i+=step){
   const x=i%N,j=i-step*N
   if(j>=0&&j<d.length)d[i]=Math.min(d[i],d[j]+1,x?d[j-1]+Math.SQRT2:Infinity,x<N-1?d[j+1]+Math.SQRT2:Infinity)
   if(step>0?x>0:x<N-1)d[i]=Math.min(d[i],d[i-step]+1)
  }
  return {edge,d}
 }
 const a=field(left),b=field(right)
 if(!a.edge.length||!b.edge.length)return {mean:null,max:null}
 let sum=0,max=0
 for(const [x,y] of [[a,b],[b,a]])for(const i of x.edge){sum+=y.d[i];max=Math.max(max,y.d[i])}
 return {mean:sum/(a.edge.length+b.edge.length)/N,max:max/N}
}
