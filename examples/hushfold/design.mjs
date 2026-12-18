export function build(c){
 const {T,add,mesh,mat,root,genome:g}=c,{sin,cos,PI}=Math,τ=2*PI
 const set=(o,p)=>{o.position.fromArray(p);return o}
 const group=(p,n,at=[0,0,0])=>set(add(p,n),at)
 const register=(id,label,layer,offset,parent,anchors={})=>c.describe({id,node:id,role:label,layer,anchors,parent,inspect:{label,explode:offset}})
 const verdigris=c.surface('Verdigris',(u,v)=>{
  const a=τ*u,n=.5+.5*sin(73*a+4*sin(5*a)+v*5),line=(.5+.5*cos(τ*9*v+1.8*sin(8*a)+.5*sin(21*a)))**5
  const w=.5+.5*cos(a*4+v*3+sin(a*7))
  const vein=(.5+.5*cos(τ*(v*2.7+.05*sin(a*13)+.06*cos(a*6))))**32
  return [.065+.22*w+.08*line+.45*vein,.27+.32*w+.09*n+.21*vein,.31+.26*w+.078*n+.09*vein,.12*n+.28*line+.15*vein,.38+.16*w,.23+.27*vein,.84+.16*n]
 },{size:512,wrapU:true,relief:.65,fallback:0x478d8c})
 const chalk=c.finish('Sinter',{kind:'nacre',base:[.61,.7,.65],accent:[.97,.9,.71],frequency:10})
 const brass=mat(0xdf9f5e,.62,.29),twine=mat(0xffdda2,.34,.28),dark=mat(0x173636,.46,.31),coral=mat(0xff683b,.22,.25,0x812213)
 const tube=(p,n,fn,r,m,up=[0,0,1],b=42)=>mesh(p,n,c.sweep(b,10,fn,(v,a)=>[r*cos(a),r*sin(a)],up),m)
 const ring=(p,n,r,w,m,z)=>set(mesh(p,n,new T.TorusGeometry(r,w,10,56),m),[0,0,z])
 const disk=(p,n,r,w,z,m)=>{const o=set(mesh(p,n,new T.CylinderGeometry(r,r,w,48),m),[0,0,z]);o.rotation.x=PI/2;return o}
 const gem=(p,n,r,m,at)=>set(mesh(p,n,new T.SphereGeometry(r,28,18),m),at)
 const states=[{id:'effort',op:'mix',from:'reach',with:'lift',weight:.32},{id:'demand',op:'map',from:'effort',gain:1.13,bias:-.13},{id:'sound',op:'lag',from:'demand',riseSec:.09,fallSec:.17},{id:'echo',op:'wave',periodSec:1.5,from:'sound'}],outputs=[]
 const bed=group(root,'bed')
 register('bed','背脊与空腔','structure',[0,0,-.35])
 const curve=(i,u,v,k)=>{
  const a=τ*u, f=(5-i+v*.91)/6, h=sin(a/2)**2, lobe=sin(3*a-.78)+.5*cos(5*a)
  const r=(.34+.94*f+.106*f*lobe)*(1-.13*h*k), ripple=sin(g.flutes*a+2*f+1.2*v)
  return [-.91-.19*f+r*.91*cos(a)+.16*sin(a),.04+.07*f+r*1.12*sin(a),-.35+.14*(1-f)+.118*v+.036*sin(3*a-.8)+(.014+.019*f)*ripple +k*g.depth*h*(.3+v*1.12+.22*ripple)]
 }
 // Each folded sheet and its inlaid line share the same driven boundary.
 for(let i=0;i<6;i++){
  const phase='crest'+i
  states.push({id:phase,op:'delay',from:'echo',delaySec:.05+i*g.delay})
  for(const [pref,begin,end,m] of [['fold',0,1,i%3===0?chalk:verdigris],['lip',.956,1.008,i%3===0?brass:twine]]){
   const id=pref+i,isLip=pref==='lip'
   const point=(u,v,k)=>{const p=curve(i,u,begin+v*(end-begin),k);if(isLip)p[2]+=.004;return p}
   const o=mesh(root,id,c.sheet(c.proxy?72:180,isLip?2:10,(u,v)=>point(u,v,0)),m)
   c.flex(o,[(x,y,z,u,v)=>point(u,v,1)],null)
   register(id,(isLip?'压边':'听褶')+' · '+(i+1),'skin',[0,0,(5-i)*.18],undefined,{seam:point(0,.5,0)})
   outputs.push({part:id,property:'morph.0',from:phase,range:[0,1]})
  }
 }
 for(let i=0;i<6;i++){
  const [x,y,z]=curve(i,0,.4,0)
  const peg=disk(bed,'fix'+i,.045,z+.54,(z-.54)/2,brass);peg.position.x=x;peg.position.y=y
  gem(bed,'knot'+i,.043,brass,[x,y,z])
 }
 const strut=t=>{const p=curve(5-5*t,0,.4,0);return [p[0],p[1],-.54]}
 tube(bed,'beam',strut,.07,dark,[0,1,0])
 disk(bed,'socket',.174,.57,-.26,dark);ring(bed,'seal',.164,.026,brass,-.10)
 const A=1.33,B=1.19,arm=group(root,'arc'),bow=group(arm,'bow',[A,0,0]),tip=group(bow,'tip',[B,0,0])
 register('arc','近弓','structure',[0,.22,.28],undefined,{knee:[A,0,0]})
 register('bow','远弓','structure',[.3,.18,.35],'arc',{end:[B,0,0]})
 register('tip','叩珠','core',[.52,0,.29],'bow',{sensor:[0,0,0]})
 for(const [p,n,L,sgn,r] of [[arm,'a',A,1,.155],[bow,'b',B,-1,.125]]){
  const spine=(t,j)=>[L*t,j*(.026+g.arch*sin(PI*t)**1.2*(j===sgn?1:.48)),sgn*-.045]
  for(const j of [-1,1]){
   const id=n+(j>0?'up':'down')
   mesh(p,id,c.sweep(48,16,t=>spine(t,j),(t,a)=>[(.036+.026*sin(PI*t))*cos(a),(.022+.047*sin(PI*t)**2)*sin(a)],[0,0,1]),j===sgn?chalk:verdigris)
   tube(p,id+'rim',t=>{const z=spine(t,j);z[2]+=.036+.026*sin(PI*t);return z},.009,brass)
  }
  if(!c.proxy)for(let z=0;z<9;z++){
   const t=.245+.064*z,j=sgn,v=spine(t,j)
   gem(p,n+'agate'+z,.012+.004*cos(τ*t),z%3?brass:coral,[v[0],v[1],v[2]+.064])
  }
  tube(p,n+'fibre',t=>[L*t,.016*sin(τ*t),sgn*-.045],.013,brass)
  for(const t of [.147,.853])tube(p,n+'bridge'+Math.round(t*100),u=>{const a=spine(t,-1),b=spine(t,1);return [t*L,a[1]+u*(b[1]-a[1]),a[2]]},.017,twine)
  disk(p,n+'boss',r,.20,0,dark);ring(p,n+'seal',r*.84,.02,brass,.102);disk(p,n+'cap',r*.65,.047,.115,chalk)
  ring(p,n+'groove',r*.36,.009,dark,.14);disk(p,n+'pin',r*.19,.035,.142,brass)
 }
 ring(bow,'rearSeat',.102,.015,brass,-.103)
 disk(bow,'rearCap',.078,.03,-.11,verdigris)
 disk(bow,'rearpin',.028,.03,-.13,brass)
 ring(bed,'rearRoot',.138,.018,brass,-.553)
 disk(bed,'capRoot',.092,.028,-.565,chalk)
 for(let i=0;i<5;i++){
  const a=i*τ/5
  tube(tip,'prong'+i,t=>{const r=.054+.068*sin(t*PI);return [r*cos(a),r*sin(a),-.027+.171*t]},.007,twine)
 }
 disk(tip,'foot',.085,.13,.012,dark)
 for(let i=0;i<3;i++){
  const loop=ring(tip,'crown'+i,.158-i*.023,.011,i===1?twine:brass,.035)
  loop.rotation.x=(i-1)*.87
 }
 gem(tip,'stone',.079,coral,[0,0,.083])
 c.describe({schema:'genovate.artifact/1',controls:[{id:'probe',clip:'Sounding'}],handles:[{part:'tip',control:'probe',input:'reach',inputY:'lift',anchor:'sensor',mode:'ik',axis:[0,0,1],label:'拖动叩珠探听'}]})
 const behavior={schema:'genovate.behavior/1',tickHz:60,inputs:[
 {id:'reach',label:'探出',source:'manual',defaultU:0,track:[[0,0],[.32,0],[1.9,1],[2.48,1],[3.8,.43],[4.8,.84],[5.25,.84],[6.4,0],[9,0]]},
 {id:'lift',label:'抬高',source:'manual',defaultU:.25,track:[[0,.25],[.32,.25],[1.9,.94],[2.48,.94],[3.8,.08],[4.8,.27],[5.25,.27],[6.4,.25],[9,.25]]}],
 states,outputs,chains:[{x:'reach',y:'lift',joints:['arc','bow'],lengths:[A,B],bend:-1,xRange:[.76,2.23],yRange:[-1.04,1.04]}],events:[{signal:'crest0',part:'fold0',text:'外层收声',threshold:.46},{signal:'crest5',part:'fold5',text:'回波抵达空腔',threshold:.46}]}
 const beats=[[0,'伏听水滴'],[.32,'探向高处'],[2.2,'回声入褶'],[3.2,'沿低处复探'],[5.3,'收弓'],[6.8,'余波消散']]
 return {behavior,viewer:{title:'听隙',name:'HUSHFOLD   /   07',subtitle:'拖着叩珠试探洞壁。探得越远、越高，矿褶掀得越深。',stage:'eclipse',accent:'#fac588',glow:0,camera:[.27,.16,1],art:{scale:1.24,mobileScale:1.05},focusId:'tip',detailId:'tip',detailScale:2.5,defaultClip:'Sounding',beats,studyTimes:[0,2.2,2.9,3.8],lab:{markers:[{part:'tip',label:'叩珠'},{part:'bow',label:'折轴'},{part:'bed',at:curve(5,.5,.5,0),label:'空腔'}],shells:['fold0','fold3']},actions:[{id:'listen',clip:'Sounding',label:'探听',feedback:'六层矿褶次第翻起',startSec:.18,peakSec:2.25,beats,control:{label:'探听进度',loop:true,events:beats}}]},
 checks:[{part:'bow',times:[0,2.2],min:1},{part:'fold0',path:'vertex',vertex:c.proxy?693:1719,times:[0,2.25],min:.09}],
 relations:{hz:60,allClips:true,rules:[{id:'returnWave',kind:'sequence',clip:'*',events:[0,2,5].map(i=>({metric:'distance',a:{part:'fold'+i,vertex:c.proxy?693:1719},b:{part:'body',at:curve(i,.5,.9,0)},when:'above',level:.11,minDelay:i?.08:0,maxDelay:1.1}))},{id:'jointSeat',clip:'*',kind:'bounds',metric:'distance',a:{part:'arc',at:[A,0,0]},b:'bow',max:.0001},{id:'tipSeat',clip:'*',kind:'bounds',metric:'distance',a:{part:'bow',at:[B,0,0]},b:'tip',max:.0001},{id:'probeX',clip:'*',kind:'travel',metric:'axis',axis:0,a:'tip',frame:'body',min:1.35},{id:'probeY',clip:'*',kind:'travel',metric:'axis',axis:1,a:'tip',frame:'body',min:1.6}]}}
}
