export function build(c){
 const {T,root,mesh,add,key,q,mat,phrase,genome:g}=c
 const {PI,sin,cos,pow}=Math,TAU=2*PI
 const layers=8
 const tones=[0x112937,0x12405b,0x135f75,0x16818a,0x36a49a,0x7ac6b0,0xc8dbbc,0xf1e7c8]
 const sun=mat(0xffb143,.27,.34,0xe45107),brass=mat(0xe7b05d,.67,.29),ink=mat(0x1c393a,.31,.46)
 const copper=mat(0x94542a,.57,.38),lime=mat(0xffe4a5,.43,.32)
 const contour=(o,id,m,fn,d,n=96)=>mesh(o,id,c.rail(fn,d,n,6),m)
 const globe=(o,id,r,m,point)=>{const s=mesh(o,id,new T.SphereGeometry(r,16,10),m);s.position.set(...point);return s}
 const marker=(o,id,m,a,start,end,h,r)=>contour(o,id,m,t=>[(start+t*(end-start))*cos(a),h,(start+t*(end-start))*sin(a)],r,3)
 const sand=c.surface('Salt',(u,v)=>{
   const band=pow(.5+.5*cos(19*TAU*v+2.8*sin(TAU*3*u+v*4)+1.48*sin(TAU*7*u)),8)
   const grain=.05*sin(u*TAU*108+v*60)*sin(v*210)
   return [.884+grain-.27*band,.785+grain-.28*band,.58+grain-.25*band,.14*band+grain,.67-.2*band,.02,.95]
 },{size:256,wrapU:true,fallback:0xeadcbd})
 const ebb=phrase([0,0],[.5,0],[2.6,.87],[3.7,1],[4.5,1],[7.28,0],[8,0])
 const float=phrase([0,0],[1.4,0],[3.6,1],[4.5,1],[6.1,0],[8,0])
 for(let j=0;j<layers;j++){
   const f=j/7,page=add(root,'page'+j)
   const color=new T.Color(tones[j])
   const rgb=color.clone().convertLinearToSRGB().toArray()
   const rim=c.proxy?mat(color.clone().multiplyScalar(.76),.16,.49):c.surface('Lamina'+j,(u,v)=>{
     const seam=Math.sin(35*v+.95*sin(17*TAU*u)+.88*sin(4*TAU*u))
     const h=.52+.18*seam+.075*cos(37*TAU*u+v*3)+.17*sin(PI*v)
     return [...rgb.map(x=>x*h),.03*seam,.54-.1*seam,.12,.9]
   },{size:128,wrapU:true,fallback:tones[j]})
   const stone=j===7?sand:mat(tones[j],.12,.45)
   const p=(u,v,h=0)=>{
     const a=u*TAU
     const shore=1.56-.37*f+.12*sin(PI*f)+g.coast*(.172*sin(3*a+.85*f)+.096*sin(5*a+.57*f)+.068*sin(8*a-2*f)+.037*sin(13*a+f*2))
     const well=.385+.05*(1-f)+.018*cos(4*a+.6*f)
     const r=well+v*(shore-well)
     return [cos(a)*r*(1+(g.spread*1.16-1)*v),h+.016*sin(a*4+2*f)*v+.014*cos(a*3)*v,sin(a)*r*(1-.16*v)]
   }
   const n=c.proxy?40:112
   mesh(page,'stone'+j,c.sheet(n,c.proxy?4:12,(u,v)=>p(u,v,.05)),stone)
   mesh(page,'bed'+j,c.sheet(n,3,(u,v)=>p(u,1-v,-.05)),rim)
   for(const k of [0,1])mesh(page,'wall'+k+'x'+j,c.sheet(n,4,(u,v)=>p(u,k+((k===0?-1:1)*.003*sin(PI*v)),(k?1:-1)*(.05-.1*v))),rim)
   if(!c.proxy){
     contour(page,'goldEdge'+j,j===7||j===0?brass:copper,u=>p(u,1,.031),.007)
     contour(page,'shore'+j,j===7?ink:brass,u=>p(u,.953,.051),.0055)
     contour(page,'well'+j,brass,u=>p(u,0,.05),.011,60)
     if(j===7){
       for(const [k,z] of [.042,.152,.862,.928].entries())contour(page,'lat'+k,k%2?brass:copper,u=>p(u,z,.051),.0045)
       for(let k=0;k<72;k++){
         const a=k*TAU/72,major=k%6===0
         marker(page,'tick'+k,major?copper:ink,a,.405,major?.487:.439,.055,major?.0065:.0033)
       }
       for(let k=0;k<8;k++){
         const a=(k+.5)*TAU/8
         globe(page,'anchor'+k,.018,brass,p(a/TAU,.89,.059))
       }
       for(let k=0;k<4;k++){
         const a=.1875+k*.25
         const point=(u,v)=>p(a+(u-.5)*.035*(1-v*.985),.195+v*(k===0?.58:.26),.062)
         mesh(page,'compass'+k,c.sheet(4,13,point),k===0?ink:copper)
         contour(page,'axis'+k,brass,v=>point(.5,v),.004,10)
       }
     }else{
       for(let k=0;k<2;k++)contour(page,'plateau'+j+'x'+k,k===1?brass:ink,u=>p(u,.23+.54*k+.04*cos(TAU*4*u),.052),.0038)
     }
   }
   key(page,'position',t=>[0,(j-3.5)*(.129+g.lift*ebb(t)),0])
   key(page,'quaternion',t=>q(0,(f-.5)*g.twist*ebb(t-.34*f),0))
 }
 const center=add(root,'center')
 const orb=mesh(center,'sun',new T.SphereGeometry(.192,40,24),sun)
 const cage=add(center,'cage')
 for(let k=0;k<3;k++){
   const loop=mesh(cage,'solar'+k,new T.TorusGeometry(.235+.048*k,.009,k===2?8:6,68),k===2?brass:copper)
   loop.rotation.set(k===0?PI*.5:k===1?-.34:.37,k===1?-.58:.06,k*.25)
 }
 if(!c.proxy){
   for(let k=0;k<12;k++){
     const a=k*TAU/12
     const bead=globe(cage,'spark'+k,k%3===0?.024:.012,lime,[.331*cos(a),.331*sin(a)*cos(.37),.331*sin(a)*sin(.37)])
   }
 }
 key(cage,'quaternion',t=>q(.46*float(t),float(t)*1.13,-.37*float(t)))
 key(center,'position',t=>[0,.12+(1.16+3.5*g.lift)*float(t),0])
 const beats=[[0,'海面封存'],[.5,'退潮'],[1.4,'太阳升起'],[3.7,'读岛'],[4.5,'涨潮'],[7.3,'八页归拢']]
 return {viewer:{title:'潮痕册',name:'TIDAL FOLIO  /  08',subtitle:'每一页是一道海岸线。落潮时，岛屿把藏在岩层里的太阳还给天空。',stage:'atelier',camera:[.51,.44,1],accent:'#14796f',art:{scale:.865,mobileScale:.86,exposure:.85},focusId:'page4',detailId:'page7',detailScale:2.2,defaultClip:'Ebb',peakSec:4.2,beats,studyTimes:[0,2.05,4.2,6.25],actions:[{id:'ebb',clip:'Ebb',label:'让潮水退去',feedback:'海岸线依次浮起',startSec:.2,peakSec:4.2,beats}]},
 checks:[{part:'page7',path:'position',axis:1,times:[0,4.2],min:.5},{part:'center',path:'position',axis:1,times:[0,4.2],min:1.6}],
 relations:{allClips:true,hz:30,rules:[{id:'pages',clip:'Ebb',kind:'travel',metric:'distance',a:'page0',b:'page7',min:1.1},{id:'sunrise',clip:'Ebb',kind:'reach',metric:'axis',axis:1,a:'center',frame:'page7',min:.78,max:.9}]}}
}

