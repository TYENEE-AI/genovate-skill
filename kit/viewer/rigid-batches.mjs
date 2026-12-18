import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// A display-only index for small rounded details. Original vertices remain available
// for ray hits and close views. Never coarsen UV-mapped work faces or skinned parts.
function cluster(g,step){
 const pos=g.attributes.position,idx=g.index
 if(!idx||idx.count<480||g.groups.length)return g
 g.computeBoundingBox()
 const size=g.boundingBox.getSize(new T.Vector3())
 const cell=size.toArray().map(n=>Math.max(1e-8,Math.min(step,n/4)))
 const at=new Map(),remap=[]
 for(let i=0;i<pos.count;i++){
  const key=Math.round(pos.getX(i)/cell[0])+','+Math.round(pos.getY(i)/cell[1])+','+Math.round(pos.getZ(i)/cell[2])
  if(!at.has(key))at.set(key,i)
  remap.push(at.get(key))
 }
 const index=[]
 for(let j=0;j<idx.count;j+=3){
  const a=remap[idx.getX(j)],b=remap[idx.getX(j+1)],c=remap[idx.getX(j+2)]
  if(a!==b&&a!==c&&b!==c)index.push(a,b,c)
 }
 if(index.length<36||index.length>idx.count*.93)return g
 const out=new T.BufferGeometry()
 for(const [k,a] of Object.entries(g.attributes))out.setAttribute(k,a)
 out.setIndex(index);return out
}
// Only replace unanimated siblings for the duration of a render. All picking, IK,
// explosion, inspection and host selection therefore see the original scene graph.
export function rigidBatches(root,clips,span){
 let sets,small,near=false
 const fixed=new Set(clips.flatMap(c=>c.tracks.map(t=>T.PropertyBinding.parseTrackName(t.name).nodeName)))
 const owned=new Set(), casterSizes=new WeakMap()
 // Cache only local bounds. A scale-changing actuator must still cast at full reach.
 function thin(o){
  const g=o.geometry
  let size=casterSizes.get(g)
  if(!size){
   if(!g.boundingBox)g.computeBoundingBox()
   size=g.boundingBox.getSize(new T.Vector3());casterSizes.set(g,size)
  }
  const axes=[size.x*Math.abs(o.scale.x),size.y*Math.abs(o.scale.y),size.z*Math.abs(o.scale.z)].sort((a,b)=>b-a)
  // Long rods and broad support faces retain their silhouettes.
  return axes[0]<span*.024||axes[0]*axes[1]<span*span*.0005
 }
 function build(){
  sets=[];small=[]
  const lod=new Map(),parents=new Map()
  root.traverse(o=>{
   if(!o.isMesh||o.isSkinnedMesh||o.isInstancedMesh||o.children.length||o.morphTargetInfluences||
      fixed.has(o.name)||Array.isArray(o.material)||o.material.transparent||o.material.isShaderMaterial)return
   let parent=o.parent
   // Cross fixed fabrication helpers only. A custom runtime transform invalidates
   // this batch at draw time, falling back to the original subtree.
   while(parent!==root && parent.parent && !fixed.has(parent.name) && !parent.isMesh && !parent.isBone)parent=parent.parent
   if(!parents.has(parent))parents.set(parent,new Map())
   const g=o.geometry,m=o.material,groups=parents.get(parent)
   if(m.userData.finishRole||!m.map&&!m.normalMap&&!m.aoMap){
    if(!lod.has(g))lod.set(g,cluster(g,span/155))
    if(lod.get(g)!==g){small.push([o,g,lod.get(g)]);owned.add(lod.get(g))}
   }
   const k=[m.uuid,o.castShadow,o.receiveShadow,Object.keys(g.attributes).sort().join('/')].join('.')
   if(!groups.has(k))groups.set(k,[])
   groups.get(k).push(o)
  })
  for(const [parent,groups] of parents)for(const list of groups.values()){
   if(list.length<2)continue
   const first=list[0], links=new Map()
   const matrix=list.map(o=>{
    o.updateMatrix()
    const mat=o.matrix.clone()
    for(let p=o.parent;p!==parent;p=p.parent){
     p.updateMatrix();links.set(p,p.matrix.clone());mat.premultiply(p.matrix)
    }
    links.set(o,o.matrix.clone())
    return mat
   })
   if(matrix.some(m=>m.determinant()<=0))continue
   function make(low){
    const source=list.map(o=>(low&&lod.get(o.geometry))||o.geometry)
    let mesh
    if(source.every(g=>g===source[0])){
     mesh=new T.InstancedMesh(source[0],first.material,source.length)
     matrix.forEach((m,i)=>mesh.setMatrixAt(i,m));owned.add(mesh)
    }else{
     const parts=source.map((g,i)=>{
      const copy=g.clone().applyMatrix4(matrix[i])
      if(!copy.index)copy.setIndex(Array.from({length:copy.attributes.position.count},(_,k)=>k))
      return copy
     })
     const g=mergeGeometries(parts)
     if(!g)return null
     owned.add(g);mesh=new T.Mesh(g,first.material)
    }
    mesh.castShadow=first.castShadow;mesh.receiveShadow=first.receiveShadow
    mesh.raycast=()=>{};mesh.visible=false
    return mesh
   }
   const full=make(false)
   if(full)sets.push({parent,list,links,full,low:list.some(o=>lod.get(o.geometry)&&lod.get(o.geometry)!==o.geometry)?make(true):full})
  }
 }
 function draw(camera,orbit,basic,render){
  const distance=camera.position.distanceTo(orbit.target)/camera.zoom
  near=distance<span*(near?1.85:1.55)
  if(!sets)build()
  const reduced=!near&&(basic||distance>span*4.9),active=[],unlit=[]
  if(reduced)for(const [o,g,l] of small)o.geometry=l
  try{
   for(const set of sets){
    const mesh=reduced?set.low:set.full
    if(!mesh||set.list.some(o=>o.material!==mesh.material))continue
    let valid=true
    for(const [node,local] of set.links)if(!node.visible||(node.updateMatrix(),!node.matrix.equals(local))){valid=false;break}
    if(!valid)continue
    active.push(mesh,set.list)
    for(const o of set.list)o.visible=false
    set.parent.add(mesh);mesh.visible=true
   }
   if(reduced)root.traverseVisible(o=>{
    if(o.castShadow&&o.isMesh&&!o.isSkinnedMesh&&!o.isInstancedMesh&&!o.morphTargetInfluences&&thin(o)){
     unlit.push(o);o.castShadow=false
    }
   })
   render()
  }finally{
   for(const o of unlit)o.castShadow=true
   for(let i=0;i<active.length;i+=2){
    active[i].removeFromParent();active[i].visible=false
    for(const o of active[i+1])o.visible=true
   }
   if(reduced)for(const [o,g] of small)o.geometry=g
  }
 }
 return {draw,dispose(){for(const o of owned)o.dispose();owned.clear()}}
}

