// An instrument on a tidal shelf. The device, not the plinth, owns every moving part.
export function build(c){
 const {T,mat,genome:g}=c,{part,put,set,block,drive,finish,groups}=c.stageKit()
 const {plate,frame,conduit,ferrule}=c.fabrication
 const stock=(color,metal,rough,role)=>{const m=mat(color,metal,rough);m.userData.finishRole=role;return m}
 const iron=stock(0x4b5d5b,.31,.44,'cast'),rim=stock(0xc5cfc7,.64,.29,'milled')
 const shell=stock(0xf0e5bc,.17,.38,'coat'),red=stock(0xbe4926,.48,.31,'coat')
 const dark=stock(0x243037,.21,.56,'seal'),blue=stock(0x237591,.24,.28,'coat'),gold=stock(0xd59e5c,.57,.3,'milled')
 gold.userData.contactBand={axis:'u',start:.04,end:.9,center:.61,width:.2}
 const ice=mat(0x92b5bc,.08,.61),reef=mat(0x4c6769,.17,.74)
 const base=part('frame','潮汐基台',[0,0,0],null)
 let n=0
 const piece=(o,geo,m,p)=>put(o,'m'+(++n),geo,m,p)
 function pin(o,x,y,z,r,m=rim,d=.054,k=8){
  return piece(o,new T.CylinderGeometry(r,r,d,k).rotateX(Math.PI/2),m,[x,y,z])
 }
 const web=[[-1.46,-1.1],[-1.33,-.82],[-.85,-.82],[-.45,-.45],[-.39,-.19],[-.28,-.07],[.24,-.07],[.43,-.19],[.53,-.54],[.98,-.86],[1.42,-.86],[1.57,-1.1]]
 put(base,'pier',plate(web,.47,[[-.22,-.57,.101],[.08,-.57,.101],[.38,-.57,.101]]),iron)
 piece(base,plate([[-1.64,-1.22],[-1.58,-1.13],[1.64,-1.13],[1.73,-1.22],[1.73,-1.3],[-1.64,-1.3]],.89),dark)
 for(const side of [-1,1]){
  for(let i=0;i<4;i++)pin(base,side*(.72+i*.21),-.987,.26,.046,i%2?dark:rim)
  const post=side*.98
  frame(base,'arch'+(side+1),iron,[post,-.9,-.27],[post*.9,.47,-.27],.105,.12)
  frame(base,'brace'+(side+1),rim,[post*.55,-.78,-.22],[post*.87,.28,-.25],.045)
 }
 const center=[0,-.27,0]
 const polar=(r,a)=>[r*Math.sin(a),r*Math.cos(a)-.27]
 function arc(id,r,w,z,m){
  const pts=Array.from({length:44},(_,i)=>-.96+i*1.92/43)
  return put(base,id,plate([...pts.map(a=>polar(r,a)),...pts.reverse().map(a=>polar(r+w,a))],.105,[],.007),m,[0,0,z])
 }
 arc('outer',1.18,.28,-.18,iron);arc('dial',1.215,.217,-.107,shell)
 for(let i=-25;i<=25;i++){
  const a=i*.0366,p=polar(1.29,a)
  piece(base,new T.BoxGeometry(i%5?.012:.023,i%5?.068:.128,.017),i===0?red:dark,[...p,-.045]).rotation.z=-a
  if(!(i%5))pin(base,...polar(1.392,a),-.037,.013,gold,.021)
 }
 for(const [r,z,h,m] of [[.29,-.07,.4,iron],[.23,.154,.07,rim],[.16,.24,.15,dark]])piece(base,ferrule(r,r*.47,h),m,[0,-.27,z])
 for(let i=0;i<8;i++)pin(base,...polar(.192,i*Math.PI/4),.19,.024)
 const needle=part('needle','液压摆臂',[0,-.27,.37],[0,0,1])
 const blade=[[-.106,-.29],[-.143,.17],[-.069,.86],[-.024,1.34],[.024,1.34],[.081,.85],[.151,.23],[.082,-.29]]
 put(needle,'vane',plate(blade,.086,[[0,.34,.047],[0,.55,.039],[0,.76,.026]],.007),red)
 piece(needle,ferrule(.15,.069,.069),gold,[0,0,.065]);pin(needle,0,0,.106,.071,rim,.089)
 // Back-mounted differential. The pressure pinion turns with the arm, not the lag indicator.
 const wheel=part('train','回差轮系',[0,-.27,-.342],[-.52,.53,-1])
 const pinion=part('pinion','倍率轴',[.504,-.27,-.342],[0,0,-1],'frame',0)
 const {gear}=c.fabrication
 for(const [o,d,phase,m,bore] of [[wheel,42,0,gold,.255],[pinion,21,0,rim,.128]]){
  piece(o,gear(d,phase),m,[0,0,0])
  piece(o,ferrule(bore,.064,.078),iron,[0,0,-.016])
  pin(o,0,0,-.059,.078,m,.048,12)
  for(let i=0;i<6;i++){
   const a=i*Math.PI/3
   pin(o,Math.cos(a)*bore*.77,Math.sin(a)*bore*.77,-.063,bore*.102,i===0?red:rim,.029,6)
  }
  piece(o,plate([[-.012,.024],[.012,.024],[.012,bore*1.22],[-.012,bore*1.22]],.009,[],.001),red,[0,0,-.089])
 }
 drive(wheel,'arm','hinge',[0,0,1],-.33,.62,g.lag,[[0,0],[.16,.03],[.78,.94],[1,1]],.065)
 drive(pinion,'arm','hinge',[0,0,1],.66,-1.24,g.lag)
 const train=groups.find(k=>k.id==='train')
 train.parts.push('pinion');groups.splice(groups.findIndex(k=>k.id==='pinion'),1)
 piece(base,plate([[-.43,-.54],[-.3,.04],[.46,-.055],[.65,-.2],[.67,-.53]],.052,[[0,-.27,.074],[.504,-.27,.069]]),rim,[0,0,-.265])
 for(const x of [0,.504])pin(base,x,-.27,-.193,.034,iron,.203)
 arc('back',1.197,.24,-.26,rim)
 for(let i=-15;i<=15;i++){
  if(!(i%3))pin(base,...polar(1.316,i*.059),-.35,.036,gold,.053,6)
  else piece(base,new T.BoxGeometry(.015,.111,.021),iron,[...polar(1.32,i*.059),-.331]).rotation.z=-i*.059
 }
 for(const side of [-1,1]){
  piece(base,conduit([[.36*side,-.66,-.33],[.77*side,-.47,-.36],[.82*side,.31,-.36],[.66*side,.78,-.29]],.03,.107),gold)
  for(const yy of [-.28,.06,.29])pin(base,.825*side,yy,-.378,.049,rim,.08)
 }
 piece(base,plate([[-1.57,-1.19],[1.66,-1.19],[1.52,-1.09],[-1.37,-1.09]],.026),gold,[0,0,.45])
 for(const side of [-1,1]){
  const p=polar(1.32,.932*side)
  pin(base,...p,-.42,.049,rim,.19,10)
  piece(base,ferrule(.072,.041,.033),gold,[...p,-.442])
  piece(base,plate([[-.161,-.042],[.161,-.042],[.141,.042],[-.141,.042]],.03),shell,[.931*side,-.981,.274])
  for(let j=-4;j<=4;j++)piece(base,new T.BoxGeometry(.014,j%3===0?.052:.032,.012),iron,[.931*side+.027*j,-.981,.294])
 }

 const h=drive(needle,'arm','hinge',[0,0,1],-.33,.62,g.lag,[[0,0],[.16,.03],[.78,.94],[1,1]],.065)
 const fit=c.actuator(needle,h,{mounts:[.3,.39,.48].map(x=>[x,-.09,.154]),pickups:[.39,.46,.54,.62].map(y=>[-.035,y,.154]),length:.48,radius:.037,overlap:.038,metal:rim,paint:gold,liner:dark,service:true})
 frame(base,'riser',iron,[.4,-.62,.18],[fit.fixed[0],fit.fixed[1]-.27,.524],.084)
 frame(needle,'eye',rim,[-.09,fit.pickup[1],0],fit.pickup,.04)
 for(const x of [1.19,1.59])piece(base,new T.CylinderGeometry(.031,.031,1.91,20),rim,[x,.008,.026])
 const cap=part('cap','上止动座',[0,0,0],[.9,.24,.6],undefined,0)
 piece(cap,plate([[-.32,-.053],[.32,-.053],[.26,.073],[-.26,.073]],.215),iron,[1.39,.98,.026])
 for(const x of [1.19,1.59])pin(cap,x,.97,.149,.034,gold)
 const f=part('float','珐琅浮筒',[1.39,-.59,.026],[0,1,0],undefined,2)
 groups.at(-1).after=['cap']
 const r=.171*g.scale
 for(const [dy,k,m] of [[0,1,blue],[-.112,1.06,gold],[.112,1.06,gold],[.149,.88,dark],[-.143,.88,dark]])
  piece(f,new T.CylinderGeometry(r*k,r*k,dy?.038:.22,32),m,[0,dy,0])
 piece(f,new T.SphereGeometry(r,24,12).scale(.9,.6,.9),blue,[0,.16,0])
 for(const sign of [-1,1])piece(f,ferrule(.061,.034,.19).rotateX(Math.PI/2),rim,[sign*.2,0,0])
 drive(f,'tide','slide',[0,1,0],0,1.21,.05)
 const flag=part('flag','滞后指针',[-.74,-.39,.285],[-1,.26,.36])
 piece(flag,plate([[-.06,-.09],[-.04,.28],[0,.37],[.04,.28],[.07,-.09]],.058,[[0,.19,.016]]),shell)
 pin(flag,0,0,.041,.069,gold);pin(flag,0,0,.087,.035,dark)
 frame(base,'mount',iron,[-.74,-.83,.1],[-.74,-.39,.22],.132)
 drive(flag,'latch','hinge',[0,0,1],.18,-.85,.47,[[0,0],[.4,.03],[.9,1],[1,1]],.11)
 for(const x of [-1.19,-1.08])piece(base,conduit([[x,-.86,0],[x,.28,-.08],[-.91,.47,-.16]],.025,.088),gold)
 c.clearance=[['vane','dial'],['vane','riser']]
 block(reef,0,-1.456,0,4,.31,2)
 const {relief}=c.stageKit()
 const snow=new T.Color(0xe3eeea),deep=new T.Color(0x234354)
 const banks=(x,z,g)=>Math.min(1,Math.max(0,(Math.abs(x+.42*Math.sin(z*.9))-2.1)*1.7))*Math.min(1,.65+.72*g)
 relief({at:[0,-1.61,0],width:20,length:20,res:118,height:(x,z,g)=>-.31+banks(x,z,g)*(.38+g*.51+Math.max(0,Math.sin(x-.26*z))*.38),tint:(x,z,y,g)=>deep.clone().lerp(snow,Math.max(0,Math.min(1,1.58*y-.36*g)))})
 for(const side of [-1,1]){
  relief({at:[0,-1.65,side*9.57],width:38,length:6,res:95,height:(x,z,g)=>Math.max(.1,(1-Math.abs(z)*.3)*(1+Math.sin(x*.82)*.53+Math.cos(x*.38)*.63+.53*g))*.78,tint:(x,z,y,g)=>new T.Color(0x315566).lerp(snow,Math.min(1,y*.34+g*.15))})
  for(let i=0;i<59;i++){
   const x=(2.13+c.random()*1.52)*side,z=3-c.random()*10
   const field=set(new T.IcosahedronGeometry(.075+c.random()*.38,0),i%3===0?reef:ice,x,-1.26+.34*c.random(),z)
   field.scale.set(1.27,.09+c.random()*.18,.96);field.rotation.y=x
  }
 }
 for(const x of [-1.23,-.98,-.73,.7,.95,1.2]){
  block(iron,x,-1.45,.93,.14,.49,.14)
  set(new T.CylinderGeometry(.039,.039,.085,8),rim,x,-1.18,.93)
 }
 for(let i=0;i<4;i++)block(iron,0,-1.395,.6+.117*i,3.89,.118,.066)
 const chart=c.sheet(44,8,(u,v)=>{
  const a=(u-.5)*1.84
  return [...polar(1.345+v*.052,a),-.049]
 })
 put(base,'graduatedArc',chart,shell)
 const device=finish({title:'潮弧',name:'MERIDIAN   /   08',verb:'提起浮筒',hint:'向上提起蓝色浮筒',observe:'看红针越过刻线，小针稍后跟上',success:'摆针已抬起',feedback:'摆幅',presentation:{readout:'differential',needles:['tide','arm','latch']},eye:[.41,.26,1.65],lookAt:[.08,-.06,.11],start:-.59,span:1.21,axis:1,point:[1.39,0,.23],focus:'float',traits:['lag','scale'],color:'#b64118',sky:0xbdd3d6,floor:-1.66,world:'desk',
  extra:{basin:{level:'tide',center:[0,-1.49,0],depth:.29,tint:0x276378,span:21},trace:{channel:'tide',affect:'arm',drag:true,gain:-.58,cells:52,tracks:[{from:[1.19,-.59,.066],to:[1.19,.62,.066],width:.064,roll:Math.PI/2,color:0xd8f8fd}]}}})

 device.focusBake=[{low:'graduatedArc',owner:'frame',recipe:'graduations',mode:'preserve',count:52,rows:2,steps:4,height:.00023,zoom:6,tint:.78,color:[.74,.6,.38],mark:[.043,.021,.014],size:1024,required:true,reason:'弧桥副刻度'}]
 return device
}
