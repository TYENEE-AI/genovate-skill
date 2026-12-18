// Lumen | deployable coastal spectrometer. One unit = 100 mm.
export function build(c){
 const {T,mat,genome:g,fabrication:{frame,plate,conduit,ferrule}}=c
 const {groups,part,put,block,set,drive,finish}=c.stageKit(),{cos,sin,PI}=Math
 const gantry=c.direction==='bridge',q=gantry?2.24:1.17
 const stock=(role,hex,m,r)=>{const a=mat(hex,m,r);a.userData.finishRole=role;return a}
 const paint=stock('coat',0xbec4b8,.13,.43),iron=stock('cast',0x293034,.71,.47),steel=stock('milled',0x9ba3a4,.91,.24),seal=stock('seal',0x191c20,.02,.73)
 const brass=stock('milled',0xab7640,.82,.29),stripe=stock('coat',0xb3441a,.21,.46)
 steel.userData.contactBand={axis:'v',center:.62,width:.24,start:.13,end:.8}
 const v=(p,id,m,x,y,z,a,b,d)=>put(p,id,new T.BoxGeometry(a,b,d),m,[x,y,z])
 const pin=(p,id,m,x,y,z,r,h,steps=12)=>put(p,id,new T.CylinderGeometry(r,r,h,steps).rotateX(PI/2),m,[x,y,z])
 const pipe=(p,id,m,path,r)=>put(p,id,conduit(path,r,r*3.7),m)
 const bed=part('plinth','减震铸座',[0,0,0],null)
 const base=[[-1.64,-.82],[-1.82,-.59],[-1.82,.67],[-1.54,.94],[1.54,.94],[1.82,.67],[1.82,-.59],[1.64,-.82]]
 put(bed,'sole',plate(base,.19,[[0,0,.36]],.043),iron,[0,-1.024,0]).rotation.x=-PI/2
 put(bed,'laminate',plate(base,.055,[[0,0,.38]]),paint,[0,-.892,0]).rotation.x=-PI/2
 const carrier=part('iris','升降光学匣',[0,0,0],[0,1,0],undefined,2)
 const travel=[.48,.76,.34][g.mode]
 drive(carrier,'raise','slide',[0,1,0],0,travel,g.lag,[[0,0],[.33,0],[1,1]],.074)
 const barrel=part('barrel','消光筒与挡光圈',[0,0,.16],[0,.16,1],'iris',3)
 const glass=mat(0x29696f,.48,.162,0x06252c)
 for(const [i,[z,r,inner,d,m]] of [[-.19,.79,.56,.81,iron],[.18,.81,.62,.061,paint],[.235,.774,.568,.059,seal],[.3,.748,.613,.086,steel],[.36,.709,.592,.06,brass],[.394,.628,.567,.043,iron]].entries()){
  put(barrel,'race'+i,ferrule(r*g.scale,inner*g.scale,d),m,[0,0,z])
 }
 pin(barrel,'window',glass,0,0,.163,.57,.19,64)
 for(let j=0;j<5;j++)put(barrel,'coating'+j,new T.TorusGeometry(.565-j*.008,.006,6,56),j?seal:brass,[0,0,.375-.021*j])
 for(let j=0;j<48;j++){
  const a=j*PI/24
  if(j%4===0)pin(barrel,'cap'+j,iron,.666*cos(a),.666*sin(a),.393,.029,.046,6)
  else v(barrel,'ruling'+j,paint,.67*cos(a),.67*sin(a),.393,.033,.007,.004).rotation.z=a
 }
 for(let k=0;k<6;k++)put(barrel,'reticle'+k,new T.TorusGeometry(.31+.037*k,.0041,5,64),k%2?steel:brass,[0,0,.34-.004*k])
 const ring=new T.SphereGeometry(.548,48,28);ring.scale(1,.088,1);ring.rotateX(PI/2)
 put(barrel,'optic',ring,glass,[0,0,.255])
 for(const s of [-1,1]){
  const n=s>0?'R':'L',x=s*1.081
  for(const z of [-.59,.65]){
   const k=n+(z>0?'f':'b')
   put(bed,'foot'+k,new T.CylinderGeometry(.158,.174,.126,28),seal,[s*1.49,-1.182,z])
   put(bed,'lug'+k,new T.CylinderGeometry(.081,.08,.073,6),steel,[s*1.57,-.827,z])
  }
  const stand=part('slide'+n,'导向立柱 '+n,[x,0,0],[s,.55,-.08])
  const rail=c.add(bed,'rail'+n);rail.position.x=x
  const profile=[[-.13,-.858],[.39,-.858],[.42,-.65],[.17,q-.19],[.1,q],[-.13,q]]
  const upright=put(stand,'web'+n,plate(profile,.32,[[.039,-.55,.085],[.017,q-.22,.061]],.019),paint,[s*.14,0,-.32])
  upright.scale.x=s
  frame(stand,'stay'+n,iron,[s*.42,-.823,-.62],[s*.21,q-.31,-.365],.106,.114)
  for(const z of [-.08,.23]){
   const id=n+(z<0?'b':'f')
   put(rail,'rod'+id,new T.CylinderGeometry(.044,.044,q+.774,24),steel,[0,(q-.79)*.5,z])
   for(const y of [-.23,.23])put(carrier,'bush'+id+(y<0?'u':'d'),ferrule(.094,.047,.164),brass,[x,y,z]).rotation.x=PI/2
   v(rail,'footing'+id,iron,0,-.83,z,.171,.128,.153)
   for(const y of [-.786,q-.051])v(stand,'seat'+id+(y<0?'u':'d'),iron,.19*s,y,z,.13,.13,.32)
  }
  v(carrier,'yoke'+n,iron,.855*s,0,.089,.326,.594,.47)
  for(const y of [-.23,.23])for(const z of [-.08,.23]){
   v(carrier,'web'+n+(z<0?'b':'f')+(y<0?'u':'d'),brass,s*.99,y,z,.137,.136,.112)
  }
  const door=part('guard'+n,'遮光翼 '+n,[s*1.167,0,.812],[s*.8,.25,1],undefined,2)
  drive(door,'open','hinge',[0,1,0],0,s*1.42,.072,[[0,0],[.42,.89],[1,1]])
  const poly=[[-.5,-.8],[.47,-.8],[.55,-.7],[.55,.72],[.39,.925],[-.38,.925],[-.55,.71],[-.55,-.7]]
  const leaf=put(door,'leaf'+n,plate(poly,.05,[[0,.44,.181],[0,-.36,.113]],.014),paint,[-s*.593,0,0])
  for(const [i,[y,r]] of [[.44,.183],[-.36,.115]].entries())put(door,'shade'+n+i,ferrule(r+.037,r-.015,.089),iron,[-s*.593,y,0])
  for(const face of [-1,1])for(const edge of [-1,1]){
   const id=n+(face>0?'f':'b')+(edge<0?'a':'b')
   v(door,'rib'+id,face>0?steel:seal,-s*.593+.48*edge,0,face*.044,.036,1.42,.039)
   for(let j=0;j<4;j++)pin(door,'bolt'+id+j,iron,-s*.593+.48*edge,.68-.44*j,.07*face,.022,.035,6)
  }
  v(door,'stripe'+n,stripe,-s*.593,-.668,.034,1.022,.061,.012)
  for(let j=0;j<8;j++)v(door,'vent'+n+j,iron,-s*.593+(j-3.5)*.076,.048,.051,.043,.136,.034).rotation.x=-.32
  put(door,'pivot'+n,new T.CylinderGeometry(.049,.049,1.78,28),steel,[0,.023,0])
  for(const y of [-.633,.621]){
   const id=n+(y>0?'up':'dn')
   put(door,'roll'+id,ferrule(.079,.051,.154),brass).position.y=y
   c.parts.get('roll'+id).rotation.x=PI/2
   frame(stand,'arm'+id,iron,[s*.17,y-.163,-.23],[s*.1,y-.163,.72],.102,.078)
  }
  pipe(stand,'feed'+n,brass,[[s*.26,-.84,.56],[s*.26,-.28,.56],[s*.36,-.28,.56],[s*.36,.56,.56],[s*.21,.56,.56],[s*.21,.56,-.235]],.028)
  for(let k=0;k<2;k++)frame(stand,'clip'+n+k,iron,[s*.36,k*.54-.16,.57],[s*.274,k*.54-.16,-.29],.048,.04)
 }
 if(gantry)v(bed,'suspended',paint,0,q,-.14,2.96,.294,.81)
 if(g.mode===1){
  const cap=part('extra','加长导轨',[0,q+.014,-.32],[0,1,-.32],undefined,0)
  v(cap,'lintel',paint,0,.125,0,2.66,.27,.36)
  for(const s of [-1,1])v(cap,s>0?'upR':'upL',iron,1.084*s,.124,.37,.18,.268,.462)
 }
 if(g.mode===2){
  const cage=part('cage','低位防震架',[0,q+.48,-.14],[0,1,-.34],undefined,0)
  pipe(cage,'halo',iron,[[-1.228,-.39,-.16],[-1.23,.012,-.16],[1.23,.012,-.16],[1.228,-.39,-.16]],.073)
 }
 const rack=part('rear','后部屏蔽背板',[0,.013,-.642],[0,.21,-1])
 v(rack,'bus',iron,0,0,0,2.568,1.53,.138)
 for(let i=0;i<21;i++)v(rack,'fin'+i,i%3?steel:iron,(i-10)*.101,0,-.124,.028,1.21,.14)
 pipe(rack,'loop',brass,[[-1.12,-.731,-.091],[-1.123,-.71,-.287],[-1.12,.67,-.287],[1.12,.67,-.287],[1.12,-.7,-.287],[1.12,-.731,-.091]],.023)
 const stone=mat(0x66685f,.048,.8),warm=mat(0xba9672,.14,.57)
 block(stone,0,-1.395,0,13,.30,9)
 for(let i=-7;i<=7;i++)block(iron,0,-1.246,i*.6,12,.003,.008)
 for(let i=-10;i<=10;i++)block(iron,i*.6,-1.246,0,.008,.003,9)
 for(let j=0;j<8;j++)block(warm,0,-.79+j*.063,-3.21,13,.05,.24)
 for(const x of [-4,-2.86,2.86,4])block(iron,x,.78,-3.21,.09,4.2,.18)
 block(iron,0,2.72,-3.23,13,.094,.2)
 // Normal variation at the sea horizon comes from local wind streaks.
 const water=new T.PlaneGeometry(132,132,132,150)
 water.rotateX(-Math.PI/2)
 const a=water.attributes.position
 for(let i=0;i<a.count;i++){
  const x=a.getX(i),z=a.getZ(i)
  a.setY(i,.052*sin(2.6*z+cos(x*.7))+.048*cos(z*5.5+x*.58)+.031*sin(z*3+x*1.66))
 }
 water.computeVertexNormals()
 set(water,mat(0x466971,.33,.32),0,-2.05,0)
 const rock=mat(0x445258,.06,.84)
 for(let j=0;j<3;j++){
  const ridge=new T.PlaneGeometry(1,1,198,6),pos=ridge.attributes.position
  for(let i=0;i<pos.count;i++){
   const t=pos.getX(i)*PI*2,f=pos.getY(i)+.5
   const r=17+9*j+2*sin(7*t)+f*3
   const h=3.6+1.7*sin(3*t+2*j)+.64*sin(12*t)+.37*cos(21*t-j)+.34*sin(t*61)+.82*j
   pos.setXYZ(i,r*cos(t),f*h-2.67,r*sin(t))
  }
  ridge.computeVertexNormals();set(ridge,rock,0,0,0)
 }
 for(const side of [-1,1]){
  block(iron,5.95*side,-1.67,0,.112,.83,8.96)
  for(let j=0;j<4;j++)block(warm,5.95*side,-.91,-3.21+j*2.18,.08,.69,.076)
  block(steel,5.95*side,-.576,0,.054,.052,8.96)
 }
 block(iron,0,-1.62,3.94,12.2,.83,.25)
 v(bed,'groove',brass,0,-.956,1.011,1.55,.031,.057)
 const glide=part('glide','校准尺',[-.69,-.956,1.064],[.3,-.4,1])
 pin(glide,'knob',brass,0,0,0,.082,.09,24)
 drive(glide,'slideKnob','slide',[1,0,0],0,1.38,.023)

 for(const link of groups){
  if(g.mode&&['slideL','slideR','iris'].includes(link.id))link.after=[g.mode===1?'extra':'cage']
  if(link.id==='barrel')Object.assign(link,{after:['guardL','guardR'],clearance:.94})
  if(link.id.startsWith('guard'))link.order=0
 }
 return finish({title:'雾隙',name:'LUMEN   /   COASTAL OPTICS',verb:'开翼',hint:'把铜色滑钮向右推',observe:'先开遮光翼，再升起光学匣',success:'遮光翼已让开，光学匣开始上行',feedback:'光匣升程',eye:[.58,.256,1.45],lookAt:[0,.18,.1],start:-.69,span:1.38,point:[0,-.945,1.06],focus:'glide',anchor:[0,0,.04],frame:1.16,lighting:{ownGround:true,mist:[3.33,11.7],direction:[.74,1,.72],color:0xffdbad,reflection:.73,strength:4.48,bounce:.8},sky:0xc7d2cf,presentation:{reveal:{label:'衬圈 → 导杆 → 座孔',layers:[['rodRf',0,.46,0],['seatRfu',0,.28,0]]}},handles:[{part:'guardR',mode:'rotate',axis:[0,1,0],anchor:[-.56,.06,.08],input:'open',sweep:1.42,label:'遮光翼'}]})
}
