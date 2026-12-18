export function build(c){
 const {T,root,mat,key,q,mech:m,genome:g,body:{tau,step,limb},direction}=c,{sin,cos}=Math
 const {group,part,pod,joint,line,armor,axle}=m
 const bone=m.alloy('ivory','brushed',[.86,.78,.59],.3,.32),steel=m.alloy('titanium','turned',[.33,.39,.4]),black=mat(0x152327,.53,.34),orange=mat(0xe64b19,.39,.3),ice=mat(0x85fff8,.2,.2,0x31bcc3),wine=mat(0x3a2024,.38,.24)
 const a=direction==='needle'?1.46:direction==='disc'?.76:1,w=direction==='disc'?1.52:direction==='needle'?.72:1
 const bridge=part(root,'chassis','吊腹承架'),abd=part(bridge,'abd','纺丝囊',[0,0,-.8*a]),face=part(bridge,'face','复眼测距头',[0,0,.83*a])
 const groups=[{id:'chassis',parts:['chassis'],fixed:true,label:'吊腹承架'},{id:'abd',parts:['abd'],axis:[0,0,-1],label:'纺丝囊'},{id:'face',parts:['face'],axis:[0,0,1],label:'复眼'}]
 pod(bridge,'thorax',black,[0,0,0],[.51*w,.32,.95*a])
 for(let i=0;i<6;i++)armor(bridge,'vertebra'+i,i===0?orange:steel,[0,0,(i-2.5)*.258*a],[.54*w,.37,.222*a],1.39).rotation.z=Math.PI
 pod(abd,'silk',wine,[0,0,-.66*g.abdomen],[.51,.4,.86*g.abdomen],.32)
 for(let j=0;j<5;j++){
  const r=[.57,.679,.615,.51,.357][j]
  armor(abd,'husk'+j,j===3?orange:bone,[0,0,-(.15+j*.278)*g.abdomen],[r,r*.87,.324*g.abdomen],1.76,j===0?-.25:.16).rotation.z=Math.PI
 }
 for(let s of [-1,1]){
  let suffix=s<0?'L':'R'
  for(let i=0;i<3;i++)line(abd,'spool'+suffix+i,i===1?orange:steel,[[s*.14,0,-1.35*g.abdomen],[s*(.18+i*.05),-.05*i,-1.57*g.abdomen],[s*(.21+i*.09),-.18*i,-(1.76+i*.11)*g.abdomen]],.032)
  line(bridge,'hose'+suffix,orange,[[s*.225,-.265,-.74*a],[s*.29,-.36,-.42*a],[s*.27,-.36,.35*a],[s*.17,-.26,.76*a]],.033)
 }
 pod(face,'visor',black,[0,0,.23],[.445,.3,.46],-.23)
 armor(face,'mask',bone,[0,-.01,.13],[.47,.31,.51],1.36,-.1).rotation.z=Math.PI
 for(let j=0;j<6;j++){
  let x=(j-2.5)*.122,z=.65-.95*x*x,r=(j===2||j===3)?.095:.055
  const o=group(face,'socket'+j,x,-.085,z);o.rotation.x=1.8;o.rotation.y=x
  axle(o,'bezel'+j,orange,r,.09);pod(o,'glass'+j,ice,[0,.044,0],[r*.76,.039,r*.76])
 }
 const legs=[],edges=[],anchors={}
 for(let i=0;i<8;i++){
  const s=i%2?1:-1,j=i>>1,f=1.5-j,x=s*(w*.53+.15),z=f*.41*a
  const id='leg'+i,label=(s<0?'左':'右')+['探足','前足','中足','后足'][j]
  const hip=part(bridge,id,label,[x,0,z]),L=g.reach*(1+.05*Math.abs(f)),A=1.04*L,B=1.34*L
  const thigh=group(hip,'upper'+i,.225,0,0),shin=group(thigh,'lower'+i,A,0,0),pad=group(shin,'foot'+i,B,0,0)
  groups.push({id,parts:[id],axis:[s,0,f*.81],label})
  edges.push({type:'hinge',from:{part:'chassis',anchor:'seat'+i},to:{part:id,anchor:'axis'}})
  anchors['seat'+i]=[x,0,z]
  c.fab.block(bridge,'mount'+i,[.34,.108,.158],.033,black,[x-s*.266,0,z]);joint(hip,'pivot'+i,.135,steel,orange,'y')
  c.fab.block(hip,'clevis'+i,[.235,.13,.125],.024,black,[.125,0,0])
  joint(thigh,'bearing'+i,.119,black,steel)
  joint(shin,'knuckle'+i,.126,black,orange)
  for(const [obj,len,d,hue] of [[thigh,A,'f',bone],[shin,B,'t',black]]){
   const k=d+i
   c.fab.block(obj,'rail'+k,[len-.09,.094,.098],.024,steel,[len*.5,0,0])
   const cover=armor(obj,'guard'+k,hue,[.46*len,0,0],[.112,.135,.66*len],1.95,-.32)
   cover.rotation.set(0,Math.PI/2,Math.PI,'YXZ')
   for(let u=0;u<2;u++)c.fab.block(obj,'bar'+k+u,[.037,.017,.094],.005,u?orange:steel,[len*(.28+u*.061),-.136,0])
   line(obj,'tendon'+k,orange,[[.05,.042,0],[.23*len,.102,0],[.76*len,.072,0],[len-.048,.045,0]],.017)
  }
  axle(pad,'clamp'+i,steel,.085,.104,[0,-.058,0]);axle(pad,'sole'+i,black,.125,.036,[0,-.018,0])
  pod(pad,'led'+i,ice,[0,-.11,.038],[.052,.034,.053])
  legs.push({s,j,x,z,f,hip,thigh,shin,pad,A,B,L,phase:(j+i)%2*.5+j*.024})
 }
 Object.assign(c.declarations[0].parts[0].anchors,anchors)
 c.describe({schema:'genovate.artifact/1',edges})
 function rig(mode){
  const walk=mode==='Move',sense=mode==='Sense'
  const shift=u=>[.066*sin(tau*u),.052*cos(tau*2*u)+(sense?.14:0),.032*sin(tau*2*u)]
  key(bridge,'position',(_,u)=>shift(u))
  key(abd,'quaternion',(_,u)=>q(.13*sin(tau*u),.185*sin(tau*u-.7),0))
  key(face,'quaternion',(_,u)=>q(.17*sin(tau*2*u),.31*sin(tau*u),0))
  for(const {s,j,x,z,f,hip,thigh,shin,pad,A,B,L,phase} of legs){
   const at=u=>{
    const [dx,dy,dz]=shift(u),p=step(u*3,{phase,stride:g.stride,height:.25}),test=sense&&j===0?(1-cos(tau*u))*.5:0
    const tx=s*(1.41-.18*Math.abs(f))*L*(sense?.72:1)-dx
    const tz=f*.89*L+(walk?p.z:0)+test*.41-dz
    return limb([tx,1.08-dy-(walk?p.lift:0)-test*.58,tz],[.225,A,B],1)
   }
   key(hip,'quaternion',(_,u)=>q(0,at(u).yaw,0))
   key(thigh,'quaternion',(_,u)=>q(0,0,at(u).pitch))
   key(shin,'quaternion',(_,u)=>q(0,0,at(u).elbow))
   key(pad,'quaternion',(_,u)=>{const r=at(u);return q(0,0,-r.pitch-r.elbow)})
  }
 }
 rig('Move');for(const clip of ['Idle','Sense'])c.motion(clip,6,()=>rig(clip))
 const actions=['Move','Idle','Sense'].map((clip,i)=>({id:clip.toLowerCase(),clip,beats:i===1?[[0,'静候'],[3,'复眼巡查']]:i===2?[[0,'收腿'],[3,'双足探路'],[4.8,'回稳']]:undefined,label:['踏顶','静候','收足探路'][i],startSec:0,peakSec:3,feedback:['八只足垫分批抓牢岩顶。','复眼扫视，丝囊在下方摆动。','缩小横向跨度，两只探足向下试探。'][i]}))
 return {viewer:{title:'岩隙织蛛',name:'LOOM / 08',subtitle:'倒悬在岩顶的织路者，用两只前足试探下一道缝。',stage:'eclipse',accent:'#ff8852',art:{scale:1.13,mobileScale:1.03},camera:[.52,-.83,1],focusId:'chassis',detailId:'leg0',detailScale:2.3,defaultClip:'Move',peakSec:3,actions,beats:[[0,'锚住岩顶'],[1,'交替承重'],[3,'前足试探'],[5,'回稳']]},
 checks:actions.map(({clip})=>({clip,part:'face',times:[0,1.5],min:.25})),
 inspection:{schema:'genovate.inspection/1',global:{reference:'chassis',strategy:'radial',direction:[.11,-1,.4],pose:{clip:'Move',time:0},groups,labels:['leg0','leg3','leg6','abd','face']},mode:'assembly',policy:'suggested',space:'world',goal:{part:'leg0',reveal:'pull',explain:'移开左探足，看髋轴和吊架的承接。'},groups:[{id:'fixed',parts:['chassis'],fixed:true},{id:'pull',parts:['leg0'],axis:[-1,0,1],travel:[.14,.32]}]}}
}