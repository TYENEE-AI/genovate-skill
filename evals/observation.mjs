import assert from 'node:assert/strict'
import {load} from '../kit/studio.mjs'
import {preview,distance} from '../kit/concept.mjs'
const vault=await load('examples/vault-iii')
for(const [key,clip,a,b] of [['stride','Walk',.42,.64],['sway','Sidestep',.075,.27]]){
 const g={...vault.genome,side:1}
 const shots=await Promise.all([a,b].map(x=>preview(vault,{...g,[key]:x},{full:true,traits:[key]})))
 assert.equal(shots[0].metrics.clip,clip)
 const {compare}=await import('../kit/observe.mjs')
 const repeat=await preview(vault,{...g,[key]:a},{full:true,traits:[key]})
 assert.equal(compare(shots[0],repeat,vault.config.span).score,0)
 const proxy=await preview(vault,{...g,[key]:a},{traits:[key]})
 assert.throws(()=>compare(shots[0],proxy,vault.config.span),{code:'OBSERVATION_MISMATCH'})
 const d=distance(shots[0].masks,shots[1].masks)
 assert(d>.02)
 console.log(clip,d)
}
