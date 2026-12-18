export async function build({T,add,mesh,root,mat,key,q,forma},brief){
const {sin,cos,PI,pow}=Math,tau=2*PI,v=(...x)=>new T.Vector3(...x)
const pearl=mat(0xffe4ae,.24,.21,0xff6822),gold=mat(0xffbd68,.76,.25,0x351604),reed=mat(0x47999b,.44,.34,0x082e37)
const ball=new T.SphereGeometry(1,32,20)
function bead(p,xyz,r,m,id='tip'){
 const b=new T.Mesh(ball,m)
 b.scale.setScalar(r);b.position.copy(xyz)
 if(p.name)add(p,p.name+'_'+id,b)
 else {p.add(b);b.name=id}
 return b
}
function thread(p,fn,r,m,id='vein'){
 const curve=new T.CatmullRomCurve3(Array.from({length:38},(_,i)=>fn(i/37)))
 const o=new T.Mesh(new T.TubeGeometry(curve,48,r,6,false),m)
 if(p.name)add(p,p.name+'_'+id,o)
 else {p.add(o);o.name=id}
}
const core=mesh(root,'core',ball,pearl)
const pulse=t=>pow(.5-.5*cos(t*tau/8),3)
key(root,'position',t=>[0,.072*sin(t*tau/8),0])
key(root,'quaternion',t=>q(.23+.07*sin(t*tau/8),.21*sin(t*tau/8),.055*cos(t*tau/8)))
key(core,'scale',t=>Array(3).fill(.31+.028*sin(t*PI)+.14*pulse(t)))
key(core,'position',t=>[0,.68+.045*sin(t*PI/2)-.36*pulse(t),0])

const ringGeo=(await forma('heart = torus(0.31,0.038) | smooth()')).children[0].geometry
for(let i=0;i<4;i++){const ring=mesh(root,'collar_'+i,ringGeo,gold);ring.position.y=-.074*i;ring.scale.setScalar(i?1.1-i*.15:1)}
function blade(layer,t,u){
 const L=[1.61,1.96,1.55][layer], w=[.43,.43,.27][layer]
 const radius=w*(.05+pow(Math.max(0,sin(PI*pow(t,1.21))),.78))*(1-.18*t)
 return v(u*radius+.09*t*t,L*t,.32*sin(t*PI)-.22*t*t+.18*u*u*sin(PI*t)+.012*cos(u*PI*5)*sin(t*PI))
}
for(let layer=0;layer<3;layer++){
 const p=[],c=[],ix=[],N=42,K=24
 for(let i=0;i<=N;i++)for(let j=0;j<=K;j++){
   const t=i/N,u=j*2/K-1,k=i*(K+1)+j
   p.push(...blade(layer,t,u).toArray())
   const col=new T.Color([0x992645,0x164054,0x082331][layer]).lerp(new T.Color([0xff7866,0x21aaab,0x147683][layer]),Math.min(1,t*1.7)).lerp(new T.Color([0xffebbf,0xc1f4dc,0x6fe9d7][layer]),pow(t,3))
   col.multiplyScalar(.87+.12*cos(u*PI*5)+.09*cos(u*PI*11)).lerp(new T.Color(0xffd19a),.52*pow(Math.abs(u),12))
   c.push(...col.toArray().map(x=>Math.min(1,x)))
   if(i<N&&j<K)ix.push(k,k+1,k+K+1,k+1,k+K+2,k+K+1)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setIndex(ix);g.computeVertexNormals()
 const m=mat(brief.design.obsidian?0x302e43:0xffffff,brief.design.obsidian?.65:.26,.32);m.vertexColors=true
 const count=[9,12,10][layer]
 const axis=new T.Group()
 thread(axis,t=>blade(layer,t,0).add(v(0,0,.008)),.009,gold)
 bead(axis,blade(layer,1,0),.036,pearl)
 for(let a=0;a<count;a++){
   const y=tau*a/count+layer*.29
   const part=mesh(root,'petal_'+layer+'_'+a,g,m)
   part.position.set(.22*sin(y),.04-layer*.078,.22*cos(y))
   const ribs=axis.clone();ribs.traverse(o=>o.name=part.name+'_'+o.name);part.add(ribs)
   key(part,'quaternion',t=>q([.94,1.42,1.83][layer]-[.82,1.09,1.22][layer]*pulse(t)+.083*sin(t*PI/2+y),y,.15+.09*sin(y+t*PI/4)))
 }
}
for(let a=0;a<12;a++){
 const angle=tau*a/12, len=1.22+.68*(.5+.5*sin(angle*5))
 const arm=add(root,'tendril_'+a)
 arm.position.set(.18*sin(angle),-.19,.18*cos(angle))
 const path=t=>v(.17*sin(t*5+angle)*t,-t*len,.18*sin(t*7)+.48*t)
 thread(arm,path,a%2?.012:.021,reed);bead(arm,path(1),.043,pearl)
 for(let n=1;n<5;n++)bead(arm,path(.94-n*.057),.029-n*.003,gold,'dot_'+n)
 key(arm,'quaternion',t=>q(-.22+.27*sin(t*PI/4+angle)+pulse(t)*.36,angle,.2*sin(t*PI/2+angle)))
}
for(let i=0;i<18;i++){
 const a=i*tau/18,r=.41+.054*cos(i*7),h=.52+.18*sin(5*a)
 const path=t=>v(r*sin(a+t*.53)*(.4+.6*t),t*h,r*cos(a+t*.53)*(.4+.6*t))
 thread(root,path,.009,gold,'stamen_'+i);bead(root,path(1),.032,pearl,'pollen_'+i)
}

return {
 viewer:{title:'噬音花',name:'Hushbloom',subtitle:'漂在夜色里，靠吞食噪音发光。',stage:'lagoon',focusId:'core',defaultClip:'Listen_and_swallow',
 hint:'声波由按钮模拟，不使用麦克风。',camera:[.28,.32,1],accent:'#ffd399',
 beats:[[0,'舒展触须'],[1.65,'听见声波'],[3.25,'吞下声音'],[4.8,'缓缓舒展']],
 actions:[{id:'feed',label:'喂它一声',clip:'Listen_and_swallow',startSec:1.65,effect:'inward-wave',feedback:'声波正被吸进花心'}]},
 checks:[{part:'petal_2_3',times:[0,4],min:25},{part:'core',path:'position',axis:1,sign:-1,times:[0,4],min:.25}]
}
}
