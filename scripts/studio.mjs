// Local integration example. Only author trusted bundled recipes. Not a production auth service.
import fs from 'node:fs'
import {tmpdir} from 'node:os'
import path from 'node:path'
import {randomUUID} from 'node:crypto'
import {createServer} from 'node:http'
import {fileURLToPath} from 'node:url'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {isDeepStrictEqual as same} from 'node:util'
import {resolveArtifact,deliver} from '../kit/delivery.mjs'
import {viewerSDK} from '../kit/page.mjs'
const run=promisify(execFile),base=fileURLToPath(new URL('../',import.meta.url))
const cli=async args=>{
 try{return JSON.parse((await run(process.execPath,[path.join(base,'scripts/genovate.mjs'),...args,'--json'],{timeout:120000,maxBuffer:32*1024*1024,windowsHide:true})).stdout)}
 catch(e){const line=e.stderr?.trim().split('\n').at(-1);if(line?.startsWith('{'))throw Error(JSON.parse(line).message);throw e}
}
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'))
function check(ok,message='无法执行，请刷新当前版本'){if(!ok)throw Error(message)}
export async function studioServer(workspace,port=0,{readOnly=false,stories={}}={}){
 const root=path.resolve(workspace)
 fs.mkdirSync(root,{recursive:true})
 // The host chooses trusted local recipes. Neither HTTP requests nor attachments supply paths.
 const works={ice:{title:'听潮栉',recipe:'trial13/sonde'},light:{title:'逐光廊',recipe:'trial13/daylight'},prism:{title:'折光长列',recipe:'examples/prism'},orbit:{title:'轨道档案',recipe:'examples/relay-archive'},table:{title:'小窗暗房',recipe:'trial13/tabletop'},...stories}
 const promises=new Map()
 const ensure=async key=>{
  const row=works[key],dest=row.story?path.resolve(row.story):path.join(root,key)
  if(!promises.has(key)&&!row.story&&!fs.existsSync(path.join(dest,'story.json'))){
   const promise=cli(['story','--run',dest,'--project',path.resolve(base,row.recipe)]).finally(()=>promises.delete(key))
   promises.set(key,promise)
  }
  await promises.get(key)
  return dest
 }
 await ensure('ice')
 const sdk=await viewerSDK(),html=fs.readFileSync(path.join(base,'kit/viewer/studio.html'),'utf8')
 const host='127.0.0.1'
 let address
 const server=createServer(async(req,res)=>{
  const send=(body,type='application/json',code=200)=>{
   res.writeHead(code,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin','X-Frame-Options':'DENY'})
   res.end(type==='application/json'?JSON.stringify(body):body)
  }
  try{
   check(req.headers.host===address&&(!req.headers.origin||req.headers.origin==='http://'+address),'请使用本地示范地址')
   const {pathname:route,searchParams:q}=new URL(req.url,'http://'+address)
   if(route==='/')return send(html,'text/html; charset=utf-8')
   if(route==='/sdk.js')return send(sdk,'text/javascript; charset=utf-8')
   if(route==='/favicon.ico')return send('','image/png',204)
   if(route==='/works')return send(Object.entries(works).map(([id,w])=>({id,title:w.title})))
   const key=q.get('work')
   check(Object.hasOwn(works,key),'找不到作品')
   const dir=await ensure(key),a=resolveArtifact(dir)
   if(route==='/current'){
    const {manifest,viewer,ref,expected,story}=a
    const meta=read(path.join(dir,'nodes',expected.head,'node.json'))
    return send({manifest,viewer,ref,expected,branches:story.branches,canBack:!!meta.parents.length,readOnly})
   }
   if(route==='/model'){
    check(q.get('head')===a.ref.head,'当前版本已经变化')
    return send(a.model,'model/gltf-binary')
   }
   if(route==='/export'){
    const format=q.get('format');check(['html','glb','zip'].includes(format))
    check(q.get('epoch')===String(a.ref.epoch),'导出前请重新载入')
    const temp=fs.mkdtempSync(path.join(root,'.out-'))
    try{
     const file=path.join(temp,key+'.'+format)
     await deliver('export',{dir,out:file,format})
     res.setHeader('Content-Disposition','attachment; filename="'+key+'-'+a.ref.head+'.'+format+'"')
     return send(fs.readFileSync(file),'application/octet-stream')
    }finally{fs.rmSync(temp,{recursive:true,force:true})}
   }
   if(route==='/reference'){
    const ext=q.get('type')
    check(req.method==='POST'&&req.headers['content-type']==='application/octet-stream'&&['pdf','docx','pptx','glb'].includes(ext))
    const chunks=[];let size=0
    for await(const data of req){size+=data.length;check(size<=20*1024*1024,'单件参考上限 20 MiB');chunks.push(data)}
    const dir=fs.mkdtempSync(path.join(tmpdir(),'genovate-ref-')),file=path.join(dir,'ref.'+ext),out=path.join(dir,'preview')
    try{
     fs.writeFileSync(file,Buffer.concat(chunks))
     await run(process.platform==='win32'?'python':'python3',[path.join(base,'scripts/collect-references.py'),'--out',out,file],{timeout:55000,windowsHide:true})
     const ref=read(path.join(out,'index.json')).references[0]
     return send({items:ref.items.map(({at,excerpt,palette,nodes})=>({at,excerpt,palette,nodes})),notes:ref.notes})
    }catch{return send({error:'未读到参考内容，可改用截图或粘贴摘录。'},'application/json',422)}
    finally{fs.rmSync(dir,{recursive:true,force:true})}
   }
   check(route==='/commit'&&req.method==='POST'&&req.headers['content-type']==='application/json')
   check(!readOnly,'此工作空间为只读')
   let size=0;const chunks=[]
   for await(const chunk of req){size+=chunk.length;check(size<=2*1024*1024,'消息过大');chunks.push(chunk)}
   const msg=JSON.parse(Buffer.concat(chunks))
   const {action,decisionId,expected}=msg
   check(typeof decisionId==='string'&&/^[a-z][\w-]{1,63}$/.test(decisionId))
   const cmd={action,decisionId,expected,by:'user'}
   if(action==='edit'){
    const {role,instance,length,tint,finish}=msg.edit
    check(typeof role==='string'&&typeof instance==='string')
    cmd.edit={role,instance,length,tint,finish}
    cmd.scene=msg.scene
   }else if(action==='prepare'){
    cmd.mode='evolve';cmd.options={scene:msg.scene}
   }else if(action==='choose'){
    check(typeof msg.batch==='string'&&typeof msg.pick==='string')
    Object.assign(cmd,{batch:msg.batch,pick:msg.pick,shown:msg.shown})
   }else if(action==='checkout')cmd.branch=msg.branch
   else if(action==='record')cmd.take=msg.take
   else check(action==='back')
   const old=a.story.decisions.find(x=>x.input.decisionId===decisionId)
   check(old||same(expected,a.expected),'该版本已变化，请同步后再试')
   const file=path.join(root,'.command-'+randomUUID()+'.json')
   try{
    fs.writeFileSync(file,JSON.stringify(cmd))
    const result=await cli(['story','--run',dir,'--request',file])
    if(action==='prepare'){
     const {batch,shown,choices}=result
     return send({batch,shown,expected,choices:choices.map(c=>{
      const {pictures}=read(path.join(dir,'rounds',batch,'nodes',c.id,'preview.json'))
      return {...c,pictures}
     })})
    }
    return send({head:result.head,epoch:result.epoch,replayed:result.replayed})
   }finally{fs.rmSync(file,{force:true})}
  }catch(e){send({error:e.message},'application/json',400)}
 })
 await new Promise((resolve,reject)=>server.once('error',reject).listen(port,host,resolve))
 address=host+':'+server.address().port
 return {url:'http://'+address,server}
}
if(path.resolve(process.argv[1]??'')===fileURLToPath(import.meta.url)){
 const {url}=await studioServer(process.argv[2]??'.genovate-studio',Number(process.argv[3]??0),{readOnly:process.argv.includes('--read-only')})
 console.log(url)
}
