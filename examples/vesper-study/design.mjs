export function build(c){
 const {T,root,reference:r,fab:f,mesh,key,q}=c,{sin,cos,PI}=Math
 const shell=c.finish('Abyss',{base:[.045,.074,.185],accent:[.023,.677,.709],frequency:11,size:512})
 const amber=c.finish('Amber',{kind:'vein',base:[.99,.46,.062],accent:[.64,.184,.01],frequency:14})
 amber.emissive.setHex(0x742603)
 const gold=c.mat(0xe69738,.66,.27,0x492405),ink=c.mat(0x102038,.32,.32),light=c.mat(0xffb345,.21,.26,0xba550a)
 const line=(p,id,m,d,fn,n=48)=>mesh(p,id,c.sweep(c.proxy?12:n,c.proxy?4:7,fn,(t,a)=>[d*cos(a),d*sin(a)]),m)
 const frame=f.piece(root,'hinge','siphon')
 frame.position.set(-1.44,-.092,0)
 const clock=c.score(7,[[0,0],[.45,0],[2.18,1],[3.66,.93],[5.19,0],[7,0]])
 const open=clock.layer({anticipation:.18,lead:.23,inertia:.19}),base=clock.layer({delay:.18,inertia:.22,gain:-.155})
 const lip=.038
 let lower
 for(const s of [1,-1]){
   const id=s>0?'upper':'lower',o=f.piece(frame,id,'valve')
   if(s<0)lower=o
   const point=(u,v,k=0)=>{
     const a=(u-.5)*PI,profile=r.at(.014+.972*v),e=sin(PI*v)
     const fold=.012*(cos(20*PI*u+2.4*sin(v*PI))-.35)*e
     const h=profile.ry*c.genome.height*(s===1?1.168:.774)
     return [profile.x+1.44,profile.y+.092-.088*e+s*((h+fold+k)*cos(a)+lip*e),profile.z+(profile.rz*c.genome.beam*(.32+.68*r.frontWidth/r.width)+fold+k)*sin(a)]
   }
   mesh(o,id+'Shell',c.sheet(c.proxy?24:100,c.proxy?28:94,point),shell)
   if(!c.proxy)mesh(o,id+'Liner',c.sheet(56,63,(u,v)=>point(u,v,-.013)),ink)
   for(let j=0;j<=10;j++){
     const side=j===0||j===10
     line(o,id+'Rib'+j,side?light:gold,side?.012:.005,v=>point(side?j/10:(j-.38*sin(PI*v))/10,v,.004),72)
   }
   for(const end of [0,1])line(o,id+'Cap'+end,gold,.009,u=>point(u,end))
   key(o,'quaternion',t=>q(0,0,s>0?.476*open(t):base(t)))
 }
 const organ=f.piece(lower,'organ','combBed')
 const pearl=mesh(organ,'reservoir',new T.SphereGeometry(1,48,24),ink)
 pearl.position.set(1.41,-.105,0);pearl.scale.set(1.17,.154,.447)
 for(const s of [-1,1]){
   const track=u=>[.43+1.984*u,-.048,s*.301*sin(PI*(16*u+2)/20)]
   line(organ,s===1?'bedA':'bedB',gold,.023,track)
   line(organ,s===1?'stemA':'stemB',ink,.041,u=>{const [x,y,z]=track(u);return [x,y-.036,z]})
 }
 const detail=r.details.comb8
 const left=v=>{const [x,,y]=detail.profile(v);return [x*c.genome.comb,y,0]}
 const right=v=>{const [,x,y]=detail.profile(v);return [x*c.genome.comb,y,0]}
 const leaf=c.sail({left,right,bow:v=>.023*sin(PI*v),ripple:v=>.003*sin(PI*v),pleats:4,cols:16,rows:58})
 for(let i=0;i<17;i++){
   const x=.43+.124*i,e=sin(PI*(i+2)/20)
   for(const row of [0,1]){
     const id=(row?'back':'comb')+i,o=f.piece(organ,id,'filter')
     o.position.set(x+.002,-.048,(row?-1:1)*.301*e)
     o.scale.setScalar(.62+.38*e)
     mesh(o,id+'Veil',leaf.geometry,amber)
     line(o,id+'Vein',light,.005,v=>leaf.point(.48,v),31)
     const lag=clock.layer({delay:.36+.036*i+.085*row,inertia:.29,damping:.55,counter:base,compensation:.4})
     key(o,'quaternion',t=>q((row?-1:1)*.37*lag(t),0,1.36-(1.18+.13*e)*lag(t)))
   }
 }
 const beats=[[0,'静水闭壳'],[.5,'热流抵达'],[1.1,'滤梳依次竖起'],[3.3,'交换微粒'],[4.4,'余流退去'],[6,'平静']]
 const event=(a,b,level)=>({metric:'angle',a,b,when:'above',level})
 return {viewer:{title:'夜航梭',name:'VESPER  /  HADAL',subtitle:'没有眼睛，也没有嘴。涌过的热流掀起双壳，琥珀色的滤梳沿流向逐片起身。',stage:'atelier',art:{scale:1.16,exposure:1},accent:'#157676',camera:[.39,.36,1],focusId:'organ',detailId:'comb8',detailScale:3.7,defaultClip:'Filter',peakSec:2.95,beats,actions:[{id:'filter',label:'引入热流',clip:'Filter',feedback:'热流先抵达铰合端',startSec:0}]},
 checks:[{part:'upper',times:[0,2.8],min:23},{part:'comb8',times:[0,3.1],min:65}],
 relations:{allClips:true,hz:60,rules:[{id:'wave',kind:'sequence',clip:'Filter',events:[event('upper','hinge',9),event('comb0','organ',30),event('comb16','organ',30)]},{id:'mouth',kind:'travel',clip:'Filter',metric:'distance',a:{part:'upper',at:[2.8,0,0]},b:{part:'lower',at:[2.8,0,0]},min:1.49}]}}
}
