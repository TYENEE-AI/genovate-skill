// Thermosolar crawler. Stations are serviceable bogies, not decorative legs.
export function build(c){
 const {T,genome:g,root,key,q,mech:m,coordination:{pulse,walker,linkage},fab:{block}}=c
 const {sin,cos,PI}=Math,tau=2*PI
 const {part,group,place,line,axle,joint,plate,armor}=m
 const [skin,rib,accent,inlay]=['skin','rib','accent','inlay'].map(k=>c.paint(k))
 const alloy=m.alloy('brushed','turned',[.46,.51,.53],.76,.28)
 const blue=c.mat(0x174a58,.47,.19,0x1386ae),hot=c.mat(0xffaf5e,.33,.22,0xed5012)
 const covers=[],groups=[],edges=[],rotors=[],booms=[],louvres=[]
 const link=(a,b,type)=>edges.push({type,from:{part:a,anchor:'axis'},to:{part:b,anchor:'axis'}})
 function unit(parent,id,label,at,axis,order=0,travel=[.1,.19],more={}){
  const o=part(parent,id,label,at)
  groups.push({id,label,parts:[id],axis,order,fixed:!axis,travel,...more})
  if(parent!==root)link(parent.name,id,more.role??'mount')
  return o
 }
 const ring=(p,id,mat,r,d,at=[0,0,0],axis='x')=>{
  const o=place(p,id,new T.TorusGeometry(r,d,c.proxy?5:9,c.proxy?32:76),mat,...at)
  if(axis==='x')o.rotation.y=PI/2
  if(axis==='y')o.rotation.x=PI/2
  return o
 }
 const beam=(p,id,mat,a,b,r=.043)=>{
  const x=linkage(a,b)
  const o=place(p,id,new T.CylinderGeometry(r,r,x.length,c.proxy?5:10),mat,...a.map((v,i)=>(v+b[i])/2))
  o.quaternion.fromArray(x.rotation);return o
 }
 const n=g.stations,stations=Array.from({length:n},(_,i)=>(i-(n-1)/2)*1.48),L=n*1.48
 const deck=unit(root,'deck','双层承载龙骨',[0,0,0])
 const carriage=c.strider({deck,unit,stations,rootWidth:1.064,reach:g.reach,palette:{skin,rib,accent,inlay,alloy}})
 block(deck,'keel',[1.39,.42,L],.096,rib,[0,-.08,0])
 for(const s of [-1,1]){
  const side=s<0?'L':'R'
  block(deck,'rail'+side,[.24,.32,L+.06],.05,alloy,[.767*s,.01,0])
  for(const [i,z] of stations.entries()){
   const id=side+i
   block(deck,'socket'+id,[.311,.436,.534],.064,skin,[.84*s,.022,z])
   for(const k of [0,1]){
    const end=z+(k-.5)*1.32
    beam(deck,'trellis'+id+k,inlay,[s*.678,.13,end],[s*.678,.756,z],.051)
    beam(deck,'gusset'+id+k,alloy,[s*.709,.03,end],[s*.709,.266,z],.03)
   }
   block(deck,'battery'+id,[.36,.38,1.16],.067,rib,[s*.437,.325,z])
   for(let j=0;j<7;j++)block(deck,'sink'+id+'a'+j,[.154,.256,.055],.012,j%5?alloy:accent,[s*.62,.335,z+(j-3)*.145]).rotation.x=.22
   axle(deck,'mount'+id,alloy,.151,.39,[s*.521,.536,z],.067)
  }
  // Service catwalk and warm return pipes follow the two sides of the keel.
  block(deck,'walkway'+side,[.236,.062,L-.1],.015,rib,[s*.908,.769,0])
  for(let k=0;k<2;k++)beam(deck,'safety'+side+k,inlay,[s*.987,.912+.117*k,-L*.49],[s*.987,.912+.117*k,L*.49],.014)
  for(let j=0;j<=n*3;j++){
   const z=L*.98*(j/(n*3)-.5)
   beam(deck,'upright'+side+j,accent,[s*.987,.768,z],[s*.987,1.044,z],.018)
   if(j<n*3)block(deck,'inset'+side+j,[.029,.083,.274],.009,j%3?rib:inlay,[s*.884,.03,z+.218])
  }
  for(let k=0;k<3;k++)beam(deck,'bus'+side+k,[rib,accent,alloy][k],[s*(.73-.084*k),.66,-L*.5],[s*(.73-.084*k),.66,L*.5],.035)
 }
 const furnaceCount=g.layout===1?2:1
 for(let i=0;i<furnaceCount;i++){
  const z=g.layout===1?(i-.5)*3.06:-.37
  const r=g.aperture*(g.layout===1?.77:1.19),y=.89+r
  const kiln=unit(deck,'kiln'+i,'中空蓄热炉 '+(i+1),[0,.71,z],[0,1,i===0?-.21:.21],2,[.183,.263],{demo:{nodes:['wheel'+i],rate:.35,caption:'蓄热轮沿固定支承转动，内缘热瓦依次经过冷凝侧。'}})
  for(const s of [-1,1]){
   const id=i+(s<0?'cool':'hot')
   for(let j=0;j<3;j++){
    const field=u=>{const a=(.21+.54*u)*PI,R=r+.247+.043*j;return [(j-1)*.098,y-.71-R*cos(a),s*R*sin(a)]}
    line(kiln,'coil'+id+j,j===1?accent:alloy,Array.from({length:27},(_,k)=>field(k/26)),.032,32)
    for(let k=0;k<4;k++){
     const p=field(.11+.239*k)
     block(kiln,'clip'+id+j+'b'+k,[.085,.094,.11],.012,rib,p)
    }
   }
   for(const f of [-1,1]){
    const p=[.49*s,.856*r,f*r*.969]
    const name=id+(f<0?'rear':'front')
    const axleBox=group(kiln,'wheelSeat'+name,...p)
    joint(axleBox,'boss'+name,.225,skin,alloy,'x')
    beam(kiln,'thrust'+name,rib,[s*.49,.19,f*r*.45],p,.075)
    beam(kiln,'suspension'+name,accent,[s*.56,.109,f*r*.526],[s*.56,.856*r,f*r*.969],.047)
   }
  }
  const spindle=group(kiln,'wheel'+i,0,y-.71,0);rotors.push(spindle)
  for(const s of [-1,1]){
   const k=i+(s<0?'a':'b')
   const at=[s*.49,y-.71,0]
   ring(kiln,'race'+k,rib,r+.136,.089,at)
   ring(kiln,'clad'+k,alloy,r-.067,.047,at)
   ring(kiln,'fluor'+k,hot,r-.134,.021,at)
   for(const h of [-1,1]){
    const v=k+(h<0?'l':'r')
    beam(kiln,'brace'+v,skin,[s*.49,0,h*r*.936],[s*.49,r*.57,h*r*.85],.121)
    beam(kiln,'cable'+v,inlay,[s*.49,.028,h*r*.587],[s*.49,.58*r,h*r*.827],.037)
    block(kiln,'boot'+v,[.31,.174,.56],.043,rib,[s*.49,0,h*r*.873])
   }
   for(let j=0;j<g.spokes;j++){
    const f=(j+.5)*tau/g.spokes,id=k+'s'+j
    const segment=group(kiln,'section'+id,s*.49,y-.71,0);segment.rotation.x=f
    const shell=(u,v,d)=>{
     const a=(u-.5)*tau/g.spokes*.88,R=r+.14+d+.042*sin(PI*v)
     return [(v-.5)*.31,R*cos(a),R*sin(a)]
    }
    plate(segment,'foil'+id,j%4===1?inlay:skin,shell,.083,8,4)
    block(segment,'shoePlate'+id,[.139,.26,.113],.018,rib,[s*.026,r+.033,0])
    block(segment,'mark'+id,[.026,.135,.086],.006,j%3?accent:blue,[s*.107,r+.046,0])
   }
  }
  ring(spindle,'rim'+i,accent,r-.039,.082)
  ring(spindle,'coreRing'+i,rib,r-.244,.042)
  for(let j=0;j<g.spokes*2;j++){
   const a=j*PI/g.spokes,id=i+'b'+j,p=group(spindle,'tile'+id,0,0,0);p.rotation.x=a
   block(p,'brick'+id,[.752,.196,Math.min(.19,r*2.13/g.spokes)],.032,j%3?rib:alloy,[0,r-.091,0]).rotation.y=.16
   block(p,'strip'+id,[.61,.048,.058],.01,j%4?hot:inlay,[0,r-.21,0]).rotation.y=.16
  }
  if(g.layout===2)for(const s of [-1,1])for(let j=0;j<5;j++){
   const k=(s<0?'l':'r')+j,a=(j-2)*.39
   const p=group(kiln,'blade'+k,.43*s,y-.71+r*cos(a),r*sin(a))
   louvres.push({p,s,a})
   const field=(u,v,d)=>[s*1.66*u,.44*sin(PI*u)+d,(v-.5)*(.41+.18*u)+.43*u*a]
   plate(p,'sail'+k,j%2?skin:inlay,field,.037,16,5)
   line(p,'spine'+k,rib,Array.from({length:12},(_,x)=>field(x/11,0,.018)),.033)
  }
 }
 // An articulated maintenance bridge with opposed telescoping grippers.
 const head=unit(deck,'head','前置精铸工作台',[0,.205,L/2+.425],[0,0,1],2,[.178,.24])
 block(head,'nose',[1.83,.86,.93],.18,rib,[0,0,0])
 armor(head,'visor',skin,[0,.22,.078],[.93,.545,1.124],1.36,-.19)
 block(head,'screen',[1.36,.264,.123],.06,blue,[0,.148,.49])
 for(let i=0;i<9;i++)block(head,'glass'+i,[.09,.155,.028],.01,i%4?alloy:hot,[(i-4)*.146,.135,.559])
 for(const s of [-1,1]){
  const k=s<0?'L':'R'
  const crane=unit(head,'crane'+k,'悬臂 '+k,[s*1.038,.01,0],[s,.14,.41],0,[.151,.201])
  const shoulder=group(crane,'hoist'+k),fore=group(shoulder,'reach'+k,0,0,1.42)
  const tool=group(fore,'tool'+k,0,0,1.19)
  joint(crane,'motor'+k,.276,alloy,rib,'x');joint(fore,'elbow'+k,.22,rib,accent,'x')
  joint(tool,'wrist'+k,.143,alloy,inlay,'x')
  for(const sign of [-1,1]){
   const u=k+(sign<0?'a':'b')
   block(shoulder,'arm'+u,[.079,.22,1.4],.033,skin,[.157*sign,0,.71])
   beam(fore,'lift'+u,alloy,[.123*sign,0,0],[.123*sign,0,1.16],.066)
   line(shoulder,'signal'+u,sign===1?accent:rib,[[.19*sign,.02,0],[.22*sign,.192,.35],[.2*sign,.204,.89],[.18*sign,.038,1.42]],.028)
  }
  const lever=group(shoulder,'cylinder'+k,0,.186,.42),rod=group(shoulder,'stem'+k)
  axle(lever,'bore'+k,accent,.082,.832,[0,.416,0],.053)
  axle(rod,'chromeRod'+k,alloy,.049,.79,[0,.395,0])
  for(let j=0;j<4;j++)axle(lever,'gland'+k+j,rib,.096,.038,[0,.627+j*.058,0],.053)
  block(fore,'braceTip'+k,[.306,.16,.179],.046,inlay,[0,0,.39])
  const fingers=[]
  for(const sign of [-1,1]){
   const u=k+(sign<0?'a':'b'),p=group(tool,'jaw'+u,sign*.084,0,.037)
   fingers.push({p,sign})
   const geom=c.form.loft({spine:t=>[sign*(.122*sin(PI*t)-.045*t),0,t*.51],section:(t,a)=>[(.098-.058*t)*cos(a),(.067-.043*t)*sin(a)],rows:8,cols:24,packCaps:true,adaptive:{error:.001}})
   place(p,'talon'+u,geom,sign<0?skin:alloy)
  }
  booms.push({crane,shoulder,fore,tool,lever,rod,fingers,s})
 }
 const back=unit(deck,'stack','分馏塔与冷凝管',[0,.36,-L/2-.2],[0,.16,-1],1,[.12,.18])
 block(back,'box',[1.66,1,.677],.104,rib,[0,.093,0])
 for(let j=0;j<5;j++){
  const x=(j-2)*.32,h=1.94-.43*Math.abs(j-2)
  axle(back,'tower'+j,rib,.137,h,[x,h/2+.436,0],.089)
  for(let k=0;k<4;k++)axle(back,'rimStack'+j+k,k===1?accent:alloy,.151,.074,[x,h+.4-.101*k,0],.088)
  line(back,'conduit'+j,alloy,[[x,h*.5+.43,-.09],[x,h*.49+.318,-.39],[x,.34,-.42],[x,-.14,-.28]],.044)
 }
 for(const [i,z] of stations.entries()){
  if(g.layout===1?Math.abs(Math.abs(z)-1.53)<g.aperture*.77+1.03:Math.abs(z+.37)<g.aperture*1.19+.87)continue
  const cap=unit(deck,'bay'+i,'蓄能舱 '+(i+1),[0,.81,z],[0,1,z*.18],1,[.104,.168])
  if(g.serviceGear){
   // Leave two real access apertures. The roof, end hoops and hinge share
   // the same opening. The filter stack belongs to the fixed inner cradle.
   armor(cap,'shell'+i,skin,[0,0,0],[.869,g.hood,1.11],.55,.055)
   for(const s of [-1,1]){
    const end=i+(s<0?'a':'b')
    block(cap,'filterBed'+end,[.21,.49,.695],.036,rib,[s*.455,.257,.086])
    for(let k=0;k<7;k++)block(cap,'filterFin'+end+'n'+k,[.16,.034,.633],.009,k===1?accent:alloy,[s*.548,.074+k*.058,.086])
    for(let j=0;j<2;j++){
     const support=group(cap,'doorPivot'+end+'d'+j,s*.458,.83*g.hood,-.27+j*.714)
     joint(support,'pivotEye'+end+'d'+j,.091,rib,inlay,'z')
    }
   }
  }else armor(cap,'shell'+i,skin,[0,0,0],[.869,g.hood,1.11],1.39,.055)
  for(let k=0;k<2;k++){
   const z=k?.47:-.43
   line(cap,'band'+i+k,k?rib:inlay,Array.from({length:23},(_,j)=>{
    const a=(j/22-.5)*2.71,b=k?.963:.881
    return [.873*b*sin(a),g.hood*b*cos(a),z+.175*cos(a)]
   }),.032,24)
  }
  for(const s of [-1,1]){
   if(g.serviceGear){
    const end=i+(s<0?'a':'b'),panel=group(cap,'cover'+end,s*.458,.83*g.hood,.084)
    covers.push([panel.name,0,s])
    const hinge=group(panel,'continuousHinge'+end);hinge.rotation.x=PI/2
    axle(hinge,'barrelDoor'+end,alloy,.041,.772,[0,0,0],.016)
    for(let j=0;j<4;j++)axle(hinge,'knuckleDoor'+end+'x'+j,j===1?accent:rib,.061,.112,[0,(j-1.5)*.155,0],.036)
    const arc=(u,v,d)=>{const t=.55+u*.85;return [s*((.884+d)*sin(t)-.458),(.018+g.hood+d)*cos(t)-.83*g.hood,.654*(v-.5)]}
    plate(panel,'door'+end,skin,arc,.045,11,14)
    for(let k=0;k<4;k++)pathVent(k)
    function pathVent(k){
     const u=.22+k*.143
     line(panel,'louvreDoor'+end+'n'+k,k===3?alloy:rib,Array.from({length:6},(_,j)=>arc(u,.19+.13*j,.019)),.021,8)
    }
    block(panel,'catch'+end,[.111,.094,.243],.023,accent,arc(.91,.5,.024))
    continue
   }
   const panel=group(cap,'cover'+i+(s<0?'a':'b'),s*.626,.61*g.hood,.113)
   panel.rotation.z=-s*.91;covers.push([panel.name,panel.rotation.z,s])
   block(panel,'access'+panel.name,[.358,.091,.622],.04,rib,[0,0,0])
   for(let j=0;j<5;j++)block(panel,'grid'+panel.name+j,[.279,.069,.041],.012,j===1?accent:alloy,[0,.046,(j-2)*.105])
  }
  for(let j=0;j<6;j++)block(cap,'shutter'+i+'a'+j,[.56,.083,.078],.016,j%4?rib:inlay,[0,g.hood-.016,(j-2.5)*.124])
  axle(deck,'cell'+i,alloy,.438,.305,[0,.766,z],.28)
 }
 for(const s of [-1,1]){
  const name=s<0?'a':'b'
  block(back,'shield'+name,[.11,.88,.731],.034,skin,[s*.824,.05,0])
  for(let k=0;k<7;k++)block(back,'louver'+name+k,[.05,.061,.51],.011,k===2?inlay:rib,[s*.884,-.279+.107*k,.01]).rotation.x=.11
  line(back,'return'+name,accent,[[s*.703,.03,-.32],[s*.748,.05,-.51],[s*.769,.514,-.49],[s*.618,.69,-.13]],.042)
 }
 const front=L/2+.425,pickup=[1.038,-1.36,front+1.49]
 const payload=unit(root,'cargo','作业载荷',pickup)
 // Grasp band fits between the two opposing curved jaws.
 axle(payload,'blank',blue,.117,.35,[0,0,0])
 for(const s of [-1,1])axle(payload,'rimCargo'+(s<0?'L':'R'),hot,.128,.041,[0,s*.114,0])
 const sensor=group(head,'rangeFinder',0,.595,.337)
 block(sensor,'trackingHead',[.61,.21,.25],.072,rib,[0,0,0])
 block(sensor,'trackingEye',[.38,.057,.057],.019,hot,[0,.02,.124])
 const slide=g.slide??0
 const feed={stages:[]}
 if(slide){
  const rail=unit(deck,'feed','腹侧送料座',[0,-.55,0],[.12,-1,0],0,[.15,.22])
  if(g.mount==='telescope'){
   for(let i=0;i<3;i++){
    const step=group(rail,'railStage'+i,1.038,.215,front-.14)
    feed.stages.push(step.name)
    const w=.263-i*.042
    for(const s of [-1,1])block(step,'slideWall'+i+(s<0?'a':'b'),[.032,w,1.17],.012,i===1?accent:alloy,[s*w*.5,0,0])
    block(step,'slideTop'+i,[w+.03,.034,1.17],.012,rib,[0,.5*w,0])
   }
   block(rail,'fixedSocket',[.36,.34,.43],.034,rib,[1.038,.215,front-.36])
  }else{
   for(const s of [-1,1])block(rail,'underRail'+(s<0?'a':'b'),[.072,.142,slide+.25],.031,alloy,[1.038+s*.109,.221,front-slide/2])
   for(let i=0;i<4;i++)block(rail,'railFoot'+i,[.35,.092,.117],.019,rib,[.948,.152,front-.21-(slide-.36)*i/3])
   if(g.mount==='screw'){
    const drive=group(rail,'screwFeed',1.038,.319,front)
    feed.screw=drive.name
    beam(drive,'feedStem',alloy,[0,0,0],[0,0,-slide],.071)
    line(drive,'feedThread',accent,Array.from({length:144},(_,i)=>[.073*cos(i*.38),.073*sin(i*.38),-slide*i/143]),.018,216)
    block(rail,'feedMotor',[.294,.286,.45],.036,skin,[1.038,.316,front-slide])
   }
  }
  block(booms[1].crane,'bogie',[.21,.355,.198],.026,accent,[0,-.202,0])
  block(rail,'stopFoot',[.302,.34,.223],.024,alloy,[.93,.443,front-.45])
 }
 const carrier={type:'carrier',body:deck.name,front,shoulder:1.038,links:[1.42,1.19],gripDepth:.296,
  back:-L/2-.2,counter:back.name,sensor:sensor.name,payload:payload.name,covers,
  x:[.58,2.49],y:[-1.52,1.21],z:[front-3.65,front+3.68],pickup,slide,feed,response:g.response,
  tasks:{Cycle:'walk',Press:'press',Survey:'survey',Haul:'carry'},stride:g.stride,lift:g.lift,
  legs:carriage.legs.map(({h,a,b,pad,rod,tube,...l})=>({...l,h:h.name,a:a.name,b:b.name,pad:pad.name,rod:rod.name,tube:tube.name})),
  arms:booms.map(({crane,shoulder,fore,tool,lever,rod,fingers,s})=>({side:s,crane:crane.name,shoulder:shoulder.name,fore:fore.name,tool:tool.name,lever:lever.name,rod:rod.name,fingers:fingers.map(f=>[f.p.name,f.sign])}))}
 const drive={sync:'task',title:'作业与载荷',mechanisms:[carrier],inputs:[['forward','前伸'],['height','高度'],['lateral','侧移'],['grip','收爪'],['load','负载'],['elbow','肘角修正'],['service','维护盖']].map(([id,label])=>({id,label})),
 handles:[{part:'craneR',track:'toolR',mode:'reach',anchor:[0,0,.296],input:'forward',inputY:'height',release:'hold',label:'拖动右爪，滚轮调深度'},
 {part:'craneR',track:'reachR',mode:'rotate',axis:[1,0,0],anchor:[0,0,.49],input:'elbow',sweep:1.4,release:'hold',label:'转动肘关节'}]}
 function animate(kind){
  rotors.forEach((p,i)=>key(p,'quaternion',(_,u)=>q((i?-1:1)*tau*(u*(kind===1?2:1)+.058*sin(tau*u)),0,0)))
  for(const {p,s,a} of louvres)key(p,'quaternion',(_,u)=>q(a,0,s*(.69+.54*sin(tau*u+a))))
 }
 animate(0);c.motion('Press',8,()=>animate(1));c.motion('Survey',8,()=>animate(2));c.motion('Haul',12,()=>animate(3))
 c.describe({schema:'genovate.artifact/1',edges})
 const actions=['Cycle','Press','Survey'].map((clip,i)=>({clip,id:['run','press','sweep'][i],label:[(n*2)+' 足迁徙','俯身铸造','展开测绘'][i],feedback:['足端交接时，承载龙骨移向支撑侧。','全部支腿锁定，双臂调节夹口，日轮加速。','前台向两侧打开，腕部反向补偿。'][i],startSec:0,peakSec:3.2,beats:[[0,'待机'],[2.6,'接合'],[5.6,'回收']]}))
 actions.push({id:'carry',clip:'Haul',label:'夹取转运',feedback:'先看向目标，稳住支腿，接触后才抬升。',startSec:0,peakSec:6.4,beats:[[0,'巡行'],[.8,'寻找热锭'],[1.8,'错步停稳'],[2.7,'俯身'],[3.72,'触及'],[4.29,'握紧'],[5.19,'配重与抬升'],[6.7,'转运'],[7.8,'放下'],[8.52,'松爪'],[10.3,'再出发']]})
 return {drive,bakeBudget:g.finishHD?{detailCap:2048,limit:4,texels:10*1024**2}:{detailCap:512,limit:4},focusBake:[
  ...(g.serviceGear?[{low:'saddle'+(2*n-1),owner:'leg'+(2*n-1),recipe:'studs',count:12,rows:6,steps:10,size:g.finishHD?2048:512,height:.0022,aoStrength:1,zoom:9,reason:'前足分体轴承内支座',required:true}]:[]),
  {low:'arch'+(2*n-1),owner:'leg'+(2*n-1),recipe:'stitch',count:18,steps:g.finishHD?10:4,height:g.serviceGear?.0015:.00047,size:g.finishHD?2048:512,zoom:7,reason:'前足陶瓷热障',required:n>=5},
  {low:'talonRa',owner:'craneR',recipe:'facetRibs',mode:'preserve',count:20,size:512,height:.00016,zoom:11,required:true,reason:'夹具连续截面'},
  {low:'foil0bs3',owner:'kiln0',recipe:'engrave',count:20,aoStrength:g.serviceGear?0:.8,size:g.finishHD?1024:512,zoom:9,required:true,reason:'日轮受热面'}
 ],viewer:{sceneTask:{goal:'carry',traits:['pace','stride','reach','stations'],target:'sample',floor:-1.76,eye:[.95,.58,.77],lookAt:[0,0,1.5],frame:1.47,lightUI:true,hint:'横移琥珀标，观察转身、落足和探取',control:{carryTo:3.15,stepTicks:[32,27,45][g.pace??0]},
 objects:[{id:'edge',solid:true,center:[-1.34,2.32,5.84],size:[.37,1.1,.29],label:'边沿',dragAxis:[1,0,0],range:[-2.2,1.3]},{id:'sample',shape:'sphere',label:'载荷',radius:.14,center:[1.55,pickup[1],pickup[2]+1.46],dragAxis:[1,0,0],range:[-.83,.93]}],
 messages:{manual:'肘部接管 · 其余支点保持',recover:'外侧补步',reach:'压低重心，探取载荷',lift:'合爪起升',arrived:'移载完成',blocked:'已到达可触及边界'}},body:{contacts:carriage.legs.map(({a,b,pad})=>[a.name,b.name,pad.name])},explanation:{order:['kiln0','deck','leg3','head','craneR'],deck:'双层龙骨将铸造台和日轮的载荷分给各承重站。',leg3:'足端着地后，膝关节和液压筒随龙骨姿态反向补偿。',head:'双臂共用这座工作台，驻停后俯身作业。',craneR:'右臂有独立肩轴、套筒和反向调平腕。'},title:'驮昼',name:'HELIOSTAT / 160 M',subtitle:'拖右爪对准蓝色热锭，收爪后试着移向腹部。滚轮可调侧移。',stage:'atelier',accent:'#bc4c20',camera:[1.72,.69,1.12],art:{scale:1.28,lighting:{environment:.71}},focusId:'deck',detailId:'elbowR',detailScale:5.6,defaultClip:'Cycle',peakSec:2.6,actions,beats:actions[0].beats},
 checks:[{clip:'Haul',part:'reachR',times:[0,6.42],min:1},{clip:'Cycle',part:'knee0',times:[0,1],min:1},{clip:'Press',part:'reachR',times:[0,3],min:1},{clip:'Survey',part:'craneL',times:[0,3],min:1}],
 inspection:{schema:'genovate.inspection/1',global:{reference:'deck',groups,pose:{clip:'Press',time:0},direction:[1.37,.99,1.12],labels:['deck','kiln0','craneR','head','leg3','stack']}}}
}
