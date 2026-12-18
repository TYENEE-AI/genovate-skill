// Three frequency bands on a continuous height field. Only baked geometry
// and vertex colours enter the scene. Authors can replace either function.
export function relief(c,{at=[0,0,0],width=16,length=12,res=72,height,tint,material}={}){
 const {T}=c
 const n=Math.min(c.proxy?20:128,Math.max(4,res|0))
 const geo=new T.PlaneGeometry(width,length,n,n).rotateX(-Math.PI/2)
 const p=geo.attributes.position,colors=[],m=material?.clone()??c.mat(0xffffff,.08,.73)
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getZ(i)
  const ridge=(x,z)=>Math.abs(Math.sin(2.1*x+.7*Math.cos(2*z))*Math.cos(1.53*z+.29*x))
  const grain=ridge(x,z)+.32*ridge(x*3,z*3)+.11*ridge(11*x,8*z)
  const y=height?height(x,z,grain):grain*.25
  p.setY(i,y)
  const color=tint?.(x,z,y,grain)
  colors.push(...(color?.isColor?color:new T.Color(color??0xffffff)).toArray())
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals()
 m.vertexColors=true
 const mesh=new T.Mesh(geo,m)
 mesh.receiveShadow=true;mesh.position.fromArray(at);c.site.add(mesh)
 return mesh
}
