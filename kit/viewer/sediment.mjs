import * as T from 'three'
import {surface} from '../shared/footing.mjs'
// Surface coordinates are owned by the contact solver. One draw for the whole trail.
export function deposits(group,t){
 if(!t.terrain||t.goal!=='carry'||t.terrain.travel||t.terrain.crust===false)return ()=>{}
 const stamp=new T.CircleGeometry(1,28)
 const material=new T.MeshStandardMaterial({color:0x706154,roughness:.44,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,transparent:true})
 material.onBeforeCompile=p=>{
  p.fragmentShader=p.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 r=2.*vSpot-1.;
   float d=length(r)+.032*sin(27.*r.x+5.*cos(16.*r.y));
   float tread=step(.46,fract((r.x+abs(r.y)*.46)*6.));
   float ring=smoothstep(.56,.76,d)*(1.-smoothstep(.77,.89,d));
   diffuseColor.rgb*=.35+.5*tread+ring*1.75;
   diffuseColor.a*=(1.-smoothstep(.72,1.,d))*(.44+.47*ring+.06*tread);
  `).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=.21+.47*tread+.14*ring;')
  p.vertexShader='varying vec2 vSpot;\n'+p.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nvSpot=uv;')
  p.fragmentShader='varying vec2 vSpot;\n'+p.fragmentShader
 }
 material.customProgramCacheKey=()=> 'contact.18'
 const prints=new T.InstancedMesh(stamp,material,96),pose=new T.Object3D()
 prints.frustumCulled=false;prints.count=0;prints.receiveShadow=true;group.add(prints)
 let last=null,signature=''
 return s=>{
  const soil=s.soil??[]
  const id=soil.length+'/'+soil.at(-1)?.tick+'/'+s.walker?.steps
  if(last===soil&&id===signature)return
  last=soil;signature=id
  prints.count=soil.length
  soil.forEach(({x,y,z,strength},i)=>{
   pose.position.set(x,y+.012,z)
   pose.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),new T.Vector3(...surface(t,x,z).normal))
   pose.scale.set(.25+.16*strength,.32+.18*strength,1)
   pose.updateMatrix();prints.setMatrixAt(i,pose.matrix)
  })
  prints.instanceMatrix.needsUpdate=true
 }
}
// Distant folded strata, continuous through reverse views. No remote heightmaps.
export function horizon(parent,terrain,floor,sun){
 const angle=Math.atan2(sun[2],sun[0])
 for(let layer=0;layer<3;layer++){
  const p=[],color=[],index=[],n=340,r=21+layer*9
  for(let i=0;i<=n;i++){
   const a=2*Math.PI*i/n,d=a+1.9*layer
   const h=2.9+1.8*Math.cos(3*d)+.93*Math.sin(8*d)+.58*Math.cos(17*d)+.39*Math.sin(31*d)+.17*Math.sin(83*d)+.07*Math.cos(153*d)
   for(let j=0;j<=9;j++){
    const v=j/9
    const radius=r+3.4*Math.sin(7*d)+1.35*Math.sin(17*d)+v*5+.26*Math.sin(19*v+3*d)
    const y=floor-1.55+v*(2.15+layer*1.14+h*.69)+.08*Math.sin(17*d+5*v)
    p.push(radius*Math.cos(a),y,radius*Math.sin(a))
    const glow=Math.max(0,Math.cos(a-angle))**7
    const k=.057*Math.sin(57*a+3*v)+.027*Math.cos(23*v+3*d)+.034*Math.sin(9*d)
    const shade=new T.Color(0x534339).lerp(new T.Color(0xb1987c),v).lerp(new T.Color(0xb4babb),.26+.19*layer).lerp(new T.Color(0xffddab),glow*.49)
    shade.addScalar(k);color.push(...shade.toArray())
    if(i&&j){const a=i*10+j;index.push(a-11,a-10,a,a-11,a,a-1)}
   }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(color,3));g.setIndex(index);g.computeVertexNormals()
  parent.add(new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.94,emissive:0x3e3732,emissiveIntensity:.8+layer*.66})))
 }
}
