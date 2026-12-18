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
 function capShell(p,id,mat,at,[w,h,l],arc,taper){
   const geo=c.form.panel((u,v,d)=>{
    const a=arc*(2*v-1),k=(1+taper*(2*u-1))*(.84+.16*sin(PI*u))
    return [(w*k+d)*sin(a),(h*k+d)*cos(a),l*(u-.5)+.16*l*cos(a)]
   },{rows:c.proxy?9:24,cols:c.proxy?8:18,thickness:.12*Math.min(w,h,l)})
   return place(p,id,geo,mat,...at)
 }
 const {layout,radius:R,gauge:w}=g
 const keel=unit(root,'keel','承载龙骨',[0,0,0])
 const wheels=layout===0?[[-w,0,0,R],[w,0,0,R]]:layout===1?[[-w,-.49*R,.67*R,R*.51],[w,-.49*R,.67*R,R*.51],[0,-.49*R,-.95*R,R*.51]]:[[w,0,0,R]]
 const phase=u=>tau*u+g.balance*sin(2*tau*u)
 function drum(p,id,mat,r,h,x,y,z,hole=0){const o=axle(p,id,mat,r,h,[x,y,z],hole);o.rotation.z=PI/2;return o}
 drum(keel,'axle',alloy,.095,2*w-.4,0,0,0)
 for(const s of [-1,1]){
  const n=s<0?'L':'R'
  drum(keel,'drive'+n,rib,.217,.3,.65*s,0,0,.105)
  ring(keel,'seal'+n,accent,.196,.021,[.791*s,0,0],'x')
  for(let i=0;i<3;i++){
   const z=(i-1)*.11
   line(keel,'stay'+n+i,i===1?accent:rib,[[s*.7,0,z],[s*.55,.35,z-.15],[s*.23,.64,z-.025],[0,.68,z]],.034)
  }
 }
 for(const [i,[x,y,z,r]] of wheels.entries()){
  const s=x<0?-1:1,n=String(i),d=g.tread*(layout===1?.76:1)
  if(layout===1)line(keel,'fork'+i,alloy,x===0?[[-.48,0,0],[-.49,y*.6,z*.45],[-.48,y,z],[ -d*.59,y,z]]:[[x*.64,0,0],[x*.676,y*.56,z*.54],[x*.736,y*.932,z*.922],[x-s*(d*.54+.02),y,z]],.054)
  const wheel=unit(keel,'wheel'+n,x===0?'后滚架':(s<0?'左':'右')+'轮架',[x,y,z],[s,0,0],1,[.152,.19],{sync:'wheels',spin:{axis:'x',rate:-.38}})
  key(wheel,'quaternion',(_,u)=>q(phase(u),0,0))
  drum(wheel,'carrier'+i,alloy,r*.21,d*1.14,0,0,0,.097)
  drum(wheel,'brake'+i,skin,r*.285,d*.47,0,0,0,r*.221)
  for(let k=0;k<2;k++){
   const side=k?1:-1
   ring(wheel,'rim'+n+k,alloy,r*.892,.031,[side*d*.39,0,0],'x')
   ring(wheel,'band'+n+k,accent,r*.857,.014,[side*d*.39,0,0],'x')
  }
  for(let j=0;j<g.spokes;j++){
   const id=n+'a'+j,p=group(wheel,'arc'+id)
   p.rotation.x=tau*j/g.spokes
   const arc=(u,v,h=0)=>[s*(h+d*(.19+.18*sin(PI*u))),r*(.18+.72*u),r*(.016+g.stays*sin(PI*u)*.54+(v-.5)*(.135-.06*u))]
   plate(p,'web'+id,j%3===0?accent:skin,arc,d*.15,18,5)
   line(p,'truss'+id,rib,[[0,r*.21,0],[-s*d*.23,r*.55,-r*.065],[-s*d*.39,r*.89,-.07*r]],.038)
   line(p,'edge'+id,alloy,Array.from({length:11},(_,k)=>arc(k/10,.94)),.013)
   drum(p,'bush'+id,inlay,r*.041,d*.9,0,r*.23,.065*r)
  }
  for(let j=0;j<g.pads;j++){
   const id=n+'x'+j,p=group(wheel,'bogie'+id),len=(r-.06)*tau/g.pads
   p.rotation.x=tau*j/g.pads
   block(p,'pad'+id,[d,.098,len*.88],.024,rib,[0,r-.049,0])
   block(p,'tread'+id,[d*.974,.069,len*.71],.016,j%5?skin:accent,[0,r-.119,0])
   drum(p,'rivet'+id,alloy,.033,.026,s*d*.505,r-.103,0)
   if(!c.proxy)block(p,'cleat'+id,[d*.68,.022,len*.23],.008,inlay,[0,r-.003,0])
  }
  const cap=unit(keel,'cap'+n,'轮毂锁环 '+(i+1),[x+s*d*.7,y,z],[s,0,0],0,[.29,.33])
  drum(cap,'mask'+n,skin,.287,.077,0,0,0,.122)
  drum(cap,'recess'+n,rib,.117,.08,0,0,0)
  for(let j=0;j<8;j++)drum(cap,'bolt'+n+j,alloy,.023,.015,s*.04,.221*cos(j*PI/4),.221*sin(j*PI/4))
 }
 const cabin=unit(keel,'cabin','测绘吊舱',[0,0,.23],[0,0,1],2,[.16,.21])
 key(cabin,'quaternion',(_,u)=>q(-g.damping*sin(2*phase(u)),0,0))
 capShell(cabin,'fairing',skin,[0,.04,g.beam*.43],[.49,.34,g.beam],1.44,-.21)
 pod(cabin,'mirror',rib,[0,0,g.beam*.64],[.41,.245,g.beam*.51])
 const sensor=group(cabin,'sensor',0,.015,g.beam)
 key(sensor,'quaternion',(_,u)=>q(.12*sin(tau*u),g.scan*sin(tau*u),0))
 for(let k=-1;k<2;k++){
  const id='eye'+(k+1)
  ring(sensor,id,alloy,.089,.015,[k*.192,0,.192])
  pod(sensor,id+'glass',c.mat(0x152934,.51,.13,0x08294a),[k*.192,0,.166],[.086,.086,.064])
 }
 const ballast=unit(keel,'ballast','配重与姿态环',[0,-.13,-.15],[0,-1,0],3,[.11,.16])
 key(ballast,'quaternion',(_,u)=>q(g.damping*sin(2*phase(u)-.43),0,.06*sin(phase(u))))
 for(let j=0;j<2;j++){
  const x=(j?1:-1)*.198
  line(ballast,'tether'+j,alloy,[[x,0,0],[x,-g.mass*.55,-.13],[x,-g.mass,-.19]],.034)
 }
 block(ballast,'weight',[.66,.29,.43],.092,rib,[0,-g.mass,-.19])
 for(let i=0;i<6;i++)block(ballast,'fin'+i,[.038,.318,.44],.014,i%3?inlay:accent,[(i-2.5)*.088,-g.mass,-.19])
 const lid=unit(keel,'canopy','光伏弧盖',[0,.71,0],[0,1,0],0,[.14,.18])
 capShell(lid,'cowl',skin,[0,0,0],[.68,.198,1.09],1.47,-.21)
 ring(keel,'service',alloy,.31,.03,[0,0,-.22],'x')
 // Panels conform to the compound canopy. The standoff follows the actual arc.
 const curve=(u,a,d)=>{const t=(1-.21*(2*u-1))*(.84+.16*sin(PI*u));return [(.68*t+d)*sin(a),(.198*t+d)*cos(a),1.09*(u-.5)+.1744*cos(a)]}
 for(let i=0;i<9;i++)for(let side of [-1,1]){
  const n=i+(side<0?'L':'R')
  plate(lid,'cell'+n,i===2?accent:rib,(u,v,h)=>curve(.062+i*.098+u*.086,side*(.058+.87*v),.026+h),.012,6,8)
 }
 for(const side of [-1,1]){
  const n=side<0?'L':'R'
  line(lid,'lip'+n,alloy,Array.from({length:14},(_,j)=>curve(j/13,side*1.27,.015)),.016)
  for(let i=0;i<6;i++)pod(lid,'tab'+n+i,accent,curve(.12+i*.15,side*1.12,.02),[.024,.023,.024])
  line(keel,'return'+n,inlay,[[side*.65,.12,.09],[side*.34,.36,.37],[side*.16,.57,.32],[0,.68,.08]],.022)
 }

 return {viewer:{title:'子午仪',name:'MERIDIAN / 05',subtitle:'外圈越过盐壳，低悬配重反向摆动，前舱扫描地表。',stage:'atelier',accent:'#c74624',camera:[1.6,.71,1.43],art:{scale:1.18,lighting:{rim:'#ffe6cd',environment:.79}},focusId:'keel',detailId:'carrier0',detailScale:4,defaultClip:'Cycle',peakSec:1.5,actions:[{clip:'Cycle',id:'run',label:'翻滚测绘',feedback:'轮架绕舱体运行，配重滞后摆动。',startSec:0,peakSec:1.5}],beats:[[0,'触地'],[1.5,'前视'],[3,'回正'],[4.5,'侧扫']]},checks:[{part:'wheel0',times:[0,1.5],min:40}],inspection:{schema:'genovate.inspection/1',global:{reference:'keel',groups,pose:{clip:'Cycle',time:0},direction:[.62,.66,1],labels:['wheel0','cap0','canopy','ballast','cabin']}}}
}
