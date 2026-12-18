export function build(c){
 const {T,mesh,mat,add,key,q,root,fab:f,genome:g,proxy}=c
 const {sin,cos,PI,abs,sqrt,pow}=Math,tau=PI*2,N=18,R=g.radius,Y=-.46
 const dark=mat(0x132d30,.35,.34),jade=mat(0x18524f,.26,.27),gold=mat(0xce8d45,.72,.3),pale=mat(0xffda8b,.55,.25),iron=mat(0x343235,.6,.41),red=mat(0xbc391f,.19,.34),light=mat(0xffd985,.15,.37,0xe38a32)
 const lathe=c.surface('Brass',c.craft.finishMap('turned',{base:[.84,.58,.3],metal:.68,roughness:.44}),{size:128,fallback:0xd6994c})
 const paper=c.surface('Sunset',g.uvPattern==='Tide'?c.craft.Tide:(u,v)=>{
   const line=sin(v*PI*113+sin(6*u)*2)**18,warp=.04*sin(v*16)+.012*sin(u*19)
   const seal=v>.915||v<.043||abs(v-.86)<.006
   const silk=sin(163*u+cos(12*v))**12
   const band=.075*sin(v*19+warp)+.32*v
   const ridge=.325+.077*sin(u*18)+.04*sin(u*51)+.019*sin(u*134)+.01*sin(u*207)
   const near=.17+.045*sin(u*30+2)+.023*sin(u*96)+.013*sin(u*120)
   if(v<near&&!seal)return [.18+.07*line,.27+.055*silk,.245,.02*line,.76,.02,.96]
   if(v<ridge&&!seal)return [.66-.25*(ridge-v),.36+.045*line,.2+.04*silk,.017*line,.72,.025,.98]
   return [seal?.91:1,seal?.33:.79-band+.038*line,seal?.105:.47-.19*v+.045*silk,.022*line+.012*silk,.63,.025,.98]
 },{size:512,fallback:0xf4aa58})
 paper.emissive.setHex(0x341505)
 const set=(o,x,y,z)=>{o.position.set(x,y,z);return o}
 function box(p,id,d,pos,m,r=.025){
  return proxy?set(mesh(p,id,new T.BoxGeometry(...d),m),...pos):f.block(p,id,d,r,m,pos)
 }
 function disk(p,id,r,h,pos,m,axis='z',n=48){
   const o=set(mesh(p,id,new T.CylinderGeometry(r,r,h,proxy?16:n),m),...pos)
   if(axis==='z')o.rotation.x=PI/2
   if(axis==='x')o.rotation.z=PI/2
   return o
 }
 function bead(p,id,r,w,pos,m){
   return set(mesh(p,id,new T.TorusGeometry(r,w,proxy?4:8,proxy?24:64),m),...pos)
 }
 const frame=f.piece(root,'frame','desk-light')
 box(frame,'foot',[1.86,.113,.82],[0,-1.129,0],dark,.055)
 box(frame,'baseTrim',[1.845,.042,.808],[0,-1.065,0],pale,.02)
 box(frame,'base',[1.81,.165,.79],[0,-.982,0],jade,.079)
 box(frame,'bed',[1.58,.036,.61],[0,-.895,0],dark,.017)
 for(const s of [-1,1]){
   const id=s<0?'L':'R',x=.45*s
   const tube=(p,id,pts,r,m)=>mesh(p,id,c.craft.routed(pts,{bend:.077,radius:r,steps:6}),m)
   tube(frame,'rise'+id,[[x,-.88,-.072],[x,-.715,-.072],[s*.133,Y,-.072],[0,Y,-.072]],.042,gold)
   disk(frame,'shoe'+id,.08,.06,[x,-.86,-.072],lathe,'y')
   disk(frame,'tip'+id,.05,.025,[x,-.82,-.072],dark,'y')
   for(let i=0;i<5;i++)box(frame,'vent'+id+i,[.011,.053,.008],[s*(.64+.033*i),-.981,.395],iron,.004)
 }
 const dial=set(f.piece(frame,'dial','thumb-wheel'),0,-.989,.426)
 for(const s of [-1,1])for(let i=0;i<7;i++){
   const h=.016+i*.009
   box(frame,'tick'+(s<0?'L':'R')+i,[.015,h,.009],[s*(.229+.047*i),-.983,.397],i===6?pale:gold,.004)
 }
 box(frame,'lightRail',[1.265,.083,.173],[0,-.77,.106],dark,.039)
 box(frame,'diffuser',[1.117,.043,.128],[0,-.804,.142],light,.02)
 for(const s of [-1,1]){
   const id=s<0?'L':'R'
   box(frame,'railEnd'+id,[.057,.088,.177],[.605*s,-.771,.108],lathe,.023)
   disk(frame,'railBolt'+id,.022,.024,[.605*s,-.77,.196],iron)
   box(frame,'railBrace'+id,[.068,.035,.231],[.449*s,-.764,-.005],gold,.017)
 }
 disk(dial,'drum',.142,.131,[0,0,0],lathe)
 disk(dial,'grip',.116,.028,[0,0,.069],dark)
 disk(dial,'pilot',.026,.013,[0,.069,.087],light)
 for(let i=0;i<28;i++){
  const a=tau*i/28
  const o=box(dial,'groove'+i,[.015,.018,.099],[.14*cos(a),.14*sin(a),.004],gold,.005)
  o.rotation.z=a
 }
 const spindle=set(f.piece(frame,'pivot','spindle'),0,Y,0)
 disk(spindle,'back',.248,.079,[0,0,-.14],dark)
 disk(spindle,'shaft',.099,.451,[0,0,.02],gold)
 const face=add(spindle,'face')
 disk(face,'flange',.245,.077,[0,0,.127],jade)
 disk(face,'collar',.202,.032,[0,0,.175],lathe)
 disk(face,'inner',.154,.029,[0,0,.203],dark)
 disk(spindle,'lens',.09,.032,[0,0,.231],light)
 bead(spindle,'edge',.095,.009,[0,0,.247],pale)
 const drive=add(spindle,'drive')
 disk(drive,'sprocket',.189,.03,[0,0,.073],pale)
 for(let i=0;i<24;i++){
   const a=tau*i/24
   const o=box(drive,'tooth'+i,[.026,.019,.037],[.196*cos(a),.196*sin(a),.073],gold,.004);o.rotation.z=a
   if(i%3===0)disk(face,'rivet'+i,.013,.015,[.175*cos(a),.175*sin(a),.194],iron)
 }
 const ease=u=>{const x=Math.max(0,Math.min(u,1));return x*x*(3-2*x)}
 const act=t=>t<4?ease(pow(Math.max(0,(t-g.hold)/(3.65-g.hold)),g.ease)):ease((7.7-t)/3.28)
 const open=t=>.205+(g.spread-.205)*act(t)
 key(dial,'quaternion',t=>q(0,0,-2*PI/3*(t<=3.65?t/3.65:(8-t)/4.35)))
 key(drive,'quaternion',t=>q(0,0,1.34*act(t)))
 const blades=add(spindle,'folds')
 const bladesMax=1.55/N
 const radius=x=>R+g.scallop*(.65*cos(2*PI*x/3)+.35*cos(x*PI/9))
 const shells=['face','folds']
 for(let j=0;j<=N;j++){
   const i=j-N/2,k=2*j/N-1,end=j===0||j===N
   const h=radius(i)+.02
   const rib=add(spindle,'rib'+j)
   key(rib,'quaternion',t=>q(0,0,k*open(t)))
   box(rib,'ribBar'+j,[end?.059:.016,h-.086,end?.072:.024],[0,(h+.086)/2,0],end?dark:gold,end?.025:.006)
   if(end){
    box(rib,'line'+j,[.017,h-.28,.008],[0,(h+.195)/2,.037],pale,.003)
    disk(rib,'button'+j,.035,.091,[0,h-.07,0],gold)
    disk(rib,'pearl'+j,.019,.016,[0,h-.07,.05],red)
   }
   if(j===0)set(add(rib,'edgeTip'),0,h,0)
   if(j===N)set(add(rib,'otherTip'),0,h,0)
   if(j===N)break
   const leaf=add(blades,'leaf'+j)
   const p=(u,v)=>{
     const ridge=1-abs(2*u-1)
     const outer=radius(i)*(1-u)+radius(i+1)*u+.042*ridge
     const r=.42+(outer-.42)*v
     return [r*(1-2*u)*sin(bladesMax),r*cos(bladesMax),r*.031*ridge]
   }
   const skin=c.sheet(proxy?2:8,proxy?3:16,p)
   const uv=skin.attributes.uv
   for(let i=0;i<uv.count;i++)uv.setX(i,(j+uv.getX(i))/N)
   mesh(leaf,'paper'+j,skin,paper)
   if(!proxy){
     mesh(leaf,'rim'+j,c.rail(u=>p(u,1),.006,8,5),pale)
     mesh(leaf,'vein'+j,c.rail(v=>p(.5,v),.0038,6,5),gold)
     mesh(leaf,'hem'+j,c.rail(u=>p(u,0),.0046,6,5),red)
   }
   key(leaf,'quaternion',t=>q(0,0,(k+1/N)*open(t)))
   key(leaf,'scale',t=>[sin(open(t)/N)/sin(bladesMax),cos(open(t)/N)/cos(bladesMax),sqrt(.031**2+sin(bladesMax)**2-sin(open(t)/N)**2)/.031])
 }
 const beats=[[0,'灯扇合拢'],[1.38,'金骨分开'],[3.65,'橙光铺满纸面'],[4.42,'回旋收拢'],[7.7,'归回夜灯']]
 const inspections=[{part:'pivot',direction:[.43,.19,1],scale:4.5,time:3.65},{part:'dial',direction:[.65,.32,1],scale:5.3,time:1.9},{part:'leaf10',direction:[.32,.4,1],scale:2.3,time:2.85}]
 return {viewer:{title:'折昼',name:'WESTLIGHT  /  18',subtitle:'拧动黄铜滚轮，把一小截夕阳，摊成十八折的床头灯。',stage:'atelier',camera:[.43,.24,1],art:{scale:1.065,exposure:.9},accent:'#a4431c',focusId:'pivot',detailId:'dial',detailScale:4.4,defaultClip:'Read',peakSec:3.65,studyTimes:[0,1.75,3.65,6.3],inspections,compareInspections:inspections,beats,
 lab:{markers:[{part:'drive',label:'传动轮心',at:[.13,.11,.08]},{part:'rib0',label:'外骨末端',at:[0,radius(-9)+.02,0]},{part:'dial',label:'调光滚轮',at:[0,.067,.08]}],shells},
 actions:[{id:'read',clip:'Read',label:'借一缕夕阳',feedback:'扇骨打开，折纸舒展',startSec:0,peakSec:3.65,control:{label:'模拟滚轮',range:[0,120],unit:'°',input:[[0,0],[1,3.65],[0,8]]}}]},
 checks:[{part:'rib0',times:[0,3.65],min:35},{part:'dial',times:[0,3.65],min:112}],
 relations:{allClips:true,hz:48,rules:[{id:'angle',kind:'travel',metric:'angle',a:'rib0',b:'pivot',min:35,clip:'Read'},{id:'fan',kind:'reach',metric:'distance',a:'edgeTip',b:'otherTip',min:2.2,clip:'Read'},{id:'axle',kind:'bounds',metric:'distance',a:'rib0',b:'pivot',max:.0001,clip:'Read'}]}}
}
