import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
const file=f=>fs.readFileSync(f,'utf8').trim()
// WSL and some hosts have no cgroup v2 metrics at the root. Keep absent data explicit.
const metric=name=>{
 try{return file('/sys/fs/cgroup/'+name)}
 catch(e){if(['ENOENT','EACCES'].includes(e.code))return null;throw e}
}
const dir=fs.mkdtempSync('/tmp/studio-')
function run(...args){
 const before=performance.now()
 const result=JSON.parse(execFileSync(process.execPath,['scripts/genovate.mjs',...args],{encoding:'utf8',timeout:70000,maxBuffer:2e6}))
 const peak=metric('memory.peak')
 console.log(JSON.stringify({cmd:args[0],status:result.status,ms:Math.round(performance.now()-before),peakBytes:peak===null?null:Number(peak),...result.metrics,options:result.choices?.length}))
 return result
}
console.log(JSON.stringify({node:process.version,uid:process.getuid(),ram:metric('memory.max'),cpu:metric('cpu.max'),devices:fs.readdirSync('/dev').filter(x=>x==='dri'||x.includes('nvidia'))}))
run('concept','--project','examples/rift','--out',dir+'/c')
run('choose','--run',dir+'/c','--id','C1','--out',dir+'/p')
const e=run('evolve','--project',dir+'/p','--request','examples/rift/parts/evolve.json','--out',dir+'/e')
run('choose','--run',dir+'/e','--id',e.choices.at(-1).id,'--out',dir+'/p2')
run('build','--project','examples/brine-iii','--out',dir+'/donor')
run('breed','--a',dir+'/p2','--b',dir+'/donor','--request','examples/rift/parts/breed.json','--out',dir+'/b')
run('choose','--run',dir+'/b','--id','B1','--out',dir+'/p3')
run('build','--project',dir+'/p3','--out',dir+'/final')
run('verify','--dir',dir+'/final')
fs.cpSync('examples/vault-iii',dir+'/vault',{recursive:true})
const g=dir+'/vault/parts/genome.json'
fs.writeFileSync(g,JSON.stringify({...JSON.parse(file(g)),detail:1,side:1}))
run('build','--project',dir+'/vault','--out',dir+'/side')
run('verify','--dir',dir+'/side')
