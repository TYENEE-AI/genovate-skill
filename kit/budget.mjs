import fs from 'node:fs'
import path from 'node:path'
export const precisionCap=7_200_000
const cap=precisionCap
// Only the host issues a budget file. Reopening it never extends the deadline.
export function begin(directory,subject,limit=3_600_000,{deadline=Infinity,scope}={}){
 if(!Number.isSafeInteger(limit)||limit<1||!subject||!(deadline===Infinity||Number.isSafeInteger(deadline)))throw Error('INVALID_BUDGET')
 fs.mkdirSync(directory,{recursive:true})
 const file=path.resolve(directory,'budget.json')
 if(!fs.existsSync(file)){
  const started=Date.now()
  const end=Math.min(started+Math.min(cap,limit),deadline,started+checkDeadline())
  if(end<=started)throw Error('TIMEOUT')
  fs.writeFileSync(file,JSON.stringify({subject,started,deadline:end,scope}),{flag:'wx'})
 }
 const grant=budget(file,subject)
 if(JSON.stringify(scope)!==JSON.stringify(grant.scope))throw Error('SCOPE_MISMATCH')
 return grant
}
export function budget(file,subject){
 const b=JSON.parse(fs.readFileSync(file,'utf8'))
 if(b.subject!==subject||!Number.isSafeInteger(b.deadline)||!Number.isSafeInteger(b.started)||b.started>Date.now()||b.deadline<=b.started||b.deadline-b.started>cap)throw Error('INVALID_BUDGET')
 function remaining(reserve=0,{producing=false}={}){
  if(fs.existsSync(file+'.cancel'))throw Error('CANCELLED')
  const record=path.join(path.dirname(file),'refinement.json')
  if(b.scope&&fs.existsSync(record)){
   const state=JSON.parse(fs.readFileSync(record))
   if(state.stopReason)throw Error('REFINEMENT_CLOSED')
   if(state.paused)throw Error('REFINEMENT_PAUSED')
   if(producing&&(state.phase==='delivery'||state.needsReview))throw Error('REFINEMENT_DELIVERY_ONLY')
  }
  if(!Number.isSafeInteger(reserve)||reserve<0)throw Error('INVALID_RESERVE')
  const duration=Math.min(b.deadline-Date.now(),checkDeadline())-reserve
  if(duration<=0)throw Error('TIMEOUT')
  return duration
 }
 return {...b,file,remaining,limit:(requested,reserve=0)=>Math.min(requested,remaining(reserve)),progress:(phase,preview)=>{
  const row={phase,elapsed:Date.now()-b.started,remaining:remaining(),preview}
  fs.appendFileSync(path.join(path.dirname(file),'progress.jsonl'),JSON.stringify(row)+'\n')
  return row
 }}
}
export function checkDeadline(){
 const token=process.env.GENOVATE_CANCEL
 if(token&&fs.existsSync(token))throw Object.assign(Error('CANCELLED'),{code:'CANCELLED'})
 const deadline=process.env.GENOVATE_DEADLINE
 if(!deadline)return Infinity
 const left=Number(deadline)-Date.now()
 if(!Number.isSafeInteger(left)||left<=0)throw Object.assign(Error('TIMEOUT'),{code:'TIMEOUT'})
 return left
}

// A simultaneous disk sampler or scanner can keep a directory open on Windows.
// Retry only transient sharing errors, never replace an existing product.
export function publishDirectory(tmp,out,guard=checkDeadline){
 for(let i=0;;i++){
  guard()
  if(fs.existsSync(out))throw Object.assign(Error('输出已存在'),{code:'VERSION_EXISTS'})
  try{fs.renameSync(tmp,out);return}catch(e){
   if(process.platform!=='win32'||i>=5||!['EPERM','EBUSY','EACCES'].includes(e.code))throw e
   Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,20*2**i)
  }
 }
}
