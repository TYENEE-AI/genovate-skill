export function build(c){
 const {root,T,add,mesh,mat,genome:g}=c
 const p=add(root,'plinth')
 mesh(p,'base',new T.CylinderGeometry(.29,.35,.56,24),mat(0x234053,.6,.32)).position.y=-.31
 for(let i=0;i<3;i++)mesh(p,'rim'+i,new T.TorusGeometry(.34,.02,8,36),mat(0xdc8a45,.72,.29)).rotation.x=Math.PI/2
 c.describe({schema:'genovate.artifact/1',parts:[{id:'plinth',node:'plinth',role:'测量座',layer:'core'}]})
 const sceneTask={goal:'carry',bench:true,lightUI:true,floor:-.61,target:'test',hint:'滑动标尺，让折臂避开它',objects:[{id:'test',solid:true,size:[.23,.37,.19],center:[-.53,0,2.1],label:'标尺',dragAxis:[1,0,0],range:[-.66,1.31]}]}
 return {extension:{kind:'feeler',parent:'plinth',anchor:[0,0,0],rotation:[0,0,0,1],scale:1,sense:-1,upper:g.upper,lower:g.lower,sweep:g.sweep,trigger:g.trigger,origin:'foxtrot'},
 drive:{inputs:[],mechanisms:[],handles:[]},viewer:{title:'触枝台架',name:'FOLD SENSOR',stage:'atelier',camera:[.6,.62,1],accent:'#aa6330',focusId:'plinth',detailId:'senseElbow',defaultClip:'Probe',peakSec:1.52,beats:[[0,'探出'],[1.52,'退让'],[3,'复位']],sceneTask,actions:[{id:'contact',label:'触碰',clip:'Probe',feedback:'折臂回撤',startSec:0,peakSec:1.52}]},
 checks:[{part:'senseElbow',times:[0,1.52],min:50}]}
}
