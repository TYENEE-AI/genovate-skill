export function build(c){
 const {root,T,mat,key,q,mech:m,genome:g,direction,body:{tau,step,limb}}=c,{sin,cos,PI}=Math
 const {group,part,pod,armor,joint,line,axle}=m
 const ink=mat(0x192838,.58,.33),amber=mat(0xe78b24,.43,.29),steel=m.alloy('brushed','brushed',[.61,.68,.71]),ice=mat(0x90ffff,.3,.19,0x27bed4),wine=mat(0x872f23,.32,.35)
 const body=part(root,'hull','四臂托架'),pack=part(body,'pack','偏心寄居舱',[-.18,.04,.355]),lens=part(body,'lens','导航眼',[.26,.36,.44])
 const W=direction==='cradle'?1.38:direction==='lance'?.8:1,H=direction==='lance'?1.36:1
 const groups=[{id:'hull',parts:['hull'],fixed:true,label:'四臂托架'},{id:'pack',parts:['pack'],axis:[-.28,0,1],label:'寄居舱'},{id:'lens',parts:['lens'],axis:[.43,.8,1],label:'导航眼'}]
 c.fab.block(body,'frame',[1.13*W,1.19*H,.49],.154,ink,[0,0,0])
 c.fab.block(body,'rib',[1.17*W,.26,.52],.074,steel,[0,0,0])
 pod(pack,'pod',wine,[0,0,.205],[.441*g.pack,.655*H,.435],.19)
 for(let i=0;i<5;i++){
  const o=armor(pack,'shell'+i,i===3?steel:amber,[0,(i-2)*.213*H,.206],[g.pack*(.528-.038*(i-2)**2),.49-.034*(i-2)**2,.228*H],1.6,.02)
  o.rotation.x=PI/2
 }
 axle(lens,'gimbal',ink,.209,.389).rotation.x=PI/2
 axle(lens,'trim',steel,.198,.088,[0,0,.21],.15).rotation.x=PI/2
 pod(lens,'iris',ice,[0,0,.231],[.138,.138,.068])
 const limbs=[]
 for(let i=0;i<4;i++){
  const id='arm'+i,s=i%2?1:-1,h=i<2?1:-1,X=s*(.57*W+.195),Y=h*.425*H,L=g.reach*(i===0?1.14:i===3?.97:1),A=1.046*L,B=1.06*L
  const a=part(body,id,['引航钳','攀援叉','绞盘钳','短撑臂'][i],[X,Y,0]),b=group(a,'elbow'+i,A,0,0),hand=group(b,'hand'+i,B,0,0)
  groups.push({id,parts:[id],axis:[s,h*.67,0],label:['引航钳','攀援叉','绞盘钳','短撑臂'][i]})
  c.fab.block(body,"seat"+i,[.234,.127,.112],.026,steel,[X-s*.218,Y,0])
  joint(a,'hub'+i,.185,ink,amber);joint(b,'cap'+i,.153,steel,ink)
  for(const [o,k,d] of [[a,'armA',A],[b,'armB',B]]){
   c.fab.block(o,k+i,[d-.19,.149,.139],.041,steel,[.5*d,0,0])
   c.fab.block(o,'skin'+k+i,[d*.51,.21,.195],.054,i%3?amber:wine,[.46*d,0,0])
   line(o,'wire'+k+i,ink,[[0,0,.076],[.21*d,.163,.046],[.72*d,.148,.06],[d,0,.063]],.025)
   for(let j=0;j<3;j++)c.fab.block(o,k+'badge'+j+i,[.031,.074,.012],.005,ink,[(.32+j*.072)*d,0,.098])
  }
  joint(hand,'catch'+i,.106,ink,steel)
  const fingers=[]
  for(const k of [-1,1]){
   const f=group(hand,'jaw'+i+(k<0?'a':'b'),0,k*.073,0)
   line(f,f.name+'Tip',i===0?amber:steel,[[0,0,0],[s*.127,k*.083,0],[s*.264,k*.05,-.083],[s*.316,-k*.026,-.151]],.042)
   fingers.push(f)
  }
  if(i===0)pod(hand,'pilot',ice,[0,0,.128],[.061,.061,.068])
  if(i===2)axle(b,'reel',wine,.188,.132,[0,0,.145],.057).rotation.x=PI/2
  limbs.push({s,h,X,Y,a,b,hand,fingers,A,B,i})
 }
 function rig(test){
  const rot=u=>.117*sin(tau*u),shift=u=>[.085*sin(tau*u*2),.083*cos(tau*u),0]
  key(body,'position',(_,u)=>shift(u));key(body,'quaternion',(_,u)=>q(0,0,rot(u)))
  key(lens,'quaternion',(_,u)=>q(-.37,.41*sin(tau*u+.26),0))
  for(const {i,s,h,X,Y,A,B,a,b,hand,fingers} of limbs){
   const at=u=>{
    const [x,y]=shift(u),r=rot(u),p=step(2*u,{phase:[0,.5,.75,.25][i],duty:.71,stride:g.stride*.66,height:.28})
    const k=test&&i===0?(1-cos(tau*u))*.5:0
    const dx=X+s*(1.235*g.reach-.17*k-(test?0:p.lift))-x,dy=Y+h*.688+(test?k*.57:p.z)-y
    const v=limb([dx*cos(r)+dy*sin(r)-X,dy*cos(r)-dx*sin(r)-Y,0],[0,A,B],-h)
    return {...v,lift:test?k*(1-k)*3:p.lift*2}
   }
   key(a,'quaternion',(_,u)=>{const v=at(u);return q(0,0,s<0?PI-v.pitch:v.pitch)})
   key(b,'quaternion',(_,u)=>q(0,0,s*at(u).elbow))
   key(hand,'quaternion',(_,u)=>{const v=at(u);return q(0,0,-rot(u)-(s<0?PI-v.pitch:v.pitch)-s*v.elbow)})
   fingers.forEach((f,j)=>key(f,'quaternion',(_,u)=>q(0,0,s*(2*j-1)*at(u).lift)))
  }
 }
 rig(false);c.motion('Reach',6,()=>rig(true))
 const actions=['Climb','Reach'].map((clip,i)=>({clip,id:clip.toLowerCase(),label:i?'移动抓点':'交替攀附',startSec:0,peakSec:3,feedback:i?'拖动位置，让引航钳攀上另一处支点。':'对角撑住，换臂向前。',beats:[[0,'锁定'],[1.5,'开钳'],[3,'抓稳'],[4.5,'重心回移']],...(i?{control:{label:'抓点高度',range:[0,100],unit:'%',input:[[0,0],[1,3],[0,6]]}}:{})}))
 return {viewer:{title:'星港寄居者',name:'MOORING',subtitle:'把废弃舱体背在身上，借空间站外壁的接缝攀行。',stage:'eclipse',accent:'#fbb354',camera:[.41,.33,1],art:{scale:1.1},focusId:'hull',detailId:'hand0',detailScale:4,defaultClip:'Climb',peakSec:3,actions,beats:actions[0].beats},checks:actions.map(({clip})=>({clip,part:'hull',times:[0,1.5],min:.09})),inspection:{schema:'genovate.inspection/1',global:{reference:'hull',direction:[.47,.44,1],groups,pose:{clip:'Climb',time:0},labels:['pack','arm0','arm1','arm3','lens']}}}
}