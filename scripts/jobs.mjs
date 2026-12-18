// Inside an isolated container only. One batch per tenant, one active child at a time.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {spawn} from 'node:child_process'
import {createHash} from 'node:crypto'
import {budget,precisionCap,checkDeadline,publishDirectory} from '../kit/budget.mjs'
import {readGLB} from '../kit/scene.mjs'
import {sourceKey} from '../kit/artifact.mjs'
const home=fileURLToPath(new URL('../',import.meta.url)),entry=path.join(home,'scripts/genovate.mjs')
const jobs=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),root=path.resolve(process.argv[3])
if(!Array.isArray(jobs)||!jobs.length||jobs.length>32)throw Error('Expected 1–32 jobs')
fs.mkdirSync(root,{recursive:true})
const hash=createHash('sha256')
for(const f of ['package.json','package-lock.json','scripts/genovate.mjs','scripts/jobs.mjs','THIRD_PARTY_NOTICES.md',...fs.readdirSync(path.join(home,'kit'),{recursive:true}).sort().map(f=>'kit/'+f)]){
 const p=path.join(home,f)
 if(fs.statSync(p).isFile())hash.update(f).update(fs.readFileSync(p))
}
const tenant=process.env.GENOVATE_TENANT??createHash('sha256').update(root).digest('hex')
const engine=hash.update(tenant).update(process.env.GENOVATE_DISABLE??'').digest('hex')
const clock=performance.now(),ms=t=>Math.round(performance.now()-t)
const guard=(x,m)=>{if(!x)throw Error(m)}
const scope=fs.realpathSync(process.env.GENOVATE_WORKSPACE??home)
const files=fs.readdirSync(path.join(home,'examples'),{withFileTypes:true}).filter(x=>x.isDirectory()).map(d=>path.join(home,'examples',d.name,'design.mjs')).filter(f=>fs.existsSync(f)).map(f=>fs.readFileSync(f))
function within(dir){
 const file=fs.realpathSync(dir),r=path.relative(scope,file)
 guard(!path.isAbsolute(r)&&r!=='..'&&!r.startsWith('..'+path.sep),'OUTSIDE_WORKSPACE')
 return file
}
function authorized(src){
 const file=path.join(src,'design.mjs')
 sourceKey(src)
 guard(files.some(v=>v.equals(fs.readFileSync(file))),'UNKNOWN_CONSTRUCTOR')
}
function disk(dir){
 let size=0
 for(const file of fs.readdirSync(dir,{recursive:true})){
  const stat=fs.lstatSync(path.join(dir,file))
  guard(!stat.isSymbolicLink(),'EXTERNAL_LINK')
  if(stat.isFile())size+=stat.size
 }
 return size
}
async function execute(args,limit,dir,token,record){
 const deadline=Date.now()+limit
 guard(limit>0,'TIMEOUT')
 guard(!token||!fs.existsSync(token+'.cancel'),'CANCELLED')
 await new Promise((resolve,reject)=>{
 const child=spawn(process.execPath,[...['--max-old-space-size='+({standard:1024,extended:3072,precision:3072}[record.profile])],entry,...args],{env:{...process.env,GENOVATE_ALLOW_SELECTION_UPGRADE:'0',GENOVATE_SELECTION_PROFILE:record.profile,GENOVATE_CANCEL:token+'.cancel',GENOVATE_PRECISION_ALLOWED:record.profile==='precision'?"1":"0",GENOVATE_DEADLINE:String(deadline),GENOVATE_ENGINE:engine,GENOVATE_TENANT:tenant,GENOVATE_CACHE:path.join(root,'.finish')},stdio:['ignore','pipe','pipe'],windowsHide:true,detached:process.platform!=='win32'})
 let error='',reason='',output=''
 child.stdout.on('data',b=>output=(output+b).slice(-2097152))
 child.stderr.on('data',b=>error=(error+b).slice(-800))
 const stop=why=>{
  if(reason)return
  reason=why
  if(process.platform==='win32'){
   const killer=spawn('taskkill',['/pid',String(child.pid),'/T','/F'],{stdio:'ignore',windowsHide:true})
   killer.once('error',()=>child.kill());killer.once('exit',code=>{if(code)child.kill()})
  }else try{process.kill(-child.pid,'SIGKILL')}catch{child.kill()}
 }
 const timer=setTimeout(()=>stop('TIMEOUT'),limit)
 const watch=setInterval(()=>{
  try{
   if(token&&fs.existsSync(token+'.cancel'))return stop('CANCELLED')
   const size=disk(dir)
   record.peakTempBytes=Math.max(size,record.peakTempBytes??0)
   if(size>(record.profile==='standard'?512:2048)*1048576)stop('DISK_LIMIT')
  }catch(e){if(e.code!=='ENOENT')stop(e.message)}
 },350)
 const clean=()=>{clearTimeout(timer);clearInterval(watch)}
 child.once('error',e=>{clean();reject(e)})
 child.once('close',code=>{clean()
 if(token&&fs.existsSync(token+'.cancel'))reason='CANCELLED'
 else if(Date.now()>=deadline)reason='TIMEOUT'
 try{record.metrics=JSON.parse(output.trim().split('\n').at(-1)).metrics}catch{}code===0&&!reason?resolve():reject(Error(reason||error||'Child failed'))})
 })
}
for(const {id,project,action='build',request,profile='standard',timeoutMs,donor} of jobs){
 const t=performance.now(),record={id,action,profile,waitMs:ms(clock)}
 let tmp
 try{
 guard(typeof id==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(id)&&['build','evolve','breed'].includes(action)&&['standard','extended','precision'].includes(profile),'Invalid job')
 const src=within(project),dest=path.join(root,id)
 authorized(src)
 const aid=profile==='precision'
 const permit=process.env.GENOVATE_PRECISION
 guard(!aid||action==='build'&&permit,'PRECISION_NOT_AUTHORIZED')
 const grant=aid?budget(permit,JSON.parse(fs.readFileSync(path.join(src,'brief.json'))).id):null
 if(grant?.scope){
  const brief=JSON.parse(fs.readFileSync(path.join(src,'brief.json')))
  const {revision,project,jobIds}=grant.scope
  guard(project===brief.id&&[brief.revision,brief.parentRevision].includes(revision)&&jobIds?.includes(id),'SCOPE_MISMATCH')
 }
 const b=action==='breed'?within(donor):null
 if(b){
  const asset=within(path.join(b,'model.glb'))
  guard(fs.statSync(asset).size<=128*1024*1024&&!fs.lstatSync(asset).isSymbolicLink(),'DONOR_SIZE')
  sourceKey(within(path.join(b,'source')))
  await readGLB(fs.readFileSync(asset))
 }
 const key=()=>createHash('sha256').update(JSON.stringify([engine,action,profile,sourceKey(src),request??null,b&&sourceKey(path.join(b,'source'))])).update(b?fs.readFileSync(path.join(b,'model.glb')):'').digest('hex')
 const digest=key(),max=aid?precisionCap:profile==='extended'?120000:action==='build'?45000:15000
 guard(timeoutMs==null||Number.isSafeInteger(timeoutMs)&&timeoutMs>0,'Invalid timeout')
 const remaining=()=>Math.min(Math.min(max,timeoutMs??max)-ms(t),grant?.remaining(1000,{producing:true})??Infinity,checkDeadline())
 const run=(args,dir)=>execute(args,remaining(),dir,grant?.file??path.join(root,id),record)
 if(grant){record.deadline=grant.deadline;grant.progress('精修局部',id)}
 if(fs.existsSync(dest)){
  guard(fs.readFileSync(path.join(dest,'digest'),'utf8')===digest,'STALE_JOB')
  if(action==='build')await run(['verify','--dir',path.join(dest,'result')],dest)
  else guard(fs.existsSync(path.join(dest,'result/run.json')),'Missing session')
  record.replay=true
 }else{
  tmp=fs.mkdtempSync(path.join(root,'.stage-'))
  const local=path.join(tmp,'input')
  fs.mkdirSync(local)
  for(const f of ['brief.json','design.mjs','parts'])if(fs.existsSync(path.join(src,f)))fs.cpSync(path.join(src,f),path.join(local,f),{recursive:true})
  authorized(local)
  const args=[action,'--project',local,'--out',path.join(tmp,'result')]
  if(b){
   const data=path.join(tmp,'donor')
   fs.mkdirSync(path.join(data,'source'),{recursive:true})
   for(const f of ['model.glb','source/brief.json','source/parts'])fs.cpSync(path.join(b,f),path.join(data,f),{recursive:true})
   const file=path.join(tmp,'request.json');fs.writeFileSync(file,JSON.stringify(request??{}))
   args.push('--b',data,'--request',file)
  }
  if(action==='evolve'){
    const file=path.join(tmp,'request.json')
    fs.writeFileSync(file,JSON.stringify({...request,budget:{...request?.budget,profile}}))
    args.push('--interactive','--request',file)
  }
  await run(args,tmp)
  record.peakTempBytes=Math.max(disk(tmp),record.peakTempBytes??0)
  guard(record.peakTempBytes<=(profile==='standard'?512:2048)*1048576,'DISK_LIMIT')
  fs.rmSync(local,{recursive:true,force:true})
  if(b)fs.rmSync(path.join(tmp,'donor'),{recursive:true,force:true})
  if(grant)grant.progress('检查动作',id)
  guard(key()===digest,'STALE_JOB')
  fs.writeFileSync(path.join(tmp,'digest'),digest)
  publishDirectory(tmp,dest,()=>guard(remaining()>0,'TIMEOUT'));tmp=null
 }
 record.status='passed';record.path=path.join(dest,'result')
 }catch(e){record.status='failed';record.error=e.message;process.exitCode=1}
 finally{if(tmp)fs.rmSync(tmp,{recursive:true,force:true})}
 console.log(JSON.stringify({...record,ms:ms(t),peak:fs.existsSync('/sys/fs/cgroup/memory.peak')?Number(fs.readFileSync('/sys/fs/cgroup/memory.peak')):null}))
}
