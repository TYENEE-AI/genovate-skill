// One analytic normal fixture, one hinged chain, and two bounded generators.
import assert from 'node:assert/strict'
import {context,writeGLB,readGLB} from '../kit/scene.mjs'
import {prepare} from '../kit/texture.mjs'
import {twoBone,chain} from '../kit/motion.mjs'
import {lattice} from '../kit/pattern.mjs'
const c=context({seed:4}),{T}=c
const out={projection:[]}
const paint=()=>[.6,.4,.2,0,.5,.25,1],brief={seed:4,delivery:{profile:'textured'}}
for(const mirror of [false,true]){
 const fn=(u,v)=>[u,v,0],height=(u,v)=>.008*Math.sin(8*Math.PI*u)*Math.sin(4*Math.PI*v)
 const target=c.sheet(12,8,fn)
 if(mirror){
  const uv=target.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setX(i,1-uv.getX(i))
 }
 const source=c.craft.relief(fn,height,160,120)
 const scene=new T.Group(),reports=[]
 const mat=c.craft.bakeDetail({target,source,group:'witness',paint,cage:.027,size:128})
 scene.add(new T.Mesh(target,mat))
 const neighbor=c.sheet(8,8,(u,v)=>[u,v,.015])
 scene.add(new T.Mesh(neighbor,c.mat(0x606060)))
 const ring=new T.Mesh(new T.TorusGeometry(.1,.018,10,32),c.mat(0x505050));ring.name='opening';ring.position.x=2;scene.add(ring)
 await prepare(scene,brief,reports)
 const glb=await writeGLB(scene,[])
 const decoded=(await readGLB(glb)).scene
 const data=decoded.children[0].children[0].material.normalMap.image.data,errors=[],flat=[]
 decoded.updateMatrixWorld(true)
 const hole=decoded.getObjectByName('opening')
 for(const [x,hits] of [[2,false],[2.1,true]])assert.equal(new T.Raycaster(new T.Vector3(x,0,1),new T.Vector3(0,0,-1)).intersectObject(hole).length>0,hits)
 for(let y=2;y<126;y++)for(let x=2;x<126;x++){
   const i=(y*128+x)*4,u=mirror?1-(x+.5)/128:(x+.5)/128,v=(y+.5)/128
   const n=new T.Vector3(data[i]/127.5-1,data[i+1]/127.5-1,data[i+2]/127.5-1)
   const truth=new T.Vector3((mirror?1:-1)*.008*8*Math.PI*Math.cos(8*Math.PI*u)*Math.sin(4*Math.PI*v),-.008*4*Math.PI*Math.sin(8*Math.PI*u)*Math.cos(4*Math.PI*v),1)
   errors.push(n.angleTo(truth)*180/Math.PI);flat.push(new T.Vector3(0,0,1).angleTo(truth)*180/Math.PI)
 }
 const p95=a=>a.sort((a,b)=>a-b)[Math.floor(a.length*.95)]
 const metric={mirror,p95:p95(errors),flat:p95(flat),coverage:reports[0].report.coverage,opening:true}
 assert(metric.p95<1&&metric.coverage>.99&&metric.flat>metric.p95)
 out.projection.push(metric)
}
const target=[.4,-1.01,.47],ik=twoBone(target,.8,.7,[1,0,0])
const [a,b]=ik.rotations.map(x=>new T.Quaternion(...x))
const end=new T.Vector3(.8,0,0).applyQuaternion(a).add(new T.Vector3(.7,0,0).applyQuaternion(a.multiply(b)))
out.ik=end.distanceTo(new T.Vector3(...target));assert(out.ik<1e-6)
assert.throws(()=>twoBone([8,0,0],1,1),{code:'MOTION_UNREACHABLE'})
assert(twoBone([1,0,0],1,1,[1,0,0],[0,1,0]).rotations.flat().every(Number.isFinite))
const path=[[0,0,0],[1,0,0],[2,.2,0],[3,.3,.2]]
const solve=chain(path,[1.5,1.5,.8],{angles:[2,2]})
assert(solve.reached&&!chain(path,[8,1,1]).reached);out.chain=solve.residual
out.patterns=[1,2].map(mode=>{
 const field=lattice(mode,43)
 const samples=Array.from({length:128},(_,i)=>field(i/128,i%11/11))
 const range=Math.max(...samples)-Math.min(...samples)
 assert(range>.1);return range
})
console.log(JSON.stringify(out,null,2))
