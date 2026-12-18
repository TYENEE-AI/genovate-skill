// Removable split cheek with an open inspection window and captive gland.
// All dimensions in the arm frame; the same profile is used for the lining.
export function servicePack(c,arm,name,{skin,rib,alloy,inlay,accent},fork=false){
 const {T,mech:{group,place,line,axle},fab:{block}}=c
 const base=group(arm,name,.53,.016,.177)
 const lid=group(base,name+'Lid',0,0,.066)
 const seat=group(base,name+'Seal',0,0,.044)
 const clamp=group(base,name+'Lock',0,0,.112)
 function rounded(path,x,y,w,h,r){
  const a=x-w/2,b=x+w/2,l=y-h/2,u=y+h/2
  path.moveTo(a+r,l);path.lineTo(b-r,l);path.quadraticCurveTo(b,l,b,l+r)
  path.lineTo(b,u-r);path.quadraticCurveTo(b,u,b-r,u)
  path.lineTo(a+r,u);path.quadraticCurveTo(a,u,a,u-r)
  path.lineTo(a,l+r);path.quadraticCurveTo(a,l,a+r,l)
  return path
 }
 function profile(parent,key,w,h,mat,depth,allowance){
  const plate=rounded(new T.Shape(),0,0,w,h,.056)
  for(const x of fork?[-.119,.119]:[0]){
   plate.holes.push(rounded(new T.Path(),x,0,(fork?.177:.426)+allowance,.113+allowance,.032))
  }
  for(const x of [-.29,.29])for(const y of [-.081,.081]){
   const path=new T.Path();path.absarc(x,y,.019,0,2*Math.PI,true);plate.holes.push(path)
  }
  const g=new T.ExtrudeGeometry(plate,{depth,bevelSegments:2,bevelThickness:.003,bevelSize:.003,curveSegments:c.proxy?3:7})
  g.computeBoundingBox()
  const uv=g.attributes.uv,pos=g.attributes.position
  for(let i=0;i<pos.count;i++)uv.setXY(i,.5+pos.getX(i)/(w+.02),.5+pos.getY(i)/(h+.02))
  place(parent,name+key,g,mat)
 }
 profile(base,'Frame',.704,.284,alloy,.042,.028)
 profile(seat,'Liner',.683,.271,rib,.015,.014)
 const paint=skin.clone()
 paint.userData.contactBand={axis:'u',center:.79,width:.047,start:.09,end:.91}
 profile(lid,'Hatch',.692,.275,paint,.032,0)
 for(let i=0;i<2;i++){
  const y=(i-.5)*.059
  line(base,name+'Feed'+i,i?accent:inlay,[[-.212,y,-.01],[-.14,y,.006],[.14,y,.006],[.212,y,-.01]],.013,14)
  for(const sign of [-1,1]){
   const k=i+(sign>0?'p':'n')
   const port=group(base,name+'Clamp'+k,sign*.158,y,.006)
   port.rotation.z=Math.PI/2
   axle(port,name+'Port'+k,alloy,.022,.038,[0,0,0],.014)
   const bolt=group(clamp,name+'Stud'+k,sign*.29,(i-.5)*.162,0)
   bolt.rotation.x=Math.PI/2
   axle(bolt,name+'Pin'+k,alloy,.013,.121,[0,-.064,0])
   axle(bolt,name+'Cap'+k,rib,.034,.014,[0,-.005,0],.014)
   block(bolt,name+'Cut'+k,[.046,.005,.007],.001,accent,[0,.004,0])
  }
 }
}
