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
 const host=part(root,'host','母岩')
 const {pulse}=c.coordination
 function prism(p,id,mat,r,h,n=6,t=.21){
  const geo=c.form.loft({rows:10,cols:n,up:[1,0,0],spine:u=>[.048*h*u*u,h*u,.031*h*u],section:(u,a)=>{
   const f=r*(.79+.22*sin(u*PI))*(1-.94*Math.max(0,(u-1+t)/t))
   return [f*cos(a),f*sin(a)]
  }})
  const o=place(p,id,geo,mat);geo.computeVertexNormals();return o
 }
 // Growth on one bank never consumes random numbers from the other.
 for(let j=0;j<31;j++){
  const x=j/30*4.1-2.05,z=.39*sin(j*.91)+.19*cos(j*3.1)
  const o=place(host,'geode'+j,new T.IcosahedronGeometry(.29+.14*sin(j)**2,0),j%4?rib:skin,x,-.11+.037*sin(j*2),z)
  o.rotation.set(j*.33,j*.89,j*.17);o.scale.set(1,.74,1.3)
 }
 const old=part(host,'old','老晶脉',[-1.34,0,0])
 prism(old,'trunk',skin,.37,2.81)
 for(let j=0;j<7;j++){
  const stem=group(old,'spur'+j,-.08,.23+j*.238,0)
  stem.rotation.set(.27*cos(j*2.2),j*.44,.77)
  prism(stem,'relict'+j,j%3?inlay:accent,.155,1.35-.08*j)
 }
 for(let j=0;j<g.forks;j++){
  const f=j/(g.forks-1),x=-.81+g.span*f,z=.36*cos(4*j)
  const trunk=part(host,'vein'+j,'沉积脉 '+(j+1),[x,0,z])
  const h=g.height*(.47+.58*sin(PI*f)**.65+.13*cos(j*5)),r=.17+.081*sin(j)**2
  trunk.rotation.set(.29*sin(j*5),j*.69,-g.angle*(.46+f*.53))
  prism(trunk,'stem'+j,skin,r,h,g.facets,g.taper)
  const start=g.delay*f+.017
  const active=u=>pulse(u,start,start+.18,start+.29,start+.49)
  key(trunk,'scale',(_,u)=>[1,1-g.swell*(1-active(u)),1])
  for(let k=0;k<g.buds;k++){
   const n=j+'x'+k,v=(k+.7)/(g.buds+1)
   const arm=group(trunk,'bud'+n,0,h*v,0)
   const a=2.39996*k+j*.4,small=g.angle+.21*v
   key(arm,'quaternion',(_,u)=>q(0,a,small+.32*active(Math.max(0,u-.04*v))))
   prism(arm,'crystal'+n,k%3===0?accent:inlay,r*.52,h*(.27+.13*cos(j+k)**2),g.facets,.35)
   for(let i=0;i<2;i++){
    const twig=group(arm,'salt'+n+'a'+i,0,.13*h,0)
    twig.rotation.z=i?.58:-.6
    prism(twig,'scale'+n+'a'+i,i?skin:inlay,r*.22,h*.16,5,.32)
   }
  }
 }
 return {viewer:{title:'脉石',name:'VEIN / 03',subtitle:'老晶脉固定在左岸，裂隙另一侧的侧枝依次探出。',stage:'atelier',accent:'#657438',camera:[.63,.48,1.45],art:{scale:1.22,heroSec:2.52,lighting:{rim:'#ccffcc',key:'#ffe7bd',edge:2.4}},focusId:'old',detailId:'bud1x0',detailScale:3.9,defaultClip:'Cycle',peakSec:2.64,actions:[{clip:'Cycle',id:'run',label:'观察生长',feedback:'追踪两条晶脉的分叉次序。',startSec:0,peakSec:2.64}],beats:[[0,'沉积'],[1,'分裂'],[2.6,'结晶'],[4.4,'退潮']]},checks:[{part:'vein0',path:'scale',times:[0,1.36],min:.15}]}
}