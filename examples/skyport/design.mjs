export async function build(c){
 const {T,root,mesh,add,key,q,mat,genome:g,proxy}=c,{PI,sin,cos}=Math,tau=PI*2
 const at=(o,...p)=>{o.position.set(...p);return o}
 const brass=mat(0xd29b5f,.76,.26),night=mat(0x163544,.47,.3),porcelain=mat(0xf9e3b6,.15,.37),orange=mat(0xd44c2c,.27,.32),window=mat(0x83dada,.29,.19,0x05575d),lamp=mat(0xffcb6f,.22,.22,0xe36d13)
 const skin=c.surface('CloudSilk',(u,v)=>{
  const k=.045*cos(u*tau*12)+.009*cos(v*440)*sin(u*830)
  const seam=cos(tau*12*u)>.983||Math.abs(v-.52)<.006||Math.abs(v-.15)<.003
  return seam?[.98,.61,.21,.06,.53,.2,.9]:[.851+k,.359+.14*v+k,.129+k,.16*k,.49+k,.18,.94]
 },{size:512,fallback:0xe2642b,wrapU:true})
 const box=(p,id,size,pos,m,bev=.02)=>c.fab.block(p,id,size,bev,m,pos)
 const bulb=(p,id,pos,r,m)=>{const o=at(mesh(p,id,new T.SphereGeometry(1,proxy?10:20,12),m),...pos);o.scale.set(...r);return o}
 const wire=(p,id,from,to,r,m)=>{
  const a=new T.Vector3(...from),b=new T.Vector3(...to)
  return mesh(p,id,c.sweep(2,6,u=>a.clone().lerp(b,u).toArray(),(u,t)=>[r*cos(t),r*sin(t)]),m)
 }
 const press=c.curve([[0,0],[.35,0],[2.44,.99],[4.86,.99],[7.18,0],[8,0]])
 const core=add(root,'lobby')
 c.describe({id:'lobby',node:'lobby',role:'habitat',layer:'structure',inspect:{label:'候云大厅'}})
 box(core,'keel',[3.03,.18,1.18],[0,-.44,0],night,.081)
 box(core,'atrium',[2.66,.33,.93],[0,-.223,0],window,.13)
 box(core,'awning',[2.87,.09,1.12],[0,-.04,0],porcelain,.042)
 box(core,'crown',[1.82,.14,.73],[.19,.073,0],night,.057)
 box(core,'roof',[1.63,.06,.64],[.19,.148,0],brass)
 for(let i=0;i<9;i++){
  const x=(i-4)*.28
  box(core,'rib'+i,[.038,.367,1],[x,-.224,0],night,.014)
  if(i%2===0)box(core,'light'+i,[.135,.028,.043],[x,-.453,.592],lamp,.012)
 }
 c.generate({id:'shingles',kind:'skinPanels',layer:'skin',material:porcelain,cols:8,rows:3,depth:.036,surface:(u,v,d)=>[(u-.5)*1.61+.19,.196+d+.029*sin(PI*v),.61*(v-.5)],openings:[[.4,.41,.15,.1]]})
 // Open promenades at both ends. A porthole is ringed on both sides.
 for(const sign of [-1,1]){
  const id='end'+(sign+1)
  const gate=at(mesh(core,id+'Door',new T.CylinderGeometry(.157,.157,.09,32),night),1.333*sign,-.22,0)
  gate.rotation.z=PI/2
  const lip=at(mesh(core,id+'Lip',new T.TorusGeometry(.134,.014,8,32),brass),1.386*sign,-.22,0)
  lip.rotation.y=PI/2
  const visor=at(mesh(core,id+'Glass',new T.CylinderGeometry(.114,.114,.016,32),window),1.384*sign,-.22,0)
  visor.rotation.z=PI/2
  for(let j=0;j<5;j++)wire(core,id+'Post'+j,[1.47*sign,-.37,(j-2)*.211],[1.47*sign,-.197,(j-2)*.211],.009,brass)
  wire(core,id+'Rail',[1.47*sign,-.197,-.424],[1.47*sign,-.197,.424],.013,brass)
 }
 const checks=[]
 for(const s of [-1,1]){
  const tag=s<0?'port':'starboard',z=1.03*s
  const from=-2.08,to=2.08
  function surface(u,v,k){
   const a=tau*u,x=from+(to-from)*v,d=sin(PI*v),r=.05+.426*d**.67*(1+k*.31*g.swell*d)+.012*cos(12*a)*d
   return [x,.89+.24*(2*v-1)**2+r*sin(a)*g.depth,z+r*cos(a)*.78]
  }
  c.generate({kind:'membrane',id:tag,layer:'skin',material:skin,weight:press,surface,cols:60,rows:44,inspect:{label:s<0?'夜侧浮囊':'昼侧浮囊',explode:[0,.37,s*.4]}})
  checks.push({part:tag+'_Film',path:'morphTargetInfluences',times:[0,3],min:.8})
  for(const end of [-1,1])bulb(root,tag+'Cap'+(end+1),[end*2.08,1.13,z],[.105,.083,.084],brass)
  for(const [i,v] of [.2,.5,.8].entries()){
   const x=from+(to-from)*v,center=.89+.24*(2*v-1)**2
   const collar=at(mesh(root,tag+'Band'+i,new T.TorusGeometry(1,.045,7,proxy?20:56),i===1?night:brass),x,center,z)
   collar.rotation.y=PI/2
   const size=t=>{const r=.065+.426*sin(PI*v)**.67*(1+press(t)*.31*g.swell*sin(PI*v));return [r*.78,r*g.depth,.62]}
   collar.scale.fromArray(size(0));key(collar,'scale',t=>size(t))
   for(const sign of [-1,1]){
    const f=sign*.157
    const bead=at(mesh(root,tag+'Valve'+i+'_'+(sign+1),new T.CylinderGeometry(.072,.062,.067,20),brass),x,center,z)
    bead.rotation.x=PI/2
    const anchor=t=>[x,center+f,z+s*Math.sqrt(Math.max(0,size(t)[0]**2-(f*.78/g.depth)**2))]
    bead.position.fromArray(anchor(0));key(bead,'position',t=>anchor(t))
   }
   const upper=[x,center-size(0)[1],z],base=[x*.88,-.39,.51*s]
   c.generate({kind:'route',id:tag+'Strop'+i,material:night,width:.065,thickness:.03,ferrule:brass,radius:.029,points:[base,[x*.95,.045,s*.866],upper],follow:([a,b,c],u)=>[a,b-u*(size(3)[1]-size(0)[1]),c],weight:press})
   box(root,tag+'Joint'+i,[.125,.162,.183],base,brass,.036)
  }
 }
 const panels=Array.from({length:7},(_,i)=>({id:'bay'+i,label:'泊位 '+(i+1),axis:[1,0,0],pivot:[(i-3)*.388,-.414,.588],tip:[0,0,1.07],explode:[0,-.1,.58]}))
 c.generate({kind:'deploy',id:'quay',layer:'drive',panels,limits:[-1.49,1.49],angle:(t,u,i)=>1.47-g.stroke*c.phrase([0,0],[.77+.17*i,0],[2.8+.17*i,1],[4.62,1],[6.57+.15*(6-i),0],[8,0])(t),make(c,o,p,i){
  box(o,p.id+'Walk',[.363,.077,1.088],[0,0,.502],i===0||i===6?orange:porcelain,.026)
  for(const s of [-1,1])box(o,p.id+'Edge'+(s+1),[.019,.031,1.011],[s*.149,.042,.506],brass,.008)
  for(let j=0;j<4;j++)box(o,p.id+'Deck'+j,[.205,.018,.027],[0,.041,.22+j*.142],night,.006)
  const pin=at(mesh(o,p.id+'Hinge',new T.CylinderGeometry(.047,.047,.32,12),brass),0,.005,.035)
  pin.rotation.z=PI/2
  bulb(o,p.id+'Beacon',[0,.056,.972],[.044,.028,.044],lamp)
 }})
 checks.push({part:'quay_bay3',times:[0,4],min:35})
 const mast=add(root,'beacon')
 at(mast,-.917,.012,0)
 c.describe({id:'beacon',node:'beacon',role:'guide',layer:'signal',inspect:{label:'引航灯塔'}})
 wire(mast,'post',[0,0,0],[0,.754,0],.039,brass)
 wire(mast,'extension',[0,.74,0],[0,1.41,0],.028,night)
 for(const h of [.47,.72,1.3]){
  const ring=at(mesh(mast,'deck'+Math.round(h*100),new T.CylinderGeometry(.113,.096,.043,24),brass),0,h,0)
 }
 const tower=c.generate({kind:'branch',id:'antenna',parent:mast,parentId:'beacon',origin:[0,1.4,0],radius:.022,depth:3,length:.317,decay:.78,spread:.8,seed:611,material:brass,tipMaterial:lamp})
 for(const [i,tip] of tower.tips.entries())bulb(mast,'globe'+i,tip.xyz,[.048,.067,.048],lamp)
 const beacon=bulb(mast,'signal',[0,1.477,0],[.062,.062,.062],lamp)
 key(beacon,'scale',t=>{const r=.061+.063*press(t)*(.7+.3*sin(9*t));return [r,r,r]})
 const beats=[[0,'停泊坪垂下'],[.35,'浮囊吸进暮色'],[.92,'依次抬起栈桥'],[3.95,'云团停靠'],[4.84,'码头收起'],[7.75,'重新漂流']]
 return {checks,viewer:{title:'候云港',name:'CIRRUS INN   /   UPPER AIR',subtitle:'没有地表的星球上，云朵也需要过夜。双囊鼓起，七片折桥从旅馆腹侧逐一抬起。',focusId:'signal',detailId:'bay3Beacon',stage:'atelier',camera:[.95,.36,1],art:{scale:1.12,exposure:.91},accent:'#ac4222',defaultClip:'Call',peakSec:4,beats,actions:[{id:'play',label:'接一朵云',clip:'Call',feedback:'浮囊扩张，栈桥抬起',startSec:.37,peakSec:4,beats,control:{label:'浮囊压力',input:[[0,0],[1,4],[0,8]]}}]}}
}
