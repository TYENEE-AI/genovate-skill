import assert from 'node:assert/strict'
import {context,bake,writeGLB,readGLB} from '../kit/scene.mjs'
import {field,implicit} from '../kit/implicit.mjs'
import {resolveArtifact,validateParts} from '../kit/artifact.mjs'
import {inspect} from '../kit/verify.mjs'
import {curve} from '../kit/shared/curves.mjs'
import {chainWeights,fitChain,roundedProfile,resample} from '../kit/vendor/anymachine/path.mjs'
import {pinkStats} from '../kit/vendor/machine-skill/pink.mjs'
import {holes,boundaryError} from '../kit/silhouette.mjs'
import {proof,enforce} from '../kit/proof.mjs'
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' != '+b)
const sphere={id:'shell',kind:'sphere',radius:1}
const tunnel={id:'opening',kind:'capsule',radius:.36,from:[0,0,-2],to:[0,0,2],op:'cut',smooth:.1}
const ring=field([sphere,tunnel])
close(ring.sample([0,0,0]),.36);close(ring.sample([1,0,0]),0)
assert.ok(ring.sample([.6,0,0])<0)
const g=implicit([sphere,tunnel],{feature:.15,holes:1,components:1,tests:[{point:[0,0,0],inside:false}]})
assert.equal(g.userData.fieldReport.cracks,0)
assert.ok(new Set(g.sourceIds).size===2)
const box=field([{id:'box',kind:'box',round:.05,half:[1,2,3],frame:[[0,1,0],[-1,0,0],[0,0,1]]}])
close(box.sample([2,0,0]),0)
const profile=[[-.5,0],[-.5,1],[.5,1],[.5,0]]
close(field([{kind:'lathe',id:'turn',profile}]).sample([.5,0,0]),-.5)
close(field([{kind:'prism',id:'prism',range:[-.6,.6],profile}]).sample([0,.25,0]),-.25)
assert.throws(()=>implicit([sphere],{feature:.001}),{code:'IMPLICIT_INVALID'})
assert.equal(implicit([sphere],{feature:.001,fallback:()=>g.clone()}).userData.fieldReport.status,'fallback')
assert.throws(()=>implicit([sphere,{...tunnel,joint:'other'}]),{code:'IMPLICIT_INVALID'})
assert.throws(()=>curve([[0,0],[0,1]]),{code:'CURVE_INVALID'})
assert.deepEqual(curve([[0,[1,2]],[1,[3,4]]])(.5),[2,3])
assert.equal(roundedProfile(1,.3).length,16)
assert.deepEqual(resample([[0,0,0],[1,0,0]],.33).at(-1),[1,0,0])
const bones=fitChain([0,0,0],[[0,0,0],[0,2,0]],[1,1])
assert.deepEqual(chainWeights(bones)(0,1,0),[[0,.5],[1,.5]])
assert.equal(pinkStats({w:1,h:1,bpp:4,data:[255,0,255,255]}).solid,1)
const binary=new Uint8Array(256)
for(let y=3;y<13;y++)for(let x=3;x<13;x++)binary[y*16+x]=+(x<6||x>9||y<6||y>9)
assert.equal(holes(binary,16).length,1)
assert.equal(boundaryError(binary,binary,16).max,0)
const brief={seed:11,behavior:{durationSec:4}}
for(const proxy of [true,false]){
 const c=context(brief),{T}=c,material=c.mat(0x998877),accent=c.mat(0x335577)
 c.proxy=proxy
 const phase=(t,u)=>Math.sin(u*Math.PI)**2
 c.generate({kind:'branch',id:'tree',radius:.04,material,depth:4,tipMaterial:accent})
 c.generate({kind:'route',id:'cable',points:[[0,0,0],[.6,.2,.1],[1,0,0]],width:.1,thickness:.04,material,ferrule:accent,weight:phase,follow:([x,y,z],u)=>[x,y+.12*u,z]})
 c.generate({kind:'membrane',id:'sail',material,weight:phase,surface:(u,v,k)=>[u,v,k*.19*Math.sin(u*Math.PI)*Math.sin(v*Math.PI)]})
 c.generate({kind:'skinPanels',id:'tiles',material,cols:4,rows:4,openings:[[.25,.25,.5,.5]],surface:(u,v,d)=>[u,v,d-.1]})
 c.generate({kind:'deploy',id:'canopy',layer:'skin',panels:['east','west'].map((id,i)=>({id,pivot:[i,0,0],axis:[0,0,1]})),limits:[0,1],angle:phase,make:(ctx,o)=>ctx.mesh(o,o.name+'Panel',new T.BoxGeometry(1,.05,.3),material)})
 const viewer={actions:[{clip:'Rise'}],defaultClip:'Rise'}
 const a=resolveArtifact(c,null,viewer,brief)
 const clips=bake(c,viewer,brief)
 const before=proof(c.root,clips,a,11)
 material.color.set(0x333333)
 const changed=proof(c.root,clips,a,11)
 const lock=kind=>enforce({schema:'genovate.protect/1',locks:[{kind,part:'sail'}]},{design:before},changed,'design')
 lock('geometry');lock('motion')
 assert.throws(()=>lock('material'),{code:'LOCK_CONFLICT'})
 const {scene,animations}=await readGLB(await writeGLB(c.root,clips))
 inspect(scene);validateParts(a,n=>scene.getObjectByName(n),animations)
 assert.equal(c.generatorReports[3].checks[0].skipped,4)
 assert.equal(animations[0].tracks.length,6)
 assert.equal(c.generatorReports[0].checks[0].maxGap,0)
 assert.throws(()=>c.generate({kind:'membrane',id:'cracked',material,surface:(u,v,k)=>[u,v,k]}),{code:'GENERATOR_INVALID'})
 console.log({proxy,parts:a.parts.length,tracks:animations[0].tracks.length,triangles:c.generatorReports.reduce((s,r)=>s+r.costs.triangles,0)})
}
console.log(g.userData.fieldReport)
