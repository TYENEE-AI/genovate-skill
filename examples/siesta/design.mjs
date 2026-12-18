export function build(c){
 const {T,root,mesh,add,key,mat,q,genome:g}=c,{sin,cos,PI}=Math
 const fine=g.detail&&!c.proxy,w=g.width
 const ink=mat(0x142f36,.28,.4),leather=mat(0x9d4021,.13,.56),brass=mat(0xe5aa53,.63,.27),cream=mat(0xffe2a6,.15,.42)
 const cloth=(name,base)=>c.surface(name,(u,v)=>{
   const a=sin(u*273)*cos(v*382),b=sin(64*u+5*sin(11*v))
   return [...base.map(x=>x+.028*a+.03*b),.03*a+.04*b,.71-.1*a,.03,1]
 },{size:256,fallback:name==='Saffron'?0xe99221:0x276060})
 const twill=cloth('Cypress',[.085,.36,.36]),ochre=cloth('Saffron',[.93,.48,.105])
 const at=(o,...p)=>{o.position.fromArray(p);return o}
 const tube=(o,id,p,r,m)=>mesh(o,id,c.rail(p,r,c.proxy?12:36,7),m)
 const pillow=(o,id,m,size,...p)=>{const a=at(mesh(o,id,new T.SphereGeometry(1,32,18),m),...p);a.scale.fromArray(size);return a}
 const power=x=>Math.sign(x)*Math.abs(x)**.45
 const breathe=c.phrase([0,0],[.44,0],[2.5,1],[3.96,1],[6.84,0],[8,0])
 const nod=c.phrase([0,0],[.44+g.wait,0],[2.54+g.wait*.63,1],[4.32,1],[7.56,0],[8,0])
 const hard=c.phrase([0,0],[1.19,0],[3.33,1],[4.26,1],[7.2,0],[8,0])
 const pocket=(u,v,f)=>{
   const a=u*2*PI,h=(v-.5)*PI,r=Math.max(0,cos(h))**.42
   const fold=.022*sin(a*8+2*v)*sin(PI*v)*(1-f)+.009*sin(34*v+2*cos(3*a))
   return [w*power(sin(a))*r*(.93+.067*f+fold),1.26*power(sin(h))-.13,(.5+.23*f+fold)*power(cos(a))*r+.11*f]
 }
 const skin=mesh(root,'bellows',c.sheet(c.proxy?32:80,c.proxy?18:44,(u,v)=>pocket(u,v,0)),twill)
 c.flex(skin,[(x,y,z,u,v)=>pocket(u,v,1)],t=>[breathe(t)])
 const hood=at(add(root,'hood'),0,1.12,-.44)
 key(hood,'quaternion',t=>q(-g.tilt*nod(t),0,0))
 // A pleated gusset bridges the fixed shoulder and the rising lid.
 const throat=(u,v,k)=>{
   const a=2*PI*u,b=-k,x=w*.87*power(sin(a)),z=.53+.41*power(cos(a))
   const y=.18+.043*cos(a),ruff=.031*sin(PI*v*8)*sin(PI*v)
   return [x*(1+ruff),.87*(1-v)+v*(1.12+y*cos(b)-z*sin(b)),.389*power(cos(a))*(1-v)+v*(-.44+y*sin(b)+z*cos(b))+ruff*cos(a)]
 }
 const collar=mesh(root,'collar',c.sheet(52,22,(u,v)=>throat(u,v,0)),ink)
 const curve=(u,v,k)=>{
   const a=throat(u,v,k)
   if(k===1)return a
   // Cubic Hermite controls for a one-radian rotation, independent of amplitude.
   const base=k===0?0:1,b=throat(u,v,base),h=throat(u,v,base+(k===0?.0001:-.0001))
   return b.map((x,i)=>x+(h[i]-x)/.0003)
 }
 c.flex(collar,[0,.5,1].map(k=>(x,y,z,u,v)=>curve(u,v,k)),t=>{
   const u=g.tilt*nod(t);return [3*u*(1-u)**2,3*u*u*(1-u),u**3]
 })
 for(const s of [-1,1]){
   const id=s===1?'Left':'Right'
   const strap=(u,v)=>[s*(.51+.084*u),-.09+1.096*v,.511+.036*sin(PI*v)-.14*v**5]
   const trim=mesh(root,'loop'+id,c.sheet(3,32,strap),leather)
   c.flex(trim,[(x,y,z,u,v)=>[x,y,z+.319*(1-.33*v**4)]],t=>[breathe(t)])
 }
 const sail=(u,v)=>[(u-.5)*2*w*(1.04-.11*v*v),.16+.14*sin(PI*v)-.56*v**4+.085*cos((u-.5)*PI),1.22*sin(1.64*v)]
 mesh(hood,'flap',c.sheet(42,26,sail),ochre)
 tube(hood,'hem',u=>sail(u,1),.029,leather)
 for(const s of [-1,1]){
   const id=s===1?'R':'L'
   tube(hood,'binding'+id,v=>sail((s+1)/2,v),.026,leather)
   const side=at(add(root,'gusset'+id),s*(w*.97),-.59,0)
   pillow(side,'pouch'+id,ochre,[g.chin,.51,.396],0,0,0)
   for(const j of [-1,1])tube(side,'lace'+id+(j+1),t=>[s*g.chin*1.008*sin(PI*t),j*.19+.058*sin(t*PI),.38*cos(PI*t)],.023,ink)
   const strap=(u,v,f)=>[s*(.48+.19*sin(PI*v))+.238*(u-.5),.96-2.03*v,-.44-(.67-.38*f)*sin(PI*v)]
   const belt=mesh(root,'strap'+id,c.sheet(6,32,(u,v)=>strap(u,v,0)),leather)
   c.flex(belt,[(x,y,z,u,v)=>strap(u,v,1)],t=>[hard(t)])
   for(let i=0;i<2;i++){
     const edge=mesh(root,'piping'+id+i,c.sheet(2,32,(u,v)=>strap(.97*i+u*.03,v,0)),cream)
     c.flex(edge,[(x,y,z,u,v)=>strap(.97*i+u*.03,v,1)],t=>[hard(t)])
   }
   const brow=add(hood,'brow'+id)
   tube(brow,'eye'+id,t=>[s*w*(.19+.47*t),-.082-.072*sin(t*PI),1.25],.027,ink)
   for(let j=0;j<3;j++)tube(brow,'tack'+id+j,t=>[s*w*(.56+.055*j+t*.045),-.141+.051*j-.057*t,1.253],.011,ink)
 }
 tube(root,'handle',u=>[.36*cos(PI*u),1.08+.49*sin(PI*u),-.445],.054,leather)
 const roll=at(add(hood,'roll'),0,.16,.156)
 const puff=mesh(roll,'bolster',new T.CylinderGeometry(g.crown,g.crown,2.09*w,40),ochre);puff.rotation.z=PI/2
 key(roll,'quaternion',t=>q(-1.76*nod(t),0,0))
 for(const s of [-1,1]){
   tube(roll,'coil'+(s+1),t=>[s*w*1.05,g.crown*t*sin(14*t),g.crown*t*cos(14*t)],.017,cream)
   const ring=at(mesh(roll,'band'+(s+1),new T.TorusGeometry(g.crown,.031,8,44),leather),s*w*.69,0,0);ring.rotation.y=PI/2
 }
 const pouch=add(root,'front')
 key(pouch,'position',t=>[0,-.47,.474+.337*breathe(t)])
 pillow(pouch,'frontPocket',ochre,[w*.84,.558,.208],0,0,0)
 tube(pouch,'zip',u=>[w*.78*cos(PI*u),.422*sin(PI*u),.136],.019,ink)
 if(fine)for(let i=0;i<35;i++){
   const a=(i+.5)*PI/35
   at(mesh(pouch,'tooth'+i,new T.BoxGeometry(.025,.043,.02),brass),w*.78*cos(a),.422*sin(a),.149).rotation.z=PI/2-a
 }
 const buckle=at(mesh(pouch,'latch',new T.BoxGeometry(.318,.231,.11),ink),0,.042,.217)
 at(mesh(pouch,'pin',new T.BoxGeometry(.185,.075,.075),brass),0,.042,.221)
 at(mesh(pouch,'badge',new T.BoxGeometry(.222,.12,.028),brass),0,.042,.276)
 const tab=at(mesh(hood,'pull',new T.BoxGeometry(.137,.41,.052),leather),0,-.426,1.232)
 at(mesh(hood,'stud',new T.SphereGeometry(.042,18,12),brass),0,-.516,1.257)
 const beats=[[0,'缝隙里有风'],[.44,'装入一个梦'],[.44+g.wait,'翻盖让位'],[3.85,'肩带绷紧'],[4.32,'慢慢打盹']]
 return {viewer:{title:'小憩',name:'SIESTA  /  09',subtitle:'装进一场梦。包腹慢慢鼓起来，卷沿掀起，肩带从背后轻轻收紧。',camera:[.58,.25,1],stage:'atelier',accent:'#a0421c',detailId:'roll',detailScale:2.6,focusId:'latch',defaultClip:'Load',peakSec:3.85,beats,
 lab:{markers:[{part:'pull',label:'翻盖拉片'},{part:'pin',label:'扣内铜芯'},{part:'strapR',label:'肩带挂点',at:[.48,.96,-.44]}],shells:['collar','flap','bellows','badge','frontPocket'],section:['latch']},
 actions:[{id:'wake',label:'装入一个梦',clip:'Load',feedback:'包腹先鼓起',startSec:0,peakSec:3.85,control:{label:'模拟装载',input:[[0,0],[1,3.96],[0,8]]}}]},
 checks:[{part:'hood',times:[0,3.85],min:13},{part:'front',path:'position',axis:2,times:[0,3.85],min:.3}],
 relations:{allClips:true,hz:48,rules:[{kind:'travel',id:'lift',metric:'axis',a:'pull',axis:1,min:.26,clip:'Load'},{kind:'bounds',id:'clasp',metric:'gap',a:'pull',b:'latch',closed:true,clearanceOnly:true,min:.035,clip:'Load'}]}}
}
