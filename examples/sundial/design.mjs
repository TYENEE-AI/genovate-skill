export function build(c){
 const {T,root,mat,key,q,mech:m,genome:g,body:{tau,bridge},direction}=c,{sin,cos,PI,atan2}=Math
 const {group,part,pod,joint,line,armor,axle,plate,place}=m
 const white=c.paint('skin'),steel=m.alloy('steel','turned',[.52,.58,.59]),ink=c.paint('rib'),copper=c.paint('stripe'),gold=c.paint('hub'),light=mat(0x8ffffc,.22,.19,0x1baebb),glass=mat(0x092f38,.39,.13),film=mat(0x70c2c8,.21,.24)
 film.transparent=true;film.opacity=.33;film.depthWrite=false
 const frame=part(root,'frame','胸腔承架'),cover=part(frame,'cover','瓷质胸甲',[0,.23,0],'shell'),head=part(frame,'head','光学头',[0,0,.89])
 const groups=[{id:'frame',parts:['frame'],fixed:true,label:'胸腔承架'},{id:'cover',parts:['cover'],axis:[-.7,1,-.37],travel:[.212,.237],label:'胸甲'},{id:'head',parts:['head'],axis:[0,0,1],label:'感知冠'}],edges=[]
 function disk(o,id,m,r,d,at,hole){const a=axle(o,id,m,r,d,at,hole);a.rotation.x=PI/2;return a}
 for(let i=0;i<2;i++){
  const z=i?.438:-.47
  disk(frame,'rim'+i,ink,.504,.1,[0,0,z],.36)
  disk(frame,'edge'+i,steel,.49,.034,[0,0,z+(i?.065:-.065)],.392)
 }
 for(let s of [-1,1]){
  const l=s<0?'L':'R'
  line(frame,'strut'+l,ink,[[s*.37,-.32,-.48],[s*.675,-.31,-.22],[s*.685,-.31,.21],[s*.33,-.32,.48]],.052)
  line(frame,'brace'+l,steel,[[s*.42,.21,-.43],[s*.581,.18,-.306],[s*.72,.18,-.18]],.053)
  for(let j=0;j<3;j++){
   const z=(j-1)*.34,id='tarsus'+l+j
   const leg=part(frame,id,(s<0?'左':'右')+['后','中','前'][j]+'足',[.828*s,-.31,z])
   groups.push({id,parts:[id],label:'附足 '+l+(j+1),axis:[s,-.32,(j-1)*.77],travel:[.122,.164]})
   c.fab.block(frame,'socket'+l+j,[.224,.061,.056],.021,steel,[s*.663,-.31,z])
   joint(leg,id+'Hip',.055,ink,gold)
   line(leg,id+'A',ink,[[0,0,0],[s*.22,-.09,z*.42],[s*(.38+j*.04),-.365,z*.88]],.038)
   joint(leg,id+'B',.069,steel,copper).position.set(s*(.38+j*.04),-.365,z*.88)
   line(leg,id+'C',ink,[[s*(.38+j*.04),-.365,z*.88],[s*.53,-.61,z*1.31],[s*.68,-.742,z*1.73]],.024)
   key(leg,'quaternion',(_,u)=>q(.14*sin(4*tau*u-j*.36),0,s*.18*cos(tau*u+j*.75)))
  }
 }
 armor(cover,'dome',white,[0,0,0],[.484,.36,.998],1.22,-.13)
 armor(cover,'stripe',copper,[0,.026,0],[.51,.366,.94],.21,-.16)
 for(let j=0;j<6;j++)c.fab.block(cover,'vent'+j,[.115,.022,.036],.009,ink,[0,.595-.23+.022*sin(j*.66),-.22+j*.09])
 pod(head,'optic',ink,[0,.028,.068],[.48,.36,.398])
 armor(head,'visor',white,[0,.077,.016],[.495,.34,.4],1.44)
 for(let s of [-1,1]){
  const l=s<0?'L':'R'
  pod(head,'eye'+l,glass,[s*.272,-.022,.265],[.213,.227,.184])
  for(let j=0;j<5;j++)pod(head,'lens'+l+j,light,[s*(.27+.039*(j-2)),.005+.054*sin(j*1.6),.438-.009*(j-2)**2],[.018,.018,.018])
  const crown=group(head,'crown'+l,s*.19,.29,.161)
  for(let j=0;j<3;j++)line(crown,'feeler'+l+j,j?ink:copper,[[0,0,0],[s*.124,.233,.18],[s*(.31+j*.115),.378-j*.074,.45+j*.061]],j?.013:.026)
  pod(crown,'bulb'+l,gold,[s*.31,.378,.45],[.056,.056,.099])
  key(crown,'quaternion',(_,u)=>q(-.65+.61*g.antenna*(1-cos(tau*u)),s*.22,s*.31*sin(tau*u)))
 }
 const t=direction==='dart'?1.28:direction==='fan'?.78:1
 let p=frame
 for(let i=0;i<6;i++){
  const id='abd'+i,r=[.24,.345,.422,.388,.28,.145][i]
  const o=part(p,id,'蓄能腹节 '+(i+1),[0,0,i?-.241*g.tail*t:-.69])
  disk(o,'cell'+i,i%2?ink:white,r,.221*g.tail*t,[0,0,0])
  disk(o,'seal'+i,copper,r*.89,.039*g.tail*t,[0,0,-.114*g.tail*t])
  disk(o,'boss'+i,steel,r*.57,.25*g.tail*t,[0,0,0],r*.32)
  key(o,'quaternion',(_,u)=>q(.08*g.coil*sin(tau*2*u-i*.44),.063*cos(tau*u-i*.36),0))
  groups.push({id,parts:[id],axis:[0,-.13,-1],travel:[.084+.066*i,.095+.066*i],label:'腹节 '+(i+1)})
  p=o
 }
 function solve(u){
  const phase=tau*6*u,r=.087*g.beat,x=.234+r*cos(phase),y=-.12+r*sin(phase)
  const b=bridge([.72,.18],.249,[x,y],.457,null,-1)
  if(!b.reachable)throw Error('曲柄超出摇杆行程')
  const [X,Y]=b.point
  return {x,y,phase,angle:atan2(Y-.18,X-.72),rod:atan2(Y-y,X-x)}
 }
 const neutral=solve(0).angle
 for(const s of [-1,1]){
  const l=s<0?'L':'R',name=s<0?'左':'右'
  const pin=part(frame,'pin'+l,name+'翼销',[s*.72,.18,0]),wing=part(frame,'wing'+l,'flight',[s*.72,.18,0]),gear=part(frame,'drive'+l,name+'偏心转子',[s*.234,-.12,0]),rod=part(frame,'rod'+l,name+'连杆')
  disk(pin,'shaft'+l,steel,.044,.59,[0,0,0])
  disk(pin,'cap'+l,copper,.117,.044,[0,0,.298])
  place(pin,'knurl'+l,new T.TorusGeometry(.088,.012,12,36),steel,0,0,.323)
  disk(pin,'nut'+l,ink,.062,.022,[0,0,.329])
  disk(wing,'hub'+l,ink,.115,.218,[0,0,0],.057)
  disk(wing,'trim'+l,gold,.125,.022,[0,0,.108],.061)
  place(gear,'cog'+l,m.gear({teeth:18,module:.019,width:.09,bore:.041}),gold)
  disk(gear,'motor'+l,ink,.133,.24,[0,0,-.116])
  disk(gear,'ecc'+l,copper,.033,.194,[s*.087*g.beat,0,.112])
  c.fab.block(rod,'link'+l,[.457,.058,.041],.015,steel,[s*.2285,0,0])
  for(const j of [0,1])disk(rod,'pinion'+l+j,ink,.052,.059,[s*j*.457,0,0])
  const rocker=group(wing,'rocker'+l,0,0,.108)
  rocker.rotation.z=s*neutral
  c.fab.block(rocker,'lever'+l,[.249,.073,.05],.022,copper,[s*.1245,0,0])
  disk(rocker,'boss'+l,steel,.041,.112,[s*.249,0,.037])
  key(gear,'quaternion',(_,u)=>q(0,0,s*solve(u).phase))
  key(wing,'quaternion',(_,u)=>q(0,0,s*(solve(u).angle-neutral)))
  key(rod,'position',(_,u)=>[s*solve(u).x,solve(u).y,.178])
  key(rod,'quaternion',(_,u)=>q(0,0,s*solve(u).rod))
  const fan=group(wing,'fan'+l,s*.099,0,0)
  key(fan,'quaternion',(_,u)=>q(.18*g.pitch*sin(6*tau*u-.72),0,s*.23))
  const module=c.modules.find(x=>x.id===wing.name)
  if(module.type!=='veil'){
   const spread=module.type==='fan',alternate=module.type==='comb',L=2.48*g.wing,N=g.fanCount+(alternate?2:0)
   const rail=u=>[s*L*u,.086*sin(PI*u),-.19*u]
   line(fan,'main'+l,ink,Array.from({length:17},(_,i)=>rail(i/16)),.041)
   line(fan,'trace'+l,steel,Array.from({length:17},(_,i)=>rail(i/16).map((v,k)=>k===1?v+.042:v)),.009)
   pod(fan,'tip'+l,gold,rail(1),[.08,.043,.048])
   for(let j=0;j<N;j++){
    const n=l+j,h=j/(N-1),at=rail(spread?.09+.16*h:.13+.81*h)
    const f=group(fan,'foil'+n,...at)
    const len=g.chord*(spread?L*(.81-.23*h+.11*sin(PI*h)):alternate?(j%2?.55:1.12)*(.69+.31*sin(PI*h)):.64+.91*sin(PI*(.1+.87*h)))
    const w=spread?L*.48/N:L*(alternate?.49:.68)/N
    const field=(u,v,d=0)=>[s*((v-.5)*w*(.28+.72*sin(PI*(spread||alternate?.96:.77)*u)**.54)+u*u*(spread?.04:.135)),d+.064*g.warp*sin(PI*u)*sin(PI*v)+.101*g.tip*u*u,-u*len]
    const curve=v=>Array.from({length:13},(_,i)=>field(i/12,v))
    plate(f,'blade'+n,j%4===1?copper:white,field,.024,20,8)
    line(f,'leading'+n,ink,curve(.02),.013)
    line(f,'tension'+n,steel,curve(.58),.008)
    for(let k=0;k<3;k++)line(f,'mark'+n+k,k?ink:gold,Array.from({length:7},(_,z)=>field(.76+k*.055,.13+.72*z/6,.015)),.006,8)
    pod(f,'pivot'+n,steel,[0,0,0],[.063,.061,.063])
    pod(f,'lock'+n,gold,[0,.055,0],[.037,.024,.037])
    key(f,'quaternion',(_,u)=>q(.13*sin(6*tau*u-j*g.lag),s*(spread?-.12-1.66*h:alternate&&j%2?PI-.3:-.18),s*.11*cos(6*tau*u-j*g.lag)))
   }
  }else for(let j=0;j<(direction==='split'?2:1);j++){
   const n=l+j,len=g.wing*(j?1.69:2.625)*t,chord=(j?.495:.79)*(direction==='fan'?1.68:1)
   const field=(u,v,d=0)=>[s*(u*len),d+.13*sin(PI*u)*sin(PI*v)+.058*u*u,.065*u-(j?1.54:.42)*u+(.38-v)*chord*(.081+.953*sin(PI*u)**.68)]
   plate(fan,'film'+n,film,field,.012,32,12)
   for(let k=0;k<5;k++)line(fan,'vein'+n+k,k===0?copper:ink,Array.from({length:15},(_,i)=>field(i/14,k*.25)),k===0?.023:k===4?.014:.007)
   for(let i=1;i<9;i++)line(fan,'cross'+n+i,steel,Array.from({length:7},(_,k)=>field(.086+i*.09+.042*k/6,k/6)),.006,9)
   if(!j)pod(fan,'tip'+l,copper,field(1,.5),[.068,.036,.048])
  }
  groups.push({id:'pin'+l,parts:['pin'+l],axis:[0,0,1],label:name+'翼销'},
  {id:'set'+l,parts:['drive'+l,'rod'+l],axis:[0,-1,0],label:name+'偏心轮与连杆'},
  {id:'wing'+l,parts:['wing'+l],sync:'wings',axis:[s,0,0],travel:[.109,.15],after:['pin'+l],label:name+'翼'})
  edges.push({type:'drive',from:{part:'drive'+l,anchor:'axis'},to:{part:'rod'+l,anchor:'axis'}},{type:'hinge',from:{part:'pin'+l,anchor:'axis'},to:{part:'wing'+l,anchor:'axis'}})
 }
 c.describe({schema:'genovate.artifact/1',edges})
 key(frame,'position',(_,u)=>[.064*sin(tau*u),.13*sin(tau*3*u),0])
 return {viewer:{title:'日晷',name:'SUNDIAL / 01',subtitle:'掠过稀薄气层，双偏心轮牵动分段翼面，迎风张开感知冠。',stage:'atelier',accent:'#ef5726',camera:[.27,1.12,1],art:{scale:1.16,mobileScale:1.03},focusId:'frame',detailId:'driveL',detailScale:4,defaultClip:'Hover',peakSec:2,actions:[{clip:'Hover',id:'hover',label:'扑翼悬停',feedback:'观察转子带动短摇臂。',startSec:0,peakSec:2}],beats:[[0,'起振'],[1,'迎风'],[2,'感知冠打开'],[3,'回收']]},checks:[{part:'driveL',times:[0,.32],min:1}],inspection:{schema:'genovate.inspection/1',global:{reference:'frame',strategy:'bilateral',direction:[.19,1.75,1],groups,pose:{clip:'Hover',time:2},labels:['head','pinL','wingR','setR','abd4','cover']},mode:'assembly',space:'world',policy:'suggested',goal:{part:'wingL',reveal:'slide',explain:'向前拔销，向下移开偏心轮和连杆，左翼沿肩部滑出。'},groups:[{id:'stand',parts:['frame'],fixed:true},{id:'pin',parts:['pinL'],axis:[0,0,1]},{id:'pull',parts:['rodL','driveL'],axis:[0,-1,0]},{id:'slide',parts:['wingL'],axis:[-1,0,0],after:['pin']}]}}
}