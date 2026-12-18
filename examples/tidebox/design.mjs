export function build(c){
 const {root,T,mesh,mat,key,add,q,craft:D,genome:g}=c,{PI,cos,sin}=Math,F=g.detail&&!c.proxy,W=3.17*g.width
 const pearl=mat(0xebe3cc,.16,.34),orange=mat(0xf05b29,.25,.31),night=mat(0x16343b,.44,.32),black=mat(0x081d26,.27,.39),jade=mat(0x50cec4,.31,.32,0x0a4b42),steel=mat(0xb1bdb8,.76,.27),gold=mat(0xebae57,.57,.32)
 const turned=c.surface('Knob',D.finishMap('knurl',{base:[.92,.32,.1],metal:.39}),{size:256,fallback:0xed4a15})
 const at=(o,x,y,z)=>{o.position.set(x,y,z);return o}
 function box(o,id,m,x,y,z,w,h,d,r=.03){
   const p=new T.Shape(),a=w/2,b=d/2
   r=Math.min(r,w*.45,d*.45)
   p.moveTo(-a+r,-b);p.lineTo(a-r,-b);p.quadraticCurveTo(a,-b,a,-b+r);p.lineTo(a,b-r);p.quadraticCurveTo(a,b,a-r,b);p.lineTo(-a+r,b);p.quadraticCurveTo(-a,b,-a,b-r);p.lineTo(-a,-b+r);p.quadraticCurveTo(-a,-b,-a+r,-b)
   const bevel=Math.min(.014,r*.38,h*.28)
   const geom=new T.ExtrudeGeometry(p,{depth:h-2*bevel,bevelEnabled:F,bevelSegments:2,bevelSize:bevel,bevelThickness:bevel,curveSegments:c.proxy?2:6}).rotateX(-PI/2).center()
   return at(mesh(o,id,geom,m),x,y,z)
 }
 const cyl=(o,id,m,x,y,z,r,h)=>at(mesh(o,id,new T.CylinderGeometry(r,r,h,c.proxy?14:44),m),x,y,z)
 const hoop=(o,id,m,x,y,z,r,t)=>{const h=at(mesh(o,id,new T.TorusGeometry(r,t,8,56),m),x,y,z);h.rotation.x=PI/2;return h}
 const base=add(root,'deck')
 box(base,'foot',night,0,-.255,0,W-.12,.16,1.94,.18)
 box(base,'bodyShell',pearl,0,-.037,0,W,.35,2,.2)
 box(base,'underlay',night,0,.151,0,W-.08,.058,1.92,.175)
 box(base,'inset',black,-.43*g.width,.187,-.075,2.09*g.width,.054,1.46,.129)
 const pulse=c.phrase([0,0],[.27,0],[1.91,1.025],[2.25,1],[5.8,1],[7.56,0],[8,0])
 const wave=c.phrase([0,0],[1.69,0],[2.55,1],[5.27,1],[6.05,0],[8,0])
 const lid=at(add(base,'lid'),0,.382,-.868)
 box(lid,'cover',pearl,-.42*g.width,.076,.797,2.11*g.width,.128,1.55,.108)
 box(lid,'lining',night,-.42*g.width,.003,.798,1.96*g.width,.029,1.383,.08)
 box(lid,'window',black,-.42*g.width,-.018,.847,1.76*g.width,.026,.96,.062)
 key(lid,'quaternion',t=>q(-g.lid*pulse(t),0,0))
 for(let j=0;j<2;j++){
   const x=(-.94+j*1.02)*g.width
   const spool=at(add(base,'spool'+j),x,.23,-.199)
   box(base,'post'+j,night,x,.276,-.868,.39,.184,.105,.022)
   const h=cyl(base,'axis'+j,steel,x,.382,-.868,.062,.56)
   h.rotation.z=PI/2
   const R=.413*Math.min(1,g.width)
   cyl(spool,'tape'+j,black,0,0,0,R,.067)
   hoop(spool,'rim'+j,steel,0,.044,0,R-.013,.02)
   cyl(spool,'core'+j,orange,0,.048,0,.09,.046)
   for(let i=0;i<5;i++){
     const a=2*PI*i/5
     const s=box(spool,'web'+j+'x'+i,pearl,.52*R*cos(a),.041,.52*R*sin(a),R*.71,.038,.078,.028);s.rotation.y=-a
   }
   if(F)for(let i=0;i<4;i++)hoop(spool,'track'+j+'x'+i,night,0,.034,0,.138+i*.05,.005)
   key(spool,'quaternion',t=>q(0,PI*4*Math.max(0,Math.min(1,(t-1.7)/4.3)),0))
 }
 const panelX=1.045*g.width
 box(base,'strip',pearl,panelX,.184,0,.864*g.width,.07,1.69,.095)
 const control=at(add(base,'control'),panelX,.25,.415)
 cyl(control,'grip',turned,0,.047,0,g.dial,.15)
 cyl(control,'face',orange,0,.128,0,g.dial*.91,.023)
 box(control,'notch',pearl,0,.144,-.61*g.dial,.028,.012,.49*g.dial,.008)
 key(control,'quaternion',t=>q(0,-1.24+2.58*pulse(t),0))
 for(let i=0;i<3;i++)box(base,'key'+i,i?night:orange,panelX+(i-1)*.22*g.width,.269,-.207,.175*g.width,.105,.222,.03)
 for(let i=0;i<12;i++){
   const x=(-1.277+.154*i)*g.width
   const reed=at(add(base,'reed'+i),x,0,.447)
   box(reed,'cap'+i,i%4===3?orange:jade,0,0,0,.108*g.width,.055,.176,.024)
   if(F){
     const rod=cyl(reed,'rod'+i,steel,0,-.118,0,.018,1)
     const len=t=>.055+g.lift*wave(t)*(.55+.45*sin(5*t-2*PI*g.step*i))
     key(rod,'scale',t=>[1,len(t),1])
     key(rod,'position',t=>[0,-len(t)/2,0])
   }
   key(reed,'position',t=>[x,.223+g.lift*wave(t)*(.55+.45*sin(5*t-2*PI*g.step*i)),.447])
   if(F)for(let j=0;j<2;j++)cyl(base,'hole'+j+'x'+i,black,panelX+(i-5.5)*.05*g.width,.224,-.596+j*.07,.013,.011)
 }
 if(F){
   const point=(u,v)=>[g.width*(-1.26+1.68*u),-.044,.417+v*.85]
   const paint=D.finishMap('brushed',{base:[.087,.32,.34],roughness:.51,metal:.39})
   for(const tile of D.zones({group:'Wave',point,paint,height:(u,v)=>.003*cos(51*v+5*sin(7*u)),size:256,cage:.022}))mesh(lid,tile.name,tile.geometry,tile.material)
   for(let i=0;i<29;i++){
     const x=(-1.2+i*.056)*g.width,h=.072+.49*(.5+.5*sin(1.42*i))*(.52+.48*sin(.245*i))
     box(lid,'signal'+i,i%6===0?orange:jade,x,-.057,.86,.02,.012,h,.005)
   }
   for(let i=0;i<9;i++)box(lid,'fin'+i,night,-.46*g.width,.145,.51+.067*i,g.width*(.96-.014*i),.008,.022,.01)
   box(lid,'label',orange,-1.15*g.width,.147,1.267,.32*g.width,.019,.139,.018)
   for(let i=0;i<21;i++){
     const a=PI*(.17+i*.033)
     const mark=box(base,'tick'+i,night,panelX+(.046+g.dial)*cos(a),.225,.415+(.046+g.dial)*sin(a),.041,.008,.009,.003);mark.rotation.y=-a
   }
   for(let i=0;i<5;i++)box(base,'bar'+i,i===0?orange:steel,(-1.208+.204*i)*g.width,.201,.806,.156*g.width,.077,.129,.024)
   for(let i=0;i<3;i++)mesh(base,'slot'+i,D.routed([[-.94+.075*i,-.07,1.005],[-.49+.075*i,-.07,1.005]],{radius:.007}),night).position.y=i*.052
 }
 const beats=[[0,'封存'],[.33,'开盖'],[1.91,'走带'],[3.4,'潮声起落'],[6.05,'回到静音']]
 return {viewer:{title:'潮汐匣',name:'TIDEBOX   /   08',subtitle:'把海边的那一分钟带回家。掀开象牙色机盖，看一排音柱跟着潮水起落。',stage:'atelier',camera:[.6,.68,1],focusId:'deck',detailId:'spool1',detailScale:3.3,compareScale:.915,art:{scale:.915,exposure:.93},accent:'#b94726',defaultClip:'Tide',peakSec:3.45,beats,actions:[{id:'wake',clip:'Tide',label:'打开潮汐匣',feedback:'模拟潮声的波形，未播放音频',startSec:.15,peakSec:3.45}]},
 checks:[{part:'lid',times:[0,3],min:32},{part:'spool0',times:[0,2.7],min:110}],relations:{hz:32,allClips:true,rules:[{id:'lidAboveDeck',kind:'bounds',clip:'Tide',metric:'axis',a:{part:'lid',at:[0,0,1.5]},axis:1,min:.25,max:2.1},{id:'level',kind:'travel',clip:'Tide',metric:'axis',a:'reed3',axis:1,min:g.lift*.86}]}}
}
