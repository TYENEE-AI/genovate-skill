export function build(c){
 const {root,T,genome:g,key,q,mech:m,body:{tau}}=c,{sin,cos,PI,sqrt}=Math
 const {part,group,pod,armor,plate,axle,line,joint,place}=m,{block}=c.fab
 const [skin,rib,accent,inlay]=['skin','rib','accent','inlay'].map(id=>c.paint(id))
 const alloy=m.alloy('titanium','turned',[.54,.57,.59],.78,.28)
 const ring=(p,id,mat,r,d,at=[0,0,0],axis='z')=>{
  const o=place(p,id,new T.TorusGeometry(r,d,c.proxy?5:10,c.proxy?28:68),mat,...at)
  if(axis==='x')o.rotation.y=PI/2
  if(axis==='y')o.rotation.x=PI/2
  return o
 }
 const groups=[],labels=[]
 function unit(p,id,label,at,axis,order,travel,more={}){
  const o=part(p,id,label,at)
  groups.push({id,label,parts:[id],axis,order,fixed:!axis,travel,...more})
  return o
 }

 const hub=unit(root,'hub','悬浮框架',[0,0,0]),R=g.orbit,L=g.reach
 const n=[4,2,3][g.layout]
 if(!g.layout){
  for(let i=-1;i<=1;i++)ring(hub,'rail'+(i+1),i?alloy:rib,R,i?.035:.085,[0,i*.14,0],'y')
  for(let i=0;i<32;i++){
   const a=i*tau/32
   block(hub,'detent'+i,[.19,.35,.065],.016,i%4?inlay:accent,[R*cos(a),0,R*sin(a)]).rotation.y=-a
  }
 }else for(let i=0;i<n;i++){
  const a=g.layout===1?PI/2+i*PI:i*tau/n,p=group(hub,'spar'+i)
  p.rotation.y=a
  for(let j=0;j<2;j++)block(p,'tie'+i+j,[R+.08,.17,.12],.04,rib,[R/2,0,(j-.5)*.4])
  for(let j=0;j<6;j++)block(p,'truss'+i+j,[.05,.12,.44],.01,j%3?alloy:accent,[(j+.5)*R/6,0,0]).rotation.y=j%2?.37:-.37
 }
 const drive=u=>g.arc*c.coordination.pulse(u,.025,.29,.39,.8)
 const settle=c.coordination.follow(drive,.018,.065)
 for(let i=0;i<n;i++){
  const a=i*tau/n+(n===2?PI/2:n===3?0:.31),x=cos(a),z=-sin(a),s=i%2?-1:1
  const bay=group(hub,'bay'+i,(R+.42)*x,0,(R+.42)*z);bay.rotation.y=a
  block(bay,'guide'+i,[.35,.116,.142],.02,rib,[-.31,0,0]);const arm=unit(bay,'arm'+i,'检修臂 '+(i+1),[0,0,0],[x,0,z],2,[.145,.19])
  axle(arm,'stator'+i,rib,.302,.45,[0,0,0],.12)
  const mount=group(arm,'saddle'+i,0,.09,0)
  key(mount,'quaternion',(_,u)=>q(0,0,.24+s*(i%2?settle(u):drive(u))))
  for(let k=0;k<2;k++){
   const t=k?1:-1
   block(mount,'bar'+i+k,[L,.13,.084],.032,alloy,[L/2,0,t*.145])
   line(mount,'loop'+i+k,accent,[[-.12,.12,t*.2],[.21,.3,t*.23],[L*.49,.22,t*.2],[L,.17,t*.13]],.025)
  }
  for(let j=0;j<7;j++)block(mount,'web'+i+j,[.041,.091,.33],.014,rib,[(j+.5)*L/7,0,0]).rotation.y=(j%2?1:-1)*.41
  const yoke=group(mount,'elbow'+i,L,0,0)
  joint(yoke,'pin'+i,.185,rib,accent,'z')
  key(yoke,'quaternion',(_,u)=>q(0,0,-.6-s*(i%2?settle(u):drive(u))*1.34))
  block(yoke,'railArm'+i,[.81,.22,.23],.065,skin,[.46,0,0])
  for(let k=0;k<6;k++)block(yoke,'slit'+i+k,[.028,.024,.17],.009,rib,[.24+k*.061,.104,0])
  const optical=g.tool&&(g.toolIndex==null||g.toolIndex===i)
  const tool=unit(yoke,'tool'+i,optical?'检查镜':'夹持爪',[1.08,0,0],[x,-.37,z],1,[.27,.31])
  block(yoke,'post'+i,[.17,.082,.092],.016,alloy,[.94,0,0]);joint(tool,'roll'+i,.142,alloy,rib,'x')
  if(optical){
   key(tool,'quaternion',(_,u)=>q(0,0,.36+.34*s*(i%2?settle(u):drive(u))))
   ring(tool,'scope'+i,accent,.21,.041,[.13,0,0],'x')
   pod(tool,'glass'+i,inlay,[.16,0,0],[.12,.19,.19])
  }else for(let k=0;k<3;k++){
   const f=group(tool,'jaw'+i+k);f.rotation.x=k*tau/3
   const tip=group(f,'tip'+i+k,.08,.088,0)
   key(tip,'quaternion',(_,u)=>q(0,0,.46-.49*settle(u)/g.arc))
   line(tip,'digit'+i+k,rib,[[0,0,0],[.15,.049,0],[.24,.018,0],[.32,-.046,0]],.045)
   block(tip,'rubber'+i+k,[.11,.048,.076],.015,accent,[.32,-.046,0])
  }
  const cap=unit(bay,'hood'+i,'隔热瓣 '+(i+1),[0,-.32,0],[.17*x,-1,.17*z],0,[.13,.19])
  axle(cap,'tower'+i,skin,.31,.16,[0,0,0],.099)
  ring(cap,'border'+i,accent,.217,.023,[0,-.078,0],'y')
  for(let j=0;j<8;j++)axle(cap,'riv'+i+j,alloy,.019,.031,[.269*cos(j*PI/4),-.085,.269*sin(j*PI/4)])
 }
 const field={title:'微重力交接',count:n,delay:.19,decay:.31,actions:[],sites:[0,1].map(index=>({index,part:'arm'+index,track:'elbow'+index,input:'hand'+index,label:'抬起接驳臂 '+(index+1),travel:1.3,anchor:[.26,0,0]}))}
 for(let index=0;index<n;index++){
  const s=index%2?-1:1
  field.actions.push({index,node:'saddle'+index,amount:s*.72},{index,node:'elbow'+index,amount:-s*.97})
  if(!g.tool||g.toolIndex!=null&&index!==g.toolIndex)for(let j=0;j<3;j++)field.actions.push({index,node:'tip'+index+j,amount:-.59,delay:.055})
 }
 return {field,viewer:{title:'渡口',name:'FERRY / 01',subtitle:'提起接驳臂，观察爪尖与下一臂的接力。一侧抬臂，另一侧延迟卸载。夹具在轨道内侧依次闭合。',stage:'atelier',accent:'#bc4821',camera:[1.15,1.28,1.4],art:{scale:1.19},focusId:'hub',detailId:'pin0',detailScale:4,defaultClip:'Cycle',peakSec:2,actions:[{clip:'Cycle',id:'run',label:'交替接驳',feedback:'观察两侧反向俯仰和爪尖闭合。',startSec:0,peakSec:2}],beats:[[0,'对准'],[2,'接驳'],[4,'回收']]},checks:[{part:'saddle0',times:[0,2],min:12}],inspection:{schema:'genovate.inspection/1',global:{reference:'hub',groups,pose:{clip:'Cycle',time:0},direction:[.35,1,.71],labels:['hub','tool0','arm1','hood0']}}}
}
