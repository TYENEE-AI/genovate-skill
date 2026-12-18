// Single plane adaptation of AirsupHQ/machine-skill lab-kit.js capPatch.
// Only clone solids for the selected assembly. Sheets, decals and glazing stay intact.
import {DoubleSide,Box3,Vector3,Vector4,Matrix4} from 'three'
// Genovate also exports solids double-sided. A sheet with an open rim
// must not receive a cap just because its back face is visible.
const closed=new WeakMap()
function solid(g){
 if(closed.has(g))return closed.get(g)
 const p=g.attributes.position,i=g.index,n=i?.count??p.count
 const get=(v,k)=>v.fromBufferAttribute(p,i?i.getX(k):k)
 const a=new Vector3(),b=a.clone(),c=a.clone(),sum=a.clone()
 let area=0,volume=0
 for(let j=0;j<n;j+=3){
  get(a,j);get(b,j+1).sub(a);get(c,j+2).sub(a);b.cross(c)
  sum.add(b);area+=b.length();volume+=a.dot(b)
 }
 const ok=sum.length()<area*1e-4&&Math.abs(volume)>area*1e-7
 closed.set(g,ok);return ok
}
export function section(picker,root,owner,camera,interrupt){
 const button=document.createElement('button'),solids=[],copies=new Map()
 button.id='section';picker.after(button)
 const plane=new Vector4(),clip=new Matrix4(),box=new Box3(),normal=new Vector3(),p=new Vector3()
 function patch(source){
  if(copies.has(source))return copies.get(source)
  const out=source.clone()
  out.side=DoubleSide
  out.onBeforeCompile=shader=>{
   shader.uniforms.cut={value:plane};shader.uniforms.cutClip={value:clip}
   shader.vertexShader='varying vec3 cutPosition;\n'+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
     cutPosition=(modelMatrix*vec4(transformed,1.)).xyz;`)
   shader.fragmentShader='varying vec3 cutPosition; uniform vec4 cut; uniform mat4 cutClip;\n'+shader.fragmentShader
    .replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
     float cd=dot(cut,vec4(cutPosition,1.));
     if(cd>0.)discard;
     gl_FragDepth=gl_FragCoord.z;`)
    .replace('#include <opaque_fragment>',`if(!gl_FrontFacing){
      vec3 dir=cutPosition-cameraPosition;
      vec3 centre=cutPosition-dir*cd/min(-0.00001,dot(dir,cut.xyz));
      vec4 nd=cutClip*vec4(centre,1.);
      gl_FragDepth=.5+.5*nd.z/nd.w;
      float h=dot(gl_FragCoord.xy,vec2(.78,.625))*.125;
      outgoingLight=mix(vec3(.38,.097,.024),vec3(.92,.49,.19),smoothstep(.13,.31,abs(fract(h)-.5)));
     }
     #include <opaque_fragment>`)
  }
  copies.set(source,out);return out
 }
 function update(){
  if(!copies.size)return
  box.makeEmpty()
  for(const [o] of solids){
   if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
   box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld))
  }
  // Keep an oblique slice through the moving assembly, never through the whole stage.
  box.getCenter(p);normal.copy(camera.position).sub(p).normalize().addScaledVector(new Vector3().setFromMatrixColumn(camera.matrixWorld,0),.55).normalize()
  plane.set(normal.x,normal.y,normal.z,-normal.dot(p))
  clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
 }
 function close(){
  for(const [o,m] of solids)o.material=m
  for(const m of copies.values())m.dispose()
  copies.clear();button.textContent='看截面';button.setAttribute('aria-pressed','false')
 }
 button.onclick=()=>{
  interrupt()
  if(copies.size)return close()
  for(const [o,m] of solids)o.material=patch(m)
  button.textContent='收起截面';button.setAttribute('aria-pressed','true');update()
 }
 function select(group){
  close();solids.length=0
  if(group)root.traverseVisible(o=>{
   const m=o.material
   if(o.isMesh&&!o.isSkinnedMesh&&!o.isInstancedMesh&&m?.isMeshStandardMaterial&&!m.transparent&&!m.alphaTest&&owner(o)===group&&solid(o.geometry))solids.push([o,m])
  })
  button.hidden=!solids.length
 }
 return {select,update}
}
