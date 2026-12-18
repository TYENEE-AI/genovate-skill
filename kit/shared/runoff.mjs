// Quasi-static drainage along connected channels on a morph surface.
// Position along the reachable path is limited by draw travel. No fluid inertia.
export function runoff(g,values,groups){
 const k=values[g.draw],tilt=(values[g.tilt]-.5)*1.3
 const count={caught:0,stalled:0,spill:0,moving:0}
 for(const row of g.channels){
  const at=i=>row.open[i].map((x,j)=>x+(row.closed[i][j]-x)*k)
  const head=p=>p[1]*Math.cos(tilt)+p[0]*Math.sin(tilt)
  let i=row.start,travel=k*row.start,point=at(i),state='moving'
  for(let n=0;n<row.open.length;n++){
   if(i===0){state='caught';break}
   if(i===row.open.length-1){state='spill';break}
   const a=at(i-1),b=at(i+1),inward=head(a)<head(b)
   const target=inward?a:b
   if(head(target)>=head(point)-.00001){state='stalled';break}
   if(travel<=0)break
   const u=Math.min(1,travel)
   point=point.map((x,j)=>x+(target[j]-x)*u)
   travel-=u
   if(u<1)break
   i+=inward?-1:1
  }
  count[state]++
  point[1]+=row.radius
  if(state==='spill')point[1]-=.32
  groups[row.drop+'.position']=point
 }
 return count
}
