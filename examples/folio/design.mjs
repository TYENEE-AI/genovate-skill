// Task channels own movement. Only visible, detachable layers are assembly groups.
export function build(c){
 const {T,root,mat,mesh,add,genome:g}=c,{PI,sin,cos}=Math
 const inputs=[],mechanisms=[],groups=[],parts=[],edges=[],relays=[]
 const put=(o,id,geo,m,p=[0,0,0])=>{const n=mesh(o,id,geo,m);n.position.fromArray(p);return n}
 const blob=(o,id,m,p,s)=>put(o,id,new T.SphereGeometry(1,c.proxy?9:26,c.proxy?6:16).scale(...s),m,p)
 const tube=(o,id,m,pts,r)=>put(o,id,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p))),c.proxy?8:24,r,c.proxy?5:8),m)
 function part(id,label,pos,axis,order=1){
  const par=c.parts.get(groups[0]?.id)??root,o=add(par,id)
  o.position.fromArray(pos)
  parts.push({id,node:id,role:label,layer:axis?'surface':'structure',anchors:{base:[0,0,0]},inspect:{label}})
  groups.push({id,label,parts:[id],axis,order,fixed:!axis})
  if(axis)edges.push({type:'mount',from:{part:par.name,anchor:pos},to:{part:id,anchor:'base'}})
  return o
 }
 const channel=(id,label,shift=0)=>{
  inputs.push({id,label,stages:{default:[[0,.08],[.09+shift,.08],[.42+shift,.94],[.58+shift,.94],[.89+shift,.08],[1,.08]]}})
 }
 const hinge=(o,input,axis,min,max)=>mechanisms.push({type:'hinge',node:o.name,input,axis,min,max})
 const drive={inputs,mechanisms}

 // 1 scene unit = 100 mm. The 1600 mm desk uses two 800 mm material repeats.
 const maple=mat(0xa4592f,.02,.44),ink=mat(0x2d4943,.1,.63),paper=mat(0xfff0cc,.01,.85)
 const gold=mat(0xc99544,.72,.28),seal=mat(0xb53516,.13,.58),blue=mat(0x38726e,.02,.66)
 const box=(o,id,m,d,p,r=.015)=>c.fab.block(o,id,d,r,m,p)
 const base=part('rack','榫接底座',[0,0,0],null,0)
 const l=g.count*.68
 box(base,'bed',maple,[l+.5,.18,2.69],[0,-1.04,0],.054)
 for(const s of [-1,1]){
  box(base,'rim'+(s+1),ink,[l+.37,.23,.146],[0,-.911,s*1.187],.037)
  for(let j=0;j<2;j++)box(base,'end'+j+(s+1),gold,[.16,.25,.16],[(j-.5)*(l+.235),-.91,s*1.187])
 }
 channel('press','折页')
 for(let i=0;i<g.count;i++){
  const x=.68*(i-(g.count-1)/2)
  const o=part('page'+i,'第 '+(i+1)+' 架纸',[x,-.724,0],[(i/(g.count-1)-.5)*2,1,0],1)
  for(const s of [-1,1]){
   box(base,'journal'+i+(s+1),gold,[.12,.098,.08],[x,-.778,s*1.19],.024)
  }
  const k=i?'leaf'+i:'press'
  if(i){
   channel(k,'回折 '+i,i*.015)
   relays.push({channel:k,source:i===1?'press':'leaf'+(i-1),lag:g.hysteresis*.51})
  }
  hinge(o,k,[0,0,1],-.21,.34+.038*i)
  put(o,'shaft'+i,new T.CylinderGeometry(.06,.06,2.53,20).rotateX(PI/2),gold)
  for(const s of [-1,1]){
   const key=i+'x'+(s+1)
   box(o,'arm'+key,maple,[.064,g.height,.065],[0,g.height*.5,s*1.063])
   box(o,'clip'+key,gold,[.087,.146,.106],[0,g.height-.13,s*.785])
   box(o,'weave'+key,ink,[.075,.046,2.16],[0,s===1?g.height:.12,0])
   for(let j=0;j<4;j++)box(o,'join'+key+j,gold,[.071,.022,.069],[0,.12+j*.04,s*1.064],.005)
  }
  const surface=(u,v,d=0)=>[.052*sin(u*PI*2+.71*i)*sin(v*PI)+.025*v*v*sin(u*13)+d,.128+(g.height-.146)*v,1.99*(u-.5)]
  put(o,'paper'+i,c.form.panel(surface,{rows:24,cols:10,thickness:.014}),paper)
  const front=(a,b)=>surface(a,b,.011)
  for(let p=0;p<6;p++){
   const pts=Array.from({length:21},(_,j)=>front(.043+.91*j/20,.224+.026*p+.061*sin(j*.53+i)+.021*sin(j+p*.3)))
   tube(o,'print'+i+'c'+p,p===0?blue:ink,pts,p===0?.018:.005)
  }
  blob(o,'sun'+i,i%2?gold:seal,front(.71,.62),[.012,.206,.206])
  box(o,'sign'+i,seal,[.014,.14,.12],front(.137,.819),.004)
 }
 const finger=part('slider','推签器',[0,-.903,1.42],[0,.12,1],2)
 mechanisms.push({type:'slide',input:'press',node:'slider',axis:[1,0,0],origin:[-1.23,-.903,1.42],min:0,max:2.46})
 box(finger,'plunger',ink,[.16,.26,.179],[0,0,0],.042)
 box(finger,'fingerTip',gold,[.056,.29,.16],[.073,0,0])
 box(base,'rule',maple,[l,.051,.18],[0,-1.099,1.443])
 for(let i=0;i<=24;i++)box(base,'notch'+i,gold,[.013,.011,i%4?.061:.129],[-1.23+i*.1025,-1.069,1.483],.002)
 c.describe({schema:'genovate.artifact/1',parts,edges})
 const prop=(geo,m,p,anchor)=>{const o=new T.Mesh(geo,m);o.position.fromArray(p);if(anchor)o.userData.anchor=anchor;c.site.add(o);return o}
 const tile=(m,p,d,a)=>prop(new T.BoxGeometry(...d),m,p,a)
 const oak=c.localMaterial('Wood049',{repeat:[2,1],fallback:mat(0xfff7ea,.02,.87)})
 tile(oak,[0,-1.34,0],[16,.42,8])
 const wall=mat(0xf2ebd8,0,.96),jade=mat(0x386658,.03,.6)
 tile(wall,[0,-5,0],[26,.21,27])
 // The room opens behind the viewer. Only inward-facing scenery, with a real tabletop.
 const inward=(m,p,w,h,side=false)=>{
  const face=m.clone();face.side=T.FrontSide
  const g=new T.PlaneGeometry(w,h)
  if(side)g.rotateY(Math.PI/2)
  prop(g,face,p)
 }
 inward(wall,[0,2,-5.115],32,16)
 for(let j=0;j<8;j++)inward(maple,[-6.05,1.7,j*1.43-4.82],.119,8,true)
 for(let j=0;j<4;j++)inward(maple,[-6.04,j*2.14-1.51,0],10.8,.12,true)
 tile(wall,[-6.22,-3.06,0],[.28,3.68,11.5])
 tile(oak,[-6.05,-1.23,0],[.63,.15,11.4])
 for(const x of [-5.54,5.54])for(const z of [-3.58,3.58])tile(maple,[x,-3.21,z],[.21,3.36,.22])
 for(const j of [-1,1])tile(maple,[0,-1.63,j*3.58],[11.2,.26,.135])
 // A recessed shelf with bound drawing pads, leaving a quiet patch of wall behind the paper.
 inward(oak,[.51,.41,-4.275],9.44,.13)
 prop(new T.PlaneGeometry(9.44,.87).rotateX(-Math.PI/2),oak,[.51,.475,-4.71])
 for(let j=0;j<12;j++){
  const x=1.05+.246*j,h=1.02+.19*Math.sin(j*5)
  const leather=[jade,maple,paper,seal][j%4]
  tile(leather,[x,.48+h/2,-4.69],[.219,h,.59])
  prop(new T.CylinderGeometry(.106,.106,h,14),leather,[x,.48+h/2,-4.407])
  tile(paper,[x,.479+h,-4.72],[.17,.01,.45])
  for(const u of [.16,.76,.81])tile(gold,[x,.48+h*u,-4.299],[.133,.014,.01])
  tile(gold,[x,.62,-4.38],[.16,.022,.01])
 }
 for(const x of [-3.3,4.1])tile(maple,[x,.133,-4.97],[.17,.56,.25])
 for(let k=0;k<3;k++)tile(paper,[-2,.54+.124*k,-4.77],[1.37,.119,.63]).rotation.y=.03*k
 tile(maple,[0,-2.77,-5.14],[18,.17,.22])
 tile(jade,[-3.1,-1.061,-.8],[1.28,.121,1.87]).rotation.y=.27
 tile(paper,[-3.1,-.923,-.8],[1.21,.176,1.81]).rotation.y=.27
 tile(jade,[-3.1,-.798,-.8],[1.28,.07,1.87]).rotation.y=.27
 for(let j=0;j<3;j++)prop(new T.CylinderGeometry(.061,.06,1.69,8).rotateZ(PI/2),j===0?seal:maple,[-3.28,-1.052,1.2+j*.195]).rotation.y=.11+j*.15
 // Glazed cup, rolled lip, inset tea and a saucer. All dimensions share the table plane.
 const lathe=(m,path,x,y,z)=>prop(new T.LatheGeometry(path.map(p=>new T.Vector2(...p)),54),m,[x,y,z])
 const tea=mat(0x6f3113,.03,.08),celadon=mat(0x517e74,.13,.23)
 lathe(celadon,[[0,0],[.4,.001],[.56,.034],[.64,.079],[.642,.098],[.51,.071],[.34,.048],[0,.049]],2.93,-1.13,-2.1)
 lathe(wall,[[0,0],[.24,0],[.28,.02],[.31,.11],[.39,.29],[.412,.68],[.405,.71],[.383,.708],[.375,.68],[.344,.31],[.257,.08],[0,.07]],2.93,-1.08,-2.1)
 prop(new T.CylinderGeometry(.371,.37,.014,48),tea,[2.93,-.47,-2.1])
 prop(new T.TorusGeometry(.396,.009,8,48).rotateX(PI/2),gold,[2.93,-.373,-2.1])
 prop(new T.TorusGeometry(.176,.042,10,32),wall,[3.342,-.67,-2.1]).scale.set(.97,1.21,1)
 for(let j=0;j<7;j++)tile(paper,[-3.097,-.989+j*.021,-.799],[1.211,.009,1.818]).rotation.y=.27+j*.001
 const leaf=mat(0x526440,.015,.78);leaf.side=T.FrontSide
 for(let j=0;j<29;j++){
  const p=prop(new T.CircleGeometry(1,18).rotateY(Math.PI/2),leaf,[-6.91+.39*Math.sin(j),.84+1.5*Math.cos(j*.45),-2.25+2.8*Math.cos(j*7.67)])
  p.scale.set(.045,.18,.52);p.rotation.x=j*.73
 }
 for(let j=0;j<5;j++)inward(oak,[-6.41,2.79+.22*j,0],10.6,.102,true)
 tile(gold,[0,0,0],[.12,.097,.525],'clip')
 tile(seal,[0,.04,.152],[.147,.092,.148],'clip')
 tile(jade,[0,0,0],[.36,.111,.185],'wet')
 tile(paper,[0,.06,0],[.218,.015,.17],'wet')
 const sceneTask={goal:'exposure',floor:-1.13,world:'tabletop',grid:false,lightUI:true,sky:0xe9dacc,eye:[1.08,.55,.88],frame:1.16,lookAt:[0,0,.36],traits:['count','height','hysteresis'],
 lighting:{ownGround:true,direction:[-1,.63,-.16],bounce:1.46,reflection:.55,strength:2.83,exposure:.92,fill:0xb8d4d9,ground:0xb18253,color:0xffe7c5,sky:[0x91603a,0xfff6dc,0xffddc1],radius:1.13},
 presentation:{reveal:{label:'纸页 → 传力指 → 铜签',layers:[['fingerTip',0,.18,0]]},titleAxis:'stamp',gauge:'seal',controlEdge:'ledger',guide:{"target":"wet","gesture":"把湿度尺向右推","observe":"留意铜签的位置","outcome":"advance","success":"纸架把铜签向前推了"},eyebrow:'PAPETERIE    /    窗 边 手 作',accent:'#ab431f',readout:'fold'},
 control:{axis:0,start:-1.5,extent:3},target:'wet',
 objects:[{id:'wet',shape:'proxy',center:[.66,-1.067,2.06],size:[.37,.16,.21],dragAxis:[1,0,0],range:[-2.16,.84],label:'湿度尺',tagOffset:[0,55]},
 {id:'clip',shape:'proxy',center:[-.43,-1.012,1.43],size:[.13,.114,.53]}],
 responses:[{input:'press',object:'wet',axis:0,curve:[[-1.5,0],[1.5,1]],lag:g.hysteresis}],relays,
 push:{channel:'press',object:'clip',axis:0,start:-1.069,end:1.391},
 trace:{channel:'press',gain:-.31,decay:.074},
 hint:'推湿度尺，或拨动前页。留意铜签的位置',messages:{idle:'合页 · 吸湿',probe:'开页 · 晾纸'},
 interaction:{target:'wet',node:'page0',channel:'press',gesture:'rotate',at:[0,1.93,.85],verb:'拨动纸页',feedback:{metric:'progress',anchor:'slider',label:'铜签位置'}}}
 drive.handles=[{part:'page0',mode:'rotate',axis:[0,0,1],anchor:[0,1.7,.74],input:'press',sweep:.58,label:'拨纸'}]
 return {drive,viewer:{title:'风笺',name:'FOLIO',stage:'atelier',accent:'#b75d24',camera:[1,.71,1],focusId:'rack',detailId:'page0',defaultClip:'Air',sceneTask,peakSec:3.48,actions:[{id:'run',clip:'Air',label:'晾纸',startSec:0,peakSec:3.48,feedback:'湿度尺拨动纸架'}],beats:[[0,'吸湿'],[2,'展纸'],[4,'晾干'],[6,'回折']]},
 checks:[{part:'page0',path:'quaternion',times:[0,3.48],min:.11}],
 inspection:{schema:'genovate.inspection/1',global:{reference:'rack',groups,direction:[1,.75,1],labels:['rack','page0','page2','slider'],pose:{clip:'Air',time:0}}}}
}

