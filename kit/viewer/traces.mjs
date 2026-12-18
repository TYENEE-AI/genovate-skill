import * as T from 'three'
// The same bounded state is also replayed offline or after an assembly inspection.
export function traces(group,a){
 if(!a?.tracks?.length)return ()=>{}
 const n=a.cells??64,items=[]
 for(const r of a.tracks){
  const p=new T.Vector3(...r.from),d=new T.Vector3(...r.to).sub(p)
  const plane=new T.PlaneGeometry(d.length()/(n-1)*.97,r.width)
  const m=new T.MeshBasicMaterial({color:r.color??0x433832,side:T.DoubleSide,transparent:true,opacity:r.opacity??.6,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})
  const mesh=new T.InstancedMesh(plane,m,n)
  mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const O=new T.Object3D()
  O.rotation.order='YXZ';O.rotation.y=-Math.atan2(d.z,d.x);O.rotation.x=-Math.PI/2+(r.roll??0)
  group.add(mesh);items.push({mesh,p,d,O})
 }
 let seen,at
 return s=>{
  const w=s.trace
  if(!w||seen===w&&at===w.tick)return
  seen=w;at=w.tick
  for(const {mesh,p,d,O} of items){
   let k=0
   w.cells.forEach((depth,i)=>{
    if(depth<.003)return
    O.position.copy(p).addScaledVector(d,i/(n-1))
    O.scale.y=Math.sqrt(depth);O.updateMatrix();mesh.setMatrixAt(k++,O.matrix)
   })
   mesh.count=k;mesh.instanceMatrix.needsUpdate=true
  }
 }
}

