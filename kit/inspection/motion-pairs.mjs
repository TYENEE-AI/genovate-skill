// Normal operating clearance is independent of the exploded-view owner's grouping.
import {AnimationMixer,Box3,BufferGeometry,BufferAttribute,Vector3,Matrix4,Ray,DoubleSide,LoopOnce,Line3} from 'three'
import {inputAtPose,drivePose,driveInput} from '../shared/drive.mjs'
import {MeshBVH} from 'three-mesh-bvh'
const vec=()=>new Vector3(),error=msg=>{throw Object.assign(Error(msg),{code:'MOTION_PAIR_INVALID'})}
const inside=(tree,p)=>{
 const hits=tree.raycast(new Ray(p,new Vector3(.747,.247,.419).normalize()),DoubleSide)
 const distances=hits.map(h=>h.distance).sort((a,b)=>a-b)
 return distances.filter((d,i)=>!i||d-distances[i-1]>1e-7).length%2===1
}
function prepare(mesh,range){
 if(!mesh?.isMesh)error('缺少运动面 '+mesh?.name)
 const g=mesh.geometry,p=g.attributes.position,geo=new BufferGeometry()
 const dynamic=!!(mesh.isSkinnedMesh||mesh.morphTargetInfluences?.length)
 geo.setAttribute('position',dynamic?new BufferAttribute(new Float32Array(3*p.count),3):p)
 if(range){
  const [start,count]=range,idx=g.index?.array??Array.from({length:p.count},(_,i)=>i)
  if(!Number.isInteger(start)||!Number.isInteger(count)||start<0||!count||start+count>idx.length/3)error('面区间越界')
  geo.setIndex(Array.from(idx.slice(start*3,(start+count)*3)))
 }else if(g.index)geo.setIndex(g.index)
 let tree,stamp=-1
 return {mesh,dynamic,get(frame){
  if(dynamic&&frame!==stamp){
   const v=vec(),buf=geo.attributes.position
   for(let i=0;i<p.count;i++){mesh.getVertexPosition(i,v);buf.setXYZ(i,v.x,v.y,v.z)}
   stamp=frame
   tree?.refit()
  }
  tree??=new MeshBVH(geo,{indirect:true})
  geo.boundsTree=tree
  return tree
 }}
}
function distance(a,b,map,spec,t){
 const edge=new Line3(),gap=spec.gap??0
 const m=a.mesh.matrixWorld,axis=vec(),scale=m.getMaxScaleOnAxis()
 const A=a.tree,B=b.tree
 let hits=0,allowed=0,position,kind
 const pad=gap*Math.max(1,m.clone().invert().getMaxScaleOnAxis())
 const box=A.getBoundingBox(new Box3()).expandByScalar(pad)
 if(!box.intersectsBox(B.getBoundingBox(new Box3()).applyMatrix4(map)))return {hits:0,allowed:0,kind:'apart'}
 A.bvhcast(B,map,{intersectsTriangles(x,y){
  if(!x.intersectsTriangle(y,edge,true))return false
  const contact=Math.abs(x.getNormal(axis).dot(y.getNormal(vec())))>1-1e-9
  // An exemption must contain the entire contact segment in A's local frame.
  if(!contact&&spec.seats?.some(s=>t>=s.times[0]&&t<=s.times[1]&&[edge.start,edge.end].every(p=>p.distanceTo(vec().fromArray(s.at))<=s.radius))){allowed++;return false}
  if(!contact||!spec.allowCoplanar){
   if(!hits)position=(contact?x.getMidpoint(vec()):edge.getCenter(vec())).applyMatrix4(m).toArray()
   if(!kind||!contact)kind=contact?'coplanar':'crossing'
   hits++
  }
  return false
 }})
 if(!hits&&!allowed&&spec.closed){
  const point=tree=>{const g=tree.geometry;return vec().fromBufferAttribute(g.attributes.position,g.index.getX(0))}
  if(inside(A,point(B).applyMatrix4(map))||inside(B,point(A).applyMatrix4(map.clone().invert())))kind='contained'
 }
 let clearance
 if(!kind&&gap>0&&!allowed){
  const p={},q={}
  A.closestPointToGeometry(B.geometry,map,p,q,0,pad+1e-7)
  if(p.point){
   clearance=p.point.applyMatrix4(m).distanceTo(q.point.applyMatrix4(b.mesh.matrixWorld))
   if(clearance<gap-1e-7*scale){kind='clearance';position=p.point.toArray()}
  }
 }
 return {kind:kind??'clear',hits,allowed,position,clearance}
}
export function inspectMotionPairs(scene,domains,clips,{steps=24,maxDepth=6,budget=768,loopEnd=true}={}){
 const rows=[],cache=new Map()
 let stamp=0
 const get=(id,range)=>{
  const key=id+':'+(range??'')
  if(!cache.has(key))cache.set(key,prepare(scene.getObjectByName(id)??error('找不到 '+id),range))
  return cache.get(key)
 }
 for(const spec of domains){
  const [i,j]=spec.pair,a=get(i,spec.facesA),b=get(j,spec.facesB)
  if(a===b||!(Number.isFinite(spec.gap??0)&&!(spec.gap<0)))error('运动配对或间隙无效')
  const chosen=clips.filter(c=>!spec.clips||spec.clips.includes(c.name))
  if(!chosen.length||spec.clips?.some(id=>!chosen.some(c=>c.name===id)))error('运动片段不存在')
  for(const clip of chosen){
   const mixer=new AnimationMixer(scene)
   const action=mixer.clipAction(clip).setLoop(LoopOnce,1)
   action.clampWhenFinished=true;action.play()
   const row={pair:[i,j],clip:clip.name,gap:spec.gap??0,samples:0,queries:0,violations:0,exempt:0,unresolved:false}
   const seen=new Map(),events=new Set([...(spec.times??[]),...Array.from({length:steps+Number(loopEnd)},(_,k)=>clip.duration*k/steps)])
   const sample=t=>{
    if(seen.has(t))return seen.get(t)
    if(t<0||t>clip.duration||!Number.isFinite(t))error('运动采样越界')
    if(row.samples>=budget){row.unresolved=true;return}
    action.paused=false;mixer.setTime(t)
    if(a.dynamic||b.dynamic)scene.updateMatrixWorld(true)
    else{a.mesh.updateWorldMatrix(true,false);b.mesh.updateWorldMatrix(true,false)}
    const rel=a.mesh.matrixWorld.clone().invert().multiply(b.mesh.matrixWorld)
    const dynamic=a.dynamic||b.dynamic
    const old=!dynamic&&!spec.seats&&row.last
    let v
    if(old&&old.scale===a.mesh.matrixWorld.getMaxScaleOnAxis()&&rel.elements.every((x,k)=>Math.abs(x-old.rel.elements[k])<1e-10))v=old.v
    else{
     a.tree=a.get(++stamp);b.tree=b.get(stamp)
     v=distance(a,b,rel,spec,t);row.queries++
    }
    row.samples++
    const cur={rel,v,scale:a.mesh.matrixWorld.getMaxScaleOnAxis(),dynamic}
    row.last=cur;seen.set(t,cur)
    if(t===0)row.initial=v
    if(v.allowed)row.exempt+=v.allowed
    if(!['apart','clear'].includes(v.kind)){
     row.violations++
     const item={time:t,...v}
     if(!row.first||t<row.first.time)row.first=item
     if(!row.worst||v.hits>row.worst.hits||(v.clearance??Infinity)<(row.worst.clearance??Infinity))row.worst=item
    }
    return cur
   }
   try{
    const times=[...events].sort((x,y)=>x-y)
    times.forEach(sample)
    // Bound vertex displacement from the relative transform, then only refine near pairs.
    const refine=(l,r,d)=>{
     const s=sample(l),e=sample(r)
     if(!s||!e||maxDepth===0||s.v.hits&&e.v.hits)return
     const box=b.tree.getBoundingBox(new Box3()),sweep=box.clone().applyMatrix4(s.rel).union(box.clone().applyMatrix4(e.rel))
     const radius=box.getSize(vec()).length()/2+box.getCenter(vec()).length()
     const change=Math.hypot(...s.rel.elements.slice(0,12).map((x,k)=>x-e.rel.elements[k]))*radius
     const dist=new Vector3().setFromMatrixPosition(s.rel).distanceTo(vec().setFromMatrixPosition(e.rel))+change
     if(!s.dynamic&&(!sweep.expandByScalar(change+row.gap/s.scale).intersectsBox(a.tree.getBoundingBox(new Box3()))||dist<1e-8))return
     if(r-l<=1/60+1e-8)return
     if(d>=maxDepth){row.unresolved=true;return}
     // Split on the sampling lattice to avoid nearly doubling the work on 8–12 s clips.
     const intervals=Math.ceil((r-l)*60-1e-6)
     const mid=l+(r-l)*Math.floor(intervals/2)/intervals
     if(sample(mid)){refine(l,mid,d+1);refine(mid,r,d+1)}
    }
    for(let k=1;k<times.length;k++)refine(times[k-1],times[k],0)
   }finally{mixer.stopAllAction();mixer.uncacheRoot(scene);scene.updateMatrixWorld(true)}
   delete row.last;rows.push(row)
  }
 }
 return {status:rows.some(x=>x.violations)?'fail':!rows.length||rows.some(x=>x.unresolved)?'unverified':'pass',rows}
}

