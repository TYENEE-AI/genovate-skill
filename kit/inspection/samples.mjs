// Adapted from Anatomy audit.mjs explodeStates: uniform, prefix, release and mid-return samples.
export function samples(groups,steps=12){
 const times=new Set(Array.from({length:steps+1},(_,i)=>i/steps))
 for(const {phase:[a,b]} of groups)for(const u of [a,b,(a+b)/2,a+.72*(b-a)])times.add(u)
 const forward=[...times].sort((a,b)=>a-b)
 return {forward,reverse:[...forward].reverse(),scrub:[0,.25,.63,.32,.83,.45,1,.54,0]}
}
