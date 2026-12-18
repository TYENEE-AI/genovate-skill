import * as T from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {occlusion} from '../kit/bake/occlusion.mjs'
import {project} from '../kit/bake/project.mjs'
import {group} from '../kit/bake/groups.mjs'
import {atlas,raster} from '../kit/bake/atlas.mjs'
import assert from 'node:assert/strict'
import {PNG} from 'pngjs'
const V=T.Vector3,plane=new T.PlaneGeometry(2,2,12,12)
const bvh=g=>new MeshBVH(g,{indirect:true}),plate=bvh(plane),wall=x=>bvh(new T.BoxGeometry(.1,2,.5).translate(x,0,.25)),lid=bvh(new T.BoxGeometry(2,2,.1).translate(0,0,.1))
const cases={open:[plate],groove:[plate,wall(.17),wall(-.17)],corner:[plate,wall(.1)],curved:[bvh(new T.SphereGeometry(.5,48,24).translate(0,0,-.5))],shield:[plate,lid]}
const ao={}
for(const [key,trees] of Object.entries(cases)){
 const errors=[],values=[]
 for(let i=0;i<48;i++){
  const p=new V(0,(i-24)*.01,0),n=new V(0,0,1),value=k=>occlusion(trees,p,n,.48,k,i*.333).ao
  const actual=value(32),reference=value(256)
  errors.push(Math.abs(actual-reference));values.push(actual)
 }
 const mean=a=>a.reduce((x,y)=>x+y,0)/a.length
 ao[key]={mean:mean(values),mae:mean(errors)}
 assert(ao[key].mae<=.04,key)
}
assert(ao.open.mean>.999&&ao.groove.mean<ao.open.mean&&ao.shield.mean<ao.open.mean)
const ctx={parts:new Map([['tile',new T.Mesh(plane)]]),partSeed:()=>13}
const spec={id:'test',low:'tile',owner:'holder',uv:{mode:'auto',size:64,paddingPx:3},cage:{front:.04,back:.015},sources:[{id:'base',recipe:'copyLow',materialId:'chalk',material:{color:[.1,.2,.3]}},{id:'lines',recipe:'facetRibs',height:.003,count:4,steps:6,materialId:'ink',material:{color:[.8,.2,.1]}}],criticalMasks:['lines']}
const l=await atlas(plane,spec.uv),grp=group(ctx,spec),run=g=>project(g,grp,l,1,{seed:13})
const a=run(spec),b=run(spec)
assert.deepEqual(a.images,b.images)
const {data}=PNG.sync.read(a.identity),base=PNG.sync.read(a.images[0]).data
for(let i=0;i<4096;i++){
 const ridge=Math.max(0,Math.cos(8*Math.PI*((i%64)+.5)/64))**2>=.08
 assert.equal(data[i*4],ridge?2:1)
 assert.equal(data[i*4+1],ridge?2:1)
 assert.equal(base[i*4],ridge?204:26)
}
const bad=run({...spec,allowedMaterials:['chalk']}).report
assert(bad.coverageRaw===1&&bad.wrongMaterial>0&&bad.status==='failed')
const decal={center:[0,0,0],normal:[0,0,1],up:[0,1,0],width:1,height:1,color:[1,0,0],depth:.04}
assert.notDeepEqual(run({...spec,decals:[decal]}).images[0],a.images[0])
assert.deepEqual(run({...spec,decals:[{...decal,normal:[0,0,-1]}]}).images[0],a.images[0])
console.log(JSON.stringify({ao,identity:4096,repeat:true,wrongMaterial:bad.wrongMaterial,coverage:bad.coverageRaw,status:bad.status}))

const visited=new Uint8Array(256*256),tiles=[]
const rr=raster({coords:[[0,0],[1,0],[1,1],[1,1],[0,1],[0,0]],islands:[1,1]},256,i=>{visited[i]++},t=>tiles.push(t))
assert.equal(rr.samples,65536)
assert.deepEqual(tiles,[0,1,2,3]);assert(visited.every(n=>n===1))
