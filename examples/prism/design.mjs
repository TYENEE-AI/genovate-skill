// Prism. Uses the shared strider and the service arms from heliostat.
export function build(c){
 const {T,genome:g,root,key,q,mech:m,coordination:{pulse,walker,linkage},fab:{block}}=c
 const {sin,cos,PI}=Math,tau=2*PI
 const {part,group,place,line,axle,joint,plate,armor}=m
 const alloy=m.alloy('brushed','turned',[.46,.51,.53],.76,.28)
 const [skin,rib,accent,inlay]=[0xdad6bd,0x292c42,0x997449,0x833c48].map((x,i)=>c.mat(x,i===0?.14:.57,.32))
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
 const shutters=[],surfaces=[{object:'sample',role:'receiver',samples:12,radius:.112,height:.18}]
 // An open, sinuous crest. Each tile is an annulus with a real aperture.
 for(const [i,z] of stations.entries()){
  const hood=unit(deck,'hood'+i,'第 '+(i+1)+' 组陶翼',[0,1.04,z],[0,1,(i-2)*.4],2,[.16,.23])
  const dx=.35*sin(1.5*i),h=g.crest*(.9+.36*cos(1.38*i))
  block(hood,'pivot'+i,[1.79,.185,.49],.054,alloy,[0,-.099,0])
  for(const s of [-1,1]){
   const id=i+(s<0?'L':'R')
   const socket=[s*.51,0,0]
   const leaf=group(hood,'iris'+id,...socket)
   shutters.push([leaf.name,s,i])
   const surface={node:leaf.name,role:'occluder',meshes:[0,1,2].map(j=>'ceramic'+id+j),pieces:[]}
   surfaces.push(surface)
   ring(hood,'rim'+id,inlay,.168,.045,socket,'z')
   for(let j=0;j<3;j++){
    const material=j===0?skin:j===1?accent:inlay
    const outer=.69-j*.058,inner=.54-j*.064
    const shell=(u,v,d)=>{
     const a=tau*u,w=inner+(outer-inner)*v
     const y=(1+cos(a)*w/.69)*.5
     return [s*(w*.62*sin(a)+.29*y+.13*sin(PI*y))+dx*y,h*y*1.91,-.32+j*.32+.15*sin(2*a)+d]
    }
    surface.pieces.push(c.band(shell,.082,64))
    plate(leaf,'ceramic'+id+j,material,shell,.082,c.proxy?24:64,6)
    for(const k of [0,1])line(leaf,'lining'+id+j+'o'+k,alloy,Array.from({length:65},(_,n)=>shell(n/64,k,.052)),.018,c.proxy?32:80)
   }
   for(let j=0;j<6;j++)block(leaf,'tab'+id+j,[.12,.084,.68],.014,j===2?accent:rib,[s*.028,.052+.043*j,0])
  }
  const panel=c.sheet(14,10,(u,v)=>[-.71+1.42*u,-.158+.118*v,.249+.005*sin(PI*u)])
  if(i)meshPlate(hood,'gaugePlate'+i,panel)
 }
 function meshPlate(o,id,g){const q=c.mesh(o,id,g,skin);q.position.set(0,0,0);return q}
 // A mineral fault, with folded host rock and crystals growing along the vein.
 const size=96,data=new Uint8Array(size*size*4),grain=new Uint8Array(data.length)
 const banding=(x,y)=>.48+.25*sin(51*y+3*sin(8*x)+sin(23*x+4*y))+.16*cos(17*x+11*y)+.08*sin(135*y+35*x)
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=(x+y*size)*4,u=x/size,v=y/size,q=banding(u,v),f=c.random()*.12
  data.set([172+54*q,157+72*q,160+65*q,255],i)
  grain.set([190+50*q,120+86*q+39*f,32+92*q,255],i)
 }
 const paint=(bytes,x,y)=>{
  const tex=new T.DataTexture(bytes,size,size)
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(x,y);tex.needsUpdate=true;return tex
 }
 const matrix=new T.MeshStandardMaterial({color:0x927b76,roughness:.92,roughnessMap:paint(grain,7,2),map:paint(data,7,2),side:T.DoubleSide})
 for(let j=0;j<3;j++){
  const face=c.sheet(128,26,(u,v)=>{
   const x=72*(u-.5),k=1-v,fold=sin(x*.44+j*.6)+.47*sin(x*1.38-.5*v)+.28*cos(x*3.4+v*3)
   const z=-9-6*j-4.5*k-1.6*fold+1.58*sin(x*.28)
   const y=-2.45+(.81+j*.75+fold*.39)*Math.sqrt(k)+.03*cos(3*x+v)+.052*sin(x*2.1+8*v)+.21*sin(v*17+x*.35)
   return [x,y,z]
  })
  c.site.add(new T.Mesh(face,matrix))
 }
 const quartz=[0x805655,0x9c7773,0x493c54,0xb4a095].map((color,i)=>new T.MeshPhysicalMaterial({color,roughness:.28+i*.045,metalness:.21,clearcoat:.36,map:paint(data,1,1)}))
 const shards=quartz.map((_,j)=>{
  const poly=new T.BufferGeometry(),positions=[],uv=[]
  const pt=(i,k)=>{
   const a=i*tau/6,d=.61+.17*cos(3*a+j)
   const r=[1,.87,.61,.075][k]*d
   return [r*cos(a)+.16*k/3,[0,.23,.84+.08*sin(a+j),1][k],r*sin(a)]
  }
  for(let i=0;i<6;i++)for(let l=0;l<3;l++)for(const [a,b] of [[i,l],[i,l+1],[i+1,l],[i+1,l],[i,l+1],[i+1,l+1]]){
   positions.push(...pt(a,b));uv.push(a/6,b/3)
  }
  poly.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  poly.setAttribute('uv',new T.Float32BufferAttribute(uv,2));poly.computeVertexNormals();return poly
 })
 // Fractures break up at the foot of each outcrop. One reused group per rock type.
 const breccia=quartz.slice(0,3).map((_,j)=>{
  const rock=new T.DodecahedronGeometry(1,0),a=rock.attributes.position
  for(let i=0;i<a.count;i++){
   const x=a.getX(i),y=a.getY(i),z=a.getZ(i)
   const f=1+.27*sin(6*x+2*j)*cos(5*z+4*y)
   a.setXYZ(i,x*f,y*(.7+.25*x)+.16*sin(4*z+j),z*f)
  }
  rock.computeVertexNormals();return rock
 })
 for(let i=0;i<66;i++){
  const a=i*2.399,r=10+c.random()*16,x=r*cos(a),z=r*sin(a)
  if(x>0&&z>0||Math.abs(x)<4&&z>0)continue
  const growth=1+5*c.random()**2
  for(let k=0;k<7;k++){
   const height=.38+growth*(1-k*.107),rod=new T.Mesh(shards[k%4],quartz[(k+i)%4])
   rod.scale.set(.35+height*.13,height,.43+height*.18)
   rod.position.set(x+sin(k*5)*1.42,-2.18,z+cos(k*5)*1.33)
   rod.rotation.z=.42*sin(x*.34)+.27*sin(k+z);rod.rotation.x=.34*cos(z*.42+k*.31);c.site.add(rod)
   for(let j=0;j<3;j++){
    const radius=j===0?1.37:2.52+sin(k*3+j+i)
    const h=j===0?.67+.31*sin(i+k):.117+.092*cos(i+k*7+j)
    const stone=new T.Mesh(breccia[(k+i+j)%3],j?quartz[k%3]:matrix)
    stone.userData.detail=j>0
    stone.position.set(x+radius*sin(k*4+i+j),-1.964+.009*x+.091*Math.max(0,Math.min(1,z/4)),z+radius*cos(k*4+i+j))
    stone.scale.set(h*1.86,h,h*1.24);stone.rotation.y=4*i+1.27*k;stone.rotation.z=.19*cos(k);c.site.add(stone)
   }
  }
 }
 const sunBand=new T.Mesh(new T.RingGeometry(1.97,2.07,64),c.mat(0xffc35e,.13,.3))
 sunBand.rotation.x=-PI/2;sunBand.position.y=-3.46;sunBand.userData.anchor='sunPatch';c.site.add(sunBand)
 // An articulated maintenance bridge with opposed telescoping grippers.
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
 const back=unit(deck,'stack','晶匣稳压尾舱',[0,.36,-L/2-.2],[0,.16,-1],1,[.12,.18])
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
 axle(payload,'blank',blue,.117,.35,[0,0,0])
 for(const s of [-1,1])axle(payload,'rimCargo'+(s<0?'L':'R'),hot,.128,.041,[0,s*.114,0])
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
 drive.inputs.push({id:'visorBank',label:'遮光陶片',stages:{default:[[0,0],[.42,.82],[1,0]]}})
 for(const [node,s,i] of shutters)drive.mechanisms.push({type:'hinge',input:'visorBank',node,axis:[0,0,1],min:-s*(.34+.041*i),max:s*.15})
 const animate=()=>{};c.motion('Press',8,()=>animate(1));c.motion('Survey',8,()=>animate(2));c.motion('Haul',12,()=>animate(3))
 c.describe({schema:'genovate.artifact/1',edges})
 const actions=['Cycle','Press','Survey'].map((clip,i)=>({clip,id:['run','press','sweep'][i],label:[(n*2)+' 足迁徙','俯身采样','展开测绘'][i],feedback:['足端交接时，承载龙骨移向支撑侧。','全部支腿锁定，双臂调节夹口，陶片加速。','前台向两侧打开，腕部反向补偿。'][i],startSec:0,peakSec:3.2,beats:[[0,'待机'],[2.6,'接合'],[5.6,'回收']]}))
 actions.push({id:'carry',clip:'Haul',label:'夹取转运',feedback:'先看向目标，稳住支腿，接触后才抬升。',startSec:0,peakSec:6.4,beats:[[0,'巡行'],[.8,'寻找热锭'],[1.8,'错步停稳'],[2.7,'俯身'],[3.72,'触及'],[4.29,'握紧'],[5.19,'配重与抬升'],[6.7,'转运'],[7.8,'放下'],[8.52,'松爪'],[10.3,'再出发']]})
 return {drive,bakeBudget:g.finishHD?{detailCap:2048,limit:4,texels:10*1024**2}:{detailCap:512,limit:4},focusBake:[
  {low:'talonRa',owner:'craneR',recipe:'facetRibs',mode:'preserve',count:20,size:512,height:.00016,zoom:11,required:true,reason:'夹具连续截面'},
  {low:'gaugePlate0',owner:'stack',recipe:'graduations',count:20,rows:5,height:.002,steps:6,zoom:10,mark:[.08,.055,.03],tint:.32,mode:'preserve',size:g.finishHD?1024:512,required:true,reason:'尾舱压力表的刻度和分区'}
 ],viewer:{sceneTask:{goal:'carry',traits:['pace','stride','reach','stations','crest','shield'],target:'sample',floor:-1.938,terrain:{start:.35,run:4.6,rise:.114,bank:.009},eye:[.95,.58,.77],lookAt:[0,0,1.5],frame:1.24,lightUI:true,hint:'把日光移向晶匣，观察遮光陶片和承重足',sky:0xbab3bd,interaction:{target:"sunPatch",gesture:"shutter",channel:"visorBank",node:"iris3R",at:[.25,1.5,.23],verb:"拨动陶翼",feedback:{metric:"illumination",anchor:"sample",label:"晶匣受光"},hint:"把光斑移到晶匣上，拨动陶翼观察漏光"},surfaces,irradiance:{source:"sunPatch",shutters:"visorBank",radius:2.3,direction:[-.16,1,-.84]},control:{screen:g.shield??0,carryTo:3.15,stepTicks:[32,27,45][g.pace??0]},
 objects:[{id:'sunPatch',shape:'sphere',label:'日光',tagOffset:[32,11],radius:.235,color:0xffd061,center:[2.7,1.74,6.12],dragAxis:[1,0,0],range:[-6,1.4]},{id:'edge',solid:true,center:[-1.34,2.32,5.84],size:[.37,1.1,.29],label:'边沿',tagOffset:[-24,-12],dragAxis:[1,0,0],range:[-2.2,1.3]},{id:'sample',shape:'sphere',label:'载荷',radius:.14,center:[1.55,pickup[1],pickup[2]+1.46],dragAxis:[1,0,0],range:[-.83,.93]}],
 messages:{place:'卸载 · 缓慢放回',settle:'松开夹爪，回稳',manual:'肘部接管 · 其余支点保持',recover:'外侧补步',reach:'压低重心，探取载荷',lift:'合爪起升',arrived:'移载完成',blocked:'已到达可触及边界'}},body:{contacts:carriage.legs.map(({a,b,pad})=>[a.name,b.name,pad.name])},explanation:{order:['hood0','deck','leg3','head','craneR'],deck:'双层龙骨将采样台和陶片的载荷分给各承重站。',leg3:'足端着地后，膝关节和液压筒随龙骨姿态反向补偿。',head:'双臂共用这座工作台，驻停后俯身作业。',craneR:'右臂有独立肩轴、套筒和反向调平腕。'},title:'折光长列',name:'PRISM   /   05',subtitle:'拖右爪对准光敏晶匣，收爪后试着移向腹部。滚轮可调侧移。',stage:'atelier',accent:'#bc4c20',camera:[1.72,.69,1.12],art:{scale:1.28,lighting:{environment:.71}},focusId:'deck',detailId:'elbowR',detailScale:5.6,defaultClip:'Cycle',peakSec:2.6,actions,beats:actions[0].beats},
 checks:[{clip:'Haul',part:'reachR',times:[0,6.42],min:1},{clip:'Cycle',part:'knee0',times:[0,1],min:1},{clip:'Press',part:'reachR',times:[0,3],min:1},{clip:'Survey',part:'craneL',times:[0,3],min:1}],
 inspection:{schema:'genovate.inspection/1',global:{reference:'deck',groups,pose:{clip:'Press',time:0},direction:[1.37,.99,1.12],labels:['deck','hood0','craneR','head','leg3','stack']}}}
}