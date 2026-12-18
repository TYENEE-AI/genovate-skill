export function build(c){
 const {T,mesh,mat,root,add,key,q,proxy,direction}=c, PI=Math.PI, {sin,cos,sqrt}=Math
 const g=c.genome??{reach:2.15,rake:.77,delay:2.2}
 const white=mat(0xe8f2f3,.18,.28),ink=mat(0x152633,.34,.34),edge=mat(0x456271,.58,.31),orange=mat(0xff570c,.21,.32),steel=mat(0x9baeb5,.76,.25),light=mat(0x71e9ec,.3,.16,0x118a93),glass=mat(0x063644,.48,.13)
 const place=(p,n,geo,m,x=0,y=0,z=0)=>{let o=mesh(p,n,geo,m);o.position.set(x,y,z);return o}
 function piece(n,label,x,y,z){let o=add(root,n);o.position.set(x,y,z);c.describe({id:n,node:n,role:label,layer:n.startsWith("wing")?"shell":"core",inspect:{label},anchors:{axis:[0,0,0]}});return o}
 const disk=(p,n,m,r,h,y,x=0,z=0)=>place(p,n,new T.CylinderGeometry(r,r,h,proxy?16:48),m,x,y,z)
 const ring=(p,n,m,r,h,y,bore=.061)=>place(p,n,c.form.shell([[r-.009,-h/2],[r,-h/2+.009],[r,h/2-.009],[r-.009,h/2]],r-bore,{segments:proxy?18:44}),m,0,y)
 const line=(p,n,m,fn,r)=>place(p,n,c.form.loft({spine:fn,section:(u,a)=>[r*cos(a),r*sin(a)],rows:proxy?16:42,cols:proxy?6:10,caps:true}),m)
 const hull=piece('keel','中央耐压舱',0,0,0)
 function pod(n,m,w,h,l,y,z,k=.39){let geo=new T.SphereGeometry(1,proxy?22:64,proxy?14:40),a=geo.attributes.position;for(let i=0;i<a.count;i++){let t=a.getZ(i);a.setXYZ(i,w*a.getX(i)*(1+k*t),h*a.getY(i)*(1+.26*t),t*l)}geo.computeVertexNormals();return place(hull,n,geo,m,0,y,z)}
 pod('rim',ink,.71,.255,1.54,-.028,-.12)
 pod('boot',edge,.628,.236,1.435,-.117,-.12)
 pod('crown',white,.69,.304,1.49,.043,-.11)
 pod('dorsal',ink,.365,.136,.91,.234,.04)
 pod('hood',orange,.329,.14,.853,.246,.032)
 pod('port',glass,.234,.072,.45,.343,.2)
 for(let i=0;i<3;i++)c.fab.block(hull,'led'+i,[.105-.017*i,.012,.026],.005,light,[0,.417-i*.002,.25-i*.068])
 const tail=place(hull,'towStem',c.form.loft({spine:t=>[0,.015,-1.22-.77*t],section:(u,a)=>[(.11-.065*u)*cos(a),(.145-.09*u)*sin(a)],rows:14,cols:24,caps:true}),ink)
 for(let i=0;i<4;i++)place(hull,'coupling'+i,new T.CylinderGeometry(.101-i*.009,.099-i*.009,.046,28),i===0||i===3?orange:edge,0,.015,-1.59-i*.08).rotation.x=PI/2
 place(hull,'eye',new T.TorusGeometry(.105,.034,12,36),orange,0,.015,-2.072).rotation.x=PI/2
 for(let s of [-1,1]){
  let suffix=s<0?'L':'R',name=s<0?'左':'右',x=s*.897,z=.35
  let seat=piece('fork'+suffix,name+'翼固定叉耳',x,0,z),pin=piece('pin'+suffix,name+'翼抽芯销',x,0,z),wing=piece('wing'+suffix,name+'翼与旋转轴套',x,0,z)
  for(let h of [-1,1]){
   ring(seat,'ear'+suffix+(h>0?'Up':'Dn'),edge,.15,.08,h*.119,.073)
   c.fab.block(seat,'bridge'+suffix+(h>0?'Up':'Dn'),[.312,.079,.249],.032,edge,[-s*.246,h*.119,0])
  }
  disk(pin,'shaft'+suffix,steel,.056,.365,-.002)
  disk(pin,'flange'+suffix,ink,.137,.03,.178)
  disk(pin,'head'+suffix,orange,.109,.019,.199)
  disk(pin,'hex'+suffix,ink,.042,.013,.211).geometry=new T.CylinderGeometry(.042,.042,.013,6)
  place(pin,'grip'+suffix,new T.TorusGeometry(.111,.012,10,48),steel,0,.193).rotation.x=PI/2
  ring(wing,'sleeve'+suffix,steel,.147,.146,0,.071)
  c.fab.block(wing,'web'+suffix,[.265,.107,.212],.032,ink,[s*.232,0,0])
  let spread=t=>{let u=Math.max(0,Math.min(1,(t-.26-(s>0?.14:0))/g.delay,(5.84-t)/1.86));return u*u*(3-2*u)}
  key(wing,'quaternion',t=>q(0,s*(.84-.91*spread(t)),0))
  function field(a,b,d=0){
    let w=.105+1.12*sin(PI*Math.pow(a,.68))**.85+.28*(1-a)
    return [s*(.249+g.reach*a),.056+.107*sin(PI*a)-.084*a+.054*sin(PI*b)*sin(PI*a)+d,(b-.5)*w-g.rake*a*a+.24*sin(PI*a)]
  }
  function panel(n,m,a,b,l,r,d=0,parent=wing,depth=.077){
   place(parent,n+suffix,c.form.laminate((u,v)=>field(a+u*(b-a),l+(s<0?v:1-v)*(r-l),d),{rows:proxy?12:36,cols:proxy?6:12,depth,edge:.005}),m)
  }
  if(direction==='harp'){
   panel('leading',white,0,1,.68,1);panel('trailing',orange,0,1,0,.25);panel('tie',ink,.84,.94,.24,.69);panel('base',ink,0,.17,.245,.685)
  }else if(direction==='fan'){
   panel('fin',white,0,.95,.35,1)
   let sub=add(wing,'leaf'+suffix);panel('lower',orange,0,.87,.09,.78,-.11,sub)
   key(sub,'quaternion',t=>q(0,s*(.09+.48*spread(t-.21)),0))
  }else{
   panel('main',white,0,1,0,1)
   panel('sensor',ink,.128,.855,.115,.445,.009,wing,.017)
   panel('tip',orange,.86,1,.002,.998,.012,wing,.095)
   line(wing,'spar'+suffix,orange,a=>field(a,.95,-.001),.026)
   for(let i=0;i<9;i++)panel('tile'+i,edge,.143+i*.079,.214+i*.079,.155,.405,.016,wing,.014)
  }
  if(direction==='delta'){
   panel('band',ink,.814,.833,.453,.991,.007,wing,.014)
   panel('flash',orange,.78,.795,.46,.993,.008,wing,.014)
   panel('rootPad',edge,0,.112,.075,.91,.01,wing,.084)
   for(let j of [0,1]) disk(wing,'fastener'+suffix+j,steel,.024,.016,...(()=>{let [a,b,d]=field(.061,.32+.36*j,.018);return [b,a,d]})())
  }
  let marker=place(wing,'marker'+suffix,new T.SphereGeometry(.038,12,8),light,...field(.97,.55,.016))
  let rail=t=>[s*(.31+.22*sin(t*PI)),.055+.19*sin(t*PI),1.122-1.595*t]
  line(hull,'rail'+suffix,edge,rail,.042)
  const seam=t=>{let a=.82-1.68*t,v=.66+.07*sin(PI*t),f=sqrt(1-a*a);return [s*.692*f*(1+.39*a)*sin(v),.043+.306*f*(1+.26*a)*cos(v),-.11+1.49*a]}
  line(hull,'gasket'+suffix,edge,seam,.008)
  line(hull,'accent'+suffix,orange,t=>seam(.67+.31*t),.014)
 }
 const rules=['L','R'].flatMap(a=>[{id:'steady'+a,clip:'*',kind:'bounds',metric:'distance',a:'pin'+a,b:'wing'+a,max:.0005},{id:'travel'+a,clip:'*',kind:'travel',metric:'angle',a:'wing'+a,b:'fork'+a,min:42}])
 return {viewer:{title:'霜鳐',name:'FROST RAY',subtitle:'越过冰脊，展开两翼，听见冰层深处的回声。',stage:'eclipse',accent:'#ff8142',art:{scale:1.21,mobileScale:1.04,exposure:.91},camera:[-.3,1.32,1],focusId:'keel',detailId:'pinL',detailScale:4,defaultClip:'Scan',peakSec:3.5,studyTimes:[0,1.35,3.5,5.3],beats:[[0,'收翼滑行'],[.26,'向两侧展开'],[3.5,'保持听测'],[4,'掠翼回收']],actions:[{id:'scan',clip:'Scan',label:'展开声翼',startSec:0,peakSec:3.5,feedback:'模拟越过冰脊，展开声翼。',control:{label:'模拟展翼',range:[0,100],unit:'%',input:[[0,0],[1,3.5],[0,6]]}}],inspections:[{part:'pinL',time:3.5,clip:'Scan',scale:5,direction:[-.6,.53,1]},{part:'wingL',time:3.5,clip:'Scan',scale:2,direction:[0,1,.12]}]},checks:[{part:'wingL',times:[0,3.5],min:.73}],relations:{hz:40,allClips:true,rules}}
}


