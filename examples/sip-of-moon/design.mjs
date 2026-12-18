export async function build(c){
 const {T,root,add,mesh,key,q,mat}=c,{sin,cos,PI,exp}=Math, tau=2*PI
 const gold=mat(0xd49b4c,.73,.25), light=mat(0xf7c670,.6,.25),black=mat(0x183139,.44,.28),ivory=mat(0xffebbe,.1,.26),seal=mat(0xc74522,.24,.23),tea=mat(0xf7810d,.16,.13,0x762007),cord=mat(0x633022,.12,.56)
 const glaze=c.surface('TidalCeladon',(u,v)=>{
   const a=tau*14*u, f=.026*sin(371*v+.9*sin(27*a))*cos(11*a+38*v),p=.028*cos(a)+f, fleck=sin(93*a/14+472*v)*sin(421*v-227*a/14)>.975?.2:0
   return [.052+p+fleck,.39+p+fleck+.108*v,.385+p+.096*v+fleck,.2*f+.01*cos(a),.24+f,.17,.98]
 },{size:512,wrapU:true,relief:.55,fallback:0x116865})
 const pos=(o,...p)=>{o.position.set(...p);return o}
 const part=(p,id,label,role,layer='structure')=>{const o=add(p,id);c.describe({id,node:id,role,layer,inspect:{label}});return o}
 function lat(p,id,points,m,lobes=0,amp=0,n=96){
   const path=new T.CatmullRomCurve3(points.map(([r,y])=>new T.Vector3(r,y,0))), pts=path.getPoints(points.length*4).map(v=>new T.Vector2(v.x,v.y))
   const g=new T.LatheGeometry(pts,n),attr=g.attributes.position
   if(lobes){for(let i=0;i<attr.count;i++){
     const x=attr.getX(i),z=attr.getZ(i),y=attr.getY(i),a=Math.atan2(x,z),r=Math.hypot(x,z),k=1+amp*(cos(lobes*a+.47*y)-.18*cos(2*lobes*a+.94*y))*Math.max(0,Math.min(1,(r-.49)/.32))
     attr.setXYZ(i,x*k,y,z*k)
   }g.computeVertexNormals()}
   return mesh(p,id,g,m)
 }
 function tor(p,id,r,h,y,m){const o=pos(mesh(p,id,new T.TorusGeometry(r,h,12,84),m),0,y,0);o.rotation.x=PI/2;return o}
 const disc=(p,id,r,h,y,m)=>pos(mesh(p,id,new T.CylinderGeometry(r,r,h,72),m),0,y,0)
 function line(p,id,fn,r,m,n=48){return mesh(p,id,c.rail(fn,r,n,10),m)}
 const curve=pts=>{let s=new T.CatmullRomCurve3(pts.map(v=>new T.Vector3(...v)));return v=>s.getPointAt(v).toArray()}
 const body=part(root,'kettle','瓜棱青釉壶','vessel')
 lat(body,'gourd',[[.01,-.655],[.41,-.655],[.60,-.60],[.83,-.41],[.953,-.16],[.946,.108],[.85,.308],[.65,.472],[.51,.51],[.435,.545],[.425,.58],[.01,.58]],glaze,14,.036,196)
 lat(body,'foot',[[.001,-.79],[.432,-.79],[.467,-.764],[.451,-.685],[.49,-.645],[.43,-.606]],black)
 tor(body,'footBand',.455,.021,-.723,gold)
 tor(body,'bottomTrim',.49,.014,-.639,gold)
 tor(body,'lidSeat',.472,.038,.548,black)
 tor(body,'lidBead',.493,.015,.563,light)
 lat(body,'lid',[[.002,.565],[.487,.565],[.506,.594],[.457,.643],[.279,.707],[.219,.728],[.198,.761],[.001,.76]],glaze)
 tor(body,'parting',.5,.013,.59,gold)
 tor(body,'capLip',.205,.022,.752,gold)
 for(let i=0;i<14;i++){
   let a=tau*i/14
   line(body,'lidRay'+i,curve([[.216*cos(a),.727,.216*sin(a)],[.316*cos(a+.09),.701,.316*sin(a+.09)],[.437*cos(a+.17),.656,.437*sin(a+.17)],[.47*cos(a+.19),.637,.47*sin(a+.19)]]),.005,gold,18)
 }
 const piston=part(body,'button','朱砂壶钮','plunger','drive')
 disc(piston,'stem',.125,.264,.814,gold)
 lat(piston,'redButton',[[.001,.897],[.158,.897],[.207,.918],[.217,.973],[.194,1.015],[.104,1.036],[.001,1.039]],seal)
 tor(piston,'redTrim',.204,.012,.926,light)
 disc(piston,'buttonPearl',.058,.011,1.038,light)
 piston.scale.y=c.genome.button
 piston.children.forEach(o=>o.position.y+=.765*(1/c.genome.button-1))
 const press=c.curve([[0,0],[.26,0],[.66,.42],[1.84,.42],[2.65,1],[3.88,1],[4.65,0],[8,0]])
 key(piston,'position',t=>[0,-.12*press(t),0])
 const neck=part(body,'neck','悬钩壶嘴','nozzle')
 const sp=curve([[-.68,.014,0],[-.998,.127,0],[-1.20,.431,0],[-1.41,.763,0],[-1.625,.83,0],[-1.744,.716,0],[-1.76,.575,0]])
 const radius=v=>.082+.18*(1-v)**3+.025*v**6
 mesh(neck,'hook',c.sweep(84,44,sp,(v,a)=>[radius(v)*cos(a),radius(v)*sin(a)],[0,0,1]),glaze)
 const mouth=pos(add(neck,'mouth'),-1.76,.575,0)
 lat(mouth,'beak',[[.071,.065],[.109,.066],[.127,.035],[.12,-.017],[.134,-.053],[.13,-.076],[.078,-.076],[.071,.065]],gold,0,0,56)
 disc(mouth,'inlet',.077,.02,-.05,black)
 tor(mouth,'rim',.13,.008,-.061,light)
 function ferrule(p,id,fn,v,r,w,m){
    const o=pos(mesh(p,id,new T.CylinderGeometry(r,r,w,36),m),...fn(v))
    const d=new T.Vector3(...fn(v+.001)).sub(new T.Vector3(...fn(v-.001))).normalize()
    o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d);return o
 }
 for(let [i,v] of [.187,.219,.826,.85].entries())ferrule(neck,'collar'+i,sp,v,radius(v)+.008,i%2?.016:.039,gold)
 const handle=part(body,'handle','手缠提耳','grip')
 const hp=curve([[.53,.38,0],[.86,.56,0],[.86+.445*c.genome.handleSpan,.688,0],[.86+.666*c.genome.handleSpan,.548,0],[.86+.664*c.genome.handleSpan,.246,0],[.86+.46*c.genome.handleSpan,-.12,0],[.96,-.349,0],[.68,-.41,0]])
 mesh(handle,'arch',c.sweep(92,28,hp,(v,a)=>[.107*cos(a),(.078+.068*(2*v-1)**6)*sin(a)],[0,0,1]),black)
 for(let i=0;i<28;i++){const v=.307+i*.016;ferrule(handle,'wrap'+i,hp,v,.112,.043,i===0||i===27?light:cord)}
 for(let [i,v] of [.16,.193,.838,.866].entries())ferrule(handle,'gripTrim'+i,hp,v,.118,i%2?.02:.043,gold)
 const emblem=pos(add(body,'seal'),0,-.045,.991)
 emblem.rotation.x=PI/2
 disc(emblem,'signet',.209,.084,-.019,black)
 tor(emblem,'frame',.199,.013,.021,gold)
 const moon=new T.Shape();moon.absarc(0,0,.137,PI*.27,PI*1.73,false)
 const x0=.137*cos(PI*.27), y0=.137*sin(PI*.27)
 moon.bezierCurveTo(-.081,-y0*1.24,-.081,y0*1.24,x0,y0)
 const relief=mesh(emblem,'crescent',new T.ExtrudeGeometry(moon,{depth:.012,bevelThickness:.003,bevelSize:.003,bevelSegments:2,curveSegments:24}),light)
 relief.rotation.x=-PI/2;relief.position.y=.025
 pos(mesh(emblem,'star',new T.OctahedronGeometry(.039),light),.096,.034,0).scale.set(.65,.5,1.18)
 const arm=part(root,'arm','旋转杯托','carrier','drive')
 disc(arm,'axle',.265,.12,-.840,gold);disc(arm,'lowerFoot',.349,.063,-.913,black)
 tor(arm,'toe',.327,.014,-.938,gold)
 for(const side of [-1,1]){
   line(arm,'rail'+(side<0?'A':'B'),v=>[-.144-1.59*v,-.846+.018*sin(v*PI),side*(.084+.087*sin(PI*v))],.038,gold)
 }
 const cup=pos(part(arm,'cup','引茶盏','receiver'),-1.76,0,0)
 lat(cup,'saucer',[[.002,-.899],[.223,-.882],[.336,-.826],[.347,-.793],[.299,-.763],[.002,-.763]],black)
 tor(cup,'saucerEdge',.34,.015,-.795,gold)
 disc(cup,'socket',.227,.075,-.741,gold)
 const profile=[[.001,-.714],[.195,-.714],[.238,-.663],[.311,-.59],[.386,-.448],[.427,-.222],[.443,-.158],[.437,-.136],[.411,-.146],[.39,-.238],[.343,-.426],[.273,-.553],[.164,-.627],[.001,-.64]]
 lat(cup,'bowl',profile,ivory)
 const inner=new T.CatmullRomCurve3(profile.map(([r,h])=>new T.Vector3(r,h,0))).getPoints(profile.length*4).reverse()
 const level=t=>-.64+.381*rise(t)
 function wet(t){const h=level(t),i=inner.findIndex(p=>p.y>=h);if(i<1)return .001;const a=inner[i-1],b=inner[i];return a.x+(b.x-a.x)*(h-a.y)/(b.y-a.y)+.006}
 tor(cup,'teaLip',.431,.017,-.147,light)
 tor(cup,'teaLine',.424,.008,-.227,gold)
 tor(cup,'teaBase',.232,.016,-.681,glaze)
 const turn=c.curve([[0,1.13],[.35,1.13],[1.85,0],[4.54,0],[6.62,1.13],[8,1.13]])
 key(arm,'quaternion',t=>q(0,turn(t)*c.genome.swing,0))
 const bead=part(root,'bead','琥珀茶月','liquid','payload')
 mesh(bead,'broth',new T.SphereGeometry(.206,60,40),tea)
 const y=c.curve([[0,.551],[1.94,.551],[2.93,.315],[3.4,.237],[4.25,-.391],[4.72,-.448],[5,-.448],[6,.551],[8,.551]])
 const size=c.curve([[0,.004],[1.94,.004],[2.98,1],[3.68,1],[4.49,.004],[8,.004]])
 key(bead,'position',t=>[-1.76,y(t),0]);key(bead,'scale',t=>{let s=size(t),w=1+.113*sin(2*PI*(t-2))*sin(s*PI);return [s/w,s*w*w,s/w]})
 const fill=part(cup,'fill','杯内茶面','drink','payload')
 const rise=c.curve([[0,0],[3.94,0],[4.56,1],[6.94,1],[7.94,0],[8,0]])
 mesh(fill,'liquid',new T.SphereGeometry(1,56,24),tea)
 key(fill,'position',t=>[0,level(t),0]);key(fill,'scale',t=>[wet(t),.003+.03*rise(t),wet(t)])
 const beats=[[0,'空盏待茶'],[.35,'转盏对准壶嘴'],[1.96,'按出一颗茶月'],[3.37,'盏沿轻吸，茶月入杯'],[4.54,'送到手边'],[6.94,'饮尽，等下一杯']]
 return {viewer:{title:'一口月',name:'LUNAR TEA  /  01',subtitle:'失重茶壶 · 按下朱砂壶钮，转盏会接住一整颗琥珀茶月。',stage:'atelier',accent:'#ba6424',camera:[.12,.36,1],art:{scale:1.265,mobileScale:1.15,exposure:.94},focusId:'kettle',detailId:'bead',detailScale:2.45,defaultClip:'Pour',beats,peakSec:3.33,studyTimes:[.1,2.16,3.33,6.56],actions:[{id:'serve',label:'接一杯茶',clip:'Pour',feedback:'杯子先转过去，茶月才会离开壶嘴。',startSec:.08,peakSec:3.33}],inspections:[{part:'mouth',time:3.3,scale:3.1,direction:[-.3,.02,1]},{part:'cup',time:4.32,scale:2.22,direction:[.3,.52,1]},{part:'wrap15',time:2.45,scale:2.5,direction:[-.32,.15,-1]}]},
 checks:[{part:'arm',times:[0,2],min:59},{part:'button',path:'position',axis:1,sign:-1,times:[0,3],min:.10},{part:'bead',path:'position',axis:1,sign:-1,times:[2,4.2],min:.8}],
 relations:{hz:60,allClips:true,rules:[{id:'aligned',kind:'bounds',clip:'*',from:1.95,to:4.5,metric:'distance',a:'mouth',b:{part:'cup',at:[0,.575,0]},max:.002},{id:'handOff',clip:'*',kind:'travel',metric:'angle',a:'arm',b:'kettle',min:60},{id:'teaFirst',clip:'*',kind:'sequence',events:[{metric:'angle',a:'arm',b:'kettle',level:61,when:'above'},{metric:'axis',axis:1,a:'bead',level:.39,when:'below',minDelay:.45},{metric:'axis',axis:1,a:'fill',level:-.31,when:'above',minDelay:.65}]}]}}
}