// Regions describe joints and surrounding covers, not a second assembly graph.
// Partition at the nearest moving root, even if two roots share a display group.
export function inspectRegions(scene,clips,viewer,regions){
 const rows=[],rig=viewer.behavior?.drive
 for(const region of regions){
  const adjacent=new Set(region.neighbors??[])
  if(region.adjacent){
   const byId=new Map(viewer.artifact.parts.map(p=>[p.id,p.node]))
   for(const edge of viewer.artifact.edges){
    const a=byId.get(edge.from.part),b=byId.get(edge.to.part)
    if(region.roots.includes(a))adjacent.add(b)
    if(region.roots.includes(b))adjacent.add(a)
   }
  }
  const names=[...new Set([...region.roots,...adjacent])]
  if(names.length<2||names.length>48)error('请选择局部运动域与相邻支承')
  const sets=new Map(names.map(name=>[name,[]])),lookup=new Map(),objects=[]
  for(const name of names)if(!scene.getObjectByName(name))error('缺少检查部位 '+name)
  scene.traverse(o=>{
   if(o.name)lookup.set(o.name,o)
   if(!o.isMesh)return
   for(let a=o;a;a=a.parent)if(sets.has(a.name)){sets.get(a.name).push(o);break}
  })
  if([...sets.values()].some(a=>!a.length))error('运动域没有独立表面')
  const pairs=[]
  for(const [i,a] of names.entries())for(const b of names.slice(i+1)){
   if(!region.roots.includes(a)&&!region.roots.includes(b))continue
   pairs.push({pair:[a,b],samples:0,violations:0,queries:0})
  }
  const maps=new Map(),mesh=o=>{if(!maps.has(o))maps.set(o,prepare(o));return maps.get(o)}
  let frame=0
  const test=(t,input)=>{
   frame++;scene.updateMatrixWorld(true)
   const bounds=new Map()
   function box(o){
    if(!bounds.has(o)){
     if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
     bounds.set(o,o.isSkinnedMesh||o.morphTargetInfluences?.length?new Box3().setFromObject(o,true):o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld))
    }
    return bounds.get(o)
   }
   for(const row of pairs){
    row.samples++
    const [left,right]=row.pair
    search:for(const a of sets.get(left))for(const b of sets.get(right)){
     if(!box(a).clone().expandByScalar(region.gap??0).intersectsBox(box(b)))continue
     const A=mesh(a),B=mesh(b),rel=a.matrixWorld.clone().invert().multiply(b.matrixWorld)
     const contact=region.contacts?.find(c=>c.pair[0]===a.name&&c.pair[1]===b.name)
     A.tree=A.get(frame);B.tree=B.get(frame)
     row.queries++
     const v=distance(A,B,rel,{gap:region.gap??0,...contact},t)
     if(v.kind!=='apart'&&v.kind!=='clear'){
      row.violations++;row.first??={t,input,meshes:[a.name,b.name],...v};break search
     }
    }
   }
  }
  const clip=clips.find(c=>c.name===(region.clip??viewer.defaultClip))
  if(!clip)error('未找到运动域的片段')
  const mixer=new AnimationMixer(scene),action=mixer.clipAction(clip).setLoop(LoopOnce,1)
  action.clampWhenFinished=true;action.play()
  const saved=[]
  try{
   const times=region.times??[...new Set([0,clip.duration,...Array.from({length:23},(_,i)=>(i+1)*clip.duration/24),...viewer.actions?.find(a=>a.clip===clip.name)?.beats?.map(b=>b[0])??[]])]
   if(!region.times){
    const checks=region.roots.flatMap(k=>clip.tracks.filter(t=>t.name.startsWith(k+'.')))
    const steps=new Set(times)
    for(const track of checks){
     const n=track.getValueSize(),v=track.values
     for(let i=1;i<track.times.length-1;i++){
      for(let j=0;j<n;j++){
       const a=i*n+j,da=v[a]-v[a-n],db=v[a+n]-v[a]
       if(da*db<0||Math.abs(da)>1e-5&&db===0){steps.add(track.times[i]);break}
      }
     }
    }
    times.splice(0,times.length,...[...steps].sort((a,b)=>a-b))
   }
   if(times.length>768||(region.inputs?.length??0)>128)error('局部姿态过多')
   for(const t of times){
    if(!(t>=0&&t<=clip.duration+.00001))error('局部姿态时间越界')
    action.paused=false;mixer.setTime(t);test(t)
   }
   if(region.inputs?.length){
    action.paused=false;mixer.setTime(0)
    for(const input of region.inputs){
     let s=inputAtPose(rig,clip.name,0)
     for(const [k,v] of Object.entries(input))s=driveInput(rig,s,k,v)
     for(const [key,values] of Object.entries(drivePose(rig,s))){
      const [name,prop]=key.split('.'),v=lookup.get(name)[prop]
      if(!objects.includes(v)){objects.push(v);saved.push([v,v.clone()])}
      v.fromArray(values)
     }
     test(0,input)
    }
   }
  }finally{
   for(const [v,b] of saved)v.copy(b)
   mixer.stopAllAction();mixer.uncacheRoot(scene);scene.updateMatrixWorld(true)
  }
  rows.push(...pairs)
 }
 return {status:rows.some(r=>r.violations)?'fail':rows.length?'pass':'unverified',rows}
}
