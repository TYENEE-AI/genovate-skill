import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {digest} from './groups.mjs'
// Only enabled by an isolated, single-tenant runner. No executable cache entries.
export function cache(g,grp,l,meta){
 const {GENOVATE_CACHE:dir,GENOVATE_ENGINE:engine,GENOVATE_TENANT:tenant}=process.env
 if(!dir||!engine||!tenant)return
 const hash=createHash('sha256').update(JSON.stringify({engine,tenant,g,version:meta.engine,seed:meta.seed,frame:grp.lazy?['local',grp.mirrored]:grp.matrix.toArray(),material:grp.low.material.color.toArray(),sources:grp.sources.map(x=>x.hash)}))
 for(const geo of grp.lazy?[grp.base,l.geo]:[l.geo]){
  for(const attr of [geo.index,...Object.values(geo.attributes)].filter(Boolean)){
   hash.update(attr.array.constructor.name+':'+attr.itemSize+':'+attr.count)
   hash.update(attr.array)
  }
 }
 const key=hash.digest('hex'),folder=path.resolve(dir,key),names=['albedo','normal','orm','heat','identity']
 return {key,load(){
  try{
   const {sums,report}=JSON.parse(fs.readFileSync(path.join(folder,'report.json')))
   const buffers=names.map(n=>fs.readFileSync(path.join(folder,n+'.png')))
   if(report.status!=='passed'||!buffers.every((b,i)=>digest(b)===sums[i]))return
   return {report:{...report,...meta,cache:'hit',ms:0},images:buffers.slice(0,3),heat:buffers[3],identity:buffers[4]}
  }catch{return}
 },save(res){
  if(fs.existsSync(folder))return
  fs.mkdirSync(dir,{recursive:true})
  const tmp=fs.mkdtempSync(path.join(dir,'.cache-'))
  try{
   const buffers=[...res.images,res.heat,res.identity]
   buffers.forEach((b,i)=>fs.writeFileSync(path.join(tmp,names[i]+'.png'),b))
   fs.writeFileSync(path.join(tmp,'report.json'),JSON.stringify({report:res.report,sums:buffers.map(digest)}))
   try{fs.renameSync(tmp,folder)}catch(e){if(!fs.existsSync(folder))throw e}
  }finally{if(fs.existsSync(tmp))fs.rmSync(tmp,{recursive:true,force:true})}
 }}
}
