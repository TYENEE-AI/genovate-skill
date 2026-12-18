export function build(c){
 const {T,mat,root,key,q,mesh,add}=c,g=c.genome??{size:1,delay:.31}
 const {PI,sin,cos}=Math,tau=2*PI
 const fold=(parent,id,polys,color)=>{
  const geom=new T.BufferGeometry()
  geom.setAttribute('position',new T.Float32BufferAttribute(polys.flat(2),3));geom.computeVertexNormals()
  return mesh(parent,id,geom,mat(color,0,.74))
 }
 const ease=t=>.5-.5*cos(PI*Math.max(0,Math.min(1,t)))
 const rules=[]
 for(let i=0;i<6;i++)for(const s of [1,-1]){
  const id='lark'+(s===1?'A':'B')+i,b=add(root,id),x=(i-2.5)*1.1+Math.sign(i-2.5)*.38
  c.describe({id,node:id,role:'折纸燕',layer:'flock'})
  const size=g.size*(.95+c.random()*.12);b.scale.setScalar(size)
  const start=.08+g.delay*i,phase=c.random()*tau,turn=t=>ease((t-start)/1.03)-ease((t-3.07-(5-i)*g.delay)/1.03)
  key(b,'position',(t,u)=>{
    const f=turn(t),arc=sin(PI*f)
    return [x+s*(.19-.38*f+.45*arc),s*(.48*arc+.07)+.075*sin(3*tau*u+phase),x*.21+s*(1.04-2.08*f)+.035*cos(tau*u+phase)]
  })
  key(b,'quaternion',(t,u)=>q(.13*sin(tau*3*u+phase),s===1?PI+.12:.12,s*.39*sin(PI*turn(t))))
  const tip=[0,.05,.48],breast=[0,-.11,.11],aft=[0,-.025,-.24],keel=[0,.075,-.05]
  for(const side of [-1,1]){
   const n=id+(side>0?'R':'L'),elbow=[side*.105,0,.12],heel=[side*.105,0,-.15],fork=[side*.215,.045,-.535]
   fold(b,n+'paper',[[tip,elbow,keel],[keel,elbow,heel],[keel,heel,aft],[elbow,tip,breast],[heel,elbow,breast],[heel,breast,aft],[aft,heel,fork]],s===1?0x8e1324:0xb52316)
   const wing=add(b,n+'fold');wing.position.set(side*.105,0,0)
   const point=[side*.495,.08,-.235],ridge=[side*.28,.075,.095],flap=[side*.28,.015,-.124]
   fold(wing,n+'blade',[[elbow,ridge,flap],[flap,heel,elbow],[ridge,point,flap]],s===1?0xcc1933:0xea311c)
   fold(wing,n+'under',[[flap,point,heel]],s===1?0xf04843:0xfd643e)
   for(const obj of wing.children)obj.geometry.translate(-side*.105,0,0);key(wing,'quaternion',(t,u)=>q(0,0,side*(.15+.46*sin(tau*5*u+phase)+.31*sin(PI*turn(t)))))
  }
  rules.push({id:'pass'+id,clip:'Sew',kind:'travel',metric:'axis',axis:2,a:id,min:1.95})
  if(s===1)rules.push({id:'clear'+i,clip:'Sew',kind:'bounds',metric:'distance',a:id,b:'larkB'+i,min:.78})
 }
 rules.push({id:'order',kind:'sequence',clip:'Sew',events:Array.from({length:6},(_,i)=>({a:'larkA'+i,metric:'axis',axis:2,when:'below',level:((i-2.5)*1.1+Math.sign(i-2.5)*.38)*.21}))})
 const field={title:'拨动队列',count:6,delay:.115,decay:.19,sites:[{part:'larkA0',input:'gust',label:'拨动领燕',travel:1.04,tap:true},{part:'larkB3',input:'cross',label:'反拨中列',index:3,tap:true}],actions:[]}
 field.sites[0].index=0
 for(let i=0;i<6;i++)for(const s of ['A','B'])for(const side of ['L','R'])field.actions.push({node:'lark'+s+i+side+'fold',index:i,amount:(side==='L'?-1:1)*(s==='A'?1.09:-.61)})
 return {field,viewer:{title:'穿春',name:'RUNNING STITCH',subtitle:'按住领燕，看看身后的翅尖。两行纸燕从左向右交错换边，再从右向左拆开这一针。',camera:[-.13,2.2,1.23],stage:'atelier',accent:'#a23430',focusId:'larkA2',detailId:'larkB3',detailScale:4.2,art:{scale:1.24},defaultClip:'Sew',studyTimes:[0,1.36,2.83,4.4],beats:[[0,'分列'],[.32,'穿针'],[2.69,'换边'],[3.12,'回针'],[5.72,'收拢']],actions:[{clip:'Sew',id:'start',label:'再缝一针',feedback:'从左边第一对开始。',startSec:0,peakSec:1.38}]},
 checks:['larkA0','larkB5'].map(part=>({part,path:'position',times:[0,2.83],min:1.94})),relations:{allClips:true,hz:48,rules}}
}

