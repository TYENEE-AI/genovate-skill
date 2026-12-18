export function build(c){
 const {root,T,mesh,add,mat}=c
 const g=c.genome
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
 // The two solar wings are distinct service assemblies, outside the moving cargo track.
 const cells=mat(0x1b3a60,.46,.23),seam=mat(0x608da2,.72,.28),insulation=mat(0xd99542,.54,.36)
 function rod(parent,a,b,r,m){
  const p=new T.Vector3(...a),d=new T.Vector3(...b).sub(p)
  const out=mesh(parent,'brace'+ ++ix,new T.CylinderGeometry(r,r,d.length(),10),m)
  out.position.copy(p).addScaledVector(d,.5)
  out.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize())
 }
 for(const sign of [-1,1]){
  const x=sign*.99
  const wing=part(sign<0?'west':'east',sign<0?'左集光翼':'右集光翼',[x,-.14,-.49],[0,.64,-1],1)
  box(wing,dark,[.47,.2,.32],[0,.035,-.053])
  for(const side of [-1,1]){
   rod(wing,[side*.18,.05,-.12],[side*.38,.31,-.54],.029,metal)
   rod(wing,[side*.18,.05,-.12],[-side*.08,.31,-.54],.017,insulation)
  }
  rod(wing,[-.55,.31,-.54],[.55,.31,-.54],.046,copper)
  const leaf=add(wing,'cellbank'+ ++ix);leaf.position.set(0,.31,-.54);leaf.rotation.x=.32
  box(leaf,metal,[1.07,.061,1.37],[0,0,-.69])
  box(leaf,cells,[1.015,.023,1.33],[0,.035,-.69])
  for(let i=1;i<12;i++)box(leaf,seam,[1.014,.007,.009],[0,.05,-.025-i*1.33/12])
  for(let i=-2;i<=2;i++)box(leaf,i===0?insulation:seam,[i===0?.018:.008,.009,1.33],[i*.169,.051,-.69])
  for(const side of [-1,1]){
   const mount=[side*1.07,-.19,.589]
   box(base,ceramic,[.64,.172,.064],mount)
   for(let i=0;i<7;i++)box(base,dark,[.039,.088,.02],[mount[0]+(i-3)*.07,-.19,.628])
  }
  for(let i=0;i<4;i++)box(base,insulation,[.043,.012,.28],[x+(i-1.5)*.082,-.072,.315])
  rod(base,[x-.27,.12,.509],[x+.27,.12,.509],.016,metal)
  for(const j of [-1,1])rod(base,[x+.27*j,.12,.509],[x+.27*j,-.07,.509],.021,metal)
 }
 const transfer=part('winch','装卸拨臂',[-.77,-.06,.72],[0,.23,1],1,{input:'crank'})
 const gear=c.rack(transfer,{id:'c',input:'crank',mat:{dark,rim:metal,bright:copper}})
 parts.push({id:'cWheel',node:'cWheel',role:'手轮',layer:'drive',anchors:{base:[0,0,0]},inspect:{label:'转动手轮'}})
 edges.push({type:'hinge',from:{part:'winch',anchor:[0,0,0]},to:{part:'cWheel',anchor:'base'}})
 groups.at(-1).parts.push('cWheel')
 const fin=part('foil','转向舵环',[-1.47,0,0],[-1,.12,0],2)
 const valves=part('valves','调流环',[1.49,0,g.mount],[1,.12,0],2)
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
  const count=o===fin?3:g.jets
  for(let j=0;j<count;j++){
   const z=(j-(count-1)/2)*.37
   const start=o.children.length
   const h=mesh(o,'block'+ ++ix,new T.CylinderGeometry(.135,.182,.39,32),metal)
   h.rotation.z=Math.PI/2;h.position.z=z
   const x=o===fin?-1:1
   const nozzle=mesh(o,'ring'+ ++ix,new T.TorusGeometry(.135,.027,12,30),copper)
   nozzle.rotation.y=Math.PI/2;nozzle.position.set(x*.209,0,z)
   for(const [offset,R,W,M] of [[.14,.154,.012,dark],[.06,.172,.014,copper],[-.06,.185,.014,dark],[-.151,.188,.018,ceramic]]){
    const collar=mesh(o,'ferrule'+ ++ix,new T.TorusGeometry(R,W,8,32),M)
    collar.rotation.y=Math.PI/2;collar.position.set(x*offset,0,z)
   }
   rod(o,[x*.2,0,z],[x*.217,0,z],.111,dark)
   rod(o,[x*.218,0,z],[x*.219,0,z],.057,copper)
   const label=mesh(o,'patch'+repeated.length,surface,ceramic)
   label.position.z=z;repeated.push(label.name)
   if(o===valves){
    const id='thruster'+j,children=o.children.slice(start),port=add(o,id)
    port.position.z=z
    for(const child of children){port.add(child);child.position.z-=z}
    parts.push({id,node:id,role:'轴向喷口 '+(j+1),layer:'drive',anchors:{base:[0,0,0]}})
    edges.push({type:'socket',from:{part:'valves',anchor:[0,0,z]},to:{part:id,anchor:'base'}})
    groups.find(x=>x.id==='valves').parts.push(id)
   }
  }
 }
 c.describe({schema:'genovate.artifact/1',parts,edges})
 const cycle=[[0,.5],[.23,1],[.5,.5],[.76,0],[1,.5]]
 const drive={inputs:[gear.port,{id:'side',label:'横向纠偏',stages:{default:cycle}},{id:'yaw',label:'纠偏',stages:{default:cycle}},{id:'power',label:'推力',stages:{default:cycle}}],
 mechanisms:[gear.mechanism,{type:'hinge',node:'jet',axis:[0,1,0],min:-.39,max:.39,input:'side'},{type:'hinge',node:'foil',axis:[0,1,0],min:-.42,max:.42,input:'yaw'},{type:'hinge',node:'valves',axis:[0,0,1],min:-.31,max:.31,input:'power'}],
 handles:[{part:'cWheel',input:'crank',anchor:gear.grip,axis:[0,0,1],sweep:Math.PI*2,mode:'rotate',label:'反转拨臂',demo:true}]}
 // Docking berth. The guide ribs are attached to the target, never the vehicle.
 const rib=new T.BoxGeometry(.84,.064,.116)
 for(let j=0;j<20;j++){
  const a=j*Math.PI/10,m=new T.Mesh(rib,j%5?metal:copper)
  m.userData.anchor='ring';m.position.set(.55,1.13*Math.cos(a),1.13*Math.sin(a));m.rotation.x=a
  c.site.add(m)
 }
 const sceneTask={world:'orbit',medium:'vacuum',goal:'dock',target:'ring',load:'crate',hint:'沿双轨拖动货箱，试试偏载靠泊',eye:[.62,.72,1],lookAt:[.86,.06,-.42],frame:1.38,follow:true,followScale:.65,
  objects:[{id:'crate',shape:'cargo',attached:true,center:[0,.383,0],size:[1,.619,.611],label:'货箱',tagOffset:[0,-60],dragAxis:[0,0,1],range:[-.61,.6]},
  {id:'ring',shape:'ring',center:[4.22,.03,0],radius:.92}],
  traits:['mount','payload','jets','policy','brakeGain','balance'],payload:g.payload,mount:g.mount,mass:1,power:1.07*g.jets/3,inertia:.55,sidePower:1.64,control:{throttle:'power',rudder:'yaw',lateral:'side',balance:g.balance,feedForward:g.policy===1?1:.12,brakeGain:g.brakeGain+(g.policy===2?.52:0)}}
 return {drive,viewer:{title:'引潮驳 · 档案船',name:'LAGRANGE • 8',stage:'atelier',accent:'#b75c36',camera:[-.47,.51,1],focusId:'keel',detailId:'winch',defaultClip:'Unload',peakSec:1.1,sceneTask,
 actions:[{id:'load',label:'拨动货签',clip:'Unload',feedback:'手轮带动齿条，收回吊臂',startSec:0,peakSec:1.1}],beats:[[0,'收回'],[1,'举升'],[2,'越过死点'],[3,'回落']],explanation:{order:['winch','valves','foil'],winch:'转动手轮，沿连杆、齿条追到拨臂。'}},
 checks:[{part:'cPinion',times:[0,2],min:65}],
 focusBake:[{owner:'foil',low:repeated[0],instances:repeated.slice(1),recipe:'engrave',height:.001,count:7,steps:4,rows:3,size:512,mode:'preserve',required:true,reason:'喷口防滑检修盖',color:[.76,.74,.66],mark:[.23,.27,.31]}],
 inspection:{schema:'genovate.inspection/1',global:{reference:'keel',groups,strategy:'auto',labels:['winch','foil','valves'],direction:[-.37,.56,1],pose:{clip:'Unload',time:0}}}}
}
