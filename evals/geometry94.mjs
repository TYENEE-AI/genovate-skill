import assert from 'node:assert/strict'
import * as f from '../kit/generators/forms.mjs'
import {topology} from '../kit/generators/validate-geometry.mjs'
import {implicit} from '../kit/implicit.mjs'
const square=[[-1,-1],[1,-1],[1,1],[-1,1]], spine=u=>[0,0,u*3]
const aligned=f.loft({spine,sections:[square,[...square.slice(2),...square.slice(0,2)]],align:'nearest'})
const collar=f.sleeve({spine,sizes:[[1,.75],[.65,.34],[.39,.3]],rows:15})
const bowl=f.shell([[.22,-1],[.46,-.7],[.54,0],[.42,.6]],u=>.05+.03*u,{groups:true})
const thin=f.shell([[.3,0],[.09,.2],[.32,.5]],.12,{adaptive:true})
const y=[{kind:'sphere',id:'stem',radius:.41},...[-1,1].map(s=>({id:s<0?'left':'right',kind:'capsule',from:[0,0,0],to:[s*.55,.75,0],radius:.17,smooth:.09}))]
const branch=implicit(y,{resolution:36,components:1})
for(const [key,g] of Object.entries({aligned,collar,bowl,thin,branch})){
 const t=topology(g);console.log(key,t.faces,t.volume,t.boundary,t.degenerate,t.winding)
 assert.equal(t.boundary+t.degenerate+t.winding+t.inverted+t.nonManifold,0,key)
 assert.ok(t.volume>0)
}
assert.ok(Math.abs(topology(aligned).volume-12)<1e-6)
assert.equal(bowl.groups.length,4)
assert.ok(thin.userData.wall.limited)
assert.throws(()=>implicit([...y,{...y[1],id:'bad',joint:'free'}]))
assert.throws(()=>f.loft({spine,sections:[square,square.slice(1)],align:'corners'}))
assert.throws(()=>f.shell([[.2,0],[.1,.4],[.3,.3]],.1,{adaptive:true}))
