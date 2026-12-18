export async function build(c){
 const {T,mesh,mat,add,root,key,q,fab:f,craft:d}=c
 const {PI,sin,cos,pow}=Math
 const g=c.genome,n=g.count,study=c.proxy
 const p=c.art('basalt'),alloy=p.alloy=mat(0x7796aa,.68,.25),gold=p.trim=mat(0xe4aa74,.72,.24),cold=p.joint=mat(0x193342,.52,.31)
 p.shell=mat(0x45677b,.38,.36)
 const paint=(u,v)=>{
  const x=u+.044*sin(11*v+3*u)+.006*sin(67*v+u*11)
  const vein=pow(.5+.5*cos(g.scale*71*x+4*sin(10*x)),9)
  const facet=.26*cos(13*x+v*4)+.1*cos(22*x-3*v)+.07*sin(4*v)
  const grain=.04*sin(380*x+sin(197*v))+.01*cos(222*v-47*x)
  const k=.34*vein+facet+grain+.45*c.pattern.sample(u,v)+.18*g.wave*c.pattern.field(2*u-1,2*v-1,g.wave)
  return [.47+.42*k,.76+.23*k,.87+.15*k,.14*vein+.12*facet+grain*.18,.32+.09*k,.16,.94]
 }
 const frost=c.surface('Glacier',paint,{size:256,relief:1.3,fallback:0x86c2d2})
 const inside=c.finish('BlueIce',{kind:'nacre',frequency:9,base:[.045,.24,.31],accent:[.35,.82,.84]})
 const edge=mat(0xceeef1,.27,.21,0x112e32),heat=mat(0xffd695,.27,.21,0xc36b29),white=mat(0xfffbdd,.1,.24,0xffcf6b),amber=mat(0xdc8846,.44,.22,0x743509)
 const at=(o,...xyz)=>{o.position.set(...xyz);return o}
 const wire=(o,id,fn,m,r)=>mesh(o,id,c.rail(fn,r,28,7),m)
 const stem=f.piece(root,'crown','hanger')
 stem.position.y=.93
 const band=(id,a,b,h,y,m,n=24)=>at(mesh(stem,id,new T.CylinderGeometry(a,b,h,n),m),0,y,0)
 band('cord',.018,.018,.62,.7,alloy,10)
 band('sleeve',.043,.056,.24,.401,cold)
 band('clasp',.062,.062,.04,.488,gold)
 band('neck',.07,.187,.187,.227,alloy,10)
 band('collar',.192,.222,.067,.138,gold,10)
 band('hub',.229,.251,.133,.051,cold,10)
 band('lowerRing',.22,.195,.054,-.04,alloy,10)
 band('arc',.171,.11,.073,-.097,heat,10)
 for(let j=0;j<10;j++){
  const o=add(stem,'flute'+j);o.rotation.y=j*PI/5
  wire(o,'inlay'+j,t=>[0,.143+t*.17,.187-.108*t],gold,.009)
 }
 function prism(o,id,r,len,m){
   const pts=[[.003,-.59],[.83,-.27],[1,.225],[.67,.36],[.003,.49]].map(([w,y])=>new T.Vector2(w*r,y*len))
   const g=new T.LatheGeometry(pts,6).toNonIndexed();g.computeVertexNormals()
   return mesh(o,id,g,m)
 }
 const heart=f.piece(root,'heart','levitating')
 prism(heart,'lumen',.135,1.04,white)
 for(let i=0;i<7;i++){
  const a=i*2*PI/7,b=add(heart,'bud'+i)
  b.rotation.y=a
  const j=at(prism(b,'shard'+i,.068+.021*cos(3*a),.56+.21*sin(a*2+.15),[amber,heat,white][i%3]),.145,.105*cos(a*2),0)
  j.rotation.z=.32+.22*sin(a)
 }
 const rise=c.phrase([0,0],[1.7,0],[3.95,1],[6.25,1],[7.86,0],[10,0])
 key(heart,'position',(t,u)=>[0,-.24-.56*rise(t)+.042*sin(4*PI*u)*rise(t),0])
 key(heart,'quaternion',(t,u)=>q(0,2*PI*u,0))
 key(heart,'scale',t=>{const a=.72+.51*rise(t);return [a,a,a]})
 const rules=[],checks=[],events=[]
 const wave=c.score(10,[[0,0],[.72,0],[2.87,1],[5.75,1],[8.15,0],[10,0]])
 const original=Array.from({length:n},(_,i)=>i*g.lag+(i===2?Math.min(.11,g.lag*.36):0))
 const starts=g.starts.length?g.starts:original
 for(let i=0;i<n;i++){
  const ring=add(stem,'radial'+i);ring.rotation.y=(-.3+i*2/n)*PI
  const a=at(f.piece(ring,'seat'+i,'stationary'),.285,0,0);a.rotation.z=-PI/2
  const flap=f.piece(a,'valve'+i,'ice')
  d.fork(a,flap,'hinge'+i,{r:.068,width:.2,side:1,palette:p})
  f.block(a,'guide'+i,[.115,.118,.125],.017,alloy,[-.082,-.05,0])
  f.block(flap,'tongue'+i,[.206,.065,.112],.018,cold,[.12,.008,0])
  const len=(2.62+.045*cos(2*PI*i/n))*g.span*(1+g.tilt*cos(i*2*PI/n)),rad=v=>g.curl*sin(PI*v)+.275*(1-v**1.8)+.225*sin(PI*v)**1.25+.062
  function ice(u,v,lift=0){
    const theta=(u-.5)*(1.191-.19*v**6)*g.width*5/n
    const r=rad(v)+.072*g.wave*sin(PI*v)*c.pattern.field(2*u-1,2*v-1,g.wave)+lift+.027*(1-Math.abs(2*u-1))*sin(PI*v)
    return [.13+len*v,r*cos(theta)-.285,r*sin(theta)]
  }
  const rows=study?10:32,cols=study?6:16
  const shell=d.plate((u,v)=>ice(u,v),{rows,cols,depth:(u,v)=>.033-.019*v,edge:.003})
  if(!study&&g.detail&&i===0){
    const target=d.front(shell,cols,rows)
    const source=d.relief((u,v)=>ice(u,v),(u,v)=>.004*sin(PI*v)*sin(PI*u)*pow(.5+.5*cos(122*g.scale*u+8*sin(v*12)+3*cos(49*v)),4),192,160)
    mesh(flap,'engraved',target,d.bakeDetail({target,source,group:'IceRelief',paint,cage:.024,size:512}))
  }
  mesh(flap,'outer'+i,shell,frost)
  if(!study){
  const lining=(u,v,lift=0)=>ice(.086+.828*u,.021+.903*v,-.049+.016*v+lift)
  mesh(flap,'inner'+i,d.plate((u,v)=>lining(u,v),{rows:26,cols:14,depth:.014,edge:.002}),inside)
  for(let side=0;side<2;side++){
    wire(flap,'rim'+i+side,t=>ice(side,t),edge,.009)
    wire(flap,'seam'+i+side,t=>lining(side,t,-.01),alloy,.012)
    wire(flap,'tracer'+i+side,t=>lining(.5+(.5-side)*(.18+.58*sin(PI*t)),.79*t,-.016),gold,.007)
  }
  wire(flap,'keel'+i,t=>ice(.5,t,.001),edge,.009)
  for(let k=0;k<3;k++)wire(flap,'bridge'+i+k,t=>lining(t,.066+.091*k+.046*sin(PI*t),-.016),k===0?gold:alloy,.012)
  at(add(flap,'section'+i),...ice(.5,.19))
  d.shade({frame:flap.name,targets:['inner'+i],reach:.061,rays:6,strength:.52})
  }
  const open=wave.layer({delay:starts[i],inertia:.105,damping:.86})
  const close=wave.layer({delay:g.returns?.[i]??original[i],inertia:.105,damping:.86})
  // Both poses are on the held plateau here. Inheriting the opening keeps the original return.
  const motion=t=>t<5.25?open(t):close(t)
  if(g.sound)key(ring,'quaternion',t=>q(0,(-.3+i*2/n)*PI+.115*sin(i*2*PI/n)*sin(PI*motion(t)),0))
  key(flap,'quaternion',t=>q(0,0,(i===2?1.615:1.19+.06*cos(i*PI*.8)+g.tilt*cos(i*2*PI/n))*motion(t)))
  if(g.fringe.bladeCount>1)c.craft.fan(flap,'tipFan'+i,ice(.5,.92),g.fringe,inside,t=>motion(Math.max(0,t-g.fringe.phase)))
  checks.push({part:flap.name,times:[0,4.95],min:g.tilt?50:60})
  events.push({metric:'angle',a:flap.name,b:a.name,when:'above',level:25,...(i?{minDelay:.025,maxDelay:.95}:{})})
 }
 rules.push({id:'cascade',clip:'*',kind:'sequence',events},{id:'float',clip:'*',kind:'travel',metric:'axis',axis:1,a:'heart',frame:'crown',min:.32})
 checks.push({part:'heart',path:'position',axis:1,sign:-1,times:[0,4.95],min:.3})
 const inspections=[{part:'valve0',time:4.95,scale:6,direction:[1,-.4,.3]},{part:'section0',time:4.95,scale:4.2,direction:[-.5,-1,.1]},{part:'section0',time:0,scale:4.2,direction:[.83,.1,1]},{part:'heart',time:5.2,scale:3,direction:[-.4,-.34,-1]}]
 const beats=[[0,'凝霜'],[.72,'第一道冰缝'],[1.95,g.sound?'循声张开':'逐片解冻'],[4.2,'晶簇悬明'],[5.85,'冷意回流'],[9.6,'重新封存']]
 return {checks,relations:{hz:60,allClips:true,rules},viewer:{title:'隙光',name:'RIFT  /  01',subtitle:g.sound?'一点回声落进冰里。冰壳转向声源，灯芯缓缓下沉。':'洞顶吹过一缕暖风。冰壳沿着铜环依次打开，把一簇光留在半空。',stage:'eclipse',accent:'#f4c283',glow:.28,camera:[.08,-.27,1],focusId:'heart',detailId:'section0',detailScale:3.45,art:{scale:1.1,mobileScale:1.01,exposure:.94},defaultClip:'Thaw',peakSec:4.95,studyTimes:[0,1.93,4.95,8.15],inspections,compareInspections:inspections,beats,actions:[{id:'thaw',clip:'Thaw',label:g.sound?'模拟回声':'送入暖风',feedback:n+' 道冰缝依次松开',startSec:.3,peakSec:4.95,beats}]}}
}
