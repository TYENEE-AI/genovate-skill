import {PNG} from 'pngjs'
// For self-contained, exporter-owned GLBs. Geometry, sampling and node order
// remain unchanged. Normals are averaged as vectors and re-normalised.
export function reduceAtlas(glb,cap){
 const jsonLength=glb.readUInt32LE(12)
 const doc=JSON.parse(glb.subarray(20,20+jsonLength).toString())
 const bin=glb.subarray(jsonLength+28)
 const reductions=[],parts=[]
 let index=0,total=0
 const aligned=n=>(n+3)&~3
 const push=b=>{parts.push(b);total+=b.length}
 const items=(doc.images??[]).map(im=>({im,view:doc.bufferViews[im.bufferView]})).sort((a,b)=>a.view.byteOffset-b.view.byteOffset)
 for(const {im,view} of items){
  // Preserve lettering and articulation normals. Other layers share the small atlas.
  const limit=cap??(/gauge|engrave|legend|scale|dial|index/i.test(im.name)&&!/_ao$/.test(im.name)?1024:512)
  const start=view.byteOffset??0,raw=bin.subarray(start,start+view.byteLength)
  if(raw.readUInt32BE(16)<=limit&&raw.readUInt32BE(20)<=limit)continue
  const {width:w,height:h,data}=PNG.sync.read(raw)
  const step=w/limit
  if(w!==h||!Number.isInteger(step)||start<index)throw Error('不支持的高精纹理布局')
  const small=Buffer.alloc(limit*limit*4,255)
  const normal=im.name.endsWith('_normal'),color=im.name.endsWith('_baseColor')
  const values=Array.from({length:256},(_,i)=>normal?i-127.5:color?(i/255)**2.2:i)
  for(let y=0;y<h;y+=step)for(let x=0;x<w;x+=step){
   const rgb=[0,0,0],k=4*((y/step)*limit+x/step)
   for(let j=y;j<y+step;j++)for(let i=x;i<x+step;i++){
    const off=4*(j*w+i)
    for(let c=0;c<3;c++)rgb[c]+=values[data[off+c]]
   }
   const n=Math.hypot(...rgb)||1
   for(let c=0;c<3;c++){
    const avg=rgb[c]/(step*step)
    small[k+c]=Math.round(normal?127.5*(1+rgb[c]/n):color?255*avg**(1/2.2):avg)
   }
  }
  const png=PNG.sync.write({width:limit,height:limit,data:small})
  push(bin.subarray(index,start))
  const offset=total
  index=start+aligned(view.byteLength)
  push(png);push(Buffer.alloc(aligned(png.length)-png.length))
  reductions.push({start,end:index,offset,length:png.length,delta:total-index})
 }
 if(!reductions.length)return glb
 push(bin.subarray(index))
 for(const view of doc.bufferViews){
  const p=view.byteOffset??0,r=reductions.findLast(o=>o.start<=p)
  if(!r)continue
  if(r.start===p){view.byteOffset=r.offset;view.byteLength=r.length}
  else if(p>=r.end)view.byteOffset=p+r.delta
  else throw Error('发现共享纹理和非图像视图')
 }
 doc.buffers[0].byteLength=total
 const data=Buffer.from(JSON.stringify(doc)),size=aligned(data.length),head=Buffer.alloc(28+size,32)
 glb.copy(head,0,0,20);head.writeUInt32LE(head.length+total,8);head.writeUInt32LE(size,12);data.copy(head,20)
 head.writeUInt32LE(total,20+size);head.writeUInt32LE(0x004e4942,24+size)
 return Buffer.concat([head,...parts])
}
