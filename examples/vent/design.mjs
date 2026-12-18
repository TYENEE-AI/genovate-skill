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
 const N=g.rays,R=g.radius,L=g.length
 const rootlet=unit(root,'siphon','压力环与褶幕',[0,0,0])
 groups[0].nodes=[]
 const glow=c.mat(0xffd283,.09,.23,0xd65824)
 ring(rootlet,'lip',rib,R,.116,[0,0,0],'y')
 ring(rootlet,'edge',accent,R,.035,[0,.111,0],'y')
 const disk=unit(rootlet,'disk','筛盘',[0,.21,0],[0,1,0],1,[.12,.2])
 key(disk,'position',(_,u)=>[0,.23+g.pulse*(.5+.5*sin(tau*u)),0])
 axle(disk,'mouth',rib,R*.74,.13,[0,0,0],R*.47)
 for(let i=0;i<26;i++){
  const a=tau*i/26
  pod(disk,'glass'+i,i%3?accent:glow,[R*.64*cos(a),.07,R*.64*sin(a)],[.037,.072,.037])
 }
 const cup=unit(rootlet,'cup','滤芯',[0,-.27,0],[0,-1,0],2,[.18,.24])
 pod(cup,'bulb',rib,[0,0,0],[R*.82,.42,R*.82])
 for(let i=0;i<16;i++){
  const p=group(cup,'arch'+i);p.rotation.y=i*tau/16
  line(p,'wire'+i,i%4?accent:glow,[[.32*R,-.38,0],[.71*R,-.24,0],[.86*R,-.08,0],[.81*R,.16,0]],.018)
 }
 const crown=unit(rootlet,'crown','触流须',[0,.48,0],[0,1,0],0,[.28,.33])
 ring(crown,'collar',inlay,R*.42,.059,[0,0,0],'y')
 for(let i=0;i<15;i++){
  const a=tau*i/15,h=g.gill*(.69+.28*cos(i*2.6))
  const stem=group(crown,'stem'+i,R*.42*cos(a),0,R*.42*sin(a))
  line(stem,'hair'+i,i%2?glow:inlay,[[0,0,0],[.084,h*.36,-.083],[.12,h*.84,.06],[.16,h,.15]],.012)
  pod(stem,'spore'+i,accent,[.16,h,.15],[.032,.066,.029])
  key(stem,'quaternion',(_,u)=>q(.31*sin(tau*u-a),-a,.29*cos(tau*u-a)))
 }
 for(let j=0;j<N;j++){
  const a=tau*j/N,radial=r=>[r*cos(a),0,-r*sin(a)]
  const base=group(rootlet,'root'+j,...radial(R));base.rotation.y=a
  const field=(u,v,d)=>{const x=R+u*L,b=(v-.5)*tau/N*(.73+.22*sin(u*PI)),h=g.bow*sin(1.57*PI*u)+(.035+.051*u)*sin(g.folds*tau*v+.4*u)+d
   return [x*cos(b)-R,h,x*sin(b)]}
  const clamp=c.bone(base,'fixed'+j,[0,0,0]),b=[],seg=5
  for(let k=0;k<=seg;k++){
   const o=c.bone(b.at(-1)??base,'bone'+j+'x'+k,[k?L/seg:0,0,0]);b.push(o)
   const bend=u=>g.sweep*sin(tau*u-a-g.delay*k)
   key(o,'quaternion',(_,u)=>q(.053*sin(tau*u-k*.42-a),0,(k?.21:.47)*bend(u)+(k?.045:-.12)))
   if(k<seg){
    const r=.022*(1-.13*k),y=t=>field(t,.5,.017)[1]
    line(o,'ray'+j+'x'+k,k%2?glow:rib,[[0,y(k/seg),0],[L/(seg*2),y((k+.5)/seg),0],[L/seg,y((k+1)/seg),0]],r,8)
   }else pod(o,'seed'+j,glow,[0,field(1,.5,.017)[1],0],[.096,.049,.051])
  }
  const geo=c.form.panel((u,v,d)=>{const [x,y,z]=field(u,v,d)
   return [(R+x)*cos(a)+z*sin(a),y,-(R+x)*sin(a)+z*cos(a)]
  },{thickness:.024,rows:c.proxy?10:26,cols:c.proxy?14:42,reverse:true})
  const name='membrane'+j
  c.skin(root,name,geo,j%4?skin:inlay,[clamp,...b],(x,y,z)=>{
   const f=Math.min(seg,Math.max(0,(Math.hypot(x,z)-R)*seg/L)),k=Math.min(seg-1,Math.floor(f))
   const t=Math.min(1,f*2.8)
   return [[0,1-t],[k+1,(1-f+k)*t],[k+2,(f-k)*t]]
  })
  groups[0].nodes.push(name)
  const plateGeo=c.form.panel((u,v,d)=>[u*.35-.07,.093+.06*sin(PI*u)+d,.285*(v-.5)*(.72+.28*sin(PI*u))],{rows:12,cols:8,thickness:.027,reverse:true})
  place(base,'rootGuard'+j,plateGeo,accent)
 }
 const field={count:N,delay:.088,decay:.36,title:'压力与褶缘',sites:[{part:'siphon',track:'bone0x5',index:0,input:'rim',label:'提拉膜缘',tap:true,anchor:[0,.01,0]},{part:'disk',index:0,input:'pore',label:'改变腔压',travel:.65}],actions:[]}
 field.edges=Array.from({length:N},(_,j)=>[[j,(j+1)%N],[(j+1)%N,j]]).flat()
 for(let j=0;j<N;j++)for(let k=0;k<6;k++)field.actions.push({node:'bone'+j+'x'+k,index:j,amount:k===0?.31:.084,delay:.018*(5-k)})
 field.actions.push({node:'disk',path:'position',axis:[0,1,0],amount:.26,index:0})
 return {field,viewer:{title:'潮汐筛',name:'VENT / 02',subtitle:'向上拉动膜缘，或按压筛盘。热泉扰动压腔，沿环口排列的褶膜逐片收拢。',stage:'eclipse',accent:'#ffab79',camera:[.31,1.09,1.18],art:{scale:1.23,heroSec:1.73,lighting:{key:'#ffdbb4',rim:'#b4a1ff',edge:2.6,environment:.58}},focusId:'siphon',detailId:'rootGuard2',detailScale:4,defaultClip:'Cycle',peakSec:1.5,actions:[{clip:'Cycle',id:'run',label:'滤食波',feedback:'看内圈的起伏如何传到褶幕边缘。',startSec:0,peakSec:1.5}],beats:[[0,'来流'],[1.5,'收束'],[3,'过滤'],[4.5,'复张']]},checks:[{part:'bone0x0',times:[0,1.5],min:5}],inspection:{schema:'genovate.inspection/1',global:{reference:'siphon',groups,direction:[.14,.41,1],pose:{clip:'Cycle',time:0},labels:['siphon','crown','disk','cup']}}}
}
