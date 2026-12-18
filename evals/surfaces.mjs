import assert from 'node:assert/strict'
import * as T from 'three'
import {zones,finishMap,routed} from '../kit/finishing.mjs'
import {prepare} from '../kit/texture.mjs'
import {writeGLB,readGLB} from '../kit/scene.mjs'
const surfaces={
 panel:(u,v)=>[u,v,0],
 shell:(u,v)=>[Math.sin(1.8*u),v,Math.cos(1.8*u)],
 band:(u,v)=>[.6*Math.cos(Math.PI*2*u),.6*Math.sin(Math.PI*2*u),v*1.5]
}
for(const [group,point] of Object.entries(surfaces))for(const fail of [false,true]){
 const parts=zones({group,point,tiles:[2,1],grid:[32,16],high:[80,55],height:(u,v)=>fail?.17:.003*Math.sin(u*57)*Math.cos(v*89),cage:.027,
   allowFallback:fail,paint:finishMap({panel:'brushed',shell:'cast',band:'turned'}[group]),size:128})
 const root=new T.Group(),reports=[]
 for(const p of parts)root.add(new T.Mesh(p.geometry,p.material))
 const [a,b]=parts.map(x=>x.geometry.attributes.position)
 for(let i=0;i<17;i++)for(let k=0;k<3;k++)assert.equal(a.getComponent(33*i+32,k),b.getComponent(33*i,k))
 await prepare(root,{seed:7,delivery:{profile:'textured'}},reports)
 assert.equal(reports.length,2)
 for(const {report:r} of reports){
   assert.equal(r.method,fail?'procedural-fallback':'projection')
   assert.equal(r.overlap,0)
   assert.equal(r.wrongFacing,0)
   if(!fail)assert(r.coverage>=.99)
 }
 const {scene}=await readGLB(await writeGLB(root,[]))
 let mapped=0
 scene.traverse(o=>{if(o.isMesh&&o.material.map&&o.material.normalMap&&o.material.roughnessMap&&o.material.aoMap)mapped++})
 assert.equal(mapped,2)
 console.log(JSON.stringify({group,fail,mapped,report:reports.map(x=>x.report)}))
}
const tube=routed([[0,0,0],[1,0,0],[1,1,0],[1,1,1]],{bend:.2})
assert(tube.attributes.position.array.every(Number.isFinite))
assert.deepEqual(finishMap('knurl')(.1,.3,7),finishMap('knurl')(.1,.3,7))
