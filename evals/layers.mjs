import assert from 'node:assert/strict'
import {score,sail} from '../kit/layers.mjs'
import {habitat} from '../kit/habitat.mjs'
import {reference} from '../kit/views.mjs'
import fs from 'node:fs'
const s=score(6,[[0,0],[1,0],[2,1],[3,1],[4,0],[6,0]])
const later=s.layer({delay:.36,inertia:.5,damping:.44}),negative=s.layer({gain:0,counter:later})
const pre=s.layer({anticipation:.4,lead:.45})
assert(pre(.9)<0&&later(1.6)<s.main(1.6))
const a=Array.from({length:361},(_,i)=>later(i/60))
assert(Math.max(...a)>1.05&&Math.abs(a[0]-a.at(-1))<1e-10)
assert(a.every((x,i)=>Math.abs(x+negative(i/60))<1e-8))
assert.throws(()=>score(4,[[0,0],[4,1]]))
const {point}=sail({left:v=>[0,v,0],right:v=>[1,v,0],bow:()=>.2,twist:()=>.4})
assert(Math.abs(point(1,.4)[2])<1e-7&&point(.5,.4)[2]>.15)
const r=reference('examples/vesper')
assert(r.details.comb8.profile(.5)[0]<0&&r.details.comb8.profile(.5)[1]>0)
const spec=JSON.parse(fs.readFileSync('examples/brine/brief.json')).design.habitat
const hot=habitat(spec).values
spec.inputs.front=.12
assert(hot.span<habitat(spec).values.span&&hot.lag>habitat(spec).values.lag)
spec.inputs.front=-1;assert.throws(()=>habitat(spec))
console.log('PASS anticipation, lag, inertia, loop, counter, sail rails, local reference, environmental mapping')
