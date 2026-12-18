export function build(c){
 const {T,fab:f,key,q,mesh,root}=c,{PI,sin,cos}=Math
 const p=c.art('basalt'),{joint:J,alloy:A,trim:G,signal:S}=p
 const foil=c.finish('GoldFilm',{kind:'brushed',base:[.855,.492,.13],accent:[1,.866,.421],frequency:49,size:256})
 const film=c.finish('Cell',{kind:'brushed',base:[.037,.092,.22],accent:[.19,.47,.74],frequency:26})
 const white=c.mat(0xe9e0cf,.36,.28),shine=c.mat(0x48cfff,.26,.17,0x177fc0)
 const tube=(o,id,m,r,fn,n=50)=>mesh(o,id,c.sweep(n,8,fn,(_,a)=>[r*cos(a),r*sin(a)]),m)
 const ring=(o,id,m,r,t,z=0)=>{const a=mesh(o,id,new T.TorusGeometry(r,t,10,96),m);a.position.z=z;return a}
 const rotor=f.piece(root,'rotor','station')
 const core=f.piece(rotor,'core','stabilizer')
 const clock=c.score(8,[[0,0],[.6,0],[2.54,1],[4.38,1],[6.39,0],[8,0]])
 const turn=clock.layer({gain:1.35,inertia:.31,damping:.64})
 const steady=clock.layer({gain:0,counter:turn})
 key(rotor,'quaternion',t=>q(0,0,turn(t)))
 key(core,'quaternion',t=>q(0,0,steady(t)))
 for(const [j,r] of [.43,.392,.343,.315,.24,.189,.164,.135].entries()){
   f.drum(core,'iris'+j,r,j===0?.56:.073,[J,white,G,J,A,J,S,shine][j],j===0?-.12:.142+j*.048,48)
   ring(core,'edge'+j,j%2?G:A,r,.008,j===0?.121:.18+j*.048)
 }
 for(let j=0;j<12;j++){
   const u=j*PI/6,o=f.piece(core,'rib'+j,'radiator')
   o.rotation.z=u
   f.block(o,'tile'+j,[.122,.179,.448],.018,j%3===0?G:white,[.441,0,-.13])
   for(let k=0;k<3;k++)f.block(o,'vent'+j+'x'+k,[.013,.141,.019],.004,J,[.5,0,-.239+.064*k])
 }
 const lens=mesh(core,'objective',new T.SphereGeometry(1,36,18),shine)
 lens.scale.set(.13,.13,.077);lens.position.z=.51
 const frame=f.piece(rotor,'frame','occulter')
 ring(frame,'mount',A,.615,.032,.19)
 for(let j=0;j<12;j++){
   const base=f.piece(frame,'pivot'+j,'carrier')
   base.rotation.z=2*PI*j/12
   f.block(base,'clamp'+j,[.21,.072,.079],.016,J,[.547,0,.162])
   const o=f.piece(base,'fan'+j,'goldShade')
   o.position.set(.616,0,.201)
   const edge=(s,v)=>[.958*v,s*(.14+.225*v)+.109*v*v,.015*sin(PI*v)]
   const sail=c.sail({left:v=>edge(-1,v),right:v=>edge(1,v),bow:v=>.06*sin(v*PI),pleats:9,ripple:v=>.013*sin(v*PI),rows:28,cols:48})
   mesh(o,'screen'+j,sail.geometry,foil)
   for(let k=0;k<4;k++)tube(o,'fold'+j+'x'+k,k===0||k===3?A:G,k===0||k===3?.009:.005,v=>sail.point(k/3,v),18)
   for(let k=1;k<6;k++)tube(o,'grid'+j+'x'+k,G,.003,u=>sail.point(u,k/6),20)
   const close=clock.layer({delay:.025*j,inertia:.14,anticipation:.12})
   // Tuck the far edge into fine pleats as the radius of the aperture shrinks.
   for(const panel of o.children)c.flex(panel,[(x,y,z)=>{
     const v=Math.min(1,Math.max(0,x/.958))
     return [x,(y-.109*v*v)*(.147*(1-v)+.009)/(.14+.225*v),z*(1-.66*v)]
   }],t=>[Math.max(0,Math.min(1,close(t)))])
   key(o,'quaternion',t=>q(-.13+.105*close(t),-.12-2.188*close(t),0))
 }
 for(let j=0;j<3;j++){
   const arm=f.piece(rotor,'arc'+j,'collector')
   arm.rotation.z=j*2*PI/3
   const o=f.piece(arm,'probe'+j,'darkSensor')
   o.position.z=-.325
   const span=1.81+j*.068
   for(let k=0;k<2;k++)tube(o,'beam'+j+'x'+k,k?A:J,.031,v=>[.38+v*(span-.38),k*.096+.26*sin(PI*v),-.19*sin(PI*v)],40)
   const blade=(v,s)=>{const a=1.29*v-.2,r=span+s*(.039+.105*sin(v*PI));return [r*cos(a),r*sin(a),-.25*v]}
   mesh(o,'receiver'+j,c.sail({left:v=>blade(v,-1),right:v=>blade(v,1),bow:v=>.021*sin(PI*v)}).geometry,film)
   for(let k=0;k<2;k++)tube(o,'track'+j+'x'+k,k?white:G,.023,v=>blade(v,k*2-1))
   for(let k=0;k<=19;k++)tube(o,'pad'+j+'x'+k,k%4?A:S,.009,u=>blade(k/19,u*2-1),4)
   const aim=clock.layer({delay:.72+.12*j,inertia:.275,damping:.52})
   key(o,'quaternion',t=>q(0,.18*aim(t),-.75*aim(t)))
 }
 const beats=[[0,'展开取光'],[.55,'折起遮光帆'],[1.36,'探针转向'],[2.97,'核心稳像'],[4.6,'复明'],[7.3,'归位']]
 return {viewer:{title:'借日蚀',name:'UMBRA  /  CORONA',subtitle:'它给自己造一次短暂的日食。金箔挡住耀光，外圈的三段弧在暗处寻找微弱信号。',focusId:'core',detailId:'pivot1',detailScale:3.2,stage:'atelier',camera:[.46,.41,1],accent:'#b27523',defaultClip:'Occult',peakSec:3.32,beats,actions:[{id:'shade',label:'制造日食',clip:'Occult',startSec:0,feedback:'遮光帆折起，探针转向'}]},
 checks:[{part:'fan0',times:[0,3.28],min:115},{part:'core',times:[0,3],min:73}],
 relations:{allClips:true,rules:[{id:'fixed',kind:'bounds',clip:'Occult',metric:'angle',a:'core',b:'body',max:.05},{id:'order',kind:'sequence',clip:'Occult',events:[{metric:'angle',a:'fan0',b:'pivot0',level:45,when:'above'},{metric:'angle',a:'probe0',b:'arc0',level:22,when:'above',minDelay:.45}]},{id:'focus',kind:'reach',metric:'axis',axis:2,a:{part:'screen0',vertex:1396},clip:'Occult',min:.84},{id:'hinge',kind:'bounds',metric:'distance',clip:'*',a:'fan0',b:{part:'pivot0',at:[.616,0,.201]},max:.001}]}}
}
