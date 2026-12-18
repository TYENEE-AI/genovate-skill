// Bounded, deterministic coordinate fields. No training runtime or model files.
export function field(x,y,w,env=0){
 const r=Math.hypot(x,y),a=Math.sin(3*x+w*4*y+env),b=Math.exp(-((3*r-1.8)**2))
 return Math.tanh(1.4*Math.sin(5*a+2*r)+w*b-.6*Math.cos(7*y+w*x))
}
export function lattice(mode,seed=1,size=64,steps=mode===1?5:85){
 if(![1,2].includes(mode)||!Number.isInteger(size)||size<8||size>128||!Number.isInteger(steps)||steps<1||steps>240)throw Error('纹样参数越界')
 const N=size*size,random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 let a=new Float32Array(N).fill(1),b=new Float32Array(N),aa=a.slice(),bb=b.slice()
 for(let i=0;i<N;i++)if(random()<(mode===1?.46:.012)){
   if(mode===1)b[i]=1
   else for(let j=-2;j<=2;j++)for(let k=-2;k<=2;k++){const v=(i+j*size+k+N)%N;a[v]=.45;b[v]=.81}
 }
 const cap=x=>Math.min(1,Math.max(0,x))
 for(let t=0;t<steps;t++){
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const i=y*size+x,l=(x+size-1)%size,r=(x+1)%size,u=(y+size-1)%size*size,d=(y+1)%size*size
   const lap=h=>h[u+x]+h[d+x]+h[y*size+l]+h[y*size+r]-4*h[i]
   if(mode===1){
     const neighbors=lap(b)+4*b[i]+b[u+l]+b[u+r]+b[d+l]+b[d+r]
     bb[i]=+(neighbors>=5||neighbors===4&&b[i])
   }else{
     const v=a[i]*b[i]*b[i]
     aa[i]=cap(a[i]+.16*lap(a)-v+.036*(1-a[i]))
     bb[i]=cap(b[i]+.08*lap(b)+v-.097*b[i])
   }
  }
  ;[a,aa]=[aa,a];[b,bb]=[bb,b]
 }
 return (u,v)=>cap(b[Math.floor((v-Math.floor(v))*size)*size+Math.floor((u-Math.floor(u))*size)]*(mode===1?1:2.5))
}
export function patterns(g,seed){
 const map=g.pattern?lattice(g.pattern,seed):null
 return {field,sample:(u,v)=>map?map(u*g.scale,v*g.scale):0}
}
