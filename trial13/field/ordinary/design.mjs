// Salt recorder. Each reed has its own inclined local bearing and pressure lag.
export function build(c){
 const {root,T,mesh,add,mat,genome:g}=c
 const {sin,cos,PI}=Math,parts=[],edges=[],groups=[],inputs=[],mechanisms=[],handles=[],shades=[]
 const ink=mat(0x203539,.59,.37),green=mat(0x447468,.61,.43),tin=mat(0xc3c5af,.67,.3),bone=mat(0xe7e1c4,.29,.44),brass=mat(0xd49b49,.74,.285),red=mat(0xcf4727,.42,.38)
 let k=0
 function put(p,m,geo,x,y,z,id){const a=mesh(p,id??'s'+ ++k,geo,m);a.position.set(x,y,z);return a}
 const box=(p,m,x,y,z,w,h,d)=>put(p,m,new T.BoxGeometry(w,h,d),x,y,z)
 const cyl=(p,m,x,y,z,r,h,n=32)=>put(p,m,new T.CylinderGeometry(r,r,h,c.proxy?8:n),x,y,z)
 const dial=(...args)=>{const a=cyl(...args);a.rotation.x=PI/2;return a}
 const ring=(p,m,x,y,z,r,d)=>put(p,m,new T.TorusGeometry(r,d,8,c.proxy?24:72),x,y,z)
 const rod=(p,m,a,b,r)=>{
  const x=new T.Vector3(...a),y=new T.Vector3(...b),o=cyl(p,m,...x.clone().lerp(y,.5).toArray(),r,x.distanceTo(y),16)
  o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),y.sub(x).normalize())
 }
 function part(id,name,position,axis,order,parent='foot',manual){
  const p=add(parent?c.parts.get(parent):root,id);p.position.fromArray(position)
  parts.push({id,node:id,role:name,layer:order===1?'drive':'structure',anchors:{base:[0,0,0]},inspect:{label:name}})
  groups.push({id,label:name,axis,order,parts:[id],manual,fixed:!axis})
  if(parent)edges.push({from:{part:parent,anchor:position},to:{part:id,anchor:'base'},type:'socket'})
  return p
 }
 function hinge(p,id,label){
  parts.push({id,node:id,role:label,layer:'drive',anchors:{base:[0,0,0]},inspect:{label}})
  groups.at(-1).parts.push(id)
  edges.push({type:'hinge',from:{part:p.name,anchor:[0,0,0]},to:{part:id,anchor:'base'}})
 }
 const foot=part('foot','三角基台',[0,0,0],[0,-1,.01],1,null)
 for(const [r,h,y,m] of [[1.16,.12,.08,ink],[1.08,.08,.18,tin],[.89,.17,.3,green],[.76,.07,.42,brass]])cyl(foot,m,0,y,0,r,h,64)
 for(const x of [-1,1])for(const z of [-1,1]){
  const end=[x*1.42,.13,z*.73]
  rod(foot,ink,[0,.63,0],end,.107);cyl(foot,tin,...end,.203,.17);cyl(foot,brass,x*1.42,.26,z*.73,.077,.09,6)
 }
 const frame=part('frame','双弧母架',[0,1.23,0],null,0)
 const R=g.spanR
 dial(frame,ink,0,0,0,.927,.71,72);dial(frame,green,0,0,.351,.878,.089,64)
 for(const z of [-.372,.416])ring(frame,brass,0,0,z,.857,.043)
 for(const z of [-.23,.196])for(const r of [R-.175,R+.032]){
  const rail=put(frame,z<0?ink:tin,new T.TorusGeometry(r,.043,10,88,g.crown*2+.17),0,0,z)
  rail.rotation.z=PI/2-g.crown-.085
 }
 for(const x of [-1,1])rod(frame,ink,[x*.48,-.62,0],[x*R,.42,-.092],.082)
 const meter=part('meter','刻录盒',[-.51,1.07,.48],[0,0,1],1,'foot',{input:'drive'})
 const trans=c.rack(meter,{id:'m',input:'drive',mat:{dark:ink,bright:brass,rim:tin},r:.127,radius:.203,load:.38})
 hinge(meter,'mWheel','手轮')
 inputs.push(trans.port);mechanisms.push(trans.mechanism)
 handles.push({part:'mWheel',mode:'rotate',input:'drive',axis:[0,0,1],sweep:PI*2,anchor:trans.grip,label:'手动划针',demo:true})
 shades.push({node:'mPinion',input:'drive',area:0,elasticity:.3})
 const scale=part('tape','刻度带',[.18,1.767,.535],[.36,.73,.91],2)
 box(scale,bone,0,0,0,.88,.2,.048)
 for(let j=-8;j<=8;j++)box(scale,j?ink:red,j*.05,.031,.027,.009,j%4?.052:.114,.009)
 for(let i=0;i<g.vanes;i++){
  const u=i/(g.vanes-1),a=(u*2-1)*g.crown,d=Math.abs(2*u-1),h=g.length*(1-.244*d*d)
  const x=-sin(a),y=cos(a),axis=[x,y,0],id='post'+i,key='fin'+i
  const p=part(id,'风簧 '+(i+1),[x*R,y*R,0],axis,2,'frame',{input:key});p.rotation.z=a
  rod(p,ink,[0,-R+.802,-.04],[0,-.011,-.04],.049)
  cyl(p,tin,0,-.116,0,.087,.202);cyl(p,brass,0,.015,0,.072,.078)
  const leaf=add(p,'reed'+i)
  hinge(p,leaf.name,'卸荷片 '+(i+1))
  cyl(leaf,ink,0,h*.5,0,.031,h)
  const width=2*R*g.crown/(g.vanes-1)*.732
  const sheet=c.sheet(8,18,(v,t)=>[(v-.5)*width*(.84+.74*t)*(.92+.11*sin(t*PI)),.096+t*(h-.14),.018+.052*sin(v*PI)*sin(t*PI)])
  put(leaf,i%3?bone:green,sheet,0,0,0)
  box(leaf,brass,0,h-.056,0,width*1.44,.045,.05)
  const delay=g.policy===2?u:g.policy===1?1-d:d
  const at=.04+delay*.19
  inputs.push({id:key,label:'卸荷片 '+(i+1),stages:{default:[[0,0],[at,0],[at+.21,1],[.66,1],[.97,0],[1,0]]}})
  mechanisms.push({type:'hinge',input:key,node:leaf.name,axis:[0,1,0],min:0,max:g.tilt})
  handles.push({part:leaf.name,mode:'rotate',axis:[0,1,0],input:key,anchor:[width*.49,h*.69,.032],sweep:g.tilt,label:'拨动风簧 '+(i+1),demo:true})
  shades.push({node:leaf.name,input:key,area:width*h,elasticity:g.delay*(.54+delay*2.8)})
 }
 c.describe({schema:'genovate.artifact/1',parts,edges})
 const sceneTask={goal:'shelter',world:'salt',medium:'air',sky:0xdadac9,floor:-.02,eye:[.31,.23,1],lookAt:[0,2.03,0],frame:1.035,target:'wind',
  hint:'把橙色风标向右推，观察风簧卸荷和刻针偏转',objects:[{id:'wind',shape:'sphere',radius:.162,label:'风标',center:[-1.85,.32,1.65],dragAxis:[1,0,0],range:[-.35,4.05]}],
  control:{axis:0,start:-2.2,extent:4.4},grip:1.73,shades,traits:['vanes','length','tilt','delay','policy'],
  messages:{idle:'微风 · 风簧展开',probe:'迎风面积减小，刻针摆动',blocked:'风压超过支座余量'}}
 return {drive:{inputs,mechanisms,handles},viewer:{title:'盐原刻风仪',name:'SALT   /   11',defaultClip:'Write',peakSec:2.4,stage:'atelier',accent:'#ab582e',camera:[.37,.29,1],focusId:'frame',detailId:'meter',sceneTask,
 actions:[{id:'gust',clip:'Write',label:'一阵风',feedback:'风簧绕轴卸荷',startSec:0,peakSec:2.4}],beats:[[0,'迎风'],[1,'收束'],[2.5,'卸荷'],[4,'回位']],explanation:{order:['frame','meter','tape'],meter:'转动手轮，连杆推齿条，摆臂指向刻度。'}},
 checks:[{part:'mPinion',times:[0,2.5],min:50}],inspection:{schema:'genovate.inspection/1',global:{reference:'frame',groups,labels:['frame','meter','tape','post0'],direction:[.39,.27,1],strategy:'auto',pose:{clip:'Write',time:0}}}}
}
