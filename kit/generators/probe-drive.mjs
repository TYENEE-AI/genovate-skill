// The input is the desired shoulder angle. Both cartridges solve for the
// actuator in the stationary mount frame, including when driven backwards.
export function cartridge(c,{base,arm,p,id,kind,gold,dark,scale}){
 const {T}=c
 if(!['ram','gears'].includes(kind))throw Error('未知触臂传动 '+kind)
 const at=(a,b,d)=>[a*scale,b*scale,d*scale]
 const metal=c.mat(0xb6c7cd,.86,.22)
 const boss=(o,n,r,h,m,point)=>p(o,n,new T.CylinderGeometry(r*scale,r*scale,h*scale,28),m,point)
 if(kind==='ram'){
  const pivot=at(-.35,.194,0),eye=at(0,.194,.41)
  boss(base,'Clevis',.06,.24,dark,at(-.35,.102,0))
  boss(arm,'Lug',.052,.229,gold,at(0,.117,.41))
  p(arm,'Bracket',new T.BoxGeometry(...at(.166,.067,.1)),dark,at(0,0,.41))
  const body=c.add(base,id+'Barrel'),rod=c.add(base,id+'Piston')
  body.position.fromArray(pivot)
  for(const [obj,sign] of [[body,1],[rod,-1]]){
   const fixed=sign===1
   boss(obj,fixed?'Fork':'Knuckle',.062,.095,metal,[0,0,0])
   boss(obj,fixed?'ForkPin':'KnucklePin',.029,.121,dark,[0,0,0])
   const tube=boss(obj,fixed?'Chamber':'Chrome',fixed?.057:.029,fixed?.376:.354,fixed?dark:metal,at(0,0,sign*(fixed?.233:.225)))
   tube.rotation.x=Math.PI/2
  }
  for(const [i,z] of [.088,.314,.397].entries())boss(body,'Seal'+i,.065,.028,gold,at(0,0,z)).rotation.x=Math.PI/2
  return {kind,pivot,eye,body:body.name,rod:rod.name}
 }
 // 20 degree pressure angle. Sample involute flanks from the base circle.
 function wheel(o,n,teeth,offset,m){
  const r=.008*teeth,geo=involute(T,teeth,offset)
  const q=p(o,n,geo,m,at(0,.159,0));q.rotation.x=-Math.PI/2;q.scale.setScalar(scale)
  boss(o,n+'Race',.065,.018,metal,at(0,.148,0))
  boss(o,n+'Seat',.073,.012,dark,at(0,.134,0))
  boss(o,n+'Spindle',.036,.135,metal,at(0,.17,0))
  boss(o,n+'Washer',.057,.012,dark,at(0,.212,0))
  boss(o,n+'Index',.012,.012,metal,at(r*.705,.209,0))
 }
 const motor=c.add(base,id+'Pinion')
 motor.position.fromArray(at(-.24,0,0))
 boss(base,'Stator',.081,.169,metal,at(-.24,.034,0))
 wheel(arm,'Output',18,0,gold);wheel(motor,'Input',12,.5,dark)
 return {kind,motor:motor.name,ratio:-18/12}
}

export function wristLink(c,{base,arm,end,p,id,span,scale,gold,dark}){
 const {T}=c,radius=.164*scale,offset=.099*scale,height=-.205*scale
 const length=Math.hypot(span,radius-offset),metal=c.mat(0xa7b1ba,.81,.25)
 const rod=c.add(base,id+'ReturnTie')
 rod.position.set(-offset,height,0)
 const pin=(o,name,x,y,z,r,h,m)=>p(o,name,new T.CylinderGeometry(r*scale,r*scale,h*scale,24),m,[x,y,z])
 for(const [i,o,r] of [[0,base,offset],[1,end,radius]]){
  p(o,'Heel'+i,new T.BoxGeometry(r+.052*scale,.037*scale,.062*scale),dark,[-r/2,height+.055*scale,0])
  pin(o,'Shoulder'+i,0,-.102*scale,0,.046,.18,metal)
  pin(o,'Pivot'+i,-r,height+.023*scale,0,.022,.123,gold)
  pin(o,'Bearing'+i,-r,height,0,.046,.048,metal)
  pin(o,'Lock'+i,-r,height-.035*scale,0,.029,.018,dark)
 }
 const bar=pin(rod,'Tie',0,0,length/2,.018,length/scale,metal)
 bar.rotation.x=Math.PI/2
 for(const z of [.09,.17,.83,.91])pin(rod,'Collar'+Math.round(z*100),0,0,length*z,.029,.038,gold).rotation.x=Math.PI/2
 const shell=new T.CylinderGeometry(.088*scale,.088*scale,.045*scale,28,1,true,.05,Math.PI*1.4)
 p(arm,'StopArc',shell,gold,[0,-.135*scale,span])
 // Relief loop from the fixed service socket to the rotating elbow.
 const lines={fixed:[-.087*scale,.287*scale,0],pickup:[0,.287*scale,.64*span],sag:[0,1,0],length:.64*span+.129*scale,segments:[]}
 for(const [i,o,point] of [[0,base,lines.fixed],[1,arm,lines.pickup]]){
  pin(o,'Manifold'+i,point[0],.159*scale,point[2],.026,.266,dark)
  pin(o,'Ferrule'+i,point[0],.275*scale,point[2],.038,.048,gold)
 }
 const g=new T.CylinderGeometry(.013*scale,.013*scale,1,8).rotateZ(Math.PI/2)
 for(let i=0;i<10;i++)lines.segments.push(p(base,'Flex'+i,g,i===1||i===8?gold:dark,[0,0,0]).name)
 return {rod:rod.name,span,radius,offset,length,lines}
}

// Pitch radius .008 × teeth. Keep pitch and scale identical on a meshing pair.
export function involute(T,teeth,offset=0){
 if(!Number.isInteger(teeth)||teeth<10||teeth>96)throw Error('齿数应在 10–96 之间')
  const r=.008*teeth,rb=r*Math.cos(Math.PI/9),rf=r-.019,ra=r+.015
  const inv=x=>Math.tan(x)-x,side=R=>Math.PI/(2*teeth)+inv(Math.PI/9)-inv(Math.acos(rb/R))-.006
  const outline=new T.Shape()
  for(let k=0;k<teeth;k++){
   const a=(k+offset)*2*Math.PI/teeth
   const add=(R,theta,start=false)=>outline[start?'moveTo':'lineTo'](R*Math.cos(theta),R*Math.sin(theta))
   for(const sign of [-1,1]){
    if(sign<0)add(rf,a-side(rb),k===0)
    for(let i=0;i<=6;i++){
     const R=rb+(ra-rb)*(sign<0?i:6-i)/6
     add(R,a+side(R)*sign)
    }
    if(sign>0)add(rf,a+side(rb))
   }
  }
  outline.closePath()
  const hole=new T.Path();hole.absarc(0,0,.037,0,2*Math.PI,true);outline.holes.push(hole)
  return new T.ExtrudeGeometry(outline,{depth:.044,bevelEnabled:true,bevelThickness:.001,bevelSize:.0006,bevelSegments:1,curveSegments:10})
}
