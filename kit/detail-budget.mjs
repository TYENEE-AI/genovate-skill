// Allocate mip-sized regions deterministically. Explicit protected minima are never traded.
export function allocate(regions,budget){
 const valid=(test,msg)=>{if(!test)throw Object.assign(Error(msg),{code:'DETAIL_BUDGET'})}
 const sizes=[64,128,256,512,1024,2048]
 if(process.env.GENOVATE_PRECISION_ALLOWED==='1')sizes.push(4096)
 valid(Number.isSafeInteger(budget)&&budget>0&&budget<=64*1024**2,'检查总纹素预算')
 let used=0
 const rows=regions.map(({name,size=256,priority=1,visible=1,screenPx=size,required=false,minSize=required?size:64})=>{
  if(screenPx&&typeof screenPx==='object')screenPx=Math.max(...[screenPx.normal,screenPx.expanded,screenPx.close].filter(Number.isFinite))
  valid(sizes.includes(size)&&sizes.includes(minSize)&&minSize<=size&&priority>0&&Number.isFinite(priority)&&visible>=0&&visible<=1&&screenPx>0&&Number.isFinite(screenPx),'检查区域 '+name)
  used+=minSize**2
  return {name,requested:size,size:minSize,minSize,required,priority,visible,screenPx}
 })
 valid(used<=budget,'保护区域或最小纹理所需预算不足，请增加预算或明确解除保护')
 for(;;){
  const score=r=>r.priority*r.visible*Math.min(4,r.screenPx/r.size)**2
  const [r]=rows.filter(x=>x.size<x.requested&&used+3*x.size**2<=budget&&score(x)>0).sort((a,b)=>score(b)-score(a)||a.name.localeCompare(b.name,'en'))
  if(!r)break
  used+=3*r.size**2;r.size*=2
 }
 return {budget,used,regions:rows.map(r=>({...r,reduced:r.size<r.requested}))}
}
