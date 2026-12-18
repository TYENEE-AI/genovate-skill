import * as T from 'three'
// Only local decoded pixels enter an artifact. No object deserializer, shader source or URL.
const maps=['map','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap']
const attrs=['uv','uv1','color','tangent']
const values=a=>Array.from(a,x=>+x.toFixed(6))
const limit=4096**2
const to64=bytes=>{
 if(typeof Buffer!=='undefined')return Buffer.from(bytes).toString('base64')
 let s=''
 for(let i=0;i<bytes.length;i+=16384)s+=String.fromCharCode(...bytes.subarray(i,i+16384))
 return btoa(s)
}
function pixels(image){
 const {width:w,height:h,data}=image??{}
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w*h>limit||!(data instanceof Uint8Array)||data.length!==4*w*h)
  throw Error('场地贴图需使用本地解码的 RGBA8 像素，最长 16777216 像素')
 return {w,h,rgba:to64(data)}
}
export function bakeSite(group){
 group.updateMatrixWorld(true)
 const shapes=[],placements=[],seen=new Map(),materials=[],images=[],sources=new Map(),ids=new Map()
 function surface(m){
  if(ids.has(m))return ids.get(m)
  if(!m?.color||m.isShaderMaterial||m.isRawShaderMaterial)throw Error('仅支持受信场地材质和本地纹理')
  const r={color:m.color.getHex(),metal:m.metalness??0,rough:m.roughness??.7,side:m.side,
   emission:m.emissive?.getHex(),power:m.emissiveIntensity,normal:m.normalScale?.toArray(),occlusion:m.aoMapIntensity,
   opacity:m.opacity,transparent:m.transparent,alphaTest:m.alphaTest,vertexColors:m.vertexColors,flatShading:m.flatShading}
  if(m.isMeshPhysicalMaterial)Object.assign(r,{coat:m.clearcoat,coatRough:m.clearcoatRoughness,transmission:m.transmission,thickness:m.thickness,ior:m.ior})
  for(const name of maps){
   const a=m[name];if(!a)continue
   if(!sources.has(a.image))sources.set(a.image,images.push(pixels(a.image))-1)
   if(a.matrixAutoUpdate)a.updateMatrix()
   r[name]={image:sources.get(a.image),channel:a.channel,wrap:[a.wrapS,a.wrapT],matrix:a.matrix.toArray(),flip:a.flipY}
  }
  const id=materials.push(r)-1;ids.set(m,id);return id
 }
 group.traverseVisible(o=>{
  if(!o.isMesh)return
  const g=o.geometry,ms=Array.isArray(o.material)?o.material:[o.material]
  if(!g.attributes.position||ms.length>1&&!g.groups.length)throw Error('场地几何缺少顶点或材质分组')
  if(!seen.has(g)){
   const shape={i:g.index&&Array.from(g.index.array)}
   for(const name of ['position','normal',...attrs]){
    const a=g.attributes[name];if(!a)continue
    const raw=Array.from({length:a.count*a.itemSize},(_,i)=>a.getComponent(Math.floor(i/a.itemSize),i%a.itemSize))
    if(name==='position')shape.p=values(raw)
    else if(name==='normal')shape.n=values(raw)
    else shape[name]={size:a.itemSize,data:values(raw)}
   }
   if(g.groups.length)shape.groups=g.groups.map(({start,count,materialIndex})=>[start,count,materialIndex])
   seen.set(g,shapes.push(shape)-1)
  }
  const matrix=new T.Matrix4(),refs=ms.map(surface)
  for(let j=0;j<(o.isInstancedMesh?o.count:1);j++){
   if(o.isInstancedMesh)o.getMatrixAt(j,matrix)
   else matrix.identity()
   placements.push({shape:seen.get(g),matrix:values(matrix.premultiply(o.matrixWorld).elements),materials:refs,anchor:o.userData.anchor,detail:o.userData.detail===true||undefined})
  }
 })
 return {shapes,placements,materials,images}
}
export function putSite(site,parent,objects,decor=parent){
 if(!site?.shapes||!site.placements)return
 const decoded=new Map(),textures=new Map(),warnings=[]
 function texture(a,name){
  const srgb=name==='map'||name==='emissiveMap',key=JSON.stringify([a,srgb])
  if(textures.has(key))return textures.get(key)
  const {w,h,rgba}=site.images?.[a.image]??{}
  if(!Number.isInteger(w)||!Number.isInteger(h)||w<=0||h<=0||w*h>limit||typeof rgba!=='string'||rgba.length!==4*Math.ceil(w*h*4/3))throw Error('本地纹理不完整')
  if(!decoded.has(a.image)){
   const bytes=Uint8Array.from(atob(rgba),x=>x.charCodeAt(0))
   if(bytes.length!==w*h*4)throw Error('像素长度不符')
   decoded.set(a.image,bytes)
  }
  const tex=new T.DataTexture(decoded.get(a.image),w,h)
  tex.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace
  tex.channel=a.channel??0;tex.flipY=!!a.flip
  tex.wrapS=a.wrap[0];tex.wrapT=a.wrap[1];tex.matrix.fromArray(a.matrix);tex.matrixAutoUpdate=false
  tex.generateMipmaps=true;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
  tex.needsUpdate=true;textures.set(key,tex);return tex
 }
 const make=(m,id)=>{
  const mat=m.coat!=null?new T.MeshPhysicalMaterial({clearcoat:m.coat,clearcoatRoughness:m.coatRough,transmission:m.transmission,thickness:m.thickness,ior:m.ior}):new T.MeshStandardMaterial()
  mat.color.setHex(m.color);mat.roughness=m.rough;mat.metalness=m.metal;mat.side=m.side
  for(const k of ['opacity','transparent','alphaTest','vertexColors','flatShading'])if(m[k]!=null)mat[k]=m[k]
  if(m.emission!=null)mat.emissive.setHex(m.emission)
  if(m.power!=null)mat.emissiveIntensity=m.power
  if(m.normal)mat.normalScale.fromArray(m.normal)
  if(m.occlusion!=null)mat.aoMapIntensity=m.occlusion
  for(const k of maps)if(m[k])try{mat[k]=texture(m[k],k)}catch{warnings.push('材质 '+id+' 缺少 '+k)}
  return mat
 }
 const materials=(site.materials??[]).map(make)
 const geo=site.shapes.map(s=>{
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(s.p,3))
  if(s.i)g.setIndex(s.i)
  if(s.n)g.setAttribute('normal',new T.Float32BufferAttribute(s.n,3))
  else g.computeVertexNormals()
  for(const name of attrs)if(s[name])g.setAttribute(name,new T.Float32BufferAttribute(s[name].data,s[name].size))
  for(const row of s.groups??[])g.addGroup(...row)
  return g
 })
 const sets=new Map()
 for(const m of site.placements){
  const key=[m.shape,m.materials,m.color,m.metal,m.rough,m.side,m.anchor,m.detail].join('/')
  if(!sets.has(key))sets.set(key,[])
  sets.get(key).push(m)
 }
 for(const list of sets.values()){
  const m=list[0],anchor=m.anchor?objects.get(m.anchor)?.holder:m.detail?decor:parent
  if(!anchor||!geo[m.shape]){warnings.push('场地锚点或几何缺失 '+m.shape);continue}
  const mats=m.materials?.map(i=>materials[i])??[make(m)]
  const mat=mats.length===1?mats[0]:mats,matrices=[]
  for(const x of list){
   const matrix=new T.Matrix4().fromArray(x.matrix)
   if(matrix.determinant()>=0){matrices.push(matrix);continue}
   // Negative scales need ordinary Mesh winding correction, unsupported by InstancedMesh.
   const o=new T.Mesh(geo[m.shape],mat)
   o.matrixAutoUpdate=false;o.matrix.copy(matrix);o.receiveShadow=true;anchor.add(o)
  }
  if(!matrices.length)continue
  const o=new T.InstancedMesh(geo[m.shape],mat,matrices.length)
  matrices.forEach((x,i)=>o.setMatrixAt(i,x))
  o.receiveShadow=true;anchor.add(o)
 }
 parent.userData.siteWarnings=warnings
 return warnings
}
