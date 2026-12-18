// Trusted local authoring only. Each successful round is immutable. The queue still only accepts build/evolve.
import fs from 'node:fs'
import path from 'node:path'
import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {read,save} from '../kit/studio.mjs'
const [project,out,quality='showcase',...opts]=process.argv.slice(2)
if(!project||!out||!['standard','showcase'].includes(quality))throw Error('showcase.mjs PROJECT WORK [standard|showcase] [--browser] [--compare]')
const base=path.resolve(out),src=path.resolve(project)
if(base===src||base.startsWith(src+path.sep))throw Error('选择工程外的工作目录')
const file=path.join(base,'progress.json'),cli=fileURLToPath(new URL('./genovate.mjs',import.meta.url))
fs.mkdirSync(base,{recursive:true})
const state=fs.existsSync(file)?read(file):{quality,attempts:[],lastGood:null}
if(state.quality!==quality||state.attempts.length>=4)throw Error('请单独比较档位。初稿之后最多返修三轮。')
const lock=path.join(base,'.active')
const token=fs.openSync(lock,'wx')
const start=Date.now(),max=quality==='standard'?45000:120000
const work=path.join(base,'round-'+(state.attempts.length+1)),product=path.join(work,'product')
const row={source:src,limitMs:max,stages:[]}
state.attempts.push(row)
let active,stop
function abort(reason){stop=reason;active?.kill()}
process.once('SIGINT',()=>abort('cancelled'));process.once('SIGTERM',()=>abort('cancelled'))
const timer=setTimeout(()=>abort('timeout'),Math.min(max,Number(process.env.GENOVATE_DEADLINE_MS)||max))
const check=setInterval(()=>{if(fs.existsSync(path.join(base,'CANCEL')))abort('cancelled')},100)
async function step(name,...args){
 if(stop)throw Error(stop)
 const item={name,startMs:Date.now()-start}
 row.stages.push(item);save(file,state)
 console.error(name)
 let err=''
 const data=await new Promise((resolve,reject)=>{
  active=spawn(process.execPath,[cli,...args],{windowsHide:true,stdio:['ignore','pipe','pipe']})
  let buf=''
  active.stdout.on('data',x=>buf+=x)
  active.stderr.on('data',x=>err=(err+x).slice(-1024))
  active.on('error',reject)
  active.on('close',code=>code===0&&!stop?resolve(buf):reject(Error(stop||err||'子进程未完成')))
 })
 item.ms=Date.now()-start-item.startMs
 return JSON.parse(data)
}
try{
 console.error('本轮预算上限 '+max/1000+' 秒。可用 Ctrl+C 取消，保留最近通过稿。')
 fs.mkdirSync(work)
 if(opts.includes('--compare')){
  save(path.join(work,'options.json'),{quality})
  const run=await step('构型比较','explore','--project',src,'--out',work+'/forms','--request',work+'/options.json')
  row.choices=run.choices
 }
 const r=await step('构建当前稿与局部精修','build','--project',src,'--out',product)
 row.metrics=r.metrics
 const geo=path.join(product,'geometry-report.json')
 if(fs.existsSync(geo)&&read(geo).failures.length)throw Error('网格有缺陷，请先修订')
 await step('运动检查','verify','--dir',product,...opts.includes('--browser')?['--browser']:[])
 if(opts.includes('--browser'))await step('实图审片','review','--dir',product,'--out',work+'/review')
 if(stop)throw Error(stop)
 row.browser=opts.includes('--browser')?'pass':'unverified'
 row.status='pass';state.lastGood=path.relative(base,product)
 console.error('打包完成')
}catch(e){row.status=stop??'fail';row.message=e.message;process.exitCode=1}
finally{
 clearTimeout(timer);clearInterval(check)
 row.ms=Date.now()-start;state.totalMs=state.attempts.reduce((s,x)=>s+x.ms,0)
 save(file,state);fs.closeSync(token);fs.unlinkSync(lock)
 console.log(JSON.stringify({lastGood:state.lastGood,...row}))
}
