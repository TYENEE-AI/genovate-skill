import * as f from '../kit/generators/forms.mjs'
import {topology} from '../kit/generators/validate-geometry.mjs'
import * as T from 'three'
import assert from 'node:assert/strict'
const {cos,sin,PI}=Math,ring=z=>Array.from({length:24},(_,i)=>[.32*cos(i*PI/12),.32*sin(i*PI/12),z]),axis=[0,0,1]
const closed={spine:t=>[cos(2*PI*t),sin(2*PI*t),.22*sin(4*PI*t)],section:(u,a)=>[.14*cos(a),.1*sin(a)],closed:true}
const a=[[0,-1],[1,-1],[1,-1],[1,1],[0,1]],suite={
 tip:f.profile([[0,1],[1,-1],[0,-1]]),profile:f.profile(a),reverse:f.profile([...a].reverse()),
 adaptive:f.profile([[.6,-1],[.6,1],[.45,1],[.45,-1]],{radius:y=>.6+.1*cos(y*PI/2)}),
 blade:f.blade(),shell:f.shell([[.8,1],[.9,0],[.82,-1]],.1),
 curved:f.loft({spine:t=>[.13*sin(6*t),0,t*2],sections:[[[0,.1],[-.1,0],[0,-.1],[.1,0]],[[0,.08],[-.14,-.08],[.14,-.08]]]}),
 loop:f.loft(closed),joint:f.transition({ring:ring(0),axis},{ring:ring(1),axis})
}
for(const [k,g] of Object.entries(suite)){
 const r=topology(g)
 console.log(k,r.faces,r.degenerate,r.winding,r.inverted,r.boundary,r.volume)
 assert.equal(r.degenerate+r.winding+r.inverted+r.nonManifold,0,k)
 assert.equal(r.loops,k==='joint'?2:0,k)
 assert(g.attributes.uv.array.every(v=>v>=0&&v<=1))
}
const p=new T.PlaneGeometry(),s={samples:[[0,0,1],[.3,0,1],[0,0,1]],axis:[0,0,-1],distance:2,closed:true}
assert.equal(f.attach(p,s).length,2)
for(const fn of [()=>f.attach(p,{...s,axis}),()=>f.attach(p,{...s,allow:()=>false}),()=>f.shell([[1,0],[.1,1]],.2),()=>f.profile([[-1,2],...a]),()=>f.loft({...closed,twist:1}),()=>f.transition({ring:ring(0),axis},{ring:ring(0),axis})])assert.throws(fn,{code:'FORM_INVALID'})
