// Only trusted receiving projects invoke this port builder.
export function flightSurface(c,{banked,h,s,kind,phase,palette,g=c.genome}){
 const {group,line,axle,plate}=c.mech,{q,key}=c,{skin,rib,accent,inlay}=palette,{PI,sin}=Math
  if(kind!=='veil'){
   const N=kind==='comb'?9:7,spread=kind==='fan'
   const rail=t=>[s*(.1+g.span*t),.14*Math.sin(t*PI),-.16*t]
   line(banked,'spar'+h,rib,Array.from({length:18},(_,i)=>rail(i/17)),.039)
   for(let j=0;j<N;j++){
    const f=j/(N-1),p=group(banked,'vane'+h+j,...rail((spread?.12:.16)+f*(spread?.34:.78)))
    const chord=spread?g.span*(.82-.16*f):g.chord*(.84+.57*sin(PI*f))
    const w=g.span*(spread?.23:.56)/N,dir=kind==='comb'&&j%2?-1:1
    const xyz=(u,v,d)=>[s*w*(v-.5)*(.33+.66*sin(PI*u)**.5),d+.075*sin(PI*u)*sin(PI*v),-dir*chord*u]
    plate(p,'blade'+h+j,j%3===1?skin:inlay,xyz,.018,20,6)
    line(p,'rib'+h+j,rib,Array.from({length:14},(_,k)=>xyz(k/13,0,0)),.014)
    axle(p,'pivot'+h+j,accent,.058,.086,[0,0,0],.021)
    key(p,'quaternion',(_,u)=>q(.08*sin(phase(u)-.18*j),spread?-s*f*1.23:0,0))
   }
  }
}
