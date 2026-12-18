export function build(c){
 const {T,root,mesh,add,mat,fab}=c
 const paper=mat(0xfff0cb,.01,.74),cover=mat(0x135759,.01,.68),clay=mat(0xcf5843,.02,.58),wax=mat(0xffb735,.14,.51),foil=mat(0xeac27c,.64,.29)
 const leaf=add(root,'leaf');leaf.position.y=1.37
 const sheet=(p,n,w,h,z,m,x,y)=>fab.block(p,n,[w,h,.022],.009,m,[x,y,z])
 sheet(root,'card',3.88,2.74,0,paper,0,0)
 sheet(leaf,'fold',3.88,2.74,.066,cover,0,-1.37)
 const dot=(p,n,x,y,z,r,m)=>{mesh(p,n,new T.CylinderGeometry(r,r,.008,56).rotateX(Math.PI/2),m).position.set(x,y,z)}
 dot(leaf,'sun',0,-1.35,.083,.57,foil)
 dot(leaf,'moon',.17,-1.22,.092,.52,cover)
 for(let i=0;i<17;i++){
  const a=i*2.4,r=.77+.32*Math.sin(i*4.2)**2
  dot(leaf,'star'+i,r*Math.cos(a),-1.35+r*Math.sin(a),.083,.019*(1+i%3),foil)
 }
 for(let i=0;i<3;i++){
  const x=(i-1)*.64,h=.78+(i===1?.24:0)
  sheet(root,'wax'+i,.23,h,.024,i===1?cover:clay,x,-.63+h*.5)
  const s=new T.Shape()
  s.moveTo(0,0);s.bezierCurveTo(.28,.02,.05,.36,.02,.47);s.bezierCurveTo(-.02,.3,-.28,.07,0,0)
  mesh(root,'flame'+i,new T.ShapeGeometry(s,36),wax).position.set(x,h-.56,.024)
 }
 sheet(root,'table',2.62,.064,.024,clay,0,-.76)
 c.describe({id:'leaf',node:'leaf',role:'折页',layer:'cover'})
 const drive={title:'翻开贺卡',inputs:[{id:'page',label:'翻页',cycle:{open:.4,close:.6}}],mechanisms:[{type:'hinge',input:'page',node:'leaf',axis:[1,0,0],min:0,max:-1.95}],handles:[{part:'leaf',input:'page',mode:'pull',axis:[0,1,0],anchor:[1.65,-2.5,.083],travel:2.73,label:'向上翻开右下角'}]}
 return {drive,viewer:{title:'月下许愿',name:'Wishes',subtitle:'从右下角向上翻，三朵小火苗藏在纸页里。',camera:[.24,-.48,1],stage:'atelier',art:{scale:.96},accent:'#126962',focusId:'card',detailId:'wax1',defaultClip:'Unfold',actions:[{id:'letter',clip:'Unfold',label:'打开卡片',feedback:'烛火显现',startSec:0,peakSec:3}],beats:[[0,'新月'],[2.4,'许个愿'],[4,'合起']],inspections:[{part:'sun',time:0,scale:1.5,direction:[0,0,1]},{part:'wax1',time:3,scale:2,direction:[0,-.45,1]}]},checks:[{part:'leaf',times:[0,3],min:1.8}]}
}
