export function build(c){
 const {T,root,fab:f,key,q,mesh,environment:{span,lag}}=c,{PI,sin,cos}=Math
 const g=c.genome,n=g.count,study=c.proxy
 const times=c.movement.relay(n,lag*15,{reverse:g.reverse,power:g.power})
 const violet=g.pattern?c.surface('TideCells',(u,v)=>{const k=c.pattern.sample(u,v);return [.06+.5*k,.14+.62*k,.32+.43*k,.22*k,.34,.42,.9]},{fallback:0x47979e}):c.finish('Salt',{base:[.053,.074,.165],accent:[.237,.6,.654],frequency:6*g.scale})
 const apricot=c.finish('Saffron',{kind:'vein',base:[.851,.263,.092],accent:[.97,.78,.42],frequency:11})
 const opal=c.mat(0x79e4d0,.23,.19,0x15675c),rim=c.mat(0xe5bc92,.55,.31),dark=c.mat(0x321947,.24,.33)
 const line=(o,id,m,r,fn,n=36)=>mesh(o,id,c.sweep(study?Math.max(6,Math.round(n/4)):n,study?4:8,fn,(_,a)=>[r*cos(a),r*sin(a)]),m)
 const orb=(o,id,m,xyz,w,h,d)=>{const b=mesh(o,id,new T.SphereGeometry(1,22,14),m);b.position.fromArray(xyz);b.scale.set(w,h,d);return b}
 const D=c.craft
 const pearl=c.finish('Pearl',{base:[.17,.23,.31],accent:[.52,.85,.79],frequency:12,size:256})
 const axis=u=>{const a=-.27+u*5.61,R=.75+.255*u+.089*sin(3*a);return [R*cos(a),R*sin(a),.167*sin(a*3)+.48*(u-.5)]}
 const shell=(v,a,d=0)=>{
   const [x,y,z]=axis(v),theta=-.27+v*5.61,r=.084+.108*sin(PI*v)**1.3+.011*cos(17*a+9*v)+d
   return [x+r*cos(theta)*cos(a),y+r*sin(theta)*cos(a),z+r*.78*sin(a)]
 }
 mesh(root,'stem',c.sheet(study?16:54,study?44:162,(u,v)=>shell(v,2*PI*u)),dark)
 for(let j=0;j<9;j++)line(root,'cord'+j,j%3?rim:opal,j%3?.005:.009,u=>shell(u,2*PI*j/9+.31*sin(9*u)+.56*u,.009),130)
 for(let i=0;i<27;i++){
   const height=.82+.17*sin(i*.8)
   const fn=(u,v)=>shell((i+.05+v*.89+.31*sin(PI*u))/27.43,.4+u*2.81,.017+.038*height*sin(PI*v)*sin(PI*u))
   mesh(root,'scale'+i,D.plate(fn,{rows:8,cols:15,depth:.009,edge:.001}),i%6===0?apricot:pearl)
   line(root,'rim'+i,rim,.006,u=>fn(u,.975),22)
 }
 const flutter=g.flex?c.movement.rhythm(n,9,{offset:.64,cycles:4}):null
 const clock=c.score(9,[[0,0],[.5,0],[1.92,1],[3.17,.98],[4.76,0],[9,0]])
 for(let i=0;i<n;i++){
   const u=i/(n-1),a=-.27+5.61*u,o=f.piece(root,'root'+i,'node')
   o.position.fromArray(axis(u));o.rotation.z=a
   const cup=f.piece(o,'cup'+i,'osmoticSail')
   const maturity=.5+.5*sin(PI*(u*1.19-.09))
   const l=span*(.59+.46*maturity+.08*g.wave*sin(PI*u)*c.pattern.field(2*u-1,sin(a),g.wave)+.24*cos(4*a)+.39*Math.exp(-((u-.45)**2)/.012))*(i===0?1.28:1)
   const width=g.width*(.26+.13*sin(PI*u)+.05*cos(i*1.17))
   const foil=D.foil({length:l,chord:v=>.008+width*sin(PI*v**.92)**.84*(.46+.73*v),thickness:[.27,.06],camber:[.18,.034],
     sweep:v=>.23*v*v+.071*sin(v*PI),lean:v=>.13*sin(v*PI)+(-.17+g.curl)*v**3+.09*v*sin(i),twist:v=>.39*cos(i*.49)+g.twist*v,rows:study?12:44,cols:study?6:23})
   mesh(cup,'pan'+i,foil.geometry,i===0||i===n-1?apricot:violet)
   if(study){
     const turn=clock.layer({delay:times[i],inertia:.24,damping:.58,anticipation:.19,lead:.29})
     key(cup,'quaternion',t=>q(.12*sin(i)+2.2*turn(t),-.42*turn(t),.08*cos(i)))
     continue
   }
   for(let j=0;j<3;j++)line(cup,'stria'+i+'x'+j,j===1?opal:rim,j===1?.007:.004,v=>foil.point(j/2,v))
   for(const s of [-1,1]){
     const tag=i+(s>0?'a':'b')
     for(let j=0;j<8;j++)line(cup,'vein'+tag+j,j%3?rim:opal,.0028,v=>foil.point(.5+s*.48*v,.175+j*.081+.203*v**1.35),12)
     const leaf=D.foil({length:l*(.48+.09*s+.065*cos(2*i)),chord:v=>.008+.112*sin(PI*v)**.85,thickness:.19,camber:.08,sweep:v=>s*(.26*v-.122*v*v),lean:v=>-.136*v,twist:v=>s*.77*v,rows:20,cols:12})
     const fan=f.piece(cup,'lobe'+tag,'flank')
     fan.position.set(.03,.033*s,0)
     const gill=mesh(fan,'gill'+tag,leaf.geometry,s>0?pearl:apricot)
     line(fan,'reed'+tag,rim,.004,v=>leaf.point(.5,v),19)
     const flap=clock.layer({delay:times[i]+.17+s*.074,inertia:.32,damping:.52})
     if(g.flex)c.flex(gill,[(x,y,z,u,v)=>[x,y,z+.07*s*sin(PI*v)**2]],t=>[Math.max(0,Math.min(1,flap(t)*(.84+.16*flutter(i,t))))])
     key(fan,'quaternion',t=>q(.19*s+.49*s*flap(t),-.18-.36*flap(t),.082*s))
   }
   orb(o,'pod'+i,dark,[0,0,0],.132,.098,.105)
   orb(cup,'bead'+i,opal,[.126,.019,.087],.107,.046,.048)
   for(let j=0;j<4;j++)orb(cup,'grain'+i+'x'+j,apricot,foil.point(.5,.245+j*.056),.024-j*.002,.02-j*.002,.023-j*.002)
   const tip=f.piece(cup,'tip'+i,'fringe')
   tip.position.fromArray(foil.point(.5,1))
   for(let k=0;k<g.fringe.bladeCount;k++)line(tip,'hair'+i+'x'+k,k===1?rim:opal,.0038,v=>[g.fringe.length/.24*v*(.095+.091*sin(i+k)+.169*maturity),g.fringe.twist/.67*.036*v*(k-1)+.039*sin(v*PI),-.129*v*v],17)
   const turn=clock.layer({delay:times[i],inertia:.24,damping:.58,anticipation:.19,lead:.29})
   const echo=clock.layer({delay:times[i]+g.fringe.phase,inertia:.26,damping:.45,counter:turn,compensation:.45})
   key(cup,'quaternion',t=>q(.12*sin(i)+2.2*turn(t),-.42*turn(t),.08*cos(i)))
   key(tip,'quaternion',t=>q(0,.98*echo(t),.32*echo(t)))
 }
 for(const i of [0,1]){
   const o=f.piece(root,'bud'+i,'dormant')
   o.position.fromArray(axis(i))
   orb(o,'husk'+i,apricot,[0,0,.15],.119,.143,.22)
   for(let j=0;j<4;j++)line(o,'curl'+i+'x'+j,rim,.008,u=>[.123*cos(4*u+j*1.57),.15*sin(4*u+j*1.57),u*.35])
 }
 const beats=[[0,'低温面'],[.5,'热锋抵达'],[1.51,'相邻囊翻转'],[2.25+lag*15,'远端接力'],[5.4+lag*15,'散热完毕']]
 const event=i=>({a:'cup'+i,b:'root'+i,when:'above',metric:'angle',level:60})
 return {viewer:{inspections:[{part:'cup5',time:2.56,scale:3.5,direction:[.2,.3,1]}],compareInspections:[{part:'cup5',time:2.56,scale:3.5,direction:[.2,.3,1]}],title:'暮线盐帆 II',name:'BRINE  /  TERMINATOR',subtitle:'悬在昼夜之间的一圈共生体。没有头尾，每一片盐帆只知道邻居刚刚翻过了身。',focusId:'cup5',detailId:'bead5',detailScale:3.3,stage:'atelier',camera:[.32,.27,1],accent:'#874789',defaultClip:'Relay',peakSec:2.56,beats,actions:[{id:'gust',clip:'Relay',label:g.reverse?'反向送入热锋':'送入热锋',startSec:0,feedback:g.reverse?'从末帆向第一片回传':'热锋从缺口一侧传入'}]},
 checks:[{part:'cup0',times:[0,2.35+times[0]],min:114},{part:'cup'+(n-1),times:[0,2.35+times[n-1]],min:114}],
 relations:{allClips:true,rules:[{id:'relay',kind:'sequence',clip:'Relay',events:(g.reverse?[n-1,Math.floor(n/2),0]:[0,Math.floor(n/2),n-1]).map(event)},
 {id:'sailLength',kind:'bounds',clip:'Relay',metric:'distance',a:'cup0',b:'tip0',min:span,max:1.38*span},
 {id:'lobe',kind:'travel',clip:'Relay',metric:'angle',a:'lobe5a',b:'cup5',min:28},
 {id:'elastic',kind:'travel',clip:'Relay',metric:'angle',a:'tip5',b:'cup5',min:30}]}}
}
