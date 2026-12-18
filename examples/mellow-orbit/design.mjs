export function build(c) {
 const {T,add,root,mat,mesh,genome:g}=c, {PI,sin,cos,pow,abs}=Math
 const tau=2*PI, copper=mat(0xc67c42,.68,.29), gold=mat(0xf5c780,.62,.25), dark=mat(0x432d2c,.33,.38), ink=mat(0x233e40,.29,.34), teal=mat(0x437d78,.25,.34), enamel=mat(0xe0522d,.17,.18), milk=mat(0xffe7c1,.11,.29)
 const wool=c.surface('Boucle',(u,v)=>{
  const a=sin(tau*(u*47+sin(v*tau*21)*.13)),b=cos(tau*v*42),z=(a*b+a*.4+1.4)/2.8, stripe=abs(v-.5)>.315?.86:1
  const seam=abs(abs(v-.5)-.303)<.009,stitch=seam&&sin(tau*38*u)>.02,cord=abs(abs(v-.5)-.321)<.006
  const grain=.93+.07*cos(tau*(57*u+v*2.5))
  if(stitch)return [1,.88,.61,.95,.74,.03,.98]
  if(cord)return [.51,.204,.095,.16,.6,.1,.86]
  return [grain*stripe*(.76+.24*z),grain*stripe*(.42+.32*z),grain*stripe*(.17+.26*z),z,.87,.01,.76+.24*z]
 },{size:512,relief:.78,wrapU:true,fallback:0xffc68b})
 const hide=c.finish('Saddle',{kind:'vein',frequency:26,base:[.33,.086,.042],accent:[.62,.225,.114]})
 const put=(o,p)=>{o.position.fromArray(p);return o}
 const group=(par,id,p=[0,0,0])=>put(add(par,id),p)
 const ring=(par,id,r,w,m,z)=>put(mesh(par,id,new T.TorusGeometry(r,w,14,88),m),[0,0,z])
 const rod=(par,id,len,r,m,p,ax='x')=>{const o=put(mesh(par,id,new T.CylinderGeometry(r,r,len,24),m),p);if(ax==='x')o.rotation.z=PI/2;if(ax==='z')o.rotation.x=PI/2;return o}
 const ell=(par,id,size,m,p)=>{const o=put(mesh(par,id,new T.SphereGeometry(1,40,24),m),p);o.scale.fromArray(size);return o}
 const mark=(id,label,role,layer,explode,order,anchors={})=>c.describe({id,node:id,role,layer,inspect:{label,explode,order},anchors})
 const frame=group(root,'frame')
 ring(frame,'backGrip',.818,.138,ink,-.063)
 ring(frame,'casing',.806,.091,copper,.053)
 ring(frame,'inlay',.759,.026,milk,.131)
 ring(frame,'railEdge',.87,.023,gold,.113)
 ring(frame,'rearEdge',.799,.025,copper,-.191)
 ring(frame,'keeper',.706,.017,dark,-.155)
 if(!c.proxy)for(let i=0;i<64;i++){
  const a=i*tau/64
  const mark=put(mesh(frame,'tick'+i,new T.BoxGeometry(i%8?.028:.061,.009,.007),i%8?gold:ink),[.811*cos(a),.811*sin(a),.144])
  mark.rotation.z=a
 }
 for(let j=-5;j<=5;j++){
  const h=Math.sqrt(.69**2-(j*.115)**2)
  rod(frame,'guard'+(j+5),2*h,.012,dark,[j*.115,0,-.173],'y')
 }
 mark('frame','铜嵌握环','rim','structure',[0,0,0],1,{rim:[.584,-.55,.135]})
 for(const k of [-1,1]){
  const s=k+1
  rod(frame,'rail'+s,1.61,.034,gold,[0,k*.085,.159])
  c.fab.block(frame,'stop'+s,[.145,.348,.152],.06,ink,[k*.733,0,.166])
  ell(frame,'stud'+s,[.04,.04,.018],gold,[k*.733,0,.246])
 }
 const tab=group(root,'shuttle',[-.455,0,.18])
 c.fab.block(tab,'shoe',[.36,.385,.126],.055,copper,[0,0,.012])
 c.fab.block(tab,'keycap',[.326,.358,.144],.07,enamel,[0,0,.075])
 for(let j=-1;j<2;j++)c.fab.block(tab,'grip'+(j+1),[.022,.171-.029*abs(j),.023],.01,milk,[j*.057,0,.15])
 mark('shuttle','珐琅推扣','switch','control',[0,0,.86],0,{touch:[0,0,.157]})
 const inputs=[{id:'push',source:'manual',label:'推扣行程',defaultU:0,track:[[0,0],[.44,0],[1.25,1],[4.3,1],[5.2,0],[9,0]]},{id:'heat',source:'manual',label:'模拟舱温',defaultU:0,track:[[0,0],[2.8,0],[3.65,1],[6.75,1],[7.6,0],[9,0]]}]
 const states=[{id:'touch',op:'lag',from:'push',riseSec:.14,fallSec:.21},{id:'vent',op:'lag',from:'heat',riseSec:.12,fallSec:.13}]
 const outputs=[{part:'shuttle',property:'position.x',range:[-.455,.455],from:'push'}]
 for(let i=0;i<6;i++){
  const y=(i%3*.169+.197)*(i<3?1:-1),w=Math.sqrt(.703**2-y**2)*2,id='vent'+i,o=group(root,id,[0,y,-.052])
  rod(o,'ventPin'+i,w+.115,.022,copper,[0,0,0])
  c.fab.block(o,'blade'+i,[w-.019,.144,.044],.02,teal,[0,0,0])
  c.fab.block(o,'lip'+i,[w-.06,.016,.012],.005,gold,[0,.052,.022])
  mark(id,'散热百叶 '+(i+1),'louver','core',[0,y*.7,-.65],11+i,{tip:[-.17,0,.023]})
  outputs.push({part:id,property:'rotation.x',from:'vent',range:[0,1.39]})
 }
 const soft=(par,id,l,w,h,z,m)=>{
  const geo=new T.SphereGeometry(1,48,32),pos=geo.attributes.position
  const f=(x,p)=>Math.sign(x)*pow(abs(x),p)
  for(let j=0;j<pos.count;j++){
   const x=f(pos.getX(j),.71),y=f(pos.getY(j),.78),zz=f(pos.getZ(j),.86)
   pos.setXYZ(j,x*l,y*w*(1+.14*x),zz*h-.073*x*x)
  }
  geo.computeVertexNormals()
  const n=geo.attributes.normal
  for(let j=0;j<pos.count;j++)if(Math.abs(pos.getY(j))>w*.9999 && Math.abs(pos.getX(j))<1e-5 || Math.hypot(n.getX(j),n.getY(j),n.getZ(j))<.01)n.setXYZ(j,0,Math.sign(pos.getY(j))||1,0)
  return put(mesh(par,id,geo,m),[g.reach*.53,0,z])
 }
 for(let i=0;i<8;i++){
  const a=PI-i*tau/8,id='pad'+i,mount=group(frame,'mount'+i)
  mount.rotation.z=a
  const base=group(mount,'hinge'+i,[.925,0,.065])
  base.rotation.y=-1.245
  const o=group(base,id)
  rod(base,'axle'+i,.537,.062,copper,[0,0,0],'y')
  for(let j=0;j<2;j++){
   const y=(2*j-1)*.242
   rod(base,'washer'+i+'x'+j,.055,.076,gold,[0,y,0],'y')
  }
  c.fab.block(o,'tongue'+i,[.231,.394,.092],.04,dark,[.098,0,0])
  soft(o,'lining'+i,.49*g.reach,.319,.107,-.018,hide)
  soft(o,'piping'+i,.496*g.reach,.322,.094,.02,copper)
  soft(o,'plush'+i,.464*g.reach,.294,g.loft,.048,wool)
  mark(id,'绒垫 '+(i+1),'pad','skin',[.55*cos(a),.55*sin(a),.25],i+2)
  states.push({id:'wave'+i,op:'delay',from:'touch',delaySec:g.signalDelays?.[i]??.19+i*g.delay})
  outputs.push({part:id,property:'rotation.y',from:'wave'+i,range:[0,g.open]})
 }
 c.describe({schema:'genovate.artifact/1',controls:[{id:'push',clip:'Unfurl'}],handles:[{part:'shuttle',control:'push',input:'push',mode:'slide',axis:[1,0,0],anchor:'touch',travel:.91,label:'向右推暖手扣'}]})
 return {behavior:{schema:'genovate.behavior/1',tickHz:60,inputs,states,outputs,events:[{signal:'wave0',threshold:.5,part:'pad0',text:'第一片绒垫舒展过半'},{signal:'wave7',threshold:.5,part:'pad7',text:'最后一片接住掌心'},{signal:'vent',threshold:.5,part:'vent0',text:'舱温升高，百叶开启'}]},
 viewer:{title:'绒汐',name:'MELLOW ORBIT',subtitle:'失重客舱里的暖手扣。向右推珐琅扣，八片绒垫依次铺开。调高模拟舱温，内圈百叶单独打开。',stage:'atelier',accent:'#b7441d',camera:[.32,.29,1],art:{scale:1.08,mobileScale:1.03,exposure:.92},focusId:'frame',detailId:'plush1',detailScale:2.8,defaultClip:'Unfurl',peakSec:3.7,studyTimes:[0,1.7,3.8,6],inspections:[{part:'plush1',clip:'Unfurl',time:3.9,scale:3.1,direction:[.35,.1,1]},{part:'shuttle',clip:'Unfurl',time:.8,scale:4,direction:[.1,.45,1]},{part:'hinge6',clip:'Unfurl',time:2,scale:3.7,direction:[.3,-.6,-1]}],beats:[[0,'收拢待用'],[.44,'沿双轨推开'],[1.5,'绒垫依次舒展'],[3.8,'百叶透气'],[5.5,'绒垫回卷'],[7.7,'百叶合拢']],lab:{markers:[{part:'shuttle',label:'珐琅推扣',at:[0,0,.16]},{part:'vent2',label:'温控百叶'},{part:'pad1',at:[.47,0,.15],label:'织绒垫'}],shells:Array.from({length:8},(_,i)=>'pad'+i)},actions:[{id:'spread',clip:'Unfurl',label:'推开暖手扣',startSec:.18,peakSec:3.8,feedback:'绒垫从推扣左端出发，绕握环舒展一周。',control:{label:'推扣行程',input:[[0,0],[1,4.3],[0,9]]}}]},
 checks:[{part:'shuttle',path:'position',axis:0,times:[0,1.45],min:.87},{part:'pad7',times:[0,3.7],min:.78},{part:'vent1',times:[0,4.1],min:1.22}],
 relations:{hz:60,allClips:true,rules:[{id:'ripple',clip:'*',kind:'sequence',events:[{metric:'axis',axis:0,a:'shuttle',frame:'frame',when:'above',level:0},...Array.from({length:8},(_,i)=>({metric:'angle',a:'pad'+i,b:'frame',when:'above',level:27,minDelay:i?.075:.13,maxDelay:i?.27:.58}))]},{id:'stillCool',clip:'*',kind:'bounds',metric:'angle',a:'vent0',b:'frame',max:.5,from:0,to:2.65},{id:'detachedInput',clip:'*',kind:'bounds',metric:'axis',axis:0,a:'shuttle',frame:'frame',min:.45,max:.46,from:2.75,to:4.2}]}}
}


