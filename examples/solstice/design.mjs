export function build(c){
 const {T,root,add,mesh,key,q,mat,genome:g,craft:D}=c,{sin,cos,PI}=Math,tau=2*PI,n=g.count,fine=g.detail&&!c.proxy
 const metal=mat(0xe2a35a,.68,.27),ink=mat(0x21354a,.56,.27),opal=mat(0x87ede8,.28,.22,0x339fa1),ivory=mat(0xffe4b8,.31,.4)
 const dial=add(root,'dial')
 const hoop=(o,id,r,t,z,m)=>{const h=mesh(o,id,new T.TorusGeometry(r,t,9,c.proxy?42:112),m);h.position.z=z;return h}
 const tube=(o,id,fn,r,m)=>mesh(o,id,c.rail(fn,r,c.proxy?9:30,6),m)
 const gold=c.surface('Silk',(u,v)=>{
   const braid=Math.pow(.5+.5*cos(tau*u*12),9),line=cos(tau*46*v+2*sin(13*u))
   return [.92,.25+.39*v+.21*braid,.066+.12*v,.026*line+.048*braid,.37+.09*line,.35,.9+.08*braid]
 },{size:256,fallback:0xe66626})
 const band=fine?c.surface('Spun',D.finishMap('turned',{base:[.81,.52,.21]}),{size:256,fallback:0xdfa755}):metal
 hoop(dial,'rim',.758,.112,0,ink)
 for(const [i,r] of [.649,.84].entries())hoop(dial,'lip'+i,r,.028,.079,band)
 hoop(dial,'coldRing',.589,.012,.027,opal)
 if(fine)for(let j=0;j<3;j++)hoop(dial,'filament'+j,.618+j*.018,.005,.042,brassMetal(j))
 function brassMetal(j){return j===1?ivory:metal}
 const fly=add(dial,'fly')
 hoop(fly,'flyWire',.533,.015,.04,metal)
 if(fine)for(let i=0;i<72;i++){
   const a=i*tau/72,r=.735
   const tick=mesh(dial,'mark'+i,new T.BoxGeometry(i%6?.052:.125,.009,.017),i%6?metal:ivory)
   tick.position.set(r*cos(a),r*sin(a),.113);tick.rotation.z=a
 }
 for(let i=0;i<3;i++){
   const a=tau*i/3
   const dot=mesh(fly,'clock'+i,new T.OctahedronGeometry(.055,1),opal)
   dot.position.set(.533*cos(a),.533*sin(a),.04)
 }
 const open=c.phrase([0,0],[.38,0],[.76,-.04],[2.38,1.035],[2.73,1],[4.8,1],[6.12,0],[6.4,0])
 const point=(u,v)=>{
   const e=sin(PI*v),w=g.spread*(.12+.89*Math.pow(Math.max(0,e),.73))*(.6+.65*v)
   return [g.length*v+.04,g.sweep*(v*v-.14*v)+(u-.45)*w,.11*e+.081*e*sin(PI*u)+.018*sin(4*PI*u)*e+.1*v*u]
 }
 const foil=c.sheet(c.proxy?6:18,c.proxy?12:36,point)
 const silk=fine?D.zones({group:'Brocade',point,grid:[20,40],high:[102,162],cage:.018,size:256,fallback:0xf58826,
  height:(u,v)=>.0019*cos(42*u+7*v)*sin(PI*v)**2,paint:(u,v)=>{
    const seam=Math.pow(.5+.5*cos(40*u+8*v),12),weft=Math.pow(.5+.5*cos(120*v+u*3),4)
    return [.96,.19+.45*v+.2*seam,.05+.19*v,.04*weft,.29+.18*weft,.44,.9+.08*seam]
  }})[0]:null
 for(let i=0;i<n;i++){
   const station=add(dial,'station'+i);station.rotation.z=i*tau/n
   const arm=add(station,'boom'+i);arm.position.set(.82,0,.012)
   mesh(arm,'cloth'+i,i%3===0&&silk?silk.geometry:foil,i%3===0&&silk?silk.material:gold)
   tube(arm,'leading'+i,v=>point(0,v),.018,metal)
   if(fine){
    tube(arm,'trailing'+i,v=>point(1,v),.009,ivory)
    tube(arm,'spine'+i,v=>point(.43,v),.011,ink)
    tube(arm,'tendon'+i,v=>[.06+.56*v,.042+g.sweep*.1*v,.055+.129*sin(PI*v)+.103*v],.005,ivory)
    for(let j=0;j<4;j++)tube(arm,'stay'+i+'_'+j,u=>point(u,.2+j*.167+.067*u),.004,metal)
    const tip=mesh(arm,'beacon'+i,new T.OctahedronGeometry(.032,1),opal);tip.position.set(...point(.38,1))
    mesh(station,'rib'+i,D.routed([[.77,-.061,.08],[.894,-.061,.077],[.894,.061,.077],[.77,.061,.08]],{bend:.036,radius:.012}),ivory)
   }
   const pin=mesh(arm,'pivot'+i,new T.CylinderGeometry(.044,.044,.135,12),metal)
   pin.position.set(.04,0,.019)
   const tip=add(arm,'tip'+i);tip.position.set(...point(.38,1))
   const streamer=v=>[.32*v,.21*v*v,.042*sin(2*PI*v)]
   mesh(tip,'pennant'+i,c.sheet(4,16,(u,v)=>{const [x,y,z]=streamer(v);return [x,y+(u-.5)*.076*(1-v*.85),z]}),i%3?ivory:opal)
   key(tip,'quaternion',t=>q(0,-.41+.95*open((t-.83)*1.14-i*g.delay),.16+.62*open((t-.77)*1.14-i*g.delay)))
   key(arm,'quaternion',t=>q(g.twist*open((t-.28)*1.11-i*g.delay),-1.19+1.11*open(t-i*g.delay),0))
 }
 key(dial,'quaternion',t=>q(.09*sin(t*tau/8),-.34*c.phrase([0,0],[.65,1],[4.85,1],[6.94,0],[8,0])(t),-.16+.21*sin(t*tau/8)))
 key(fly,'quaternion',t=>q(0,0,t*tau/8))
 const beats=[[0,'夜侧收帆'],[.42,'晨光入环'],[2.05,'沿环传递'],[4.25,'日冕展开'],[5,'滑回夜侧']]
 return {viewer:{lab:{markers:[{part:'tip0',label:'尾带末梢',at: [.32,.21,0]},{part:'boom0',label:'帆根铰链'},{part:'clock0',label:'游标'}],shells:Array.from({length:n},(_,i)=>'cloth'+i)},title:'逐日绸',name:'SOLSTICE   /   09',subtitle:'在小行星背面，第一束光拨开一圈薄帆。三颗蓝色游标，从中空的日晷上流过。',camera:[.37,.25,1],focusId:'rim',detailId:'pivot1',detailScale:4.4,defaultClip:'Dawn',stage:'eclipse',accent:'#f4be76',glow:.12,art:{scale:1.12,exposure:1.04},peakSec:4.25,beats,actions:[{id:'wake',control:{label:'模拟光向',range:[0,90],unit:'°',input:[[0,0],[1,4.25],[0,8]]},clip:'Dawn',label:'引入晨光',feedback:'沿着帆环传递',startSec:0,peakSec:4.25}]},
 checks:[{part:'boom0',times:[0,4.25],min:54},{part:'boom'+(n-1),times:[0,4.7],min:46}],
 relations:{allClips:true,hz:40,rules:[{id:'unfold',kind:'sequence',clip:'Dawn',events:[0,Math.floor(n/2),n-1].map(i=>({metric:'angle',a:'boom'+i,b:'station'+i,level:49,when:'above'}))}]}}
}
