export function build(c){
 const {T,root,genome:g,mech:m,fab:{block}}=c
 const {place,group,line,pod,axle,part,plate}=m,{sin,cos,PI,exp}=Math,tau=2*PI
 const web=c.mat(0x44858b,.18,.39);Object.assign(web,{transparent:true,opacity:.68,depthWrite:false})
 const [skin,rib,accent,ivory]=['skin','rib','accent','inlay'].map(k=>c.paint(k))
 const silver=m.alloy('spun','turned',[.4,.53,.57],.76,.27)
 const light=c.mat(0x88ffff,.27,.19,0x18bac4),glass=c.mat(0x073f54,.51,.18)
 const groups=[],edges=[],joints=[],rotors=[],fins=[],tendrils=[]
 function unit(parent,id,label,at,axis,order=0,travel=[.1,.18],extra={}){
  const o=part(parent,id,label,at)
  groups.push({id,label,parts:[id],axis,order,travel:[travel[1],travel[1]],fixed:!axis,...extra})
  if(parent!==root)edges.push({type:'mount',from:{part:parent.name,anchor:'axis'},to:{part:id,anchor:'axis'}})
  return o
 }
 const ring=(p,id,mat,x,y,z,r,w)=>place(p,id,new T.TorusGeometry(r,w,c.proxy?5:9,c.proxy?24:56),mat,x,y,z)
 const path=(p,id,mat,f,w,n=21)=>line(p,id,mat,Array.from({length:n+1},(_,j)=>f(j/n)),w,n)
 const keel=unit(root,'keel','胸腔主桁',[0,0,3.1])
 const head=unit(keel,'head','声呐穹顶',[0,0,.7],[0,.27,1],0,[.124,.21])
 pod(head,'skull',rib,[0,-.09,.62],[1.19,.64,1.37],-.21)
 const brow=(u,v,d)=>{
  const a=(v-.5)*2.68,t=u*1.97-.49,r=(.36+.64*sin(.56+2.49*u)**.67)*(1+d)
  return [1.42*r*sin(a),.1+.81*r*cos(a)-.28*u*u,t+.16*cos(a)]
 }
 place(head,'crown',c.form.panel(brow,{rows:32,cols:30,thickness:.074}),skin)
 for(let i=0;i<5;i++)path(head,'etch'+i,i===4?light:silver,v=>brow(.43+i*.108,.1+.8*v,.046),i===4?.025:.011)
 const jaw=unit(keel,'jaw','滤流下颚',[0,-.37,.87],[0,-.84,.72],1,[.13,.21])
 pod(jaw,'mandible',ivory,[0,-.01,.76],[1.096,.21,1.13],-.28)
 for(let k=-8;k<=8;k++)line(jaw,'rakeA'+(k+8),silver,[[k*.103,.01,1.54-.006*k*k],[k*.108,.19,1.64-.006*k*k]],.019)
 for(const s of [-1,1]){
  const h=s<0?'L':'R'
  pod(head,'cheek'+h,ivory,[1.062*s,.014,.44],[.27,.32,.92],-.12)
  pod(head,'visor'+h,glass,[s*1.272,.042,.64],[.122,.169,.421])
  for(let j=0;j<4;j++)pod(head,'sensor'+h+j,light,[s*1.38,.039,.42+j*.132],[.034,.049,.038])
  const pilot=group(head,'barbel'+h,s*.91,-.067,1.26)
  tendrils.push([pilot,s])
  for(let k=0;k<3;k++){
   const fn=t=>[s*((.6+k*.24)*t+.44*sin(t*PI)),-.26*t-.21*k*t+.19*sin(4*t),t*(1.96-k*.18)]
   path(pilot,'sensorRail'+h+k,k===0?ivory:silver,fn,k===0?.038:.018)
   pod(pilot,'sensorTip'+h+k,light,fn(1),[.058,.041,.143])
  }
  const jet=unit(keel,'jet'+h,h==='L'?'左侧环泵':'右侧环泵',[s*1.67,.18,-.43],[s,.41,.63],2,[.18,.25],{demo:{nodes:['fan'+h],rate:.38,caption:'内桨沿泵壳定轴旋转，外环和轴承留在一起。'}})
  const fan=group(jet,'fan'+h,0,0,.27);rotors.push([fan,s])
  pod(fan,'boss'+h,accent,[0,0,.03],[.147,.147,.281])
  for(let j=0;j<4;j++)ring(jet,'duct'+h+j,j===2?accent:silver,0,0,j*.32-.56,.588,.065)
  ring(jet,'iris'+h,light,0,0,.45,.541,.019)
  for(let j=0;j<13;j++){
   const id=h+'s'+j,a=tau*j/13
   const shell=group(jet,'housing'+id);shell.rotation.z=a
   const surface=(u,v,d)=>{const a=(v-.5)*.441,r=.65+.074*sin(PI*u)+d;return [r*cos(a),r*sin(a),1.24*u-.65]}
   plate(shell,'lamella'+id,j%4===1?ivory:skin,surface,.044,12,6)
   block(shell,'fastener'+id,[.081,.068,.13],.021,j%3?silver:accent,[.676,0,.464])
   const foil=group(fan,'hub'+id);foil.rotation.z=a
   plate(foil,'impeller'+id,j%3?silver:ivory,(u,v,d)=>[.109+.407*u,.119*u*u+(v-.5)*(.056+.11*u),.103*v+.038*sin(PI*u)+d],.02,9,4)
  }
  line(keel,'mount'+h,rib,[[s*.76,0,-.44],[s*1.012,.18,-.44]],.162)
 }
 const N=g.segments,D=.885,scale=t=>.228+.85*exp(-3.52*t*t)
 let parent=keel
 for(let i=0;i<N;i++){
  const t=i/(N-1),r=scale(t),code='s'+i
  const p=group(parent,'spine'+i,0,0,i?-D:0);parent=p;joints.push(p)
  const shell=unit(p,'hull'+i,'背甲 '+(i+1),[0,0,0],[0,1,-t*.86],1,[.09,.145])
  edges.at(-1).from.part='keel'
  pod(p,'sac'+i,rib,[0,0,-D*.44],[.82*r,.657*r,.648],.017)
  for(let j=0;j<3;j++){
   const hoop=ring(p,'rib'+code+j,j===0?silver:j===2?accent:rib,0,0,-.078-j*.267,r*.8,.058*r)
   hoop.scale.y=.83
  }
  const armor=(u,v,d)=>{
   const a=(v-.5)*2.86,rad=(1+.105*sin(PI*u))*(scale((i+u*.8)/(N-1))+d)
   return [1.025*rad*sin(a),.785*rad*cos(a)+.04,-D*u-.15*(1-u*.56)*cos(a)**4]
  }
  place(shell,'scute'+i,c.form.panel(armor,{rows:14,cols:22,thickness:.057*r}),i%4===2?ivory:skin)
  for(let j=0;j<3;j++)path(shell,'strip'+code+j,j===1?light:rib,v=>armor(.79+j*.058,.05+.9*v,.036*r),.013*r)
  const H=g.crest*(.21+.79*exp(-(((t-.26)*5.7)**2)))
  for(const s of [-1,1]){
   const h=s<0?'L':'R',id=h+code
   const fin=(u,v,d)=>[s*(.056+.195*u)+d,.816*r+H*u,-.53-.92*u*u+.49*(v-.5)*(1-.95*u)]
   plate(shell,'crest'+id,i%3===0?accent:glass,fin,.037,13,5)
   path(shell,'spike'+id,ivory,u=>fin(u,.97,0),.024*r)
   for(let j=0;j<4;j++){
    const neck=group(p,'gill'+id+'k'+j,s*r*.69,-.117-j*.115*r,-.45)
    block(neck,'finlet'+id+'k'+j,[.33*r,.068*r,.645],.019*r,j===1?accent:silver,[0,0,0]).rotation.z=s*(.46-j*.12)
   }
   if(i<2)continue
   const f=(i-2)/(N-3),bell=x=>exp(-(x*x))
   const span=g.reach*(g.layout===1?.25+.59*bell((f-.17)*6)+.41*bell((f-.78)*8):g.layout===2?.23+.71*bell((f-.68)*3.7):.17+.84*bell((f-.17)*3.95))
   const root=unit(p,'fin'+id,(s<0?'左':'右')+'推进鳍 '+(i-1),[s*(.964*r+.082),-.073,-.38],[s,-.23,-.12*f],0,[.103,.176])
   edges.at(-1).from.part='keel'
   const hinge=group(root,'flap'+id),tip=group(hinge,i===2?'tip'+h:'tip'+id,s*span*.53,.14,-.372*span)
   fins.push({side:s,arc:i*D,root:hinge.name,tip:tip.name,length:span,part:root.name})
   for(let j=0;j<4;j++){
    const boot=ring(hinge,'boot'+id+j,j===2?accent:rib,s*(.08+j*.046),.033,-.08-j*.03,(.141-.009*j)*r,.026*r)
    boot.rotation.y=PI*.5
   }
   pod(tip,'webJoint'+id,web,[0,.024,0],[.125,.125,.32])
   for(let j=0;j<5;j++)path(hinge,'crease'+id+j,j===0?ivory:rib,t=>[s*span*(.34+.19*t),.13+.042*sin(PI*t),-.702*span*(.34+.19*t)+.053*(j-2)],.012)
   plate(tip,'fringe'+id,web,(u,v,d)=>[s*.47*u*span,.13*(cos(PI*.5*u)-1)+.012*sin(u*28)+d,-.33*span*u-(.21+.14*v)*(1-u*.87)],.011,17,4)
   ring(root,'lock'+id,accent,0,0,0,.137*r,.046*r)
   pod(hinge,'axis'+id,silver,[0,0,0],[.166*r,.172*r,.211])
   for(let j=0;j<2;j++){
    const piece=j?tip:hinge,k=id+'k'+j
    const foil=(u,v,d)=>{
     const x=j?.53+.47*u:.53*u,w=(.318+.029*r)*(1-.24*x-.71*x**3)
     return [s*span*(x-(j?.53:0)),.14*(sin(x*PI)-(j?1:0))+.094*sin(PI*v)*(1-.52*x)+d,-.702*span*(x-(j?.53:0))+w*(v-.5)*2]
    }
    plate(piece,'blade'+k,j?(i%3?skin:ivory):skin,foil,.048,19,8)
    for(let l=0;l<3;l++)path(piece,'stave'+k+'w'+l,l===2?ivory:rib,u=>foil(u,.5*l,.029),l===2?.033:.018)
    for(let l=1;l<=4;l++)path(piece,'seam'+k+'a'+l,l===4?accent:silver,v=>foil(l*.194,v,.029),l===4?.015:.008,9)
    if(j)pod(piece,'diode'+k,light,foil(1,.5,.014),[.062,.046,.067])
   }
  }
 }
 const tail=unit(parent,'tail','双叉尾舵',[0,0,-D],[0,-.23,-1],2,[.135,.205]);edges.at(-1).from.part='keel'
 for(const s of [-1,1])for(let k=0;k<5;k++){
  const id=(s<0?'L':'R')+k
  const fan=(u,v,d)=>[s*u*(1.82-.29*k)+s*(v-.5)*.247,.66*sin(PI*u*.74)-.36*u+d,-u*(1.17+.298*k)-.61*u*u+.214*(v-.5)]
  plate(tail,'caudal'+id,k%2?skin:ivory,fan,.052,20,6)
  path(tail,'trace'+id,k%2?light:accent,u=>fan(u,.08,.018),.022)
 }
 c.motion('Bank',8,()=>{});c.motion('Dive',8,()=>{})
 const active=fins.filter(f=>f.arc===D*3)
 const sites={sense:{arc:0,side:0}}
 const handles=active.map(f=>{
  const input=f.side<0?'finL':'finR'
  sites[input]={arc:f.arc,side:f.side}
  return {part:f.part,track:f.tip,input,mode:'pull',axis:[0,f.side,0],anchor:[f.side*f.length*.43,-.11,-.307*f.length],travel:1.76,release:'spring',label:'拨动'+(f.side<0?'左':'右')+'鳍尖'}
 })
 handles.push({part:'head',input:'sense',stimulus:'sense',mode:'pull',axis:[1,0,0],anchor:[0,.67,1.32],travel:1.35,release:'spring',label:'轻触感知穹顶'})
 const drive={sync:'stroke',title:'水流与鳍面',inputs:[['flow','水流方向'],['finL','左鳍'],['finR','右鳍'],['sense','感知端']].map(([id,label])=>({id,label,defaultU:.5})),handles,
  mechanisms:[{type:'swimmer',input:'flow',sites,clips:{Cycle:{yaw:.38,depth:.54},Bank:{yaw:1,depth:.16},Dive:{depth:1,speed:.71}},
  trunk:keel.name,z:3.1,jaw:jaw.name,feelers:tendrils.map(([o,s])=>[o.name,s]),pumps:rotors.map(([o,s])=>[o.name,s]),
  chain:joints.map((p,i)=>({node:p.name,arc:i*D})),tail:tail.name,fins,bend:g.bend,k:g.lag*9/((N-1)*D)}]}
 c.describe({schema:'genovate.artifact/1',edges})
 const actions=['Cycle','Bank','Dive'].map((clip,i)=>({clip,id:['run','bank','dive'][i],label:['潮汐滑航','差动转向','收鳍下潜'][i],feedback:['鳍根依次发力，外半翼延迟回弹。','两侧推进鳍反向配平，胸腔先转，尾舵跟上。','胸部俯冲，尾部展开，背帆随脊柱下压。'][i],beats:[[0,'静息'],[.36,'触须探流'],[1.1,'沿脊推进'],[2.1,'急转'],[4.1,'下潜'],[5.82,'张鳍刹停'],[7.2,'余波衰减']],startSec:0,peakSec:2}))
 const motionPairs=[]
 for(const h of ['L','R'])for(let i=2;i<Math.min(5,N-1);i++)for(let a=0;a<2;a++)for(let b=0;b<2;b++)motionPairs.push({pair:['blade'+h+'s'+i+'k'+a,'blade'+h+'s'+(i+1)+'k'+b]})
 return {drive,motionPairs,focusBake:[{low:'crown',owner:'head',recipe:'engrave',count:32,zoom:6,required:true,reason:'声呐蒙皮'},{low:'scute2',owner:'hull2',recipe:'stitch',count:20,zoom:8,required:true,reason:'背甲热封带'}],viewer:{title:'渊穹',name:'BATHYAL / 460 M',subtitle:'划动水流，轻触穹顶，或拨动鳍尖。看余波沿脊柱传到尾舵。',stage:'eclipse',accent:'#58c5c6',camera:[.84,1.24,1.28],art:{scale:1.36,heroSec:1.72,lighting:{environment:.85,edge:2.25,key:'#ffe2c4',rim:'#94e9ff'}},focusId:'keel',detailId:'jetR',detailScale:4.4,defaultClip:'Cycle',peakSec:2,actions,beats:[[0,'滤流'],[2,'展鳍'],[4,'回弹'],[6,'尾舵配平']],explanation:{order:['jetR','keel','finRs2','tail'],keel:'水流进入胸腔，两侧环泵与脊柱共用主桁。',finRs2:'鳍根先转，外段延迟回弹，形成向后传递的波。',tail:'信号传到最后一节时，双叉尾舵修正方向。'}},checks:[{clip:'Cycle',part:'flapRs2',times:[0,1],min:6},{clip:'Bank',part:'keel',times:[0,2],min:12},{clip:'Dive',part:'keel',times:[0,4],min:10}],inspection:{schema:'genovate.inspection/1',global:{reference:'keel',groups,policy:'locked',direction:[.44,1,.5],readingAxis:[0,1,.7],labels:['head','jaw','jetR','jetL','finRs2','tail'],pose:{clip:'Cycle',time:0}}}}
}
