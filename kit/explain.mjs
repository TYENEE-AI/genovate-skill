import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import * as T from 'three'
import {readGLB,requireThat as check} from './scene.mjs'
import {sourceKey,verifyManifest} from './artifact.mjs'
import {validate} from './verify.mjs'
import {sampler,capture,subjectList,buildNarrative} from './narrative.mjs'
import {render} from './concept.mjs'
import {explodePlan} from './shared/explode.mjs'
import {pathOf} from './vendor/anatomy/projection.mjs'
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&apos;')
const small=(x,n=10)=>esc(Array.from(x).length>n?Array.from(x).slice(0,n-1).join('')+'…':x)
const labelSource={author:'作者叙述',solver:'控制器',sampled:'位移实测'}
function visibleLabels(root,parts,cam,buf,N,priority){
 const bins=new Map(),mat=new T.Matrix4().fromArray(buf.matrix)
 for(let i=0;i<buf.ids.length;i++){
  const k=buf.ids[i]-1
  if(k<0)continue
  let bin=bins.get(k)
  if(!bin){
   const p=parts[k],o=root.getObjectByName(p.node),at=p.anchors?.tip??p.anchors?.rim??p.anchors?.center
   const anchor=at?o.localToWorld(new T.Vector3(...at)):new T.Box3().setFromObject(o).getCenter(new T.Vector3())
   anchor.applyMatrix4(mat)
   bin={id:p.id,index:k+1,label:p.label,x:N*(.5+anchor.x/cam.span),y:N*(.5-anchor.y/cam.span),count:0,d:Infinity};bins.set(k,bin)
  }
  bin.count++
  const d=Math.hypot(i%N-bin.x,Math.floor(i/N)-bin.y)
  if(d<bin.d){bin.d=d;bin.pixel=[i%N,Math.floor(i/N)]}
 }
 const picked=[],roles=new Map()
 const rank=x=>priority.has(x.id)?1:0
 const sorted=[...bins.values()].filter(x=>x.count>14).sort((a,b)=>rank(b)-rank(a)||b.count-a.count)
 for(const x of [...sorted,...sorted]){
  const role=parts[x.index-1].role??x.id
  const repeats=roles.get(role)??0
  if(repeats>=(roles.has(x)?2:1)){roles.set(x,true);continue}
  roles.set(x,true)
  const [px,py]=x.pixel
  if(picked.some(y=>Math.hypot(px-y.pixel[0],py-y.pixel[1])<N*.062))continue
  const left=px<N/2
  if(picked.filter(y=>y.left===left).length>=3)continue
  roles.set(role,repeats+1)
  picked.push({...x,left,source:'visible-surface',verified:buf.ids[py*N+px]===x.index})
  if(picked.length===6)break
 }
 return picked
}
function leaders(frame,mobile=false){
 const N=frame.width,items=frame.labels.slice(0,mobile?3:6)
 return [true,false].map(left=>{
  const column=items.filter(x=>x.left===left).sort((a,b)=>a.pixel[1]-b.pixel[1])
  return column.map((x,i)=>{
   const [u,v]=x.pixel.map(t=>t/N),X=268+664*u,Y=92+664*v,ty=418+(i-(column.length-1)*.5)*129
   const tx=left?60:1140,k=left?1:-1
   return '<a href="#part-'+x.index+'" aria-label="'+esc(x.label)+'"><g><path d="'+pathOf([[X,Y],[left?268:932,ty],[tx+k*28,ty]])+'" stroke="#267369" stroke-width="2" fill="none"/><circle cx="'+X+'" cy="'+Y+'" r="5" fill="#e9753f" stroke="#fff" stroke-width="2"/><circle cx="'+tx+'" cy="'+ty+'" r="'+(mobile?34:21)+'" fill="#125e58"/><text x="'+tx+'" y="'+(ty+(mobile?13:7))+'" text-anchor="middle" font-size="'+(mobile?39:19)+'" fill="white">'+x.index+'</text>'+(mobile?'':'<text x="'+(tx+k*32)+'" y="'+(ty-12)+'" font-size="19" text-anchor="'+(left?'start':'end')+'">'+small(x.label,9)+'</text>')+'</g></a>'
  }).join('')
 }).join('')
}
export async function explain({dir,out}){
 check(dir&&out&&!fs.existsSync(out),'USAGE','explain --dir PRODUCT --out NEW_DIR')
 const src=path.resolve(dir),dest=path.resolve(out),read=f=>JSON.parse(fs.readFileSync(path.join(src,f),'utf8'))
 const manifest=read('manifest.json'),v=read('source/viewer.json'),bytes=fs.readFileSync(path.join(src,'model.glb'))
 const verified=await validate(bytes,{viewer:v,...manifest})
 if(v.artifact){
  const r=read('source/resolved.json')
  verifyManifest(r,v,sourceKey(path.join(src,'source')),{design:r.proof.design,export:verified.evidence})
 }
 const {scene:root,animations}=await readGLB(bytes),clip=animations.find(c=>c.name===v.defaultClip)
 if(!v.guide)buildNarrative(root,clip,v)
 const parts=subjectList(v),guide=v.guide??{events:[],shots:[]},peak=v.peakSec??clip.duration/2
 const {at,close}=sampler(root,clip),frames=[],imgs=[],box=new T.Box3()
 for(const t of [0,peak*.5,peak,clip.duration]){at(t);box.expandByObject(root,true)}
 at(peak)
 const size=box.getSize(new T.Vector3()).length(),plan=explodePlan(root,v.artifact?.parts??[],size,v.camera)
 const canOpen=plan.entries.some(e=>e.delta.lengthSq()>0)
 const main=v.camera??[.34,.16,1]
 for(const [title,t,direction,amount] of [['全貌',peak,main,0],['正交侧视',peak,[1,0,0],0],[canOpen?'结构展开':'另一侧',peak,[-.55,.36,1],canOpen?.85:0],['起始',0,main,0],['传递',peak*.54,main,0],['响应',peak,main,0]]){
  plan.restore();at(t);plan.apply(amount)
  const N=frames.length?440:840,buf=capture(root,parts,N)
  const b=amount?new T.Box3().setFromObject(root,true):box
  const cam={center:b.getCenter(new T.Vector3()).toArray(),span:b.getSize(new T.Vector3()).length()*1.03,direction,colored:true,sampleMaps:true}
  const shot=render(root,{...cam,capture:buf},'hero',N)
  const priority=new Set([v.focusId,v.detailId,...(v.lab?.markers??[]).map(x=>x.part),...guide.events.filter(e=>e.source==='solver').map(e=>e.part),...guide.events.filter(e=>t>=e.fromSec&&t<=e.toSec).map(e=>e.part),...v.artifact?.handles.map(h=>h.part)??[]])
  const labels=visibleLabels(root,parts,cam,buf,N,priority)
  frames.push({title,tSec:t,clip:clip.name,width:N,amount,camera:cam,projection:buf.matrix,labels,clipped:shot.clipped})
  imgs.push('data:image/png;base64,'+shot.png)
 }
 plan.restore();close()
 const digest=createHash('sha256').update(bytes).digest('hex')
 const meta={schema:'genovate.explanation/1',modelSHA256:digest,revision:manifest.revision,title:v.title,clip:clip.name,parts,events:guide.events,shots:guide.shots,frames}
 const image=(i,x,y,w)=>'<image x="'+x+'" y="'+y+'" width="'+w+'" height="'+w+'" href="'+imgs[i]+'"/>'
 const font='system-ui,Microsoft YaHei,sans-serif'
 const open='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 1380" font-family="'+font+'" fill="#162e36" role="img" aria-label="'+esc(v.title)+'">'
 const head='<rect width="1200" height="1380" fill="#faf9f5"/><text x="42" y="52" font-size="17" letter-spacing="5" fill="#33776b">GENOVATE    /    FIELD NOTES</text><text x="40" y="108" font-size="40" font-weight="600">'+small(v.title,18)+'</text><text x="1156" y="58" text-anchor="end" font-size="18">R'+manifest.revision+'  ·  '+small(clip.name,20)+'  /  '+peak.toFixed(2)+' s</text>'
 const figures=frames.slice(1).map((f,j)=>{
  const x=j<2?130+j*494:120+(j-2)*356,w=j<2?292:218,y=j<2?744:1090
  return image(j+1,x,y,w)+'<text x="'+(x+w/2)+'" y="'+(y+w+16)+'" font-size="20" text-anchor="middle">'+f.title+' · '+f.tSec.toFixed(2)+' s</text>'
 }).join('')
 const body=head+image(0,268,92,664)+figures+'<text x="42" y="1360" font-size="15">GLB · '+digest.slice(0,16)+'　／　正交投影 · 展开仅作示意</text>'
 const plate=open+body+'<g class="labels">'+leaders(frames[0])+'</g></svg>'
 const mobile='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 80 1200 710" font-family="'+font+'">'+image(0,268,92,664)+leaders(frames[0],true)+'</svg>'
 const html='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(v.title)+' · 结构手记</title><style>*{box-sizing:border-box}body{margin:0;color:#142f39;background:#faf9f5;font:16px/1.65 system-ui}main{max-width:1380px;margin:auto;display:grid;grid-template-columns:2.3fr 1fr}svg{width:100%;display:block}article{padding:26px}h1{font-size:28px}h2{font-size:18px;color:#12665a;margin-top:24px}p{margin:6px 0 16px}li{padding:5px;overflow-wrap:anywhere}a{color:#165e55}li:target,li:focus{background:#fee4bf}small{color:#52716b}.phone{display:none}img{width:100%}figure{margin:10px 0}.grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}figcaption{font-size:14px;text-align:center}@media(max-width:760px){main{display:block}.wide{display:none}.phone{display:block}article{padding:14px 22px}h1{margin:0}}@page{size:A4 portrait;margin:10mm}@media print{main{display:block}.phone{display:none}.wide{display:block;break-after:page}.wide svg{width:185mm}article{padding:0}a{color:inherit}li{break-inside:avoid}}</style><main><div class="wide">'+plate+'</div><article><h1>'+esc(v.title)+'</h1><small>结构手记　/　修订 '+manifest.revision+'</small><div class="phone">'+mobile+'</div><p>'+esc(v.subtitle??'')+'</p><a href="plate.svg">保存说明图</a> · <a href="plain.svg">查看无标注图</a><h2>行为顺序</h2>'+guide.events.map(e=>'<p><small>'+e.fromSec.toFixed(2)+' s · '+esc(labelSource[e.source])+' · '+esc(e.condition)+'</small><br>'+esc(e.text)+'</p>').join('')+'<div class="phone"><div class="grid">'+frames.slice(1).map((f,i)=>'<figure><img alt="'+f.title+'" src="'+imgs[i+1]+'"><figcaption>'+f.title+' · '+f.tSec.toFixed(2)+' s</figcaption></figure>').join('')+'</div></div><h2>部件索引</h2><ol>'+parts.map((p,i)=>'<li id="part-'+(i+1)+'" tabindex="0">'+esc(p.label)+' <small>'+esc(p.node)+'</small></li>').join('')+'</ol><small>底图由模型正交投影生成，展开距离仅作展示。事件中的位移按模型单位计。</small></article></main></html>'
 fs.mkdirSync(path.dirname(dest),{recursive:true})
 const tmp=fs.mkdtempSync(dest+'.tmp-')
 try{
  for(const [file,data] of Object.entries({'plate.svg':plate,'plain.svg':open+body+'</svg>','index.html':html,'explanation.json':JSON.stringify(meta,null,2)}))fs.writeFileSync(path.join(tmp,file),data)
  fs.renameSync(tmp,dest)
 }catch(e){fs.rmSync(tmp,{recursive:true,force:true});throw e}
 return {status:'passed',out:dest,labels:frames.map(f=>f.labels.length),events:guide.events.length,digest}
}
