export function build(c){
 const {T,root,mesh,add,mat,fab}=c
 const ink=mat(0x182637,.52,.31),ice=mat(0xdae2e1,.39,.34),blue=mat(0x477a92,.57,.31),brass=mat(0xf6973d,.42,.27),glass=mat(0x58e5ce,.36,.18)
 const block=(p,n,s,m,v,r=.035)=>fab.block(p,n,s,r,m,v)
 const axle=(p,n,r,h,m,v)=>{const o=mesh(p,n,new T.CylinderGeometry(r,r,h,48).rotateX(Math.PI/2),m);o.position.set(...v);return o}
 const followers=[],follow=(node,origin,axis,knots)=>followers.push({node,origin,axis,knots})
 const stroke=[[0,-1.63],[.22,-1.63],[.46,0],[.54,0],[.78,1.63],[1,1.63]]
 for(const side of [-1,1]){
  const id=side>0?'new':'old',y=side*1.18
  block(root,id+'Rail',[5.56,.17,.17],blue,[0,y,0])
  for(let i=0;i<26;i++)block(root,id+'mark'+i,[.082,.074,.033],ice,[-2.5+i*.2,y,.093],.007)
  for(let k=0;k<2;k++)block(root,id+'cap'+k,[.15,.31,.23],ink,[k?2.76:-2.76,y,0])
  const shoe=add(root,id+'Shoe')
  follow(shoe.name,[0,0,0],[1,0,0],side>0?[[0,1.63],[.22,1.63],[.46,0],[.54,0],[.78,1.63],[1,1.63]]:[[0,-1.63],[.22,-1.63],[.46,0],[.54,0],[.78,-1.63],[1,-1.63]])
  for(const j of [-1,1]){
   const name=id+(j===1?'A':'B')
   block(shoe,name,[.77,.134,.23],brass,[0,0,0])
   follow(name,[0,y,.015],[0,j,0],side>0?[[0,.39],[.2,.152],[1,.152]]:[[0,.152],[.8,.152],[1,.39]])
   block(shoe,name+'Tie',[.096,.47,.13],ink,[.216*j,y,.191])
   block(shoe,name+'Link',[.104,.72,.134],blue,[.18*j,side*.82,.048])
   axle(shoe,name+'Joint',.077,.134,brass,[.18*j,side*.67,.157])
  }
  block(shoe,id+'Hub',[.72,.36,.19],ice,[0,y,.33],.084)
  axle(shoe,id+'Bearing',.21,.17,ink,[0,y,.466])
  axle(shoe,id+'Window',.149,.176,glass,[0,y,.48])
  const gripper=id+'Catch'
  block(shoe,gripper,[.596,.15,.263],ice,[0,0,0])
  follow(gripper,[0,0,.16],[0,side,0],side>0?[[0,.61],[.46,.61],[.5,.395],[1,.395]]:[[0,.395],[.5,.395],[.54,.61],[1,.61]])
 }
 const lens=add(root,'lens')
 follow('lens',[0,0,.16],[1,0,0],stroke)
 axle(lens,'Barrel',.32,.68,ink,[0,0,0])
 for(let i=0;i<5;i++)axle(lens,'Band'+i,.325,.041,i===3?ice:brass,[0,0,-.19+i*.112])
 axle(lens,'Iris',.263,.095,blue,[0,0,.352]);axle(lens,'Glass',.194,.104,glass,[0,0,.363])
 for(let i=0;i<12;i++)axle(lens,'Bolt'+i,.016,.019,ice,[.231*Math.cos(i*Math.PI/6),.231*Math.sin(i*Math.PI/6),.4])
 c.describe({id:'lens',node:'lens',role:'光学工具',layer:'core'})
 return {drive:{title:'移动工具',inputs:[{id:'pass',label:'交接行程',cycle:{open:.45,close:.55}}],mechanisms:[{type:'profile',input:'pass',followers}],handles:[{part:'lens',input:'pass',mode:'pull',axis:[1,0,0],travel:3.26,anchor:[0,0,.417],label:'左右拖动镜筒交接'}]},
 viewer:{title:'失重接力',name:'Transit',subtitle:'向右拖动镜筒。上轨先扣紧，两只夹头在中点交接，旧锁扣最后松开。',stage:'atelier',art:{scale:1.02,mobileScale:.88},accent:'#cc621a',camera:[.27,.16,1],focusId:'lens',detailId:'newHub',detailScale:2,defaultClip:'Relay',beats:[[0,'锁定上轨'],[1.7,'双头交接'],[2.6,'分离'],[3.6,'释放旧支点'],[4.4,'反向交接']],actions:[{id:'transfer',clip:'Relay',label:'移交工具',feedback:'新夹头先闭合',startSec:0,peakSec:4}],inspections:[{part:'lens',time:1.8,scale:2,direction:[.51,.32,1]},{part:'newHub',time:2.1,scale:2,direction:[.3,.2,1]}]},checks:[{part:'lens',path:'position',axis:0,times:[0,4],min:3}]}
}
