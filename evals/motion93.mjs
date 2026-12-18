import assert from 'node:assert/strict'
import {contact,bridge,release,strand} from '../kit/shared/dynamics.mjs'
import {controller} from '../kit/shared/behavior.mjs'
import {context,bake,writeGLB,readGLB} from '../kit/scene.mjs'
import {motion} from '../kit/generators/motion.mjs'
import {pose} from '../kit/form-study.mjs'
let prev,maxStep=0,linkError=0,chainError=0
const state={}
for(let i=0;i<=720;i++){
 const t=i/720*Math.PI*2,target=[1+.33*Math.cos(t),.33*Math.sin(t)],b=bridge([0,0],1,target,.85,prev)
 assert(b.reachable)
 if(prev)maxStep=Math.max(maxStep,Math.hypot(...b.point.map((x,k)=>x-prev[k])))
 prev=b.point
 const r=contact([target[0],0,-.3],[.1,.85,.7])
 assert(r.reachable)
 const z=.85*Math.sin(r.pitch)+.7*Math.sin(r.pitch+r.elbow)
 linkError=Math.max(linkError,Math.abs(z+.3))
 const p=strand(state,[target[0],0,0],[.3,.24,.19],1/60)
 for(let j=1;j<p.length;j++)chainError=Math.max(chainError,Math.abs(Math.hypot(...p[j].map((x,k)=>x-p[j-1][k]))-[.3,.24,.19][j-1]))
 assert.equal(release(i/720,0),0)
}
assert(maxStep<.02&&chainError<1e-6&&linkError<1e-5)
assert(!bridge([0,0],1,[4,0],1).reachable&&bridge([0,0],1,[2,0],1).tangent)
assert(!contact([0,0,0],[.2,.7,.8],.2).reachable)
const brief={seed:17,behavior:{durationSec:2,sampleHz:60}},c=context(brief)
const m=motion(c),o=c.mesh(c.root,'silk',new c.T.PlaneGeometry(1,1,10,10),c.mat(0xaa5566))
m.unfurl(o,{distance:(u,v)=>v,offset:()=>[0,0,.4],progress:(t,u)=>Math.sin(Math.PI*u)**2})
const chain=m.chain({anchor:t=>[.1*Math.sin(t*Math.PI),0,0],lengths:[.2,.15],drag:.14})
const tail=c.mesh(c.root,'tail',new c.T.SphereGeometry(.05),c.mat(0x559933))
c.key(tail,'position',t=>chain(t,2))
const clips=bake(c,{defaultClip:'Test'},brief),{scene,animations}=await readGLB(await writeGLB(c.root,clips))
const set=pose(scene,animations[0]),read=scene.getObjectByName('silk')
let weightError=0,positionError=0
for(let j=0;j<=120;j++){
 const t=j/60;set(t)
 const expected=c.channels[0].sample(t,j/120)
 weightError=Math.max(weightError,...expected.map((v,i)=>Math.abs(v-read.morphTargetInfluences[i])))
 positionError=Math.max(positionError,scene.getObjectByName('tail').position.distanceTo(new c.T.Vector3(...chain(t,2))))
 assert.equal(read.getVertexPosition(110,new c.T.Vector3()).z,0)
}
assert(weightError<.01&&positionError<.01)
const graph={schema:'genovate.behavior/1',tickHz:60,inputs:[{id:'pull',source:'oscillator',defaultU:.5,periodSec:2}],states:[
 {id:'lift',op:'release',distance:.6,from:'pull'},
 {id:'joint',op:'bridge',origin:[0,0],target:[.5,0],travel:[.8,0],lengths:[1,1],axis:1,bounds:[0,1],from:'pull'},
 {id:'lag',op:'strand',origin:[0,0,0],travel:[1,0,0],lengths:[.15,.12],axis:0,bounds:[-1,2],from:'pull'}],outputs:[{part:'test',property:'position.x',from:'lag',range:[0,1]}],bindings:[]}
const sim=controller(graph)
for(let i=0;i<60;i++)sim.step()
const next=controller(graph,structuredClone(sim.state))
for(let i=0;i<120;i++){sim.step();next.step();assert.deepEqual(sim.state,next.state)}
console.log(JSON.stringify({maxStep,linkError,chainError,weightError,positionError,checkpoint:true}))
