// Select only declared relief surfaces. A budget never converts a through hole to a texture.
import {Box3,Vector3} from 'three'
export function focus(ctx,viewer,targets,{limit=3,texels=2*1024**2,detailCap=1024}={}){
 ctx.root.updateMatrixWorld(true)
 const span=new Box3().setFromObject(ctx.root).getSize(new Vector3()).length()
 const selected=[],used=new Set(),rank=[]
 for(const t of targets){
  const mesh=ctx.parts.get(t.low)
  if(!mesh?.isMesh){
   if(t.required&&!ctx.proxy)throw Object.assign(Error('精修部位缺失 '+t.low),{code:'BAKE_MISS'})
   continue
  }
  const diameter=new Box3().setFromObject(mesh).getSize(new Vector3()).length()
  const normal=1080*diameter/span,close=normal*(t.zoom??(viewer.detailId===mesh.name?viewer.detailScale:1))
  const observations=ctx.visibility?.[t.low]
  const px=observations?Math.max(1,...Object.values(observations).map(n=>Math.sqrt(n)*2.4)):Math.max(normal,close,t.expandedPx??0,t.motionPx??0)
  const score=(t.priority??1)*px*(t.exposed??1)
  rank.push({...t,score,px,normal})
 }
 rank.sort((a,b)=>Number(!!b.required)-Number(!!a.required)||b.score-a.score)
 let cost=0
 for(const [index,t] of rank.entries()){
  const reserve=rank.slice(index+1).filter(r=>r.required).reduce((total,r)=>total+(r.minSize??r.size??512)**2,0)
  let size=t.size??Math.min(detailCap,Math.max(512,2**Math.ceil(Math.log2(t.px*1.25))))
  const min=t.minSize??(t.required?(t.size??512):512)
  const cap=process.env.GENOVATE_PRECISION_ALLOWED==='1'?4096:2048
  while(size>min&&(size>cap||cost+size*size+reserve>texels))size/=2
  if(size>cap||size<min)throw Object.assign(Error('受保护分辨率超限 '+t.low+'，请调整预算或保留原稿'),{code:'DETAIL_BUDGET'})
  if(cost+size*size+reserve>texels||selected.length>=limit||used.has(t.low)){
   if(t.required)throw Object.assign(Error('重点区域预算不足 '+t.low),{code:'DETAIL_BUDGET'})
   continue
  }
  used.add(t.low);cost+=size*size
  const color=t.color??[.46,.48,.5]
  const mark=t.mark??color
  selected.push({id:t.low,low:t.low,owner:t.owner,required:!!t.required,...t.instances?.length?{instances:t.instances}:{},
   sources:[{id:'substrate',recipe:'copyLow',materialId:'base'},{id:'ridge',recipe:t.recipe??'facetRibs',height:t.height??.00047,count:t.count??16,rows:t.rows??8,steps:t.steps??4,materialId:'finish'}],
   materials:{base:{color,metalness:t.metalness??.54,roughness:t.roughness??.39},finish:{color:mark,metalness:t.markMetalness??.77,roughness:t.markRoughness??.24}},
   mix:{color:t.tint??.19,normal:t.normalStrength??.85,ao:t.aoStrength??.8},uv:{mode:t.mode??'auto',size,paddingPx:Math.max(5,size/96|0)},
   cage:{unit:'localSpan',front:.018,back:.012},outputs:['baseColor','normal','orm'],criticalMasks:['ridge'],seamLimit:3})
 }
 viewer.finishRegions=rank.map(({low,owner,px,normal,reason,instances})=>({low,owner,reason,instances,observedPixels:ctx.visibility?.[low],normalPx:Math.round(normal),peakPx:Math.round(px),size:selected.find(x=>x.low===low)?.uv.size??0}))
 return selected.length?{schema:'genovate.finish/1',groups:selected}:undefined
}
