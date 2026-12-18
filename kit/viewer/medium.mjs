import * as T from 'three'
// A small set of optical cues driven by the very same simulation samples.
// No procedural clock or texture downloads. All resources belong to the site.
export function medium(group,t){
 const track=t.exchange,wet=t.medium==='water'
 if(!track&&!t.terrain&&!t.lighting?.shafts)return ()=>{}
 let pool,shafts,stamps
 if(track){
  const g=new T.BufferGeometry(),a=new T.Float32BufferAttribute(new Float32Array(3*80),3)
  g.setAttribute('position',a);g.setDrawRange(0,0)
  pool=new T.Points(g,new T.PointsMaterial({size:wet?.052:.1,color:wet?0x99fff9:0xffb774,transparent:true,opacity:.54,depthWrite:false,blending:T.AdditiveBlending}))
  pool.frustumCulled=false;group.add(pool)
 }
 if(t.lighting?.shafts){
  // Tapered in-scattering in bounded columns, with geometric occlusion.
  const geometry=new T.CylinderGeometry(.17,1.5,9,24,12,true)
  const mat=new T.ShaderMaterial({
   transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.BackSide,
   uniforms:{pulse:{value:0},tint:{value:new T.Color(t.lighting.shafts.tint??0x77ddff)}},
   vertexShader:'varying vec2 local; void main(){local=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`varying vec2 local; uniform float pulse; uniform vec3 tint;
   void main(){
    float fade=smoothstep(0.,.85,local.y)*(1.-smoothstep(.8,1.,local.y));
    float w=.65+.18*cos(31.4159*local.x+local.y*2.)+.13*sin(43.9823*local.x-2.*pulse);
    gl_FragColor=vec4(tint,.078*fade*w*(.8+.2*pulse));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`})
  shafts=new T.Group()
  for(const [x,y,z,r] of t.lighting.shafts.at.slice(0,9)){
   const column=new T.Mesh(geometry,mat)
   column.position.set(x,y,z);column.scale.set(r,1,r)
   column.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(...t.lighting.direction).normalize())
   shafts.add(column)
  }
  group.add(shafts)
 }
 if(t.terrain){
  const g=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,
   vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
   fragmentShader:'varying vec2 v;void main(){float r=length((v-.5)*2.);gl_FragColor=vec4(.065,.043,.028,.47*(1.-smoothstep(.18,.99,r)));}'})
  stamps=new T.InstancedMesh(g,m,32);stamps.count=0;stamps.frustumCulled=false;group.add(stamps)
 }
 const axis=new T.Vector3(0,1,0),pose=new T.Object3D()
 return (s,q)=>{
  if(pool){
   const cells=s.parcels??[],p=pool.geometry.attributes.position
   cells.forEach(({p:v},i)=>p.setXYZ(i,...v));p.needsUpdate=true
   pool.geometry.setDrawRange(0,cells.length)
   pool.material.opacity=.15+.54*Math.min(1,s.result.wake??0)
  }
  if(shafts){
   shafts.visible=q===0
   if(shafts.children[0])shafts.children[0].material.uniforms.pulse.value=Math.min(1,s.result.wake??0)
  }
  if(stamps){
   let count=0
   for(const [i,p] of (s.result.feet??[]).entries()){
    if(s.input.swing?.includes(i)||count>=32)continue
    const normal=new T.Vector3(...(s.input.normals?.[i]??[0,1,0])).applyAxisAngle(axis,s.yaw).normalize()
    pose.position.fromArray(p);pose.position.addScaledVector(normal,-.24)
    pose.scale.set(.91,1,.82);pose.quaternion.setFromUnitVectors(axis,normal);pose.updateMatrix()
    stamps.setMatrixAt(count++,pose.matrix)
   }
   stamps.count=count;stamps.instanceMatrix.needsUpdate=true
  }
 }
}
