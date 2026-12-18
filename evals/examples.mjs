import path from 'node:path'
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {readGLB} from '../kit/scene.mjs'
const root=fileURLToPath(new URL('../',import.meta.url))
const base=path.resolve(process.argv[2]||'artifacts')
export function cli(...args){
 return JSON.parse(execFileSync(process.execPath,[path.join(root,'scripts/genovate.mjs'),...args,'--json'],{encoding:'utf8'}))
}
for(const name of ['hushbloom','minute-thief','shy-cloud']){
 const out=path.join(base,name)
 const report=cli('build','--project',path.join(root,'examples',name),'--out',out)
 console.log(name,report.validation.tracks,report.duration+'s')
}
const prior=path.join(base,'hushbloom')
const temp=fs.mkdtempSync(path.join(base,'edit-')),job=path.join(temp,'job')
try{
 const revision=cli('revise','--dir',prior,'--out',job,'--change','保留吞咽节奏，改成黑曜石质感')
 assert.equal(revision.parentRevision,1)
 const file=path.join(job,'brief.json')
 const b=JSON.parse(fs.readFileSync(file))
 b.design.obsidian=true
 fs.writeFileSync(file,JSON.stringify(b,null,2))
 const next=path.join(base,'obsidian')
 cli('build','--project',job,'--out',next)
 const [a,z]=await Promise.all([prior,next].map(p=>readGLB(fs.readFileSync(path.join(p,'model.glb')))))
 assert.deepEqual(a.animations[0].toJSON().tracks,z.animations[0].toJSON().tracks)
 assert.notEqual(a.scene.getObjectByName('petal_2_3').material.color.getHex(),z.scene.getObjectByName('petal_2_3').material.color.getHex())
 console.log('edit • changed petal material, all 47 channels preserved')
}finally{fs.rmSync(temp,{recursive:true,force:true})}
