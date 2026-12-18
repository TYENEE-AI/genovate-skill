// Optional author-side shorthand; produces the same editable drive and inspection contracts.
import {relief} from './relief.mjs'
import {grow} from './growth.mjs'
export function stageKit(c,growth){
 const {T,mesh,add,mat}=c,inputs=[],mechanisms=[],parts=[],edges=[],groups=[],responses=[]
 function part(id,label,pos,axis,parent=groups[0]?.id,order=1){
  if(parent&&!c.parts.has(parent))throw Error('缺少承接部件 '+parent)
  const par=c.parts.get(parent)??c.root,o=add(par,id)
  o.position.fromArray(pos)
  parts.push({id,node:id,role:label,layer:axis?'surface':'structure',anchors:{base:[0,0,0]},inspect:{label}})
  groups.push({id,label,parts:[id],axis,order,fixed:!axis})
  if(axis)edges.push({type:'mount',from:{part:par.name,anchor:pos},to:{part:id,anchor:'base'}})
  return o
 }
 function put(parent,id,geometry,m,pos=[0,0,0]){
  const o=mesh(parent,id,geometry,m);o.position.fromArray(pos);return o
 }
 function set(geometry,m,x,y,z){
  const o=new T.Mesh(geometry,m);o.position.set(x,y,z);o.receiveShadow=true;o.castShadow=!m.transparent;c.site.add(o);return o
 }
 const block=(m,x,y,z,a,b,d)=>set(new T.BoxGeometry(a,b,d),m,x,y,z)
 function drive(node,id,kind,axis,min,max,lag=.18,curve=[[0,0],[1,1]],shift=0){
  if(!inputs.some(k=>k.id===id)){
   inputs.push({id,label:groups.find(k=>k.id===node.name)?.label??id,stages:{default:[[0,0],[.06+shift,0],[.42+shift,1],[.58+shift,1],[.86+shift,0],[1,0]]}})
   responses.push({object:'touch',axis:0,input:id,lag,curve})
  }
  mechanisms.push({type:kind,node:node.name,input:id,axis,min,max,...kind==='slide'?{origin:node.position.toArray()}:null})
  return mechanisms.at(-1)
 }
 function finish({title,name,verb,hint,observe,success,eye,anchor,point,frame=1.02,color='#874022',floor=-1.25,lookAt=[0,0,0],lighting={},traits=['mode','scale','lag'],instrument='travel',presentation={},objects=[],axis=0,direction=1,start=0,span=1,focus,feedback='行程',world='desk',sky=0xe4dcc7,extra={},handles=[]}){
  grow(c,growth,{part,put,drive,mechanisms,responses,inputs})
  const track=focus??mechanisms[0].node
  const handle=mechanisms.find(m=>m.node===track)
  if(!handle)throw Error('主操作需要一个已经绑定的节点 '+track)
  for(const r of responses){r.axis=axis;r.curve=r.curve.map(([u,q])=>[start+u*span*direction,q]).sort((a,b)=>a[0]-b[0])}
  const feedbackDrive=objects.length?mechanisms[0]:mechanisms.find(m=>m.input!==handle.input&&!m.node.startsWith('bud_'))??mechanisms[0]
  const center=point.slice();center[axis]=start
  const dragAxis=[0,0,0];dragAxis[axis]=direction
  const sceneTask={goal:'exposure',world,grid:false,lightUI:true,floor,sky,eye,frame,lookAt,traits,responses,control:{axis,start,extent:span*direction},target:'touch',
   lighting:{direction:[-.58,1,.42],color:0xffeccf,strength:4.06,reflection:.47,bounce:.56,sky:[0x775e49,0x8fa9b1,0xffefd7],...lighting},
   objects:[{id:'touch',center,shape:'sphere',radius:.085,color:0xe4a347,dragAxis,range:[0,span],label:verb},...objects],
   interaction:{binding:'task',marker:false,target:'touch',node:track,at:anchor??[0,0,0],channel:handle.input,verb,gesture:'probe',feedback:{metric:'response',label:feedback,anchor:feedbackDrive.node,input:feedbackDrive.input}},
   presentation:{titleAxis:'baseline',gauge:'keel',controlEdge:'port',eyebrow:name,accent:color,readout:'travel',instrument,guide:{target:'touch',input:feedbackDrive.input,gesture:hint,observe,outcome:'responded',success},...presentation},hint,messages:{idle:'静候',probe:verb},...extra}
  // Withdraw both ends of a clevis and its flexible hoses with the pivot.
  for(const m of mechanisms)if(m.actuator){
   const base=c.parts.get(m.actuator.body)?.parent,group=groups.find(g=>g.id===m.node)
   if(!base||!group||parts.some(p=>p.node===base.name))continue
   parts.push({id:base.name,node:base.name,role:group.label+'传动座',layer:'structure',anchors:{base:[0,0,0]}})
   edges.push({type:'mount',from:{part:m.node,anchor:'base'},to:{part:base.name,anchor:'base'}})
   group.parts.push(base.name)
  }
  // Co-driven nested hinges are captive leaves. Keep separate parts and pivots,
  // but withdraw their common mounting as a unit unless the author sets a sequence.
  for(const child of [...groups].reverse()){
   if(child.fixed||child.order!==0||child.after?.length||groups.some(g=>g.after?.includes(child.id)))continue
   const joint=mechanisms.find(m=>m.node===child.id&&m.type==='hinge')
   const parent=c.parts.get(child.id)?.parent?.name
   const mount=groups.find(g=>g.id===parent)
   if(!mount||mount.fixed||child.separate)continue
   const captive=joint&&mechanisms.some(m=>m.node===parent&&m.type==='hinge'&&m.input===joint.input)
   const insert=!mechanisms.some(m=>m.node===child.id)&&mechanisms.some(m=>m.node===parent)&&!groups.some(g=>c.parts.get(g.id)?.parent?.name===child.id)
   if(!captive&&!insert)continue
   mount.parts.push(...child.parts)
   groups.splice(groups.indexOf(child),1)
  }
  c.describe({schema:'genovate.artifact/1',parts,edges})
  return {drive:{inputs,mechanisms,handles},viewer:{title,name,stage:'atelier',accent:color,camera:eye,focusId:groups[0].id,detailId:track,defaultClip:'Pass',sceneTask,peakSec:3.5,
   actions:[{id:'run',clip:'Pass',label:verb,startSec:0,peakSec:3.5,feedback:observe}],beats:[[0,'静候'],[1,verb],[3,observe],[6,'归位']]},
   checks:[{part:track,path:handle.type==='hinge'?'quaternion':'position',times:[0,3.5],min:.035}],
   inspection:{schema:'genovate.inspection/1',global:{reference:groups[0].id,groups,direction:eye,labels:groups.slice(0,5).map(x=>x.id),pose:{clip:'Pass',time:0}}}}
 }
 return {part,put,set,block,drive,finish,groups,responses,edges,relief:options=>relief(c,options)}
}
