import {details} from './parts/details.mjs'
const {sin,cos,PI,min,max,sqrt}=Math
export function build(ctx,brief){
 const {root,mesh,sweep,reference:r,surface,key,q,art}=ctx
 const {shell}=art()
 const glaze=surface('Ivory',(u,v)=>{const k=.007*sin(102*u+8*cos(28*v));return [.91+k,.845+k,.716+k,k,.31,.095,1]},{wrapU:true,fallback:0xe6d9bc})
 const plain=brief.design.baseline,refined=!plain&&brief.design.detail!==false
 const gain=r.frontWidth?(r.frontWidth/r.width)**.22:1
 function section(u){
   const p=r.at(u)
   if(plain)return {x:p.x,y:-.1,ry:.318*sqrt(max(0,1-(2*u-1)**2)),rz:.31*sqrt(max(0,1-(2*u-1)**2))}
   const a=r.at(u-.008),b=r.at(u+.008)
   const avg=k=>(a[k]+2*p[k]+b[k])/4
   const ry=avg('ry'),rz=u>.156&&u<.325?ry*.989:avg('rz')
   return {x:p.x,y:avg('y'),ry,rz:rz*gain}
 }
 const end=plain?1:.812
 const hull=sweep(120,48,v=>[r.length*(end*v-.5),0,0],(v,a)=>{
   const {y,ry,rz}=section(v*end)
   const d=refined?min(.016,ry*.22,rz*.22):0
   return [y+(ry-d)*cos(a),(rz-d)*sin(a)]
 })
 const anchors=[0,.323,.422,.507,.582,.647,.704,.757,.805]
 const chain=[]
 for(const [i,u] of anchors.entries()){
   chain.push(ctx.bone(chain.at(-1)??root,'spine'+i,[i?4*(u-anchors[i-1]):-2,0,0]))
 }
 function weights(x){
   const u=x/4+.5,i=anchors.findIndex(a=>a>u)
   if(i<=0)return [[i===0?0:anchors.length-1,1]]
   const f=refined?max(0,1-(anchors[i]-u)/.021):(u-anchors[i-1])/(anchors[i]-anchors[i-1])
   return [[i-1,1-f],[i,f]]
 }
 ctx.skin(root,'mantle',hull,refined?ctx.mat(0x24292d,.39,.49):glaze,chain,weights)
 const fluke=ctx.bone(chain.at(-1),'fluke',[0,0,0])
 const tailPivot=4*(anchors.at(-1)-.5)
 const tail=sweep(108,28,v=>[0,(v-.5)*r.height,0],(v,a)=>{
   const [l,h]=r.row(1-v,.773)
   return [(l+h)/2-tailPivot+(h-l)/2*cos(a),(.005+.026*sin(PI*v)**.65)*sin(a)]
 },[1,0,0])
 mesh(fluke,'luna',tail,shell)
 const fins=[]
 for(const side of [-1,1]){
   const pivot=ctx.bone(chain[0],side>0?'chestR':'chestL',[.76,-.2,side*.235*gain])
   fins.push(pivot)
   const fin=sweep(40,18,v=>[0,0,side*(.235+.27*v)*gain],(v,a)=>{
     const width=.188*(.018+sin(PI*v)**.72)
     return [-.205-.154*v+.04*sin(a)*sin(PI*v),side*(1.42-.65*v**1.55+width*cos(a))]
   })
   fin.translate(1.24,.2,-side*.235*gain)
   mesh(pivot,side>0?'finR':'finL',fin,shell)
 }
 if(refined)details(ctx,{glaze,chain,anchors,fins,fluke,tailPivot,r,section,design:brief.design})
 const actions=[],checks=[]
 function animate(clip,id,label,feedback,duration,peak,beats,wave){
   function tracks(){
     chain.slice(1).forEach((b,i)=>key(b,'quaternion',(_,u)=>q(0,wave(u,i),0)))
     key(fluke,'quaternion',(_,u)=>q(0,wave(u,8)*1.6,0))
     fins.forEach((b,i)=>key(b,'quaternion',(_,u)=>q((i?1:-1)*wave(u,0)*2,0,0)))
   }
   if(!actions.length)tracks()
   else ctx.motion(clip,duration,tracks)
   actions.push({id,clip,label,feedback,startSec:0,peakSec:peak,beats})
   checks.push({clip,part:'mantle',path:'skinVertex',vertex:118*49,times:[0,peak],min:.13})
 }
 animate('Swim','swim','巡游','沿着水纹游去',5,1,[[0,'循流'],[2.5,'摆尾']],(u,i)=>(.056+.011*i)*sin(4*PI*u-i*.56))
 animate('Coil','coil','蓄潮','鳍尖收拢，脊节依次弓起',3,1.5,[[0,'收鳍'],[1.5,'蓄满'],[2.4,'舒展']],(u,i)=>(.19+.009*i)*sin(PI*u)**2)
 animate('Surge','surge','放潮','潮水从月牙尾溢出',2,.72,[[0,'回身'],[.72,'振尾'],[1.4,'余浪']],(u,i)=>-.225*sin(PI*u)**2*sin(PI*3*u-i*.38-1.05))
 return {viewer:{title:'汐瓷',name:'TIDE  /  01',subtitle:'一尾白瓷，藏着整片潮汐。',stage:'atelier',accent:'#b96334',camera:[-.44,.32,1],art:{scale:1.17,exposure:.79},detailScale:4.2,focusId:'fluke',detailId:'chestR',studyTimes:[0,.625,1.25,1.875],peakSec:1,defaultClip:'Swim',beats:actions[0].beats,actions},checks}
}
