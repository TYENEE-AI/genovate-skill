import assert from 'node:assert/strict'
import {context} from '../kit/scene.mjs'
import {readContracts,salt} from '../kit/contracts.mjs'
import {flags} from '../kit/features.mjs'
import {read,save} from '../kit/studio.mjs'
import fs from 'node:fs'
fs.mkdirSync(".work",{recursive:true})
const project=fs.mkdtempSync('.work/contract93-')
const ctx=context({seed:887,behavior:{durationSec:1}})
ctx.add(ctx.root,'rim')
ctx.mesh(ctx.parts.get('rim'),'band',new ctx.T.BoxGeometry(),ctx.mat(0xabcdef))
const p={parts:['rim','core'].map(node=>({id:node,node,anchors:{top:[0,1,0]}}))}
const intent={schema:'genovate.intent/1',signature:'浮环',features:[{id:'hold',part:'rim',test:'geometry'}],mustKeep:['hold']}
const finishSpec={schema:'genovate.finish/1',groups:[{id:'ring',owner:'rim',low:'band',sources:[{id:'base',recipe:'copyLow',materialId:'stone'}],uv:{mode:'charts',size:256,paddingPx:5},cage:{unit:'localSpan',front:.03,back:.03},required:true,outputs:['baseColor','normal','orm']}]}
const inspection={schema:'genovate.inspection/1',mode:'assembly',groups:[{id:'a',parts:['core'],fixed:true},{id:'b',parts:['rim'],after:['a'],axis:[1,0,0]}],goal:{part:'core',anchor:'top'}}
const build=(f=()=>{})=>{const v=structuredClone({intent,finishSpec,inspection});f(v);return readContracts(project,v,ctx,p)}
assert.equal(build().finish.groups[0].owner,'rim')
let n=0
for(const f of [v=>v.intent.mustKeep.push('gone'),v=>v.intent.schema='genovate.intent/2',v=>v.inspection.groups[0].after=['b'],v=>v.inspection.groups[1].parts=['core'],v=>v.inspection.goal.anchor='tip',v=>v.inspection.groups[1].axis=[0,0,0],v=>v.finishSpec.groups[0].sources[0].recipe='exec',v=>v.finishSpec.groups[0].uv.size=999,v=>v.finishSpec.groups[0].low='other',v=>v.intent.features.push(v.intent.features[0])]){
 assert.throws(()=>build(f),e=>['FORM_INVALID','INSPECT_CONFLICT'].includes(e.code));n++
}
assert.equal(salt(77,'x'),salt(77,'x'))
assert.notEqual(salt(77,'x'),salt(77,'y'))
save(project+'/parts/intent.json',intent)
assert.equal(build().intent.signature,'浮环')
assert.throws(()=>build(v=>v.intent.signature='different'),{code:'DECLARATION_CONFLICT'})
process.env.GENOVATE_DISABLE='finish93'
assert.throws(()=>build(),{code:'FEATURE_DISABLED'})
delete process.env.GENOVATE_DISABLE
assert.equal(flags().finish93,true)
console.log('contracts passed, rejected',n,'malformed cases + declaration mismatch + disabled')
