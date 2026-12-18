// Instance overrides stay in the recipe next to the genome. Never edit a shared material in place.
export function alterInstances(ctx,artifact,viewer,spec){
 const changes=spec?.items??{}
 const byNode=new Map(artifact.parts.map(p=>[p.node,p]))
 const missing=[]
 for(const [id,edit] of Object.entries(changes)){
  const p=artifact.parts.find(p=>p.id===id)
  if(!p||p.role!==edit.role){missing.push(id);continue}
  const edge=artifact.edges.find(e=>e.to.part===id)
  if(edit.parent&&edge?.from.part!==edit.parent){missing.push(id);continue}
  const root=ctx.parts.get(p.node)
  if(!root)throw Error('找不到工作面 '+id)
  if(edit.length!=null&&!ctx.sized.has(id)){
   const tip=viewer.sceneTask?.branch
   const fin=viewer.sceneTask?.fins?.find(f=>f.node===p.node)
   if(!(fin||tip?.node===p.node)||!Number.isFinite(edit.length)||edit.length<.65||edit.length>1.35)throw Error('该工作面不支持沿局部 Y 调整或超出行程')
   root.traverse(o=>{if(o!==root&&byNode.has(o.name))throw Error('工作面包含独立子部件，需先调整安装点')})
   if(fin){root.scale.y*=edit.length;fin.area*=edit.length}
   else root.scale[tip.role==='touch'?'z':'y']*=edit.length
  }
  if(edit.tint||edit.finish){
   if(edit.tint&&!/^#[a-f0-9]{6}$/i.test(edit.tint))throw Error('请提供六位色值')
   const paint=o=>{
    if(o!==root&&byNode.has(o.name))return
    if(o.isMesh&&o.material){
     const tint=m=>{const n=m.clone();if(edit.tint)n.color?.set(edit.tint)
      if(edit.finish&&n.isMeshStandardMaterial){
       n.metalness=edit.finish==='metal'?.84:.05
       n.roughness=edit.finish==='metal'?.32:.8
      }
      return n}
     o.material=Array.isArray(o.material)?o.material.map(tint):tint(o.material)
    }
    o.children.forEach(paint)
   }
   paint(root)
  }
 }
 if(missing.length)throw Object.assign(Error('局部修改的目标已消失或换职 '+missing.join('、')),{code:'LOCK_CONFLICT'})
 viewer.instanceChanges={items:changes,missing,sizing:Object.fromEntries(ctx.sized)}
}
