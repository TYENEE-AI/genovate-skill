import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {Vector3,Box3} from 'three'
import {readGLB,requireThat} from './scene.mjs'
import {surface} from './texture.mjs'
import {PNG} from 'pngjs'
const ok=(v,m)=>requireThat(v,'STATIC_IMPORT',m,4)
const vec=x=>Array.isArray(x)&&x.length===3&&x.every(Number.isFinite)
function read(file){
 const stat=fs.statSync(file)
 ok(stat.isFile()&&stat.size>=28&&stat.size<=64*1024*1024,'请输入 64 MiB 内的独立 GLB')
 const b=fs.readFileSync(file),n=b.readUInt32LE(12),offset=28+n
 ok(b.readUInt32LE()===0x46546c67&&b.readUInt32LE(4)===2&&b.readUInt32LE(8)===b.length&&offset<=b.length&&b.readUInt32LE(16)===0x4e4f534a&&b.readUInt32LE(n+24)===0x004e4942&&b.readUInt32LE(n+20)===b.length-offset,'损坏的 GLB 头')
 const g=JSON.parse(b.subarray(20,20+n).toString())
 ok(g.buffers?.length===1&&g.buffers[0].byteLength<=b.length-offset&&g.scenes?.length===1&&g.nodes?.length<=4096&&g.meshes?.length>0,'仅支持单场景静态 GLB')
 ok(!g.skins?.length&&!g.animations?.length&&!g.extensionsUsed?.length,'仅支持未压缩、无扩展的静态网格')
 const walk=(o,d=0)=>{
  ok(d<96,'元数据嵌套过深')
  if(o&&typeof o==='object')for(const [k,v] of Object.entries(o)){
   ok(!['uri','extensions','script','scripts','__proto__','constructor','prototype'].includes(k),'拒绝外部资源、脚本和未支持扩展')
   walk(v,d+1)
  }
 }
 walk(g)
 const views=g.bufferViews??[]
 for(const v of views)ok(v.buffer===0&&Number.isSafeInteger(v.byteOffset??0)&&(v.byteOffset??0)>=0&&Number.isSafeInteger(v.byteLength)&&v.byteLength>0&&(v.byteOffset??0)+v.byteLength<=g.buffers[0].byteLength,'越界的缓冲视图')
 let decoded=0
 for(const a of g.accessors??[]){
  const bytes=({5120:1,5121:1,5122:2,5123:2,5125:4,5126:4})[a.componentType]*({SCALAR:1,VEC2:2,VEC3:3,VEC4:4})[a.type]
  const v=views[a.bufferView],start=a.byteOffset??0
  ok(v&&!a.sparse&&Number.isSafeInteger(start)&&start>=0&&Number.isSafeInteger(a.count)&&a.count>0&&(v.byteStride??bytes)>=bytes&&start+(a.count-1)*(v.byteStride??bytes)+bytes<=v.byteLength&&(decoded+=bytes*a.count)<=192*1024*1024,'不支持或越界的访问器')
 }
 let texture=0
 for(const im of g.images??[]){
  const v=views[im.bufferView]
  ok(im.mimeType==='image/png'&&v?.byteLength>=33,'导入仅接受内嵌 PNG，可先将 JPEG 转为 PNG')
  const at=offset+(v.byteOffset??0),w=b.readUInt32BE(at+16),h=b.readUInt32BE(at+20)
  ok(b.readUInt32BE(at)===0x89504e47&&w>0&&h>0&&w<=4096&&h<=4096&&(texture+=4*w*h)<=256*1024*1024,'纹理解码超出预算')
 }
 let triangles=0
 const seen=new Set()
 function visit(i,depth){
  const node=g.nodes[i]
  ok(node&&depth<=96&&!seen.has(i),'无效节点、重复引用或循环')
  seen.add(i)
  if(node.mesh!=null)for(const p of g.meshes[node.mesh].primitives){
   const count=g.accessors[p.indices??p.attributes.POSITION]?.count
   ok(!p.targets&&(p.mode??4)===4&&count%3===0&&(triangles+=count/3)<=1e6,'只接受最多百万个静态三角形')
  }
  for(const child of node.children??[])visit(child,depth+1)
 }
 for(const i of g.scenes[0].nodes)visit(i,0)
 ok(triangles>0,'没有可见网格')
 return {bytes:b,triangles,texture}
}
async function load(file){
 const info=read(file)
 const {scene,parser}=await readGLB(info.bytes)
 scene.updateMatrixWorld(true)
 const records=[],groups=new Map()
 scene.traverse(o=>{
  if(o===scene)return
  const index=parser.associations.get(o)?.nodes
  const label=parser.json.nodes[index]?.name
  const name=label&&/^[A-Za-z][A-Za-z0-9_-]{0,52}$/.test(label)&&!groups.has(label)?label:'item_'+records.length
  ok(!groups.has(name),'节点名冲突')
  const id='src_'+name
  groups.set(name,o);o.name=id;o.userData={}
  const origin=o.getWorldPosition(new Vector3()).toArray()
  const bounds=new Box3().setFromObject(o)
  records.push({name,id,label:label??name,origin,min:bounds.min.toArray(),max:bounds.max.toArray(),mesh:!!o.isMesh})
 })
 return {...info,scene,records,groups}
}
async function prepareMaps(c,scene){
 const used=new Map()
 scene.traverse(o=>{
  if(!o.isMesh)return
  if(!o.geometry.attributes.normal)o.geometry.computeVertexNormals()
  const m=o.material
  if(!m.map&&!m.normalMap&&!m.roughnessMap&&!m.metalnessMap&&!m.aoMap&&!m.emissiveMap)return
  if(used.has(m)){o.material=used.get(m);return}
  ok(!m.emissiveMap&&o.geometry.attributes.uv,'请提供带 UV 的普通 PBR 材料，暂不支持发光贴图')
  const tex=[m.map,m.normalMap,m.roughnessMap,m.metalnessMap,m.aoMap].filter(Boolean)
  const size=Math.max(...tex.flatMap(t=>[t.image.width,t.image.height]))
  ok(tex.every(t=>t.channel===0)&&size<=4096,'仅支持第一套 UV')
  const generate=async()=>{
   const channel=(tex,x,y,k,def)=>{
    if(!tex)return def
    const {width,height,data}=tex.image
    return data[4*(Math.floor(y*height/size)*width+Math.floor(x*width/size))+k]/255
   }
   const rgb=m.color.clone().convertLinearToSRGB().toArray()
   const layers=[0,1,2].map(()=>Buffer.alloc(size*size*4,255))
   for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=4*(y*size+x)
    for(let k=0;k<3;k++){
     layers[0][i+k]=Math.round(255*rgb[k]*channel(m.map,x,y,k,1))
     layers[1][i+k]=Math.round(255*channel(m.normalMap,x,y,k,k===2?1:.5))
    }
    layers[0][i+3]=Math.round(255*channel(m.map,x,y,3,1))
    layers[2][i]=Math.round(255*channel(m.aoMap,x,y,0,1))
    layers[2][i+1]=Math.round(255*m.roughness*channel(m.roughnessMap,x,y,1,1))
    layers[2][i+2]=Math.round(255*m.metalness*channel(m.metalnessMap,x,y,2,1))
   }
   return layers.map(data=>PNG.sync.write({width:size,height:size,data}))
  }
  const dest=surface('Imported_'+used.size,null,{size,generate,wrapU:true})
  dest.side=m.side;dest.transparent=m.transparent;dest.opacity=m.opacity;dest.alphaTest=m.alphaTest;dest.emissive.copy(m.emissive)
  used.set(m,dest);o.material=dest
 })
}
function normalize(raw,data){
 const {part,fixed,mode='rotate',pivot,through,grip,range}=raw
 const target=data.groups.get(part),base=data.groups.get(fixed)
 ok(target&&base&&base!==target,'需要分别指定可动组和固定组')
 for(let o=base;o;o=o.parent)ok(o!==target,'固定件不能是移动件的子节点')
 ok(vec(pivot)&&vec(through)&&vec(grip)&&['rotate','slide'].includes(mode)&&Number.isFinite(range)&&Math.abs(range)>1e-5&&Math.abs(range)<=(mode==='rotate'?Math.PI*2:1e4),'检查轴线、抓点与行程')
 const axis=new Vector3(...through).sub(new Vector3(...pivot))
 ok(axis.length()>1e-6,'两点不能重合')
 axis.normalize()
 const anchor=new Vector3(...grip).sub(new Vector3(...pivot))
 ok(mode!=='rotate'||anchor.clone().cross(axis).length()>1e-5,'抓点不能落在旋转轴上')
 return {axis:axis.toArray(),anchor:anchor.toArray(),target,base}
}
export async function bindStatic(c,source,brief){
 const data=await load(path.join(source,'parts','original.glb'))
 const raw=JSON.parse(fs.readFileSync(path.join(source,'parts','binding.json'),'utf8'))
 const {target,axis,anchor,base}=normalize(raw,data)
 await prepareMaps(c,data.scene)
 const joint=c.add(c.root,'joint')
 joint.position.fromArray(raw.pivot)
 for(const o of [...data.scene.children])c.root.add(o)
 c.root.updateMatrixWorld(true)
 const original=target.matrixWorld.clone()
 joint.attach(target)
 c.root.updateMatrixWorld(true)
 ok(original.elements.every((v,i)=>Math.abs(v-target.matrixWorld.elements[i])<1e-6),'上游缩放引发剪切，请先应用变换')
 for(const o of data.groups.values())c.parts.set(o.name,o)
 const rotate=raw.mode!=='slide',handle=rotate?'转动':'推拉'
 c.describe({id:'base',node:base.name,role:'support',layer:'frame',anchors:{origin:[0,0,0]}})
 c.describe({id:'joint',node:'joint',role:'actuator',layer:'working',anchors:{grip:anchor}})
 c.describe({schema:'genovate.artifact/1',edges:[{type:'mount',from:{part:'base',anchor:'origin'},to:{part:'joint',anchor:[0,0,0]}}]})
 const rig={inputs:[{id:'open',label:'开度',cycle:raw.cycle??{}}],joints:{joint:{type:rotate?'revolute':'prismatic',axis,limits:[Math.min(0,raw.range),Math.max(0,raw.range)]}},
 handles:[{part:'joint',anchor:'grip',mode:rotate?'rotate':'slide',input:'open',label:handle+raw.part,[rotate?'sweep':'travel']:raw.range,release:'hold'}],
 mechanisms:[{type:rotate?'hinge':'slide',node:'joint',axis,origin:raw.pivot,input:'open',min:0,max:raw.range}]}
 return {drive:rig,viewer:{stage:'atelier',title:raw.title??'折页',name:'STUDY / 01',subtitle:'在原有分组上绑定'+(rotate?'铰链':'滑轨')+'。拖动标记，松手保持。',focusId:'joint',defaultClip:'Operate',accent:'#aa471e',actions:[{id:'open',clip:'Operate',label:handle+raw.part,startSec:0,feedback:'沿已选轴线移动',beats:[[0,'零位'],[brief.behavior.durationSec*.5,'打开']]}]},checks:[{part:'joint',times:[0,brief.behavior.durationSec*.5],path:rotate?'quaternion':'position',min:.75*Math.abs(raw.range)*(rotate?180/Math.PI:1)}]}
}
export async function importStatic({file,request,out},build){
 ok(file&&out&&!fs.existsSync(out),'import-glb --file model.glb --out NEW [--request binding.json]')
 const data=await load(file)
 const info={units:'m',up:'Y',triangles:data.triangles,textureBytes:data.texture,groups:data.records}
 const parent=path.dirname(path.resolve(out))
 fs.mkdirSync(parent,{recursive:true})
 if(!request){
  const {build:bundle}=await import('esbuild')
  const entry=fileURLToPath(new URL('viewer/static.mjs',import.meta.url))
  const code=(await bundle({entryPoints:[entry],bundle:true,write:false,minify:true})).outputFiles[0].text
  const html=fs.readFileSync(entry.replace(/mjs$/,'html'),'utf8').replace('@@MODEL@@',()=>data.bytes.toString('base64')).replace('@@META@@',()=>JSON.stringify(info).replaceAll('<','\\u003c')).replace('@@SCRIPT@@',()=>code.replaceAll('</script','<\\/script'))
  fs.mkdirSync(out);fs.writeFileSync(path.join(out,'index.html'),html);fs.writeFileSync(path.join(out,'groups.json'),JSON.stringify(info,null,2))
  return {status:data.records.filter(o=>o.mesh).length===1?'whole-only':'ready_for_binding',out,groups:info.groups.length}
 }
 const binding=JSON.parse(fs.readFileSync(request,'utf8').replace(/^\uFEFF/,''));normalize(binding,data)
 const dir=fs.mkdtempSync(path.join(parent,'.import-'))
 try{
 const parts=path.join(dir,'parts');fs.mkdirSync(parts)
 fs.writeFileSync(path.join(parts,'original.glb'),data.bytes)
 fs.writeFileSync(path.join(parts,'binding.json'),JSON.stringify(binding,null,2))
 fs.writeFileSync(path.join(dir,'design.mjs'),'export const build=c=>c.bindStatic()\n')
 const brief={schemaVersion:'1.0',id:'bound-object',revision:1,parentRevision:null,seed:1,prompt:'沿指定轴线操纵原有分组',preserve:['零位'],avoid:[],behavior:{verb:'Operate',trigger:'open',durationSec:binding.duration??4,sampleHz:60},delivery:{profile:data.texture?'textured':'standard'}}
 fs.writeFileSync(path.join(dir,'brief.json'),JSON.stringify(brief,null,2))
 return await build(dir,out)
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
}
