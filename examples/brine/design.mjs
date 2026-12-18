export function build(c){
 const {T,root,fab:f,key,q,mesh,environment:{span,lag}}=c,{PI,sin,cos}=Math
 const violet=c.finish('Salt',{base:[.175,.047,.295],accent:[.82,.5,.8],frequency:6})
 const apricot=c.finish('Saffron',{kind:'vein',base:[.91,.362,.13],accent:[.97,.78,.42],frequency:11})
 const opal=c.mat(0x79e4d0,.23,.19,0x15675c),rim=c.mat(0xe5bc92,.55,.31),dark=c.mat(0x321947,.24,.33)
 const line=(o,id,m,r,fn,n=36)=>mesh(o,id,c.sweep(n,8,fn,(_,a)=>[r*cos(a),r*sin(a)]),m)
 const orb=(o,id,m,xyz,w,h,d)=>{const b=mesh(o,id,new T.SphereGeometry(1,22,14),m);b.position.fromArray(xyz);b.scale.set(w,h,d);return b}
 const axis=u=>{const a=-.27+u*5.61,R=.81+.17*u+.055*sin(3*a);return [R*cos(a),R*sin(a),.125*sin(a*3)+.44*(u-.5)]}
 for(let j=0;j<5;j++)line(root,'cord'+j,j===2?rim:dark,j===2?.07:.033,u=>{
   const [x,y,z]=axis(u),a=u*36+j*PI*.4
   return [x+.078*cos(a),y+.078*sin(a),z+.088*cos(a+.63)]
 },140)
 const clock=c.score(9,[[0,0],[.5,0],[1.92,1],[3.17,.98],[4.76,0],[9,0]])
 for(let i=0;i<16;i++){
   const u=i/15,a=-.27+5.61*u,o=f.piece(root,'root'+i,'node')
   o.position.fromArray(axis(u));o.rotation.z=a
   const cup=f.piece(o,'cup'+i,'osmoticSail')
   const l=span*(1+.18*sin(i*1.53)+.11*cos(2*a))
   const rail=(s,v)=>[l*v,s*(.012+.22*sin(PI*v)**.69)*(.69+.41*v)+.16*v*v,.086*sin(PI*v)+s*.135*v*v+.12*v*v]
   const foil=c.sail({left:v=>rail(-1,v),right:v=>rail(1,v),bow:v=>.117*sin(PI*v),twist:v=>.49*v,ripple:v=>.017*sin(PI*v),pleats:6})
   mesh(cup,'pan'+i,foil.geometry,i%5===0?apricot:violet)
   for(let j=0;j<=4;j++)line(cup,'stria'+i+'x'+j,j===2?opal:rim,j===2?.009:.004,v=>foil.point(j/4,v))
   orb(o,'pod'+i,dark,[0,0,0],.169,.126,.14)
   orb(cup,'bead'+i,opal,[.105,0,.14],.094,.087,.106)
   for(let j=0;j<5;j++)orb(cup,'grain'+i+'x'+j,apricot,foil.point(.5,.41+j*.11),.044-j*.006,.042-j*.004,.048-j*.006)
   const tip=f.piece(cup,'tip'+i,'fringe')
   tip.position.fromArray(foil.point(.5,1))
   for(let k=0;k<3;k++)line(tip,'hair'+i+'x'+k,k===1?rim:opal,.005,v=>[v*(.19+.055*sin(i+k)),.07*v*(k-1)+.04*sin(v*PI),.129*v*v],14)
   const turn=clock.layer({delay:i*lag,inertia:.24,damping:.58,anticipation:.19,lead:.29})
   const echo=clock.layer({delay:i*lag+.23,inertia:.26,damping:.45,counter:turn,compensation:.45})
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
 return {viewer:{title:'暮线盐帆',name:'BRINE  /  TERMINATOR',subtitle:'悬在昼夜之间的一圈共生体。没有头尾，每一片盐帆只知道邻居刚刚翻过了身。',focusId:'cup5',detailId:'bead5',detailScale:3.3,stage:'atelier',camera:[.32,.27,1],accent:'#874789',defaultClip:'Relay',peakSec:2.56,beats,actions:[{id:'gust',clip:'Relay',label:'送入热锋',startSec:0,feedback:'热锋从缺口一侧传入'}]},
 checks:[{part:'cup0',times:[0,2.35],min:114},{part:'cup15',times:[0,2.35+lag*15],min:114}],
 relations:{allClips:true,rules:[{id:'relay',kind:'sequence',clip:'Relay',events:[event(0),event(8),event(15)]},
 {id:'sailLength',kind:'bounds',clip:'Relay',metric:'distance',a:'cup0',b:'tip0',min:span,max:1.38*span},
 {id:'elastic',kind:'travel',clip:'Relay',metric:'angle',a:'tip5',b:'cup5',min:30}]}}
}
