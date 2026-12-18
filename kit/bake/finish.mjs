import {group,check,digest} from './groups.mjs'
import {cache} from './cache.mjs'
import {atlas} from './atlas.mjs'
import {project} from './project.mjs'
import {surface} from '../texture.mjs'
import {fail} from '../contracts.mjs'
export function schedule(ctx,brief,meta){
 check(brief.delivery.profile==='textured','finish','精修需要 textured 档')
 for(const spec of ctx.spec.finish.groups){
  const low=ctx.parts.get(spec.low),original=low.material,name='Finish_'+spec.id
  // Instances are explicit uses of the very same authored surface, with independent transforms.
  // Different charts, materials, skinned parts and reflected mounts require their own projection.
  const copies=(spec.instances??[]).map(id=>ctx.parts.get(id))
  if(copies.length){
   ctx.root.updateMatrixWorld(true)
   check(new Set(copies).size===copies.length&&copies.every(o=>o?.isMesh&&o!==low&&!o.isSkinnedMesh&&o.geometry===low.geometry&&o.material===original&&o.matrixWorld.determinant()*low.matrixWorld.determinant()>0&&!ctx.spec.finish.groups.some(g=>g.low===o.name)),spec.id,'共用贴图需要原始几何、材质与切线手性一致')
  }
  function bind(geo){
   low.geometry=geo
   for(const o of copies)o.geometry=geo
  }
  const tint=ctx.finishTints?.[spec.id]??0xffffff
  check(Number.isInteger(tint)&&tint>=0&&tint<=0xffffff,spec.id,"涂装需要 RGB 整数")
  const material=surface(name,null,{tint,spatial:true,size:spec.uv.size,required:spec.required,async generate(size,reports){
   const attempts=[],g={...spec,uv:{...spec.uv,size}}
   let last
   try{
    let grp=group(ctx,g,true)
    const l=await atlas(grp.base,g.uv)
    const db=cache(g,grp,l,meta),hit=db?.load()
    const work={group:g.id,highSources:grp.lazy?0:g.sources.length,projections:0,reason:hit?'reuse':db?'local change or cold cache':'isolated cache unavailable'}
    ;(ctx.work??=[]).push(work)
    if(hit){bind(l.geo);hit.report.instances=spec.instances;reports.push(hit);return hit.images}
    if(grp.lazy){grp=group(ctx,g);work.highSources=g.sources.length}
    for(const factor of [1,1.55,.65]){
     work.projections++
     const res=project(g,grp,l,factor,meta),r=res.report
     attempts.push({factor,coverage:r.coverageRaw,critical:r.criticalCoverage,wrongSource:r.wrongSource,wrongMaterial:r.wrongMaterial,seam:r.seam,ms:r.ms})
     last=res
     if(r.status==='passed'){
      r.instances=spec.instances;r.attempts=attempts;r.material=name;r.mix={color:1,normal:1,ao:1,...spec.mix}
      r.remap=digest(new Uint32Array(l.orig));r.uvHash=digest(l.geo.attributes.uv.array)
      db?.save(res)
      reports.push(res);bind(l.geo)
      return res.images
     }
     if(r.rejected.forbidden||r.coverageRaw===1&&r.criticalCoverage===1&&!r.wrongSource)break
    }
    fail('BAKE_MISS','projection',g.id,'未满足投射、材质或连续缝条件',{attempts,...last.report})
   }catch(e){
    if(spec.required||!['UV_INVALID','BAKE_MISS'].includes(e.code))throw e
    reports.push({report:{...meta,method:'procedural-fallback',group:g.id,status:'degraded',attempts,reason:e.message}})
    return null
   }
  },fallback:original.color.getHex()})
  material.color.copy(original.color);material.side=original.side;material.emissive.copy(original.emissive)
  material.transparent=original.transparent;material.opacity=original.opacity
  low.material=material
  for(const o of copies)o.material=material
 }
}
export function verifyFinish(scene,rows){
 for(const r of rows.filter(x=>x.method==='projection93')){
  const o=scene.getObjectByName(r.low),m=o?.material
  for(const id of r.instances??[]){
   const instance=scene.getObjectByName(id)
   check(instance?.material===m&&instance.geometry.attributes.uv===o.geometry.attributes.uv,r.group,'重复件的材质或 UV 已失配 '+id)
  }
  check(m?.name===r.material&&digest(o.geometry.attributes.uv.array)===r.uvHash&&[m.map,m.normalMap,m.aoMap].every((t,i)=>t.image.width===r.uv.size&&digest(t.image.data)===r.mapHashes[i]),r.group,'GLB 贴图或 UV 归属与烘焙不符')
 }
}
