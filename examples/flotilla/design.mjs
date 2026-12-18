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
 const N=g.count,points=[]
 for(let j=0;j<N;j++){
  const col=j%5,row=Math.floor(j/5)
  points.push([(col-2)*1.39*g.spacing+.51*sin(row*2.11),.28*sin(j*2.12)+.25*row-.4,((row-1)*1.54+sin(col*1.66)*.52)*g.depth])
 }
 const relay=c.body.relay(points,0,1,4),max=Math.max(...relay)
 if(!isFinite(max))throw Error('当前团簇无法传递')
 const lit=c.mat(0xefffca,.16,.18,0x95ff32),glass=c.mat(0x282037,.46,.09,0x200838)
 const {pulse,follow}=c.coordination
 for(let j=0;j<N;j++){
  const n=String(j),a=points[j],r=g.radius*(1+.16*cos(j*2))
  const unit=part(root,'relay'+n,'转发站 '+(j+1),a)
  const on=.034+relay[j]*g.relay/max
  const signal=u=>pulse(u,...(c.envelope?c.envelope(j,N):[on,on+.088,on+.196,on+.34]))
  const trailing=follow(signal,.022,.063)
  key(unit,'position',(_,u)=>[a[0]+.09*sin(tau*u+2*j),a[1]+g.float*sin(tau*u+j*1.5)+g.lift*signal(u),a[2]+.17*cos(tau*u+j)])
  key(unit,'quaternion',(_,u)=>q(.28*sin(tau*u+j),j*.29+.42*trailing(u),.23*cos(2*tau*u+j)))
  axle(unit,'housing'+n,rib,r*.81,.139,[0,0,0],r*.43)
  ring(unit,'bezel'+n,inlay,r*.78,.029,[0,.075,0],'y')
  ring(unit,'signal'+n,lit,r*.67,.012,[0,-.068,0],'y')
  const prism=group(unit,'prism'+n,0,.096,0)
  key(prism,'position',(_,u)=>[0,.09+r*1.31*trailing(u),0])
  place(prism,'splitter'+n,new T.OctahedronGeometry(.56*r),accent)
  axle(prism,'post'+n,alloy,r*.098,r*1.43,[0,-r*.8,0])
  pod(unit,'iris'+n,glass,[0,-r*.41,0],[.61*r,.5*r,.61*r])
  for(let i=0;i<g.petals;i++){
   const id=n+'x'+i,h=group(unit,'radial'+id)
   h.rotation.y=i*tau/g.petals
   const leaf=group(h,'panel'+id,r*.8,0,0)
   key(leaf,'quaternion',(_,u)=>q(.12*trailing(u),0,-.45+g.liftAngle*signal(u)))
   const p=(u,v,d=0)=>[r*g.span*1.5*u,d+.036*sin(PI*u)+.07*u*u,(v-.5)*r*(.57+.46*sin(PI*u))*(1-.63*u)]
   plate(leaf,'blade'+id,i%2?skin:inlay,p,.03,12,5)
   line(leaf,'rail'+id,rib,Array.from({length:7},(_,k)=>p(k/6,.048)),.013)
   pod(leaf,'tip'+id,lit,p(1,.5),[.031,.023,.029])
  }
 }
 const field={title:'回声与中继',count:N,delay:g.network?.delay??.091,decay:.108,bridge:2,switchNode:'relay2',sites:[0,4].map(index=>({part:'relay'+index,index,input:'touch'+index,track:'prism'+index,label:'拨动棱镜 '+(index+1),tap:true})),actions:[],edges:[]}
 for(let index=0;index<N;index++){
  if(index)field.edges.push([index<=2?index-1:2+Math.floor((index-3)/2),index])
  field.actions.push({index,node:'prism'+index,path:'position',axis:[0,1,0],amount:.54})
  for(let i=0;i<g.petals;i++)field.actions.push({index,node:'panel'+index+'x'+i,amount:1.18,delay:.056})
 }
 return {field,viewer:{title:'回声群',name:'FLOTILLA / 04',subtitle:'按住棱镜，断开或恢复中继。第一枚棱镜升起，同伴依次接力。近处先亮，远端随后翻开。',stage:'eclipse',accent:'#c9fb83',camera:[.35,1.18,1.28],art:{heroSec:1.91,scale:1.26,lighting:{key:'#f7e7fa',rim:'#e0dcff',fill:'#d2c7ff',bounce:.89}},focusId:'relay0',detailId:'prism7',detailScale:5,defaultClip:'Cycle',peakSec:2,actions:[{clip:'Cycle',id:'run',label:'传递光脉冲',feedback:'邻居较少时，远端需要更久才能接到脉冲。',startSec:0,peakSec:2}],beats:[[0,'等待'],[.3,'起振'],[1.61,'传播'],[3.7,'收束']]},checks:[{part:'prism0',path:'position',times:[0,.99],min:.09}]}
}
