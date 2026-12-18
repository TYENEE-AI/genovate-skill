import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
// Reuse only self-contained painted sheets. A spatial or projected job has other dependencies.
export async function stockImages(recipe,seed,draw,detail){
 const {GENOVATE_CACHE:root,GENOVATE_ENGINE:engine,GENOVATE_TENANT:tenant}=process.env
 if(!root||!engine||!tenant||!recipe.stock||recipe.spatial)return draw()
 const key=createHash('sha256').update(JSON.stringify(['stock3',engine,tenant,seed,recipe.stock,recipe.size,recipe.relief])).digest('hex')
 const dir=path.join(root,key)
 const names=['base','normal','orm']
 const usage=detail.stock??={hit:0,built:0}
 try{
  const list=names.map(k=>fs.readFileSync(path.join(dir,k+'.png')))
  if(list.every(b=>b.length>32&&b.readUInt32BE(16)===recipe.size&&b.readUInt32BE(20)===recipe.size&&b.subarray(-8,-4).toString()==='IEND')){
   usage.hit++;return list
  }
 }catch{}
 const list=await draw()
 usage.built++
 fs.mkdirSync(root,{recursive:true})
 const tmp=fs.mkdtempSync(path.join(root,'.sheet-'))
 try{
  names.forEach((k,i)=>fs.writeFileSync(path.join(tmp,k+'.png'),list[i]))
  try{fs.renameSync(tmp,dir)}catch(e){if(!fs.existsSync(dir))throw e}
 }finally{if(fs.existsSync(tmp))fs.rmSync(tmp,{recursive:true,force:true})}
 return list
}
