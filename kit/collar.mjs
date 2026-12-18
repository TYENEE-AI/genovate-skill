// Closed section around a real through-bore. Axis +Y, origin at the seat centre.
// Shared by a shaft bearing, a membrane cuff or the mouth of a vessel.
export function collar(ctx,parent,id,{role='support',radius:r=1,bore=.44,depth=.48,side,palette=0,material,accent}={}){
 const T=ctx.T,s=ctx.style(role,palette),name=s.name
 const port=ctx.recipe({role,id,port:'bore',side})
 const h=port?.widthRatio??depth
 if(!(r>0&&h>.06&&h<=3&&bore>.05&&bore<.85))throw Error('检查套圈内孔、外径和厚度')
 const root=ctx.add(parent,id),body=material??ctx.mat(s.shell,s.metal,s.roughness),trim=accent??ctx.mat(s.frame,.68,.33)
 const e=Math.min(.25,s.edge,h*.24,(1-bore)*.45)
 const section={
  industrial:[[1,-.48],[1,-.23],[.86,-.2],[.86,.3],[.95,.32],[.95,.47]],
  organic:[[.78,-.46],[.93,-.33],[1,-.05],[.96,.23],[.87,.42],[.74,.51]],
  biomechanical:[[1,-.49],[1,-.34],[.78,-.31],[.72,-.15],[.87,.23],[.81,.33],[.95,.45]],
  minimal:[[1-e,-.5],[1,-.38],[1,.38],[1-e,.5]],
  fantasy:[[.84,-.5],[1,-.24],[.69,-.14],[.78,.24],[.96,.5]],
  retro:[[1,-.5],[1,-.37],[.84,-.32],[.78,.16],[.91,.26],[.91,.36],[.76,.49]]
 }[name]??[[1,-.5],[1,.5]]
 const params={revision:1,section,r,bore,h,e,name,segments:ctx.proxy?24:64}
 const shape=ctx.localGeometry(id,params,({section,r,bore,h,e,name,segments})=>{
  const path=[[bore,-.43],[bore+e,-.5],...section.map(([x,y])=>[Math.max(bore+e,x),y]),[bore+e,.5],[bore,.43],[bore,-.43]]
  const geo=new T.LatheGeometry(path.map(([x,y])=>new T.Vector2(r*x,r*h*y)),segments)
  if(['organic','fantasy','biomechanical'].includes(name)){
   const p=geo.attributes.position
   for(let i=0;i<p.count;i++){
    const a=Math.atan2(p.getZ(i),p.getX(i)),d=Math.hypot(p.getX(i),p.getZ(i))/r
    const k=Math.max(0,(d-bore)/(1-bore))
    p.setY(i,p.getY(i)+r*h*k*(name==='fantasy'?.36*Math.cos(3*a):.11*Math.sin(5*a)))
   }
   geo.computeVertexNormals()
  }
  return geo
 })
 ctx.mesh(root,id+'Body',shape,body)
 if(name==='industrial'||name==='retro'||name==='biomechanical'){
  const count=name==='retro'?8:name==='industrial'?4:3,rad=(.95+bore)/2
  for(let i=0;i<count;i++){
   const a=Math.PI*(2*i+.5)/count
   const pin=ctx.mesh(root,id+'Pin'+i,new T.CylinderGeometry(.075*r,.08*r,r*h*.16,6),trim)
   pin.position.set(rad*r*Math.cos(a),h*r*.5,rad*r*Math.sin(a))
  }
 }
 return root
}
