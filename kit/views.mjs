import fs from 'node:fs'
import path from 'node:path'
import {PNG} from 'pngjs'
import * as T from 'three'
import {holes,boundaryError} from './silhouette.mjs'
import {readGLB,requireThat} from './scene.mjs'
const check=(ok,msg)=>requireThat(ok,'REFERENCE_INVALID',msg)
function crop(image,spec,name){
 const {data,width,height}=image
 const [x,y,w,h]=spec.rect??[0,0,width,height]
 check([x,y,w,h].every(Number.isInteger)&&x>=0&&y>=0&&w>8&&h>8&&x+w<=width&&y+h<=height,name+' 裁剪越界')
 let l=w,r=-1,t=h,b=-1
 const mask=new Uint8Array(w*h)
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const k=((y+j)*width+x+i)*4
   if(data[k+3]<128||(!spec.alpha&&Math.min(data[k],data[k+1],data[k+2])>=(spec.threshold??232)))continue
   mask[j*w+i]=1;l=Math.min(i,l);r=Math.max(i,r);t=Math.min(j,t);b=Math.max(j,b)
 }
 check(r-l>=8&&b-t>=8&&!(l===0&&t===0&&r===w-1&&b===h-1),name+' 前景为空、太小或占满裁剪区')
 if(spec.fill){
   // Enclosed highlights on light porcelain are foreground. Opt in only on solid objects.
   const queue=new Int32Array(w*h)
   let tail=0
   const push=i=>{if(mask[i]===0){mask[i]=2;queue[tail++]=i}}
   for(let i=0;i<w;i++){push(i);push((h-1)*w+i)}
   for(let j=0;j<h;j++){push(j*w);push(j*w+w-1)}
   for(let k=0;k<tail;k++){
     const i=queue[k]
     if(i%w)push(i-1)
     if(i%w<w-1)push(i+1)
     push(i-w);push(i+w)
   }
   for(let i=0;i<mask.length;i++)mask[i]=Number(mask[i]!==2)
 }
 const W=r-l+1,H=b-t+1
 const pixel=(i,j)=>i>=0&&i<W&&j>=0&&j<H&&mask[(t+j)*w+l+i]
 const columns=[],rows=[]
 for(let j=0;j<H;j++)for(let i=0;i<W;i++)if(pixel(i,j)){
   columns[i]??=[j,j];columns[i][1]=j
   rows[j]??=[i,i];rows[j][1]=i
 }
 const read=(a,u)=>{
   const i=Math.max(0,Math.min(a.length-1,Math.round(u*(a.length-1))))
   for(let k=0;k<a.length;k++)if(a[i-k]||a[i+k])return a[i-k]??a[i+k]
 }
 return {W,H,pixel,col:u=>read(columns,u),row:u=>read(rows,u)}
}
export function reference(source){
 const dir=path.resolve(source,'parts'),file=path.join(dir,'views.json')
 if(!fs.existsSync(file))return
 const {length:L,views,details=[]}=JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''))
 check(Number.isFinite(L)&&L>0&&views?.side&&views?.top,'需要正长度、侧视和顶视')
 const cache=new Map(),maps={}
 check(Array.isArray(details)&&details.length<=12,'最多十二个局部')
 const targets={}
 for(const spec of details){
   spec.part??=spec.partId
   spec.referenceId??=spec.part
   spec.weight??=1
   check(/^[A-Za-z][A-Za-z0-9_-]*$/.test(spec.referenceId)&&Number.isFinite(spec.weight)&&spec.weight>0,'局部参考标识或权重无效')
   check(!spec.pose||spec.pose==='bind'||typeof spec.pose.clip==='string'&&Number.isFinite(spec.pose.tSec)&&spec.pose.tSec>=0,'检查局部参考姿态')
   check((spec.lockedRegions??[]).every(r=>r.rect?.length===4&&r.rect.every(x=>Number.isFinite(x)&&x>=0&&x<=1)&&r.rect[2]>0&&r.rect[3]>0&&r.rect[0]+r.rect[2]<=1&&r.rect[1]+r.rect[3]<=1&&r.maxError>=0&&r.maxError<=1),'检查保护区和允许误差')
   check(spec&&/^[A-Za-z][A-Za-z0-9_-]*$/.test(spec.part)&&['front','top','side'].includes(spec.view)&&Number.isFinite(spec.width)&&spec.width>0&&spec.center?.length===3&&spec.center.every(Number.isFinite)&&!targets['part-'+spec.referenceId],'需要唯一的局部节点、投影方向、图宽和局部中心')
   targets['part-'+spec.referenceId]=spec
 }
 for(const name of ['side','top','front',...Object.keys(targets)]){
   const spec=targets[name]??views[name];if(!spec)continue
   check(typeof spec.file==='string'&&/\.png$/i.test(spec.file),name+' 需要 PNG')
   const f=path.resolve(dir,spec.file)
   check(f.startsWith(dir+path.sep)&&fs.existsSync(f)&&fs.realpathSync(f).startsWith(fs.realpathSync(dir)+path.sep),name+' 文件必须在 parts 内')
   if(!cache.has(f)){
     check(fs.statSync(f).size<=20e6,name+' 图片文件太大')
     const data=fs.readFileSync(f)
     check(data.length>24&&data.readUInt32BE(16)*data.readUInt32BE(20)<=8e6,name+' 限制 800 万像素')
     cache.set(f,PNG.sync.read(data))
   }
   const m=maps[name]=crop(cache.get(f),spec,name)
   m.scale=targets[name]?spec.width/m.W:name==='front'?maps.side.H*maps.side.scale/m.H:L/m.W
   if(targets[name]){
     m.spec=spec
     m.profile=v=>{
       const [l,r]=m.row(1-v)
       return [(l-m.W/2)*m.scale+spec.center[0],(r+1-m.W/2)*m.scale+spec.center[0],(v-.5)*m.H*m.scale+spec.center[1]]
     }
   }
 }
 const {side,top,front}=maps
 const height=side.H*side.scale,width=top.H*top.scale,frontWidth=front?.W*front?.scale
 function at(u){
   const [t,b]=side.col(u),[l,r]=top.col(u)
   return {x:L*(u-.5),y:(side.H-1-t-b)*side.scale/2,z:(l+r+1-top.H)*top.scale/2,
     ry:(b-t+1)*side.scale/2,rz:(r-l+1)*top.scale/2}
 }
 const row=(v,minU=0)=>{
   const j=Math.round(v*(side.H-1))
   let [a,b]=side.row(v)
   if(minU>0){
     a=Math.floor(minU*side.W)
     while(a<b&&!side.pixel(a,j))a++
   }
   return [a*side.scale-L/2,(b+1)*side.scale-L/2]
 }
 const local=Object.fromEntries(details.map(d=>[d.referenceId,maps['part-'+d.referenceId]]))
 for(const d of details)if(!Object.hasOwn(local,d.part))Object.defineProperty(local,d.part,{value:local[d.referenceId]})
 return {length:L,height,width,frontWidth,at,row,maps,details:local}
}
// Triangle union in orthographic pixels. Keep registration fixed across revisions.
export async function measure(ref,bytes,out,artifact){
 const {scene,animations}=await readGLB(bytes)
 return measureScene(ref,scene,out,animations,artifact)
}
function sample(scene){
 scene.updateMatrixWorld(true)
 const triangles=[],point=new T.Vector3()
 scene.traverse(o=>{
   if(!o.isMesh)return
   const g=o.geometry,xyz=[]
   for(let i=0;i<g.attributes.position.count;i++)xyz.push(o.getVertexPosition(i,point).applyMatrix4(o.matrixWorld).toArray())
   triangles.push({xyz,idx:g.index?.array,o})
 })
 return triangles
}
export function measureScene(ref,scene,out,clips=[],artifact){
 const bind=sample(scene),point=new T.Vector3()
 const views={},details={}
 for(const [name,m] of Object.entries(ref.maps)){
   const N=480,p=N/(1.15*Math.max(m.W,m.H)*m.scale),mid=N/2-.5
   const hit=new Uint8Array(N*N)
   let clipped=false
   const spec=m.spec,pose=spec?.pose
   let mixer
   if(pose&&pose!=='bind'){
    const clip=clips.find(x=>x.name===pose.clip)
    check(clip&&pose.tSec<=clip.duration+.00001,'姿态不在当前片段 '+pose.clip)
    mixer=new T.AnimationMixer(scene)
    const action=mixer.clipAction(clip);action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;action.play()
    mixer.setTime(Math.min(clip.duration,pose.tSec))
   }
   const triangles=mixer?sample(scene):bind
   const semantic=spec?.partId&&artifact?.parts.find(x=>x.id===spec.partId)
   if(spec?.partId&&artifact)check(semantic&&(!spec.part||spec.part===spec.partId||spec.part===semantic.node),'映射到错误部件 '+spec.partId)
   const part=spec&&scene.getObjectByName(semantic?.node??spec.part),axis=spec?.view??name
   const occlusion=spec?.minVisible!=null
   const z=occlusion?new Float32Array(N*N).fill(-Infinity):null,owner=occlusion?new Uint8Array(N*N):null
   check(!m.spec||part,name+' 找不到局部节点')
   const subset=new Set()
   part?.traverse(o=>subset.add(o))
   const inv=part?.matrixWorld.clone().invert(),origin=part&&new T.Vector3(...m.spec.center)
   let included=0
   for(const {xyz,idx,o} of triangles){
     const target=!part||subset.has(o)
     if(!target&&!occlusion)continue
     if(target)included++
     const pts=xyz.map(v=>{
       const [x,y,z]=part?point.fromArray(v).applyMatrix4(inv).sub(origin).toArray():v
       return [mid+p*(axis==='front'?z:x),mid+p*(axis==='top'?z:-y),axis==='front'?-x:axis==='top'?y:z]
     })
     for(let i=0;i<(idx?.length??pts.length);i+=3){
       const [a,b]=pts[idx?.[i]??i],[c,d]=pts[idx?.[i+1]??i+1],[e,f]=pts[idx?.[i+2]??i+2]
       const det=(c-a)*(f-b)-(e-a)*(d-b)
       if(Math.abs(det)<1e-10)continue
       const l=Math.ceil(Math.min(a,c,e)),r=Math.max(a,c,e),t=Math.ceil(Math.min(b,d,f)),bot=Math.max(b,d,f)
       if(target&&(l<0||t<0||r>N||bot>N))clipped=true
       for(let j=Math.max(0,t);j<=Math.min(N-1,bot);j++)for(let k=Math.max(0,l);k<=Math.min(N-1,r);k++){
         const u=((k-a)*(f-b)-(j-b)*(e-a))/det,v=((j-b)*(c-a)-(k-a)*(d-b))/det
         if(u>=-1e-7&&v>=-1e-7&&u+v<=1.0000001){
          const index=j*N+k
          if(target)hit[index]=1
          if(occlusion){
           const depth=(1-u-v)*pts[idx?.[i]??i][2]+u*pts[idx?.[i+1]??i+1][2]+v*pts[idx?.[i+2]??i+2][2]
           if(depth>z[index]){z[index]=depth;owner[index]=+target}
          }
         }
       }
     }
   }
   const expected=new Uint8Array(N*N)
   const png=new PNG({width:N,height:N}),counts=[0,0,0,0],colors=[[246,247,244],[222,110,49],[83,119,206],[23,103,100]]
   for(let i=0;i<N*N;i++){
     const x=Math.floor((i%N-mid)/p/m.scale+m.W/2),y=Math.floor((Math.floor(i/N)-mid)/p/m.scale+m.H/2)
     expected[i]=Number(!!m.pixel(x,y));const type=hit[i]*2+expected[i];counts[type]++
     const k=i*4;png.data.set(colors[type],k);png.data[k+3]=255
   }
   const [,missing,extra,both]=counts
   check(included&&both+missing+extra>0,name+' 缺少可测轮廓')
   const result={iou:both/(both+missing+extra),missing,extra,clipped}
   if(part){
    const visible=occlusion?owner.reduce((s,x)=>s+x,0)/Math.max(1,both+extra):null
    const lockedRegions=(spec.lockedRegions??[]).map(({rect,maxError})=>{
     const [x,y,w,h]=rect
     let n=0,e=0
     for(let j=Math.floor(y*N);j<Math.ceil((y+h)*N);j++)for(let i=Math.floor(x*N);i<Math.ceil((x+w)*N);i++){
      n++;e+=hit[j*N+i]!==expected[j*N+i]
     }
     return {rect,error:e/n,maxError}
    })
    const anchors=(spec.anchors??[]).map(({node,point:local=[0,0,0],expected,tolerance})=>{
     const o=scene.getObjectByName(node)
     check(o&&subset.has(o)&&local.length===3&&expected.length===3&&[...local,...expected,tolerance].every(Number.isFinite)&&tolerance>=0,'局部锚点无效')
     const pos=o.localToWorld(new T.Vector3(...local)).applyMatrix4(inv)
     return {node,error:pos.distanceTo(new T.Vector3(...expected)),tolerance}
    })
    const tolerance=spec.tolerance??{}
    const voids=holes(hit,N,N,24),referenceHoles=holes(expected,N,N,24),boundary=boundaryError(hit,expected,N)
    const failures=[]
    if(result.iou<(tolerance.minIoU??0))failures.push('IOU')
    if(tolerance.boundary!=null&&(boundary.mean==null||boundary.mean>tolerance.boundary))failures.push('BOUNDARY')
    if(occlusion&&visible<spec.minVisible)failures.push('OCCLUDED')
    if(tolerance.holes!=null&&voids.length!==tolerance.holes||tolerance.minHoleArea!=null&&(voids[0]?.area??0)<tolerance.minHoleArea)failures.push('VOID')
    if(lockedRegions.some(x=>x.error>x.maxError))failures.push('REGION')
    if(anchors.some(x=>x.error>x.tolerance))failures.push('ANCHOR')
    if(clipped&&spec.tolerance)failures.push('CLIPPED')
    details[spec.referenceId]={...result,part:part.name,view:axis,center:spec.center,width:spec.width,weight:spec.weight,pose:pose??'bind',boundary,voids,referenceHoles,visible,lockedRegions,anchors,failures}
   }
   else views[name]=result
   if(mixer){mixer.stopAllAction();mixer.uncacheRoot(scene);scene.updateMatrixWorld(true)}
   if(out)fs.writeFileSync(path.join(out,'fit-'+name+'.png'),PNG.sync.write(png))
 }
 return {views,details,mean:Object.values(views).reduce((a,b)=>a+b.iou,0)/Object.keys(views).length,
   length:ref.length,height:ref.height,width:ref.width,frontWidth:ref.frontWidth,pose:'bind',resolution:480}
}
export function enforceFit(fit){
 for(const [part,d] of Object.entries(fit?.details??{}))requireThat(!d.failures?.length,'LOCK_CONFLICT',part+' 局部参考未通过 '+d.failures.join(','))
}
