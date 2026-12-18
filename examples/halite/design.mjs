// HALITE. Reuse the shared gait, arm and instrument assemblies. Optic collector and cradle in metres.
export function build(c){
 const {T,genome:g,root,key,q,mech:m,coordination:{pulse,walker,linkage},fab:{block}}=c
 const {sin,cos,PI}=Math,tau=2*PI
 const {part,group,place,line,axle,joint,plate,armor}=m
 const alloy=m.alloy('brushed','turned',[.46,.51,.53],.76,.28)
 const [skin,rib,accent,inlay]=[0xf7f0dd,0x102226,0xf15c19,0x287a7b].map((x,i)=>c.mat(x,i===0?.14:.57,.32))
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
 const shutters=[]
 for(const side of [-1,1]){
  const k=side===1?'E':'W'
  beam(deck,'long'+k,rib,[side*.8,0,-L/2],[side*.8,0,L/2],.169)
  for(const [i,z] of stations.entries()){
   block(deck,'transom'+k+i,[.81,.35,.4],.072,skin,[side*.412,0,z])
   for(const dy of [.13,.22,.28]){
    const p=dy*100|0
    beam(deck,'channel'+p+k+i,p===22?accent:alloy,[side*.7,dy,z-.74],[side*.7,dy,z+.74],.025)
   }
   beam(deck,'arch'+k+i,alloy,[side*.82,.1,z],[-.24,.72,z],.11)
   beam(deck,'diagonal'+k+i,rib,[side*.82,.1,z-.69],[-.24,.72,z],.05)
  }
 }
 beam(deck,'spine',rib,[-.24,.72,-L/2],[-.24,.72,L/2],.146)
 const lens=c.mat(0x207573,.63,.14)
 for(const [i,z] of stations.entries()){
  const r=c.lengthFor('hood'+i,'y',[.85,1.07])*g.crest*(.67+.39*Math.sin(Math.PI*(i+.5)/n)),id='facet'+i
  block(deck,'bed'+i,[.42,.16,.59],.029,alloy,[-.24,.884,z])
  const frame=unit(deck,'hood'+i,'偏心镜鞍 '+(i+1),[-.24,1.149,z],[-.24,1,(i-(n-1)/2)*.27],2,[.165,.21])
  const panel=group(frame,'prism'+i)
  shutters.push([panel.name,1,i])
  const center=[-.38,r+.29,0]
  for(const x of [-1,1]){
   const k=id+(x+1)
   beam(panel,'tine'+k,rib,[x*.028,0,0],[x*.63*r-.38,r+.24,0],.076)
   beam(panel,'tube'+k,accent,[x*.02,.18,.079],[x*.63*r-.38,r+.22,.079],.021)
   joint(panel,'spindle'+k,.11,alloy,accent,'z').position.set(x*.63*r-.38,r+.21,0)
   if(g.shield)block(panel,'cell'+k,[.11,.23,.31],.035,skin,[x*.626*r-.38,r+.22,0])
  }
  joint(frame,'pivot'+i,.19,skin,rib,'z')
  for(let j=0;j<3;j++){
   const radius=r*(1-j*.085),a=[skin,rib,alloy][j]
   ring(panel,'rim'+i+'b'+j,a,radius,j?.044:.079,center,'z')
  }
  const curve=(u,v,d)=>{const a=(u-.5)*Math.PI*1.35,b=r*(.24+.59*v)
   return [center[0]+b*sin(a),center[1]+b*cos(a),-.085+.15*(b/r)**2+d]}
  for(let j=0;j<11;j++){
   const k=id+'q'+j
   const g=c.form.panel((u,v,d)=>curve((j+.02+u*.96)/11,v,d),{rows:7,cols:8,thickness:.023})
   place(panel,k,g,j===i?accent:lens)
   beam(panel,'conduit'+k,alloy,curve(j/11,0,.025),curve(j/11,1,.025),.016)
  }
  beam(panel,'collimator'+i,rib,[-.38,center[1]-r*.32,0],[-.38,center[1]+r*.28,0],.12)
  for(let j=0;j<6;j++)ring(panel,id+'gap'+j,j===2?accent:alloy,.132,.018,[-.38,center[1]+.08*j-.2,0],'y')
  const f=group(deck,'reservoir'+i,.48,.4,z)
  axle(f,id+'tank',inlay,.232,1.17,[0,0,0]).rotation.x=PI/2
  for(const p of [-1,1])ring(f,id+'strap'+(p+1),skin,.247,.036,[0,0,p*.39],'z')
  for(let j=0;j<5;j++)block(f,id+'heater'+j,[.08,.14,.43],.021,j?alloy:accent,[(j-2)*.084,.24,0])
 }
 if(g.equalizer){
  for(const side of [-1,1]){
   const k=side>0?'Starboard':'Port'
   const spar=unit(deck,'stabilizer'+k,'配平鳍梁',[side*.84,.25,-L*.34],[side,.36,-.14],1)
   const arm=group(spar,'balance'+k)
   joint(spar,'rotary'+k,.18,alloy,rib,'z')
   beam(arm,'anchor'+k,rib,[0,0,0],[side*.96,.23,0],.075)
   for(let j=0;j<3;j++)block(arm,'foil'+k+j,[.18,.103,1.05-j*.18],.038,j===2?accent:skin,[side*(.54+.224*j),.14+j*.048,0])
   shutters.push([arm.name,side,1])
  }
 }
 const terrain={start:.35,run:4.6,rise:.154,bank:.014}
 const y=(x,z)=>{const u=Math.max(0,Math.min(1,(z-terrain.start)/terrain.run));return terrain.rise*u*u*(3-2*u)+terrain.bank*x}
 const chalk=c.mat(0xe6dace,.05,.78)
 const salt=new Uint8Array(512*512*4)
 const fract=x=>x-Math.floor(x),hash=(x,z)=>fract(45719*sin(((x+14)%14)*14.2+((z+14)%14)*43.1))
 for(let j=0;j<512;j++)for(let i=0;i<512;i++){
  const x=i*14/512+.037*sin(j*PI/16),z=j*14/512+.022*sin(i*PI/8)
  let d=8,e=8
  for(let u=Math.floor(x)-1;u<Math.floor(x)+2;u++)for(let v=Math.floor(z)-1;v<Math.floor(z)+2;v++){
   const q=(x-u-.18-.64*hash(u,v))**2+(z-v-.14-.72*hash(v,u))**2
   if(q<d){e=d;d=q}else if(q<e)e=q
  }
  const a=175+41*Math.exp(-(e-d)*26)+27*hash(i,j)-13*d
  salt.set([a,a-2,a-9,255],(j*512+i)*4)
 }
 chalk.map=new T.DataTexture(salt,512,512);chalk.map.colorSpace=T.SRGBColorSpace
 chalk.map.wrapS=chalk.map.wrapT=T.RepeatWrapping;chalk.map.repeat.set(2.6,2.6);chalk.map.needsUpdate=true
 const t=c.terrain({extent:39,segments:136,seed:792,material:chalk,origin:[0,-1.938,0],height:(x,z)=>y(x,z)+Math.max(0,Math.abs(x)-7)*(.071+.02*cos(z*1.76)+.03*cos(x*.62+z*.33)+.015*sin(7*z+x*3))*(.73+.24*sin(z*.62+x*.59)+.12*sin(x*2.94+z*3.71)+.07*cos(11*x+3.2*z)),tint:(x,z)=>{
  const p=Math.sin(x*1.33+cos(3*z))*.024+.035*Math.cos(z*3+x)
  return [.83+p,.91+2*p,.91+p]}})
 t.scatter({count:1500,min:.043,max:.66,allow:(x,z)=>Math.abs(x)>5.4,materials:[c.mat(0xb6a697,.06,.68),c.mat(0xd1cbc2,.03,.48),c.mat(0xbcb3a9,.02,.66)]})
 // Salt shelves and fractured ridges fill the distance between the walking lane and the hills.
 const ledge=c.mat(0x9e8d76,.09,.84),mineral=c.mat(0xc6b8a4,.05,.8)
 const saltBlock=new T.IcosahedronGeometry(1,0)
 for(let side of [-1,1])for(let j=0;j<27;j++){
  const cluster=Math.sin(j*1.227+side)
  if(cluster<-.78)continue
  const x=side*(6.17+1.59*cos(j*.41+side)+1.1*sin(j*7.83)),z=j*.67-8.51+.48*cluster
  const height= .025+(.34+.33*cos(j*.57))*(.2+Math.abs(sin(j*.29)))
  for(let band=0;band<2;band++){
   const stone=new T.Mesh(saltBlock,band?mineral:ledge)
   stone.position.set(x,-1.945+y(x,z)+band*height*.8-.054,z)
   stone.rotation.set(.23*sin(j),j*2.41,.16*cluster)
   stone.scale.set((.44+.72*sin(j)**2)*(1-.14*band),band?.014+.38*height:height,.68+.411*cos(j))
   c.site.add(stone)
  }
 }
 function meshPlate(o,id,g){const q=c.mesh(o,id,g,skin);q.position.set(0,0,0);return q}
 const head=unit(deck,'head','前置拾取工作台',[0,.205,L/2+.425],[0,0,1],2,[.178,.24])
 block(head,'nose',[1.36,.86,.93],.18,rib,[0,0,0])
 armor(head,'visor',skin,[0,.22,.078],[.671,.545,1.124],1.36,-.19)
 block(head,'screen',[1.36,.264,.123],.06,blue,[0,.148,.49])
 for(let i=0;i<9;i++)block(head,'glass'+i,[.09,.155,.028],.01,i%4?alloy:hot,[(i-4)*.146,.135,.559])
 for(const s of [-1,1]){
  const k=s<0?'L':'R'
  axle(head,'mountEye'+k,alloy,.118,.234,[s*.73,.01,0]).rotation.z=Math.PI/2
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
 const back=unit(deck,'stack','镜片稳压尾舱',[0,.36,-L/2-.2],[0,.16,-1],1,[.12,.18])
 block(back,'box',[1.66,1,.677],.104,rib,[0,.093,0])
 block(back,'meterBezel',[1.268,.423,.062],.026,alloy,[0,.234,-.355])
 const plate0=c.sheet(28,12,(u,v)=>[.58-1.16*u,.07+.33*v,-.389-.004*sin(PI*u)])
 meshPlate(back,'gaugePlate0',plate0)
 for(const s of [-1,1])for(const y of [-1,1]){
  axle(back,'keeper'+(s+1)+(y+1),rib,.026,.044,[s*.593,.235+y*.18,-.39]).rotation.x=PI/2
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
 for(const s of [-1,1]){ring(payload,'retain'+(1+s),accent,.17,.024,[0,.135*s,0],'y')}
 axle(payload,'optic',lens,.215,.039,[0,0,0])
 const sensor=group(head,'rangeFinder',0,.595,.337)
 block(sensor,'trackingHead',[.61,.21,.25],.072,rib,[0,0,0])
 block(sensor,'trackingEye',[.38,.057,.057],.019,hot,[0,.02,.124])
 if(g.shield)for(const s of [-1,1]){
  block(sensor,'fluxClamp'+(s>0?'R':'L'),[.064,.284,.363],.032,alloy,[s*.326,.006,-.023])
  for(let k=0;k<4;k++)block(sensor,'fluxLeaf'+(s>0?'R':'L')+k,[.107,.031,.32],.01,accent,[s*.355,(k-1.5)*.061,-.026])
 }
 const slide=g.slide??0
 const feed={stages:[]}
 const carrier={type:'carrier',terrainPose:true,body:deck.name,front,shoulder:1.038,links:[1.42,1.19],gripDepth:.296,
  back:-L/2-.2,counter:back.name,sensor:sensor.name,payload:payload.name,covers,
  x:[.58,2.49],y:[-1.52,1.21],z:[front-3.65,front+3.68],pickup,slide,feed,response:g.response,
  tasks:{Cycle:'walk',Press:'press',Survey:'survey',Haul:'carry'},stride:g.stride,lift:g.lift,
  legs:carriage.legs.map(({h,a,b,pad,rod,tube,...l})=>({...l,h:h.name,a:a.name,b:b.name,pad:pad.name,rod:rod.name,tube:tube.name})),
  arms:booms.map(({crane,shoulder,fore,tool,lever,rod,fingers,s})=>({side:s,crane:crane.name,shoulder:shoulder.name,fore:fore.name,tool:tool.name,lever:lever.name,rod:rod.name,fingers:fingers.map(f=>[f.p.name,f.sign])}))}
 const drive={sync:'task',title:'作业与载荷',mechanisms:[carrier],inputs:[['forward','前伸'],['height','高度'],['lateral','侧移'],['grip','收爪'],['load','负载'],['elbow','肘角修正'],['service','维护盖']].map(([id,label])=>({id,label})),
 handles:[{part:'craneR',track:'toolR',mode:'reach',anchor:[0,0,.296],input:'forward',inputY:'height',release:'hold',label:'拖动右爪，滚轮调深度'},
 {part:'craneR',track:'reachR',mode:'rotate',axis:[1,0,0],anchor:[0,0,.49],input:'elbow',sweep:1.4,release:'hold',label:'转动肘关节'}]}
 drive.inputs.push({id:'visorBank',label:'遮光镜环',stages:{default:[[0,0],[.42,.82],[1,0]]}})
 for(const [node,s,i] of shutters){
  const m={type:'hinge',input:'visorBank',node,axis:[0,0,1],min:-.33,max:.54+.051*i}
  drive.mechanisms.push(m)
  if(node.startsWith('balance')){m.min=-.22*s;m.max=.89*s;continue}
   const q=c.parts.get(node),A=c.actuator(q,m,{mounts:[.28,.37,.48].map(x=>[x,-.09,.225]),pickups:[.39,.46,.54,.62].map(y=>[-.035,y,.225]),length:.48,radius:.042,overlap:.039,metal:alloy,liner:rib,paint:accent})
  beam(q.parent,'screwFixed'+i,alloy,[0,0,.055],A.fixed,.062)
  beam(q,'screwMove'+i,skin,[-.16,.32,0],A.pickup,.049)
 }
 const animate=()=>{};c.motion('Press',8,()=>animate(1));c.motion('Survey',8,()=>animate(2));c.motion('Haul',12,()=>animate(3))
 const column=new T.Mesh(new T.CylinderGeometry(.18,.49,3.48,6),chalk)
 column.userData.anchor='edge';column.position.y=-1.29;c.site.add(column)
 const tab=new T.Mesh(new T.CylinderGeometry(.199,.199,.036,32),lens)
 tab.userData.anchor='sample';c.site.add(tab)
 c.describe({schema:'genovate.artifact/1',edges})
 const actions=['Cycle','Press','Survey'].map((clip,i)=>({clip,id:['run','press','sweep'][i],label:[(n*2)+' 足迁徙','俯身采样','展开测绘'][i],feedback:['足端交接时，承载龙骨移向支撑侧。','全部支腿锁定，双臂调节夹口，镜环加速。','前台向两侧打开，腕部反向补偿。'][i],startSec:0,peakSec:3.2,beats:[[0,'待机'],[2.6,'接合'],[5.6,'回收']]}))
 actions.push({id:'carry',clip:'Haul',label:'夹取转运',feedback:'先看向目标，稳住支腿，接触后才抬升。',startSec:0,peakSec:6.4,beats:[[0,'巡行'],[.8,'寻找热锭'],[1.8,'错步停稳'],[2.7,'俯身'],[3.72,'触及'],[4.29,'握紧'],[5.19,'配重与抬升'],[6.7,'转运'],[7.8,'放下'],[8.52,'松爪'],[10.3,'再出发']]})
 return {drive,bakeBudget:g.finishHD?{detailCap:2048,limit:4,texels:10*1024**2}:{detailCap:512,limit:4},focusBake:[
  {low:'talonRa',owner:'craneR',recipe:'facetRibs',mode:'preserve',count:20,size:512,height:.00016,zoom:11,required:true,reason:'夹具连续截面'},
  {low:'gaugePlate0',owner:'stack',recipe:'graduations',count:20,rows:5,height:.002,steps:6,zoom:10,mark:[.08,.055,.03],tint:.32,mode:'preserve',size:g.finishHD?1024:512,required:true,reason:'尾舱压力表的刻度和分区'}
 ],viewer:{sceneTask:{goal:'carry',grid:false,traits:['pace','stride','reach','stations','crest','shield','accessBay','equalizer'],target:'sample',floor:-1.938,terrain,eye:[.93,.222,1.27],lookAt:[0,.49,1.81],frame:.97,lightUI:true,sky:0xede0ca,
 lighting:{direction:[1,.59,-.71],color:0xffdeb4,fill:0xb0cede,ground:0xc99d79,exposure:.94,ownGround:true,tracking:true,horizon:true,reflection:.56,bounce:.58,sky:[0xd5c9b5,0x8cb9c9,0xffebc3],strength:4.32},
 presentation:{reveal:g.accessBay?{label:'前腿 · 锁销 → 检修盖 → 密封垫 → 双路供给',layers:[['bayRLock',0,0,.91],['bayRLid',0,0,.61],['bayRSeal',0,0,.31]]}:null,titleAxis:'rail',gauge:'axle',controlEdge:'rail',guide:{"target":"sample","gesture":"左右拖动光学片","observe":"看哪侧先撑住","outcome":"shift","success":"载荷转移，支撑余量发生了变化"},eyebrow:'HALITE    /    OPTICS    08',accent:'#ad391c',readout:'load'},
 interaction:{target:'sample',gesture:'rotate',channel:'visorBank',node:'prism1',at:[-.4,1.74,.02],verb:'转动镜鞍',feedback:{metric:'margin',anchor:'deck',label:'支撑余量'},hint:'拖动镜片选落点，转动偏心镜鞍调节平衡'},
 hint:'拖动镜片选落点，转动偏心镜鞍调节平衡',control:{suspension:{stiffness:76},ballast:'visorBank',load:.68,carryTo:3.1,stepTicks:[32,27,45][g.pace??0]+(g.equalizer?6:0)},
 objects:[{id:'edge',solid:true,center:[-2.6,1.43,5.37],size:[.41,1.31,.484],label:'盐柱',tagOffset:[0,-46],dragAxis:[1,0,0],range:[-1.14,2.67]},{id:'sample',shape:'proxy',tagOffset:[40,74],label:'光学片',radius:.19,center:[1.48,pickup[1],pickup[2]+1.46],dragAxis:[1,0,0],range:[-.73,.81]}],
  messages:{place:'卸载 · 缓慢放回',settle:'松开夹爪，回稳',manual:'肘部接管 · 其余支点保持',recover:'外侧补步',reach:'压低重心，探取载荷',lift:'合爪起升',arrived:'移载完成',blocked:'已到达可触及边界'}},body:{contacts:carriage.legs.map(({a,b,pad})=>[a.name,b.name,pad.name])},explanation:{order:['hood0','deck','leg3','head','craneR'],deck:'双层龙骨将采样台和镜环的载荷分给各承重站。',leg3:'足端着地后，膝关节和液压筒随龙骨姿态反向补偿。',head:'双臂共用这座工作台，驻停后俯身作业。',craneR:'右臂有独立肩轴、套筒和反向调平腕。'},title:'盐沼驮镜兽',name:'HALITE   /   08',subtitle:'拖右爪对准光学片，收爪后试着移向腹部。滚轮可调侧移。',stage:'atelier',accent:'#bc4c20',camera:[1.72,.69,1.12],art:{scale:1.28,lighting:{environment:.71}},focusId:'deck',detailId:'elbowR',detailScale:5.6,defaultClip:'Cycle',peakSec:2.6,actions,beats:actions[0].beats},
 checks:[{clip:'Haul',part:'reachR',times:[0,6.42],min:1},{clip:'Cycle',part:'knee0',times:[0,1],min:1},{clip:'Press',part:'reachR',times:[0,3],min:1},{clip:'Survey',part:'craneL',times:[0,3],min:1}],
 inspection:{schema:'genovate.inspection/1',global:{reference:'deck',groups,pose:{clip:'Press',time:0},direction:[1.37,.99,1.12],labels:['deck','hood0','craneR','head','leg3','stack']}}}
}


