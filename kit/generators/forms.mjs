export {panel} from './panel.mjs'
export {profile,blade} from './profile.mjs'
export {shell} from './shell.mjs'
export {loft,sleeve} from './loft.mjs'
export {transition} from './transition.mjs'
export {attach} from './surface-details.mjs'

// Give the return faces their own normals, retaining the front and rear UV seams.
import {plate} from '../workshop.mjs'
import {Float32BufferAttribute} from 'three'
export function laminate(surface,opts={}){
 const {rows=26,cols=18}=opts,g=plate(surface,opts),idx=Array.from(g.index.array),remap=new Map()
 const base=g.attributes.position.count
 for(let i=rows*cols*12;i<idx.length;i++){
  if(!remap.has(idx[i]))remap.set(idx[i],base+remap.size)
  idx[i]=remap.get(idx[i])
 }
 for(const k of ['position','uv']){
  const a=g.attributes[k],values=Array.from(a.array)
  for(const j of remap.keys())for(let d=0;d<a.itemSize;d++)values.push(a.getComponent(j,d))
  g.setAttribute(k,new Float32BufferAttribute(values,a.itemSize))
 }
 g.deleteAttribute('normal');g.setIndex(idx);g.computeVertexNormals()
 return g
}
