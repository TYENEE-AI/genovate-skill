import {studio,read,save} from '../kit/studio.mjs'
import assert from 'node:assert/strict'
import path from 'node:path'
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
const products=new Map()
const root=path.resolve(process.argv[2]),a='examples/rift',b='examples/brine-iii'
fs.mkdirSync(root,{recursive:true})
const snapshots=[a,b].map(p=>read(p+'/parts/genome.json'))
const run=(name,request,donor=b,recipient=a)=>{
 const file=root+'/'+name+'.json'
 save(file,request)
 if(!products.has(donor)){
  const product=path.join(root,'trusted-'+products.size)
  execFileSync(process.execPath,['scripts/genovate.mjs','build','--project',donor,'--out',product],{stdio:['ignore','ignore','pipe']})
  products.set(donor,product)
 }
 return studio('breed',{a:recipient,b:products.get(donor),out:root+'/'+name,request:file})
}
const test=async(name,r,code,donor=b,recipient=a)=>assert.rejects(run(name,r,donor,recipient),{code})
const task=read(a+'/parts/breed.json')
await run('relay',task)
const choose=(name,id='B1')=>studio('choose',{run:root+'/'+name,id,out:root+'/'+name+'-project'})
await choose('relay')
const result=read(root+'/relay-project/parts/lineage.json')
assert(result.proof.after<result.proof.before&&result.parents.length===2)
await test('locked',{...task,preserve:['starts']},'LOCK_CONFLICT')
await test('wrong',{transfer:[{from:'fringe'}]},'PORT_MISMATCH','examples/vault-iii')
await test('same',{transfer:[{from:'curl'}]},'NO_VARIATION',a)
await test('no-repair',{transfer:[{from:'fringe'}],repairLimit:0},'REPAIR_LIMIT')
await run('transplant',{transfer:[{from:'fringe'}],preserve:['count','lag']})
await choose('transplant')
const graft=read(root+'/transplant-project/parts/genome.json').fringe
assert.equal(graft.bladeCount,4);assert.equal(graft.length,.19)
const modified=root+'/sibling'
fs.cpSync(a,modified,{recursive:true})
save(modified+'/parts/genome.json',{...snapshots[0],curl:.4,scale:1.35,pattern:2})
const brief=read(modified+'/brief.json')
save(modified+'/brief.json',{...brief,id:'rift-sibling'})
await run('siblings',{transfer:[{from:'curl'}],amounts:[.25,.7,1]},modified)
await choose('siblings','B2')
assert(Math.abs(read(root+'/siblings-project/parts/genome.json').curl-.28)<1e-8)
await run('texture',{transfer:[{from:'surface'}]},modified)
await choose('texture')
assert.equal(read(root+'/texture-project/parts/lineage.json').proof.swatchChanged,true)
assert.deepEqual([a,b].map(p=>read(p+'/parts/genome.json')),snapshots)
const summary={parentsUnchanged:true,phase:result.proof,graft,swatch:true,mix:.7,refusals:['locked','wrong','same','no-repair']}
save(root+'/observed.json',summary)
console.log('passed',summary.phase.before,summary.phase.after,graft)
