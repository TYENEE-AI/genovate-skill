export function build(c){
 const {root,T,mesh,mat,add,key,q,craft:D,genome:g}=c,{PI,sin,cos,abs,pow}=Math,F=g.detail&&!c.proxy,n=g.layers,tau=PI*2
 const gold=mat(0xf3ba60,.72,.28),brass=mat(0xb76c32,.6,.34),dark=mat(0x132d3a,.31,.39),mist=mat(0xb2e6d7,.19,.22),fire=mat(0xffb45a,.13,.29,0xd55b0e)
 const at=(o,x,y,z)=>{o.position.set(x,y,z);return o}
 const rod=(o,id,m,r,h,x,y,z)=>at(mesh(o,id,new T.CylinderGeometry(r,r,h,12),m),x,y,z)
 const ring=(o,id,r,y,m,w=.018)=>{const a=at(mesh(o,id,new T.TorusGeometry(r,w,6,48),m),0,y,0);a.rotation.x=PI/2;return a}
 const glaze=c.surface('Celadon',(u,v)=>{
   const stria=pow(.5+.5*cos(2*PI*u*17),5),band=v>.86&&v<.888
   return band?[.97,.72,.36,.08,.31,.59,1]:[.052+.18*v+.054*stria,.29+.38*v+.13*stria,.36+.35*v+.12*stria,.084*stria,.2+.16*stria,.24,.84+.12*stria]
 },{size:256,fallback:0x36a69e})
 const wind=c.phrase([0,0],[.4,0],[.8,-.04],[2.45,1.02],[2.93,1],[4.64,1],[6.7,0],[7,0])
 const levels=add(root,'tower')
 rod(levels,'spindle',dark,.12,3.58,0,0,0)
 rod(levels,'lantern',fire,.156,3.29,0,0,0)
 if(F)for(let i=0;i<13;i++){
   const lamp=at(mesh(levels,'lens'+i,new T.SphereGeometry(1,20,12),fire),0,-1.5+.25*i,0)
   lamp.scale.set(.21,.123,.21)
 }
 for(let i=0;i<8;i++)rod(levels,'frame'+i,gold,.013,3.3,.222*cos(tau*i/8),0,.222*sin(tau*i/8))
 for(let i=0;i<16;i++)ring(levels,'led'+i,.222,-1.57+.21*i,brass,.009)
 for(const sign of [-1,1]){
   const o=at(add(levels,'cap'+(sign+1)),0,1.68*sign,0);o.rotation.z=sign<0?PI:0
   ring(o,'end'+(sign+1),.23,0,gold,.036)
   at(mesh(o,'spire'+(sign+1),new T.ConeGeometry(.205,.48,8),brass),0,.228,0)
   at(mesh(o,'sun'+(sign+1),new T.OctahedronGeometry(.066,1),fire),0,.535,0)
 }
 const pt=(u,v)=>{
   const a=2*u-1,w=.282+.718*v
   return [w*a,.153*(1-v)**2+g.flare*(.12+.88*a**4)*v*v-.035*sin(PI*v),w]
 }
 const sheet=c.sheet(c.proxy?10:28,c.proxy?6:16,pt)
 const detail=F?D.zones({group:'Roof',point:pt,tiles:[2,1],cage:.018,grid:[18,16],high:[100,80],size:256,fallback:0x49bfba,
 height:(u,v)=>.004*pow(.5+.5*cos(tau*16*u),6)*sin(PI*v),
 paint:(u,v)=>{
   const flute=pow(.5+.5*cos(tau*16*u),5),line=pow(.5+.5*cos(tau*7*v),14)
   return [.053+.065*flute+.11*v,.3+.34*v+.15*flute,.37+.32*v+.14*flute,line*.05,.21+.14*line,.24,.83+.16*flute]
 }}):null
 for(let i=0;i<n;i++){
   const y=i/(n-1),level=add(levels,'level'+i),w=g.width*(.47+.53*y**.62)
   ring(level,'inner'+i,.252,.012,metal(i),.034)
   if(F)ring(level,'liner'+i,.282*w,.145,brass,.015)
   const sig=t=>wind(t-.126*i)
   key(level,'position',t=>[0,(y-.5)*(1.77+g.rise*(n-1)*sig(t)),0])
   key(level,'quaternion',t=>q(0,i*g.twist+.38*(i%2?1:-1)*sig(t),0))
   for(let k=0;k<4;k++){
     const id=i+'x'+k,o=add(level,'eave'+id);o.rotation.y=k*PI/2
     o.scale.set(w,1,w)
     if(i===n-1&&F)for(const z of detail)mesh(o,z.name+'x'+k,z.geometry,z.material)
     else mesh(o,'tile'+id,sheet,glaze)
     const line=(id,fn,m,r)=>mesh(o,id,c.rail(fn,r,c.proxy?8:24,6),m)
     line('edge'+id,u=>pt(u,1),gold,.013)
     line('corner'+id,v=>pt(0,v),dark,.021)
     line('joist'+id,v=>[0,.09-.15*v,.18/w+(.78-.18/w)*v],brass,.02)
     if(F){
       for(let j=1;j<=3;j++)line('beam'+id+'x'+j,v=>{const [x,y,z]=pt(.25*j,v);return [x,y-.017,z]},dark,.022)
       line('brim'+id,u=>{const [x,y,z]=pt(u,1);return [x,y-.043,z]},mist,.021)
       const bell=at(add(o,'chime'+id),...pt(0,1))
       const len=.16+.05*sin(i*1.5+k)
       rod(bell,'wire'+id,gold,.005,len,0,-len/2,0)
       const drop=at(mesh(bell,'drop'+id,new T.OctahedronGeometry(.032),fire),0,-len,0)
       drop.scale.y=1.95
       key(bell,'quaternion',t=>q(.21*sin(t*tau/4+i),0,.23*sin(t*tau/4+k)))
     }
   }
 }
 function metal(i){return i%2?gold:dark}
 key(levels,'quaternion',t=>q(.035*sin(t*tau/8),.34*sin(t*tau/8),0))
 const beats=[[0,'合檐'],[.45,'风抵井底'],[1.9,'逐层抬升'],[4.25,'天光入井'],[5.16,'井口收窄']]
 return {viewer:{title:'浮井',name:'SKYWELL   /   08',subtitle:'一座没有地面的雨亭。上升气流把青瓷檐片一层层托起，琥珀色的雨滴在檐角停住。',camera:[.36,.29,1],stage:'eclipse',accent:'#73d8c9',glow:.16,art:{scale:1.08,exposure:.82},focusId:'lantern',detailId:'edge'+(n-1)+'x0',detailScale:3.25,defaultClip:'Breeze',peakSec:4.25,beats,actions:[{id:'wake',label:'唤起上升气流',clip:'Breeze',startSec:0,peakSec:4.25,feedback:'井口打开，雨线摇晃'}]},
 checks:[{part:'level0',path:'position',axis:1,sign:-1,times:[0,4.25],min:.13},{part:'level1',times:[0,4.25],min:19}],relations:{hz:30,allClips:true,rules:[{id:'height',kind:'travel',metric:'distance',a:'level0',b:'level'+(n-1),min:.92*g.rise*(n-1),clip:'Breeze'}]}}
}
