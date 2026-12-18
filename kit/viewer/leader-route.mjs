// runsOf from wheresryan22/anatomy kit/tube.mjs, MIT, see THIRD-PARTY.txt.
export function runsOf(total, gaps = []) {
  const cuts = gaps
    .map(([a, b]) => [Math.max(0, Math.min(a, b)), Math.min(total, Math.max(a, b))])
    .filter(([a, b]) => b - a > 1e-6)
    .sort((x, y) => x[0] - y[0]);
  const runs = [];
  let at = 0;
  for (const [a, b] of cuts) {
    if (a > at + 1e-6) runs.push([at, a]);
    at = Math.max(at, b);
  }
  if (total > at + 1e-6) runs.push([at, total]);
  return runs;
}
// Projected support of an installation path. Split the line behind other owners.
export function routedLine(ax,ay,bx,by,boxes,owner){
 const dx=bx-ax,dy=by-ay,gaps=[]
 for(const [l,r,t,b,id] of boxes){
  if(id===owner)continue
  const u=(l-ax)/(dx||1e-9),v=(r-ax)/(dx||1e-9),s=(t-ay)/(dy||1e-9),z=(b-ay)/(dy||1e-9)
  const a=Math.max(0,Math.min(u,v)),c=Math.min(1,Math.max(s,z))
  const from=Math.max(a,Math.min(s,z)),to=Math.min(c,Math.max(u,v))
  if(from<to)gaps.push([from,to])
 }
 return runsOf(1,gaps).map(([u,v])=>'M'+(ax+u*dx)+' '+(ay+u*dy)+'L'+(ax+v*dx)+' '+(ay+v*dy)).join('')
}
// Adapted from d3fc-label-layout greedy and placements (Scott Logic, MIT).
// Constrain labels to the two margins. Keep the last nearby slot on small pans.
export function railPlacement(x,y,side,width,preferred,w,h,occupied,previous,leaders=[]){
 const edge=side?w-20:20,lo=side?edge-width:edge,hi=lo+width
 let best,penalty=Infinity
 const costs=[preferred,previous,...[0,-1,1,-2,2,-3,3,-4,4,-5,5].map(i=>preferred+i*28)]
 for(const ty of costs){
  if(ty==null||ty<h*.16||ty>h*.8)continue
  let score=Math.abs(y-ty)*.08+Math.abs(ty-(previous??ty))*.13
  const tx=side?lo-28:hi+28
  for(const [ax,ay,bx,by] of leaders){
   const sideA=(p,q)=>(tx-x)*(q-y)-(ty-y)*(p-x)
   const sideB=(p,q)=>(bx-ax)*(q-ay)-(by-ay)*(p-ax)
   if(sideA(ax,ay)*sideA(bx,by)<0&&sideB(x,y)*sideB(tx,ty)<0)score+=500
  }
  for(const [a,b,c,d,id] of occupied){
   const overlap=Math.max(0,Math.min(hi,b)-Math.max(lo,a))*Math.max(0,Math.min(ty+11,d)-Math.max(ty-11,c))
   score+=overlap*(id==='ui'?100:1)
  }
  if(score<penalty){best=ty;penalty=score}
 }
 const ty=best??preferred
 occupied.push([lo-3,hi+3,ty-15,ty+15,'ui'])
 return ty
}
