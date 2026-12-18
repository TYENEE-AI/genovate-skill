import * as T from 'three'
import {MeshBVH} from 'three-mesh-bvh'
const V=T.Vector3
const ok=(b,m)=>{if(!b)throw Object.assign(Error(m),{code:'OCCLUSION_INVALID',exit:5})}
// Bake only rigid neighbours in the target's moving frame. No cross-joint shadows.
export function shade(ctx,clips,jobs){
 const moving=new Set(clips.flatMap(c=>c.tracks.map(t=>t.name.split('.')[0])))
 const records=[],done=new Set()
 ctx.root.updateMatrixWorld(true)
 let budget=0
 for(const {frame,targets,reach,rays=10,strength=.65} of jobs){
   const base=ctx.parts.get(frame),nodes=[],pos=[],ids=new Set(targets)
   ok(base&&ids.size&&Number.isInteger(rays)&&rays>=4&&rays<=48&&reach>0&&Number.isFinite(reach)&&strength>0&&strength<=1,'遮蔽参数无效')
   const inv=base.matrixWorld.clone().invert()
   function collect(o){
     if(o!==base&&moving.has(o.name)||o.isSkinnedMesh||o.morphTargetInfluences)return
     if(o.isMesh){
       const m=inv.clone().multiply(o.matrixWorld),p=o.geometry.attributes.position,idx=o.geometry.index?.array,v=new V()
       const count=idx?.length??p.count
       ok(pos.length+count*3<=1800000,'局部遮蔽超出 20 万面，缩小刚性组')
       for(let i=0;i<count;i++){v.fromBufferAttribute(p,idx?idx[i]:i).applyMatrix4(m);pos.push(v.x,v.y,v.z)}
       if(ids.has(o.name))nodes.push({o,m})
     }
     for(const child of o.children)collect(child)
   }
   collect(base)
   ok(nodes.length===ids.size,'遮蔽目标不在同一刚性组内 '+frame)
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
   const tree=new MeshBVH(g),ray=new T.Ray(),dir=ray.direction
   for(const {o,m} of nodes){
     ok(!done.has(o)&&!o.geometry.attributes.color,'遮蔽不能覆盖已有顶点色 '+o.name);done.add(o)
     const geo=o.geometry=o.geometry.clone(),{position:p,normal:n}=geo.attributes,nm=new T.Matrix3().getNormalMatrix(m)
     const colors=new Float32Array(3*p.count),N=new V(),U=new V(),B=new V()
     budget+=rays*p.count;ok(budget<=1200000,'遮蔽超过 120 万条射线')
     let sum=0,low=1
     for(let i=0;i<p.count;i++){
       N.fromBufferAttribute(n,i).applyNormalMatrix(nm)
       U.set(0,Math.abs(N.y)<.9?1:0,Math.abs(N.y)<.9?0:1).cross(N).normalize();B.crossVectors(N,U)
       ray.origin.fromBufferAttribute(p,i).applyMatrix4(m).addScaledVector(N,reach*.001)
       let occ=0
       for(let j=0;j<rays;j++){
         const v=(j+.5)/rays,t=j*2.39996323,r=Math.sqrt(v)
         dir.copy(N).multiplyScalar(Math.sqrt(1-v)).addScaledVector(U,r*Math.cos(t)).addScaledVector(B,r*Math.sin(t))
         const hit=tree.raycastFirst(ray,T.DoubleSide,reach*.001,reach)
         if(hit)occ+=1-hit.distance/reach
       }
       const a=1-strength*occ/rays;sum+=a;low=Math.min(low,a)
       colors.fill(a,i*3,i*3+3)
     }
     geo.setAttribute('color',new T.BufferAttribute(colors,3))
     // glTF enables COLOR_0 per primitive. Preserve the original texture recipe and material identity.
     records.push({frame,part:o.name,reach,rays,vertices:p.count,low,mean:sum/p.count})
   }
 }
 return records
}
