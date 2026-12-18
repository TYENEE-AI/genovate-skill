// SONDE 31. Local coordinate system along the hollow keel, +Z is the service face.
export function build(c){
 const {T,root,genome:g,mat,mesh,add}=c,{sin,cos,PI,sqrt}=Math,V=T.Vector3,tau=2*PI
 const hi=!!g.finish&&!c.proxy,small=c.proxy,detail=!small
 const fins=[],sensors=[]
 const groups=[],parts=[],edges=[],handles=[],inputs=[],mechanisms=[],focusBake=[],joints={}
 const enamel=mat([0xe4e5db,0x87bfbb,0xede3c4][g.tint],.2,.28),char=mat(0x202a30,.67,.35),steel=mat(0x839096,.86,.29)
 const graphite=mat(0x101921,.45,.29),amber=mat(0xbf7742,.72,.29),signal=mat(0xec4e22,.36,.29),bone=mat(0xe5d5ab,.51,.34),rubber=mat(0x252b2a,.12,.64),blue=mat(0x20565b,.55,.25)
 const glass=mat(0x93c9c1,.12,.24),film=mat(0xb8d7b6,.16,.34)
 for(const [m,x] of [[glass,.54],[film,.7]]){m.transparent=true;m.opacity=x;m.depthWrite=false}
 let seq=0
 const id=()=>'s'+ ++seq
 function put(p,geo,m,x=0,y=0,z=0,k=id()){const o=mesh(p,k,geo,m);o.position.set(x,y,z);return o}
 const group=(p,k,x=0,y=0,z=0)=>{const o=add(p,k);o.position.set(x,y,z);return o}
 function unit(p,k,label,at,axis,order,opts={}){
  const o=group(p,k,...at)
  const anchor=opts.mount??'spine'
  parts.push({id:k,node:k,role:label,layer:opts.layer??(axis?'shell':'core'),anchors:{base:[0,0,0]},inspect:{label}})
  if(axis)edges.push({type:opts.type??'socket',from:{part:anchor,anchor:opts.at??at},to:{part:k,anchor:'base'}})
  groups.push({id:k,label,parts:[k],fixed:!axis,axis,order,...opts})
  return o
 }
 const box=(p,m,x,y,z,w,h,d,k)=>put(p,new T.BoxGeometry(w,h,d),m,x,y,z,k)
 function line(p,m,a,b,r,end=r,k,sides=small?7:14){
  const u=new V(...a),v=new V(...b),d=u.distanceTo(v)
  const o=put(p,new T.CylinderGeometry(end,r,d,sides),m,...u.clone().lerp(v,.5).toArray(),k)
  o.quaternion.setFromUnitVectors(new V(0,1,0),v.sub(u).normalize())
  return o
 }
 const cyl=(p,m,x,y,z,r,d,k,s=small?12:36)=>line(p,m,[x,y,z-d/2],[x,y,z+d/2],r,r,k,s)
 function ring(p,m,x,y,z,r,t,k,arc=tau){
  return put(p,new T.TorusGeometry(r,t,small?5:9,small?22:Math.max(16,Math.floor(64*arc/tau)),arc),m,x,y,z,k)
 }
 function cable(p,m,pts,r,k){return put(p,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(a=>new V(...a))),small?8:26,r,small?5:8),m,0,0,0,k)}
 const ball=(p,m,x,y,z,w,h,d,k)=>{const o=put(p,new T.SphereGeometry(1,small?14:32,small?9:18),m,x,y,z,k);o.scale.set(w,h,d);return o}
 const bolt=(p,x,y,z,r=.028,m=steel)=>{if(detail){cyl(p,m,x,y,z,r,.025,undefined,6);if(hi)cyl(p,graphite,x,y,z+.014,r*.47,.009,undefined,6)}}
 const dial=(p,x,y,z,r,n,material=steel)=>{
  if(!detail)return
  for(let j=0;j<n;j++){
   const a=j*tau/n
   box(p,material,x+r*cos(a),y+r*sin(a),z,j%5?.026:.059,.009,.008).rotation.z=a
  }
 }
 function bearing(p,x,y,z,r,tag){
  cyl(p,char,x,y,z,r,r*.67);ring(p,steel,x,y,z+r*.35,r*.81,r*.063)
  cyl(p,amber,x,y,z+r*.38,r*.48,r*.21);cyl(p,graphite,x,y,z+r*.5,r*.28,r*.06,tag,6)
  if(hi)for(let j=0;j<6;j++)bolt(p,x+.658*r*cos(j*PI/3),y+.658*r*sin(j*PI/3),z+r*.36,r*.085)
 }
 const S=(t)=>t/7.2
 function input(key,label,keys){inputs.push({id:key,label,stages:{default:keys.map(([x,y])=>[S(x),y])}})}
 function hinge(key,node,axis,min,max){mechanisms.push({type:'hinge',input:key,node:node.name,min,max,axis})}
 function grip(p,key,anchor,axis,sweep,label){
  handles.push({part:p.name,input:key,anchor,axis,sweep,mode:'rotate',label})
  joints[p.name]={type:'revolute',axis,pivot:[0,0,0],limits:[0,sweep]}
 }
 const spine=unit(root,'spine','空心承力脊',[0,.32,0],null,0)
 input('roll','侧倾补偿',[[0,.5],[.46,.31],[1.8,.79],[3,.6],[4.36,.18],[5.7,.58],[6.72,.5],[7.2,.5]])
 hinge('roll',spine,[1,0,0],-.26,.26)
 const X=[1,0,0],Y=[0,1,0],Z=[0,0,1]
 const path=x=>.075+.105*cos(x*1.21)+.038*x
 for(const s of [-1,1]){
  for(const y of [-.128,.145])cable(spine,char,Array.from({length:10},(_,i)=>{let x=-2.45+4.9*i/9;return [x,path(x)+y,s*.37]}),.058)
  for(let j=0;j<11;j++){
   const x=-2.26+.442*j
   line(spine,j%2?amber:steel,[x,path(x)-.128,s*.37],[x+.22,path(x+.22)+.145,s*.37],.031)
   line(spine,steel,[x,path(x)-.128,s*.37],[x-.22,path(x-.22)+.145,s*.37],.021)
   if(j%2===0)line(spine,char,[x,path(x),-.4],[x,path(x),.4],.089)
  }
  cable(spine,s===1?signal:amber,[[-2.35,-.072,.28*s],[-1.38,.19,.34*s],[.26,.22,.32*s],[1.3,.1,.34*s],[2.36,.01,.3*s]],.023)
 }
 // Arched skins with a rolled edge. Cross-section shrinks towards the tail.
 function shell(p,k,x0,x1,z0,y0,w,h,m){
  const point=(u,v,d=0)=>{
   const a=(v-.5)*2.86,t=.89+.11*sin(PI*u),r=(1-.17*u)*t
   return [x0+(x1-x0)*u+.076*cos(a)*(u-.46),y0+(h*r+d)*cos(a)+.08*sin(PI*u),z0+(w*r+d)*sin(a)]
  }
  put(p,c.panel(small?8:28,small?10:30,point,.034,.047),m,0,0,0,k)
  for(const v of [0,1])put(p,c.rail(u=>point(u,v,-.018),.021,22,7),char)
  for(const u of [.016,.98])put(p,c.rail(v=>point(u,v,-.019),.02,22,7),steel)
  if(detail)for(let i=0;i<5;i++)put(p,c.rail(v=>point(.68+.045*i,.71+.156*v,.006),.009,12,6),graphite)
  return point
 }
 const N=g.combs,span=3.56,spacing=span/(N-1)
 for(let i=0;i<3;i++){
  const x=-1.58+i*1.56,k='hood'+i
  const o=unit(spine,k,['前进水罩','压力脊盖','尾侧整流罩'][i],[x,path(x)+.314,0],[(i-1)*.21,1,0],0,{travel:[.116,.155]})
  const point=shell(o,k+'Skin',-.744,.738,0,.012,.574-i*.026,.505-i*.058,i===1?blue:enamel)
  for(const side of [-1,1]){line(o,char,[-.57,path(x-.57)-path(x)-.16,.37*side],[-.57,.176,.428*side],.03);line(o,char,[.54,path(x+.54)-path(x)-.16,.37*side],[.54,.21,.395*side],.03)}
  put(o,c.rail(v=>point(.163,v,.008),.016,32,8),i===1?bone:signal)
  if(hi)for(let j=0;j<3;j++)put(o,c.rail(u=>point(.28+u*.2,.78+.032*j,.013),.006,16,6),i===1?enamel:char)
 }
 // Independently controlled paddle pairs with moving hinge-mounted membrane tips.
 const stationTimes=[]
 for(const [k,side] of [['A',1],['B',-1]]){
  const bank=unit(spine,'rake'+k,side===1?'近侧长鳃桨':'远侧回流桨',[0,-.49,.305*side],[0,-.87,.63*side],3,{travel:[.084,.105],sync:'banks',layer:'collector'})
  line(bank,steel,[-2.04,0,0],[2.04,0,0],.051)
  for(let j=0;j<N;j++){
   const x=-span/2+j*spacing+(side<0?.095:0),f=j/(N-1)
   const length=c.lengthFor(`blade`+k+j,`y`)
   const D=length*(2.38-.9*f+.21*sin(4.5*f))*g.reach*(side>0?1:.86)
   const key=(side>0?'flush':'return')+j
   {
    const station=g.tactic===1?1-f:g.tactic===2?Math.abs(f*2-1):f
    const start=.32+g.delay+station*1.18+(side<0?.14:0)
    if(side===1)stationTimes.push(start)
    input(key,'第 '+(j+1)+' 对鳃桨',[[0,0],[start,0],[start+.92,1],[start+1.27,1],[4.45+(1-f)*1.05,.11],[5.08+(1-f)*1.05,.24],[6.77,0],[7.2,0]])
   }
   line(spine,graphite,[x,path(x),side*.34],[x,-.41,side*.305],.061,.042)
   const name='blade'+k+j
   const blade=unit(bank,name,(side===1?'进流桨 ':'回流桨 ')+(j+1),[x,-.126,0],[(f-.5)*.47,-.9,side*.82],2,{mount:'rake'+k,at:[x,-.126,0],type:'flex',travel:[.19,.24],sync:'lamellae',layer:'collector',manual:false})
   line(bank,char,[x,0,0],[x,-.114,0],.048,.033)
   line(blade,steel,[-.105,0,0],[.105,0,0],.045)
   if(detail){
    for(const d of [-1,1])line(blade,graphite,[.086*d,0,0],[.086*d,-.16,side*.02],.024)
    line(blade,bone,[-.088,-.16,side*.02],[.09,-.16,side*.02],.022)
   }
   hinge(key,blade,X,-side*.147,-side*(.147+g.aperture*(side>0?1:.81)))
   const w=Math.min(.276,spacing*.375),offset=.22+.15*f
   const p=(u,v)=>[offset*u+.164*u*u+v*w*(.19+.81*sin(PI*u)**.68),-D*u,.14*side*u*u+.052*sin(PI*u)*v]
   const rib=u=>p(u,-.73)
   put(blade,c.rail(rib,.034,18,8),char)
   line(blade,steel,[0,0,0],rib(.31),.074,.03)
   put(blade,c.sheet(small?12:26,small?4:10,(u,v)=>p(.145+.828*u,2*v-1)),side===1?glass:film)
   put(blade,c.rail(u=>p(.13+u*.85,1),.014,20,7),amber)
   if(detail)for(let a=1;a<=9;a++)line(blade,a%3?steel:amber,p(.15+.071*a,-.72),p(.198+.071*a,1),.006,.0036)
   const cover=u=>p(.075+.47*u,-.49)
   put(blade,c.rail(cover,w*.245,16,10),j===0?signal:enamel)
   if(hi){
    const m=group(blade,'shoe'+k+j)
    const cheek=c.localGeometry('lamella',{D,w,side,offset,revision:1},({D,w,side,offset})=>c.sheet(16,16,(u,v)=>{
      const t=.074+.36*(1-v),a=2*u-1,b=.59+.41*sin(PI*v)
      return [offset*t+.164*t*t+(.014+a*.57*w*b),-D*t,side*(.14*t*t+.049+b*(1-a*a)*.049)]
    }))
    const name='boot'+k+j
    put(m,cheek,j===0?signal:enamel,0,0,0,name)
    if(!j&&side===1)focusBake.push({owner:'bladeA0',low:name,recipe:'engrave',count:7,rows:12,steps:5,height:.0016,size:1024,mode:'preserve',color:[.84,.155,.048],mark:[.17,.067,.026],tint:.92,required:true,zoom:8,reason:'首对膜根压接防滑面'})
    for(const a of [-1,1]){
     const point=u=>{const t=.074+.36*u;return [offset*t+.164*t*t+.014+.57*w*a*(.59+.41*sin(u*PI)),-D*t,side*(.14*t*t+.049)]}
     put(m,c.rail(point,.012,14,7),a<0?char:steel)
     for(const t of [.08,.92])ball(m,char,...point(t),.017,.017,.017)
    }
    cable(m,rubber,[[.051,0,.06*side],[.126,-.103,.088*side],[.138,-.19,.105*side],p(.28,.83)],.012)
    put(m,c.rail(u=>p(.15+.8*u,.79),.008,20,6),blue)
    for(let n=0;n<6;n++)line(m,n===1?signal:graphite,p(.49+n*.08,-.73),p(.512+n*.08,-.73),.041)
   }
   const end=group(blade,'fin'+k+j,...p(.958,0))
   fins.push({node:blade.name,at:p(.95,0),side,area:w*D*.57,lag:.05/Math.sqrt(length),delay:(g.tactic===1?.14*(N-1-j):g.tactic===2?.13*Math.abs(j-(N-1)/2):.14*j)+(side<0?(g.tactic===2?.47:.085):0),input:key,flexNode:end.name,elasticity:.08+.02*j})
   hinge('flick',end,Z,-.12,.36)
   line(end,amber,[0,0,0],[.13,-.26,side*.055],.018,.006)
   if(detail)for(let z=0;z<3;z++)cable(end,z===0?graphite:amber,[[0,0,0],[.075,-.18,z*.017],[.2+z*.03,-.34-z*.08,side*.081],[.33+z*.14,-.38-z*.09,side*.13]],.007)
   const b=group(blade,'cap'+k+j,0,0,.064*side)
   if(side<0)b.rotation.y=PI
   bearing(b,0,0,0,.094)
  }
 }
 input('flick','桨尖回弹',[[0,0],[1.32,0],[2.96,1],[3.87,.48],[5.1,.79],[5.86,.18],[6.19,.32],[6.85,0],[7.2,0]])
 // Hinged array of parabolic hydrophones. The delay port starts here.
 const ear=unit(spine,'ear','回声支架',[-2.41,.036,0],[-1,.25,0],1,{travel:[.149,.202]})
 const receiver=group(ear,'receiver')
 input('listen','听盘俯仰',[[0,0],[.32,0],[1.24,1],[2.32,.93],[3.42,.31],[4.13,.41],[5.52,0],[7.2,0]])
 hinge('listen',receiver,Z,-.16,.39)
 bearing(ear,0,0,.08,.216)
 for(let i=0;i<g.echoes;i++){
  const r=i?.42:.786,side=i===1?-1:1
  const at=i?[-1.27,-.55-(i-1)*.67,side*(.58+g.offset)]:[-.61,1.24,.05]
  const boom=group(receiver,'boom'+i)
  if(i){
   const tag='boom'+i
   parts.push({id:tag,node:tag,role:'差分听臂 '+i,layer:'sensor',anchors:{base:[0,0,0]},inspect:{label:'差分听臂 '+i}})
   groups.find(g=>g.id==='ear').parts.push(tag)
   edges.push({type:'socket',from:{part:'receiver',anchor:'base'},to:{part:tag,anchor:'base'}})
  }
  if(hi){
   for(const t of [.31,.65,.87])line(boom,steel,[at[0]*t,at[1]*t,at[2]*t-r*.27],[at[0]*t,at[1]*t,at[2]*t+r*.27],.032)
   cable(boom,rubber,[[0,0,.11],[at[0]*.5-.175,at[1]*.45,at[2]*.5+.15],[at[0]*.84,at[1]*.76,at[2]+.12],at],.018)
  }
  for(const d of [-1,1]){
   const end=[at[0],at[1],at[2]+d*r*.26]
   line(boom,char,[0,0,d*.11],end,.067,.042)
   line(boom,enamel,[0,0,d*.11],end.map((x,j)=>x*.64+(j===2?.044*d:0)),.088,.065)
  }
  const dish=group(boom,'dish'+i,...at)
  dish.rotation.set(-.4,-.95,-.17,'ZXY')
  const axis=new V(-1,.1,i?side*.095:0).applyQuaternion(dish.quaternion.clone().invert())
  sensors.push({node:dish.name,at:[0,0,.34*r],axis:axis.toArray(),limit:13,fov:1.25,radius:r*.87})
  const bowl=(u,v)=>{const a=v*tau,l=.095+u*.884;return [r*l*cos(a),r*l*sin(a),r*l*l*.36]}
  put(dish,c.sheet(18,small?28:68,bowl),i?amber:enamel)
  ring(dish,char,0,0,.345*r,.98*r,.029);ring(dish,amber,0,0,.378*r,.935*r,.011)
  cyl(dish,graphite,0,0,.146*r,.138*r,.407*r)
  for(let j=0;j<(hi?18:9);j++){
   const a=j/(hi?18:9)
   put(dish,c.rail(u=>bowl(u,a),hi?.008:.012,12,6),i?char:steel)
   if(j%3===0)line(dish,char,bowl(.92,a),[0,0,.66*r],.012)
  }
  if(hi){
   for(const a of [.245,.53,.87])ring(dish,char,0,0,.36*r*a*a-.007,r*a,.011)
   for(let t=0;t<12;t++)line(dish,t%4?steel:signal,bowl(.876,t/12),bowl(1,t/12),.016,.009)
   for(let t=0;t<6;t++)ring(dish,amber,0,0,r*(.38+.033*t),r*.083,.009)
  }
  cyl(dish,signal,0,0,.63*r,.078*r,.197*r)
  if(!i){
   const tip=group(dish,'pulseTip',0,0,.7*r)
   line(tip,amber,[0,0,0],[0,0,.53],.022,.008)
   ball(tip,signal,0,0,.53,.04,.04,.04)
   if(hi){dial(dish,0,0,.374*r,.974*r,80,graphite);for(const a of [.29,.55,.72])ring(dish,blue,0,0,.36*r*a*a+.005,r*a,.009)}
  }
 }
 // Forked caudal stabilizer. Differentiate leading structure from trailing film.
 const rudder=unit(spine,'rudder','分叉配平舵',[2.43,.029,0],[1,.23,0],1,{travel:[.125,.16]})
 const fluke=group(rudder,'fluke')
 input('trim','配平舵',[[0,.43],[.58,.15],[1.34,.29],[2.47,.97],[3.41,.72],[4.36,.13],[5.21,.26],[5.86,.52],[6.65,.43],[7.2,.43]])
 hinge('trim',fluke,Y,-.49,.49)
 bearing(rudder,0,0,.04,.207)
 for(const s of [-1,1]){
  const at=(u,v)=>[u*g.tail*(1.6-.24*v)+.21*sin(PI*u),s*(u*(s===1?1.54:1.04)+v*.63*sin(PI*u)**.77),s*(.12*u+.21*v*sin(PI*u))]
  put(fluke,c.sheet(28,10,(u,v)=>at(.012+.968*u,v)),s>0?blue:glass)
  for(const q of [0,.96])put(fluke,c.rail(u=>at(u,q),q?.021:.041,24,8),q?amber:char)
  if(detail)for(let j=1;j<13;j++)line(fluke,steel,at(j/15,0),at((j+1.62)/15,.975),.008)
  put(fluke,c.rail(u=>at(.03+u*.56,.11),.069,18,10),enamel)
  if(hi){
   for(let n=0;n<6;n++)put(fluke,c.rail(u=>at(.23+.06*n+.016*u,.11),.076,6,7),n===4?amber:char)
   put(fluke,c.rail(u=>at(.06+.83*u,.84),.013,25,7),steel)
   cable(fluke,rubber,[[0,0,.1],[.34,.08*s,.1],[.59,.16*s,.09],at(.55,.06)],.016)
  }
  put(fluke,c.rail(u=>at(.61+.12*u,.05),.042,10,8),signal)
 }
 // Behind the spine a removable tank with an insulated return line.
 const pack=unit(spine,'accu','背侧稳压舱',[.13,.05,-.69],[.04,.14,-1],1,{travel:[.14,.2],layer:'reservoir'})
 for(const s of [-1,1]){
  line(pack,char,[s*1.17,0,.01],[s*1.17,0,.293],.115)
  cyl(pack,steel,s*1.17,0,.234,.162,.083)
 }
 line(pack,blue,[-1.38,0,0],[1.38,0,0],.257)
 for(const s of [-1,1]){
  ball(pack,enamel,s*1.38,0,0,.257,.257,.257)
  for(const d of [1.32,1.19,.68,.25])line(pack,d===.68?amber:char,[s*d-.035,0,0],[s*d+.035,0,0],.279)
  cable(pack,amber,[[s*1.45,-.04,0],[s*1.81,-.02,0],[s*1.82,.14,-.24],[s*1.24,.25,-.28],[s*.27,.19,-.29],[0,.09,-.17]],.03)
 }
 cyl(pack,steel,.14,0,-.28,.167,.085)
 cyl(pack,bone,.14,0,-.339,.138,.026)
 box(pack,signal,.16,.017,-.363,.17,.015,.014).rotation.z=.41
 // Bearing feet lie behind the removable drive and outside the vane sweep.
 for(const x of [-1.07,.37]){
  cyl(spine,char,x,.155,.57,.113,.356)
  cyl(spine,steel,x,.155,.737,.176,.065)
 }
 const pump=unit(spine,'pump','偏心呼吸泵',[-1.07,.155,.835],[0,0,1],1,{layer:'drive',travel:[.151,.171],type:'bearing',manual:{input:'pumpDrive'}})
 const wheel=group(pump,'fly'),rod=group(pump,'linkage'),shoe=group(pump,'piston')
 const R=g.stroke,L=.727,seat=c.chooseSeat([.93,1.042].map(x=>({id:x,at:a=>({base:[R*cos(a)+sqrt(L*L-R*R*sin(a)**2),0,0],tip:[x+.251,0,0],lever:L-R*cos(a),gap:x-L-R})})),Array.from({length:25},(_,i)=>tau*i/24),{min:.24,max:.78,clearance:.06}).id
 inputs.push({id:'pumpDrive',label:'手摇偏心轴',periodic:true})
 mechanisms.push({type:'crank',input:'pumpDrive',offset:0,ease:-.48,x:0,y:0,r:R,length:L,wheel:'fly',rod:'linkage',shoe:'piston',depth:.238,guide:.238})
 box(pump,char,.762,0,-.008,1.55,.23,.107)
 cyl(pump,graphite,0,0,.004,.439,.124)
 ring(pump,steel,0,0,.071,.426,.017)
 ring(wheel,amber,0,0,.128,.354,.039,'flyRing')
 ring(wheel,enamel,0,0,.123,.297,.019)
 for(let j=0;j<7;j++){
  const a=j*tau/7
  line(wheel,steel,[.052*cos(a),.052*sin(a),.125],[.349*cos(a+.24),.349*sin(a+.24),.125],.032,.019)
 }
 cyl(wheel,char,0,0,.132,.107,.13)
 cyl(wheel,steel,0,0,.193,.068,.026)
 cyl(wheel,signal,R,0,.183,.053,.157)
 line(rod,enamel,[0,0,0],[L,0,0],.046,.033)
 for(const x of [0,L])bearing(rod,x,0,.01,.08)
 cyl(rod,signal,0,0,.063,.049,.04)
 line(shoe,steel,[0,0,0],[.64,0,0],.038)
 line(shoe,signal,[.543,0,0],[.628,0,0],.094)
 const barrel=group(pump,'sleeve',seat,0,.238)
 const sleeve=(x,len,r,m)=>{
  const section=[[.116,0],[r,0],[r,len],[.116,len],[.116,0]]
  const o=put(barrel,new T.LatheGeometry(section.map(([a,b])=>new T.Vector2(a,b)),44),m,x)
  o.rotation.z=-PI/2
 }
 sleeve(0,.54,.138,glass)
 for(const x of [0,.49]){
  sleeve(x,.056,.159,steel)
  box(pump,graphite,seat+x+.025,0,.071,.081,.25,.055)
 }
 for(const y of [-.153,.153])line(barrel,amber,[0,y,0],[.54,y,0],.013)
 if(detail)for(let j=0;j<=9;j++)box(barrel,char,.064+.043*j,.093,.105,.009,j%3?.027:.062,.011)
 const guard=unit(spine,'dial','刻度防护环',[-1.07,.155,1.207],[0,0,1],0,{mount:'pump',at:[0,0,.372],travel:[.272,.315]})
 ring(guard,graphite,0,0,0,.45,.026)
 ring(guard,enamel,0,0,.018,.416,.028)
 dial(guard,0,0,.049,.414,60,graphite)
 for(const a of [1.02,2.58,3.88,5.24]){
  const x=.46*cos(a),y=.46*sin(a)
  cyl(guard,char,x,y,-.127,.031,.263)
  bolt(guard,x,y,.028,.029,signal)
 }
 const act=(p,k,label)=>parts.push({id:k,node:k,role:label,layer:'drive',anchors:{base:[0,0,0]},inspect:{label}})
 function bind(p,k,label,parent,input,anchor,axis,sweep,hint){
  act(p,k,label)
  groups.find(x=>x.id===parent).parts.push(k)
  edges.push({type:'hinge',from:{part:parent,anchor:'base'},to:{part:k,anchor:'base'}})
  grip(p,input,anchor,axis,sweep,hint)
 }
 bind(wheel,'fly','手摇轮','pump','pumpDrive',[0,.344,.165],Z,tau,'转动飞轮，观察活塞')
 bind(receiver,'receiver','抬升听盘','ear','listen',[-.61,1.24,0],Z,.55,'扳动听盘')
 bind(fluke,'fluke','舵根','rudder','trim',[1.16,1.21,.12],Y,.98,'摆动尾舵')
 const vane=c.parts.get('bladeA0')
 grip(vane,'flush0',[.23,-1.79,.05],X,g.aperture,'张合第一对鳃桨')
 if(hi){
  // Opposed shoulders, bolt circle and retaining lips stay with the bearing.
  const support=c.collar(pump,'seatRing',{radius:.437,bore:.81,depth:.146,material:steel,accent:char})
  support.position.z=.067;support.rotation.x=PI/2
  for(let j=0;j<29;j++){
   const a=j*tau/29
   box(wheel,amber,.374*cos(a),.374*sin(a),.13,.031,.026,.046).rotation.z=a
  }
  for(const s of [-1,1]){
   cable(pump,s===1?amber:rubber,[[.224,s*.309,.063],[.504,s*.305,.099],[.786,s*.226,.174],[seat+.08,s*.18,.238],[seat+.147,s*.15,.238]],.02)
   for(const x of [.537,.66,.782])bolt(pump,x,s*.082,.052,.021,amber)
   const y=.136*s
   box(pump,char,.633,y,.092,.49,.043,.082)
   line(pump,steel,[.384,y,.092],[.292,.273*s,.055],.019)
  }
  for(let j=0;j<=32;j++){
   const x=.068+.0126*j
   box(barrel,j%4?steel:graphite,x,-.081,.113,.004,j%4?.025:.062,.008)
  }
  const plaque=(u,v)=>[.45+.37*u,-.086+v*.172,.06+.014*sin(PI*v)]
  put(pump,c.sheet(20,10,plaque),steel,0,0,0,'plaque')
  focusBake.push({owner:'pump',low:'plaque',recipe:'engrave',count:23,rows:3,steps:7,height:.0018,size:512,mode:'preserve',color:[.89,.64,.37],mark:[.41,.29,.17],tint:.91,required:true,zoom:10,reason:'活塞检修标尺'})
  for(let j=0;j<6;j++){
   const x=-1.96+j*.209
   bolt(spine,x,.172,.422,.02)
   line(spine,amber,[x,.12,.36],[x+.07,.18,.42],.014)
  }
 }
 // Curved rear label keeps its own chart and does not depend on the front controls.
 const label=c.localGeometry('tankBand',{revision:3,r:.262,n:small?12:48},({r,n})=>c.sheet(24,n,(u,v)=>[-.49+.778*u,-r*sin(tau*v),-r*cos(tau*v)]))
 for(let j=0;j<=24;j++){
  const n=label.attributes.normal
  n.setXYZ(j,0,0,-1);n.setXYZ(n.count-25+j,0,0,-1)
 }
 put(pack,label,enamel,0,0,0,'tankBand')
 focusBake.push({owner:'accu',low:'tankBand',recipe:'facetRibs',count:14,steps:4,height:.0006,size:512,mode:'preserve',color:[.77,.82,.78],mark:[.61,.68,.65],tint:.82,required:true,zoom:6,reason:'背侧分区陶瓷环'})
 c.describe({schema:'genovate.artifact/1',parts,edges})
 const tasks={Sound:[
  {at:0,label:'听盘归零 · 尾舵预偏',drive:'trim',hold:true},
  {at:S(.32),label:'捕获回声',drive:'listen'},
  {at:S(Math.min(...stationTimes)),label:'首对鳃桨接力',drive:'flush0',release:false},
  {at:S(2.97),label:'双列卸载 · 配平停靠',contact:'spine',drive:'roll',hold:true},
  {at:S(4.2),label:'尾桨先回收',drive:'trim'},
  {at:S(5.64),label:'桨尖回弹 · 恢复平衡',drive:'flick',hold:true}]}
 const ports=stationTimes.map((_,i)=>({input:'flush'+i,x:i/(N-1)*2-1,gain:.66,lag:.044*i,recovery:.34+i*.033}))
 ports.push({input:'trim',x:.75,gain:-.41,lag:.11},{input:'listen',x:-.85,gain:.71,lag:0},{input:'roll',x:0,gain:.28,directional:true,lag:.21})
 const drive={inputs,mechanisms,handles,joints,tasks,title:'亲手操纵',stimulus:{world:'cave',stopAt:true,verb:'移动回声源，试试让它停泊',ports}}
 const viewer={title:'听潮栉',name:'SONDE   /   31',subtitle:'扳动听盘，看鳃桨依次排流。转动橙芯飞轮，试试偏心泵。',stage:'atelier',accent:'#b73f1d',camera:[-.42,.27,1],art:{scale:1.09,mobileScale:1.09,heroSec:1.62,lighting:{environment:.7,bounce:.38,intensity:2.64,edge:2.57,key:'#fff4dc',rim:'#bde5fc'}},focusId:'spine',detailId:'pump',detailScale:3.7,defaultClip:'Sound',peakSec:2.97,
 actions:[{id:'respond',clip:'Sound',label:'听潮排流',feedback:'听盘先抬起，双列桨依次张开',startSec:0,peakSec:2.97}],
 explanation:{order:['ear','rakeA','pump','accu','rudder'],summary:'从听盘到鳃桨，沿空心脊柱追踪回声。',pump:'转动飞轮。偏心销推连杆，活塞在透明缸内往复。',ear:'推听盘，双支撑绕同一轴转动。',bladeA0:'先看第一对，随后各对从左向右排开。',accu:'背舱隔开工作面与回流管。',rudder:'尾舵延后摆动，补偿双列鳃桨的侧倾。'}}
 viewer.sceneTask={
  world:'ice',medium:'water',goal:'passGap',interaction:{target:'berg',gesture:'probe',channel:'listen',node:sensors[0].node,at:sensors[0].at,verb:'探测冰隙',hint:'按住听盘探测，沿冰缘拖动浮冰',feedback:{metric:'width',anchor:sensors[0].node,label:'鳃桨展开'}},forward:-1,tail:3.2,target:'exit',hint:'拖动浮冰，改变它面前的水道',
  objects:[
   {id:'berg',label:'浮冰',shape:'ice',size:[1.4,5,4],center:[-6.4,0,4.3],solid:true,dragAxis:[0,0,1],range:[-4,1]},
   {id:'bank',shape:'ice',size:[1.4,5,4],center:[-6.4,0,-3.85],solid:true},
   {id:'exit',shape:'ring',center:[-11,0,0],radius:1.35}
  ],fins,sensors,hull:[5.3,1.5,2.15],mass:1.6+fins.reduce((n,f)=>n+.038*f.area*(1-1/c.lengthFor(f.node,`y`)),0),inertia:13,buoyancy:4,drag:.29,resistance:2.6,flow:[0,0,.03],
  traits:['aperture','delay','combs','reach','echoes'],
  control:{nominalStroke:.152,scan:'listen',roll:'roll',trim:'trim',shaft:'pumpDrive',delay:g.delay*.22,fold:.5,hz:.91,range:3.8,turn:3}
 }
 return {viewer,drive,focusBake,
 checks:[{part:'receiver',times:[0,1.24],min:24},{part:'bladeA0',times:[0,stationTimes[0]+.92],min:17},{part:'piston',path:'position',axis:0,times:[3.6,7.2],min:.2}],
 motionRegions:[{roots:['flyRing','linkage'],neighbors:['sleeve'],gap:.017,inputs:[0,.125,.25,.5,.75,.92].map(pumpDrive=>({pumpDrive}))}],
 inspection:{schema:'genovate.inspection/1',global:{reference:'spine',groups,strategy:'auto',direction:[-.51,.48,1],labels:['ear','pump','rudder','bladeA0'],pose:{clip:'Sound',time:0}}}}
}
