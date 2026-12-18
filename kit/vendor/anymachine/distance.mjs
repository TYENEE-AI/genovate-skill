// apekshik/anymachine d7b9bbdba880cad7ea654f561956b08ac1252d23 backpacks/scripts/glb_pose_distance.py · MIT, see THIRD_PARTY_NOTICES.md
// Adapted to model units and bounded, potentially reordered point samples.
export function comparePose(a,b,span=1){
 if(![a,b].every(x=>x.length&&x.length<=4096&&x.every(p=>p.length===3&&p.every(Number.isFinite)))||!(span>0))throw Error('Invalid pose')
 const stats=(x,y)=>{
  const distances=x.map(p=>{let best=Infinity;for(const q of y)best=Math.min(best,(p[0]-q[0])**2+(p[1]-q[1])**2+(p[2]-q[2])**2);return Math.sqrt(best)/span}).sort((a,b)=>a-b)
  return {median:distances[Math.floor(distances.length*.5)],p99:distances[Math.floor(distances.length*.99)],max:distances.at(-1)}
 }
 const forward=stats(a,b),reverse=stats(b,a)
 return {forward,reverse,worst:Math.max(forward.max,reverse.max)}
}
