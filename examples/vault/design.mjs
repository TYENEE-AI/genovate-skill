export function build(c){
 const {T,key,q,root,mesh,mat,fab:f}=c,{sin,cos,PI,atan2,acos,hypot}=Math
 const p=c.art(),{joint:J,alloy:A,trim:C,signal:S}=p
 const W=p.shell=c.surface('Limestone',(u,v)=>{
   const grain=.016*sin(385*v+sin(u*132))+.008*sin(287*u+v*19)
   const edge=Math.min(u,1-u,v,1-v)<.017
   return [.87+grain,.833+grain,.73+grain,grain+(edge?.14:0),edge?.47:.32,.28,edge?.72:1]
 },{size:256,fallback:0xe0d4b7})
 const O=mat(0xd04612,.36,.32),B=mat(0x152f35,.46,.31)
 const place=(o,...v)=>{o.position.set(...v);return o}
 const tube=(o,id,m,r,fn)=>mesh(o,id,c.sweep(22,10,fn,(_,a)=>[r*cos(a),r*sin(a)]),m)
 const hull=f.piece(root,'bridge','chassis')
 const mold=f.mold([[-1.19,.047,.09,.16],[-.95,.21,.31,.085,0,2.4],[-.53,.31,.4,.04,0,3],[.16,.255,.32,.04],[.64,.27,.36,.09,0,3.8],[.94,.115,.2,.15]])
 mold.shell(hull,'core',B,{lift:-.024})
 for(const [i,u] of [[0,.26],[.27,.62],[.63,.89],[.9,1]].entries())mold.shell(hull,'hood'+i,i===2?O:W,{u,a:[-1.52,1.52],rows:16})
 for(const s of [-1,1]){
   const t=s===1?'L':'R'
   tube(hull,'edge'+t,C,.014,u=>mold.point(u,1.56*s,.003))
   tube(hull,'pipe'+t,A,.029,u=>[-1+1.81*u,-.108+.12*cos(PI*2*u),s*.312])
   for(let j=0;j<9;j++){
     const x=.31+j*.029
     tube(hull,'slot'+t+j,J,.012,u=>mold.point(x+.017*u,s*(.54+u*.65),.005))
   }
 }
 for(const [j,x] of [-1.172,.92].entries()){
   const end=place(c.add(hull,'end'+j),x,.15,0)
   end.rotation.y=PI/2
   const lid=f.drum(end,'endcap'+j,j?.197:.106,.047,J)
   lid.scale.y=.55
   for(let i=-2;i<=2;i++)place(f.drum(end,'grille'+j+(i+2),.012,.008,j?S:C),i*(j?.052:.027),0,j?.026:-.026)
 }
 const neck=place(f.piece(hull,'boom','neck'),.73,.18,0)
 f.hub(neck,'pivot',.146,.45,p)
 for(const s of [-1,1]){
   const t=s===1?'L':'R'
   place(f.block(neck,'strut'+t,[.76,.095,.07],.025,A),.36,0,.125*s)
   place(f.block(neck,'inset'+t,[.55,.046,.026],.012,J),.36,0,.163*s)
   f.hose('feed'+t,f.at(hull,[.39,.312,.17*s]),f.at(neck,[.63,.03,.14*s]),{sag:[-.04,.17,.04*s],material:s===1?O:J,radius:.019})
 }
 const head=place(f.piece(neck,'array','azimuth'),.746,0,0)
 f.hub(head,'atlas',.112,.36,p)
 const dome=f.mold([[-.09,.082,.125],[.1,.185,.273,.074,0,3.4],[.31,.14,.236,.09,0,3.8],[.36,.096,.2,.09]])
 dome.shell(head,'mask',J)
 dome.shell(head,'brow',W,{u:[0,.84],a:[-1.38,1.38],lift:.02})
 for(let i=-1;i<=1;i++){
   const lens=place(c.add(head,'lens'+(i+1)),.345,.09,i*.133);lens.rotation.y=PI/2
   for(const [j,r] of [.066,.055,.045,.031].entries())f.drum(lens,lens.name+'Glass'+j,r,.031,[A,J,B,S][j],j*.014)
 }
 f.block(head,'glassSeat',[.053,.183,.398],.024,J,[.328,.09,0])
 const ears=[]
 for(const s of [-1,1]){
   const id=s>0?'near':'far',o=place(f.piece(head,id,'receiver'),.09,.19,.217*s);ears.push([o,s])
   f.hub(o,id+'Base',.075,.064,p,[0,0,0],5)
   const fin=f.mold([[0,.046,.03],[.26,.098,.044,.032],[.61,.043,.027,.18],[.77,.015,.012,.213]])
   fin.shell(o,id+'Ear',O,{thickness:.008,lip:.001,cols:18})
   for(let i=0;i<6;i++)tube(o,id+'Rib'+i,J,.008,u=>fin.point(.25+i*.087+.03*u,s*(.77+1.57*u),.003))
   tube(o,id+'Rim',A,.012,u=>fin.point(u,0,.004))
 }
 const legs=[],L=.805
 for(const s of [1,-1])for(const z of [1,-1]){
   const id=(s>0?'F':'H')+(z>0?'L':'R')
   const x=.656*s,d=z*.525
   const thigh=place(f.piece(hull,'hip'+id,'proximal'),x,0,d)
   f.hub(hull,'seat'+id,.168,.324,p,[x,0,z*.443])
   const calf=place(f.piece(thigh,'knee'+id,'distal'),L,0,0)
   f.hub(calf,'bearing'+id,.128,.231,p)
   const toe=place(f.piece(calf,'toe'+id,'sole'),L,0,0)
   f.hub(toe,'ankle'+id,.078,.158,p,[0,0,0],5)
   f.block(toe,'shoe'+id,[.318,.092,.202],.038,J,[.034,-.078,0])
   f.block(toe,'cuff'+id,[.217,.048,.204],.02,C,[.017,-.045,0])
   for(let i=0;i<5;i++)f.block(toe,'grip'+id+i,[.045,.019,.18],.007,B,[.055*i-.077,-.132,0])
   const shell=f.mold([[.076,.08,.074],[.22,.153,.125,.029*s,0,2.8],[.53,.105,.083,.012*s],[.734,.06,.061]])
   shell.shell(thigh,'thigh'+id,W,{cols:24,rows:21})
   shell.shell(thigh,'band'+id,O,{u:[.23,.33],lift:.005,rows:4,cols:24})
   for(const e of [-1,1]){
     const tag=id+(e>0?'A':'B')
     tube(thigh,'rail'+tag,A,.014,u=>shell.point(.12+.81*u,e*1.96,.004))
     f.block(calf,'spar'+tag,[.69,.088,.038],.014,A,[.403,0,e*.054])
     for(let j=0;j<5;j++)f.drum(calf,'stud'+tag+j,.014,.013,C,e*.076,6).position.x=.29+j*.05
   }
   f.block(calf,'web'+id,[.71,.059,.094],.018,J,[.394,0,0])
   const greave=f.mold([[.055,.068,.064],[.21,.093,.09],[.59,.061,.08],[.72,.043,.049]])
   greave.shell(calf,'shin'+id,s>0?O:W,{a:s>0?[-1.24,1.24]:[1.9,4.38],rows:15,cols:14})
   f.drum(thigh,'plug'+id,.042,.094,J,z*.117).position.x=.404
   f.drum(calf,'socket'+id,.036,.092,A,z*.112).position.x=.45
   f.piston('jack'+id,f.at(thigh,[.404,0,z*.154]),f.at(calf,[.45,0,z*.154]),{barrel:.384,rod:.383,radius:.029,palette:p})
   for(const [k,b] of [thigh,calf].entries()){
     const t=id+k
     const socket=place(c.add(b,'socketShell'+t),k?.268:.21,k?0:.038,z*(k?.08:.12))
     for(const [j,r] of [.038,.032,.026].entries())f.drum(socket,'port'+t+j,r,.018,[A,J,C][j],z*(j-1)*.014,12)
   }
   f.hose('loom'+id,f.at(thigh,[.21,.038,z*.12]),f.at(calf,[.268,0,z*.08]),{material:J,radius:.016,sag:[.087*s,-.047,z*.162]})
   legs.push({id,thigh,calf,toe,s,z,x})
 }
 const pulse=(t,a,b)=>t<a||t>b?0:sin(PI*(t-a)/(b-a))**2
 function rig(mode){
   const tap=mode===0,low=mode===1
   const lift=t=>tap?(pulse(t,.38,2.42)+pulse(t,3.16,5.32)):0
   const sink=t=>low?.58*pulse(t,.22,5.77):tap?.122*pulse(t,2,4):.04*pulse(t,0,6)
   const shift=t=>tap?-.13*lift(t):low?.129*pulse(t,.15,5.8):0
   key(hull,'position',t=>[shift(t),1.46-sink(t),0])
   key(neck,'quaternion',t=>q(0,0,.76-(low?1.1*pulse(t,.42,5.56):.39*pulse(t,1,5))+.071*lift(t)))
   key(head,'quaternion',t=>q(0,(mode===2?1.26:.35)*sin(t*PI/3),-.57+(low?.73:.14)*pulse(t,.6,5.3)))
   for(const [o,s] of ears)key(o,'quaternion',t=>q(0,-s*(.22+.55*pulse(t,.8,5.6)),1.79+.32*s*sin(t*PI/3)+.47*pulse(t,1.64,4.81)))
   for(const {id,thigh,calf,toe,s,x} of legs){
     const state=t=>{
       const h=id==='FL'?lift(t):0
       const dx=s*.248-shift(t)+.31*h,dy=.1415-1.46+sink(t)+h*.326
       const b=acos(hypot(dx,dy)/(2*L))*s,a=atan2(dy,dx)
       return [a+b,-2*b,b-a]
     }
     for(const [i,o] of [thigh,calf,toe].entries())key(o,'quaternion',t=>q(0,0,state(t)[i]))
   }
 }
 rig(0);c.motion('Duck',6,()=>rig(1));c.motion('Listen',6,()=>rig(2))
 const beats=[[0,'三足承重'],[.4,'向外试脚'],[2.42,'轻触薄壳'],[3.1,'复探'],[5.32,'收脚']]
 return {viewer:{title:'叩岩者',name:'VAULT  /  05',subtitle:'洞底只有一层薄薄的石灰壳。它先留住三只脚，让第四只脚去问路。',camera:[.59,.32,1],art:{scale:1.17,exposure:.91},stage:'atelier',accent:'#c25425',focusId:'array',detailId:'kneeFL',detailScale:3.2,defaultClip:'Tap',peakSec:1.4,beats,actions:[
 {id:'tap',clip:'Tap',label:'轻叩',feedback:'左前足试探地壳',startSec:0,beats,peakSec:1.4},
 {id:'duck',clip:'Duck',label:'伏低',feedback:'四足锁定，探入缝隙',startSec:0,peakSec:3,beats:[[0,'锁足'],[1,'屈膝'],[3,'探入'],[4,'复位']]},
 {id:'listen',clip:'Listen',label:'循声',feedback:'转头定位回声',startSec:0,peakSec:1.5,beats:[[0,'静听'],[1.5,'左侧'],[4.5,'右侧']]}]},
 checks:[{part:'kneeFL',times:[0,1.4],min:14},{part:'bridge',path:'position',clip:'Duck',times:[0,3],min:.56},{part:'array',clip:'Listen',times:[1.5,4.5],min:140}],
 relations:{allClips:true,hz:60,rules:[
 {id:'hold',kind:'support',clip:'*',groups:legs.map(l=>[{part:l.toe.name,at:[0,-.1415,0],axis:1,plane:0}]),minGroups:3,tolerance:.001,maxSlip:.003},
 {id:'lift',kind:'reach',metric:'axis',a:'toeFL',axis:1,clip:'Tap',min:.46},
 {id:'scan',kind:'travel',metric:'angle',a:'array',b:'boom',clip:'Listen',min:70},
 {id:'drop',kind:'travel',metric:'axis',a:'bridge',axis:1,clip:'Duck',min:.56},
 {id:'clear',kind:'bounds',metric:'gap',a:'shoeFL',b:'shoeHL',closed:true,clip:'*',min:.05}
 ]}}
}
