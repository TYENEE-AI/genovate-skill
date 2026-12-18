import * as T from 'three'
import {GEO} from '../vendor/machine-skill/geometry.mjs'
const {sin,cos,PI}=Math
export function mechanical(c){
 const place=(p,id,g,m,x=0,y=0,z=0)=>{const o=c.mesh(p,id,g,m);o.position.set(x,y,z);return o}
 const group=(p,id,...xyz)=>{const o=c.add(p,id);if(xyz.length)o.position.set(...xyz);return o}
 function part(p,id,label,xyz=[0,0,0],layer='core',anchors={axis:[0,0,0]}){
  const o=group(p,id,...xyz)
  c.describe({id,node:id,role:label,layer,inspect:{label},anchors})
  return o
 }
 function pod(p,id,m,[x,y,z],[a,b,d],taper=0,bow=0){
  const geo=new T.SphereGeometry(1,c.proxy?14:32,c.proxy?10:20),pos=geo.attributes.position
  for(let i=0;i<pos.count;i++){
   const t=pos.getZ(i),s=1+taper*t
   pos.setXYZ(i,pos.getX(i)*a*s,pos.getY(i)*b*s+bow*(1-t*t),d*t)
  }
  geo.computeVertexNormals()
  return place(p,id,geo,m,x,y,z)
 }
 function line(p,id,m,points,r,n=18){
  return place(p,id,GEO.pipe(points,r,{seg:c.proxy?6:n,radial:c.proxy?5:8}),m)
 }
 function axle(p,id,m,r,h,at=[0,0,0],hole=0){
  const k=c.proxy?14:32,b=Math.min(r*.09,(r-hole)*.26,h*.23)
  const g=hole?c.form.shell([[r-b,-h/2],[r,-h/2+b],[r,h/2-b],[r-b,h/2]],r-hole-b,{segments:k}):new T.CylinderGeometry(r,r,h,k)
  return place(p,id,g,m,...at)
 }
 // Closed, variable-width plate, two curved faces joined by a continuous rim.
 function plate(p,id,m,fn,h=.025,n=22,k=10){
  if(c.proxy){n=9;k=5}
  const pos=[],uv=[],idx=[],stride=k+1,N=stride*(n+1)
  function quad(a,b,d,e){idx.push(a,b,d,a,d,e)}
  for(let l=0;l<2;l++)for(let i=0;i<=n;i++)for(let j=0;j<=k;j++){
   const u=i/n,v=j/k
   pos.push(...fn(u,v,(l-.5)*h));uv.push(u,v)
   const a=l*N+i*stride+j,b=a+stride
   if(i<n&&j<k)l?quad(a,b,b+1,a+1):quad(a,a+1,b+1,b)
   if(l)continue
   if(!i&&j<k)quad(a,a+N,a+N+1,a+1)
   if(i===n&&j<k)quad(a,a+1,a+N+1,a+N)
   if(!j&&i<n)quad(a,b,b+N,a+N)
   if(j===k&&i<n)quad(a,a+N,b+N,b)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx)
  g.computeVertexNormals()
  return place(p,id,g,m)
 }
 function armor(p,id,m,at,[w,h,l],arc=1.44,taper=.25){
  const o=plate(p,id,m,(u,v,d)=>{
   const a=(2*v-1)*arc,s=(1+taper*(2*u-1))*(.84+.16*sin(PI*u))
   return [(w*s+d)*sin(a),(h*s+d)*cos(a),l*(u-.5)+.16*l*cos(a)]
  },Math.min(w,h,l)*.12)
  o.position.fromArray(at);return o
 }
 function joint(p,id,r,m,trim,axis='z'){
  const hub=group(p,id)
  if(axis==='z')hub.rotation.x=PI/2
  if(axis==='x')hub.rotation.z=PI/2
  axle(hub,id+'Outer',m,r,1.15*r,[0,0,0],.55*r)
  axle(hub,id+'Axle',trim,.49*r,1.32*r)
  for(const s of [-1,1]){
   const end=group(hub,id+(s<0?'A':'B'),0,s*.666*r,0)
   if(s<0)end.rotation.z=PI
   axle(end,end.name+'Lip',trim,.86*r,.16*r,[0,0,0],.41*r)
   if(!c.proxy)place(end,end.name+'Fix',GEO.bolts(5,r*.63,.088*r,.07*r,{y:.08*r}),m)
  }
  return hub
 }
 const alloy=(name,kind,base,metal=.64,roughness=.35)=>c.proxy?c.mat(new T.Color(...base),metal,roughness):c.surface(name,c.craft.finishMap(kind,{base,metal,roughness}),{size:256})
 return {...GEO,place,group,part,pod,line,axle,plate,armor,joint,alloy}
}