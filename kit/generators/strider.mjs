import {servicePack} from './service-pack.mjs'
import {runningGear} from './running-gear.mjs'
// Reusable walking carriage, derived from the Cairn demonstrator.
export function strider(c,{deck,unit,palette,stations,reach,rootWidth=.93,heavy=true}){
 const {sin,cos,PI}=Math
 const {T,mech:{group,place,axle,joint,line},fab:{block}}=c
 const {skin,rib,accent,inlay,alloy}=palette,legs=[],n=stations.length
 const ring=(p,id,m,r,d,at)=>place(p,id,new T.TorusGeometry(r,d,6,32),m,...at)
 for(const [i,z] of stations.entries())for(let k=0;k<2;k++){
   const s=k?1:-1,id=legs.length,hip=[s*rootWidth,-.05,z],A=1.08,B=1.49
   const h=unit(deck,'leg'+id,'承重足 '+(id+1),hip,[s,.04,(i-(n-1)/2)*.28],1+i%2,[.145,.2])
   const a=group(h,'femur'+id,.18,0,0),b=group(a,'knee'+id,A,0,0),pad=group(b,'pad'+id,B,0,0)
   joint(h,'hub'+id,.155,alloy,rib,'y')
   block(h,'base'+id,[.21,.148,.23],.035,rib,[.113,0,0])
   joint(a,'cam'+id,.161,alloy,accent,'z')
   joint(b,'joint'+id,.207,rib,alloy,'z')
   ring(b,'seal'+id,accent,.145,.019,[0,0,.221])
   block(a,'arm'+id,[A*.92,.23,.255],.062,rib,[A*.5,0,0])
   for(let j=0;j<2;j++){
    block(a,'cheek'+id+'x'+j,[A*.71,.27,.039],.015,skin,[A*.5,.018,(j-.5)*.292])
    block(b,'rod'+id+'x'+j,[B*.87,.136,.082],.03,alloy,[B*.5,0,(j-.5)*.201])
    line(a,'hose'+id+'x'+j,j?accent:rib,[[.07,.07,(j-.5)*.22],[.29,.24,(j-.5)*.19],[.74,.24,(j-.5)*.19],[1,.122,(j-.5)*.22]],.026)
   }
   if(c.genome?.accessBay&&i===n-1)servicePack(c,a,'bay'+(s>0?'R':'L'),palette,c.genome.accessBay===2)
   if(c.genome?.serviceGear)runningGear(c,{a,b,h,pad,id,front:i===n-1,rear:i===0,side:s,palette,B})
   else place(b,'shield'+id,c.form.panel((u,v,d)=>{const t=(v-.5)*PI*.96,r=.211*(1-.38*u)+d;return [.13+1.06*u,r*cos(t),r*sin(t)]},{rows:12,cols:12,thickness:.044,reverse:true}),skin)
   for(let j=0;j<4;j++)block(b,'rack'+id+'x'+j,[.076,.13,.23],.02,j===1?accent:rib,[.862+j*.119,0,0])
   joint(pad,'toe'+id,.112,rib,accent,'z')
   block(pad,'shoe'+id,[.46,.151,.475],.061,rib,[0,-.136,0])
   for(let j=0;j<4;j++)block(pad,'tread'+id+'x'+j,[.444,.056,.072],.015,inlay,[0,-.22,(j-1.5)*.108])
   const rod=group(a,'piston'+id,.38,-.16,0),tube=group(a,'sleeve'+id)
   axle(rod,'chrome'+id,alloy,.052,.693,[0,.3465,0])
   axle(tube,'pump'+id,accent,.079,.585,[0,.2925,0],.054)
   for(let j=0;j<2;j++)axle(tube,'collar'+id+'x'+j,rib,.089,.061,[0,.052+j*.48,0],.053)
   legs.push({h,a,b,pad,rod,tube,hip,foot:[s*(rootWidth+reach),-1.69,z],lengths:[.18,A,B],weight:1+.24*Math.cos(i),phase:((i+k)%2)*.5+i*.028,bend:-1})
 
   if(heavy){
    const fore=i===n-1,back=!i,w=fore?.31:back?.29:.26
    const surface=(u,v,d)=>{
     const t=(v-.5)*2.6,r=(.69+.31*Math.sin(Math.PI*u))*(w+d)
     return [.07+.91*u,.08+r*Math.cos(t),r*Math.sin(t)]
    }
    place(a,'arch'+id,c.form.panel(surface,{rows:10,cols:14,thickness:.037,reverse:true}),i%3===1?accent:skin)
    for(let l=0;l<(fore?5:3);l++){
     const t=.2+l*(fore?.144:.25)
     line(a,'rail'+id+'e'+l,l===0?accent:rib,Array.from({length:12},(_,j)=>surface(t,.19+.62*j/11,.023)),.016,10)
    }
    for(const side of [-1,1]){
     const label=id+(side>0?'o':'i')
     axle(pad,'toePin'+label,alloy,.052,.115,[0,-.1,.174*side])
     block(pad,'claw'+label,[fore?.49:.386,.105,.119],.036,fore?accent:skin,[fore?.178:.125,-.159,.174*side]).rotation.z=-.14
     const anchor=group(b,'lug'+label,.54,0,.15*side)
     joint(anchor,'eye'+label,.077,alloy,rib)
     block(b,'gussetFoot'+label,[.196,.046,.04],.008,inlay,[.55,-.025,.125*side])
    }
    for(let l=0;l<5;l++)axle(tube,'packing'+id+'s'+l,alloy,.084,.016,[0,.155+l*.037,0],.054)
   }
 }
 function bind(solver){
  c.coordination.bind(c,solver,add=>{
   add(deck,'position',v=>v.shift)
   for(const [i,{h,a,b,pad,rod,tube}] of legs.entries()){
    const ch=(node,path,f)=>add(node,path,v=>f(v.joints[i]))
    ch(h,'quaternion',j=>c.q(0,j.yaw,0));ch(a,'quaternion',j=>c.q(0,0,j.pitch))
    ch(b,'quaternion',j=>c.q(0,0,j.elbow));ch(pad,'quaternion',j=>c.q(0,0,-j.pitch-j.elbow))
    const end=j=>[1.08+.54*Math.cos(j.elbow),.54*Math.sin(j.elbow),0]
    ch(rod,'quaternion',j=>c.coordination.linkage([.38,-.16,0],end(j)).rotation)
    ch(tube,'position',end);ch(tube,'quaternion',j=>c.coordination.linkage(end(j),[.38,-.16,0]).rotation)
   }
  })
 }
 return {legs,bind}
}

