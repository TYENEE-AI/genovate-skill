import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import {session,exportNode} from '../kit/session.mjs'
import {read,save} from '../kit/studio.mjs'
import {retime} from '../kit/inherit.mjs'
import {compare} from '../kit/observe.mjs'
const dir=path.resolve(process.argv[2]),run=dir+'/main',feedback=dir+'/pick.json'
fs.mkdirSync(dir,{recursive:true})
const state=()=>read(run+'/run.json')
// Fresh CLI requests must resume from disk without inheriting a previous job's RSS.
function newJob(options){
 const flags=Object.entries(options).flatMap(([key,value])=>['--'+key,value])
 return JSON.parse(execFileSync(process.execPath,['scripts/genovate.mjs','evolve','--interactive',...flags,'--json'],{encoding:'utf8'}))
}
const start={project:'examples/rift',request:'examples/rift/parts/evolve.json',out:run}
const send=d=>{save(feedback,d);return session({run,feedback})}
const pick=(r,...indices)=>({...r.feedback,selected:indices.map(i=>r.choices[i].id)})
const a=await session(start),one=pick(a,1)
assert.equal(a.choices.length,3)
assert.equal(a.stats.full<=6&&a.stats.proxies<=12,true)
assert.throws(()=>compare({metrics:{fidelity:'full'}},{metrics:{fidelity:'proxy'}},7),{code:'OBSERVATION_MISMATCH'})
await assert.rejects(send({...one,selected:['../../test']}),{code:'CHOICE_INVALID'})
await assert.rejects(send({...one,vary:['count']}),{code:'LOCK_CONFLICT'})
await assert.rejects(send({...one,command:'bad'}),{code:'CHOICE_INVALID'})
const b=await send({...one,lock:['width'],vary:['curl']})
assert.equal(b.current,'R2')
const before=state()
assert(before.nodes.slice(1+a.choices.length).every(x=>x.parents[0]===one.selected[0]&&x.genome.width===1&&x.minDistance>=1))
assert((await send({...one,lock:['width'],vary:['curl']})).replayed)
assert.deepEqual(state(),before)
await assert.rejects(send(one),{code:'DECISION_CONFLICT'})
await assert.rejects(send({...one,decisionId:'stale'}),{code:'STALE_CHOICE'})
const pair=pick(b,0,1)
save(run+'/pending.json',pair)
const c=newJob({run})
assert.deepEqual(c.parents,pair.selected)
assert.equal(new Set(state().nodes.filter(x=>x.round===c.current).map(x=>x.parents[0])).size,2)
fs.writeFileSync(run+'/decisions.jsonl','')
fs.unlinkSync(run+'/index.html')
assert.equal((await session({run})).current,c.current)
assert(fs.existsSync(run+'/index.html')&&fs.readFileSync(run+'/decisions.jsonl','utf8').trim().split('\n').length===2)
const back=await send({...c.feedback,action:'back'})
assert.equal(back.current,b.current)
const d=await send({...back.feedback,action:'reroll'})
assert.notEqual(d.feedback.branch,b.feedback.branch)
assert.equal(d.feedback.generation,b.feedback.generation)
assert.equal(d.feedback.batch,1)
assert.deepEqual(d.parents,b.parents)
const done=await send({...d.feedback,action:'finish',selected:[d.parents[0]]})
assert.equal(done.status,'finished')
const project=exportNode({run,out:dir+'/selected'}).project
assert.deepEqual(read(project+'/parts/genome.json'),before.nodes[2].genome)
assert(read(project+'/parts/lineage.json').preserve.includes('width'))
assert.equal((await session({run})).selected,one.selected[0])
const forked=dir+'/fork'
save(feedback,{...pick(a,0),decisionId:'fork-old'})
const fork=newJob({run,feedback,out:forked})
assert.notEqual(fork.runId,a.runId)
assert.deepEqual(fork.parents,[a.choices[0].id])
assert.equal(state().status,'finished')
assert.equal(state().selected,one.selected[0])
const replay=newJob({...start,out:dir+'/repeat'})
assert.deepEqual(replay.choices,a.choices)
assert.deepEqual(read(dir+'/repeat/run.json').nodes.map(x=>x.genome),before.nodes.slice(0,1+a.choices.length).map(x=>x.genome))
assert.deepEqual(retime([0,0,0],5,3),[0,0,0,0,0])
assert.throws(()=>retime([1,0],3,1),{code:'LOCK_CONFLICT'})
const blocked=dir+'/none.json'
save(blocked,{mutable:['curl'],ranges:{curl:[0,0]}})
const no=newJob({project:'examples/rift',request:blocked,out:dir+'/empty'})
assert.equal(no.status,'blocked')
assert.notEqual(no.stats.reason,'BUDGET_REACHED')
console.log(JSON.stringify({state:done.status,counts:[a,b,c,d].map(x=>x.stats.shown),replay:true,dual:true,branch:d.feedback.branch,locks:true,empty:no.status,chosen:done.selected}))
