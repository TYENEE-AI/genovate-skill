import {Quaternion,Vector3} from 'three'
import {requireThat as check} from './scene.mjs'
// Sample authored motion, independently on each time branch. Preserve flats.
export function calibrate(viewer,clips){
 const a=viewer.artifact
 if(!a)return
 for(const h of a.handles){
  if(h.input||h.lookup||!['slide','rotate'].includes(h.mode))continue
  const p=a.parts.find(p=>p.id===h.part),name=a.controls.find(c=>c.id===h.control).clip
  const path=h.mode==='slide'?'position':'quaternion',track=clips.find(c=>c.name===name)?.tracks.find(t=>t.name===p.node+'.'+path)
  if(!track||!(h.axis??p.joint?.axis)){
   check(!h.required,'BINDING_INVALID','没有可反解的主控轨道 '+p.id)
   continue
  }
  const curve=viewer.actions.find(x=>x.clip===name).control.input,ip=track.createInterpolant()
  const axis=new Vector3(...(h.axis??p.joint.axis)).normalize()
  const tables=[]
  for(let j=1;j<curve.length;j++){
   const [u0,t0]=curve[j-1],[u1,t1]=curve[j],rows=[]
   let last,total=0
   for(let i=0;i<=96;i++){
    const f=u0<u1?i/96:1-i/96,v=ip.evaluate(t0+f*(t1-t0))
    if(path==='position')total=new Vector3().fromArray(v).dot(axis)
    else{
     const q=new Quaternion().fromArray(v).normalize()
     if(last){
      const delta=q.clone().multiply(last.invert())
      total+=2*Math.atan2((delta.x*axis.x+delta.y*axis.y+delta.z*axis.z)*Math.sign(delta.w),Math.abs(delta.w))
     }
     last=q
    }
    rows.push([u0+f*(u1-u0),total])
   }
   const sign=Math.sign(rows.at(-1)[1]-rows[0][1])
   if(!sign||rows.some((r,i)=>i&&sign*(r[1]-rows[i-1][1])< -1e-5)){tables.push(null);continue}
   tables.push({sign,x:rows.map(r=>r[0]),y:rows.map(r=>r[1]*sign)})
  }
  if(tables.includes(null)){
   check(!h.required,'BINDING_INVALID','手柄运动不单调，请拆分控制曲线 '+p.id)
   a.diagnostics.push({code:'NON_INVERTIBLE',part:p.id})
   h.unavailable=true
  }else h.tables=tables
 }
}
