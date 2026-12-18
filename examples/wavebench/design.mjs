export function build(c){
 const {add,root,mesh,mat,key,q,T,fab:f,genome:g,proxy}=c
 const {sin,cos,PI}=Math, tau=2*PI, a=g.stroke
 const ink=mat(0x12323a,.39,.31),navy=mat(0x183e49,.32,.33),brass=mat(0xd69849,.74,.27),pale=mat(0xffda8b,.52,.27),iron=mat(0x455964,.7,.26),red=mat(0xd43a22,.1,.36),cream=mat(0xffecc5,.08,.49)
 const tri=c.surface('Vermilion', (u,v)=>{const s=Math.sin(PI*v*17)**20; return [.89-.1*s,.237-.08*s,.088,.04*s,.52,.06,1]}, {size:128,fallback:0xe03e1f})
 const wood=c.surface('Walnut',(u,v)=>{const s=.5+.5*sin(177*v+8*sin(10*u+18*v)+13*v),t=.5+.5*sin(v*19+2*u);return [.30+.09*s+.14*t,.115+.045*s+.08*t,.056+.016*s+.033*t,.023*s,.51,.01,.98]}, {size:256,fallback:0x814324})
 const gold=c.surface('Lathe',c.craft.finishMap('turned',{base:[.83,.57,.26],roughness:.42,metal:.69}),{size:128,fallback:0xe7a95e})
 const waters=[0x076374,0x057e88,0x129796,0x28b2af,0x5cc9ba,0x8addc7].map(x=>mat(x,.22,.285))
 const at=(o,x,y,z)=>{o.position.set(x,y,z);return o}
 const box=(p,id,dim,xyz,m,r=.014)=>proxy?at(mesh(p,id,new T.BoxGeometry(...dim),m),...xyz):f.block(p,id,dim,r,m,xyz)
 const rod=(p,id,r,h,xyz,m,axis='y',n=24)=>{
   const b=at(mesh(p,id,new T.CylinderGeometry(r,r,h,proxy?10:n),m),...xyz)
   if(axis==='x')b.rotation.z=Math.PI/2
   if(axis==='z')b.rotation.x=Math.PI/2
   return b
 }
 const loop=(p,id,r,w,xyz,m,x=true)=>{
   const b=at(mesh(p,id,new T.TorusGeometry(r,w,proxy?4:8,proxy?18:56),m),...xyz)
   if(x)b.rotation.y=PI/2
   return b
 }
 const wire=(p,id,r,fn,m,n=16)=>mesh(p,id,c.rail(fn,r,proxy?6:n,proxy?4:7),m)
 const plinth=f.piece(root,'plinth','cabinet')
 box(plinth,'sole',[4.28,.135,1.53],[0,-1.18,0],ink,.055)
 box(plinth,'inlay',[4.23,.047,1.5],[0,-1.1,0],pale,.021)
 box(plinth,'walnut',[4.20,.23,1.47],[0,-.988,0],wood,.074)
 box(plinth,'table',[4.14,.058,1.405],[0,-.86,0],ink,.028)
 box(plinth,'sealine',[3.37,.02,.42],[0,-.827,0],navy,.009)
 for(const s of [-1,1]){
   const x=s*1.87,k=s<0?'L':'R'
   for(const j of [-1,1])rod(plinth,'foot'+k+(j>0?'F':'B'),.125,.094,[x,-1.275,j*.57],iron)
   box(plinth,'sill'+k,[.315,.105,1.19],[x,-.77,0],gold,.031)
   box(plinth,'pier'+k,[.196,.985,.347],[x,-.272,0],navy,.063)
   for(const j of [-1,1]){
     const t=k+(j>0?'F':'B')
     mesh(plinth,'arch'+t,c.craft.routed([[x,-.72,.5*j],[x,-.59,.5*j],[x,-.14,.1*j]],{radius:.053,bend:.12}),brass)
     rod(plinth,'socket'+t,.085,.055,[x,-.685,.5*j],ink)
   }
   rod(plinth,'bearing'+k,.205,.286,[x,-.322,0],gold,'x',40)
   rod(plinth,'boss'+k,.129,.343,[x,-.322,0],ink,'x')
   loop(plinth,'bead'+k,.163,.013,[x+s*.146,-.322,0],pale)
   box(plinth,'cap'+k,[.285,.12,.385],[x,.224,0],brass,.037)
 }
 box(plinth,'guide',[3.74,.13,.262],[0,.215,0],navy,.024)
 box(plinth,'rail',[3.67,.019,.025],[0,.218,.133],pale,.006)
 box(plinth,'badge',[1.08,.146,.036],[0,-.983,.748],brass,.017)
 box(plinth,'sign',[.99,.115,.021],[0,-.983,.77],ink,.01)
 for(let i=0;i<19;i++){
   const h=.016+.067*(.5+.5*sin(i*.69))
   box(plinth,'bar'+i,[.017,h,.01],[(i-9)*.044,-.983,.785],pale,.004)
 }
 const shaft=at(f.piece(root,'rotor','crankshaft'),0,-.322,0)
 key(shaft,'quaternion',t=>q(t*tau/6,0,0))
 const rules=[]
 for(let i=0;i<11;i++){
   const x=(i-5)*.32,off=(i-5)*g.phase
   const rotor=at(add(shaft,'throw'+i),x,0,0)
   rotor.rotation.x=off
   for(const s of [-1,1]){
     const e=i+(s===1?'R':'L')
     box(rotor,'crankweb'+e,[.045,a+.083,.108],[s*.076,a*.5,0],s===1?brass:iron,.021)
     rod(rotor,'crankdisc'+e,.093,.052,[s*.076,0,0],s===1?gold:iron,'x',24)
     rod(rotor,'eye'+e,.068,.053,[s*.076,a,0],s===1?gold:iron,'x',20)
     if(!proxy)loop(rotor,'cut'+e,.077,.008,[s*.103,0,0],s===1?pale:brass)
   }
   rod(rotor,'pin'+i,.031,.241,[0,a,0],iron,'x')
   rod(rotor,'rivet'+i,.044,.016,[.114,a,0],red,'x')
   rod(rotor,'stud'+i,.025,.008,[.126,a,0],pale,'x',6)
   rod(rotor,'bridge'+i,.067,i===10?.49:.175,[i===10?.337:.16,0,0],brass,'x')
   if(!i)rod(rotor,'leftshaft',.067,.412,[-.291,0,0],brass,'x')
   const p=at(f.piece(root,'yoke'+i,'scotch-yoke'),x,-.322+a*cos(off),0)
   key(p,'position',t=>[x,-.322+a*cos(t*tau/6+off),0])
   for(const s of [-1,1]){
     const tag=i+(s===1?'A':'B')
     box(p,'cross'+tag,[.075,.035,2*a+.137],[0,s*.054,0],cream,.012)
     box(p,'end'+tag,[.075,.132,.035],[0,0,s*(a+.054)],brass,.012)
   }
   rod(p,'stem'+i,.027,1.007,[0,.560,0],iron)
   rod(p,'collar'+i,.044,.059,[0,.091,0],brass)
   rod(plinth,'gland'+i,.064,.17,[x,.22,0],gold)
   rod(p,'tip'+i,.067,.083,[0,1.031,0],pale)
   rules.push({id:'slot'+i,clip:'Tide',kind:'bounds',metric:'axis',a:'pin'+i,frame:p.name,axis:1,min:-.0008,max:.0008})
   const fin=at(add(p,'crest'+i),0,1.08,0)
   const L=.76*g.span
   const wave=(u,v)=>{
      const z=(v-.5)*2*L
      const r=.137*(.21+.79*sin(PI*v)**.55)
      return [r*cos(u*tau),.08*sin(tau*v)-.03+.19*(2*v-1)**2+.071*sin(tau*u)*(.09+.91*sin(PI*v)**.55),z]
   }
   mesh(fin,'foam'+i,c.sheet(proxy?8:18,proxy?12:40,wave),waters[i<=5?i:10-i])
   wire(fin,'edge'+i,.012,v=>wave(.25,v),cream,32)
   if(!proxy)for(const s of [-1,1])wire(fin,'lip'+i+(s<0?'A':'B'),.007,v=>wave(s<0?.5:0,v),pale,32)
 }
 const wheel=at(add(shaft,'wheel'),2.16,0,0)
 loop(wheel,'rim',.39,.048,[0,0,0],gold)
 loop(wheel,'twinrim',.335,.012,[0,0,0],ink)
 for(let i=0;i<6;i++){
   const spoke=add(wheel,'spoke'+i);spoke.rotation.x=i*PI/3
   box(spoke,'arm'+i,[.068,.358,.045],[0,.193,0],brass)
 }
 rod(wheel,'hub',.117,.18,[0,0,0],ink,'x')
 rod(wheel,'cap',.082,.02,[.094,0,0],pale,'x')
 rod(wheel,'hex',.051,.022,[.114,0,0],iron,'x',6)
 for(let i=0;i<12;i++){
   const t=PI*i/6
   rod(wheel,'dial'+i,i%2?.008:.014,.014,[.049,.39*cos(t),.39*sin(t)],ink,'x',10)
 }
 rod(wheel,'handlepin',.035,.45,[.198,.39,0],brass,'x')
 rod(wheel,'handle',.079,.295,[.242,.39,0],red,'x')
 for(const s of [-1,1])rod(wheel,'grip'+(s>0?'R':'L'),.085,.032,[.242+s*.135,.39,0],gold,'x')
 const boat=at(add(c.parts.get('crest5'),'boat'),0,.31,0)
 rod(boat,'standoff',.043,.31,[0,-.158,0],navy)
 for(let i=0;i<3;i++)rod(boat,'collarBoat'+i,.085-i*.014,.041,[0,-.255+i*.064,0],i===1?cream:brass)
 const H=g.sail*.705
 const hull=(u,v)=>[(v-.5)*1.105,.105*cos(tau*u)*(.025+.975*sin(PI*v)**.5)+.19*(2*v-1)**2,.148*sin(tau*u)*(.02+.98*sin(PI*v)**.54)]
 mesh(boat,'keel',c.sheet(16,32,hull),red)
 for(const s of [-1,1])wire(boat,'wale'+(s<0?'L':'R'),.016,v=>hull(s>0?.16:.84,v),cream)
 rod(boat,'mast',.017,H+.18,[-.078,.5*H+.07,0],brass)
 for(const s of [1,-1]){
   const scale=s<0?.735:1,sign=s<0?'L':'R'
   const pn=(u,v)=>[-.078+s*(.023+u*(.012+(s===1?.506:.32)*(1-v))),.175+H*scale*v+.026*u,.113*sin(PI*u)*(1-v)]
   mesh(boat,'sail'+sign,c.sheet(15,14,pn),s===1?tri:cream)
   wire(boat,'heml'+sign,.009,v=>pn(1,v),pale)
   wire(boat,'boom'+sign,.011,u=>pn(u,0),brass)
 }
 mesh(boat,'flag',c.sheet(9,3,(u,v)=>[-.078-.237*u,H+.15+.103*(1-.95*u)*v+.037*u,.026*sin(u*7)]),red)
 const beats=[[0,'船在浪尖'],[1.5,'海浪向左'],[3,'小船入谷'],[4.5,'浪脊托起船身']]
 const inspections=[{part:'wheel',direction:[1,.25,.58],scale:3.75,time:1.6},{part:'yoke7',direction:[.65,.23,1],scale:4.5,time:2.1},{part:'boat',direction:[.33,.2,1],scale:4,time:0}]
 return {viewer:{title:'一匣潮声',name:'TIDAL  /  11',subtitle:'转一圈手柄，十一道浪脊依次升落。那艘红帆小船，始终停在同一片海上。',camera:[.72,.34,1],stage:'atelier',focusId:'guide',detailId:'wheel',detailScale:3.7,art:{scale:1.08,exposure:.96},accent:'#bd492e',defaultClip:'Tide',peakSec:3,studyTimes:[0,1.5,3,4.5],inspections,compareInspections:inspections,beats,actions:[{id:'turn',clip:'Tide',label:'摇一圈',feedback:'曲柄转动，波峰向左传递',startSec:0,peakSec:3,beats}]},
 checks:[{part:'rotor',times:[0,1.5],min:85},{part:'yoke5',path:'position',axis:1,sign:-1,times:[0,3],min:.245}],
 relations:{allClips:true,hz:48,rules:[...rules,{id:'sailing',clip:'Tide',kind:'travel',metric:'axis',a:'boat',axis:1,min:.245}]}}
}

