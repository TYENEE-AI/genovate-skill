import assert from 'node:assert/strict'
import {plate,gait,foil} from '../kit/workshop.mjs'
import {shade} from '../kit/shade.mjs'
import {context,bake,readGLB,writeGLB} from '../kit/scene.mjs'
import {evaluate} from '../kit/relations.mjs'
const g=plate((u,v)=>[u,v,u*.1+v*.2],{rows:7,cols:5,depth:.023,edge:0})
const {position:p}=g.attributes
assert(Math.abs(Math.hypot(...[0,1,2].map(k=>p.getComponent(8,k)-p.getComponent(8+p.count/2,k)))-.023)<1e-6)
function closed(g){
 const edges=new Map(),a=g.index.array
 for(let i=0;i<a.length;i+=3)for(let j=0;j<3;j++){
   const x=a[i+j],y=a[i+(j+1)%3],k=[Math.min(x,y),Math.max(x,y)].join('/')
   const e=edges.get(k)??[0,0];e[0]++;e[1]+=x<y?1:-1;edges.set(k,e)
 }
 for(const x of edges.values())assert.deepEqual(x,[2,0])
}
closed(g);closed(foil({length:.7,chord:[.32,.035],twist:t=>.5*t}).geometry)
assert.throws(()=>plate(()=>[0,0,0]))
assert.throws(()=>gait(.1,{swing:0}))
const brief={seed:1,behavior:{durationSec:2,sampleHz:30}}
const c=context(brief),{fab:f,craft:d,T,root,key,q}=c
const arm=f.piece(root,'arm','link')
d.fork(root,arm,'pin',{r:.073,width:.133})
const a=f.at(root,[-.4,0,0]),b=f.at(arm,[.5,0,0])
const mat=c.art()
d.fit('piston',[a,f.at(root,[0,0,0])],[b],{pivot:'arm',margin:.006,radius:.017,palette:mat,minLever:.02})
key(arm,'quaternion',t=>q(0,0,.7+.31*Math.sin(Math.PI*t)))
c.motion('Fold',2,()=>key(arm,'quaternion',t=>q(0,0,.7+1.1*Math.sin(Math.PI*t/2)**2)))
const pad=c.add(root,'pad')
key(pad,'position',(_,u)=>{const w=gait(u);return [w.x,w.y,0]})
const clips=bake(c,{defaultClip:'Step'},brief)
const fit=f.items.find(o=>o.id==='piston').fit
assert.equal(fit.samples,242);assert.equal(fit.feasible,1);assert(fit.minLength<.6&&fit.maxLength>.87)
const {scene,animations}=await readGLB(await writeGLB(root,clips))
const rule={id:'pad',kind:'support',clip:'Step',groups:[[{part:'pad',axis:1,plane:0}]],from:.8,to:2,tolerance:.0002,maxSlip:.002,surfaceVelocity:[-.23,0,0]}
const audit=()=>evaluate(scene,animations,{rules:[...f.rules,rule]})
assert.equal(audit().status,'passed')
rule.surfaceVelocity=[0,0,0];assert.equal(audit().status,'failed')
rule.surfaceVelocity=[0,1,0];assert.throws(audit)
assert.throws(()=>shade(c,clips,[{frame:'body',targets:['pinWeb'],reach:.12}]))
const block=f.block(root,'sample',[.2,.21,.18],.016,mat.joint)
f.block(root,'wall',[.22,.19,.18],.01,mat.alloy,[.22,0,0])
const ao=shade(c,clips,[{frame:'body',targets:['sample'],reach:.2,rays:8}])[0]
assert(ao.low<.92&&ao.mean>.6&&block.geometry.attributes.color)
d.fit('bad',[a],[b],{pivot:'arm',margin:.8,radius:.01,palette:mat})
assert.throws(()=>d.resolve(clips),/全动作/)
const a1=f.block(root,'box1',[.2,.2,.2],.01,mat.alloy),a2=f.block(root,'box2',[.2,.2,.2],.01,mat.joint)
const near={id:'avoid',kind:'bounds',clip:'Step',metric:'gap',a:'box1',b:'box2',min:.01,closed:true,clearanceOnly:true,from:0,to:0}
for(const [x,passed,far] of [[.7,true,1],[.205,false,0],[.1,false,0]]){
 a2.position.x=x
 const r=evaluate(root,clips,{rules:[near]})
 assert.equal(r.status==='passed',passed);assert.equal(r.reports[0].boxCertified,far)
}
assert.throws(()=>evaluate(root,clips,{rules:[{...near,max:1}]}))
console.log('PASS manifold plates, foil, hinge, search across clips, infeasible anchors, moving floor, rigid AO isolation')
