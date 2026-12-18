// 计划加入 evals/bake-identity93.mjs 的最小接口回归
import * as T from 'three'
import * as M from 'three/addons/libs/mikktspace.module.js'
import { computeMikkTSpaceTangents } from 'three/addons/utils/BufferGeometryUtils.js'
import { MeshBVH } from 'three-mesh-bvh'
import assert from 'node:assert/strict'
await M.ready
const g = new T.PlaneGeometry(2, 2, 8, 8)
const idx = Array.from(g.index.array)
const bvh = new MeshBVH(g, { indirect: true, maxLeafTris: 2 })
const pos = i => new T.Vector3().fromBufferAttribute(g.attributes.position, idx[i])
for (let i = 0; i < idx.length; i += 3) {
  const c = pos(i).add(pos(i + 1)).add(pos(i + 2)).divideScalar(3)
  c.z = 1
  const hit = bvh.raycastFirst(new T.Ray(c, new T.Vector3(0, 0, -1)))
  assert.equal(hit?.faceIndex, i / 3)
}
assert.deepEqual(Array.from(g.index.array), idx)
const tmp = computeMikkTSpaceTangents(g.clone(), M, true)
assert.equal(tmp.index, null)
assert.equal(tmp.attributes.position.count, 384)
assert(tmp.attributes.tangent.array.every(Number.isFinite))

import {atlas} from '../kit/bake/atlas.mjs'
import {group} from '../kit/bake/groups.mjs'
const cfg={mode:'auto',size:128,paddingPx:3}
const b=new T.BoxGeometry(1,1,1)
b.setAttribute('skinIndex',new T.Uint16BufferAttribute(new Uint16Array(4*24),4))
b.setAttribute('skinWeight',new T.Float32BufferAttribute(Array.from({length:96},(_,i)=>+(i%4===0)),4))
b.morphAttributes.position=[b.attributes.position.clone()]
b.morphTargetsRelative=true
const l=await atlas(b,cfg)
assert.equal(l.boxes.length,6)
assert.equal(l.mode,'charts')
assert.deepEqual(l.geo.groups,b.groups)
for(const [i,v] of l.orig.entries()){
 assert.equal(l.geo.attributes.skinWeight.getX(i),1)
 assert.equal(l.geo.morphAttributes.position[0].getZ(i),b.attributes.position.getZ(v))
}
for(const [i,v] of l.index.entries())assert.equal(l.orig[v],b.index.array[i])
await assert.rejects(atlas(b,{...cfg,mode:'preserve'}),{code:'UV_INVALID'})
const mir=g.clone()
for(let j=0;j<81;j++)mir.attributes.uv.setX(j,1-g.attributes.uv.getX(j))
assert.equal((await atlas(mir,cfg)).geo.attributes.tangent.getW(0),-(await atlas(g,cfg)).geo.attributes.tangent.getW(0))
const obj=new T.Mesh(g),ctx={parts:new Map([['disk',obj]]),partSeed:()=>93}
obj.scale.set(-2,.7,1)
const def={low:'disk',owner:'dial',sources:[{id:'base',recipe:'copyLow'},{id:'rib',recipe:'facetRibs'}]}
const grp=group(ctx,def)
assert(grp.mirrored&&grp.sources[1].faces>grp.sources[0].faces)
assert.notEqual(grp.sources[0].geo,g)
for(const bad of [{owner:'other'},{structural:true},{moving:true},{protectedBack:true}])assert.throws(()=>group(ctx,{...def,sources:[{...def.sources[0],...bad}]}),{code:'BAKE_MISS'})
console.log('128 face identities, UV charts, weights, morphs, mirror and ownership passed')
