import * as T from 'three'
import {roundedProfile,resample} from '../vendor/anymachine/path.mjs'
import {randDir,curve} from '../shared/curves.mjs'
const V=T.Vector3,tau=Math.PI*2
const ok=(x,msg)=>{if(!x)throw Object.assign(Error(msg),{code:'GENERATOR_INVALID',exit:3})}
const point=p=>p?.length===3&&p.every(Number.isFinite)
const vector=p=>{ok(point(p),'预期三维坐标');return new V(...p)}
const count=(x,max=256)=>{ok(Number.isInteger(x)&&x>=1&&x<=max,'细分或实例数量超过范围');return x}
function branch({c,s,root,anchors,add,checks,proxy}){
 const {radius=.055,depth=3,taper=.71,length=1,decay=.69,fork=2,spread=.6,seed=1}=s
 ok(radius>0&&length>0&&taper>0&&taper<=1&&decay>0&&decay<=1,'无效枝长或半径')
 count(depth,10);count(fork,6)
 let stream=seed>>>0
 const random=()=>((stream=(Math.imul(stream,1664525)+1013904223)>>>0)/4294967296)
 const start=vector(s.origin??[0,0,0]),axis=vector(s.direction??[0,1,0]).normalize()
 ok(axis.lengthSq()>.99,'枝干需要方向')
 const queue=[{start,axis,level:0,id:'stem',parent:root}],ends=[]
 anchors.start=start.toArray()
 for(let i=0;i<queue.length;i++){
  const {start:a,axis:d,level,id,parent}=queue[i]
  const l=length*decay**level,r=radius*taper**level
  const side=new V(...randDir(random)).cross(d).normalize(),up=d.clone().cross(side)
  const b=a.clone().addScaledVector(d,l),bend=s.bend??.11
  const path=u=>a.clone().lerp(b,u).addScaledVector(side,bend*l*Math.sin(Math.PI*u)).toArray()
  const node=add(id,c.sweep(proxy?5:12,proxy?5:10,path,(u,t)=>[Math.cos(t)*r*(1-u*(1-taper)),Math.sin(t)*r*(1-u*(1-taper))]),s.material,parent)
  node.userData.end=b.toArray()
  node.userData.branch={level,radius:r*taper,source:parent.name}
  if(!proxy&&level) add(id+'Bud',new T.SphereGeometry(r*1.045,10,7),s.jointMaterial??s.material,node).position.copy(a)
  if(level+1===depth){
   anchors[id]=b.toArray();ends.push({id,xyz:b.toArray(),direction:d.toArray(),radius:r*taper})
   if(s.tipMaterial)add(id+'Tip',new T.SphereGeometry(r*1.38,proxy?6:12,8),s.tipMaterial,node).position.copy(b)
  }else{
   const shift=random()*tau
   for(let k=0;k<fork;k++){
    const theta=shift+k*tau/fork
    const dir=d.clone().multiplyScalar(Math.cos(spread)).addScaledVector(side,Math.sin(spread)*Math.cos(theta)).addScaledVector(up,Math.sin(spread)*Math.sin(theta)).normalize()
    ok(queue.length<(s.limit??256)&&queue.length<512,'分枝数超限，请降低深度')
    queue.push({start:b.clone(),axis:dir,parent:node,level:level+1,id:id+'_'+k})
   }
  }
 }
 checks.push({type:'branches',count:queue.length,tips:ends.length,minRadius:Math.min(...ends.map(e=>e.radius)),maxGap:Math.max(...queue.map(q=>q.level?vector(q.start.toArray()).distanceTo(vector(q.parent.userData.end)):0))})
 return ends
}
function membrane({c,s,anchors,add,checks,drivers,proxy}){
 const cols=count(proxy?10:s.cols??36),rows=count(proxy?6:s.rows??20)
 const {surface,pressure,weight,stretchLimit=4}=s
 ok(typeof surface==='function','膜面需要 surface(u,v,pressure)')
 const base=(u,v)=>surface(u,v,0),g=c.sheet(cols,rows,base),obj=add('Film',g,s.material)
 const pinned=s.pins??[[0,0],[1,0],[0,1],[1,1]]
 let drift=0,maxStretch=1,minNormal=1
 const target=(u,v)=>surface(u,v,typeof pressure==='function'?pressure(u,v):1)
 for(const [i,[u,v]] of pinned.entries()){
  const p=base(u,v)
  anchors['pin'+i]=p;drift=Math.max(drift,vector(p).distanceTo(vector(target(u,v))))
 }
 ok(drift<=(s.pinTolerance??1e-5),'膜面挂点漂移 '+drift)
 const p=g.attributes.position,posed=c.sheet(cols,rows,target)
 const v=(g,i)=>new V().fromBufferAttribute(g.attributes.position,i)
 const normal=(g,i)=>new V().fromBufferAttribute(g.attributes.normal,i)
 for(let i=0;i<p.count;i++){
  const a=normal(g,i),b=normal(posed,i)
  if(a.lengthSq()&&b.lengthSq())minNormal=Math.min(minNormal,a.dot(b))
  for(const j of [i%(cols+1)?i-1:-1,i-cols-1])if(j>=0){
   const d=v(g,i).distanceTo(v(g,j))
   if(d>1e-8)maxStretch=Math.max(maxStretch,v(posed,i).distanceTo(v(posed,j))/d)
  }
 }
 ok(maxStretch<=stretchLimit&&minNormal>=(s.minNormal??0),'膜面伸展或法线超限 '+maxStretch+' / '+minNormal)
 if(weight){
  c.flex(obj,[(x,y,z,u,v,i)=>new V().fromBufferAttribute(posed.attributes.position,i).toArray()],(t,u)=>[weight(t,u)])
  drivers.push({node:obj.name,property:'morphTargetInfluences'})
 }
 checks.push({type:'film',pins:pinned.length,drift,maxStretch,minNormal})
}
function deploy({c,s,root,parts,anchors,checks,drivers,proxy}){
 const ids=new Set(),angles=[]
 count(s.panels?.length,128)
 for(const [i,p] of s.panels.entries()){
  const key=p.id
  ok(/^[a-zA-Z][a-zA-Z0-9_-]*$/.test(key)&&!ids.has(key),'展开分片需要稳定编号')
  ids.add(key)
  const axis=vector(p.axis).normalize(),pivot=vector(p.pivot),limits=p.limits??s.limits
  ok(axis.lengthSq()>.99&&limits?.length===2&&limits.every(Number.isFinite)&&limits[0]<limits[1],'检查展开轴或角度范围')
  const at=c.add(root,s.id+'_'+key)
  at.position.copy(pivot)
  const rest=at.quaternion.clone().setFromEuler(new T.Euler(...(p.rotation??[0,0,0])))
  at.quaternion.copy(rest)
  const panel=s.make(c,at,p,i,proxy)
  ok(at.children.length,'缺失展开面 '+key)
  const fn=p.angle??s.angle??curve(p.keys)
  const angle=(t,u)=>{
   const a=fn(t,u,i,p.order??i)
   ok(a>=limits[0]-1e-7&&a<=limits[1]+1e-7,'分片越过限位 '+key)
   return a
  }
  c.key(at,'quaternion',(t,u)=>rest.clone().multiply(new T.Quaternion().setFromAxisAngle(axis,angle(t,u))).toArray())
  const extent=panel?.tip??p.tip
  anchors[key]=pivot.toArray()
  const local={pivot:[0,0,0]}
  if(extent)local.tip=vector(extent).toArray()
  parts.push({id:at.name,node:at.name,parent:s.id,role:'leaf',layer:s.layer??'skin',anchors:local,joint:{type:'revolute',axis:axis.toArray(),pivot:'pivot',limits},inspect:{label:p.label??key,order:p.order??i,explode:p.explode}})
  drivers.push({node:at.name,property:'quaternion',order:p.order??i})
  angles.push({at,pivot,axis,rest,angle,start:p.seamStart,end:p.seamEnd})
 }
 const samples=[]
 for(const u of s.checkAt??[0,.25,.5,.75,1]){
  const t=u*c.duration,positions=angles.map(x=>{
   const q=x.rest.clone().multiply(new T.Quaternion().setFromAxisAngle(x.axis,x.angle(t,u)))
   const world=p=>p?vector(p).applyQuaternion(q).add(x.pivot):null
   return {start:world(x.start),end:world(x.end)}
  })
  const gaps=positions.flatMap(({end},i)=>end&&positions[(i+1)%positions.length].start?[end.distanceTo(positions[(i+1)%positions.length].start)]:[])
  const gap=gaps.length?Math.max(...gaps):null
  if(s.seamLimit!=null)ok(gaps.length===positions.length&&gap<=s.seamLimit,'展开接缝偏差 '+gap)
  samples.push({u,gap})
 }
 checks.push({type:'hinges',samples,pivotDrift:Math.max(...angles.map(x=>x.at.position.distanceTo(x.pivot)))})
}
function route({c,s,anchors,add,checks,proxy,drivers}){
 const {radius=.025,points,width,thickness,follow}=s
 ok(radius>0&&points?.length>=2&&points.every(point),'无效路径')
 const source=new T.CatmullRomCurve3(points.map(vector))
 const length=source.getLength()
 ok(length>0,'连接路径长度为零')
 const path=resample(source.getPoints(proxy?20:100).map(x=>x.toArray()),length/(proxy?12:count(s.steps??42,300)))
 const segments=path.length-1,profile=width?roundedProfile(width,thickness,proxy?1:3):null
 const n=profile?.length??(proxy?6:12)
 const section=(u,a)=>profile?profile[Math.round(a/tau*n)%n]:[radius*Math.cos(a),radius*Math.sin(a)]
 const shape=pts=>c.sweep(segments,n,u=>pts[Math.round(u*segments)],section,s.up)
 const obj=add('Line',shape(path),s.material)
 const d=path.map(vector),tangents=d.slice(1).map((x,i)=>x.clone().sub(d[i]).normalize())
 let bend=Infinity
 for(let i=1;i<tangents.length;i++){
  const a=tangents[i-1].angleTo(tangents[i])
  if(a>1e-6)bend=Math.min(bend,d[i-1].distanceTo(d[i+1])/(2*Math.sin(a)))
 }
 ok(bend>=(s.minRadius??0),'路径弯曲过急 '+bend)
 const target=follow?path.map((p,i)=>follow(p,i/segments)):null
 if(follow){
  const g=shape(target)
  c.flex(obj,[(x,y,z,u,v,i)=>new V().fromBufferAttribute(g.attributes.position,i).toArray()],(t,u)=>[s.weight(t,u)])
  drivers.push({node:obj.name,property:'morphTargetInfluences'})
 }
 for(const [label,i] of [['start',0],['end',segments]]){
  anchors[label]=path[i]
  if(!s.ferrule)continue
  const axis=tangents[i?segments-1:0]
  const collar=add(label+'Socket',c.cap(s.collarRadius??Math.max(radius*1.55,(width??0)*.6),radius*2,proxy?8:20),s.ferrule)
  collar.quaternion.setFromUnitVectors(new V(0,1,0),axis.clone().multiplyScalar(i?-1:1))
  collar.position.copy(d[i])
  if(follow)c.key(collar,'position',(t,u)=>d[i].clone().lerp(vector(target[i]),s.weight(t,u)).toArray())
 }
 checks.push({type:'route',length,minBend:Number.isFinite(bend)?bend:null,endpointError:Math.max(d[0].distanceTo(vector(points[0])),d.at(-1).distanceTo(vector(points.at(-1))))})
}
function skinPanels({c,s,add,checks,proxy}){
 const cols=count(s.cols,64),rows=count(s.rows,64),gap=s.gap??.07
 ok(gap>0&&gap<.75&&cols*rows<=768,'分片过密或缝宽无效')
 let skipped=0,minGap=Infinity
 for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
  const u0=i/cols,u1=(i+1)/cols,v0=j/rows,v1=(j+1)/rows
  if(s.skip?.(i,j)||s.openings?.some(([x,y,w,h])=>u0<x+w&&u1>x&&v0<y+h&&v1>y)){skipped++;continue}
  const pad=gap*(s.density?.((i+.5)/cols,(j+.5)/rows)??1)
  ok(pad>0&&pad<.9,'分片密度无效')
  minGap=Math.min(minGap,pad)
  const point=(u,v,d)=>s.surface((i+pad/2+u*(1-pad))/cols,(j+pad/2+v*(1-pad))/rows,d,i,j)
  const g=proxy?c.sheet(3,3,(u,v)=>point(u,v,0)):c.panel(s.segments??5,s.segments??5,point,s.depth??.01)
  add('Tile'+i+'_'+j,g,s.paint?.(i,j)??s.material)
 }
 ok(skipped<cols*rows,'所有面片都被避让区排除')
 checks.push({type:'tiles',skipped,minGap})
}
const builders={branch,membrane,deploy,route,skinPanels}
export function build(c,s,fidelity=c.proxy?'proxy':'full'){
 ok(Object.hasOwn(builders,s.kind)&&['full','proxy'].includes(fidelity),'未知构件或精度')
 const root=c.add(s.parent??c.root,s.id),parts=[],checks=[],drivers=[],anchors={}
 if(s.at)root.position.copy(vector(s.at))
 if(s.rotation)root.rotation.set(...s.rotation)
 const add=(name,g,m,parent=root)=>c.mesh(parent,s.id+'_'+name,g,m)
 const tips=builders[s.kind]({c,s,root,add,parts,anchors,checks,drivers,proxy:fidelity==='proxy'})
 parts.unshift({id:s.id,node:s.id,parent:s.parentId,role:s.role??s.kind,layer:s.layer??'structure',anchors,joint:s.joint,inspect:s.inspect})
 c.describe({schema:'genovate.artifact/1',parts,edges:s.edges??[]})
 root.updateWorldMatrix(true,true)
 const bounds=new T.Box3().setFromObject(root,true)
 const costs={meshes:0,triangles:0}
 root.traverse(o=>{if(o.isMesh){costs.meshes++;costs.triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3}})
 c.generatorReports.push({id:s.id,kind:s.kind,fidelity,costs,checks})
 return {root,parts,anchors,bounds,drivers,checks,costs,tips}
}
