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
 const {layout,width:w,bays:N,length:L,bow}=g,d=L/N
 const pier=unit(root,'pier','回水台基',[0,0,0])
 block(pier,'foundation',[2*w+.74,.21,L+.62],.052,rib,[0,-.15,0])
 const floor=unit(pier,'deck','竹木步道',[0,0,0],[0,0,1],2,[.61,.68])
 for(let i=0;i<24;i++)block(floor,'slat'+i,[w*1.47,.082,(L+.21)/24-.012],.009,i%5===2?accent:skin,[0,.012,(i-11.5)*(L+.21)/24])
 const drivers=[{id:'sun',window:[.02,.24,.37,.56]}]
 for(const s of [-1,1]){
  const l=s<0?'L':'R'
  const rail=unit(pier,'rail'+l,'集水槽 '+l,[s*w,.027,0],[s,0,0],4,[.47,.53])
  block(rail,'sill'+l,[.34,.13,L+.34],.027,inlay)
  for(let k=0;k<2;k++)block(rail,'ridge'+l+k,[.043,.14,L+.28],.012,alloy,[(k-.5)*.26,.07,0])
  for(let j=0;j<N;j++){
   if(layout===1&&s!==(j%2?1:-1))continue
   const z=(j-(N-1)/2)*d,id=j+l,ratio=j/(N-1),h=g.rise+(layout===2?.93*(j%2)+.37*sin(j*1.8):.2*sin(PI*ratio))
   const x=s*(w+g.pitch)
   const support=unit(pier,'post'+id,'斜撑 '+(j+1)+l,[s*w,0,z],[s,0,0],1,[.18,.26])
   for(const k of [-1,1]){
    const tag=id+(k<0?'a':'b')
    line(support,'column'+tag,rib,[[0,.16,k*.14],[s*g.pitch*.19,h*.43,k*.13],[s*g.pitch,h,k*.2]],.046)
    line(support,'fork'+tag,accent,[[0,.61*h,k*.14],[-s*.13,h*.82,k*.24],[s*g.pitch,h,k*.2]],.024)
   }
   const roof=unit(pier,'roof'+id,'折板 '+(j+1)+l,[x,h,z],[s*.31,1,0],0,[.22,.27])
   const span=(w+g.pitch)*(layout===1?1.69:.932),top=group(roof,'tile'+id)
   const sheet=(u,v,r)=>[-s*span*u,bow*sin(PI*.8*u)+r+.038*cos(v*PI*2),s*(v-.5)*d*.924]
   const panel=c.form.panel(sheet,{rows:14,cols:10,thickness:.039})
   place(top,'sail'+id,panel,j%4===3?inlay:skin)
   for(let i=0;i<3;i++)line(top,'edge'+i+id,rib,Array.from({length:10},(_,k)=>sheet(k/9,i/2,-.029)),.016)
   const tip=sheet(1,.5,0)
   block(top,'edge'+id,[.066,.07,d*.94],.019,accent,tip)
   block(top,'shade'+id,[g.skirt,.035,d*.9],.012,j%3?accent:rib,[s*g.skirt*.5,0,0])
   joint(roof,'shaft'+id,.083,alloy,rib)
   if(c.envelope)drivers.push({id:'rise'+id,window:c.envelope(j,N),part:top.name,axis:'z',amplitude:-s*g.tilt*(layout===1?.64:1)})
   else drivers.push({id:'light'+id,from:'sun',lag:g.lag*ratio,width:.02},{id:'rise'+id,from:'light'+id,lag:0,width:.018,part:top.name,axis:'z',amplitude:-s*g.tilt*(layout===1?.64:1)})
  }
 }
 // Hinge, eave and columns slide as a bay to preserve their shared pivots.
 const chunks=groups.filter(x=>x.id.startsWith('roof'))
 for(const item of chunks){
  const post='post'+item.id.slice(4)
  item.parts.push(post);groups.splice(groups.findIndex(x=>x.id===post),1)
  item.axis=[Math.sign(item.axis[0])*1.44,1,0]
  item.order=1+Math.floor(Number(item.id.slice(4,-1))/3)
 }
 c.describe({schema:'genovate.artifact/1',edges:chunks.map(x=>({type:'hinge',from:{part:'post'+x.id.slice(4),anchor:'axis'},to:{part:x.id,anchor:'axis'}}))})
 const field={title:'推檐与采光',count:N,delay:g.wave?g.wave.travel/(N-1):g.lag/N,reverseRecovery:g.wave?.reverse,decay:g.wave?.reverse?.064:.71,sites:[],actions:[],edges:[]}
 for(let j=0;j<N-1;j++)field.edges.push([j,j+1],[j+1,j])
 for(const item of chunks){
  const index=+item.id.slice(4,-1),left=item.id.endsWith('L'),s=left?1:-1
  const node='tile'+item.id.slice(4)
  field.actions.push({node,index,amount:s*.83})
  if(left&&(index===0||index===Math.floor(N/2)))field.sites.push({part:item.id,track:node,anchor:[s*w*.79,.13,0],input:'bay'+index,index,travel:1.3,label:'推开第 '+(index+1)+' 跨'})
 }
 if(!field.sites.length){const part=chunks[0].id;field.sites.push({part,index:+part.slice(4,-1),input:'bay',label:'推开折板'})}
 return {field,motionMap:{schema:'genovate.motion-map/1',drivers},viewer:{title:'汲光廊',name:'ARCADE / 08',subtitle:'上推檐口，观察相邻开口。光从一端掠过，檐口逐段翻起，始终留出中间的步道。',stage:'atelier',accent:'#a6502d',camera:[1.06,.75,1.19],art:{scale:1.26,heroSec:2.19,lighting:{key:'#ffe2ce',rim:'#ecfaff',bounce:.5}},focusId:'pier',detailId:'shaft0L',detailScale:4,defaultClip:'Cycle',peakSec:2.4,actions:[{clip:'Cycle',id:'run',label:'放入晨光',feedback:'跟随檐口看光如何穿过路径。',startSec:0,peakSec:2.4}],beats:[[0,'合檐'],[1.2,'迎光'],[2.6,'通风'],[4,'回落']]},checks:[{part:'tile0L',times:[0,c.envelope?c.duration*c.envelope(0,N)[1]:1.88],min:8}],inspection:{schema:'genovate.inspection/1',global:{reference:'pier',direction:[.12,3.2,1],groups,labels:['deck','railL','roof0L','roof'+(N-1)+(layout===1&&(N-1)%2===0?'L':'R')],pose:{clip:'Cycle',time:0}}}}
}
