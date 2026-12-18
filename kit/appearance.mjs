import {requireThat as check} from './scene.mjs'
import {swatch} from './texture.mjs'
const guard=(x,msg)=>check(x,'PART_INVALID',msg)
const clamp=x=>Math.min(1,Math.max(0,x))
// Role recipes stay in UV space. The two light rigs never change the recipe.
export function appearance(c,spec,brief){
 guard(spec.schema==='genovate.appearance/1'&&(!spec.colorSpace||spec.colorSpace==='srgb'),'配色需要 sRGB 区域声明。')
 const g=c.genome??{},index=g[spec.trait??'palette']??0,preset=spec.palettes?.[index]
 guard(!spec.palettes||preset,'未登记的配色 '+index)
 const frozen=new Set(spec.inherit?.protected),cache=new Map()
 const recipes=new Map()
 function material(role,id=role){
  const keep=key=>[role,id].some(k=>frozen.has(k)||frozen.has(k+'.'+key))
  const original=spec.roles[role]
  guard(original&&Object.hasOwn(spec.roles,role),'找不到材质角色 '+role)
  const patch=preset?.roles?.[role]??{},r={...original}
  for(const [k,v] of Object.entries(patch))if(!keep(k))r[k]=v
  const override=g.surfaceOverrides?.[id]??g.surfaceOverrides?.[role]
  if(override)for(const [k,v] of Object.entries(override)){
   guard(['base','pattern','frequency','angle','amount','roughness','metalness','relief'].includes(k)&&!keep(k),'不支持或已保护的材质属性 '+k)
   r[k]=v
  }
  const {base,metalness=.18,roughness=.4,emissive='#000000',opacity=1,pattern='plain',frequency=14,amount=.08}=r
  guard(/^#[0-9a-f]{6}$/i.test(base)&&/^#[0-9a-f]{6}$/i.test(emissive)&&[roughness,metalness,opacity,amount].every(x=>Number.isFinite(x)&&x>=0&&x<=1),'无效区域配方 '+role)
  const key=role+JSON.stringify(r)
  if(cache.has(key))return cache.get(key)
  const col=new c.T.Color(base),rgb=col.clone().convertLinearToSRGB().toArray()
  let m
  if(pattern!=='plain'){
   const f=keep('frequency')?frequency:g[r.frequencyTrait]??frequency
   guard(Number.isFinite(f)&&f>0&&['weave','strata','brush','tiles'].includes(pattern),'未知表面纹样或无效频率')
   const angle=r.angle??0,s=Math.sin(angle),co=Math.cos(angle)
   const paint=(u,v,seed)=>{
    const x=(u*co-v*s)*f,y=(u*s+v*co)*f
    const grain=Math.sin((Math.floor(u*251)+Math.floor(v*251)*251+seed)*37.1)*.14
    const t=pattern==='weave'?Math.sin(x*6.283)*Math.cos(y*6.283):
     pattern==='tiles'?Math.pow(Math.max(Math.abs(Math.cos(x*Math.PI)),Math.abs(Math.cos(y*Math.PI))),32):
     Math.sin(6.283*y+(pattern==='strata'?2.1*Math.sin(x*.86)+.7*Math.sin(y*1.4+x):grain))
    const d=amount*(t+grain)
    return [...rgb.map(a=>clamp(a*(1+d))),d,clamp(roughness+d*.52),metalness,clamp(1+Math.min(0,d))]
   }
   m=c.surface('finish_'+role+'_'+cache.size,paint,{size:r.size??256,relief:r.relief??1,fallback:col})
  }else m=c.mat(col,metalness,roughness)
  m.name='finish_'+role+'_'+cache.size
  m.emissive.set(emissive)
  if(opacity<1){m.transparent=true;m.opacity=opacity;m.depthWrite=false}
  cache.set(key,m);recipes.set(m,{role,base,pattern})
  return m
 }
 c.paint=material
 c.applyRegions=()=>{
  for(const {part,id,role,meshes} of spec.regions??[]){
   const p=c.parts.get(part)
   guard(p,'缺少配色区域 '+part)
   let count=0
   p.traverse(o=>{
    if(!o.isMesh||meshes&&!meshes.includes(o.name))return
    o.material=material(role,id);count++
   })
   guard(count,'空配色区域 '+id)
  }
  const used=new Set()
  c.root.traverse(o=>{if(recipes.has(o.material))used.add(o.material)})
  c.colors=[...used].map(m=>recipes.get(m))
  c.sampleColors=()=>{
   const n=96,buf=Buffer.alloc(n*n*4,255)
   const list=[...used].map(m=>({rgb:new c.T.Color(recipes.get(m).base).convertLinearToSRGB().toArray(),map:swatch(m,n,brief.seed)}))
   if(!list.length)return
   for(let y=0;y<n;y++){
    const {rgb,map}=list[Math.floor(y*list.length/n)]
    for(let i=y*n*4;i<(y+1)*n*4;i+=4)for(let k=0;k<3;k++)buf[i+k]=map?.[i+k]??Math.round(255*rgb[k])
   }
   return buf
  }
 }
}