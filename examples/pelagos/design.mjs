export function build(c){
 const {T,root,mat,key,q,mech:m,genome:g,body:{tau,wave},direction}=c,{sin,cos,sqrt,PI}=Math
 const {group,part,pod,joint,line,armor,axle,plate}=m
 const china=m.alloy('porcelain','cast',[.72,.88,.86],.19,.3),brass=m.alloy('brass','turned',[.81,.49,.21]),ink=mat(0x112c42,.46,.25),light=mat(0xbafff5,.1,.18,0x2be6d5),ridge=mat(0x1c6676,.53,.22),mist=mat(0x46b1ac,.09,.21)
 mist.transparent=true;mist.opacity=.49;mist.depthWrite=false
 const H=direction==='sail'?1.58:direction==='glide'?.68:1,W=direction==='glide'?1.32:1
 const N=11,origin=2.1,dz=.46,spine=part(root,'spine','节状压力脊'),bones=[],skins=[]
 const groups=[{id:'spine',parts:['spine'],nodes:['tissue'],fixed:true,label:'压力脊与软组织'}]
 const width=z=>.105+.66*Math.exp(-((z-1.06)**2)/2.58)
 for(let i=0;i<N;i++){
  const b=c.bone(bones.at(-1)??spine,'b'+i,[0,0,i?-dz:origin]);bones.push(b)
  const w=width(origin-dz*i)
  axle(b,'drum'+i,i%3?ink:brass,w*.67,.375,[0,0,0]).rotation.x=PI/2
  axle(b,'band'+i,light,w*.68,.046,[0,0,-.175]).rotation.x=PI/2
  if(i===10)continue
  const id='rib'+i,cap=part(b,id,'第'+(i+1)+'节鳃弓',[0,0,0],'shell')
  const h=(w*.72+.145)*H
  armor(cap,'shell'+i,i===4?brass:china,[0,.045,0],[(w+.115)*W,h,.374],1.31,.052)
  for(const s of [-1,1]){
   const mark=s>0?'star':'port'
   line(cap,mark+i,brass,[[s*.29*w*W,h,-.085],[s*.71*w*W,h*.83,-.115],[s*(w+.115)*W*.937,h*.36,-.119]],.017)
   if(i!==3)pod(b,mark+'L'+i,light,[s*w*W*.86,-h*.18,0],[.045,.034,.095])
  }
  if(i<7){
   const h1=(.18+.44*sin((i+1)*PI/8))*g.crown*H
   plate(cap,'dorsal'+i,i%3?ridge:brass,(u,v,t)=>[t,h*.94+u*h1,-.42*u+(.5-v)*(.275-.249*u)],.045,9,4)
  }
  groups.push({id,parts:[id],label:'鳃弓 '+(i+1),axis:[0,1,(3.5-i)*.185],travel:[.155,.26]})
 }
 const geo=new T.SphereGeometry(1,c.proxy?28:72,c.proxy?18:42),pos=geo.attributes.position
 geo.rotateX(PI/2)
 for(let i=0;i<pos.count;i++){
  const t=pos.getZ(i),z=t*2.87-.115,r=width(z)/sqrt(Math.max(.26,1-.9*t*t))
  pos.setXYZ(i,pos.getX(i)*r*W,pos.getY(i)*r*.7*H,z)
 }
 geo.computeVertexNormals()
 c.skin(root,'tissue',geo,mist,bones,(x,y,z)=>{
  const t=Math.max(0,Math.min(N-1,(origin-z)/dz)),j=Math.floor(t)
  return j===N-1?[[j,1]]:[[j,1+j-t],[j+1,t-j]]
 })
 const head=part(bones[0],'rostrum','共鸣吻舱',[0,0,.36])
 pod(head,'head',ink,[0,-.015,.015],[.52*W,.345,.53],-.12)
 armor(head,'lid',china,[0,.04,-.023],[.625*W,.39,.73],1.43,-.38)
 for(const s of [-1,1]){
  const l=s<0?'L':'R'
  line(head,'jaw'+l,brass,[[s*.5*W,0,-.15],[s*.51*W,-.075,.17],[s*.32*W,-.09,.46],[0,-.085,.53]],.025)
  pod(head,'eye'+l,light,[s*.464*W,.014,.205],[.048,.055,.134])
  for(let i=0;i<5;i++)line(head,'comb'+l+i,ridge,[[s*(.06+i*.065),-.1,.42-i*.03],[s*(.1+i*.058),-.31,.43-i*.04],[s*(.13+i*.042),-.38,.13-i*.041]],.017)
 }
 groups.push({id:'head',parts:['rostrum'],axis:[0,0,1],label:'共鸣吻舱'})
 const fins=[],tails=[]
 for(const s of [-1,1]){
  const l=s<0?'L':'R',fin=part(bones[3],'fin'+l,'胸鳍与腕轴',[s*.91*W,-.185,0]),tail=part(bones.at(-1),'tail'+l,'尾叶',[s*.055,0,0])
  axle(bones[3],'trunnion'+l,brass,.044,.324,[s*.65*W,-.185,0]).rotation.z=PI/2
  joint(fin,'wrist'+l,.123,ink,brass)
  for(const [o,len,sweep,chord] of [[fin,g.span*(direction==='sail'?1.16:direction==='glide'?2.85:1.96),1.27,.82],[tail,1.05,.73,.6]]){
   const field=(u,v,d=0)=>[s*len*u,d-.11*sin(PI*u)+.26*u**3+.063*sin(v*PI)*sin(u*PI),-sweep*(.32*u+.68*u*u)+(.44-v)*chord*(.34+.81*sin(PI*u**.7))*(1-.81*u)]
   plate(o,o.name+'Web',o===tail?ridge:china,field,.048)
   for(const [k,v] of [.02,.19,.75].entries())line(o,o.name+'Ray'+k,k?ridge:brass,Array.from({length:8},(_,j)=>field(j/7,v,.02)),k?.012:.024)
   if(o===fin)pod(o,'tip'+l,light,field(1,0),[.07,.04,.07])
  }
  fins.push(fin);tails.push(tail)
  groups.push({id:'fin'+l,parts:['fin'+l],label:'胸鳍',axis:[s,-.74,0]},{id:'tail'+l,parts:['tail'+l],label:'尾叶',axis:[s,0,-.52]})
 }
 function swim(k){
  key(spine,'position',(_,u)=>[.12*sin(tau*u)*k,.26*cos(tau*u)*k,0])
  key(spine,'quaternion',(_,u)=>q(-.21*k*sin(tau*u),.36*k*sin(tau*u)**3,.22*k*cos(tau*u)))
  bones.forEach((b,i)=>key(b,'quaternion',(_,u)=>q(k*g.surge*(.018+.015*i)*wave(u,i,N,{cycles:2,lag:1.17}),.046*k*sin(tau*u-i*.49),0)))
  for(const [i,f] of fins.entries()){
   const s=2*i-1
   key(f,'quaternion',(_,u)=>q(.24*sin(tau*u)*k,s*.18*cos(tau*u)*k,s*(.45*k/g.span)*sin(tau*u-.66)))
   key(tails[i],'quaternion',(_,u)=>q(.34*sin(2*tau*u-1)*k,0,s*.12*k*cos(2*tau*u)))
  }
 }
 swim(1);c.motion('Float',6,()=>swim(.31))
 const actions=['Dive','Float'].map((clip,i)=>({clip,id:clip.toLowerCase(),label:i?'悬停':'潜行转向',startSec:0,peakSec:1.5,feedback:i?'留意尾鳍的余波。':'脊柱逐节弯曲，左鳍压水转弯。',beats:i?[[0,'随流上浮'],[2,'收鳍']]:[[0,'换气'],[1.5,'侧倾下潜'],[3,'推尾'],[4.5,'折返']]}))
 return {viewer:{title:'潮骨鲸',name:'PELAGOS',subtitle:'海沟里的潮汐听诊器。乳白鳃弓下，脊波从吻端一路传到尾叶。',stage:'eclipse',accent:'#6ff6da',camera:[.72,.87,1],art:{scale:1.12,mobileScale:1.01},focusId:'spine',detailId:'rostrum',detailScale:3,defaultClip:'Dive',peakSec:1.5,actions,beats:actions[0].beats},checks:actions.map(({clip})=>({clip,part:'spine',times:[0,1.5],min:.09})),inspection:{schema:'genovate.inspection/1',global:{reference:'spine',strategy:'chain',direction:[.84,.94,.46],groups,pose:{clip:'Dive',time:0},labels:['head','rib2','rib6','finR','tailR']}}}
}