export function build(c){
 const {root,T,genome:g,key,q,mech:{part,group,plate,line,place},body:{tau}}=c
 const [skin,rib,accent,inlay]=['skin','rib','accent','inlay'].map(cn=>c.paint(cn))
 const {sin,cos,PI}=Math,R=g.aperture+.16,N=g.rays,groups=[],edges=[]
 const rim=part(root,'rim','收声座',[0,0,0])
 groups.push({id:'rim',label:'共振基准',parts:['rim'],fixed:true})
 const arc=(p,id,mat,r,z,a,b,w,n=44)=>line(p,id,mat,Array.from({length:n+1},(_,i)=>[r*cos(a+(b-a)*i/n),r*sin(a+(b-a)*i/n),z]),w)
 const dot=(p,id,mat,at,x,y=x,z=x)=>{const o=place(p,id,new T.SphereGeometry(1,16,10),mat,...at);o.scale.set(x,y,z)}
 const add=(id,label,at,axis,travel,order=0)=>{
  groups.push({id,label,axis,parts:[id],order,travel})
  edges.push({type:'bearing',from:{part:'rim',anchor:'axis'},to:{part:id,anchor:'axis'}})
  return part(rim,id,id.startsWith('wing')?'flight':label,at)
 }
 const curve=(p,name,mat,fn,w,n=24)=>line(p,name,mat,Array.from({length:n+1},(_,i)=>fn(i/n)),w)
 const smooth=x=>(x=Math.max(0,Math.min(1,x)),x*x*(3-2*x))
 const pulse=(u,[a,b,c,d])=>smooth((u-a)/(b-a))-smooth((u-c)/(d-c))
 const wave=i=>{
  const j=g.reverse?N-i-1:i
  if(c.envelope)return c.envelope(j,N)
  const f=j/(N-1),a=.028+g.delay*(g.layout===1?Math.abs(2*f-1):g.layout===2?f*f:f)
  return [a,a+.098,a+.18,a+.345]
 }
 const level=i=>g.layout===1?(i<N/2?.16:-.16):g.layout===2?.3*sin(i*2.47):0
 const theta=i=>(i+.5)*tau/N
 const count=g.layout===2?N:g.layout+1
 for(let k=0;k<count;k++){
  const j=Math.round(N*k/count),a=j*tau/N,b=Math.round(N*(k+1)/count)*tau/N,z=level(j),cut=count===1?0:g.layout===2?.48*PI/N:.049
  arc(rim,'casing'+k,skin,R,z,a+cut,b-cut,.106,Math.ceil(110/count))
  for(const s of [-1,1])arc(rim,'cord'+s+'x'+k,s<0?rib:accent,R-.05,z+s*.081,a+cut,b-cut,.031,Math.ceil(125/count))
 }
 if(g.layout===1)for(const s of [-1,1])line(rim,'brace'+s,rib,[[R*s,-.135,-.16],[R*s,.135,.16]],.068)
 for(let i=0;i<N;i++){
  const a=theta(i),s=i+'_',z=level(i),x=cos(a),y=sin(a),base=group(rim,'node'+i,R*x,R*y,z)
  base.rotation.z=a
  dot(base,'bearing'+i,rib,[.035,0,0],.183,.108,.185)
  dot(base,'pearl'+i,accent,[.035,0,.15],.076)
  const p=part(base,'petal'+i,'感知膜',[.115,0,0])
  const L=g.crest*(.91+.31*sin(a+.65)+.16*cos(3*a)+.12*sin(7*a))
  const xyz=(u,v,d)=>[u*L,(.65+u*.55)*(v-.5)*tau*R/N*(.15+.84*sin(PI*u)**.69)+.24*u*u,.13*sin(PI*u)*cos(PI*(v-.5))-.31*u**3+d]
  plate(p,'veil'+i,inlay,xyz,.015,24,9)
  for(let j=0;j<3;j++)curve(p,'vein'+s+j,j===1?skin:rib,u=>xyz(u,j*.5,.009),j===1?.027:.011)
  for(let j=1;j<=4;j++)curve(p,'rib'+s+j,skin,v=>xyz(j*.166+.086*Math.abs(v-.5),v,.012),.008,10)
  dot(p,'bud'+i,accent,xyz(1,.5,0),.071,.024,.042)
  key(p,'quaternion',(_,u)=>q(0,-g.sweep*pulse(u,wave(i)),0))
  groups.push({id:p.name,label:'感知幕 '+(i+1),parts:[p.name],axis:[x,y,.12],order:1,travel:[.091,.14]})
  edges.push({type:'bearing',from:{part:'rim',anchor:'axis'},to:{part:p.name,anchor:'axis'}})
 }
 const bridge=add('bridge','背侧回声导轨',[0,0,-.76],[0,0,-1],[.19,.28],-1)
 arc(bridge,'cross',rib,R+.26,0,-PI*.22,PI*1.22,.061,88)
 arc(bridge,'guide',accent,R+.35,0,-PI*.22,PI*1.22,.018,88)
 for(const s of [-1,1]){
  const h=s<0?'L':'R',r=R+.26
  line(rim,'post'+h,rib,[[s*R,0,0],[s*r,0,-.67]],.061)
  const wing=add('wing'+h,h==='R'?'右舷声梳':'左舷声梳',[s*r,0,-.76],[s,0,-.45],[.19,.27])
  const phase=u=>u*tau,kind=c.modules.find(x=>x.id===wing.name).type
  dot(wing,'socket'+h,skin,[0,0,0],.135)
  if(kind==='veil'){
   for(let j=0;j<3;j++){
    const vtx=(u,v,d)=>[s*g.span*u*(1.14-.135*j),g.chord*((j-1)*.84+(v-.5)*.67)*sin(PI*u*.88)+.24*u-.76*u**3,-.21*u+.096*sin(PI*v)*sin(PI*u)+d]
    plate(wing,'sail'+h+j,skin,vtx,.017,26,7)
    curve(wing,'rim'+h+j,accent,u=>vtx(u,1,0),.021)
   }
  }else c.flightSurface({banked:wing,h,s,kind,phase,palette:{skin,rib,accent,inlay}})
  key(wing,'quaternion',(_,u)=>q(0,s*.066*sin(phase(u)),s*.19*cos(phase(u))))
 }
 if(g.eye)dot(rim,'oculus',accent,[0,R,.156],.205,.147,.208)
 c.describe({schema:'genovate.artifact/1',edges})
 const peak=wave(0)[1]*6
 const field={title:'传声与中继',count:N,delay:.054,decay:.061,bridge:3,switchNode:'petal3',sites:[0,6].map(index=>({part:'petal'+index,index,input:'tap'+index,anchor:[.72,0,0],label:'拨动声岛 '+(index+1),tap:true})),actions:Array.from({length:N},(_,index)=>({node:'petal'+index,index,axis:[0,1,0],amount:-1.49}))}
 return {field,viewer:{title:'万籁环',name:'CHORUS / 10',subtitle:['回声沿闭环逐片翻卷。','两段悬拱从中线向两侧响应。','离散声岛沿空洞接力，后半拍逐渐拉长。'][g.layout],stage:'atelier',accent:'#31707a',camera:[.23,.29,1.65],art:{scale:1.21,heroSec:1.62},focusId:'rim',detailId:'petal0',detailScale:4,defaultClip:'Cycle',peakSec:peak,actions:[{clip:'Cycle',id:'run',label:'捕捉回声',feedback:'沿膜缘追踪开合的先后顺序。',startSec:0,peakSec:peak}],beats:[[0,'静听'],[1.1,'感知'],[2.4,'接力'],[4.8,'消隐']]},checks:[{part:'petal0',times:[0,peak],min:8}],inspection:{schema:'genovate.inspection/1',global:{reference:'rim',direction:[.16,.31,1],readingAxis:[0,0,1],groups,labels:['bridge','wingL','wingR','petal0','petal'+Math.floor(N/4)],pose:{clip:'Cycle',time:0}}}}
}
