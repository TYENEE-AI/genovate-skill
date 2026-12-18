import * as T from 'three'
// Terrain, contact sampler and scattering are defined in one coordinate frame.
export function terrainKit(c,{height,seed=1,extent=20,segments=120,material,origin=[0,0,0],tint}){
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const geo=new T.PlaneGeometry(extent*2,extent*2,segments,segments).rotateX(-Math.PI/2)
 const p=geo.attributes.position,colors=[],u=geo.attributes.uv
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getZ(i),y=height(x,z)
  p.setY(i,y)
  if(tint)colors.push(...tint(x,z,y))
  u.setXY(i,x/extent+.5,z/extent+.5)
 }
 if(tint){geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));material.vertexColors=true}
 geo.computeVertexNormals()
 const ground=new T.Mesh(geo,material);c.site.add(ground);ground.position.fromArray(origin)
 function sample(x,z){
  const U=T.MathUtils.clamp((x/extent+1)*segments*.5,0,segments-1e-6)
  const V=T.MathUtils.clamp((z/extent+1)*segments*.5,0,segments-1e-6)
  const i=Math.floor(V)*(segments+1)+Math.floor(U),a=U%1,b=V%1
  const A=p.getY(i),B=p.getY(i+1),C=p.getY(i+segments+1),D=p.getY(i+segments+2)
  return a+b<=1?A+a*(B-A)+b*(C-A):D+(1-a)*(C-D)+(1-b)*(B-D)
 }
 function scatter({count,materials,min=.035,max=.44,allow=()=>true,families=7,spread=extent*.92}){
  const shapes=Array.from({length:families},(_,k)=>{
   const g=new T.IcosahedronGeometry(1,k%3),pos=g.attributes.position
   const q=random()*14
   for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
    const d=1+.18*Math.sin(4*x+q)*Math.cos(z*5+q)+.14*Math.sin(y*8+q)
    pos.setXYZ(i,(x+y*.25)*d,Math.min(.78,y*d),z*d)
   }
   g.computeVertexNormals();return g
  })
  const patches=Array.from({length:Math.ceil(count/13)},()=>[(random()-.5)*2*spread,(random()-.5)*2*spread])
  for(let i=0;i<count;i++){
   const [px,pz]=patches[i%patches.length],r=min+(max-min)*random()**5
   const x=px+(random()-.5)*spread*.33,z=pz+(random()-.5)*spread*.33
   if(Math.max(Math.abs(x),Math.abs(z))+r>extent||!allow(x,z,r))continue
   const node=new T.Mesh(shapes[i%families],materials[Math.floor(random()*materials.length)])
   node.scale.set(r*(1+random()),r*(.35+.64*random()),r*(.57+random()))
   node.rotation.set(random()*.3,random()*Math.PI*2,random()*.4)
   node.position.set(x,sample(x,z)-r*.17,z).add(ground.position)
   node.userData.detail=r<min+.14*(max-min);c.site.add(node)
  }
 }
 return {sample,scatter,ground}
}

