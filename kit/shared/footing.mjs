// Height and tangent shared by the deck and the solver. Platform origin is in scene units.
export function platform(t,tick){
 const p=t.terrain?.travel
 return p?p.map(x=>x*Math.sin(tick/60*(t.terrain.speed??.5))):[0,0,0]
}
export function surface(t,x,z,tick=0){
 const a=t.terrain,[dx,dy,dz]=platform(t,tick)
 x-=dx;z-=dz
 const u=Math.max(0,Math.min(1,(z-a.start)/a.run)),slope=a.rise*6*u*(1-u)/a.run
 const bank=a.bank??0,n=Math.hypot(bank,1,slope)
 return {y:t.floor+dy+a.rise*u*u*(3-2*u)+bank*x,normal:[-bank/n,1/n,-slope/n],safe:n<1.13&&Math.abs(x)<(a.width??Infinity)/2-.26}
}
export function seat(t,point,tick){
 const {y,normal,safe}=surface(t,point[0],point[2],tick)
 if(!safe)throw Object.assign(Error('支撑不足，足端临近边缘或坡度过大'),{code:'CONTACT_RANGE',foot:point})
 return [point[0],y+(t.terrain.sole??.248)/normal[1],point[2]]
}
