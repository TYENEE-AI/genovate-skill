import path from 'node:path'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {save,read,studio} from '../kit/studio.mjs'
import {session,exportNode} from '../kit/session.mjs'
import {readGLB} from '../kit/scene.mjs'
import fs from 'node:fs'
const dir=path.resolve(process.argv[2]),a='examples/rift'
fs.mkdirSync(dir,{recursive:true})
const run=dir+'/run',request=dir+'/change.json'
const donor=dir+'/brine'
fs.cpSync('examples/brine-iii',donor,{recursive:true})
const gene=donor+'/parts/genome.json'
save(gene,{...read(gene),power:1.42})
// Breed reads an exported donor and never executes the donor's design script.
const product=dir+'/donor'
execFileSync(process.execPath,['scripts/genovate.mjs','build','--project',donor,'--out',product],{stdio:['ignore','ignore','pipe']})
const b=await studio('breed',{a,b:product,request:a+'/parts/breed.json',out:dir+'/breed'})
const base=(await studio('choose',{run:dir+'/breed',id:b.choices.find(x=>x.id.startsWith('B')).id,out:dir+'/five'})).project
const old=read(base+'/parts/genome.json')
assert.equal(old.starts.length,5)
save(request,{unlock:['count'],mutable:['count','lag'],ranges:{count:[7,7]},seed:58})
const first=await session({project:base,request,out:run})
assert(first.choices.length>0,JSON.stringify(first.stats))
const id=first.choices[0].id
const seven=read(run+'/nodes/'+id+'/genome.json')
assert.equal(seven.starts.length,7)
assert(Math.abs(seven.starts.at(-1)-old.starts.at(-1))<1e-6)
const pick=dir+'/pick.json'
save(pick,{...first.feedback,selected:[id],vary:['lag'],lock:['count']})
const second=await session({run,feedback:pick})
assert(second.choices.length>0,JSON.stringify(second.stats))
const final=second.choices.at(-1).id
const after=read(run+'/nodes/'+final+'/genome.json')
assert.notEqual(after.lag,seven.lag)
assert.deepEqual(seven.returns,after.returns)
const build=async(id,name)=>{
 const {project}=exportNode({run,id,out:dir+'/'+name})
 const out=dir+'/'+name+'-out'
 const cli=(...args)=>JSON.parse(execFileSync(process.execPath,['scripts/genovate.mjs',...args],{encoding:'utf8',maxBuffer:1e7}))
 assert.equal(cli('build','--project',project,'--out',out).status,'passed')
 assert.equal(cli('verify','--dir',out).status,'passed')
 const proof=read(out+'/lineage.json').eventProof
 assert(proof.exportError<=.035)
 const clip=(await readGLB(fs.readFileSync(out+'/model.glb'))).animations[0]
 return {proof,values:clip.tracks.filter(t=>/^valve\d+\.quaternion$/.test(t.name)).map(t=>Array.from(t.values.slice(4*t.times.findIndex(x=>x>=5.3))))}
}
const one=await build(id,'seven'),two=await build(final,'slower')
assert(Math.abs(one.proof.target[3]-.5)>.07)
assert.equal(one.values.length,7);assert.deepEqual(one.values,two.values)
console.log(JSON.stringify({old:old.starts,seven:seven.starts,after:after.starts,first:one.proof,second:two.proof,identicalRecovery:true}))
