import {requireThat as check} from '../scene.mjs'
import {mate} from '../edit-graph.mjs'
import {Vector3,Quaternion} from 'three'

// A donor supplies a measured span and a motion port, never executable geometry.
export function screenSpec(host,b,v,model,origin,occupied){
 const plug=b.config.sceneDesign.offer
 const m=v.behavior.drive.mechanisms.find(m=>m.node===plug.part)
 check(host.role==='baffle'&&plug.role===host.role&&host.goal==='shade'&&m?.type==='hinge'&&model.getObjectByName(plug.part)&&m.max>m.min&&m.min===0,'PORT_MISMATCH','缺少遮光翼或铰链行程')
 const p=mate(host,plug,{receiverUnit:host.unit,donorUnit:plug.unit,diameter:plug.diameter,occupied,hostAt:host.at})
 const axis=new Vector3(...m.axis).applyQuaternion(new Quaternion(...p.rotation)).normalize()
 const dot=axis.dot(new Vector3(...host.axis))
 const {width,chord}=b.genome
 check(Math.abs(dot)>.999&&[width,chord].every(x=>Number.isFinite(x)&&x*p.scale>.12)&&width*p.scale<=host.width&&chord*p.scale<=host.reach&&m.max<=host.limit,'PORT_MISMATCH','遮光翼轴向、宽度或行程不兼容')
 return {kind:'screen',parent:host.part,anchor:p.offset,width:width*p.scale,chord:chord*p.scale,scale:p.scale,sweep:m.max,reverse:dot<0,origin,from:plug.part,channel:m.input,axis:host.axis}
}

export function mountScreen(c,result,a){
 const {T,mech:{axle},fab:{block}}=c,d=result.drive,t=result.viewer.sceneTask
 const host=c.parts.get(a.parent),donor=!a.from,id=donor?'sail':'filmWing',key=donor?'iris':'cutLight'
 if(a.enabled===false)return
 check(host&&t.goal==='shade','PORT_MISMATCH','缺少遮光支架')
 const parent=c.add(host,id+'Rail'),leaf=c.add(parent,id),L=a.chord*c.lengthFor(id,'z',[.75,1.12]),W=a.width
 parent.position.fromArray(a.anchor)
 const carbon=c.mat(0x233030,.47,.29),brass=c.mat(0xc48b4e,.73,.28),enamel=c.mat(0xf3e1b5,.15,.4)
 const pin=(p,name,x,y,z,r,w,m)=>{const o=axle(p,id+name,m,r,w,[x,y,z]);o.rotation.z=Math.PI/2}
 pin(parent,'Axle',0,0,0,.033,W+.19,brass)
 for(const j of [-1,1]){
  const x=j*(W/2+.057),h=a.anchor[1]
  block(parent,id+'Post'+(j+1),[.063,h,.08],.016,carbon,[x,-h/2,0])
  block(parent,id+'Seat'+(j+1),[.18,.07,.33],.022,brass,[x,.04-h,0])
  pin(parent,'Seal'+(j+1),x,0,0,.086,.089,enamel)
  pin(parent,'Nut'+(j+1),x+j*.05,0,0,.046,.023,brass)
 }
 const width=W/7
 for(let i=0;i<7;i++){
  const x=width*(i-3)
  block(leaf,id+'Slat'+i,[width+.002,.034,L],.009,carbon,[x,.004*(i%2),L/2])
  block(leaf,id+'Spar'+i,[.018,.049,L*.91],.006,i%3?enamel:brass,[x-width*.42,.006,L/2])
  pin(leaf,'Knuckle'+i,x,0,0,.052,width*.86,i%2?brass:carbon)
 }
 block(leaf,id+'Lip',[W,.065,.042],.014,brass,[0,.001,L])
 const parts=[parent,leaf].map((o,i)=>({id:o.name,node:o.name,role:i?'折叠遮光翼':'悬臂轴座',layer:i?'collector':'drive',anchors:{base:[0,0,0]}}))
 c.describe({schema:'genovate.artifact/1',parts,edges:parts.map(({id},i)=>({type:i?'hinge':'socket',from:{part:i?parent.name:host.name,anchor:i?[0,0,0]:a.anchor},to:{part:id,anchor:'base'}}))})
 result.inspection?.global.groups.push({id:parent.name,parts:[parent.name,id],label:'遮光支路',axis:[0,.28,-1],lift:[0,.035,0],order:0,manual:{input:key}})
 const flip=!!a.reverse,axis=a.axis??[1,0,0],range=flip?[-a.sweep,0]:[0,a.sweep]
 d.inputs.push({id:key,label:'转动遮光翼',stages:{default:[[0,0],[.46,1],[.65,1],[1,0]].map(([t,u])=>[t,flip?1-u:u])}})
 d.mechanisms.push({type:'hinge',node:id,input:key,axis,min:range[0],max:range[1]})
 d.handles.push({part:id,input:key,anchor:[0,0,L],axis,sweep:a.sweep,mode:'rotate',label:'转动遮光翼',demo:true})
 t.shades.push({node:id,input:key,role:'baffle',at:[0,0,L/2],size:[W,.039,L],reverse:flip})
 if(a.from)t.portMap=[{from:a.from,channel:a.channel,to:id,input:key}]
 t.interaction={target:t.light,gesture:'rotate',node:id,at:[0,0,L*.85],channel:key,verb:'转动遮光翼',feedback:{metric:'sun',label:'底片直晒',anchor:t.target}}
}
