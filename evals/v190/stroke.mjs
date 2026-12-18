import {readGLB} from '../../kit/scene.mjs'
import {inputAtPose,drivePose} from '../../kit/shared/drive.mjs'
import {localStroke} from '../../kit/inspection/local-stroke.mjs'
import * as T from 'three'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
const dest=process.argv[2]
if(!dest)throw Error('node evals/v190/stroke.mjs artifacts/tide [report.json]')
const report=process.argv[3]??'artifacts/checks/stroke.json'
const view=JSON.parse(fs.readFileSync(dest+'/source/viewer.json'))
const {scene:root}=await readGLB(fs.readFileSync(dest+'/model.glb'))
const parts=new Map();root.traverse(o=>parts.set(o.name,o))
const ctx={root,parts}
const result={clear:localStroke(ctx,view,[['vane','dial'],['vane','riser']])}
const pin=new T.Mesh(new T.BoxGeometry(.111,.085,.126));pin.name='stopTest'
root.add(pin);parts.set(pin.name,pin)
const old=root.clone(),rig=view.behavior.drive
const mapped=drivePose(rig,inputAtPose(rig,view.defaultClip,.48))
for(const [k,v] of Object.entries(mapped)){
 const [id,prop]=k.split('.');old.getObjectByName(id)?.[prop]?.fromArray(v)
}
const vane=old.getObjectByName('vane')
pin.position.copy(root.worldToLocal(vane.localToWorld(new T.Vector3(0,.678,0))))
try{localStroke(ctx,view,[['vane',pin.name]])}catch(e){if(e.code!=='MOTION_CLEARANCE')throw e;result.inserted=e.detail}
console.log(pin.position,result.inserted?.sweep.clashes)
assert(result.inserted?.detailed.clashes.length)
root.remove(pin);result.restore=localStroke(ctx,view,[['vane','dial'],['vane','riser']])
assert.deepEqual(result.restore,result.clear)
fs.mkdirSync(path.dirname(report),{recursive:true})
fs.writeFileSync(report,JSON.stringify(result,null,2))
