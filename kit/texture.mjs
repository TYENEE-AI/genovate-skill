import * as T from 'three'
import {stockImages} from './bake/stock-cache.mjs'

// No canvas, browser or GPU on the build path. Keep pixels outside material.userData.
const recipes=new WeakMap()
export const hasRecipe=m=>recipes.has(m)
const need=(ok,msg)=>{if(!ok)throw Object.assign(new Error(msg),{code:'TEXTURE_MISSING',exit:5})}
const byte=x=>Math.round(Math.min(1,Math.max(0,x))*255)
export function surface(name,paint,options={}){
  const m=new T.MeshStandardMaterial({name,color:options.fallback??0xffffff,side:T.DoubleSide})
  recipes.set(m,{paint,...options})
  return m
}
export function swatch(material,n=96,seed=1){
  const recipe=recipes.get(material)
  if(!recipe||recipe.spatial)return
  const data=Buffer.alloc(n*n*4,255)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const rgb=recipe.paint((x+.5)/n,(y+.5)/n,seed)
    for(let k=0;k<3;k++)data[(y*n+x)*4+k]=byte(rgb[k])
  }
  return data
}
function uvOK(g,label){
  const {uv,position}=g.attributes
  need(uv?.itemSize===2&&uv.count===position.count&&uv.array.every(Number.isFinite),label+' 缺少有效 UV0。')
  const idx=g.index?.array
  let area=0
  for(let j=0;j<(idx?.length??uv.count);j+=3){
    const a=idx?.[j]??j,b=idx?.[j+1]??j+1,c=idx?.[j+2]??j+2
    area+=Math.abs((uv.getX(b)-uv.getX(a))*(uv.getY(c)-uv.getY(a))-(uv.getX(c)-uv.getX(a))*(uv.getY(b)-uv.getY(a)))
  }
  need(area>1e-7,label+' UV 已退化。')
}
// Paint a unique atlas in object space, including a small gutter around each island.
function raster(g,n,sample){
  const {position:p,normal,uv}=g.attributes,idx=g.index?.array
  const point=new T.Vector3(),dir=new T.Vector3(),inside=new Uint8Array(n*n)
  for(let j=0;j<(idx?.length??p.count);j+=3){
    const a=idx?.[j]??j,b=idx?.[j+1]??j+1,c=idx?.[j+2]??j+2
    const x=uv.getX(a)*n-.5,y=uv.getY(a)*n-.5,bx=uv.getX(b)*n-.5,by=uv.getY(b)*n-.5,cx=uv.getX(c)*n-.5,cy=uv.getY(c)*n-.5
    const det=(bx-x)*(cy-y)-(by-y)*(cx-x)
    if(Math.abs(det)<1e-9)continue
    for(let v=Math.max(0,Math.ceil(Math.min(y,by,cy)));v<=Math.min(n-1,Math.max(y,by,cy));v++){
      for(let u=Math.max(0,Math.ceil(Math.min(x,bx,cx)));u<=Math.min(n-1,Math.max(x,bx,cx));u++){
        const wb=((u-x)*(cy-y)-(v-y)*(cx-x))/det,wc=((v-y)*(bx-x)-(u-x)*(by-y))/det,wa=1-wb-wc
        if(Math.min(wa,wb,wc)<-1e-6)continue
        for(const [out,attr] of [[point,p],[dir,normal]])for(let d=0;d<3;d++)
          out.setComponent(d,wa*attr.getComponent(a,d)+wb*attr.getComponent(b,d)+wc*attr.getComponent(c,d))
        sample(u,v,point,dir.normalize(),a,b,c,wa,wb,wc);inside[v*n+u]=1
      }
    }
  }
  need(inside.includes(1),'UV 岛没有覆盖任何像素，请检查展开和分辨率。')
  return inside
}
async function pixels({paint,size:n=256,relief=1,wrapU=false,spatial=false,projection},g,seed,reports){
  need(([64,128,256,512,1024,2048].includes(n)||n===4096&&process.env.GENOVATE_PRECISION_ALLOWED==='1')&&Number.isFinite(relief),'贴图边长请用 64 到 2048 的二次幂，浮雕强度应为有限数。')
  const {PNG}=await import('pngjs')
  const rgb=Buffer.alloc(n*n*4,255),normal=Buffer.alloc(n*n*4,255),orm=Buffer.alloc(n*n*4,255)
  const h=new Float32Array(n*n)
  function sample(x,y,p,dir,sourceUV){
    const a=paint((x+.5)/n,(y+.5)/n,seed,p,dir,sourceUV)
    need(a?.length===7&&a.every(Number.isFinite),'绘制函数需返回 [r,g,b,height,roughness,metalness,ao]。')
    const i=y*n+x,k=i*4
    rgb[k]=byte(a[0]);rgb[k+1]=byte(a[1]);rgb[k+2]=byte(a[2]);h[i]=a[3]
    orm[k]=byte(a[6]);orm[k+1]=byte(a[4]);orm[k+2]=byte(a[5])
  }
  let projected
  if(projection){
    const {project}=await import('./detail.mjs')
    if(typeof projection.source==='function')projection.source=projection.source()
    projected=await project(g,n,projection,raster,sample)
    if(projected.report.coverage<.99){
      const second=await project(g,n,{...projection,cage:projection.cage*1.5},raster,sample)
      projected=second
      projected.report.retry=true
    }
    const {report,seen,mask}=projected,heat=Buffer.alloc(n*n*4,255)
    for(let i=0;i<mask.length;i++){
      heat[4*i]=mask[i]?30:240;heat[4*i+1]=mask[i]?178:52;heat[4*i+2]=mask[i]?150:20
      if(!seen[i])heat[4*i+3]=0
    }
    report.method='projection'
    if(!(report.coverage>=.99)){
      if(!projection.allowFallback)throw Object.assign(Error(report.group+' 投射命中不足 99%，请检查包络或分组。'),{code:'BAKE_MISS',details:report})
      report.method='procedural-fallback';projected=null
    }
    reports.push({report,heat:PNG.sync.write({width:n,height:n,data:heat})})
    projection.source.dispose()
    projection.source=null
  }
  if(spatial){
    const mask=projected?.mask??raster(g,n,(x,y,p,d)=>sample(x,y,p,d))
    for(let pass=1;pass<=8;pass++)for(let i=0;i<mask.length;i++){
      if(mask[i])continue
      const j=[i-n,i+n,i%n?i-1:-1,i%n===n-1?-1:i+1].find(j=>mask[j]&&mask[j]<=pass)
      if(j===undefined)continue
      for(const buf of [rgb,orm])buf.copy(buf,i*4,j*4,j*4+4)
      if(projected)projected.map.copyWithin(3*i,3*j,3*j+3)
      h[i]=h[j];mask[i]=pass+1
    }
  }else for(let y=0;y<n;y++)for(let x=0;x<n;x++)sample(x,y)
  // glTF +Y tangent space. The first scanline corresponds to TEXCOORD_0.v = 0.
  for(let i=0;i<h.length;i++){
    const x=i%n,k=i*4
    if(projected&&projected.mask[i]){normal.set(projected.map.subarray(3*i,3*i+3),k);continue}
    const dx=(h[x?i-1:wrapU?i+n-1:i]-h[x<n-1?i+1:wrapU?i-n+1:i])*relief
    const dy=(h[i<n?i:i-n]-h[i>=h.length-n?i:i+n])*relief
    const z=.5/Math.sqrt(1+dx*dx+dy*dy)
    normal[k]=byte(.5+dx*z);normal[k+1]=byte(.5+dy*z);normal[k+2]=byte(.5+z)
  }
  return [rgb,normal,orm].map(data=>PNG.sync.write({width:n,height:n,data},{colorType:2,deflateLevel:4}))
}
export async function prepare(root,brief,reports=[],detail={}){
  const jobs=new Map(),names=new Set()
  root.traverse(o=>{
    const m=o.material,r=recipes.get(m)
    if(!o.isMesh||!r)return
    if(brief.delivery.profile!=='textured'){
      need(r.fallback!=null,'请启用 textured 或指定基础材质 fallback。');return
    }
    const g=o.geometry
    if(!r.generate)uvOK(g,o.name)
    if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i))
    if(!r.generate&&!g.attributes.tangent){
      g.computeTangents()
      // UV spheres retain unused seam vertices at both poles. They have no triangle tangent.
      const a=g.attributes.tangent,n=g.attributes.normal,dir=new T.Vector3(),v=new T.Vector3()
      const used=new Set(g.index.array)
      let repairs=0
      for(let i=0;i<a.count;i++){
        dir.fromBufferAttribute(n,i)
        if(dir.lengthSq()<1e-16){
          // Pole duplicates can be unused after UV splitting, or touch only collapsed faces.
          need(++repairs<=64,'多处法线退化，需修复源网格 '+o.name)
          let nearest=Infinity
          const p=g.attributes.position
          for(let j=0;j<n.count;j++){
            v.fromBufferAttribute(n,j)
            if(v.lengthSq()<1e-16)continue
            const dist=(p.getX(i)-p.getX(j))**2+(p.getY(i)-p.getY(j))**2+(p.getZ(i)-p.getZ(j))**2
            if(dist<nearest){nearest=dist;dir.copy(v);if(!dist)break}
          }
          need(dir.lengthSq()>1e-16,'没有可恢复的表面法线 '+o.name)
          dir.normalize();n.setXYZ(i,dir.x,dir.y,dir.z)
        }
        dir.normalize()
        v.fromBufferAttribute(a,i).addScaledVector(dir,-v.dot(dir))
        if(!used.has(i)||!Number.isFinite(v.lengthSq())||v.lengthSq()<1e-12)v.set(Math.abs(dir.x)<.9?1:0,Math.abs(dir.x)<.9?0:1,0).cross(dir)
        v.normalize()
        a.setXYZW(i,v.x,v.y,v.z,a.getW(i)<0?-1:1)
      }
    }
    if(jobs.has(m)){need(!r.spatial||jobs.get(m)===g,'空间贴图只能共享同一几何。');return}
    need(m.name&&!names.has(m.name),'每套贴图需要独立材质名。')
    names.add(m.name);jobs.set(m,g)
  })
  if(brief.delivery.profile==='textured')need(jobs.size,'没有烘焙目标，请用 surface 创建材质并赋给带 UV 的网格。')
  if(brief.delivery.detailBudget||detail.surfaces?.materials.length){
    const {allocate}=await import('./detail-budget.mjs')
    const {texels,regions={}}=brief.delivery.detailBudget??{texels:process.env.GENOVATE_PRECISION_ALLOWED==='1'?48*1024**2:8*1024**2}
    for(const name of Object.keys(regions))need(names.has(name),'细节预算引用未知材质 '+name)
    const materials=[...jobs.keys()]
    const regionsToBake=materials.map(m=>({priority:recipes.get(m).priority,screenPx:recipes.get(m).screenPx,...regions[m.name],...(recipes.get(m).required?{required:true,minSize:regions[m.name]?.minSize??recipes.get(m).size}:{}),name:m.name,size:recipes.get(m).size??256}))
    // Two retained 2K charts exhaust the normal envelope before stock materials.
    // Only a derived recipe without an explicit cap may take this bounded step.
    const minimum=regionsToBake.reduce((n,r)=>n+(r.minSize??(r.required?r.size:64))**2,0)
    const inherit=!brief.delivery.detailBudget&&brief.parentRevision!=null&&minimum>texels&&texels===8*1024**2
    Object.assign(detail,allocate(regionsToBake,inherit?12*1024**2:texels))
    if(inherit)detail.reason='retained chart minima on continuation'
    detail.decodedMiBWithMips=+(detail.used*16/1048576).toFixed(2)
    materials.forEach((m,i)=>{recipes.get(m).size=detail.regions[i].size})
  }
  for(const [m,g] of jobs){
    const r=recipes.get(m)
    if(r.generate){
      r.images=await r.generate(r.size,reports)
      if(!r.images){
       const rgb=m.color.clone().convertLinearToSRGB().toArray()
       r.paint=(u,v)=>[...rgb,0,.4+.04*Math.cos(u*12),.15,1];r.spatial=false
       if(!g.attributes.uv)throw Object.assign(Error('退化材质也需要可用 UV'),{code:'UV_INVALID'})
       if(!g.attributes.tangent)g.computeTangents()
      }
    }
    r.images??=await stockImages(r,brief.seed,()=>pixels(r,g,brief.seed,reports),detail)
    if(r.projection)reports.at(-1).report.pngBytes=r.images.reduce((s,b)=>s+b.length,0)
    m.color.set(r.tint??0xffffff);m.metalness=m.roughness=1
  }
  return [...names]
}
export function imageWriter(writer){
  return {async writeMaterialAsync(m,def){
    const r=recipes.get(m)
    if(!r?.images)return
    const j=writer.json
    j.images??=[];j.textures??=[];j.samplers??=[]
    const sampler=j.samplers.push({wrapS:r.wrapU?10497:33071,wrapT:33071,magFilter:9729,minFilter:9987})-1
    const info=[]
    for(const [i,bytes] of r.images.entries()){
      const bufferView=await writer.processBufferViewImage(new Blob([bytes]))
      // Alignment bytes belong to BIN, not to the encoded PNG stream.
      j.bufferViews[bufferView].byteLength=bytes.length
      const name=m.name+'_'+['baseColor','normal','orm'][i]
      const source=j.images.push({name,mimeType:'image/png',bufferView})-1
      info.push({index:j.textures.push({source,sampler})-1})
    }
    const pbr=def.pbrMetallicRoughness
    ;[pbr.baseColorTexture,def.normalTexture,pbr.metallicRoughnessTexture]=info
    def.occlusionTexture=info[2]
  }}
}
export function imageReader(parser){
  return {name:'GenovatePNG',async loadTexture(i){
    const j=parser.json,im=j.images?.[j.textures[i].source]
    need(im?.mimeType==='image/png'&&Number.isInteger(im.bufferView)&&!im.uri,'贴图必须是内嵌 PNG。')
    const data=Buffer.from(await parser.getDependency('bufferView',im.bufferView))
    need(data.length>24&&data.readUInt32BE(16)<=4096&&data.readUInt32BE(20)<=4096,'PNG 尺寸超出限制。')
    const {PNG}=await import('pngjs')
    const {width,height,data:rgba}=PNG.sync.read(data)
    const t=new T.DataTexture(rgba,width,height)
    t.name=im.name;t.flipY=false;t.needsUpdate=true
    return t
  }}
}
// A channel can be technically valid yet contain no visible variation.
export function varies(image,channels){
 const d=image.data
 for(const c of channels){
  let lo=255,hi=0
  for(let i=c;i<d.length;i+=4){
   lo=Math.min(lo,d[i]);hi=Math.max(hi,d[i])
   if(hi-lo>=3)return true
  }
 }
 return false
}
export function checkMaps(scene,j,plan){
  const maps=new Map()
  scene.traverse(o=>{
    if(!o.isMesh)return
    const m=o.material
    if(!m.map&&!m.normalMap&&!m.roughnessMap&&!m.aoMap&&!m.metalnessMap)return
    uvOK(o.geometry,o.name)
    const a=m.map,b=m.normalMap,c=m.roughnessMap
    need(a&&b&&c&&c===m.metalnessMap&&c===m.aoMap&&new Set([a,b,c]).size===3,'缺少颜色、法线或共用 ORM 贴图。')
    need(a.image.width===a.image.height&&[a,b,c].every(t=>t.channel===0&&t.image?.width===a.image.width&&t.image.height===a.image.height&&t.image.data?.length),'贴图解码、尺寸或 UV 集不匹配。')
    need(a.colorSpace===T.SRGBColorSpace&&b.colorSpace===T.NoColorSpace&&c.colorSpace===T.NoColorSpace,'贴图色彩空间错误。')
    need(o.geometry.attributes.tangent?.array.every(Number.isFinite),'缺少有效切线。')
    if(!maps.has(m.name))maps.set(m.name,{material:m.name,size:a.image.width,variation:{baseColor:varies(a.image,[0,1,2]),normal:varies(b.image,[0,1]),roughness:varies(c.image,[1])},channels:['baseColor','normal','occlusion','roughness','metalness']})
  })
  const found=[...maps.values()]
  need((plan.profile==='textured')===!!found.length,'交付档位与实际贴图不一致。')
  need((j.images?.length??0)===3*found.length,'存在未引用或缺失的图像。')
  const expected=plan.baked?.textureMaps?.map(m=>m.material)??plan.targets
  if(expected)need(expected.length===found.length&&expected.every(name=>maps.has(name)),'材质和烘焙清单不一致。')
  for(const item of plan.baked?.textureMaps??[]){
    const actual=maps.get(item.material)
    need(item.size===actual.size&&item.channels?.join()===actual.channels.join(),'贴图尺寸或通道与交付记录不一致。')
  }
  return found
}

