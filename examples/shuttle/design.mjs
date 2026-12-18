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
 const groups=[],labels=[],motionPairs=[],edges=[],pivot=g.pivot
 const connect=(from,to,type)=>edges.push({type,from:{part:from,anchor:'axis'},to:{part:to,anchor:'axis'}})
 connect('rotor','sled','cam')
 connect('frame','rotor','bearing')
 function unit(p,id,label,at,axis,order,travel,more={}){
  const o=part(p,id,id.startsWith('wing')?'flight':label,at)
  groups.push({id,label,parts:[id],axis,order,fixed:!axis,travel,...more})
  return o
 }

 const frame=unit(root,'frame','开式机架',[0,0,0])
 const disc=(p,id,mat,r,h,x,y,z,bore=0)=>{const o=axle(p,id,mat,r,h,[x,y,z],bore);o.rotation.x=PI/2;return o}
 const phase=u=>tau*5*u
 const rotor=unit(frame,'rotor','偏心轮',[0,-.055,.245],[0,0,1],1,[.193,.23],{after:['sled'],clearance:.66})
 disc(rotor,'fly',rib,.279,.097,0,0,0,.072)
 disc(rotor,'boss',alloy,.093,.185,0,0,0)
 disc(rotor,'camPin',accent,.037,.154,g.stroke,0,.103)
 ring(rotor,'bronze',accent,.234,.016,[0,0,.054])
 for(let j=0;j<24;j++){
  const a=tau*j/24
  block(rotor,'tooth'+j,[.046,.045,.084],.009,alloy,[.285*cos(a),.285*sin(a),0]).rotation.z=a
 }
 const sled=unit(frame,'sled','往复滑架',[0,0,.374],[0,0,1],0,[.32,.37])
 for(let j=0;j<2;j++){
  const s=j?1:-1
  block(sled,'race'+j,[.484,.039,.055],.012,alloy,[0,-.055+s*.059,0])
  block(sled,'lug'+j,[.045,.149,.057],.012,accent,[s*.227,-.055,0])
  line(sled,'strut'+j,alloy,[[.198*s,0,0],[.207*s,.121,0],[s*.306,.274,0],[s*.366,.34,0]],.025)
  disc(sled,'slider'+j,accent,.034,.184,.366*s,.34,-.065)
 }
 block(sled,'crossbar',[.78,.065,.065],.018,rib,[0,.34,0])
 // The stationary bridge travels with the cam cassette, not with the moving slot.
 const bridge=part(frame,'bridge','主轴支座与导向桥',[0,-.055,.16])
 disc(bridge,'mainRace',alloy,.158,.052,0,0,0,.095)
 ring(bridge,'mainSeal',accent,.117,.009,[0,0,.028])
 for(const s of [-1,1]){
  const k=s<0?'L':'R'
  line(bridge,'archArm'+k,rib,[[s*.127,0,0],[s*.295,.094,0],[s*.347,.217,0],[s*.341,.219,.126],[s*.285,.219,.202]],.022)
  block(bridge,'guideRail'+k,[.038,.53,.052],.009,alloy,[s*.277,.017,.209])
  block(sled,'shoeSlide'+k,[.048,.084,.057],.012,rib,[s*.237,-.055,.003])
  for(const y of [-.24,.27])block(bridge,'stop'+k+(y<0?0:1),[.088,.029,.068],.007,accent,[s*.277,y,.209])
 }
 connect('bridge','rotor','bearing');connect('bridge','sled','guide')
 for(const s of [-1,1]){
  const h=s<0?'L':'R',name=s<0?'左':'右'
  const pin=unit(frame,'pin'+h,name+'翼销',[s*pivot,.34,0],[0,0,1],0,[.17,.19])
  disc(pin,'spindle'+h,alloy,.048,.726,0,0,0)
  disc(pin,'pinhead'+h,accent,.093,.042,0,0,.361,.028)
  ring(pin,'lock'+h,alloy,.058,.011,[0,0,.385])
  line(frame,'fork'+h,rib,[[0,-.37,-.146],[.37*s,-.197,-.15],[.58*s,.206,-.155],[pivot*s,.34,-.15]],.078)
  disc(frame,'bearing'+h,alloy,.128,.149,s*pivot,.34,-.173,.054)
  const wing=unit(frame,'wing'+h,name+'翼梁',[s*pivot,.34,0],[s,.04,0],2,[.08424,.1053],{after:['pin'+h,'sled'],clearance:.73})
  disc(wing,'hinge'+h,rib,.126,.213,0,0,.037,.054)
  ring(wing,'raceway'+h,accent,.09,.019,[0,0,.151])
  for(let k=0;k<2;k++)block(wing,'forkBar'+h+k,[pivot-.293,.029,.047],.01,alloy,[-s*(pivot-.293)/2,(k-.5)*.109,.268])
  disc(wing,'leverboss'+h,skin,.089,.133,0,0,.205,.055)
  connect('pin'+h,'wing'+h,'hinge')
  connect('sled','wing'+h,'rocker')
  connect('frame','pin'+h,'mount')
  const fold=group(wing,'fold'+h,s*.099,0,0)
  const banked=group(fold,'distal'+h,-s*.099,0,0)
  const kind=c.modules.find(x=>x.id===wing.name).type
  c.flightSurface({banked,h,s,kind,phase,palette:{skin,rib,accent,inlay}})
  const count=kind!=='veil'?0:[2,1,3][g.layout],C=g.chord*(count===1?1.88:count===3?.68:1)
  for(let j=0;j<count;j++){
   const id=h+j,len=g.span*(1-.163*j),fan=(j-(count-1)/2)*(count===3?.56:.87)
   // Stepped sockets at the root, increasing dihedral where chords overlap.
   const layer=j-(count-1)/2
   for(let k=0;k<j;k++)motionPairs.push({pair:['film'+h+k,'film'+id],gap:.018})
   motionPairs.push({pair:['film'+id,'motor1'],gap:.015})
   const xyz=(u,v,d)=>{const w=C*(.047+.95*Math.pow(Math.max(0,sin(PI*u)),.61))*(.68+.49*u)
    return [s*(.099+len*u-.086*v*sin(u*PI)),layer*(.076+.215*u)+.103*sin(PI*u)+.085*u+.082*sin(PI*v)*sin(PI*u)+d,.076*j+fan*(.18+1.29*u)+(v-.48)*w+.115*sin(PI*u)]}
   plate(banked,'film'+id,inlay,xyz,.008,c.proxy?14:44,c.proxy?4:10)
   const curve=(k,u0,u1,v0,v1,mat,d)=>line(banked,'v'+id+'x'+k,mat,Array.from({length:16},(_,i)=>xyz(u0+(u1-u0)*i/15,v0+(v1-v0)*i/15,.009)),d)
   curve(0,0,1,0,0,rib,.022);curve(1,0,1,1,1,alloy,.011);curve(2,0,.97,.159,.46,rib,.012)
   curve(3,.69,.94,.012,.012,accent,.029)
   for(let k=0;k<7;k++){curve(k+4,.074+k*.111,.219+k*.119,.19+k*.038,1,alloy,.007);curve(12+k,.162+k*.115,.28+k*.11,0,.24+k*.036,rib,.006)}
   const mount=xyz(0,.5,0)
   disc(banked,'seat'+id,alloy,.048,.079,...mount,.016)
   line(banked,'stem'+id,rib,[[0,0,0],xyz(0,0,0),xyz(.091,0,.009)],.036)
   line(banked,'brace'+id,accent,[[0,0,.064],xyz(.021,.88,.004),xyz(.12,1,.011)],.025)
  }
  for(let j=0;j<2;j++){
   const id=h+j,z=-.09-.299*j
   line(frame,'stemLeg'+id,rib,[[s*.17,-.22,z],[s*.194,-.32,z],[s*.224,-.46,z]],.034)
   const support=unit(frame,'stay'+id,name+(j?'后':'前')+'起落架',[s*.224,-.474,z],[s*.61,-1.17,j?-.32:.68],j+1,[.105,.141])
   const knee=group(support,'arm'+id,s*.534,-.26,j?-.366:.361)
   key(knee,'quaternion',(_,u)=>q(0,0,s*(.07*sin(phase(u)-1.3)-.36*c.coordination.pulse(u,.09,.25,.66,.98))))
   const legZ=j?-.366:.361
   line(support,'span'+id,rib,[[0,0,0],[s*.28,-.085,legZ*.5],[s*.534,-.26,legZ]],.039)
   line(support,'fil'+id,accent,[[0,-.038,0],[s*.16,-.145,legZ*.4],[s*.37,-.23,legZ*.74],[s*.534,-.26,legZ]],.016)
   disc(support,'mount'+id,alloy,.083,.09,0,0,0)
   disc(knee,'bearing'+id,rib,.076,.108,0,0,0)
   disc(knee,'ax'+id,accent,.046,.139,0,0,0)
   line(knee,'strut'+id,alloy,[[0,0,0],[s*.116,-.244,legZ*.11],[s*.171,-.51,legZ*.43]],.022)
   line(knee,'boot'+id,rib,[[.171*s,-.51,legZ*.43],[.198*s,-.65,legZ*.59],[.277*s,-.66,legZ*.73]],.038)
   for(let i=0;i<5;i++)ring(knee,'wind'+id+i,accent,.037,.008,[s*(.128+.007*i),-.294-.032*i,legZ*(.17+.037*i)],'y')
   pod(knee,'shoe'+id,accent,[s*.277,-.66,legZ*.73],[.084,.028,.063])
  }
  const guard=unit(frame,'guard'+h,name+'曲面护板',[.35*s,-.132,-.18],[s,-.065,-.39],1,[.12,.17])
  const surface=(u,v,d)=>{const a=(v-.5)*2.59,r=.208+.081*sin(PI*u)+d
   return [s*(r*cos(a)-.145),.6*(u-.5),r*sin(a)]}
  place(guard,'flank'+h,c.form.panel(surface,{rows:16,cols:18,thickness:.037,reverse:s>0}),skin)
  for(let k=0;k<4;k++)plate(guard,'grille'+h+k,k===1?accent:rib,(u,v,d)=>surface(.16+.104*k+u*.055,.28+v*.41,.021+d),.011,3,8)
 }
 const tail=unit(frame,'tail','配平叶栅',[0,.021,-.382],[0,0,-1],7,[.076,.085])
 disc(tail,'stub',rib,.102,.082,0,0,.024);key(tail,'quaternion',(_,u)=>q(g.trim*sin(phase(u)-.54),.07*sin(tau*u),0))
 for(let j=0;j<7;j++){
  const z=-.13-j*.178,r=.295+.095*sin(j*.69)-j*.013
  const collar=unit(tail,'shroud'+j,'配平环 '+(j+1),[0,0,0],[0,0,-1],6-j,[.132+j*.037,.136+j*.037])
  disc(collar,'cone'+j,j%3?skin:accent,r,.136,0,0,z,.135)
  disc(collar,'core'+j,rib,.127,.174,0,0,z)
  ring(collar,'strip'+j,alloy,r*.914,.012,[0,0,z-.071])
 }
 for(let j=0;j<3;j++)disc(frame,'motor'+j,j%2?accent:rib,.284,.154,0,-.048,-.29+j*.174)
 for(let i=0;i<2;i++){
  const s=i?1:-1
  line(frame,'cradle'+i,rib,[[s*.23,-.16,-.39],[s*.223,-.29,-.25],[s*.193,-.388,-.114],[s*.16,-.46,0]],.036)
 }
 const eye=unit(frame,'lens','下视成像舱',[0,-.524,.043],[0,-1,.31],2,[.17,.22])
 key(eye,'quaternion',(_,u)=>q(-.15+.19*sin(tau*u),.43*sin(tau*2*u),0))
 pod(eye,'caseLens',skin,[0,0,0],[.27,.247,.314])
 for(let j=0;j<4;j++)disc(eye,'barrel'+j,j===2?accent:rib,.157-.012*j,.057,0,0,.267+.049*j,.084)
 pod(eye,'glass',c.mat(0x163342,.42,.09,0x152931),[0,0,.416],[.091,.091,.04])
 // Replay the transmission at a common shaft phase. All poses are seekable.
 const base=c.channels.slice(),{pulse,ease}=c.coordination
 function flight(turnOnly){
  const state=u=>{
   const fly=turnOnly?1:pulse(u,.105,.279,.783,.932)
   const turn=turnOnly?sin(tau*u):pulse(u,.324,.43,.486,.594)-pulse(u,.587,.644,.681,.773)
   const fold=turnOnly?0:pulse(u,.486,.562,.62,.711)
   // Integrate a smooth start/stop speed ramp, so the propulsive stroke and cam agree.
   const edge=.157,integral=t=>edge*(2.5*t**4-3*t**5+t**6)
   const phaseTime=turnOnly?u:u<edge?integral(u/edge)/(1-edge):u>1-edge?1-integral((1-u)/edge)/(1-edge):(u-.5*edge)/(1-edge)
   const t=phaseTime*(turnOnly?1:2),p=t%1
   return {fly,turn,fold,t:p,phase:tau*5*t}
  }
  for(const {obj,path,sample} of base)key(obj,path,(sec,u)=>{
   const {fly,turn,fold,t,phase:phi}=state(u),name=obj.name
   if(name.startsWith('arm')){
    const s=name[3]==='L'?-1:1
    return q(0,s*.32*fly,s*(.042*fly*sin(phi-1.3)-.68*fly))
   }
   if(name==='lens')return q(-.15-.42*fold+.09*sin(tau*u),-.41*turn,0)
   if(name==='tail')return q(g.trim*sin(phi-.54),-.33*turn,.18*turn)
   return sample(t*6,t)
  })
  for(const s of [-1,1]){
   const side=s<0?'L':'R',blade=c.parts.get('fold'+side)
   key(blade,'quaternion',(_,u)=>{
    const {turn,fold,phase:phi,fly}=state(u)
    return q(.051*fly*sin(phi-.73)+.153*s*turn,s*fold*.53,.057*fly*s*sin(phi-.44))
   })
  }
  key(frame,'position',(_,u)=>{
   const {fly,turn}=state(u)
   return [.27*turn,fly*(.565+.063*sin(tau*2*u)),fly*.36*sin(tau*u)]
  })
  key(frame,'quaternion',(_,u)=>{
   const {turn,fly}=state(u)
   return q(-fly*.14*cos(tau*u),turn*.345,-turn*.29)
  })
 }
 c.motion('Patrol',12,()=>flight(false));c.motion('Bank',6,()=>flight(true))
 const patrol={id:'patrol',label:'起飞巡察',feedback:'观察起落架、身体倾侧与收翼。',clip:'Patrol',startSec:0,peakSec:6.9,beats:[[0,'停驻'],[.5,'启动'],[1.26,'离地收架'],[3.34,'悬停'],[4.02,'倾侧转向'],[6.3,'收翼观察'],[8.8,'接近'],[9.4,'放架着陆'],[11.2,'回正']]}
 const bank={id:'bank',label:'转向配平',feedback:'差动翼扭转配合尾部回正。',clip:'Bank',startSec:0,peakSec:1.5,beats:[[0,'悬停'],[1.5,'左转'],[4.5,'右转']]}
 // Keep the cam and captive slider together as one running cassette.
 const motor=groups.find(x=>x.id==='rotor')
 motor.parts.push('sled','bridge');motor.label='偏心轮与滑架';motor.order=0;motor.travel=[.225,.27]
 motor.demo={nodes:['rotor','sled'],requires:['rotor','sled'],rate:.23,caption:'偏心销带动滑架上下往复。摇臂已离座，翼梁保持静止。'}
 delete motor.after
 groups.splice(groups.findIndex(x=>x.id==='sled'),1)
 for(const item of groups)if(item.after)item.after=item.after.map(x=>x==='sled'?'rotor':x)
 c.describe({schema:'genovate.artifact/1',edges})
 const drive={
  sync:'shaft',
  inputs:[{id:'shaft',label:'主轴',periodic:true},{id:'travel',label:'滑架行程',defaultU:.5}],
  joints:{rotor:{type:'revolute',axis:[0,0,1],limits:[0,tau]},sled:{type:'prismatic',axis:[0,1,0],limits:[-g.stroke,g.stroke]}},
  handles:[
   {part:'rotor',mode:'rotate',input:'shaft',anchor:[.236,0,.075],sweep:tau,release:'hold',label:'转动偏心轮',demo:true},
   {part:'sled',mode:'slide',input:'travel',anchor:[.3,.34,.04],travel:2*g.stroke,release:'hold',label:'推拉滑架',demo:true}
  ],
  mechanisms:[{type:'slot',input:'shaft',slider:'travel',shaft:'rotor',carriage:'sled',stroke:g.stroke,origin:[0,0,.374],
   levers:[{node:'wingL',sign:-1,arm:pivot-.366},{node:'wingR',sign:1,arm:pivot-.366}],
   timing:{Cycle:{cycles:5},Patrol:{cycles:10,edge:.157},Bank:{cycles:5}}}]
 }
 return {drive,motionPairs,focusBake:[
  {owner:'guardR',low:'flankR',recipe:'stitch',count:18,size:512,zoom:5,required:true,reason:'机腹散热壳'},
  {owner:'pinR',low:'pinheadR',recipe:'facetRibs',count:18,size:512,mode:'auto',zoom:10,required:true,reason:'可拆翼销端盖'}
 ],viewer:{explanation:{order:['rotor','pinR','wingR','tail'],summary:'偏心轮推滑架，滑架推摇臂，翼销约束扑动方向。选一段查看连接。',pinR:'右翼销是翼梁的旋转轴。沿橙色轴帽找回原位。',wingR:'摇臂与翼梁固连，滑架往复使翼尖上下摆动。',tail:'尾环由独立配平控制，动作略迟于扑翼。'},title:'梭影',name:'SHUTTLE / 07',subtitle:'偏心销沿滑槽横移，滑架同时推动两侧翼根，尾部延迟配平。',stage:'atelier',accent:'#d44620',camera:[.55,.87,1.4],art:{scale:1.29,heroSec:1.02,lighting:{environment:.69}},focusId:'frame',detailId:'pinR',detailScale:5,defaultClip:'Cycle',peakSec:1.5,actions:[{clip:'Cycle',id:'run',label:'偏心扑翼',feedback:'从橙色偏心销追踪两侧摇臂。',startSec:0,peakSec:1.5},patrol,bank],beats:[[0,'对中'],[.3,'下扑'],[.9,'回张'],[2.4,'扫描']]},checks:[{part:'wingR',times:[0,.3],min:12},{clip:'Patrol',part:'foldR',times:[0,6.9],min:16},{clip:'Bank',part:'frame',times:[0,1.5],min:9}],inspection:{schema:'genovate.inspection/1',global:{reference:'frame',groups,pose:{clip:'Cycle',time:0},direction:[.48,1,.6],readingAxis:[.09,1.1,.86],alternates:[[.14,1.15,.86],[.06,1.27,.77],[.23,1.56,.83],[.15,1.5,.93]],labels:['pinR','rotor','wingL','wingR','shroud4','lens']},mode:'assembly',policy:'suggested',space:'world',goal:{part:'pinR',reveal:'out',explain:'向前退出右翼销，露出翼根轴孔和滑架接点。'},groups:[{id:'fixed',parts:['frame'],fixed:true},{id:'out',parts:['pinR'],axis:[0,0,1],travel:[.12,.29]}]}}
}
