// Task channels own movement. Only visible, detachable layers are assembly groups.
export function build(c){
 const {T,root,mat,mesh,add,genome:g}=c,{PI,sin,cos}=Math
 const inputs=[],mechanisms=[],groups=[],parts=[],edges=[],relays=[]
 const put=(o,id,geo,m,p=[0,0,0])=>{const n=mesh(o,id,geo,m);n.position.fromArray(p);return n}
 const blob=(o,id,m,p,s)=>put(o,id,new T.SphereGeometry(1,c.proxy?9:26,c.proxy?6:16).scale(...s),m,p)
 const tube=(o,id,m,pts,r)=>put(o,id,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p))),c.proxy?8:24,r,c.proxy?5:8),m)
 function part(id,label,pos,axis,order=1){
  const par=c.parts.get(groups[0]?.id)??root,o=add(par,id)
  o.position.fromArray(pos)
  parts.push({id,node:id,role:label,layer:axis?'surface':'structure',anchors:{base:[0,0,0]},inspect:{label}})
  groups.push({id,label,parts:[id],axis,order,fixed:!axis})
  if(axis)edges.push({type:'mount',from:{part:par.name,anchor:pos},to:{part:id,anchor:'base'}})
  return o
 }
 const channel=(id,label,shift=0)=>{
  inputs.push({id,label,stages:{default:[[0,.08],[.09+shift,.08],[.42+shift,.94],[.58+shift,.94],[.89+shift,.08],[1,.08]]}})
 }
 const hinge=(o,input,axis,min,max)=>mechanisms.push({type:'hinge',node:o.name,input,axis,min,max})
 const drive={inputs,mechanisms}

 const wet=mat(0x237186,.18,.31),body=mat(0x112134,.16,.27),fluor=mat(0xffd075,.17,.31,0xff893a)
 const glass=mat(0x55ebdb,.08,.26),edge=mat(0x97eeda,.13,.35,0x146975),pearl=mat(0xb361a3,.29,.23,0x5b1939)
 glass.transparent=true;glass.opacity=.46;glass.side=T.DoubleSide;glass.depthWrite=false
 const core=part('siphon','环流腔',[0,0,0],null,0),n=g.folds
 const spine=t=>[.046*sin(7*t),.17*cos(t*5),3.62*(t-.5)]
 const mantle=c.form.loft({spine,section:(t,a)=>{const h=.043+.18*sin(PI*t)**.81;return [h*cos(a),h*(.90+.12*cos(5*a))*sin(a)]},rows:38,cols:28,packCaps:true})
 put(core,'cap',mantle,body)
 for(let i=0;i<7;i++){
  const z=-1.42+i*.46
  blob(core,'pearl'+i,pearl,[0,.19+.15*cos(2+z),z],[.075,.081,.17])
  blob(core,'light'+i,fluor,[.01,.23+.15*cos(2+z),z],[.039,.071,.137])
 }
 const jelly=glass.clone();jelly.opacity=.28
 const wrap=(u,v,d=0)=>{
  const t=.03+.93*u,a=(v-.5)*2.91,r=(.077+.43*sin(t*PI)**.68)*(.97+.052*sin(44*t+2*a))+d
  const [x,y,z]=spine(t)
  return [x+.96*r*sin(a),y+r*cos(a)+.037,z]
 }
 const hood=part('hood','透明外被',[0,0,0],[0,1,0],0)
 groups.at(-1).phase=[.46,.98];groups.at(-1).tether='tissue'
 put(hood,'canopy',c.form.panel(wrap,{rows:58,cols:22,thickness:.013}),jelly)
 for(let j=0;j<=8;j++){
  tube(hood,'vascular'+j,j%4===0?edge:wet,Array.from({length:37},(_,i)=>wrap(i/36,j/8,.005)),j%4===0?.012:.005)
 }
 for(let i=0;i<10;i++){
  const a=i*PI/5
  tube(core,'wake'+i,i%3?wet:edge,Array.from({length:21},(_,k)=>{
   const v=k/20,r=.04+.2*v+.15*sin(PI*v)
   return [r*sin(a+2*v),.17-.46*v+r*cos(a+v),-1.73-v*(1.34+.38*cos(3*a))]}),.014)
 }
 for(let j=0;j<n;j++){
  const z=2.94*(j/(n-1)-.5),k='sense'+j
  channel(k,'第 '+(j+1)+' 层',.095*j/n)
  relays.push({channel:k,source:j?'sense'+(j-1):undefined,lag:g.lag*(1+j*.06),swell:.064,frequency:.31,phase:-.081*j,emit:'neuron'+j,feedback:-.19,sensitivity:(.6-j/n)})
  for(let h=0;h<2;h++){
   const s=h?1:-1,id=j*2+h
   const o=part('lamina'+id,'感知叶 '+(id+1),[s*.159,.17*cos((z/3.62+.5)*5)-.076,z],[s,.22,(j/(n-1)-.5)*1.35],1)
   groups.at(-1).tether='tissue';groups.at(-1).phase=[0,.44];groups.at(-1).travel=[.183,.183]
   hinge(o,k,[0,0,1],s*(-.64+.07*cos(j)),s*(.42+.22*j/n))
   const L=c.lengthFor('lamina'+id,'x',[.78,1.22])*g.sail*(.61+.48*sin((j+.5)/n*PI))*(s>0?.95:1.04)
   const P=(u,v,d=0)=>[s*(u*L+.025),.36*sin(PI*u)-.36*u*u+.054*sin(u*13+j)*v+.21*v*v*sin(PI*u)+d,
    (v-.5)*(.11+(.334+.032*sin(36*u))*sin(PI*u)**.68)+.26*u*u]
   const geom=c.form.panel((u,v,d)=>P(u,v,d),{rows:42,cols:10,thickness:.022,reverse:h===1})
   put(o,'film'+id,geom,glass)
   const rib=(v,m,r,id)=>tube(o,id,m,Array.from({length:26},(_,i)=>P(i/25,v,.018)),r)
   rib(.48,h?fluor:edge,.021,h?'neuron'+j:'root'+j)
   rib(.98,wet,.014,'hem'+id);rib(.01,edge,.008,'frill'+id)
   for(let i=0;i<9;i++){
    const a=.077+.082*i,b=i%2?.06:.91
    tube(o,'bud'+id+'a'+i,i%3?edge:pearl,[P(a,.5,.024),P(a+.081,(b+.5)/2,.022),P(a+.129,b,.018)],.009)
    blob(o,'cell'+id+'a'+i,i%3?pearl:fluor,P(a+.129,b,.02),[.022,.027,.044])
   }
   blob(o,'tip'+id,edge,P(1,.48),[.07,.038,.047])
  }
 }
 c.describe({schema:'genovate.artifact/1',parts,edges})
 drive.handles=[{part:'lamina1',mode:'rotate',axis:[0,0,1],anchor:[1,0,0],input:'sense0',sweep:.84,label:'触动感知叶'}]
 // Pillows of basalt shelter the current. Bent gorgonian branches show flow direction.
 const rock=mat(0x1c3949,.1,.89),rim=mat(0x386271,.04,.69)
 const stone=new T.IcosahedronGeometry(1,1)
 for(let j=0;j<49;j++){
  const a=.18+2.99*j/48,r=4.3+.67*cos(21*a)+.59*sin(12*a)
  const h=.84+.99*(1+sin(5*a+sin(j*4)))+.37*cos(j)
  const o=new T.Mesh(stone,j%6?rock:rim);o.position.set(r*cos(a),-3.61,-r*sin(a))
  o.scale.set(.53+.71*cos(j)**2,h,.56+.36*sin(j)**2);o.rotation.set(.09*sin(j),a,.13*cos(j));c.site.add(o)
 }
 const fan=mat(0x467479,.08,.52)
 for(let k=0;k<7;k++){
  const x=(k%2?1:-1)*(3.25+.32*sin(k)),z=-2.5+k*.48
  for(let j=-3;j<=3;j++){
   const p=Array.from({length:10},(_,i)=>{
    const t=i/9
    return new T.Vector3(x+.137*j*t*t+.22*sin(2*t+k)*t,-3.55+t*(1.85+.49*sin(k)-.032*j*j),z+.31*sin(2*t))
   })
   c.site.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(p),10,.019,5),fan))
  }
 }
 const sceneTask={goal:'exposure',medium:'water',world:'thermocline',floor:-3.65,sky:0x06273a,flow:[-.025,.017,.052],traits:['folds','sail','lag'],eye:[.49,1,.86],frame:1.01,lookAt:[0,0,-.33],follow:false,shear:.16,
 lighting:{shafts:{at:[[-3,1,-2,.89],[-2.43,.5,-2.1,.32],[-1.86,.31,-2.8,.53],[2.16,1,-3,.47]]},direction:[-.6,1,-.1],color:0xb4f6ff,strength:3.91,reflection:.58,bounce:.85,sky:[0x042c49,0x238695,0xb2ecff]},
 exchange:{radius:1.28,axis:0,stroke:1,life:.88,lag:g.lag,probes:[
   {node:'lamina1',at:[1.17,.1,.1],channel:'sense0',emit:2.2,response:1.1},
   {node:'lamina2',at:[-1.05,.08,.12],channel:'sense1',emit:-1.7,response:-1.35},
   {node:'lamina3',at:[1.04,.16,0],channel:'sense2',response:1.43,pair:1}]},
 trace:{channel:'sense0',affect:'sense1',gain:-.31,decay:.74},relays,
 presentation:{titleAxis:'spine',gauge:'halo',controlEdge:'port',guide:{"target":"tide","gesture":"上下拨动流层","observe":"看薄膜留下的尾流","outcome":"wake","success":"叶片拨开了水，回流正在经过触点"},eyebrow:'PELAGIC   ·   PYCNOLINE',accent:'#9bffe6',readout:'pulse'},
 target:'tide',objects:[{id:'tide',center:[-2.95,.49,.61],shape:'sphere',radius:.085,color:0x98d7fd,dragAxis:[0,1,0],range:[-1.49,.51],label:'流层'}],control:{axis:1,start:-1,extent:2},
 interaction:{target:'tide',node:'lamina1',at:[1.25,.29,.22],channel:'sense0',gesture:'probe',verb:'触膜',feedback:{metric:'trace',anchor:'lamina3',label:'尾流'}},
 hint:'轻触感知膜，或上下移动流层',messages:{idle:'下沉 · 合拢',probe:'流差 · 传导'}}
 return {drive,viewer:{title:'溯光绡',name:'PYCNOLINE',stage:'atelier',accent:'#5ff6dd',camera:[.53,1.13,1],focusId:'siphon',detailId:'lamina3',defaultClip:'Tide',sceneTask,peakSec:3.57,
 actions:[{id:'run',clip:'Tide',label:'感知水流',startSec:0,peakSec:3.57,feedback:'由初级感知叶传向末端'}],beats:[[0,'等待'],[1,'触发'],[3,'传导'],[5,'舒展']]},
 checks:[{part:'lamina1',path:'quaternion',times:[0,3.57],min:.12}],
 inspection:{schema:'genovate.inspection/1',global:{reference:'siphon',groups,direction:[.31,1,.81],labels:['siphon','hood','lamina0','lamina3','lamina6'],pose:{clip:'Tide',time:0}}}}
}

