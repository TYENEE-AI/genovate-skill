export function build(c){
 const {root,T,mat,key,q,mech:m,genome:g,direction,body:{wave,tau}}=c,{sin,cos,PI}=Math
 const {part,place,group,armor,axle,pod}=m
 const ink=mat(0x182839,.48,.34),bone=m.alloy('jade','cast',[.45,.74,.66],.24,.29),gold=mat(0xf29b45,.61,.28),glow=mat(0xffb249,.18,.28,0xf46b16)
 const band=part(root,'belt','双环软骨'),R=1.61*g.radius*(direction==='tread'?.81:1),N=16,C=g.crest*(direction==='fluted'?1.84:1),w=R*.174
 const groups=[{id:'belt',parts:['belt'],fixed:true,label:'双环软骨'}],pads=[]
 for(let j=0;j<3;j++)place(band,'race'+j,new T.TorusGeometry(R,j===1?.111:.072,10,96),j===1?gold:ink,0,0,(j-1)*.17)
 for(let i=0;i<N;i++){
  const a=i*tau/N,id='seg'+i,s=part(band,id,'行走鳞片 '+(i+1),[-R*sin(a),R*cos(a),0])
  s.rotation.z=a
  const pad=group(s,'toe'+i)
  pads.push(pad)
  groups.push({id,parts:[id],axis:[-sin(a),cos(a),.22*(i%2?1:-1)],label:'鳞片 '+(i+1)})
  c.fab.block(s,'seat'+i,[w*1.5,.166,.56],.048,ink,[0,.162,0])
  axle(s,'ram'+i,gold,.088,.326,[0,.312,0])
  armor(pad,'leaf'+i,i%4?bone:gold,[0,.06,0],[w,.21,.64],1.68,.01)
  const spike=armor(pad,'crest'+i,ink,[0,.168,0],[.069,.16*C,.43],1.47,-.38)
  spike.rotation.x=-.23
  pod(pad,'seal'+i,glow,[0,.105,.329],[.058,.058,.04])
  for(let j=0;j<3;j++)c.fab.block(pad,'v'+i+'_'+j,[.035,.113,.123],.01,ink,[(j-1)*.068,.048,-.272])
 }
 function motion(walk){
  const theta=u=>-tau*u
  function radius(i,u){
   const t=i*tau/N+theta(u)
   const ripple=wave(u,i,N,{closed:true,lag:3,cycles:2})
   return .354+(walk?.113*g.lift*ripple:.017*ripple)
  }
  key(band,'quaternion',(_,u)=>q(0,0,theta(u)))
  key(band,'position',(_,u)=>{
   let support=0
   for(let i=0;i<N;i++)support=Math.max(support,-cos(i*tau/N+theta(u))*(R+radius(i,u)+.168+.16*C))
   return [0,support-R-.68,0]
  })
  pads.forEach((o,i)=>key(o,'position',(_,u)=>[0,radius(i,u),0]))
 }
 motion(true);c.motion('Roll',6,()=>motion(false))
 const actions=['Tread','Roll'].map((clip,i)=>({clip,id:clip.toLowerCase(),label:i?'平滚':'鳞片接力',feedback:i?'收短外侧鳞足，贴面滚动。':'三道波绕过整圈，鳞片轮流伸长。',beats:[[0,'接触'],[1.5,'换撑'],[3,'半圈'],[4.5,'回转']],startSec:0,peakSec:1.5}))
 return {viewer:{title:'环蚀兽',name:'ANNULUS',subtitle:'十六片鳞足围住一片空无，涟漪沿环传递，前方永远是下一片。',stage:'atelier',accent:'#ce642a',focusId:'belt',detailId:'seg0',detailScale:3,art:{scale:1.03},camera:[.48,.23,1],actions,beats:actions[0].beats,defaultClip:'Tread',peakSec:1.5},checks:actions.map(({clip})=>({clip,part:'belt',times:[0,1.5],min:1})),inspection:{schema:'genovate.inspection/1',global:{reference:'belt',groups,strategy:'radial',direction:[.27,.18,1],pose:{clip:'Tread',time:0},labels:['seg2','seg6','seg10','seg14']}}}
}