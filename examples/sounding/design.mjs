export async function build(c){
 const {T,key,q,root,mesh,mat,fab:f}=c,{sin,cos,PI,atan2,acos,hypot}=Math
 const g=c.genome
 const p=c.art(),{joint:J,alloy:A,trim:C,signal:S}=p
 const paint=(u,v)=>{
   const grain=.016*sin(g.scale*385*v+sin(u*132))+.008*sin(287*u+v*19)
   const edge=Math.min(u,1-u,v,1-v)<.017
   return [.87+grain,.833+grain,.73+grain,grain+(edge?.14:0),edge?.47:.32,.28,edge?.72:1]
 }
 const W=p.shell=c.surface('Limestone',paint,{size:256,fallback:0xe0d4b7})
 const O=mat(0xd04612,.36,.32),B=mat(0x152f35,.46,.31)
 const place=(o,...v)=>{o.position.set(...v);return o}
 const tube=(o,id,m,r,fn)=>mesh(o,id,c.sweep(22,10,fn,(_,a)=>[r*cos(a),r*sin(a)]),m)
 const hull=f.piece(root,'bridge','chassis')
 const mold=f.mold([[-1.19,.047,.09,.16],[-.95,.21,.31,.085,0,2.4],[-.53,.31,.4,.04,0,3],[.16,.255,.32,.04],[.64,.27,.36,.09,0,3.8],[.94,.115,.2,.15]])
 mold.shell(hull,'core',B,{lift:-.024})
 const D=c.craft
 const ribG=c.proxy?new T.BoxGeometry(.19,.1,.023):(await c.forma('rib=box(0.19,0.10,0.023) | cut(cyl(0.029,0.06), at=[(-0.043,0,0),(0.043,0,0)])')).getObjectByName('rib').geometry.clone().rotateX(PI/2)
 const carbon=c.finish('Graphite',{kind:'brushed',base:[.061,.075,.098],accent:[.28,.33,.348],frequency:41})
 const seal=mat(0x111618,.15,.58)
 const trim=mat(0xefba58,.67,.28)
 const curve=(o,id,m,r,fn)=>mesh(o,id,c.rail(fn,r,28,7),m)
 for(const s of [-1,1]){
   const t=s===1?'L':'R'
   const skin=(u,v,r=.012)=>{
     const a=.038+u*(1.74+.32*cos(v*PI*2)),x=.018+.958*v
     const [X,Y,Z]=mold.point(x,s*a,r)
     const arch=g.arch*(Math.exp(-((v-.815)**2)/.012)+.74*Math.exp(-((v-.235)**2)/.018))
     return [X-.085*u*sin(PI*v),Y+.088*arch*sin(a)+.037*cos(a),Z+s*.227*arch*sin(a)**2]
   }
   for(const [i,[a,b]] of [[0,.135],[.144,.363],[.371,.61],[.619,.692],[.7,.947],[.956,1]].entries()){
     const fn=(u,v)=>skin(u,a+(b-a)*v+.058*sin(PI*(a+(b-a)*v))*(u-.5))
     const panel=D.plate(fn,{rows:16,cols:23,reverse:s<0,depth:.021})
     if(i===4&&s===1&&g.detail&&!c.proxy){
       const target=D.front(panel,23,16)
       const source=D.relief(fn,(u,v)=>-.0045*sin(PI*u)*sin(PI*v)*(.5+.5*cos(93*g.scale*v+7*u+2*sin(u*11)))**6,152,184)
       const close=g.detail===2
       mesh(hull,'shoulderDetail',close?source:target,close?W:D.bakeDetail({target,source,group:'Shoulder',paint,cage:.028,size:512}))
     }
     mesh(hull,'hood'+t+i,panel,i===3?O:W)
     curve(hull,'hem'+t+i,J,.009,u=>fn(u,.997))
     if(i===2||i===4)for(let j=0;j<4;j++){
       const h=.16+.19*j
       const v=fn(.84,h)
       const stud=place(f.drum(hull,'bodyRivet'+t+i+'x'+j,.013,.015,A,0,8),...v)
       stud.rotation.x=-s*.22
     }
   }
   curve(hull,'edge'+t,C,.014,v=>skin(1,v))
   curve(hull,'pipe'+t,A,.029,u=>[-1+1.81*u,-.108+.12*cos(PI*2*u),s*.312])
   for(let j=0;j<7;j++){
     const x=.395+j*.03
     curve(hull,'slot'+t+j,seal,.013,u=>skin(.34+.39*u,x+.058*(.34+.39*u-.5),.014))
   }
   for(let j=0;j<3;j++)place(mesh(hull,'truss'+t+j,ribG,A),-.32+j*.209,-.084,s*.317)
   for(let j=0;j<3;j++)curve(hull,'duct'+t+j,j===0?C:seal,.012,u=>[-.83+u*1.48,-.12-.135*sin(PI*u)+.026*j,s*(.23+.073*sin(PI*u))])
 }
 curve(hull,'keel',seal,.029,v=>mold.point(.02+.96*v,0,.027))
 for(const [j,x] of [-1.172,.92].entries()){
   const end=place(c.add(hull,'end'+j),x,.15,0)
   end.rotation.y=PI/2
   const lid=f.drum(end,'endcap'+j,j?.197:.106,.047,J)
   lid.scale.y=.55
   for(let i=-2;i<=2;i++)place(f.drum(end,'grille'+j+(i+2),.012,.008,j?S:C),i*(j?.052:.027),0,j?.026:-.026)
 }
 const neck=place(f.piece(hull,'boom','neck'),.73,.18,0)
 f.hub(neck,'pivot',.126,.41,p)
 const chain=[neck],step=.243
 for(let i=1;i<4;i++)chain.push(place(f.piece(chain[i-1],'neck'+i,'vertebra'),step,0,0))
 for(const [i,b] of chain.entries()){
   const w=.134-.012*i
   if(i)f.hub(b,'n'+i,.079,w*2,p,[0,0,0],5)
   f.block(b,'column'+i,[step,.098,w*1.31],.024,carbon,[step/2,0,0])
   for(const s of [-1,1]){
     const t=i+(s===1?'L':'R')
     place(mesh(b,'vertebra'+t,ribG,A),.12,.012,w*s)
     curve(b,'tendon'+t,C,.011,u=>[step*u,-.044-.038*sin(PI*u),s*w*.67])
   }
   mesh(b,'scute'+i,D.plate((u,v)=>[.027+.178*v-.037*sin(PI*u),.061+.052*sin(u*PI)+.018*cos(v*PI),w*(2*u-1)],{rows:8,cols:12,depth:.013}),i===0?O:W)
 }
 for(const s of [-1,1]){
   const t=s===1?'L':'R'
   for(let i=0;i<2;i++)f.hose('feed'+t+i,f.at(chain[2*i],[.022,-.035,s*.127]),f.at(chain[2*i+1],[.21,-.026,s*.117]),{sag:[0,-.072,s*.055],material:i===1?C:J,radius:.012,segments:6})
 }
 const head=place(f.piece(chain[3],'array','azimuth'),step,0,0)
 f.hub(head,'atlas',.112,.36,p)
 const dome=f.mold([[-.09,.082,.125],[.1,.185,.273,.074,0,3.4],[.31,.14,.236,.09,0,3.8],[.36,.096,.2,.09]])
 dome.shell(head,'mask',J)
 dome.shell(head,'brow',W,{u:[0,.84],a:[-1.38,1.38],lift:.02})
 for(let i=-1;i<=1;i++){
   const lens=place(c.add(head,'lens'+(i+1)),.345,.09,i*.133);lens.rotation.y=PI/2
   for(const [j,r] of [.066,.055,.045,.031].entries())f.drum(lens,lens.name+'Glass'+j,r,.031,[A,J,B,S][j],j*.014)
 }
 f.block(head,'glassSeat',[.053,.183,.398],.024,J,[.328,.09,0])
 for(const s of [-1,1]){
   const name=s>0?'L':'R'
   const visor=(u,v)=>dome.point(.16+.73*v+.047*sin(PI*u),s*(1.07+1.35*u+.095*sin(PI*v)),.026)
   mesh(head,'cheek'+name,D.plate(visor,{rows:23,cols:18,depth:.012,reverse:s<0}),W)
   curve(head,'visor'+name,seal,.007,v=>visor(.8,v))
   for(let j=0;j<5;j++)curve(head,'gill'+name+j,j===0?C:seal,.009,u=>visor(.32+.29*u,.31+.094*j+.087*u))
   curve(head,'rim'+name,trim,.006,v=>visor(.13,v))
   const pod=place(c.add(head,'mic'+name),.248,.017,s*.206)
   for(const [i,m] of [A,J,S].entries())f.drum(pod,'receiver'+name+i,.044-i*.011,.019,m,s*i*.014,18)
 }
 D.shade({frame:'array',targets:['brow','mask','cheekL','cheekR'],reach:.085,rays:12})
 D.shade({frame:'bridge',targets:[...c.parts.keys()].filter(k=>/^(hood|core$)/.test(k)),reach:.115,rays:12})
 const ears=[]
 for(const s of [-1,1]){
   const id=s>0?'near':'far',o=place(f.piece(head,id,'receiver'),.09,.19,.217*s);ears.push([o,s])
   // Fan-shaped directional lamellae, changing the outline on both sides.
   for(let j=0;j<g.rays;j++){
     const leaf=c.add(o,id+'Vane'+j),a=(j+1)/(g.rays+1)
     leaf.position.set(.145+a*.28,.04,0);leaf.rotation.z=.21+a*.95;leaf.rotation.y=-s*.27
     const L=g.plume*(.77+.26*sin(PI*a))
     const blade=(u,v)=>[L*v,.14*v*v+.087*(u-.5)*(.05+.95*sin(PI*v)**.54),.036*sin(PI*v)*sin(PI*u)]
     mesh(leaf,id+'Leaf'+j,c.sheet(5,16,blade),j%2?O:W)
     tube(leaf,id+'Axon'+j,C,.009,v=>blade(.5,v))
   }
   f.hub(o,id+'Base',.075,.064,p,[0,0,0],5)
   const fin=f.mold([[0,.046,.03],[.26,.098,.044,.032],[.61,.043,.027,.18],[.77,.015,.012,.213]])
   fin.shell(o,id+'Ear',O,{thickness:.008,lip:.001,cols:18})
   for(const k of [-1,1])curve(o,id+'Filament'+(k+1),J,.004,v=>[.3+.654*v,.081+.17*v+.112*k*v*v,.018*k])
   for(let i=0;i<6;i++)tube(o,id+'Rib'+i,J,.008,u=>fin.point(.25+i*.087+.03*u,s*(.77+1.57*u),.003))
   tube(o,id+'Rim',A,.012,u=>fin.point(u,0,.004))
 }
 const legs=[],L=.805
 for(const s of [1,-1])for(const z of [1,-1]){
   const id=(s>0?'F':'H')+(z>0?'L':'R')
   const x=.656*s,d=z*.525*g.track
   const thigh=place(f.piece(hull,'hip'+id,'proximal'),x,0,d)
   f.hub(hull,'seat'+id,.168,.324,p,[x,0,z*(.525*g.track-.082)])
   const calf=place(f.piece(thigh,'knee'+id,'distal'),L,0,0)
   D.fork(thigh,calf,'bearing'+id,{r:s>0?.112:.097,width:.212,side:z,palette:p,arm:1.67})
   const toe=place(f.piece(calf,'toe'+id,'sole'),L,0,0)
   f.hub(toe,'ankle'+id,.071,.135,p,[0,0,0],5)
   f.block(toe,'shoe'+id,[.169,.091,.148],.026,J,[.006,-.063,0])
   f.block(toe,'cuff'+id,[.151,.037,.158],.014,C,[.017,-.045,0])
   const digits=[]
   for(let k=0;k<3;k++){
     const tag=id+k,dir=k===2?-1:1,len=k===2?.136:.192
     const mount=place(c.add(toe,'socketToe'+tag),.054*dir,-.079,(k===2?0:k===0?-.049:.049))
     mount.rotation.y=k===2?PI:k===0?.31:-.31
     const digit=f.piece(mount,'digit'+tag,'toe')
     digits.push(digit)
     f.drum(digit,'knuckle'+tag,.032,.057,A)
     f.drum(digit,'insert'+tag,.018,.064,J)
     const claw=f.mold([[0,.026,.027],[len*.44,.036,.039,-.007],[len,.018,.024,-.033]])
     claw.shell(digit,'claw'+tag,k===2?C:W,{rows:9,cols:12,thickness:.009,lip:.002})
     f.block(digit,'contact'+tag,[len*.74,.028,.056],.012,seal,[len*.68,-.0485,0])
   }
   const shell=f.mold([[.076,.08,.074],[.22,.153,.125,.029*s,0,2.8],[.53,.105,.083,.012*s],[.734,.06,.061]])
   shell.shell(thigh,'thigh'+id,carbon,{cols:21,rows:16,lift:-.026,thickness:.009})
   for(const [i,[l,r]] of [[.056,.305],[.319,.744],[.757,.91]].entries()){
     const side=s>0?0:PI
     const fn=(u,v)=>shell.point(l+(r-l)*v+.045*(u-.5),side+(u-.5)*(3.89+.56*sin(PI*v)),.008+.013*sin(PI*v))
     mesh(thigh,'shield'+id+i,D.plate(fn,{rows:11,cols:23,depth:.014}),i===0&&s>0?O:W)
     curve(thigh,'gasket'+id+i,seal,.008,u=>fn(u,.995))
   }
   for(const e of [-1,1]){
     const tag=id+(e>0?'A':'B')
     tube(thigh,'rail'+tag,A,.014,u=>shell.point(.12+.77*u,(s>0?0:PI)+e*2.18,-.013))
     f.block(calf,'spar'+tag,[.69,.088,.038],.014,A,[.403,0,e*.054])
     for(let j=0;j<5;j++)f.drum(calf,'stud'+tag+j,.014,.013,C,e*.076,6).position.x=.29+j*.05
   }
   f.block(calf,'web'+id,[.71,.059,.094],.018,J,[.394,0,0])
   const greave=f.mold([[.055,.068,.064],[.21,.093,.09],[.59,.061,.08],[.72,.043,.049]])
   const spine=s>0?0:PI
   for(let j=0;j<2;j++){
     const fn=(u,v)=>greave.point(.143+j*.348+.329*v+.065*sin(PI*u),spine+(u-.5)*2.41,.017*sin(PI*v))
     mesh(calf,'shin'+id+j,D.plate(fn,{rows:11,cols:17,depth:.013}),j===0&&s<0?O:W)
   }
   for(const k of [-1,1]){
     const name=id+(k>0?'a':'b')
     curve(calf,'tension'+name,J,.009,u=>[.053+.676*u,-s*(.071+.084*sin(PI*u)),k*.034])
     for(const i of [0,1]){
       const u=i?.71:.29
       f.block(calf,'spacer'+name+i,[.027,.15,.027],.006,A,[.053+.676*u,-s*.072,k*.034])
     }
   }
   D.fit('jack'+id,[.32,.373,.421,.475,.723].map(x=>f.at(thigh,[x,0,z*.167])),[.082,.325,.38,.435,.49].map(x=>f.at(calf,[x,0,z*.167])),{pivot:calf.name,radius:.025,palette:p,minLever:.18,margin:.008,engagement:.018,mount(a,b){
     for(const [i,o] of [thigh,calf].entries()){
       const x=[a,b][i].at[0]
       f.drum(o,'plug'+id+i,.041,.133,J,z*.116).position.x=x
       f.drum(o,'cleat'+id+i,.029,.018,trim,z*.19,12).position.x=x
     }
   }})
   for(const [k,b] of [thigh,calf].entries()){
     const t=id+k
     const socket=place(c.add(b,'socketShell'+t),k?.268:.21,k?0:.038,z*(k?.08:.12))
     for(const [j,r] of [.038,.032,.026].entries())f.drum(socket,'port'+t+j,r,.018,[A,J,C][j],z*(j-1)*.014,12)
   }
   D.shade({frame:thigh.name,targets:[0,1,2].map(i=>'shield'+id+i),reach:.075,rays:10})
   f.hose('loom'+id,f.at(thigh,[.21,.038,z*.12]),f.at(calf,[.268,0,z*.08]),{material:J,radius:.016,sag:[.087*s,-.047,z*.162]})
   legs.push({id,thigh,calf,toe,s,z,x,digits})
 }
 const wand=place(c.add(head,'whisker'),.29,-.047,0)
 for(const s of [-1,1]){
   tube(wand,'feel'+(s+1),C,.012,t=>[t*.46,-.076*sin(t*PI)-t*.08,s*(.091+.094*t*t)])
   place(mesh(wand,'pearl'+(s+1),new T.SphereGeometry(.034,14,8),S),.46,-.08,s*.185)
 }
 const pulse=(t,a,b)=>t<a||t>b?0:sin(PI*(t-a)/(b-a))**2
 function rig(mode){
   const tap=mode===0,low=mode===1,walk=mode===3
   const lift=t=>tap?(pulse(t,g.hesitate,2.62)+pulse(t,3.16,5.32)):0
   const sink=t=>low?.58*pulse(t,.22,5.77):tap?.122*pulse(t,2,4):walk?.067+.038*cos(4*PI*t/4.8):.04*pulse(t,0,6)
   const shift=t=>tap?-.164*(pulse(t,.01,2.66)+pulse(t,2.77,5.54)):low?.129*pulse(t,.15,5.8):walk?.022*sin(4*PI*t/4.8):0
   const lateral=t=>tap?-.076*pulse(t,.04,2.72):0
   key(wand,'position',t=>[.29+(tap?g.reach*pulse(t,1.34+g.hesitate,4.75):0),-.047,0])
   key(wand,'quaternion',t=>q(0,0,tap?-.97*pulse(t,1.88,5.1):0))
   key(hull,'position',t=>[shift(t),1.46-sink(t),lateral(t)])
   const swing=t=>sin(2*PI*t/(walk?4.8:6))
   const bend=(i,t)=>[1.07,.223,-.34,-.25][i]-(low?[.79,.31,.09,-.065][i]*pulse(t,.3+i*.077,5.33+i*.1):.115*pulse(t,1+i*.1,walk?4.57:5))+.029*lift(t)+(walk?.052*sin(4*PI*t/4.8-.36*i):0)
   for(const [i,b] of chain.entries())key(b,'quaternion',t=>q(0,0,bend(i,t)))
   key(head,'quaternion',t=>q(0,(mode===2?1.26:.35)*swing(t),.089-chain.reduce((a,_,i)=>a+bend(i,t),0)-(low?.49*pulse(t,.7,5.1):tap?.41*pulse(t,1,5):0)))
   for(const [o,s] of ears)key(o,'quaternion',t=>q(0,-s*(.22+.55*pulse(t,.8,walk?4.4:5.6)),1.79+.32*s*swing(t)+.47*pulse(t,1.64,walk?4.51:4.81)))
   for(const {id,thigh,calf,toe,s,x,digits} of legs){
     const phase={HL:0,FL:.14,HR:.5,FR:.64}[id]
     const stride=t=>D.gait(t/4.8,{phase,stride:g.stride,lift:.233})
     const state=t=>{
       const h=id==='FL'?lift(t):0,w=stride(t)
       const dx=s*.248-shift(t)+.31*h+(walk?w.x:0),dy=.1415-1.46+sink(t)+h*.326+(walk?w.y:0)
       if(tap)return c.movement.boundedIK([dx,dy,-lateral(t)],L,L,[s,0,0]).rotations
       const b=acos(hypot(dx,dy)/(2*L))*s,a=atan2(dy,dx),roll=walk?-.14*w.curl:0
       return [a+b,-2*b,b-a+roll]
     }
     for(const [k,d] of digits.entries())key(d,'quaternion',t=>q(0,0,-(.36+.095*k)*(walk?stride(t).curl:id==='FL'?lift(t):0)))
     for(const [i,o] of [thigh,calf,toe].entries())key(o,'quaternion',t=>tap?state(t)[i]:q(0,0,state(t)[i]))
   }
 }
 rig(0);c.motion('Duck',6,()=>rig(1));c.motion('Listen',6,()=>rig(2));c.motion('Walk',4.8,()=>rig(3))
 if(g.side)c.motion('Sidestep',6,()=>{
   const side=t=>c.movement.center([[ [0,0,g.sway],pulse(t,0,3) ],[[0,0,-g.sway],pulse(t,3,6)],[[0,0,0],1-pulse(t,0,3)-pulse(t,3,6)]])[2]
   key(hull,'position',t=>[0,1.46-.09*Math.abs(side(t)),side(t)])
   for(const [i,b] of chain.entries())key(b,'quaternion',t=>q(.035*side(t-i*.09),0,[1.07,.223,-.34,-.25][i]))
   key(head,'quaternion',t=>q(0,-.65*side(t),-.614))
   for(const {thigh,calf,toe,s} of legs){
     const pose=t=>c.movement.twoBone([s*.248,.1415-1.46+.09*Math.abs(side(t)),-side(t)],L,L,[s,0,0])
     for(const [i,o] of [thigh,calf,toe].entries())key(o,'quaternion',t=>pose(t).rotations[i])
   }
 })
 const beats=[[0,'移重'],[g.hesitate,'向外试脚'],[2.62,'轻触薄壳'],[3.1,'复探'],[5.32,'收脚']]
 const focus=[{part:'kneeFL',direction:[.27,.24,1],scale:4.5,time:1.4},{part:'array',direction:[.87,.15,1],scale:3.4,time:0},{part:'toeHL',direction:[.35,.37,1],scale:6,time:0}]
 return {viewer:{inspections:[...focus,{part:'toeFL',direction:[.6,.28,1],scale:5.2,time:1.49,clip:'Walk'}],compareInspections:focus,compareScale:.93,lab:{markers:[{part:'toeFL',label:'左前足'},{part:'whisker',label:'回声探须',at:[.46,-.08,.185]},{part:'bridge',label:'躯干参考点'}],shells:[...c.parts.keys()].filter(k=>k.startsWith('hood')||k==='brow')},title:'探潮者',name:'SOUNDING  /  09',subtitle:'洞底只有一层薄薄的石灰壳。它先留住三只脚，让第四只脚去问路。',camera:[.59,.32,1],art:{scale:1.075,exposure:.91},stage:'atelier',accent:'#c25425',focusId:'array',detailId:'kneeFL',detailScale:3.2,defaultClip:'Tap',peakSec:1.4,beats,actions:[

 {id:'tap',control:{label:'探路进度',events:[[0,'移重'],[g.hesitate,'抬足'],[2.62,'叩地'],[3.49,'探须下压'],[4.75,'收回']]},clip:'Tap',label:'轻叩',feedback:'左前足试探地壳',startSec:0,beats,peakSec:1.4},
 {id:'duck',clip:'Duck',label:'伏低',feedback:'四足锁定，探入缝隙',startSec:0,peakSec:3,beats:[[0,'锁足'],[1,'屈膝'],[3,'探入'],[4,'复位']]},
 {id:'listen',clip:'Listen',label:'循声',feedback:'转头定位回声',startSec:0,peakSec:1.5,beats:[[0,'静听'],[1.5,'左侧'],[4.5,'右侧']]},
 {id:'walk',clip:'Walk',label:'行走',feedback:'原地步态，地面匀速向后',startSec:0,peakSec:1.36,beats:[[0,'左后足'],[.672,'左前足'],[2.4,'右后足'],[3.072,'右前足']]},
 ...(g.side?[{id:'sidestep',clip:'Sidestep',label:'横移避让',feedback:'四足留在原处，身体向两边探出',startSec:0,peakSec:1.5,beats:[[0,'锁足'],[1.5,'左探'],[4.5,'右探']]}]:[]),
 ]},
 checks:[...(g.side?[{part:'bridge',path:'position',clip:'Sidestep',axis:2,times:[0,1.5],min:.9*g.sway}]:[]),{part:'digitFL0',clip:'Walk',times:[0,1.49],min:18},{part:'kneeFL',times:[0,(g.hesitate+2.62)/2],min:10},{part:'bridge',path:'position',clip:'Duck',times:[0,3],min:.56},{part:'array',clip:'Listen',times:[1.5,4.5],min:140}],
 relations:{allClips:true,hz:60,rules:[
 ...(g.side?[{id:'lateral',kind:'travel',metric:'axis',a:'bridge',axis:2,clip:'Sidestep',min:1.9*g.sway}]:[]),
 ...['Tap','Duck','Listen','Walk',...(g.side?['Sidestep']:[])].map(clip=>({id:'hold'+clip,kind:'support',clip,groups:legs.map(l=>l.digits.map(d=>({part:'contact'+d.name.slice(5),at:[0,-.014,0],axis:1,plane:0}))),minGroups:clip==='Walk'?2:clip==='Tap'?3:4,tolerance:.001,maxSlip:.003,surfaceVelocity:clip==='Walk'?[-g.stride/4.8,0,0]:[0,0,0]})),
 {id:'phase',kind:'sequence',clip:'Walk',events:['HL','FL','HR','FR'].map(id=>({metric:'axis',a:'toe'+id,axis:1,when:'above',level:.23}))},
 {id:'lift',kind:'reach',metric:'axis',a:'toeFL',axis:1,clip:'Tap',min:.46},
 {id:'scan',kind:'travel',metric:'angle',a:'array',b:'boom',clip:'Listen',min:70},
 {id:'drop',kind:'travel',metric:'axis',a:'bridge',axis:1,clip:'Duck',min:.56},
 {id:'clear',kind:'bounds',metric:'gap',a:'shoeFL',b:'shoeHL',closed:true,clearanceOnly:true,clip:'*',min:.05}
 ]}}
}
