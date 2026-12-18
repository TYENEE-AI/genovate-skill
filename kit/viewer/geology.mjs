import * as T from 'three'
const {sin,cos,PI,pow,abs}=Math
// Parameterised shore profiles. Keep the forward corridor clear, with the
// eroded edge behind it, so the openings are readable from the working camera.
function sheet(group,mat,span,n,m,point){
 const g=new T.PlaneGeometry(1,1,n,m),p=g.attributes.position
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
  const [x,y,z]=point(i/n,j/m)
  p.setXYZ(j*(n+1)+i,x*span,y*span,z*span)
 }
 g.computeVertexNormals()
 const obj=new T.Mesh(g,mat);group.add(obj);return obj
}
export function shoreline({group,decor,cave,span,sea,rnd,ice,terrain}){
 const ground=sea/span
 const mat=new T.MeshStandardMaterial({color:cave?0x735243:0x8ccede,roughness:cave?.72:.37,side:T.DoubleSide})
 const relief=(x,z)=>.022*sin(9*x-3*z)+.016*sin(22*z+7*x)+.013*cos(19*x-8*z)+.004*sin(72*x+45*z)
 // A curved, fluted inner wall and sediment ramps cut across the cave.
 if(cave){
  sheet(group,mat,span,164,64,(u,v)=>{
   const x=-4.8+7.8*u,angle=v*2.48-.58+.11*sin(5*x)
   const fold=.09*sin(4*x)+.051*sin(x*16+angle*3)+.021*sin(43*x+sin(7*angle))
   const r=.65+fold+.26*pow(abs(sin(x*1.17)),3)+relief(x,angle)
   return [x+.15*v,ground+.28+r*sin(angle),-.41-r*cos(angle)]
  })
  for(let j=0;j<4;j++)sheet(group,mat,span,98,15,(u,v)=>{
   const x=-4+6.3*u,z=-1.7+.25*j+v*.34+.1*sin(x*2.6+j*.61)
   return [x,ground+.015+.095*(3-j)+relief(x,z)-.11*pow(v,5),z]
  })
  // Calcite deposited on an inclined lip. The ridge tapers to the water, never a grid.
  for(let j=0;j<9;j++){
   const x=-3.4+j*.59+rnd()*.32
   sheet(decor,mat,span,23,24,(u,v)=>{
    const a=u*2*PI,h=.8+.34*sin(j*76),r=(.078+.064*cos(a*3+j)**2)*(.47+v*v*2)+.008*cos(a*9)
    return [x+cos(a)*r-.13*v,ground+h*v,-1.18+sin(a)*r+.16*sin(x*4)]
   })
  }
 }else{
  // Two thick shelves with a sunlit fracture. Continuous blue undersides,
  // folded lip, and snow compressed into several layers rather than isolated rocks.
  for(const [j,z0] of [-1.46,-2.56].entries()){
   sheet(group,mat,span,184,42,(u,v)=>{
    const x=-5+8*u,lip=.28*sin(1.82*x+j)+.093*cos(6.2*x)+.037*sin(26*x)
    const a=Math.min(1,v*1.8),k=Math.max(0,v*1.8-1)
    const z=z0+lip-.6*k-.06*cos(a*4+x)+relief(x,v)*1.4
    const y=ground+.24+.51*j+.48*a+.046*cos(5*x)+relief(x,z)+.022*sin(a*9+x)
    return [x,y,z]
   })
  }
  sheet(group,ice,span,156,26,(u,v)=>{
   const x=-4.4+7*u,z=-.93-v*.85+.17*sin(x*2.4)
   return [x,ground+.01+.28*v*v+relief(x,z)*1.2,z]
  }).material.side=T.DoubleSide
 }
 const gravel=new T.InstancedMesh(new T.DodecahedronGeometry(1,0),terrain,410),dummy=new T.Object3D()
 for(let j=0;j<gravel.count;j++){
  const x=(rnd()-.68)*6,z=(rnd()-.58)*2.9
  const size=(.002+.053*rnd()**5)*(1+.45*cos(x*15+z))
  dummy.position.set(x*span,sea,z*span)
  dummy.scale.set(size*span,size*span*.38,size*span*.78)
  dummy.rotation.set(rnd()*.26,rnd()*5,rnd()*.25);dummy.updateMatrix();gravel.setMatrixAt(j,dummy.matrix)
 }
 decor.add(gravel)
 return mat
}
// Small, local radiance map: a slit of skylight, a low horizon and a reflected key.
// Three prefilters this once for the rough metal and wet stone in the field.
export function skyLight(colors,dir){
 const w=128,h=64,data=new Uint16Array(w*h*4),c=colors.map(x=>new T.Color(x))
 const sun=new T.Vector3(...dir).normalize(),v=new T.Vector3(),color=new T.Color()
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const a=(i/w-.5)*2*PI,b=(j/h-.5)*PI
  v.set(cos(a)*cos(b),sin(b),sin(a)*cos(b))
  color.copy(c[0]).lerp(c[1],Math.max(0,v.y)).multiplyScalar(.4+1.1*Math.max(0,v.y+.3))
  const glint=12*pow(Math.max(0,v.dot(sun)),72)+.48*pow(1-abs(v.y),16)
  color.r+=c[2].r*glint;color.g+=c[2].g*glint;color.b+=c[2].b*glint
  for(const [k,val] of [color.r,color.g,color.b,1].entries())data[(j*w+i)*4+k]=T.DataUtils.toHalfFloat(val)
 }
 const env=new T.DataTexture(data,w,h,T.RGBAFormat,T.HalfFloatType)
 env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true;return env
}
