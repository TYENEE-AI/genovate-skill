import fs from 'node:fs'
import path from 'node:path'
import {archive,unpack} from './portable-zip.mjs'
import {publishDirectory} from './budget.mjs'
import {pack} from './page.mjs'
import {bindOperation} from './shared/operation.mjs'
import {reduceAtlas} from './light-page.mjs'

function must(ok,msg){if(!ok)throw Object.assign(Error(msg),{code:'ARTIFACT_INVALID'})}
const json=f=>JSON.parse(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,''))
const exists=fs.existsSync
function nodePath(root,id){
 must(typeof id==='string'&&/^[\w-]{1,80}$/.test(id)&&!(id in Object.prototype),'分支引用无效')
 return path.join(root,'nodes',id)
}
function regular(p){must(!fs.lstatSync(p).isSymbolicLink(),'禁止外部链接 '+path.basename(p));return p}
function readProduct(dir,donor=false){
 regular(dir);regular(path.join(dir,'source'))
 const input=f=>regular(path.join(dir,f))
 const viewer=json(input('source/viewer.json'))
 const manifest=donor?json(input('source/brief.json')):json(input('manifest.json'))
 const model=fs.readFileSync(input('model.glb'))
 must(model.toString('ascii',0,4)==='glTF'&&model.readUInt32LE(4)===2&&model.readUInt32LE(8)===model.length,'模型损坏，请回到上一版')
 const doc=JSON.parse(model.toString('utf8',20,20+model.readUInt32LE(12)))
 must(![...doc.buffers??[],...doc.images??[]].some(o=>o.uri&&!/^data:/i.test(o.uri)),'模型需要包外资源')
 const ref=viewer.revisionRef
 must(!ref||(manifest.id===ref.project&&manifest.revision===ref.revision),'作品与修订不匹配')
 if(viewer.sceneTask?.interaction&&viewer.sceneTask.objects)bindOperation(viewer.sceneTask,must)
 delete viewer.auditOnly;delete viewer.reviewOnly
 return {manifest,viewer,model}
}
export function resolveArtifact(input,requested){
 const root=regular(path.resolve(input)),file=path.join(root,'story.json')
 const story=exists(file)?json(regular(file)):null
 let product=root,expected
 if(story){
  must(story.schema==='genovate.story/1','不支持的故事版本')
  regular(path.join(root,'nodes'))
  const {session,branch,head,epoch}=story
  expected={session,branch,head,epoch}
  product=path.join(regular(nodePath(root,requested??head)),'product')
 }else must(!requested,'单件没有历史分支')
 const donor=!!(story&&story.donors?.includes(requested??story.head))
 const {manifest,viewer,model}=readProduct(product,donor)
 const ref={id:manifest.id,revision:manifest.revision,...expected,...(requested?{head:requested}:{})}
 const editable=exists(path.join(product,'source/design.mjs'))&&exists(path.join(product,'source/brief.json'))
 return {ref,expected,product,root,story,manifest,viewer,model,editable}
}
const ignored=/^(?:budget|refinement|credentials?|grant|token|secrets?|chat|private|messages?|session|auth|progress|\.env)(?:\.|$)/i
function allowed(name){
 if(name.split('/').some(x=>ignored.test(x)))return false
 if(/^(story\.json|README\.md|nodes\/[\w-]+\/node\.json)$/.test(name))return true
 const f=name.replace(/^nodes\/[\w-]+\/product\//,'')
 return /^(manifest\.json|notices\.txt|model\.glb|index\.html|preview\.png|assembly\.json|(?:[-\w]+-report|design-review|inspection-plan|finish-summary|quality|reuse|recording|detail-budget|validation|generators|lineage)\.json|(?:identity|coverage|mask)-[\w-]+\.png)$/.test(f)||
 /^source\/(brief\.json|viewer\.json|resolved\.json|design\.mjs|parts\/.+\.(?:json|mjs|png|webp|jpe?g|glb|bin|svg|txt))$/i.test(f)
}
function graph(root,s,visit){
 const seen=new Set(),walk=(id,ancestors=new Set())=>{
  must(!ancestors.has(id),'谱系循环')
  if(seen.has(id))return
  seen.add(id)
  const dir=regular(nodePath(root,id)),m=json(regular(path.join(dir,'node.json')))
  must(m.id===id&&Array.isArray(m.parents),'节点来源缺失')
  const chain=new Set(ancestors).add(id)
  for(const p of m.parents)walk(p,chain)
  visit(id,dir,m)
 }
 for(const id of [s.head,...Object.values(s.branches),...s.donors??[],...s.decisions.flatMap(x=>[x.from,x.to]).filter(Boolean)])walk(id)
 return seen.size
}
function collect(a){
 const all=new Map(),omitted=[]
 const put=(key,v)=>all.set(key,JSON.stringify(v,null,2)+'\n')
 const add=(dir,prefix,sub='')=>{
  for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
   const p=regular(path.join(dir,entry.name)),k=sub+entry.name,name=prefix+k
   if(entry.isDirectory()){
    if(k==='source'||k==='source/parts'||k.startsWith('source/parts/'))add(p,prefix,k+'/')
   }else if(allowed(name))all.set(name,a.story&&k==='source/viewer.json'?JSON.stringify(json(p)):fs.readFileSync(p))
   else if(k.startsWith('source/'))omitted.push(name)
  }
 }
 let count=1
 if(a.story){
  const s=structuredClone(a.story)
  count=graph(a.root,s,(id,dir,m)=>{
   const product=path.join(dir,'product')
   readProduct(product,m.mode==='donor')
   if(m.command?.action==='import')m.command.product='nodes/'+id+'/product'
   put('nodes/'+id+'/node.json',m)
   add(product,'nodes/'+id+'/product/')
  })
  for(const {input} of s.decisions)if(input.action==='import')input.product='nodes/'+input.decisionId+'/product'
  put('story.json',s)
  // Keep the current offline page. Other versions can be rendered from the same GLB and viewer data.
  const size=()=>[...all.values()].reduce((n,b)=>n+Buffer.byteLength(b),0)
  if(size()>228*1024**2){
   for(const key of all.keys())if(key.endsWith('/product/index.html')&&key!=='nodes/'+s.head+'/product/index.html')all.delete(key)
   if(size()>254*1024**2)all.delete('nodes/'+s.head+'/product/index.html')
  }
 }else add(a.product,'')
 const kind=a.story?'story':'current'
 const start=a.story?'nodes/'+a.story.head+'/product/':''
 must(!omitted.length,'以下源文件未获归档支持，请先移出私有文件或补齐资源声明。'+omitted.join(', '))
 all.set('README.md','# Genovate\n\n'+(a.story?'包含分支历史':'当前版本包，不含历史')+'。'+(all.has(start+'index.html')?'当前作品位于 '+start+'index.html。':'大工程导入时会重建网页。')+'下载模型请取 '+start+'model.glb。\n\n导入用 node scripts/genovate.mjs restore --file FILE.zip --out NEW。导入只读取数据，不会执行工程。仅在确认作者与代码可信后才可执行配方或打开其中附带的 HTML。未受信内容用 Genovate 重新生成预览。\n')
 return {data:archive(all),count,kind,omitted}
}
async function fresh(out,fn){
 must(!exists(out),'目标已存在，请使用新路径')
 fs.mkdirSync(path.dirname(out),{recursive:true})
 const tmp=fs.mkdtempSync(out+'.part-')
 try{const result=await fn(tmp);publishDirectory(tmp,out);return result}
 finally{if(exists(tmp))fs.rmSync(tmp,{recursive:true,force:true})}
}
export async function deliver(cmd,v){
 if(cmd==='restore'){
  must(v.file&&v.out,'restore --file PROJECT.zip --out NEW')
  const out=path.resolve(v.out)
  return fresh(out,async tmp=>{
   unpack(v.file,tmp,allowed)
   const a=resolveArtifact(tmp)
   const missing=[]
   const refresh=folder=>{
    const {viewer}=readProduct(folder,false)
    const original=json(regular(path.join(folder,'source/viewer.json')))
    return viewer.sceneTask?.interaction?.binding==='task'&&original.sceneTask?.interaction?.binding!=='task'
   }
   const count=a.story?graph(tmp,a.story,(_,dir,m)=>{
    const folder=path.join(dir,'product')
    readProduct(folder,m.mode==='donor')
    if(m.mode!=='donor'&&(!exists(path.join(folder,'index.html'))||refresh(folder)))missing.push(folder)
   }):1
   if(!a.story&&refresh(tmp))missing.push(tmp)
   for(const folder of missing){
    const {viewer,model}=readProduct(folder,false)
    const page=await pack(viewer.externalMaster==='model.glb'?reduceAtlas(model):model,viewer)
    fs.writeFileSync(path.join(folder,'index.html'),page.html)
   }
   return {status:'restored',out,ref:a.ref,count,editable:a.editable,trusted:false}
  })
 }
 must(v.dir,'需要单件或故事 --dir DIR')
 const a=resolveArtifact(v.dir,v.id)
 const {ref,viewer,model,editable}=a
 const op=viewer.sceneTask?.interaction
 const gesture=op?.contour?'contour':op?.gesture
 const playable=!!viewer.sceneTask?.responds
 const notice=viewer.sceneTask?.presentation?.guide&&!playable?'主动作未绑定，保留可编辑工程。':viewer.recordingGap
 if(cmd==='artifact')return {ref,editable,gesture,notice,branches:a.story?.branches,expected:a.expected,modelBytes:model.length,
  actions:viewer.actions?.map(x=>x.clip),scene:viewer.sceneTask?.goal,canRespond:!!viewer.sceneTask?.responds}
 must(v.out,'请用 --out 指定新文件或目录')
 const out=path.resolve(v.out),format=v.format??path.extname(out).slice(1).toLowerCase()
 must(!exists(out)&&!out.startsWith(a.root+path.sep),'请导出到工程外的新路径')
 let data,extra={}
 if(format==='zip'){
  must(!v.id,'故事归档按实际 head 与完整历史导出')
  must(editable,'缺少建模配方，请改用模型或网页导出')
  const z=collect(a);data=z.data;delete z.data;extra=z
 }else if(format==='glb')data=model
 else{
  must(['html','directory'].includes(format),'请选择 glb、html、zip 或 directory')
  const tier=format==='directory'&&viewer.externalMaster==='model.glb'
  if(!tier)delete viewer.externalMaster
  const {html,license}=await pack(tier?reduceAtlas(model):model,viewer)
  if(format==='directory'){
   await fresh(out,dir=>{
    for(const [key,value] of Object.entries({'index.html':html,'model.glb':model,'notices.txt':[license,...viewer.credits??[]].join('\n'),'README.md':'打开 index.html，完整模型在 model.glb。交互规则保存在网页内。'}))fs.writeFileSync(path.join(dir,key),value)
    if(exists(path.join(a.product,'preview.png')))fs.copyFileSync(regular(path.join(a.product,'preview.png')),path.join(dir,'preview.png'))
   })
   return {status:'exported',ref,gesture,notice,format,out,tiered:tier}
  }
  data=html
 }
 fs.mkdirSync(path.dirname(out),{recursive:true})
 fs.writeFileSync(out,data,{flag:'wx'})
 return {status:'exported',ref,gesture,notice:format==='glb'?'独立模型只带几何、材质和动画，网页保留现场操作。':notice,out,format,bytes:Buffer.byteLength(data),...extra}
}
