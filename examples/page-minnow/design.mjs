export async function build({T,root,add,mesh,mat,key,q,random}){
const {PI,sin,cos}=Math, tau=2*PI, v=(...p)=>new T.Vector3(...p)
const gold=mat(0xf9c670,.55,.32,0x291303),navy=mat(0x16284a,.15,.65),dark=mat(0x081932,.1,.4),paper=mat(0xffdfaf,.03,.7),trim=mat(0x428b91,.35,.45),spark=mat(0xffed9e,.19,.21,0xffa828),coral=mat(0xff7854,.24,.4,0x3b1003),mint=mat(0x68ebcf,.32,.28,0x05312a)
const geo=new T.SphereGeometry(1,24,16)
const place=(o,x,y,z)=>{o.position.set(x,y,z);return o}
function dot(p,id,x,y,z,a,b,c,m){const o=place(mesh(p,id,geo,m),x,y,z);o.scale.set(a,b,c);return o}
function line(p,id,pts,r,m,closed=false){const curve=new T.CatmullRomCurve3(pts.map(a=>v(...a)),closed);return mesh(p,id,new T.TubeGeometry(curve,Math.max(30,pts.length*3),r,6,closed),m)}
function plate(p,id,xy,z,d,m,b=.007){
 const shape=new T.Shape(xy.map(a=>new T.Vector2(...a)));shape.closePath()
 return place(mesh(p,id,new T.ExtrudeGeometry(shape,{depth:d,bevelThickness:b,bevelSize:b,bevelSegments:3,steps:1}),m),0,0,z)}
function rect(id,x,y,w,h,z,d,m,r=.04){
 const xy=[];for(let k=0;k<4;k++)for(let j=0;j<=5;j++){let a=(k+j/5)*PI/2;xy.push([x+(w/2-r)*[1,-1,-1,1][k]+r*cos(a),y+(h/2-r)*[1,1,-1,-1][k]+r*sin(a)])}
 return plate(root,id,xy,z,d,m)}
function star(p,id,x,y,z,r,m){let pts=[];for(let j=0;j<8;j++){const a=j*PI/4,s=j%2?.32:1;pts.push([r*s*cos(a)*.8,r*s*sin(a)])}return place(plate(p,id,pts,-.009,.018,m,.003),x,y,z)}
// A midnight field guide with two leaves of space around the ribbon.
for(let s of [-1,1]) {
 rect('cover'+(s>0?'F':'B'),-.94,0,2.23,2.99,s*.263-.032,.064,navy,.09)
 for(let i=0;i<6;i++) rect('leaf'+(s>0?'F':'B')+i,-.93,0,2.073+random()*.025,2.81+random()*.018,s*(.126+i*.018)-.007,.014,i%3?paper:mat(0xd2b180,0,.8),.025)
}
dot(root,'spine',-1.994,0,0,.147,1.49,.297,dark)
rect('binding',-1.935,0,.23,2.92,.291,.026,trim)
for(const y of [-1.31,-1.23,1.23,1.31]) rect('band'+Math.round(y*100),-1.928,y,.26,.026,.32,.012,gold,.01)
for(let i=0;i<2;i++){
 const a=1.68-i*.05,b=.032-i*.05,h=1.35-i*.052
 for(const [j,x] of [-a,b].entries())rect('v'+i+j,x,0,.009,h*2,.304,.003,i?trim:gold,.003)
 for(const [j,y] of [-h,h].entries())rect('h'+i+j,(b-a)/2,y,a+b,.009,.304,.003,i?trim:gold,.003)
}
const cx=-.823,cy=.13,ring=(id,r,m,tilt=1)=>line(root,id,Array.from({length:64},(_,j)=>[cx+r*cos(j*tau/64)*tilt,cy+r*sin(j*tau/64),.32]),.009,m,true)
ring('orbit',.607,gold);ring('orbitSmall',.55,trim);ring('longitude',.55,trim,.49)
for(let i=0;i<16;i++){let a=i*PI/8;dot(root,'mark'+i,cx+.607*cos(a),cy+.607*sin(a),.336,.016,.016,.012,gold)}
star(root,'compass',cx,cy,.348,.393,gold);star(root,'compassCore',cx,cy,.376,.15,mint)
for(let i=0;i<26;i++){let x=cx+(random()-.5)*1.35,y=(random()-.5)*2.35;if(Math.hypot(x-cx,y-cy)<.7)continue;star(root,'fleck'+i,x,y,.326,.019+.038*random(),gold)}
for(let i=0;i<3;i++)rect('bookLine'+i,cx,-.77-.09*i,[.81,.58,.31][i],.014,.325,.008,gold,.005)
const fish=add(root,'silkFish')
const ease=(t,a,b)=>{let x=Math.max(0,Math.min(1,(t-a)/(b-a)));return x*x*(3-2*x)}
const dart=t=>.18*ease(t,.6,1.75)-.1*ease(t,1.75,2.28)+.92*ease(t,2.28,3.35)-ease(t,4.15,6.35)
const bite=t=>ease(t,2.72,3.3)-ease(t,3.48,3.84)
const swim=t=>sin(t*tau/7)
key(fish,'position',t=>[.915+1.235*dart(t),.02+.28*dart(t)+.067*swim(t),0])
key(fish,'quaternion',t=>q(0,0,.048*swim(t)+.145*dart(t)-.08*bite(t)))
const ribbon=plate(fish,'bookmark',[[-.86,.122],[-2.55,.122],[-2.41,0],[-2.55,-.122],[-.86,-.122]],-.021,.042,coral)
for(let s of [-1,1])line(fish,'selvage'+s,[[-2.49,s*.097,.031],[-1.7,s*.097,.031],[-.95,s*.097,.031]],.009,gold)
const fin=add(fish,'caudal');fin.position.x=-1.16
for(let s of [-1,1]){
 const lobe=plate(fin,'tail'+s,[[0,0],[-.17,s*.23],[-.39,s*.331],[-.64,s*.328],[-.45,s*.129],[-.17,0]],.033,.017,mint)
 key(lobe,'quaternion',t=>q(0,0,s*(.092*sin(t*tau*3/7)-.21*dart(t))))
}
const body=dot(fish,'flank',-.609,0,0,.65,.348,.105,mint)
const color=[],a=body.geometry.clone();body.geometry=a
for(let i=0;i<a.attributes.position.count;i++){const y=a.attributes.position.getY(i);let c=new T.Color(0xffedb2).lerp(new T.Color(0x27b2b5),Math.min(1,.86*(1+y))).lerp(new T.Color(0x09416b),Math.max(0,y));color.push(...c.toArray())}
a.setAttribute('color',new T.Float32BufferAttribute(color,3));body.material=mat(0xffffff,.28,.3);body.material.vertexColors=true
for(let s of [-1,1]){
 dot(fish,'iris'+s,-.245,.071,s*.089,.098,.098,.02,gold)
 const eye=dot(fish,'eye'+s,-.23,.071,s*.107,.069,.074,.019,dark)
 key(eye,'scale',t=>[.069,.074-.066*(ease(t,3.52,3.71)-ease(t,3.71,3.95)),.019])
 dot(fish,'catchlight'+s,-.212,.098,s*.125,.019,.019,.008,paper)
 line(fish,'gill'+s,[[-.425,.175,s*.084],[-.478,.024,s*.106],[-.425,-.143,s*.096]],.014,gold)
 const wing=place(plate(fish,'wing'+s,[[0,0],[-.11,-.14],[-.34,-.225],[-.26,-.034],[-.08,.056]],-.008,.016,coral),-.61,-.034,s*.117)
 key(wing,'quaternion',t=>q(.21*s*sin(t*tau*4/7),0,.24*sin(t*tau*3/7)+.32*dart(t)))
}
plate(fish,'dorsal',[[-.4,.293],[-.62,.46],[-.88,.516],[-1.02,.49],[-.918,.24]],-.014,.028,coral)
for(let i=0;i<6;i++)dot(fish,'scales'+i,-.57-.092*i,.145+.038*sin(i),.097-i*.006,.028,.019,.009,gold)
const mouth=place(add(fish,'jaw'),-.133,-.046,0)
dot(mouth,'lowerLip',.078,-.011,0,.123,.045,.052,coral)
key(mouth,'quaternion',t=>q(0,0,-.83*bite(t)))
const food=star(root,'stolenLight',0,0,0,.217,spark)
const foodPos=t=>{const k=ease(t,2.92,3.62);return [2.591+.08*swim(t)-.512*k+.512*ease(t,4.3,6),.61+.14*cos(t*tau/7)-.205*k+.205*ease(t,4.3,6),.018]}
key(food,'position',foodPos)
const light=add(root,'lightTrail')
key(light,'position',t=>{
 const pos=foodPos(t), w=ease(t,3.42,3.98)-ease(t,5.42,6.22)
 const target=[.915+1.235*dart(t)-.65,-.08+.205*dart(t)+.067*swim(t),-.39]
 return pos.map((p,i)=>p*(1-w)+target[i]*w)
})
key(food,'quaternion',t=>q(0,0,.3*sin(t*tau*2/7)))
key(food,'scale',t=>Array(3).fill(1-.999*ease(t,3.21,3.65)+.999*ease(t,5.47,6.68)))
const glow=star(fish,'belly',0,0,0,.146,spark)
key(glow,'position',t=>[-.05-.48*ease(t,3.46,4.19)+.48*ease(t,6.1,6.9),-.099,.139])
key(glow,'scale',t=>Array(3).fill(.001+1.08*ease(t,3.46,3.93)-1.08*ease(t,4.45,6.02)))
return {viewer:{title:'偷星签',name:'Page Minnow',subtitle:'白天替你记页，夜里偷吃星光。',stage:'eclipse',camera:[.28,.15,1],accent:'#ffd48e',focusId:'lightTrail',defaultClip:'Poach_a_star',peakSec:3.5,beats:[[0,'躲在书里'],[.76,'瞄见一颗星'],[2.31,'悄悄探头'],[3.47,'啊呜！'],[4.15,'肚子亮了'],[5.33,'溜回书页']],actions:[{id:'feed',clip:'Poach_a_star',label:'投喂一颗星',feedback:'嘘，它发现了。',startSec:1.69,effect:'pulse'}]},checks:[{part:'silkFish',path:'position',axis:0,times:[0,3.5],min:1.15},{part:'jaw',times:[0,3.4],min:37},{part:'stolenLight',path:'scale',axis:0,sign:-1,times:[0,3.8],min:.94},{part:'belly',path:'scale',axis:0,times:[0,4.1],min:1}]}
}



