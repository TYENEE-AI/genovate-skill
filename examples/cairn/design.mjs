export function build(c){
 const {root,T,genome:g,key,q,mech:m,body:{tau}}=c,{sin,cos,PI,sqrt}=Math
 const {part,group,pod,armor,plate,axle,line,joint,place}=m,{block}=c.fab
 const [skin,rib,accent,inlay]=['skin','rib','accent','inlay'].map(id=>c.paint(id))
 const alloy=m.alloy('titanium','turned',[.54,.57,.59],.78,.28)
 const ring=(p,id,mat,r,d,at=[0,0,0],axis='z')=>{
  const o=place(p,id,new T.TorusGeometry(r,d,c.proxy?5:10,c.proxy?28:68),mat,...at)
  if(axis==='x')o.rotation.y=PI/2
  if(axis==='y')o.rotation.x=PI/2
  return o
 }
 const groups=[],labels=[]
 function unit(p,id,label,at,axis,order,travel,more={}){
  const o=part(p,id,label,at)
  groups.push({id,label,parts:[id],axis,order,fixed:!axis,travel,...more})
  return o
 }

 const deck=unit(root,'deck','承重中梁',[0,0,0]),n=[3,2,4][g.layout],length=n*1.28
 const legs=[]
 block(deck,'beam',[1.44,.51,length],.12,rib,[0,0,0])
 for(let k=0;k<2;k++){
  const s=k?1:-1
  block(deck,'runner'+k,[.17,.32,length-.18],.042,alloy,[s*.72,-.12,0])
  const liner=c.form.panel((u,v,d)=>[s*(.624+.07*sin(PI*v)+d),.2+.54*v,length*(u-.5)*.92],{rows:20,cols:10,thickness:.042,reverse:s>0})
  place(deck,'firewall'+k,liner,inlay)
  for(let j=0;j<10;j++)block(deck,'gusset'+k+j,[.083,.44,.053],.012,rib,[s*.702,.42,(j-4.5)*length*.085]).rotation.x=j%2?.37:-.37
  line(deck,'pipe'+k,accent,[[s*.73,.25,-length*.49],[s*.76,.28,-length*.4],[s*.76,.28,length*.41],[s*.58,.14,length*.48]],.037)
 }
 for(let i=0;i<n;i++){
  const z=1.28*(i-(n-1)/2)
  const cap=unit(deck,'cap'+i,'检修舱盖 '+(i+1),[0,.27,z],[0,1,.24*(i-1)],0,[.16,.22])
  const shell=(u,v,h)=>{const a=(v-.5)*2.84,k=1+.06*sin(PI*u)-.079*u
   return [(k*.899+h)*sin(a),(.22+(g.hood*k+h)*cos(a)),(u-.5)*1.18+.075*cos(a)]}
  place(cap,'hood'+i,c.form.panel(shell,{rows:14,cols:24,thickness:.069}),skin)
  for(let j=0;j<2;j++){
   const u=j?.965:.035
   line(cap,'trim'+i+j,j?inlay:rib,Array.from({length:26},(_,k)=>shell(u,k/25,.035)),.021)
   block(deck,'stud'+i+j,[.116,.45,.21],.029,rib,[(j-.5)*1.64,.36,z])
  }
  for(let j=0;j<7;j++)plate(cap,'vent'+i+j,j===0?accent:rib,(u,v,d)=>shell(.14+j*.104+u*.059,.374+v*.252,.048+d),.027,3,10)
  axle(deck,'cell'+i,alloy,.499,.44,[0,.45,z],.19)
  ring(deck,'cellRing'+i,accent,.36,.028,[0,.667,z],'y')
  for(let k=0;k<2;k++){
   const s=k?1:-1,id=legs.length,hip=[s*.93,-.05,z],A=1.08,B=1.49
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
   place(b,'shield'+id,c.form.panel((u,v,d)=>{const t=(v-.5)*PI*.96,r=.211*(1-.38*u)+d;return [.13+1.06*u,r*cos(t),r*sin(t)]},{rows:12,cols:12,thickness:.044,reverse:true}),skin)
   for(let j=0;j<4;j++)block(b,'rack'+id+'x'+j,[.076,.13,.23],.02,j===1?accent:rib,[.862+j*.119,0,0])
   joint(pad,'toe'+id,.112,rib,accent,'z')
   block(pad,'shoe'+id,[.46,.151,.475],.061,rib,[0,-.136,0])
   for(let j=0;j<4;j++)block(pad,'tread'+id+'x'+j,[.444,.056,.072],.015,inlay,[0,-.22,(j-1.5)*.108])
   const rod=group(a,'piston'+id,.38,-.16,0),tube=group(a,'sleeve'+id)
   axle(rod,'chrome'+id,alloy,.052,.693,[0,.3465,0])
   axle(tube,'pump'+id,accent,.079,.585,[0,.2925,0],.054)
   for(let j=0;j<2;j++)axle(tube,'collar'+id+'x'+j,rib,.089,.061,[0,.052+j*.48,0],.053)
   legs.push({h,a,b,pad,rod,tube,hip,foot:[s*(.93+g.reach),-1.69,z],lengths:[.18,A,B],phase:((i+k)%2)*.5+i*.029,bend:-1})
  }
 }
 const cab=unit(deck,'cab','前置测量舱',[0,.036,length*.5+.28],[0,0,1],3,[.15,.2])
 block(cab,'nose',[1.36,.68,.592],.15,skin,[0,0,0])
 block(cab,'window',[1.08,.286,.183],.07,rib,[0,.066,.262])
 for(let i=0;i<5;i++){
  const x=(i-2)*.19
  ring(cab,'optic'+i,alloy,.078,.014,[x,.064,.352])
  pod(cab,'lens'+i,c.mat(0x183136,.44,.11,0x005966),[x,.064,.357],[.068,.068,.036])
 }
 function pose(walk){
  const solve=c.coordination.walker(legs,{stride:g.stride,height:g.lift,cycles:3,sway:.054,bob:.047})
  const from=u=>{if(walk)return solve(u)
   const shift=[0,-.32*c.coordination.pulse(u,.03,.37,.66,.95),0]
   return {shift,joints:legs.map(l=>c.body.limb(l.foot.map((x,k)=>x-l.hip[k]-shift[k]),l.lengths,-1))}
  }
  c.coordination.bind(c,from,add=>{
   add(deck,'position',v=>v.shift)
   for(const [i,{h,a,b,pad,rod,tube}] of legs.entries()){
    const ch=(node,path,f)=>add(node,path,v=>f(v.joints[i]))
    ch(h,'quaternion',j=>q(0,j.yaw,0));ch(a,'quaternion',j=>q(0,0,j.pitch))
    ch(b,'quaternion',j=>q(0,0,j.elbow));ch(pad,'quaternion',j=>q(0,0,-j.pitch-j.elbow))
    const end=j=>[1.08+.54*cos(j.elbow),.54*sin(j.elbow),0]
    ch(rod,'quaternion',j=>c.coordination.linkage([.38,-.16,0],end(j)).rotation)
    ch(tube,'position',end);ch(tube,'quaternion',j=>c.coordination.linkage(end(j),[.38,-.16,0]).rotation)
   }
  })
 }
 pose(true);c.motion('Settle',6,()=>pose(false))
 const actions=['Cycle','Settle'].map((clip,i)=>({clip,beats:i?[[0,'驻停'],[2,'下沉'],[4,'起升']]:undefined,id:i?'lower':'run',label:i?'停步卸载':'重载行进',feedback:i?'观察足垫固定，液压筒回缩。':'承重交接带动泵站横移。',startSec:0,peakSec:i?3:1.5}))
 return {viewer:{title:'砾塔',name:'CAIRN / 06',subtitle:'在冻土上移动的泵站。停步时全足锁定，负重梁下沉。',stage:'atelier',accent:'#a34a1d',camera:[1.4,.68,1],art:{scale:1.26,lighting:{environment:.72}},focusId:'deck',detailId:'pump1',detailScale:4,defaultClip:'Cycle',peakSec:1.5,actions,beats:[[0,'负重'],[1,'换步'],[2,'释放'],[4,'再承重']]},checks:actions.map(({clip})=>({clip,part:'knee0',times:[0,1.5],min:1})),inspection:{schema:'genovate.inspection/1',global:{reference:'deck',groups,pose:{clip:'Settle',time:0},direction:[.52,.98,1],labels:['deck','cab','leg1','leg3','cap0']}}}
}
