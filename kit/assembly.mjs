import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {sweep} from './organic.mjs'
const V=T.Vector3,Z=new V(0,0,1),tau=2*Math.PI
function valid(v,s){if(!v)throw Object.assign(Error(s),{code:'ASSEMBLY_INVALID',exit:4})}
const sp=(x,n)=>Math.sign(x)*Math.abs(x)**(2/n)
export function assembly(ctx){
 const {root,add,mesh}=ctx,items=[],drivers=[],rules=[],cache=new Map()
 const geo=(key,fn)=>{if(!cache.has(key))cache.set(key,fn());return cache.get(key)}
 function piece(parent,id,role){
   const node=add(parent,id)
   node.userData.function=role
   items.push({id,parent:parent.name,role})
   return node
 }
 const part=(p,id,g,m,pos)=>{const o=mesh(p,id,g,m);o.position.fromArray(pos);return o}
 function block(p,id,size,r,m,pos=[0,0,0]){
   valid(size.every(x=>Number.isFinite(x)&&x>0)&&r>=0&&2*r<=Math.min(...size),id+' 圆角越界')
   return part(p,id,geo('round'+size+'/'+r,()=>new RoundedBoxGeometry(...size,3,r)),m,pos)
 }
 // Stations are [x, local half-height, local half-width, centerY, centerZ, exponent].
 function mold(stations){
   valid(stations.length>=2&&stations.every((a,i)=>a.length>=3&&a.every(Number.isFinite)&&a[1]>0&&a[2]>0&&(a[5]??2)>=1&&(!i||a[0]>stations[i-1][0])),'壳体截面须沿 X 递增且有正半径')
   const S=stations.map(([x,h,w,y=0,z=0,n=2])=>[x,h,w,y,z,n])
   const start=S[0][0],length=S.at(-1)[0]-start
   function profile(u){
     const x=start+u*length
     let j=1
     while(j<S.length-1&&x>S[j][0])j++
     const a=S[j-1],b=S[j],p=S[j-2]??a,q=S[j+1]??b,d=b[0]-a[0],s=(x-a[0])/d
     return a.map((v,k)=>{
       const m=(b[k]-p[k])/(b[0]-p[0]),n=(q[k]-a[k])/(q[0]-a[0])
       const val=v+(b[k]-v)*s*s*(3-2*s)+s*(1-s)*d*(m*(1-s)-n*s)
       return Math.max(Math.min(v,b[k]),Math.min(Math.max(v,b[k]),val))
     })
   }
   function point(u,a,offset=0){
     const [x,h,w,y,z,n]=profile(u)
     valid(h+offset>0&&w+offset>0,'内层厚度超出截面半径')
     return [x,y+(h+offset)*sp(Math.cos(a),n),z+(w+offset)*sp(Math.sin(a),n)]
   }
   // Closed cross section around the perimeter of a patch, including inner skin and edge returns.
   function shell(p,id,m,{u=[0,1],a=[0,tau],thickness=.015,lift=0,rows=30,cols=32,lip=.003}={}){
     const [u0,u1]=u,[a0,a1]=a
     valid(u0>=0&&u1<=1&&u0<u1&&a0<a1&&a1-a0<=tau+1e-6&&thickness>lip&&lip>=0&&Number.isInteger(rows)&&Number.isInteger(cols)&&rows>=2&&cols>=3,id+' 分片区间无效')
     const points=[],uv=[],indices=[],nx=cols+1,plane=nx*(rows+1)
     const wrap=a1-a0>=tau-1e-6
     for(let layer=0;layer<2;layer++)for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
       const v=j/rows,s=i/cols,edge=j===0||j===rows||(!wrap&&(i===0||i===cols))
       points.push(...point(u0+v*(u1-u0),a0+s*(a1-a0),lift-(layer?thickness:edge?lip:0)))
       uv.push(s,v)
       if(i<cols&&j<rows){
         const k=layer*plane+j*nx+i,l=k+nx
         if(!layer)indices.push(k,k+1,l,l,k+1,l+1)
         else indices.push(k,l,k+1,l,l+1,k+1)
       }
     }
     function rim(i,j){indices.push(i,i+plane,j,j,i+plane,j+plane)}
     for(let i=0;i<cols;i++){rim(i,i+1);rim(plane-nx+i+1,plane-nx+i)}
     if(!wrap)for(let j=0;j<rows;j++){rim((j+1)*nx,j*nx);rim(j*nx+cols,(j+1)*nx+cols)}
     const g=new T.BufferGeometry()
     g.setAttribute('position',new T.Float32BufferAttribute(points,3))
     g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals()
     if(wrap)for(let i=0;i<2*plane;i+=nx){
       const n=g.attributes.normal,v=new V().fromBufferAttribute(n,i).add(new V().fromBufferAttribute(n,i+cols)).normalize()
       for(const k of [i,i+cols])n.setXYZ(k,v.x,v.y,v.z)
     }
     const o=mesh(p,id,g,m);o.userData.function='shell'
     items.push({id,parent:p.name,role:'shell',u,a,thickness})
     return o
   }
   return {point,shell}
 }
 function drum(p,id,r,h,m,z=0,sides=32){
   const g=geo('cyl'+[r,h,sides],()=>new T.CylinderGeometry(r,r,h,sides).rotateX(Math.PI/2))
   return part(p,id,g,m,[0,0,z])
 }
 function hub(p,id,r,width,palette,pos=[0,0,0],bolts=8){
   const {joint,alloy,shell,trim}=palette
   valid(r>0&&width>0&&Number.isInteger(bolts)&&bolts>=3&&bolts<=24,id+' 轮毂尺寸无效')
   const o=piece(p,id,'bearing');o.position.fromArray(pos)
   drum(o,id+'Barrel',r*.78,width,joint)
   for(const s of [-1,1]){
     const tag=id+(s<0?'Back':'Face'),z=s*width/2
     drum(o,tag+'Flange',r,r*.22,alloy,z)
     drum(o,tag+'Seal',r*.91,r*.11,joint,z+s*r*.135)
     drum(o,tag+'Cover',r*.61,r*.14,shell,z+s*r*.22)
     drum(o,tag+'Boss',r*.34,r*.12,trim,z+s*r*.3,12)
     for(let j=0;j<bolts;j++){
       const bolt=drum(o,tag+'Bolt'+j,r*.071,r*.086,alloy,z+s*r*.211,6)
       bolt.position.x=r*.769*Math.cos(tau*j/bolts);bolt.position.y=r*.769*Math.sin(tau*j/bolts)
     }
   }
   return o
 }
 const at=(p,xyz=[0,0,0])=>({part:p.name,at:xyz})
 function pins(id,A,B,tol){
   const endpoint=x=>{const o=ctx.parts.get(x.part);valid(o&&x.at?.length===3&&x.at.every(Number.isFinite),id+' 端点无效');return ()=>new V(...x.at).applyMatrix4(o.matrixWorld)}
   const a=endpoint(A),b=endpoint(B)
   return ()=>{const inv=root.matrixWorld.clone().invert();return [a().applyMatrix4(inv),b().applyMatrix4(inv)]}
 }
 function attach(id,a,b,max){rules.push({id,clip:'*',kind:'bounds',metric:'distance',a,b,max})}
 function piston(id,A,B,{barrel,rod,radius:r,palette,tolerance=.003,engagement=.015}){
   const points=pins(id,A,B)
   valid([barrel,rod,r,tolerance,engagement].every(x=>x>0&&Number.isFinite(x))&&engagement<Math.min(barrel,rod),id+' 行程设置无效')
   const o=piece(root,id,'actuator'),end=add(o,id+'End'),{joint,alloy,trim}=palette
   Object.assign(items.at(-1),{A,B,barrel,rod,engagement})
   drum(o,id+'Sleeve',r,barrel,joint,barrel/2)
   for(const [k,z] of [r,barrel-r,barrel].entries())drum(o,id+'Collar'+k,r*1.21,.49*r,k===1?trim:alloy,z)
   drum(end,id+'Chrome',r*.61,rod,alloy,-rod/2)
   for(const [k,p] of [o,end].entries())part(p,id+'Knuckle'+k,geo('ball'+r,()=>new T.SphereGeometry(1.15*r,18,12)),joint,[0,0,0])
   attach(id+'StartPin',A,id,tolerance);attach(id+'EndPin',B,end.name,tolerance)
   rules.push({id:id+'Stroke',clip:'*',kind:'bounds',metric:'distance',a:A,b:B,min:Math.max(barrel,rod),max:barrel+rod-engagement})
   drivers.push(emit=>{
     const [a,b]=points(),dir=b.sub(a),length=dir.length()
     valid(length>1e-7,id+' 推杆两端重合')
     emit(o,'position',a);emit(o,'quaternion',new T.Quaternion().setFromUnitVectors(Z,dir.normalize()))
     emit(end,'position',new V(0,0,length))
   })
   return o
 }
 function hose(id,A,B,{sag=[0,-.25,0],radius=.015,segments=10,material,tolerance=.003}){
   valid(Number.isInteger(segments)&&segments>=3&&segments<=32&&radius>0&&sag.length===3&&sag.every(Number.isFinite),id+' 管线参数无效')
   const points=pins(id,A,B),rig=piece(root,id,'hose'),bones=[],N=segments
   Object.assign(items.at(-1),{A,B,sag,radius,segments})
   for(let i=0;i<=N;i++)bones.push(ctx.bone(rig,id+'Spool'+i,[0,0,i/N]))
   const g=sweep(N*2,10,t=>[0,0,t],(_,a)=>[radius*Math.cos(a),radius*Math.sin(a)])
   const obj=ctx.skin(root,id+'Jacket',g,material,bones,(_x,_y,z,i)=>{
     const f=Math.floor(i/11)/2,k=Math.min(N-1,Math.floor(f));return [[k,1-f+k],[k+1,f-k]]
   })
   attach(id+'StartPin',A,bones[0].name,tolerance);attach(id+'EndPin',B,bones[N].name,tolerance)
   drivers.push(emit=>{
     const [a,b]=points(),dir=b.clone().sub(a),bend=new V(...sag)
     for(let i=0;i<=N;i++){
       const u=i/N,v=dir.clone().addScaledVector(bend,4-8*u)
       valid(v.length()>1e-7,id+' 曲线切向退化')
       emit(bones[i],'position',a.clone().lerp(b,u).addScaledVector(bend,4*u*(1-u)))
       emit(bones[i],'quaternion',new T.Quaternion().setFromUnitVectors(Z,v.normalize()))
     }
   })
   return obj
 }
 // Evaluate the author's hierarchy first, then bake world-space followers into ordinary GLB tracks.
 function follow(clip,times){
   if(!drivers.length)return clip
   const mix=new T.AnimationMixer(root),action=mix.clipAction(clip).setLoop(T.LoopOnce,1).play()
   action.clampWhenFinished=true
   const tracks=new Map()
   function emit(obj,key,v){
     const name=obj.name+'.'+key
     if(!tracks.has(name)){
       valid(!clip.tracks.some(t=>t.name===name),name+' 随动轨道冲突')
       tracks.set(name,{values:[],rot:v.isQuaternion})
     }
     const a=tracks.get(name)
     if(a.rot&&a.last&&a.last.dot(v)<0)v.set(-v.x,-v.y,-v.z,-v.w)
     a.last=v;a.values.push(...v.toArray())
   }
   try{for(const t of times){
     action.paused=false;mix.setTime(t);root.updateMatrixWorld(true)
     drivers.forEach(fn=>fn(emit))
   }}finally{mix.stopAllAction();root.updateMatrixWorld(true)}
   for(const [name,a] of tracks)clip.tracks.push(new (a.rot?T.QuaternionKeyframeTrack:T.VectorKeyframeTrack)(name,times,a.values))
   return clip
 }
 return {piece,block,mold,drum,hub,piston,hose,at,items,rules,follow}
}
