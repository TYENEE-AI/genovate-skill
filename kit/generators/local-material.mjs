import fs from 'node:fs'
import path from 'node:path'
import * as T from 'three'
import {PNG} from 'pngjs'
// Import only the explicitly licensed derivations in the reviewed recipe.
export function localMaterial(source,id,{repeat=[1,1],fallback,required=false}={},ctx){
 if(!/^[\w-]{1,64}$/.test(id))throw Error('无效素材名')
 const folder=path.join(source,'parts'),p=path.join(folder,id+'.json')
 const fail=reason=>{
  if(required||!fallback)throw Error(reason)
  ;(ctx.assetWarnings??=[]).push(reason)
  return fallback
 }
 if(!fs.existsSync(p))return fail('缺少本地材质 '+id)
 if(fs.lstatSync(folder).isSymbolicLink()||fs.lstatSync(p).isSymbolicLink()||fs.statSync(p).size>65536)throw Error('素材声明不可信')
 const a=JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''))
 if(!Array.isArray(repeat)||repeat.length!==2||!repeat.every(x=>Number.isFinite(x)&&x>0))throw Error('请检查纹理尺度')
 if(a.redistribute!==true||!a.license||!a.credit||!a.source||!(a.sizeMeters>0))throw Error('需先确认素材出处、尺寸及再分发许可')
 const material=fallback?.clone()??new T.MeshStandardMaterial({roughness:1})
 for(const name of ['map','roughnessMap','normalMap','aoMap','metalnessMap']){
  const file=a[name]
  if(!file)continue
  if(!/^[a-z0-9_-]+\.png$/i.test(file))throw Error('仅支持本地 PNG 派生纹理')
  const q=path.join(folder,file)
  if(!fs.existsSync(q))return fail('缺少 '+id+' 的 '+name)
  if(fs.lstatSync(q).isSymbolicLink()||fs.statSync(q).size>16*1024**2)throw Error('非法素材或超限')
  const bytes=fs.readFileSync(q)
  if(bytes.length<24||bytes.readUInt32BE(16)>2048||bytes.readUInt32BE(20)>2048)throw Error('需先减小纹理')
  const {data,width,height}=PNG.sync.read(bytes)
  const tex=new T.DataTexture(new Uint8Array(data.buffer,data.byteOffset,data.length),width,height)
  tex.colorSpace=name==='map'?T.SRGBColorSpace:T.NoColorSpace
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.fromArray(repeat);tex.needsUpdate=true
  material[name]=tex
 }
 if(!material.map)return fail('缺少基色 '+id)
 ;(ctx.credits??=new Set()).add([id,a.credit,a.source,a.license,a.process??''].join(' · '))
 return material
}
