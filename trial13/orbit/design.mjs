export function build(c){
 const {root,T,mesh,add,mat}=c
 const dark=mat(0x172936,.61,.38),ceramic=mat(0xe5e4d6,.28,.26),metal=mat(0x9d9c8b,.65,.36),copper=mat(0xd56836,.51,.32)
 const parts=[],groups=[],edges=[]
 let ix=0
 function part(id,label,at,axis,order,manual){
  const o=add(root,id);o.position.fromArray(at)
  parts.push({id,node:id,role:label,layer:order===1?'drive':'structure',anchors:{base:[0,0,0]},inspect:{label}})
  groups.push({id,label,parts:[id],axis,order,fixed:!axis,manual})
  if(axis)edges.push({type:'socket',from:{part:'keel',anchor:at},to:{part:id,anchor:'base'}})
  return o
 }
 const box=(o,m,d,p)=>{const a=mesh(o,'piece'+ ++ix,new T.BoxGeometry(...d),m);a.position.fromArray(p);return a}
 const base=part('keel','双轨甲板',[0,0,0],null,0)
 box(base,dark,[3.24,.19,1.18],[0,-.21,0])
 for(const side of [-1,1]){
  box(base,metal,[.096,.09,1.81],[side*.39,.033,0]);box(base,dark,[.058,.15,1.81],[side*.39,-.058,0])
  for(let i=0;i<8;i++)box(base,ceramic,[.31,.042,.39],[(i-3.5)*.385,-.1,side*.304])
 }
 const transfer=part('winch','装卸拨臂',[-.77,-.06,.72],[0,.23,1],1,{input:'crank'})
 const gear=c.rack(transfer,{id:'c',input:'crank',mat:{dark,rim:metal,bright:copper}})
 parts.push({id:'cWheel',node:'cWheel',role:'手轮',layer:'drive',anchors:{base:[0,0,0]},inspect:{label:'转动手轮'}})
 edges.push({type:'hinge',from:{part:'winch',anchor:[0,0,0]},to:{part:'cWheel',anchor:'base'}})
 groups.at(-1).parts.push('cWheel')
 const fin=part('foil','转向舵环',[-1.47,0,0],[-1,.12,0],2)
 const valves=part('valves','调流环',[1.49,0,0],[1,.12,0],2)
 const jet=part('jet','横移喷口',[0,-.36,0],[0,-1,-.18],2)
 for(const z of [-.54,.54]){
  const tube=mesh(jet,'jet'+ ++ix,new T.CylinderGeometry(.103,.126,.38,24),metal)
  tube.rotation.x=Math.PI/2;tube.position.z=z
  const tip=mesh(jet,'jet'+ ++ix,new T.TorusGeometry(.113,.021,8,32),copper)
  tip.position.z=z+Math.sign(z)*.19
 }
 box(jet,dark,[.17,.12,.92],[0,0,0])
 const repeated=[],surface=c.sheet(14,10,(u,v)=>[-.145+.29*u,.124+.021*Math.sin(Math.PI*u),-.136+v*.272])
 for(const o of [fin,valves]){
  for(const z of [-.37,0,.37]){
   const h=mesh(o,'block'+ ++ix,new T.CylinderGeometry(.135,.182,.39,32),metal)
   h.rotation.z=Math.PI/2;h.position.z=z
   const x=o===fin?-1:1
   const nozzle=mesh(o,'ring'+ ++ix,new T.TorusGeometry(.135,.027,12,30),copper)
   nozzle.rotation.y=Math.PI/2;nozzle.position.set(x*.209,0,z)
   const label=mesh(o,'patch'+repeated.length,surface,ceramic)
   label.position.z=z;repeated.push(label.name)
  }
 }
 c.describe({schema:'genovate.artifact/1',parts,edges})
 const cycle=[[0,.5],[.23,1],[.5,.5],[.76,0],[1,.5]]
 const drive={inputs:[gear.port,{id:'side',label:'横向纠偏',stages:{default:cycle}},{id:'yaw',label:'纠偏',stages:{default:cycle}},{id:'power',label:'推力',stages:{default:cycle}}],
 mechanisms:[gear.mechanism,{type:'hinge',node:'jet',axis:[0,1,0],min:-.39,max:.39,input:'side'},{type:'hinge',node:'foil',axis:[0,1,0],min:-.42,max:.42,input:'yaw'},{type:'hinge',node:'valves',axis:[0,0,1],min:-.31,max:.31,input:'power'}],
 handles:[{part:'cWheel',input:'crank',anchor:gear.grip,axis:[0,0,1],sweep:Math.PI*2,mode:'rotate',label:'反转拨臂',demo:true}]}
 const sceneTask={world:'orbit',medium:'vacuum',goal:'dock',target:'ring',load:'crate',hint:'沿双轨拖动货箱，试试偏载靠泊',eye:[.32,.78,1],lookAt:[1.06,0,0],frame:1.98,
  objects:[{id:'crate',shape:'cargo',attached:true,center:[0,.383,0],size:[1,.619,.611],label:'货箱',dragAxis:[0,0,1],range:[-.61,.6]},
  {id:'ring',shape:'ring',center:[4.22,.03,0],radius:.92}],
  payload:1.32,mass:1,power:1.07,inertia:.55,sidePower:1.64,control:{throttle:'power',rudder:'yaw',lateral:'side',balance:0}}
 return {drive,viewer:{title:'引潮驳',name:'LAGRANGE • 8',stage:'atelier',accent:'#b75c36',camera:[-.47,.51,1],focusId:'keel',detailId:'winch',defaultClip:'Unload',peakSec:1.1,sceneTask,
 actions:[{id:'load',label:'拨动货签',clip:'Unload',feedback:'手轮带动齿条，收回吊臂',startSec:0,peakSec:1.1}],beats:[[0,'收回'],[1,'举升'],[2,'越过死点'],[3,'回落']],explanation:{order:['winch','valves','foil'],winch:'转动手轮，沿连杆、齿条追到拨臂。'}},
 checks:[{part:'cPinion',times:[0,2],min:65}],
 focusBake:[{owner:'foil',low:repeated[0],instances:repeated.slice(1),recipe:'engrave',height:.001,count:7,steps:4,rows:3,size:512,mode:'preserve',required:true,reason:'喷口防滑检修盖',color:[.76,.74,.66],mark:[.23,.27,.31]}],
 inspection:{schema:'genovate.inspection/1',global:{reference:'keel',groups,strategy:'auto',labels:['winch','foil','valves'],direction:[-.37,.56,1],pose:{clip:'Unload',time:0}}}}
}
