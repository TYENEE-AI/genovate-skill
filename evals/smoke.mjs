// One good build and small fault injections. No browser, hashes or expensive regression suite.
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'
import assert from 'node:assert/strict'
const home=fileURLToPath(new URL('../',import.meta.url))
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'genovate-测试 '))
const project=path.join(dir,'project'), out=path.join(dir,'first')
function run(args,code){
 const r=spawnSync(process.execPath,[path.join(home,'scripts/genovate.mjs'),...args,'--json'],{encoding:'utf8',cwd:dir,timeout:20000})
 if(r.error)throw r.error
 const data=JSON.parse(r.status?r.stderr:r.stdout)
 if(code){assert.notEqual(r.status,0);assert.equal(data.code,code)}
 else assert.equal(data.status,'passed',r.stderr)
 return data
}
try{
 fs.cpSync(path.join(home,'examples/shy-cloud'),project,{recursive:true})
 const design=path.join(project,'design.mjs'),source=fs.readFileSync(design,'utf8')
 const build=['build','--project',project,'--out',out]
 for(const [from,to,code] of [
   ["focusId:'face'","focusId:'absent'",'PIVOT_MISSING'],
   ['startSec:.96','startSec:88','ACTION_INVALID'],
   ['const fold=u=>','const fold=u=>0 //','MOTION_STATIC']
 ]){
  assert(source.includes(from))
  fs.writeFileSync(design,source.replace(from,to))
  run(build,code);assert(!fs.existsSync(out))
 }
 fs.writeFileSync(design,source)
 run(build);run(build,'VERSION_EXISTS')
 const verify=['verify','--dir',out]
 run(verify)
 fs.writeFileSync(path.join(out,'index.html'),'<html></html>')
 run(verify,'DOWNLOAD_MISMATCH')
 console.log('OK • focus, trigger, static motion, recovery, version, round trip, download')
}finally{fs.rmSync(dir,{recursive:true,force:true})}
