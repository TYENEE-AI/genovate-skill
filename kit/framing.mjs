// Padded box predicate adapted from anatomy kit/audit.mjs, MIT.
const overlaps=(a,b,pad)=>a.min.every((v,i)=>v-pad<=b.max[i]&&b.min[i]-pad<=a.max[i])
export function framing(views){
 const margins=views.map(v=>Math.min(v.bounds[0],v.bounds[1],1-v.bounds[2],1-v.bounds[3]))
 const silhouettes=views.map(v=>(v.bounds[2]-v.bounds[0])*(v.bounds[3]-v.bounds[1])*v.fill)
 const core=views.filter(v=>v.visible!=null)
 const crowded=[]
 for(const [i,v] of views.entries()){
   const box={min:v.bounds.slice(0,2),max:v.bounds.slice(2)}
   if(overlaps(box,{min:[.78,0],max:[1,.24]},.02))crowded.push(i)
 }
 return {minMargin:Math.min(...margins),occupancy:silhouettes,maxVoid:Math.max(...views.map(v=>1-v.fill)),
    occluded:core.filter(v=>v.visible<.2).map(({view,t})=>({view,t})),crowded}
}
