import {preview} from '../kit/concept.mjs'
import {studio,load,read,save,allowed} from '../kit/studio.mjs'
import {rhythm} from '../kit/motion.mjs'
import assert from 'node:assert/strict'
import path from 'node:path'
const dir=path.resolve(process.argv[2]),p=await load('examples/vesper-study')
const aligned=(await preview(p,p.genome)).metrics,shifted=(await preview(p,{...p.genome,comb:.57})).metrics
const metric='iou.comb8'
allowed(aligned,[{metric,min:.95}])
assert.throws(()=>allowed(shifted,[{metric,min:.95}]),{code:'LOCK_CONFLICT'})
const osc=rhythm(13,9,{cycles:4})
const phaseSeparation=Math.max(...Array.from({length:90},(_,i)=>Math.abs(osc(0,i/10)-osc(1,i/10))))
assert(phaseSeparation>.1&&osc(0,9)===osc(0,0))
save(dir+'/assembly.json',{seed:58,mutable:['count','lag'],ranges:{count:[6,7]},budget:{proposals:15,proxies:5,motionChecks:3}})
const a=await studio('evolve',{project:'examples/rift',request:dir+'/assembly.json',out:dir+'/assembly'})
const node=read(dir+'/assembly/run.json').nodes.find(n=>n.repairs?.length)
assert(node&&node.repairs[0].after<=node.repairs[0].before)
await studio('choose',{run:dir+'/assembly',id:node.id,out:dir+'/rebound'})
save(dir+'/time.json',{budget:{memoryMiB:1}})
const paused=await studio('evolve',{project:'examples/rift',request:dir+'/time.json',out:dir+'/limited'})
assert.equal(paused.status,'paused')
console.log(JSON.stringify({reference:aligned[metric],changed:shifted[metric],phaseSeparation,count:node.genome.count,retiming:node.repairs,limited:paused.status},null,2))
