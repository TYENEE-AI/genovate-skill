import {context,bake,writeGLB,readGLB} from '../kit/scene.mjs'
import {evaluate} from '../kit/relations.mjs'
import assert from 'node:assert/strict'
const c=context({seed:8}),{T,root,key,q,fab:f}=c,p=c.art()
const arm=f.piece(root,'arm','link')
const m=f.mold([[0,.12,.1],[.4,.18,.1,.03,0,3],[1,.08,.08]])
const g=m.shell(arm,'hull',p.shell).geometry
assert(g.attributes.normal.getY(33)>.8)
assert.throws(()=>m.shell(arm,'bad',p.shell,{thickness:.1}))
f.hub(arm,'hinge',.1,.2,p)
const a=f.at(root,[-.25,.1,.1]),b=f.at(arm,[.8,0,.1])
f.piston('load',a,b,{barrel:.63,rod:.55,radius:.025,palette:p})
f.hose('loom',a,b,{material:p.trim,segments:8})
key(arm,'quaternion',t=>q(0,0,.7*Math.sin(t*Math.PI)))
const clips=bake(c,{defaultClip:'Lift'},{behavior:{durationSec:2,sampleHz:30}})
const {scene,animations}=await readGLB(await writeGLB(root,clips))
const run=()=>evaluate(scene,animations,{hz:90,rules:f.rules})
const result=run()
assert.equal(result.status,'passed',JSON.stringify(result))
const mix=new T.AnimationMixer(scene),obj=scene.getObjectByName('loomJacket')
for(const t of [null,0,.43,1.44]){
 if(t!=null){mix.clipAction(animations[0]).play();mix.setTime(t)}
 scene.updateMatrixWorld(true)
 for(const [i,pin] of [[0,a],[176,b]]){
   const center=new T.Vector3()
   for(let j=0;j<10;j++)center.add(obj.getVertexPosition(i+j,new T.Vector3()))
   const ref=scene.getObjectByName(pin.part).localToWorld(new T.Vector3(...pin.at))
   assert(obj.localToWorld(center.multiplyScalar(.1)).distanceTo(ref)<.003)
 }
}
mix.stopAllAction()
f.rules.find(r=>r.id==='loadStroke').max=.86
assert.equal(run().status,'failed')
console.log('PASS shell winding, hub, rest pose, moving hose rings, piston and overstroke')
