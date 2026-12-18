import * as T from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {requireThat as check} from './scene.mjs'
const ok=(b,m)=>check(b,'RELATION_INVALID',m,4)
const finite=Number.isFinite
const V=T.Vector3
const vec=a=>Array.isArray(a)&&a.length===3&&a.every(finite)
const axis=a=>Number.isInteger(a)&&a>=0&&a<=2
// Cache only geometry, never poses. MeshBVH may change indices, so use a private clone.
const cache=new WeakMap()
function solid(o){
 ok(o.isMesh&&!o.isSkinnedMesh&&!o.morphTargetInfluences,'间隙检查仅接受刚性网格 '+o.name)
 if(!cache.has(o.geometry)){
   const g=o.geometry.clone();g.boundsTree=new MeshBVH(g,{indirect:true})
   cache.set(o.geometry,g)
 }
 return cache.get(o.geometry)
}
function contains(g,other,rel){
 const p=new V().fromBufferAttribute(other.attributes.position,0).applyMatrix4(rel)
 const hits=g.boundsTree.raycast(new T.Ray(p,new V(.389,.751,.317).normalize()),T.DoubleSide)
 const d=hits.map(h=>h.distance).sort((a,b)=>a-b)
 return d.filter((x,i)=>!i||x-d[i-1]>1e-7).length%2===1
}
function gap(a,b,closed,threshold,report){
 const g=solid(a),h=solid(b)
 const scale=a.getWorldScale(new V())
 ok(scale.x>0&&Math.max(Math.abs(scale.x-scale.y),Math.abs(scale.x-scale.z))<1e-6&&Math.abs(b.matrixWorld.determinant())>1e-12,'间隙基准须等比且无奇异变换 '+a.name)
 if(threshold!=null){
   if(!g.boundingBox)g.computeBoundingBox()
   if(!h.boundingBox)h.computeBoundingBox()
   const x=g.boundingBox.clone().applyMatrix4(a.matrixWorld),y=h.boundingBox.clone().applyMatrix4(b.matrixWorld)
   const delta=k=>Math.max(0,x.min[k]-y.max[k],y.min[k]-x.max[k])
   const lower=Math.hypot(delta('x'),delta('y'),delta('z'))
   if(lower>threshold+1e-8){report.boxCertified++;return lower}
 }
 const rel=a.matrixWorld.clone().invert().multiply(b.matrixWorld)
 if(g.boundsTree.intersectsGeometry(h,rel))return 0
 if(closed&&(contains(g,h,rel)||contains(h,g,rel.clone().invert())))return 0
 return g.boundsTree.closestPointToGeometry(h,rel).distance*scale.x
}
function prepare(rule,lookup,d){
 const {id,kind,from=0,to=d}=rule
 ok(typeof id==='string'&&id.trim()&&finite(from)&&finite(to)&&from>=0&&to>=from&&to<=d+.00001,'编号或时间窗口无效 '+id)
 const node=x=>{const n=lookup.get(typeof x==='string'?x:x?.part);ok(n,id+' 缺少节点 '+JSON.stringify(x));return n}
 const anchor=x=>{
   const n=node(x),p=typeof x==='string'?[0,0,0]:x.at??[0,0,0]
   ok(vec(p),id+' 局部坐标无效')
   if(x.vertex!=null)ok(n.isMesh&&Number.isInteger(x.vertex)&&x.vertex>=0&&x.vertex<n.geometry.attributes.position.count,id+' 顶点越界')
   return ()=>n.localToWorld(x.vertex==null?new V(...p):n.getVertexPosition(x.vertex,new V()))
 }
 const sample=m=>{
   if(m.metric==='distance'){
     const a=anchor(m.a),b=anchor(m.b);return ()=>a().distanceTo(b())
   }
   if(m.metric==='axis'){
     const a=anchor(m.a),b=m.frame?node(m.frame):null
     ok(axis(m.axis),id+' 轴无效')
     return ()=>(b?b.worldToLocal(a()):a()).getComponent(m.axis)
   }
   if(m.metric==='angle'){
     const a=node(m.a),b=node(m.b)
     let start
     return ()=>{
       const q=b.getWorldQuaternion(new T.Quaternion()).invert().multiply(a.getWorldQuaternion(new T.Quaternion()))
       start??=q.clone()
       return T.MathUtils.radToDeg(start.angleTo(q))
     }
   }
   if(m.metric==='gap'){
     const a=node(m.a),b=node(m.b)
     ok(a!==b,id+' 重复碰撞对象')
     if(m.clearanceOnly){
       ok(kind==='bounds'&&finite(m.min)&&m.min>0&&m.max===undefined,id+' 快速间隙只支持正下限 bounds')
       r.boxCertified=0;r.measurement='conservative_lower_bound'
     }
     return ()=>gap(a,b,m.closed,m.clearanceOnly?m.min:null,r)
   }
   ok(false,id+' 未知测量 '+m.metric)
 }
 const r={id,clip:rule.clip,kind,from,to,samples:0,failures:0,low:Infinity,high:-Infinity}
 function fail(t,message){
   if(!r.failures++)Object.assign(r,{first:t,message})
   r.last=t
 }
 const record=(v,t)=>{
   ok(finite(v),id+' 非有限测量')
   if(v<r.low){r.low=v;r.lowTime=t}
   if(v>r.high){r.high=v;r.highTime=t}
 }
 let step,finish=()=>{}
 if(kind==='support'){
   const {groups,minGroups=1,tolerance,maxSlip}=rule
   ok(groups?.length&&Number.isInteger(minGroups)&&minGroups>=1&&minGroups<=groups.length&&finite(tolerance)&&tolerance>=0&&finite(maxSlip)&&maxSlip>=0,id+' 支撑参数无效')
   const velocity=rule.surfaceVelocity??[0,0,0]
   ok(vec(velocity),id+' 接触面速度无效')
   r.slip=0
   const probes=groups.map(group=>{
     ok(group.length,id+' 空支撑组')
     return group.map(p=>{
       const point=anchor(p)
       ok(axis(p.axis)&&finite(p.plane),id+' 接触面无效')
       ok(velocity[p.axis]===0,id+' 只允许接触面内的速度')
       let start
       return t=>{
         const x=point(),e=Math.abs(x.getComponent(p.axis)-p.plane)
         if(e>tolerance){start=null;return false}
         x.setComponent(p.axis,0).addScaledVector(new V(...velocity),-t);start??=x.clone()
         const slip=start.distanceTo(x);r.slip=Math.max(r.slip,slip)
         if(slip>maxSlip)fail(t,p.part+' 支撑期滑移 '+slip)
         return true
       }
     })
   })
   step=t=>{
     const count=probes.map(g=>g.map(f=>f(t)).every(Boolean)).filter(Boolean).length
     record(count,t);if(count<minGroups)fail(t,'完整支撑组 '+count+' < '+minGroups)
   }
 }else if(kind==='sequence'){
   ok(Array.isArray(rule.events)&&rule.events.length>=2,id+' 至少两件事')
   const events=rule.events.map(e=>{
     ok(finite(e.level)&&['above','below'].includes(e.when),id+' 需要 above/below 和阈值')
     return {...e,value:sample(e)}
   })
   r.times=events.map(()=>null)
   step=t=>{
     events.forEach((e,i)=>{
       const v=e.value();ok(finite(v),id+' 事件值无效')
       if(r.times[i]===null&&(e.when==='above'?v>=e.level:v<=e.level))r.times[i]=t
     })
     record(r.times.filter(x=>x!=null).length,t)
   }
   finish=()=>r.times.forEach((t,i)=>{
     if(t===null)fail(to,'未触发事件 '+i)
     else if(i){
       const lag=t-r.times[i-1]
       if(lag<=0||lag<(events[i].minDelay??0)-1e-6||lag>(events[i].maxDelay??Infinity)+1e-6)fail(t,'事件 '+i+' 顺序或延时无效 '+lag)
     }
   })
 }else{
   ok(['bounds','travel','reach'].includes(kind),id+' 未知规则')
   const measure=sample(rule),{min=-Infinity,max=Infinity}=rule
   ok((finite(min)||finite(max))&&min<=max&&[rule.min,rule.max].every(x=>x===undefined||finite(x)),id+' 边界无效')
   step=t=>{
     const v=measure();record(v,t)
     if(kind==='bounds'&&(v<min||v>max))fail(t,'测量 '+v+' 超出 ['+min+','+max+']')
     if(kind==='reach'&&v>=min&&v<=max)r.reached??=t
   }
   finish=()=>{
     if(kind==='travel'){
       r.range=r.high-r.low
       if(r.range<min||r.range>max)fail(r.highTime,'行程 '+r.range+' 超出 ['+min+','+max+']')
     }
     if(kind==='reach'&&r.reached==null)fail(to,'未进入指定区间')
   }
 }
 return {r,step(t){if(t>=from-1e-6&&t<=to+1e-6){r.samples++;step(t)}},finish(){ok(r.samples,id+' 无采样');finish()}}
}
export function evaluate(scene,clips,spec){
 const {hz=60,rules}=spec
 ok(Number.isInteger(hz)&&hz>0&&hz<=240&&Array.isArray(rules)&&rules.length&&rules.length<=512,'检查关系采样率与规则列表')
 ok(new Set(rules.map(r=>r.id)).size===rules.length,'规则编号重复')
 const lookup=new Map(),reports=[]
 scene.traverse(o=>{if(o.name)lookup.set(o.name,o)})
 for(const clip of clips){
   const selected=rules.filter(r=>r.clip===clip.name||r.clip==='*')
   if(!selected.length){ok(!spec.allClips,'未覆盖 '+clip.name);continue}
   const d=clip.duration,N=Math.ceil(d*hz)
   ok(N<=72000,'关系检查采样超限')
   const tasks=selected.map(r=>prepare({...r,clip:clip.name},lookup,d))
   const times=new Set(Array.from({length:N+1},(_,i)=>i*d/N))
   for(const {r} of tasks){times.add(r.from);times.add(Math.min(r.to,d))}
   const mixer=new T.AnimationMixer(scene),action=mixer.clipAction(clip)
   action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;action.play()
   try{
     for(const t of [...times].sort((a,b)=>a-b)){
       action.paused=false;mixer.setTime(t);scene.updateMatrixWorld(true)
       for(const task of tasks)task.step(t)
     }
     for(const task of tasks){task.finish();reports.push(task.r)}
   }finally{mixer.stopAllAction();scene.updateMatrixWorld(true)}
 }
 ok(rules.every(rule=>reports.some(r=>r.id===rule.id)),'存在未知动作')
 return {status:reports.some(r=>r.failures)?'failed':'passed',hz,reports}
}
