// Trusted builders for two functional extensions. Incoming recipes contain numbers and identities only.
import {mountScreen,screenSpec} from './generators/fold-screen.mjs'
import {wristPose} from './shared/transmission.mjs'
import {cartridge,wristLink} from './generators/probe-drive.mjs'
import {mate} from './edit-graph.mjs'
import {requireThat as check} from './scene.mjs'
export function mountProbe(c,result,spec){
 const {T}=c,t=result.viewer.sceneTask,d=result.drive
 if(spec.kind==='screen')return mountScreen(c,result,spec)
 const wet=spec.kind==='brace'
 check(wet?t?.goal==='passGap':spec.kind==='feeler'&&t?.goal==='carry','PORT_MISMATCH','当前身体没有相应的接触端口')
 const fin=wet&&t.fins.find(f=>f.node===spec.parent)
 const parent=c.parts.get(spec.parent)
 check(parent&&(!wet||fin),'PORT_MISMATCH','保留的分支需要安装座 '+spec.parent)
 const id=wet?'reefFork':'senseElbow',tip=id+'Tip',input=id+'Turn',joint=id+'Root'
 const at=wet?fin.at.map(x=>x*.62):spec.anchor.slice()
 // Move the coupler forward of the last shutter's swept volume.
 if(!wet&&t.irradiance)at[2]+=.61
 if(wet){at[0]-=.35;at[2]+=.17*fin.side}
 const scale=wet?.53:spec.scale
 const base=c.add(parent,joint);base.position.fromArray(at)
 if(!wet)base.quaternion.fromArray(spec.rotation)
 const parts=[],edges=[],groups=result.inspection?.global?.groups
 // Free the shoulder bearing axially before the front carriage lifts.
 if(!wet&&t.irradiance&&groups)for(const a of d.mechanisms.find(m=>m.type==='carrier')?.arms??[]){
  const g=groups.find(g=>g.parts.includes(a.crane))
  if(g)g.lift=[a.side*.066,0,0]
 }
 function part(node,role,parent,point,axis,order){
  parts.push({id:node,node,role,layer:'drive',anchors:{base:[0,0,0]},parent})
  edges.push({type:'hinge',from:{part:parent,anchor:point},to:{part:node,anchor:'base'}})
  if(wet&&groups?.some(g=>g.id===spec.parent))groups.find(g=>g.id===spec.parent).parts.push(node)
  else if(!wet&&groups&&node!==joint)groups.find(g=>g.id===joint).parts.push(node)
  else groups?.push({id:node,label:role,parts:[node],axis:wet?axis:(t.irradiance?[-.96,.46,.54]:[0,.44,1]),order:wet?order:0,...(!wet&&!t.bench&&(t.irradiance?{lift:[-.098,0,0],travel:[.307,.40]}:{lift:[-.041,.076,0]})),...(!wet?{manual:{input}}:{})})
 }
 const arm=c.add(base,id),end=c.add(arm,tip)
 const a=spec.upper*scale*c.lengthFor(id,wet?'y':'z'),b=spec.lower*scale*c.lengthFor(tip,wet?'y':'z')
 if(wet){
  t.mass=(t.mass??1.7)+.045*(a+b)
  t.inertia=(t.inertia??16)+.045*(a+b)**3/3
 }
 const axis=wet?[1,0,0]:[0,1,0],dir=wet?[0,-1,0]:[0,0,1]
 const dark=c.mat(0x16303a,.68,.31),gold=c.mat(wet?0xe98b42:0xe3ae60,.64,.24),light=c.mat(0xa5dad4,.38,.29)
 const p=(o,name,geo,mat,at)=>{const m=c.mesh(o,id+name,geo,mat);m.position.fromArray(at);return m}
 const vector=n=>dir.map(x=>x*n)
 end.position.fromArray(vector(a))
 if(!wet&&!t.bench){
  const rise=at[1]-.22
  p(base,'Stanchion',new T.CylinderGeometry(.059,.082,rise,16),dark,[-.35,-rise/2,0])
  p(base,'Stem',new T.BoxGeometry(.49,.148,.184),gold,[-.183,-.029,0])
  p(base,'Saddle',new T.BoxGeometry(1.27,.124,.163),gold,[.13,-rise,0])
 }
 if(wet){
  const bridge=p(base,'Strut',new T.BoxGeometry(.375,.067,.067),gold,[.17,0,-.062*fin.side])
  bridge.rotation.y=fin.side*.35
 }
 p(base,'Hub',new T.CylinderGeometry(.135*scale,.165*scale,.26*scale,24),dark,[0,0,0]).quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(...axis))
 for(const [o,L,i] of [[arm,a,0],[end,b,1]]){
  for(let j=0;j<2;j++){
   const P=vector(L*.5);P[wet?2:0]+=(j-.5)*.109*scale
   const tube=p(o,'Rod'+i+j,new T.CylinderGeometry(.026*scale,.044*scale,L-.16*scale,12),j?gold:dark,P)
   if(!wet)tube.rotation.x=Math.PI/2
  }
  for(const s of [-1,1]){
   const ring=p(o,'Bezel'+i+(s+1),new T.TorusGeometry(.096*scale,.022*scale,8,28),gold,axis.map(x=>x*s*.083*scale))
   ring.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),new T.Vector3(...axis))
  }
  p(o,'Eye'+i,new T.SphereGeometry(.106*scale,16,10),dark,[0,0,0])
 }
 p(end,'Contact',new T.SphereGeometry(.107*scale,18,12),light,vector(b))
 if(wet){
  const web=c.sheet(20,7,(u,v)=>[.13*Math.sin(u*Math.PI)*(2*v-1),-u*b,.036*Math.sin(Math.PI*v)*Math.sin(Math.PI*u)])
  light.side=T.DoubleSide;p(end,'Fan',web,light,[0,0,0])
 }
 part(joint,'分支安装座',spec.parent,at,[0,1,.2],2)
 part(id,wet?'外圈支桨':'侧探臂',joint,[0,0,0],[1,.3,0],3)
 part(tip,wet?'回弹触尖':'折叠触角',id,vector(a),dir,4)
 c.describe({schema:'genovate.artifact/1',parts,edges})
 const turn=wet?-fin.side:spec.sense,sweep=turn*(wet?1.15:spec.sweep)
 d.inputs.push({id:input,label:'折转触臂',stages:{default:[[0,0],[.38,1],[.78,.32],[1,0]]}})
 const kind=!wet&&c.genome?.transmission
 const unit=kind&&cartridge(c,{base,arm,p,id,kind,gold,dark,scale})
 if(unit){
  const close=[{part:id+'Hub',time:3.04,direction:[.08,1,.29],scale:12},{part:id+'Hub',time:0,direction:[-.43,.87,-.46],scale:11}]
  if(t.irradiance)close.push({part:'gaugePlate0',time:2.6,direction:[-.1,.04,-1],scale:10},{part:'talonRa',time:5.19,clip:'Haul',direction:[.32,.12,1],scale:10})
  result.viewer.compareInspections=close
  result.viewer.inspections=close
 }
 const extra=unit?{unit,outputs:[id,...(unit.motor?[unit.motor]:[unit.body,unit.rod])]}:{}
 const link=unit?wristLink(c,{base,arm,end,p,id,span:a,scale,gold,dark}):null
 if(link){
  let prev=0
  for(let j=1;j<=24;j++){
   const angle=wristPose(link,sweep*j/24).elbow
   check((angle-prev)*sweep<0,'PORT_MISMATCH','折臂经过死点，请调整摇臂或行程')
   prev=angle
  }
  extra.outputs.push(link.rod,...link.lines.segments)
  unit.link=link
 }
 d.mechanisms.push({type:'hinge',input,node:id,axis,min:0,max:sweep,...extra},
  {type:'hinge',input,node:tip,axis,min:0,max:link?wristPose(link,sweep).elbow:-sweep*.67,...link&&{wrist:link,sweep}})
 d.handles.push({part:id,track:tip,mode:'rotate',input,axis,anchor:vector(b),sweep,label:'转动触臂',demo:true})
 const branch={node:tip,input,at:vector(b),radius:.107*scale,role:wet?'anchor':'touch',base:id,origin:spec.origin,parent:spec.parent,port:joint,axis,sweep,trigger:spec.trigger??.2}
 if(wet)Object.assign(branch,{side:fin.side,outer:fin.input,lever:(a+b)/.8321})
 if(t.bench&&!t.interaction)t.interaction={target:t.target,node:id,channel:input,gesture:'rotate',at:vector(a*.66),verb:'转动触臂',feedback:{metric:'sensed',label:'探测距离',anchor:tip}}
 t.branch=branch
 ;(t.envelope??=[]).push(branch)
 result.viewer.extension={...branch,parts:parts.map(x=>x.id),edges:edges.map(x=>[x.from.part,x.to.part]),refresh:['mount','tip','control','assembly','contact']}
}
export function graft(host,b,view,model,origin,occupied){
 const donor=b.config.sceneDesign?.offer
 if(donor?.kind==='screen')return screenSpec(host,b,view,model,origin,occupied)
 check(donor?.kind==='feeler'&&host?.role===donor.role&&donor.role==='touch'&&view.sceneTask?.goal===host.goal&&model.getObjectByName(donor.part),'PORT_MISMATCH','供体没有同任务的可折叠触角')
 const p=mate(host,donor,{receiverUnit:host.unit,donorUnit:donor.unit,diameter:donor.diameter,occupied,hostAt:host.at})
 const {upper,lower,sweep,trigger}=b.genome
 check([upper,lower,sweep,trigger].every(x=>Number.isFinite(x)&&x>.01&&x<=2)&&p.scale*(upper+lower)<=host.reach,'PORT_MISMATCH','触臂行程或工作包络不兼容')
 check([1,-1].includes(donor.sense)&&[1,-1].includes(host.sense),'PORT_MISMATCH','触角驱动方向未声明')
 return {kind:donor.kind,parent:host.part,upper,lower,sweep,trigger,sense:host.sense,reverse:host.sense!==donor.sense,origin,anchor:p.offset,rotation:p.rotation,scale:p.scale}
}
