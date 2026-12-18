// Straight gallery. +Z faces the waterfront. The reading desk is part of the site.
export function build(c){
 const {T,add,mesh,mat,root,genome:g}=c
 const sea=mat(0x24646b,.54,.32),sand=mat(0xe6d4ad,.12,.64),metal=mat(0x586260,.6,.37),wood=mat(0xa2623d,.05,.58)
 const ivory=mat(0xf0eada,.08,.53),ochre=mat(0xcd5523,.34,.36),dark=mat(0x223034,.66,.37)
 const parts=[],edges=[],groups=[],shades=[],handles=[],inputs=[],mechanisms=[],joints={},explanation={}
 let seq=0
 const box=(p,m,x,y,z,w,h,d)=>{
  const a=mesh(p,'b'+(++seq),new T.BoxGeometry(w,h,d),m);a.position.set(x,y,z);return a
 }
 function axle(p,m,x,y,z,r,w){
  const a=mesh(p,'q'+(++seq),new T.CylinderGeometry(r,r,w,c.proxy?6:20),m)
  a.rotation.z=Math.PI/2;a.position.set(x,y,z);return a
 }
 function part(p,id,label,at,axis,order,opts={}){
  const a=add(p,id);a.position.fromArray(at)
  parts.push({id,node:id,role:label,layer:order===2?'collector':order===1?'drive':'structure',anchors:{base:[0,0,0]},inspect:{label}})
  groups.push({id,label,parts:[id],axis,order,fixed:!axis,...opts})
  if(axis)edges.push({type:'socket',from:{part:'plinth',anchor:at},to:{part:id,anchor:'base'}})
  return a
 }
 const base=part(root,'plinth','通风台基',[0,0,0],null,0)
 box(base,metal,0,-.14,-.22,7.47,.21,3.91)
 for(let j=0;j<32;j++)box(base,j%3?wood:sand,(j-15.5)*.232,-.012,-.25,.227,.047,3.9)
 const canopy=part(base,'awning','深檐反射顶',[0,3.39,1.61],[0,1,0],1)
 box(canopy,ivory,0,0,g.depth/2,7.54,.132,g.depth)
 shades.push({node:'awning',size:[7.54,.132,g.depth],at:[0,0,g.depth/2]})
 box(canopy,sea,0,.012,g.depth,7.66,.195,.067)
 for(const side of [-1,1]){
  const end=part(base,side>0?'east':'west',side>0?'东侧斜撑':'西侧斜撑',[side*3.61,0,0],[side,0,0],2)
  for(const z of [-1.82,1.58]){
   box(end,sea,0,1.64,z,.105,3.28,.162)
   box(end,metal,0,.13,z,.21,.24,.29)
   for(let i=0;i<4;i++)axle(end,ochre,0,.12+i*.15,z,.025,.22)
  }
  box(end,sea,0,3.28,.03,.18,.144,4.33)
  box(end,metal,0,2.69,-1.26,.082,.08,1.54).rotation.x=-.77
  for(let i=0;i<4;i++)box(end,sand,0,.38+i*.155,-.12,.059,.081,3.31)
 }
 const n=g.bays,pitch=7.02/n,rows=g.count
 for(let j=0;j<=n;j++){
  const x=(j-n/2)*pitch
  box(base,sea,x,1.71,1.35,.054,3.27,.114)
  box(base,wood,x,3.29,-.025,.117,.125,3.8)
  if(g.style)box(base,sand,x,2.91,.965,.058,.078,.94).rotation.x=.83
 }
 for(let i=0;i<n;i++){
  const x=(i-(n-1)/2)*pitch,key='bank'+i,start=.04+(g.policy===1?n-1-i:i)*g.delay/n
  const panel=part(base,'screen'+i,'追光窗 '+(i+1),[x,0,1.58],[.23*x,-.27,1],3,{sync:'blinds',manual:{input:key},layer:'collector'})
  for(const d of [-1,1]){
   box(panel,sea,d*(pitch/2-.054),1.99,-.075,.043,2.42,.078)
   for(const y of [.96,3.08])box(panel,metal,d*(pitch/2-.054),y,-.134,.054,.047,.133)
  }
  inputs.push({id:key,label:'第 '+(i+1)+' 扇',stages:{default:[[0,0],[start,0],[start+.19,1],[.65,1],[.93,0],[1,0]]}})
  explanation[panel.name]='沿轴拖动这扇窗。只有将光线引到书页的叶片组需要转动。'
  for(let j=0;j<rows;j++){
   const y=1.015+.423*j,name='leaf'+i+'x'+j,leaf=add(panel,name);leaf.position.y=y
   const size=[pitch-.13,.043,g.chord]
   box(leaf,(j+i)%2===0?ivory:sand,0,0,0,...size)
   box(leaf,sea,0,0,-g.chord*.46,pitch-.115,.049,.027)
   axle(leaf,metal,0,0,0,.029,pitch-.089)
   for(const side of [-1,1]){
    axle(panel,metal,side*(pitch/2-.057),y,0,.061,.041)
    axle(leaf,ochre,side*(pitch/2-.089),0,0,.048,.026)
    if(!c.proxy){
     box(leaf,dark,side*(pitch/2-.106),.032,0,.02,.014,g.chord*.78)
     axle(leaf,sea,side*(pitch/2-.112),.026,g.chord*.29,.015,.025)
    }
   }
   mechanisms.push({type:'hinge',node:name,input:key,axis:[1,0,0],min:0,max:g.tilt})
   shades.push({node:name,input:key,size})
   if(j===2){
    parts.push({id:name,node:name,role:'手动调光 '+(i+1),layer:'drive',anchors:{base:[0,0,0]},inspect:{label:'窗轴 '+(i+1)}})
    edges.push({type:'hinge',from:{part:panel.name,anchor:[0,y,0]},to:{part:name,anchor:'base'}})
    groups.at(-1).parts.push(name)
    handles.push({part:name,input:key,anchor:[0,0,-g.chord*.5],axis:[1,0,0],sweep:g.tilt,mode:'rotate',label:'手动遮光 '+(i+1),demo:true})
    joints[name]={type:'revolute',axis:[1,0,0],pivot:[0,0,0],limits:[0,g.tilt]}
   }
  }
 }
 box(base,metal,-.71,.795,-.38,1.55,.09,.99)
 for(const side of [-1,1])box(base,sea,-.71+side*.64,.42,-.38,.064,.8,.86)

 box(base,sea,0,3.27,-1.83,7.02,.13,.08)
 box(base,metal,0,.062,-.42,6.62,.083,.21)
 c.describe({schema:'genovate.artifact/1',parts,edges})
 const sceneTask={world:'tabletop',messages:{sun:'底片正在曝光',shaded:'直射光已被挡住'},light:'lamp',goal:'shade',medium:'air',sky:0xc6dae0,floor:-.31,target:'desk',
  hint:'左右拖动台灯，观察底片和小窗',eye:[1,.83,.17],frame:1.08,lookAt:[0,1.25,.65],
  objects:[{id:'lamp',shape:'lamp',tagOffset:[0,-52],label:'台灯',size:[.29,.21,.29],center:[-2.3,2.06,3],dragAxis:[1,0,0],range:[-.62,5.37]},{id:'desk',shape:'film',label:'底片',size:[1.26,.084,.73],center:[-.71,.88,-.38],color:0x324348}],
  sun:[.17,.32,1],shades,control:{lag:g.delay,angles:g.policy===1?[1]:g.policy===2?[.21,.48,1]:[.38,.72,1],viewCost:g.policy===2?1.7:.18},traits:['count','depth','bays','tilt','chord']}
 return {viewer:{title:'小窗暗房',name:'DARKROOM   /   04',subtitle:'每一扇窗只负责自己投下的影子。',stage:'atelier',accent:'#b45b2d',camera:[-.54,.34,-1],focusId:'plinth',detailId:'leaf1x2',defaultClip:'Shade',peakSec:3,beats:[[0,'打开采光'],[1,'逐扇收拢'],[4,'重新通风']],
 actions:[{id:'follow',clip:'Shade',label:'收起百叶',feedback:'看斜阳怎样沿窗列移动',startSec:0,peakSec:3}],sceneTask,explanation:{...explanation,order:['awning','screen0','screen1'],summary:'深檐先挡高阳，轴列只在需要时拦住低角度的光线。'}},
 drive:{inputs,mechanisms,handles,joints,title:'转动追光窗'},
 checks:[{part:'leaf1x2',times:[0,3],min:24}],
 inspection:{schema:'genovate.inspection/1',global:{reference:'plinth',groups,strategy:'auto',direction:[-.46,.47,-1],labels:['awning','screen0','screen1','east'],pose:{clip:'Shade',time:0}}}}
}
