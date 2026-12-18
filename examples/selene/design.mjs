// SELENE 07 | rail-mounted shelter deployment rig. Dimensions in scene units.
export function build(c){
 const {T,root,genome:g,add,mat,mesh}=c,{PI,sin,cos}=Math
 const ice=mat(0xe7e6db,.36,.29),black=mat(0x1c242e,.73,.29),ti=mat(0x8b949b,.8,.27),grey=mat(0x4d5661,.57,.49),rust=mat(0xe15418,.34,.24),foil=mat(0xe6a74c,.78,.31),cell=mat(0x162947,.47,.23),glass=mat(0x081323,.51,.18),cyan=mat(0x95f6ff,.2,.21,0x59cbe2)
 const parts=[],edges=[],groups=[],inputs=[],mechanisms=[],responses=[]
 let n=0
 const part=(parent,id,role,at,axis,order=1)=>{
  const o=add(parent,id);o.position.fromArray(at)
  parts.push({id,node:id,role,layer:order>=2?'drive':'structure',anchors:{base:[0,0,0]},inspect:{label:role}})
  if(id.startsWith('vault')&&id!=='vault0')groups.find(x=>x.id==='vault0').parts.push(id)
  else if(id.startsWith('pod'))groups.find(x=>x.id==='runner'+id.slice(3)).parts.push(id)
  else groups.push({id,travel:id==='shoe'?[.43,.48]:id==='gantry'?[.12,.19]:undefined,phase:id==='gantry'?[.57,1]:id.startsWith('wing')?[0,.31]:id.startsWith('runner')?[.31,.57]:[0,.5],label:id==='vault0'?'伸缩防护筒':role,parts:[id],axis,order,fixed:!axis})
  if(axis)edges.push({type:'mount',from:{part:parent===root?'ways':parent.name,anchor:at},to:{part:id,anchor:'base'}})
  return o
 }
 const put=(o,geo,m,pos,id)=>{const q=mesh(o,id??o.name+'f'+ ++n,geo,m);q.position.fromArray(pos);return q}
 const box=(o,d,m,p,r=0,id)=>r&&!c.proxy?c.fab.block(o,id??o.name+'f'+ ++n,d,r,m,p):put(o,new T.BoxGeometry(...d),m,p,id)
 function rod(o,a,b,r,m,k=12){
  const p=new T.Vector3(...a),v=new T.Vector3(...b).sub(p)
  const q=put(o,new T.CylinderGeometry(r,r,v.length(),c.proxy?6:k),m,p.addScaledVector(v,.5).toArray())
  q.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());return q
 }
 const floor=-1.64,base=-2.97,R=g.vault,N=g.bays,L=4.84,pitch=.15,run=L-N*pitch,d=L/N+.085
 const ways=part(root,'ways','地基双轨',[0,0,0],null,0)
 for(const s of [-1,1]){
  const z=s*2.2
  box(ways,[8.45,.074,.115],ti,[0,-1.194,z+s*.234],.014)
  for(let j=0;j<8;j++)box(ways,[.165,.116,.142],grey,[(j-3.5)*1.12,-1.24,z+s*.187],.014)
  for(const y of [-1.54,-1.24])box(ways,[8.45,.106,.34],ti,[0,y,z],.016)
  box(ways,[8.4,.26,.14],black,[0,-1.39,z])
  for(let i=0;i<25;i++){
   const x=(i-12)*.34
   box(ways,[.061,.044,.35],i%5?grey:rust,[x,-1.179,z])
   if(i%4===0)box(ways,[.32,.13,.73],black,[x,-1.575,z],.022)
  }
 }
 for(let i=0;i<9;i++)box(ways,[.13,.19,4.34],grey,[-3.78+i*.94,-1.49,0])
 box(ways,[6.86,.16,3.33],ti,[-.45,-1.29,0],.025)
 for(let k=0;k<36;k++)box(ways,[.009,.022,3.24],black,[-3.69+k*.182,-1.204,0])
 const stages=[[0,0],[.09,0],[.69,1],[.81,1],[1,0]]
 const signal=(id,label,curve,lag,track=stages)=>{
  inputs.push({id,label,stages:{default:track}})
  responses.push({input:id,object:'stake',axis:0,curve,lag})
 }
 signal('pull','牵引行程',[[-2,0],[2.65,1]],g.delay)
 signal('lock','压合',[[-2,0],[1.83,0],[2.46,.58],[2.65,1]],g.delay*1.43,[[0,0],[.54,0],[.71,1],[.76,1],[.84,0],[1,0]])
 signal('array','展开电池板',[[-2,.12],[-.25,.95],[1.6,.84],[2.65,1]],.55,[[0,0],[.2,1],[.57,.84],[.7,1],[.83,.76],[1,0]])
 const slide=(o,x)=>mechanisms.push({type:'slide',node:o.name,origin:o.position.toArray(),input:'pull',axis:[1,0,0],min:0,max:x})
 const hinge=(o,input,axis,min,max)=>mechanisms.push({type:'hinge',node:o.name,axis,input,min,max})
 const at=(x,r,a)=>[x,.02+r*sin(a),r*cos(a)]
 function arch(o,x,r,w,h,m){
  const sh=new T.Shape()
  const bottom=r>=1.94?-.22:-1.204
  sh.moveTo(r,bottom);sh.lineTo(r,0);sh.absarc(0,0,r,0,PI,false);sh.lineTo(-r,bottom);sh.lineTo(-r+h,bottom);sh.lineTo(-r+h,0);sh.absarc(0,0,r-h,PI,0,true);sh.lineTo(r-h,bottom);sh.closePath()
  const geo=new T.ExtrudeGeometry(sh,{depth:w,curveSegments:c.proxy?10:34,bevelEnabled:!c.proxy,bevelThickness:.003,bevelSize:.003,bevelSegments:2})
  geo.rotateY(-PI/2)
  return put(o,geo,m,[x+w/2,.02,0])
 }
 for(let i=0;i<=N;i++){
  const id='vault'+i,r=R-i*.073
  const o=part(root,id,i?'伸缩壳段 '+i:'锚固舱门',[base+pitch*i,0,0],i?[-.3,.7,i%2?1:-1]:[-1,.24,0])
  if(i)slide(o,run*i/N)
  arch(o,0,r,d,.028,i%3?ice:grey)
  arch(o,-d*.27,r+.011,.019,.017,grey)
  for(let j=1;j<=4;j++){
   const a=j*PI/5
   box(o,[d*.55,.13,.013],i%3?ti:foil,at(0,r+.008,a),.005).rotation.x=-a
  }
  arch(o,d*.45,r+.018,.052,.043,black)
  arch(o,d*.37,r+.009,.044,.022,i%3?foil:rust)
  for(const s of [-1,1]){
   for(let j=0;j<5;j++)box(o,[.025,.16,.012],j===0?rust:ti,[-d*.34+j*.052,-.23,s*(r+.01)],.003)
   for(let j=0;j<3;j++)box(o,[d*.17,.07,.015],cell,[(j-1)*d*.21,-.059,s*(r+.013)],.006)
   box(o,[d*.95,.08,.023],black,[0,-.86,s*r])
   box(o,[d*.68,.12,.022],i%2?foil:ice,[0,-.58,s*(r+.014)])
  }
  if(!i){
   box(o,[.16,1.40,R*1.95],grey,[-.44,-.46,0],.058)
   const crown=new T.Shape();crown.absarc(0,0,R-.06,0,PI,false);crown.closePath()
   put(o,new T.ExtrudeGeometry(crown,{depth:.16,curveSegments:28,bevelEnabled:false}).translate(0,0,-.08).rotateY(-PI/2),grey,[-.41,0,0])
   rod(o,[-.53,-.18,0],[-.31,-.18,0],1.01,foil,48)
   rod(o,[-.54,-.18,0],[-.29,-.18,0],.92,black,48)
  }
 }
 const carrier=part(root,'gantry','牵引龙门',[base+N*pitch+.824,0,0],[1,0,0],1)
 slide(carrier,run)
 if(c.direction==='portal'){
  // A competing portal with a linked transverse pressure roller.
  for(const s of [-1,1]){
   box(carrier,[.48,3.76,.41],ti,[0,1.39,s*2.23],.06)
   rod(carrier,[-.42,.02,s*2.22],[0,2.68,s*2.22],.129,rust)
  }
  box(carrier,[1.36,.56,4.87],ice,[0,3.31,0],.086)
  const ram=add(carrier,'pressPortal');ram.position.set(.57,2.92,0)
  mechanisms.push({type:'slide',node:ram.name,input:'lock',origin:ram.position.toArray(),axis:[0,-1,0],min:0,max:1.46})
  box(ram,[.37,.42,4.2],rust,[0,0,0])
  for(const s of [-1,1])rod(ram,[0,0,s*1.89],[0,1.45,s*1.89],.08,ti)
 }
 arch(carrier,0,2.13,.31,.22,black)
 for(const x of [-.23,.23])arch(carrier,x,2.16,.086,.13,ti)
 for(let j=0;j<17;j++){
  const a=(j+.5)*PI/17
  box(carrier,[.63,.33,.17],j===8?rust:j%4?ice:foil,at(0,2.15,a),.035).rotation.x=-a
  for(const k of [-1,1])rod(carrier,at(.26,2.135,a+k*.042),at(.36,2.135,a+k*.042),.036,black)
 }
 const cap=R-N*.073
 arch(carrier,-.11,cap+.11,.27,.14,foil)
 for(const sign of [-1,1])rod(carrier,[-.445,.25,sign*(cap-.018)],[-.19,.25,sign*(cap-.018)],.041,black)
 for(let j=0;j<7;j++)rod(carrier,at(0,cap+.08,j*PI/6),at(0,1.99,j*PI/6),.077,ti)
 for(const s of [-1,1]){
  const side=s<0?'Far':'Near'
  const car=part(carrier,'runner'+side,'驱动履座 '+(s>0?'右':'左'),[0,-.754,s*2.2],[0,.02,s],2)
  box(car,[1.96,.48,.69],black,[0,.05,0],.075)
  box(car,[1.66,.36,.74],ice,[0,.27,0],.086)
  for(let j=-1;j<=1;j++){
   const x=j*.68
   for(const end of [-1,1])rod(car,[x,.03,end*.398],[x,.146,end*.398],.058,ti,16)
   const wheel=add(car,'wheel'+side+(j+1));wheel.position.set(x,-.17,0)
   hinge(wheel,'pull',[0,0,1],0,-run/.227)
   for(const face of [-1,1]){
    for(let b=0;b<6;b++){
     const a=PI*b/3
     rod(wheel,[.132*cos(a),.132*sin(a),face*.431],[.132*cos(a),.132*sin(a),face*.449],.019,b?black:rust,8)
    }
    rod(wheel,[0,0,face*.45],[0,0,face*.475],.052,foil,12)
   }
   rod(car,[x,-.17,-.39],[x,-.17,.39],.227,grey,32)
   rod(car,[x,-.17,-.43],[x,-.17,.43],.17,ti,28)
   rod(car,[x,-.17,-.45],[x,-.17,.45],.095,black,24)
  }
  box(car,[.27,.58,.78],rust,[.51,.12,0],.045)
  for(let j=0;j<7;j++)box(car,[.047,.24,.048],grey,[-.57+j*.1,.27,s*.36],.012)
  const pod=part(carrier,'pod'+side,'供电与热控 '+(s>0?'右':'左'),[0,.23,s*2.55],[0,.16,s],2)
  box(pod,[.86,1.14,.57],ice,[0,0,0],.12)
  box(pod,[.91,.3,.62],black,[0,.14,0],.06)
  for(let j=0;j<5;j++)box(pod,[.6,.028,.051],ti,[0,.04+j*.05,s*.32])
  for(let j=0;j<2;j++)rod(pod,[-.49+j*.98,-.5,0],[-.49+j*.98,.47,0],.065,foil)
  const wing=part(carrier,'wing'+side,'折叠光伏 '+(s>0?'右':'左'),[0,.86,s*2.55],[0,.55,s],3)
  hinge(wing,'array',[1,0,0],-s*1.34,s*.17)
  for(const x of [-.46,.46]){
   rod(pod,[x,.41,0],[x,.637,0],.074,black)
   rod(pod,[x-.12,.63,0],[x+.12,.63,0],.067,foil)
   rod(pod,[x,-.45,0],[x,-.69,-s*.24],.075,ti)
  }
  const a=g.leaf*.84
  const support=part(carrier,'base'+side,'翼根可卸匣 '+side,[0,.23,s*2.55],[0,1,s],3)
  groups.pop();groups.at(-1).tether='cable';groups.at(-1).lift=[0,.12,0]
  groups.at(-1).parts.push(support.name,groups.find(x=>x.id==='runner'+side).parts.pop())
  const joint=mechanisms.at(-1)
  const sol=c.actuator(wing,joint,{mounts:[.26,.39,.55,.65].map(y=>[.60,-y,.07*s]),
   pickups:[.18,.23,.34,.41].map(z=>[.60,-.046,z*s*a]),radius:.035,metal:ti,paint:foil,liner:black,length:.42,overlap:.033,segments:9})
  support.add(carrier.getObjectByName(wing.name+'Link')).children.at(-1).position.set(0,.63,0)
  const pin=sol.pickup
  rod(support,[.32,.63+sol.fixed[1],sol.fixed[2]],[.60,.63+sol.fixed[1],sol.fixed[2]],.06,grey)
  rod(wing,[.42,-.044,pin[2]],[.64,-.044,pin[2]],.014,grey)
  const alpha=Math.atan2(pin[2],pin[1])
  const cut=c.slottedPlate({radius:Math.hypot(pin[1],pin[2]),width:.032,depth:.022,margin:.036,
    start:alpha+Math.min(joint.min,joint.max)-.03,end:alpha+Math.max(joint.min,joint.max)+.03})
  put(support,cut,grey,[.532,.63,0])
  rod(wing,[.49,pin[1],pin[2]],[.58,pin[1],pin[2]],.015,ti)
  for(const depth of [.544,.556,.565])rod(support,[depth,.63,0],[depth+.01,.63,0],.122-(depth-.544)*2,depth===.556?foil:black,32)
  for(let i=0;i<8;i++){
   const b=PI*i/4,y=.63+.083*sin(b),z=.083*cos(b)
   rod(support,[.57,y,z],[.59,y,z],.012,ti,6)
  }
  for(const edge of [-1,1]){
   rod(wing,[edge*.79,-.051,0],[edge*.79,-.051,s*a],.018,ti)
   rod(wing,[edge*.79,-.051,s*a],[0,-.051,0],.013,foil)
   box(wing,[.11,.09,.18],black,[edge*.65,-.011,s*a*.16],.017)
  }
  for(let j=0;j<28;j++)box(wing,[.004,.003,a*.93],ti,[(j-13.5)*.056,.048,s*a*.525])
  for(let i=-2;i<=2;i++)box(wing,[.008,.012,a*.98],foil,[i*.272,.052,s*a*.52])
  for(const x of [-.79,.79])box(wing,[.064,.03,.07],rust,[x,.053,s*a*.97],.01)
  for(let j=-2;j<=2;j++)box(wing,[.025,.054,a*.98],black,[j*.35,-.044,s*a*.53])
  for(let j=0;j<4;j++)box(wing,[1.66,.018,.014],foil,[0,-.055,s*a*(j+.4)/4])
  box(wing,[1.68,.061,a],ti,[0,.0,s*a*.52],.014)
  for(let i=0;i<6;i++)for(let j=0;j<4;j++)box(wing,[.254,.021,a*.222],cell,[(i-2.5)*.272,.036,s*a*(j+.64)/4])
 }
 const visor=part(carrier,'head','定位双目',[.13,2.36,0],[.3,1,0],2)
 box(visor,[.55,.32,.93],black,[0,0,0],.075)
 box(visor,[.63,.108,1.02],ice,[.018,.16,0],.041)
 for(let j=0;j<9;j++)box(visor,[.3,.034,.034],ti,[-.05,.223,(j-4)*.095],.008)
 for(const x of [-.17,.17])rod(visor,[x,-.24,0],[x,-.1,0],.11,foil)
 rod(visor,[-.14,.2,-.39],[-.14,.69,-.39],.017,ti)
 rod(visor,[-.14,.69,-.39],[-.14,.74,-.39],.039,rust)
 for(const s of [-1,1]){
  rod(visor,[.21,0,s*.25],[.36,0,s*.25],.14,black,32)
  rod(visor,[.35,0,s*.25],[.38,0,s*.25],.105,glass,32)
  rod(visor,[.38,0,s*.25],[.383,0,s*.25],.042,cyan)
 }
 const lock=part(carrier,'shoe','前端压锁',[.29,1.54,0],[1,.02,0],3)
 hinge(lock,'lock',[0,0,1],.14,-1.31)
 rod(lock,[0,0,-.28],[0,0,.28],.128,ti,24)
 box(lock,[.75,.147,.34],rust,[.35,0,0],.037)
 box(lock,[.16,.24,.48],black,[.69,0,0],.044)
 for(let k=0;k<14;k++){
  const a=2*PI*k/14
  rod(c.parts.get('vault0'),[-.57,-.18+.955*sin(a),.955*cos(a)],[-.62,-.18+.955*sin(a),.955*cos(a)],.041,ti,8)
 }
 rod(c.parts.get('vault0'),[-.56,-.18,0],[-.6,-.18,0],.71,grey,48)
 rod(c.parts.get('vault0'),[-.6,-.18,0],[-.65,-.18,0],.46,black,48)
 rod(c.parts.get('vault0'),[-.65,-.18,0],[-.655,-.18,0],.37,cell,48)
 // A common control operates bilateral locks without a crossbar in the entrance.
 for(const s of [-1,1]){
  const k=s>0?'R':'L'
  rod(carrier,[.085,1.56,s*.206],[.29,1.54,s*.206],.098,black,24)
  rod(lock,[0,0,s*.273],[0,0,s*.302],.086,foil,24)
  rod(lock,[0,0,s*.302],[0,0,s*.318],.05,black,6)
  rod(lock,[.135,.03,s*.18],[.62,.03,s*.18],.022,ti)
  // Each spindle is supported between the crown plate and its own thrust collar.
  rod(carrier,[.071,1.36,s*.204],[.071,1.94,s*.204],.085,grey)
  rod(carrier,[.306,1.91,s*.69],[.146,1.91,s*.69],.069,foil,24)
  rod(carrier,[.072,1.33,s*.201],[.072,1.421,s*.201],.121,ti,24)
  const arm=add(carrier,'catch'+k)
  arm.position.set(.2,.04,s*(cap+.42))
  hinge(arm,'lock',[1,0,0],s*.06,s*1.35)
  mechanisms.at(-1).interval=[.07,.88]
  let prev=[.12,1.55,s*.204]
  for(let j=0;j<=12;j++){
   const a=j*PI/24,at=[.13,.04+1.56*cos(a),s*(.204+(cap+.216)*sin(a))]
   rod(carrier,prev,at,.034,black,12)
   if(j%3===0)rod(carrier,[.062,at[1],at[2]],[.169,at[1],at[2]],.057,ti,12)
   prev=at
  }
  box(arm,[.21,.416,.094],rust,[0,-.192,0],.022)
  for(const x of [-.108,.108])rod(arm,[x,-.065,0],[x,-.386,0],.023,ti)
  rod(arm,[.15,-.423,0],[.17,-.423,0],.048,black,6)
  rod(arm,[-.16,0,0],[.16,0,0],.104,black,24)
  rod(arm,[.16,0,0],[.18,0,0],.068,ti,8)
  rod(arm,[-.15,-.423,0],[.15,-.423,0],.075,ti)
  box(carrier,[.23,.34,.61],grey,[0,.04,s*(cap+.438)],.034)
  const car=c.parts.get('runner'+(s>0?'Near':'Far')),foot=add(car,'foot'+k)
  foot.position.set(.87,.44,s*.24)
  mechanisms.push({node:foot.name,type:'slide',origin:foot.position.toArray(),input:'lock',axis:[0,-1,0],min:0,max:.253})
  box(car,[.32,.37,.41],grey,[.87,.41,s*.24],.058)
  rod(foot,[0,-.54,0],[0,.29,0],.087,ti,24)
  rod(foot,[0,-.59,0],[0,-.51,0],.114,rust,24)
  rod(foot,[0,.26,0],[0,.304,0],.1,cyan,18)
  for(const u of [-1,1]){
   rod(car,[u*.64,-.02,s*.37],[u*.36,.45,s*.37],.033,ti)
   box(car,[.52,.095,.11],black,[u*.38,.464,s*.32],.016)
   rod(car,[u*.38,.14,s*.38],[u*.38,.14,s*.406],.047,foil,6)
  }
  const flag=add(carrier,'flag'+k)
  flag.position.set(.366,1.91,s*.69)
  hinge(flag,'lock',[1,0,0],-s*1.23,0)
  mechanisms.at(-1).interval=[.78,1]
  rod(flag,[-.12,0,0],[.06,0,0],.064,ti)
  box(flag,[.061,.414,.11],rust,[0,.173,0],.013)
  box(flag,[.064,.117,.115],cyan,[0,.321,0],.009)
  rod(carrier,[.17,1.91,s*.69],[.17,2.06,s*.69],.065,black)
 }
 for(const s of [-1,1]){
  const g=c.parts.get('runner'+(s>0?'Near':'Far'))
  const roller=add(g,'soil'+(s>0?'N':'F'));roller.position.set(0,-.78,s*.82)
  hinge(roller,'pull',[0,0,1],0,-run/.098)
  rod(g,[0,.25,.34*s],[0,-.78,.66*s],.041,foil)
  rod(g,[0,-.78,.66*s],[0,-.78,.95*s],.028,ti)
  rod(roller,[0,0,-.11],[0,0,.11],.098,black,24)
  for(let k=0;k<10;k++)box(roller,[.012,.029,.197],grey,[.095*cos(k*PI/5),.095*sin(k*PI/5),0]).rotation.z=k*PI/5
  for(let i=0;i<10;i++){
   const a=PI*(i+1)/11
   rod(carrier,at(.073,cap+.09,a),at(.073,1.993,a+.125*s),.022,grey)
   rod(carrier,at(.089,cap+.09,a),at(.104,1.985,a+.125*s),.007,foil)
  }
 }
 const plate=new T.BoxGeometry(.61,.18,.006)
 put(c.parts.get('podNear'),plate,ti,[0,-.255,.286],'scalePlate')
 c.describe({schema:'genovate.artifact/1',parts,edges})
 const drive={inputs,mechanisms,handles:[{part:'shoe',mode:'rotate',axis:[0,0,1],anchor:[.66,0,.18],input:'lock',sweep:-1.45,label:'转动压锁'}]}
 const site=(geo,m,at)=>{const o=new T.Mesh(geo,m);o.position.fromArray(at);c.site.add(o);return o}
 const beacon=site(new T.CylinderGeometry(.065,.092,.89,16),rust,[0,.38,0]);beacon.userData.anchor='stake'
 site(new T.BoxGeometry(.26,.24,.13),cyan,[0,.85,0]).userData.anchor='stake'
 let seed=3326
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 // Low sun, dark regolith. The soil texture is generated locally in sRGB.
 const clamp=x=>Math.max(0,Math.min(1,x)),sq=x=>x*x,fract=x=>x-Math.floor(x)
 const hash=(x,z)=>fract(sin(127.1*x+311.7*z)*43758.5453)
 const noise=(x,z)=>{
  const i=Math.floor(x),j=Math.floor(z),s=x-i,t=z-j
  const a=s*s*(3-2*s),b=t*t*(3-2*t)
  return (hash(i,j)*(1-a)+hash(i+1,j)*a)*(1-b)+(hash(i,j+1)*(1-a)+hash(i+1,j+1)*a)*b
 }
 const detail=(x,z)=>noise(x,z)*.52+noise(x*2.09,z*2.09)*.26+noise(x*4.2,z*4.2)*.14+noise(x*9,z*9)*.08
 const craters=[[-6,1,1.65],[3,-6.1,1.8],[5.3,2.7,1.13],[1,5.9,.96],[-2,-4.6,.89],[-7.4,-4,2]]
 function h(x,z){
  const r=Math.hypot(x,z),edge=clamp((r-4.55)/1.35)
  let y=.19*(detail(x*.74,z*.74)-.42)+clamp((r-8)/8)*(2.75*detail(x*.225,z*.225)-.73)
  for(const [a,b,c] of craters){
   const u=Math.hypot(x-a,z-b)/c
   y+=c*(.13*Math.exp(-sq((u-1)*6))-.22*Math.max(0,1-u*u))
  }
  return edge*y
 }
 const dirt=c.localMaterial('Rock030',{repeat:[5.4,5.4],fallback:mat(0x9c9c9c,.02,.97)})
 dirt.normalScale.set(.25,.25)
 const land=c.terrain({height:h,seed:4421,segments:c.proxy?38:164,extent:23,origin:[0,floor-.009,0],material:dirt,tint:(x,z,y)=>{
  const r=Math.hypot(x,z),shade=clamp(.85+1.4*(h(x-.11,z+.07)-y)+.4*(detail(x*1.2,z*1.2)-.5))
  const tracks=clamp(1-Math.abs(Math.abs(z)-2.2)*3.4)*clamp(4.75-Math.abs(x))
  const v=(.72+.75*shade)*(1-.54*tracks)*(1-.23*clamp((r-8)/7))
  return [v*.96,v,v*1.06]
 }})
 land.scatter({count:c.proxy?35:1280,min:.018,max:.28,allow:(x,z,r)=>Math.hypot(x,z)>4.75+r,
  materials:[mat(0x656264,.08,.89),mat(0x8a8883,.06,.84),mat(0x43424a,.11,.8)]})
 const ridgeStone=mat(0x26252a,.02,.97)
 for(let j=0;j<3;j++){
  const g=new T.PlaneGeometry(2,1,192,9),p=g.attributes.position
  for(let i=0;i<p.count;i++){
   const q=PI*p.getX(i),a=p.getY(i)+.5,d=15+j*3+a*2
   const height=1.32*detail(sin(q)*5+j,cos(q)*5)+.35*sin(q*11+j)+.67*j
   p.setXYZ(i,d*sin(q),-1.32+a*height,d*cos(q))
  }
  g.computeVertexNormals();site(g,ridgeStone,[0,floor,0])
 }
 // Stylised Earth seen beyond the lip, with a terminator and broken cloud cover.
 const globe=new T.SphereGeometry(1.51,80,56),p=globe.attributes.position,ink=[]
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),cloud=clamp((detail(x*3+z*1.8,y*7+sin(x*5+z*3)*.53)-.52)*5)
  const gain=clamp(.17+.63*y-.58*x+.44*z)
  const coast=clamp((detail(x*2+z*.8,y*1.65)-.57)*16)
  ink.push(...[.018+.17*coast,.13+.13*coast,.43-.31*coast].map(v=>.007+gain*(v*(1-cloud)+cloud)))
 }
 globe.setAttribute('color',new T.Float32BufferAttribute(ink,3))
 const ocean=mat(0xffffff,0,.84);ocean.vertexColors=true
 site(globe,ocean,[-37,-.48,-32])
 // A surveyed work apron and distant pressure modules give a second scale.
 const slab=new T.BoxGeometry(1,1,1)
 const block=(m,x,y,z,a,b,d)=>{const q=site(slab,m,[x,y,z]);q.scale.set(a,b,d);return q}
 for(const s of [-1,1]){
  for(let i=0;i<25;i++){
   const x=(i-12)*.35
   block(i%4?ti:rust,x,floor+.012,2.76*s,.213,.024,.047)
   if(i%4===0)block(ice,x,floor+.014,2.89*s,.048,.029,.19)
  }
  for(let j=0;j<4;j++)block(black,(j-1.5)*2.32,floor+.001,s*2.18,2.27,.035,.61)
 }
 const anchor=[-8.5,-2.8],geo=new T.CylinderGeometry(.62,.62,2.7,32).rotateX(PI/2)
 for(let j=0;j<2;j++){
  const x=anchor[0]+j*1.64,z=anchor[1]-j*1.72,y=floor+h(x,z)
  block(black,x,y+.02,z,1.46,.18,2.99)
  site(geo,ice,[x,y+.63,z])
  for(const a of [-1.26,-.68,.68,1.26])site(new T.TorusGeometry(.63,.041,8,32),a>1?rust:grey,[x,y+.63,z+a])
  site(new T.CylinderGeometry(.44,.44,.073,32).rotateX(PI/2),grey,[x,y+.63,z+1.36])
  block(foil,x,y+1.27,z,.41,.12,1.24)
 }
 for(const [x,z] of [[-4.31,-2.64],[-4.31,2.64],[4.31,2.64],[4.31,-2.64]]){
  block(grey,x,floor+.087,z,.224,.188,.26)
  block(foil,x,floor+.202,z,.14,.056,.16)
  block(ice,x,floor+.375,z,.055,.31,.055)
  block(rust,x,floor+.544,z,.056,.085,.056)
 }
 const mastX=-5.03,mastZ=-3.56,sy=floor+h(mastX,mastZ)
 block(black,mastX,sy+1.25,mastZ,.05,2.5,.05)
 block(rust,mastX,sy+2.1,mastZ,.084,.52,.084)
 site(new T.SphereGeometry(.062,12,8),cyan,[mastX,sy+2.49,mastZ])
 const sceneTask={
  lighting:{ownGround:true,direction:[-.62,.55,1],at:[0,0,0],color:0xfff4df,strength:4.35,bounce:.82,reflection:.53,fill:0x7d8aa3,ground:0xc1b7ac,sky:[0xad9f8b,0x131f39,0xfff1d9]},
  sequence:{travel:'pull',clear:'array',catch:'lock'},
  trace:{channel:'pull',gain:.68,cells:88,tracks:[-1,1].map(s=>({from:[base+N*pitch+.824,floor+.003,3.02*s],to:[base+N*pitch+.824+run,floor+.003,3.02*s],width:.204,color:0x211e1a,opacity:.74}))},
  goal:'exposure',medium:'vacuum',world:'lunar',sky:0x050813,grid:false,floor,eye:[1,.49,1.27],frame:1.06,lookAt:[0,.3,0],
  presentation:{eyebrow:'SELENE    /    FIELD ASSEMBLY',accent:'#ffc06b',readout:'travel'},
  interaction:{target:'stake',node:'shoe',channel:'lock',gesture:'rotate',at:[.66,0,.18],verb:'转动锁柄',hint:'拖标桩铺设 · 转动锁柄，观察两侧卡爪与指示旗',feedback:{metric:'response',label:'牵引行程',anchor:'gantry'}},
  hint:'沿轨道拖动标桩，再拨前端压锁',messages:{idle:'收拢拱廊',probe:'双轨牵引 · 立旗锁止',blocked:'等待翼面让开或压锁释放',arrived:'压锁完成 · 立旗'},
  target:'stake',control:{axis:0,start:-2,extent:4.65},traits:['vault','delay','bays','leaf'],responses,
  objects:[{id:'stake',shape:'proxy',center:[1.72,-1.56,3.16],size:[.38,1,.38],dragAxis:[1,0,0],range:[-3.72,.93],label:'施工标桩',tagOffset:[-28,47]}]}
 return {drive,viewer:{title:'月垣 II',name:'SELENE 07',stage:'atelier',accent:'#da5d24',camera:[1,.55,1.28],focusId:'gantry',detailId:'head',defaultClip:'Deploy',peakSec:6.9,sceneTask,
 actions:[{id:'build',clip:'Deploy',label:'铺设拱廊',feedback:'双轨牵引筒节向外展开，末端压锁落下',startSec:0,peakSec:6.9}],beats:[[0,'待命'],[1,'展开侧翼'],[2,'牵引'],[6.9,'合拢压锁'],[8.1,'回收']],explanation:{order:['ways','gantry','vault1','runnerNear','wingNear','shoe'],summary:'沿双轨展开防护拱廊。滑动标桩改变目标位置，手动压锁可覆盖自动动作。'}},
 checks:[{part:'gantry',path:'position',times:[0,6.9],min:3.5}],
 inspection:{schema:'genovate.inspection/1',global:{reference:'ways',groups,strategy:'auto',direction:[1,.66,1.16],labels:['ways','gantry','head','shoe','wingNear','runnerNear'],pose:{clip:'Deploy',time:6.9}}}}
}
