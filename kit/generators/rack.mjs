// Local rotary cassette. +X is rack travel, +Z faces the service hatch.
export function rack(ctx,parent,{id,input=id+'Drive',r=.145,length=.69,radius=.215,teeth=18,mat={},cable=true,load=.46}={}){
 const {T,add,mesh,proxy}=ctx
 if(!(r>0&&length>r&&radius>.05&&Number.isInteger(teeth)&&teeth>=10))throw Error('检查曲柄半径、连杆长度和齿距')
 const rim=mat.rim??ctx.mat(0xa6b5ba,.84,.26),dark=mat.dark??ctx.mat(0x273340,.62,.31)
 const bright=mat.bright??ctx.mat(0xcc6730,.63,.29),wire=mat.wire??ctx.mat(0x203637,.16,.46)
 const tau=Math.PI*2,pitch=tau*radius/teeth,count=proxy?16:48
 let n=0
 function put(p,g,m,x,y,z,k){const a=mesh(p,k??id+'M'+ ++n,g,m);a.position.set(x,y,z);return a}
 const box=(p,m,at,size)=>put(p,new T.BoxGeometry(...size),m,...at)
 const axle=(p,m,x,y,z,R,d,N=count)=>{
  const a=put(p,new T.CylinderGeometry(R,R,d,N),m,x,y,z);a.rotation.x=Math.PI/2;return a
 }
 const ring=(p,m,x,y,z,R,d)=>put(p,new T.TorusGeometry(R,d,proxy?5:10,count),m,x,y,z)
 const group=(p,k,x=0,y=0,z=0)=>{const a=add(p,id+k);a.position.set(x,y,z);return a}
 const housing=group(parent,'Frame'),wheel=group(housing,'Wheel'),rod=group(housing,'Rod'),shoe=group(housing,'Shoe')
 const pitchY=.119,center=[length,pitchY+radius,.12],pin=group(housing,'Pinion',...center)
 const size=r+.118
 box(housing,dark,[length*.57,.015,-.041],[length+2*size,.36,.082])
 box(housing,dark,[length,pitchY+.5*radius,-.048],[.18,.18+radius,.09])
 for(const [x,y,R] of [[0,0,size],[length,center[1],radius]]){
  axle(housing,rim,x,y,.008,R*.74,.054);axle(housing,dark,x,y,.056,R*.39,.102)
  ring(housing,bright,x,y,.102,R*.37,.012)
 }
 axle(wheel,dark,0,0,.12,size,.065)
 ring(wheel,rim,0,0,.16,size*.92,.022)
 ring(wheel,bright,0,0,.158,size*.66,.012)
 axle(wheel,rim,0,0,.16,.06,.078)
 for(let i=0;i<8;i++){
  const a=tau*i/8
  axle(wheel,i?rim:bright,Math.cos(a)*size*.79,Math.sin(a)*size*.79,.17,.017,.039,6)
 }
 axle(wheel,bright,r,0,.207,.037,.119)
 box(rod,rim,[length/2,0,0],[length,.062,.043])
 box(rod,dark,[length/2,0,.024],[length*.63,.023,.007])
 for(const x of [0,length]){
  axle(rod,rim,x,0,0,.061,.06)
  ring(rod,dark,x,0,.032,.038,.009)
  axle(rod,bright,x,0,.042,.026,.028,6)
 }
 box(shoe,dark,[0,0,0],[.205,.128,.121]);axle(shoe,rim,0,0,.058,.038,.13)
 for(const side of [-1,1]){
  box(housing,rim,[length,side*.08,.119],[r*2+.28,.024,.083])
  box(shoe,bright,[side*.084,0,.071],[.021,.118,.019])
 }
 // The rack and pinion share one pitch. Chamfer the exposed edges, keep proxy picks cheap.
 function tooth(parent,at,depth,sign){
  if(proxy)return box(parent,bright,at,[pitch*.4,pitch*.49,depth])
  const g=new T.Shape()
  const profile=[[-.293,-.244],[.293,-.244],[.159,.218],[.127,.244],[-.127,.244],[-.159,.218]]
  for(const [i,[x,y]] of profile.entries())g[i?'lineTo':'moveTo'](x*pitch,sign*y*pitch)
  g.closePath()
  const b=Math.min(.002,pitch*.022)
  const shape=new T.ExtrudeGeometry(g,{depth:depth-2*b,bevelEnabled:true,bevelSize:b,bevelThickness:b,bevelSegments:1,steps:1})
  shape.translate(0,0,-depth*.5+b)
  return put(parent,shape,bright,...at)
 }
 const total=2*Math.ceil((r+.065)/pitch)+1
 box(shoe,rim,[0,pitchY-pitch*.39,0],[total*pitch,.041,.059])
 for(let i=0;i<total;i++)tooth(shoe,[(i-(total-1)/2)*pitch,pitchY-.004,0],.064,1)
 axle(pin,dark,0,0,0,radius-pitch*.16,.054)
 ring(pin,rim,0,0,.029,radius*.74,.012)
 for(let j=0;j<teeth;j++){
  const a=(j+.5)*tau/teeth
  tooth(pin,[radius*Math.sin(a),-radius*Math.cos(a),0],.061,-1).rotation.z=a
  if(!proxy&&!(j%3))axle(pin,rim,Math.cos(a)*radius*.56,Math.sin(a)*radius*.56,.034,.013,.015,6)
 }
 axle(pin,rim,0,0,.047,.058,.072)
 box(pin,bright,[0,load/2,.072],[.053,load,.039]);axle(pin,rim,0,load,.077,.057,.063)
 const pickup=[0,load,.104],lines=[]
 if(cable){
  const fixed=[length+.62,center[1]-.16,.224]
  const segments=Array.from({length:proxy?5:12},(_,i)=>{
   const link=group(housing,'Sleeve'+i)
   const m=put(link,new T.CylinderGeometry(.019,.019,1,proxy?5:12),i%4?wire:bright,0,0,0)
   m.rotation.z=Math.PI/2;return link.name
  })
  axle(housing,dark,...fixed,.048,.078)
  box(housing,rim,[fixed[0],fixed[1]/2,.017],[.072,fixed[1]+.04,.08])
  axle(housing,rim,fixed[0],fixed[1],.121,.03,.2)
  lines.push({fixed,pickup,segments,sag:[0,.1,.995],length:Math.hypot(.62+load*Math.sin(r/radius),.16+load)+.046})
 }
 const mechanism={type:'crank',input,offset:0,ease:-.36,x:0,y:0,r,length,wheel:wheel.name,rod:rod.name,shoe:shoe.name,depth:.235,guide:.12,pinions:[{node:pin.name,radius,center,lines}]}
 return {housing,wheel,rod,shoe,pin,mechanism,port:{id:input,label:'传动轴',periodic:true},grip:[0,size*.89,.18],pickup}
}
