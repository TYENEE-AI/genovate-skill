export function build(c){
 const {T,fab:f,key,q,mesh,root}=c,{sin,cos,PI}=Math
 const chalk=c.finish('Paper',{kind:'brushed',base:[.858,.73,.525],accent:[1,.88,.74],frequency:28})
 const jade=c.mat(0x125f62,.19,.34),brick=c.mat(0xbb4d29,.18,.43),night=c.mat(0x192e40,.35,.31)
 const brass=c.mat(0xd6a654,.69,.25),lamp=c.mat(0xffc65a,.21,.22,0xe57514)
 const box=(p,id,w,h,d,m,x,y,z,r=.008)=>f.block(p,id,[w,h,d],r,m,[x,y,z])
 const wire=(p,id,m,r,fn,n=28)=>mesh(p,id,c.sweep(n,8,fn,(_,a)=>[r*cos(a),r*sin(a)]),m)
 const arc=(p,id,m,x,y,z,r,h,w)=>{
   for(const s of [-1,1])box(p,id+(s<0?'L':'R'),w,h,w,m,x+r*s,y+h/2,z)
   wire(p,id+'Arch',m,w*.545,v=>[x+r*cos(PI*v),y+h+r*sin(PI*v),z])
 }
 const score=c.score(8,[[0,0],[.62,0],[2.75,1],[4.12,1],[6.64,0],[8,0]])
 const block=f.piece(root,'book','binding')
 box(block,'spine',.26,.23,1.76,night,0,-.735,0,.07)
 for(const s of [-1,1]){
   const side=s<0?'west':'east',page=f.piece(block,side,'folio')
   page.position.set(s*.064,-.75,0)
   box(page,side+'Cover',1.611,.082,1.78,jade,s*.796,-.04,0,.032)
   for(let j=0;j<5;j++)box(page,side+'Sheet'+j,1.52-j*.009,.031,1.685-j*.006,j===1?brass:chalk,s*.77,.017+j*.032,0,.011)
   for(let j=0;j<9;j++)box(page,side+'Line'+j,.333+.17*sin(j),.006,.012,brass,s*(.47+.098*sin(j)),.165,.24+j*.063,.002)
   for(let j=0;j<6;j++){
     const tag=side+j,x=s*(.159+.238*j),o=f.piece(root,tag,'landing')
     const flip=score.layer({delay:(5-j)*.137+(s>0?.126:0),inertia:.182,anticipation:.19})
     const tilt=t=>-s*1.16*flip(t)
     key(o,'position',t=>[x,-.535+(5-j)*.071+(.38+.79*cos(j*PI/11))*flip(t),.04+.045*j])
     key(o,'quaternion',t=>q(0,0,tilt(t)))
     box(o,tag+'Deck',.235,.068,.61,j%2?jade:brick,0,0,0,.012)
     box(o,tag+'Stone',.224,.027,.606,chalk,0,.043,0,.008)
     for(let k=0;k<4;k++)box(o,tag+'Slat'+k,.044,.047,.602,brass,-.084+.056*k,-.047,0,.006)
     const gate=f.piece(o,tag+'Gate','portal')
     gate.position.set(0,.052,-.206)
     key(gate,'quaternion',t=>q(0,0,-tilt(t)))
     box(gate,tag+'Lintel',.213,.038,.067,brass,0,0,0)
     arc(gate,tag+'Portal',j%2?brick:jade,0,0,0,.086,.21+.064*cos(j*1.8),.029)
     const h=.296+.064*cos(j*1.8)
     box(gate,tag+'Pin',.041,.054,.049,brass,0,h,0)
     wire(gate,tag+'Thread',brass,.005,u=>[0,h-.077*u,.012],6)
     const light=mesh(gate,tag+'Drop',new T.OctahedronGeometry(.033),lamp)
     light.position.set(0,h-.089,.012);light.scale.y=1.36
   }
   for(let j=0;j<3;j++){
     const id=side+'Tower'+j,o=f.piece(root,id,'house')
     o.position.set(s*(.66+j*.349),-.58,-.524)
     const h=.798-.17*j
     box(o,id+'Wall',.29,h,.307,chalk,0,h/2,0,.019)
     for(let k=0;k<2;k++){
       box(o,id+'Pool'+k,.068,h*.6,.021,night,k*.123-.062,h*.52,.155,.01)
       box(o,id+'Glass'+k,.034,h*.39,.026,lamp,k*.123-.062,h*.51,.16,.009)
     }
     box(o,id+'Roof',.349,.054,.356,jade,0,h,0,.016)
     const roof=mesh(o,id+'Dome',new T.SphereGeometry(.143,28,16,0,2*PI,0,PI/2),j%2?brass:brick)
     roof.position.y=h+.025
     arc(o,id+'Bell',brass,0,h+.13,0,.034,.091,.018)
   }
 }
 for(let j=0;j<28;j++){
   const id='rain'+j,o=f.piece(root,id,'reverseRain')
   const x=1.28*sin(j*53),z=.44+.27*cos(j*13)
   const b=mesh(o,id+'Drop',new T.OctahedronGeometry(.024+j%3*.004),j%4?lamp:jade)
   b.scale.y=1.8
   const lift=score.layer({delay:.16+(j%7)*.09,inertia:.19,damping:.59})
   key(o,'position',t=>[x*(1-.37*lift(t)),-.535+(1.44+.36*sin(j*7))*lift(t),z-.109*lift(t)])
 }
 const beats=[[0,'书页摊开'],[.58,'街尾先上升'],[1.6,'重力翻面'],[3.62,'雨滴抵达高处'],[5.19,'巷道复落'],[7.5,'合拢']]
 const watch=['west','east'].flatMap(s=>Array.from({length:6},(_,j)=>({id:s+j+'Up',kind:'bounds',metric:'angle',a:s+j+'Gate',b:'body',clip:'*',max:.04})))
 return {viewer:{title:'倒雨巷',name:'ELSEWHERE  /  FOLIO',subtitle:'翻动一页，街道从两端升空。每扇门仍认得自己的上方，雨滴却落回天上。',focusId:'west0',detailId:'east2Gate',detailScale:3.6,stage:'atelier',camera:[.48,.57,1],art:{scale:1.13},accent:'#a3442c',defaultClip:'Return',peakSec:3.78,beats,actions:[{id:'rain',clip:'Return',label:'翻转重力',startSec:0,feedback:'街尾先离开纸面'}]},
 checks:[{part:'west0',times:[0,3.8],min:61},{part:'rain0',path:'position',axis:1,times:[0,3.8],min:1.39}],
 relations:{allClips:true,rules:[...watch,{id:'fromEdges',kind:'sequence',clip:'Return',events:['west5','west0'].map(a=>({metric:'angle',a,b:'body',when:'above',level:33}))},{id:'upwardRain',kind:'travel',metric:'axis',axis:1,a:'rain0',clip:'Return',min:1.39}]}}
}
