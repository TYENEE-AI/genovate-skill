// 3 paired trials, fresh CLI for each profile. Run in an offline Linux container.
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const cli=(...args)=>JSON.parse(execFileSync(process.execPath,['scripts/genovate.mjs',...args,'--json'],{timeout:30000,encoding:'utf8'}))
const read=p=>fs.existsSync(p)?fs.readFileSync(p,'utf8').trim():null
const out=fs.mkdtempSync('/tmp/m5-')
const uid=process.getuid(),devices=fs.readdirSync('/dev').filter(s=>s.includes('nvidia')||s==='dri')
assert(process.platform==='linux'&&uid>0&&!devices.length)
console.log(JSON.stringify({config:cli('doctor'),uid,devices,cpu:read('/sys/fs/cgroup/cpu.max'),ram:read('/sys/fs/cgroup/memory.max')}))
const selection=process.argv.slice(2)
for(const name of selection.length?selection:['moon-moth','dawn-casket','dusk-roller']){
  const project=out+'/'+name,file=project+'/brief.json'
  fs.cpSync('examples/'+name,project,{recursive:true})
  const b=JSON.parse(read(file))
  for(const profile of ['standard','textured']){
    b.delivery.profile=profile;fs.writeFileSync(file,JSON.stringify(b))
    const dir=project+'-'+profile
    const start=performance.now(),a=cli('build','--project',project,'--out',dir)
    const totalMs=Math.round(performance.now()-start)
    const v=cli('verify','--dir',dir)
    assert(v.status==='passed'&&v.motion==='passed'&&(profile==='standard'?v.textureMaps.length===0:v.textureMaps.length>0))
    console.log(JSON.stringify({name,profile,totalMs,...a.metrics,verify:v.status,tracks:v.tracks,morphs:v.morphs,cgroupPeakBytes:read('/sys/fs/cgroup/memory.peak')}))
  }
}
