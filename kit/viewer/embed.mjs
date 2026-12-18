// Dedicated viewport owns the controls, WebGL context, keyboard and its document.
// No exported HTML, project code, account data or arbitrary script enters the viewport.
export function createViewer({template,program,defaults}){
 async function mount(container,{artifact,nonce,readOnly=false}={}){
  if(!container?.isConnected)throw Error('请先挂载可见容器')
  const listeners=new Map(),pending=new Set()
  let current,generation=0,disposed=false
  function emit(type,payload){
   for(const fn of listeners.get(type)??[])try{fn(structuredClone(payload))}catch(e){console.error(e)}
  }
  function destroy(item){
   if(!item||item.closed)return
   item.closed=true;pending.delete(item);clearTimeout(item.timer)
   item.cancel?.(Error('版本已切换'))
   try{item.bridge?.release?.()}finally{item.frame.remove()}
  }
  function api(){
   if(disposed||!current)throw Error('查看器已关闭')
   return current.api
  }
  const resize=new ResizeObserver(()=>{
   for(const item of [current,...pending])if(item&&!item.closed){
    const win=item.frame.contentWindow
    if(win)win.dispatchEvent(new win.Event('resize'))
   }
  })
  resize.observe(container)
  async function load(source){
   if(disposed)throw Error('查看器已关闭')
   const serial=++generation
   for(const item of pending)destroy(item)
   let item,ref
   try{
    const record=await source
    if(generation!==serial)throw Error('版本已切换')
    const {manifest,viewer,model}=record
    ref=structuredClone(record.ref??{id:manifest.id,revision:manifest.revision})
    if(!manifest?.id||ref.id!==manifest.id||ref.revision!==manifest.revision||
      (viewer.revisionRef&&(viewer.revisionRef.project!==ref.id||viewer.revisionRef.revision!==ref.revision)))throw Error('作品版本不匹配')
    if(!model?.byteLength)throw Error('缺少模型')
    const bytes=new Uint8Array(model)
    const view=new DataView(bytes.buffer)
    if(view.getUint32(0,true)!==0x46546c67||view.getUint32(8,true)!==bytes.length)throw Error('模型损坏')
    const gltf=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+view.getUint32(12,true))))
    if([...gltf.buffers??[],...gltf.images??[]].some(x=>x.uri&&!x.uri.startsWith('data:')))throw Error('模型需要外部资源')
    const frame=document.createElement('iframe')
    frame.style.cssText='display:block;border:0;width:100%;height:100%;visibility:hidden;position:absolute;inset:0;pointer-events:none'
    frame.title=viewer.title+' · 互动现场'
    item={frame,ref};pending.add(item)
    container.append(frame)
    const win=frame.contentWindow,doc=frame.contentDocument
    const cfg=structuredClone(viewer)
    cfg.enabled={...defaults,...cfg.features};delete cfg.externalMaster;delete cfg.auditOnly;delete cfg.reviewOnly
    // Template and program are compiled from the installed runtime, never from the incoming project.
    doc.open();doc.write(template);doc.close()
    item.api=await new Promise((resolve,reject)=>{
     item.cancel=reject
     item.timer=setTimeout(()=>reject(Error('场景加载超时，保留当前作品')),30000)
     const bridge={ref,viewer:cfg,model:bytes,previous:current?.api.getContext(),
      event:(type,payload)=>{if(item===current&&!disposed)emit(type,payload)},
      ready:resolve,fail:reject}
     item.bridge=bridge;win.__genovateMount=bridge
     win.addEventListener('error',e=>{if(!item.api)reject(Error(e.message));else if(item===current)emit('error',{artifact:ref,message:e.message})})
     const script=doc.createElement('script')
     if(nonce)script.nonce=nonce
     script.textContent=program;doc.body.append(script)
    })
    clearTimeout(item.timer);item.cancel=null
    if(serial!==generation||disposed)throw Error('版本已切换')
    const prior=current;current=item;pending.delete(item)
    frame.style.cssText='display:block;border:0;width:100%;height:100%'
    destroy(prior)
    emit('ready',{artifact:ref,capabilities:item.api.getCapabilities()})
    return item.api.getContext()
   }catch(e){
    destroy(item)
    if(serial===generation&&!disposed)emit('error',{artifact:ref,message:e.message})
    throw e
   }
  }
  function dispose(){
   if(disposed)return
   disposed=true;generation++;resize.disconnect();listeners.clear()
   for(const item of pending)destroy(item)
   destroy(current);current=null
  }
  const viewer={load,dispose,on(type,fn){
   if(disposed||typeof fn!=='function')throw Error('无效订阅')
   if(!listeners.has(type))listeners.set(type,new Set())
   listeners.get(type).add(fn);return ()=>listeners.get(type)?.delete(fn)
  },getCapabilities:()=>({...api().getCapabilities(),readOnly})}
  for(const name of ['play','pause','getContext','selectPart','reset','setEnvironment','explode','restore','capture','getTake'])
   viewer[name]=(...args)=>api()[name](...args)
  try{await load(artifact);return viewer}catch(e){dispose();throw e}
 }
 return {mount}
}
