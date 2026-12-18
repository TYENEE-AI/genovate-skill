const {sin,cos,PI,min,max,abs}=Math
export function details(ctx,{glaze,chain,anchors,fins,fluke,tailPivot,r,section,design}){
 const {panel,mesh,mat,rail,cap,T}=ctx
 const dark=mat(0x202a2b,.48,.39),gasket=mat(0x3d4544,.23,.58),copper=mat(0xc4733c,.72,.29)
 const glass=mat(0x095966,.43,.18,0x01272b),spark=mat(0x76e2de,.27,.23,0x06656a)
 const trim=design.trim??1
 const point=(i,u,a,h=0)=>{
   const p=section(u)
   return [4*(u-anchors[i]),p.y+(p.ry+h)*cos(a),(p.rz+h)*sin(a)]
 }
 const tube=(i,name,fn,rad,m,n=32)=>mesh(chain[i],name,rail(fn,rad,n),m)
 const mix=(a,b,t)=>a+(b-a)*t
 for(let i=0;i<anchors.length-1;i++){
   const a=anchors[i],b=anchors[i+1],gap=min(.011,(b-a)*.102)
   const l=i?a+gap:.0001,h=b-gap
   // A full wrapping plate only needs its returns at the transverse ends.
   const plate=ctx.sweep(i?24:80,56,v=>[4*(mix(l,h,v)-a),0,0],(v,theta)=>{
     const p=section(mix(l,h,v)),d=.001-.01*max(0,1-min(v,1-v)*(i?24:80))
     return [p.y+(p.ry+d)*cos(theta), (p.rz+d)*sin(theta)]
   })
   mesh(chain[i],'porcelain'+i,plate,glaze)
   for(let k=0;k<4;k++){
     const x=b-gap*(.72-k*.48)
     tube(i,'seal'+i+'_'+k,t=>point(i,x,t*2*PI,-.012),min(.007,4*gap*.22),k===0||k===3?copper:gasket,44)
   }
   for(const s of [-1,1]){
     const tag=i+(s>0?'R':'L')
     const theta=v=>s*(1.15+.09*sin(12*mix(l,h,v))+(i?0:.51*Math.exp(-v*6)))
     const lane=v=>mix(i?l+.001:.026,h-.001,v)
     const width=v=>.066+(i?0:.056*sin(PI*v))
     const strip=(t,v,d)=>point(i,lane(v),theta(v)+s*(t*2-1)*width(v),d+.007)
     mesh(chain[i],'optic'+tag,panel(5,i?20:72,strip,.009,.03),glass)
     for(const f of [0,1])tube(i,'rim'+tag+f,v=>strip(f,v,.0005),.0037*trim,copper,i?18:60)
     tube(i,'filament'+tag,v=>strip(.38,v,.001),.0023,spark,i?18:60)
     tube(i,'inlay'+tag,v=>{
       const x=lane(v)
       return point(i,x,s*(1.83-.22*sin(15*x)+.11*sin(26*x)-.085*Math.exp(-(((x-.119)/.058)**2))),.002)
     },.006*trim,copper,i?20:72)
   }
 }
 for(const [index,s] of [-1,1].entries()){
   const tag=s>0?'R':'L'
   for(let j=0;j<3;j++){
     const slot=(v,t,d)=>{
       const a=s*(1.72+.75*v),u=.081+.018*j+.015*sin(PI*v)-.008*v+t*.008*(.04+.96*sin(PI*v)**.5)
       return point(0,u,a,.003+d)
     }
     mesh(chain[0],'gill'+tag+j,panel(22,5,slot,.005,.045),dark)
     tube(0,'louver'+tag+j,t=>slot(t,.91,.004),.006,glaze,24)
   }
   for(const [k,radius,m] of [[0,.068,dark],[1,.053,copper],[2,.034,gasket],[3,.016,copper]]){
     const p=mesh(fins[index],'pivot'+tag+k,cap(radius,.014),m)
     p.rotation.x=s*PI/2;p.position.set(0,0,s*(.048+.011*k))
   }
 }
 const edge=(v,t,s=0)=>{
   const [a,b]=r.row(v,.773)
   return [mix(a,b,t)-tailPivot,(.5-v)*r.height,s*(.005+.026*sin(PI*v)**.65)*Math.sqrt(max(0,1-(2*t-1)**2))]
 }
 for(const k of [0,1])mesh(fluke,'crescent'+k,rail(v=>edge(.003+.994*v,k),k?.005:.009,96),copper)
 for(const s of [-1,1])for(let j=0;j<13;j++){
   const v=.045+.91*j/12
   mesh(fluke,'ray'+(s>0?'R':'L')+j,rail(t=>edge(mix(.5,v,.36+.64*t),.09+.9*t,s),.004,26),j%3?glaze:copper)
 }
}
