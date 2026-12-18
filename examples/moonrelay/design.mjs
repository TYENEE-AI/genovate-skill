export async function build(c){
 const {T,root,mesh,add,mat,key,q}=c,{sin,cos,PI:P,exp,abs,pow}=Math
 const brass=mat(0xf4c873,.48,.32),black=mat(0x103443,.22,.34),pearl=mat(0xbcf5db,.27,.28),warm=mat(0xff9242,.19,.19,0xde3904),gold=mat(0xffef99,.14,.21,0xff7809),blue=mat(0x278887,.22,.38)
 const enamel=c.surface('Tide',c.craft.Tide,{size:512,relief:1.4,fallback:0x308783})
 const at=(o,v)=>{o.position.set(...v);return o}
 const unit=new T.SphereGeometry(1,20,12)
 const ball=(p,id,v,s,m)=>{let o=at(mesh(p,id,unit,m),v);o.scale.set(...s);return o}
 const cord=(p,id,fn,r,m,n=22)=>mesh(p,id,new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({length:n+1},(_,i)=>new T.Vector3(...fn(i/n)))),n,r,7,false),m)
 const part=(o,role,layer,parent)=>c.describe({id:o.name,node:o.name,role,layer,parent})
 const path=(k,y=0,z=0)=>[.8*(k-4),.64*c.genome.tide*sin((k-4)*.86)+.19*(k-4)+y,.35*cos(k*.82)+z]
 const track=add(root,'lace');part(track,'共生索','root')
 for(let s of [-1,1]){
  let f=s===1?'A':'B'
  cord(track,'rope'+f,v=>path(8*v,.117*s,0),.074,black,92)
  cord(track,'rim'+f,v=>path(8*v,.118*s,.065),.026,brass,92)
  cord(track,'silk'+f,v=>path(8*v,.18*s+.033*sin(16*P*v),-.018),.025,blue,104)
  for(let side of [-1,1]){
   let j=side===1?8:0,h=f+j
   let w=add(track,'curl'+h);at(w,path(j,.117*s,0))
   let curve=v=>[side*(.79*v+.31*sin(4.72*v)),s*(1.06*v-.25*sin(5*v)),.25*sin(5*v)+.18*v]
   mesh(w,'thread'+h,c.sweep(35,8,curve,(v,a)=>[(.055-.048*v)*cos(a),(.055-.048*v)*sin(a)]),blue)
   ball(w,'clasp'+h,curve(1),[.042,.067,.04],brass)
   key(w,'quaternion',(t,u)=>q(s*.18*sin(4*P*u+j),0,.09*sin(2*P*u+j)*s))
  }
 }
 const flow=c.phrase([0,0],[.44,0],[1.3,.8],[2.4,2.55],[3.4,4.25],[4.6,6.25],[5.62,8],[6.38,8],[7.4,6.25],[8.6,4.25],[9.6,2.55],[10.7,.8],[11.56,0],[12,0])
 const egg=add(root,'egg');part(egg,'随潮的卵囊','brood')
 ball(egg,'amber',[0,0,0],[.265,.25,.263],warm)
 for(let k=0;k<6;k++){
  let a=P*k/3
  cord(egg,'seam'+k,v=>[.264*sin(P*v)*cos(a+.8*v),.252*cos(P*v),.264*sin(P*v)*sin(a+.8*v)],.009,gold,18)
 }
 ball(egg,'cap',[0,.248,0],[.068,.027,.068],gold)
 key(egg,'position',t=>path(flow(t),0,.462+.024*cos(flow(t)*2*P)))
 key(egg,'quaternion',t=>q(.21*flow(t),.94*flow(t),.32*flow(t)))
 let rules=[],checks=[]
 for(let j=0;j<=8;j++){
  const pod=at(add(track,'pod'+j),path(j));part(pod,'育卵节','shell','lace')
  ball(pod,'saddle'+j,[0,0,.036],[.29,.183,.139],black)
  ball(pod,'cradle'+j,[0,0,.128],[.196,.098,.068],blue)
  for(let s of [1,-1]){
   const f=(s===1?'d':'v')+j,o=at(add(pod,f),[0,s*.135,.033]);part(o,'护卵瓣','leaf',pod.name)
   let L=(1.16+.26*sin(j*1.38+s*.53)+.1*s+.15*cos(3*j))*c.genome.length
   const surface=(u,v)=>{
    let a=u*2-1,h=cos(14*P*u),w=.107+.238*sin(2.36*v)+.011*v
    return [a*w+.118*v*v,s*v*(L-.29*a*a+.04*h*v*v),-.182*sin(P*v)*(1-.84*a*a)+.025*h*v+.1*a*v*v]
   }
   mesh(o,'valve'+f,c.craft.plate(surface,{rows:24,cols:42,reverse:s<0,depth:.022,edge:.003}),enamel)
   cord(o,'lip'+f,u=>surface(u,1),.014,brass,56)
   for(let i=0;i<=2;i++)cord(o,'vein'+f+'k'+i,v=>surface(i*.5,v),i===1?.008:.013,i===1?pearl:brass)
   ball(o,'joint'+f,[0,0,0],[.169,.085,.091],blue)
   for(let i=0;i<3;i++){
    let a=(i+2.5)/7
    ball(o,'spore'+f+'k'+i,surface(a,.86),[.024,.034,.023],brass)
   }
   const brush=at(add(o,'brush'+f),surface(.5,1))
   const l=.28+.12*cos(j*2.14+s)+.065*s
   for(let n=-1;n<=1;n++){
    let tip=v=>[n*.126*v-.12*v*v,s*l*(1-.31*abs(n))*v,.09*sin(v*4+n*.48)*v-.12*v*v]
    let name=f+'n'+(n+1)
    mesh(brush,'fringe'+name,c.sweep(13,7,tip,(v,a)=>[(.017-.012*v)*cos(a),(.021-.014*v)*sin(a)]),n?blue:brass)
    ball(brush,'filament'+name,tip(1),[.019,.033,.019],n?pearl:gold)
   }
   key(brush,'quaternion',(t,u)=>q(s*(c.genome.fins*.31*sin(u*6*P-.8*j)+.28*cos(.9*flow(t)-j)),0,.24*sin(4*P*u+.9*j)))
   const fold=t=>exp(-(((flow(t)-j)/1.04)**2))
   key(o,'quaternion',(t,u)=>q(s*(.16+.09*sin(j+4*P*u)+1.15*fold(t)),0,0))
   rules.push({id:'swing'+f,clip:'*',kind:'travel',metric:'angle',a:f,b:pod.name,from:j===1?3:0,min:51},{id:'root'+f,clip:'*',kind:'bounds',metric:'distance',a:f,b:{part:pod.name,at:[0,s*.135,.033]},max:.002})
  }
 }
 for(let [i,from] of [[0,0],[1,6]])rules.push({id:'wave'+i,kind:'sequence',clip:'Relay',from,to:from+6,events:(i?[7,6,5,4,3,2,1]:[1,2,3,4,5,6,7]).map((j,k)=>({metric:'axis',a:{part:'d'+j,at:[0,1,0]},frame:'pod'+j,axis:2,when:'above',level:.85,...(k?{minDelay:.21,maxDelay:1.1}:{})}))})
 checks.push({part:'egg',path:'position',axis:0,times:[0,6],min:6.2},{part:'d4',times:[0,3.25],min:55},{part:'v4',times:[0,3.25],min:55})
 return {viewer:{title:'递月贝',name:'LUNARIA  /  IX',subtitle:'潮水推着金卵往返。哪一节触到了它，哪一对贝瓣就合起护送。',stage:'lagoon',accent:'#ffbf63',glow:.4,focusId:'egg',detailId:'egg',detailScale:3.5,camera:[.18,.145,1],art:{scale:1.31,mobileScale:1.05,exposure:.97},defaultClip:'Relay',peakSec:3.25,studyTimes:[0,1.95,3.25,5.93],inspections:[{part:'pod4',time:3.25,scale:4,direction:[1,.14,.34]},{part:'d3',time:.1,scale:3.7,direction:[.12,.35,1]},{part:'pod2',time:2.1,scale:3.8,direction:[-.42,.2,-1]}],beats:[[0,'左端抱卵'],[.48,'顺潮接力'],[3.2,'合瓣护送'],[5.65,'潮水停顿'],[6.38,'回潮反向接力'],[11.52,'回到左端']],actions:[{id:'tide',clip:'Relay',label:'模拟潮汐',feedback:'金卵穿过九对贝瓣，再随回潮折返',startSec:0,peakSec:3.25}]},checks,relations:{hz:30,allClips:true,rules}}
}



