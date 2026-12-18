// Focused run: checkpoint vs continuous, three choices, lock failure, return to ancestor.
import {studio,read,save} from '../kit/studio.mjs'
import {resume} from '../kit/evolve.mjs'
import path from 'node:path'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const dir=path.resolve(process.argv[2]),project=path.resolve('examples/rift'),request=project+'/parts/evolve.json'
fs.mkdirSync(dir,{recursive:true})
const run=(name,params={})=>studio('evolve',{project,request,out:dir+'/'+name,...params})
const pick=(name,dest,id)=>studio('choose',{run:dir+'/'+name,out:dir+'/'+dest,id})
const snapshot=name=>read(dir+'/'+name+'/run.json').nodes.map(x=>[x.id,x.genome,x.cell,x.metrics.relayTimes])
assert.equal((await run('partial',{limit:'3'})).completed,3)
await resume({run:dir+'/partial'});await run('whole')
assert.deepEqual(snapshot('whole'),snapshot('partial'))
let name='whole'
for(let j=1;j<=3;j++){
 const choices=snapshot(name)
 assert(choices.every(x=>x[1].count===5&&x[1].width===1&&x[1].tilt===0))
 const next=await pick(name,'p'+j,choices.at(-1)[0])
 if(j<3){name='round'+(j+1);await run(name,{project:next.project})}
}
await pick('whole','return','parent')
assert.deepEqual(read(dir+'/return/parts/genome.json'),read(project+'/parts/genome.json'))
await pick('whole','branch',snapshot('whole')[1][0])
assert.notDeepEqual(read(dir+'/branch/parts/genome.json'),read(dir+'/p1/parts/genome.json'))
save(dir+'/conflict.json',{mutable:['count'],locks:[{path:'count',value:5}]})
await assert.rejects(run('conflict',{request:dir+'/conflict.json'}),{code:'LOCK_CONFLICT'})
const results={resume:true,rounds:3,back:true,split:true,lockConflict:true,measures:read(dir+'/whole/archive.json').summary}
save(dir+'/selection.json',results);console.log(results)
