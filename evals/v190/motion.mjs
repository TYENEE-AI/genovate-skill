import {readGLB} from '../../kit/scene.mjs'
import {command,primary} from '../../kit/shared/operation.mjs'
import {sceneFrames} from '../../kit/shared/scene-take.mjs'
import {runTask,startTask,inheritWorld} from '../../kit/shared/encounter.mjs'
import {actuatorInput,actuatorLength} from '../../kit/shared/stroke-length.mjs'
import {evaluateDrive} from '../../kit/shared/drive.mjs'
import * as T from 'three'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const dir=process.argv[2],dest=process.argv[3]
const v=JSON.parse(fs.readFileSync(dir+'/source/viewer.json')),t=v.sceneTask,rig=v.behavior.drive
const {scene,animations}=await readGLB(fs.readFileSync(dir+'/model.glb'))
const clip=animations.find(o=>o.name===v.defaultClip),ref=scene.clone()
const mix=new T.AnimationMixer(scene);mix.clipAction(clip).play()
const peaks=[],inverse=[]
for(const u of [0,.13,.25,.45,.62,.85,.95]){
 const time=Math.round(u*clip.duration*60)/60
 const pose=evaluateDrive(rig,clip.name,time/clip.duration)
 const nodes=new Set()
 for(const [key,value] of Object.entries(pose)){
  const [id,k]=key.split('.'),node=ref.getObjectByName(id)
  if(!node?.[k]?.fromArray)continue
  node[k].fromArray(value);nodes.add(id)
 }
 mix.setTime(time);scene.updateMatrixWorld(true);ref.updateMatrixWorld(true)
 let worst=0,node
 for(const id of nodes){
  const p=ref.getObjectByName(id),q=scene.getObjectByName(id)
  const d=Math.max(...p.matrixWorld.elements.map((a,j)=>Math.abs(a-q.matrixWorld.elements[j])))
  if(d>worst){worst=d;node=id}
 }
 peaks.push({time,worst,node,count:nodes.size})
}
for(const m of rig.mechanisms.filter(x=>x.actuator)){
 let worst=0
 for(let i=0;i<=64;i++)worst=Math.max(worst,Math.abs(actuatorInput(m,actuatorLength(m,i/64))-i/64))
 inverse.push({id:m.node,worst})
}
const rows={peaks,inverse}
const o=primary(t)
if(o&&t.trace){
 const events=[command(o,1,12),command(o,0,142)],ticks=279,initial=startTask(t,rig)
 const record=sceneFrames(t,rig,{initial,events,playing:true,until:ticks})
 const key=t.trace.affect??t.trace.channel
 function run(old,off){
  const task=structuredClone(t),s=startTask(task,rig),path=[]
  if(old)inheritWorld(s,old)
  if(off)task.trace.enabled=false
  const end=runTask(task,rig,{initial:s,events,ticks,trace:x=>path.push(x.input[key])})
  return {path,end}
 }
 const a=run(),b=run(a.end),c=run(a.end,true),d=run()
 const delta=(a,b)=>Math.max(...a.path.map((q,i)=>Math.abs(q-b.path[i])))
 const first=key=>record.findIndex(x=>x.input[key]>.5)
 rows.memory={restore:delta(a,d),second:delta(a,b),without:delta(b,c),samples:a.end.trace.cells.filter(x=>x>0).length}
 rows.playback={ticks,phase:rig.inputs.map(i=>[i.id,first(i.id)]),error:Math.max(...a.path.map((q,i)=>Math.abs(record[i+1].input[key]-q))),end:a.end.input[key],max:Math.max(...a.path)}
}
console.log(dir,Math.max(...peaks.map(x=>x.worst)),rows.memory,rows.playback)
fs.writeFileSync(dest,JSON.stringify(rows,null,2))
assert(peaks.every(x=>x.count>0&&x.worst<.002)&&inverse.every(x=>x.worst<1e-6))
if(rows.memory)assert(rows.memory.restore===0&&rows.memory.second>.003&&rows.playback.error<.0001)
