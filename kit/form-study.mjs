import fs from 'node:fs'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import * as T from 'three'
import {construct} from './project.mjs'
import {optional,sourceKey} from './artifact.mjs'
import {render,distance} from './concept.mjs'
import {voids} from './silhouette.mjs'
import {readGLB,bake,briefOK,requireThat as check} from './scene.mjs'
import {fail} from './contracts.mjs'
export const frame=box=>({center:box.getCenter(new T.Vector3()).toArray(),span:box.getSize(new T.Vector3()).length()*1.06})
export function pose(scene,clip){
 const m=new T.AnimationMixer(scene),a=m.clipAction(clip)
 a.setLoop(T.LoopOnce,1);a.clampWhenFinished=true;a.play()
 return time=>{a.reset().play();m.setTime(time);scene.updateMatrixWorld(true);scene.traverse(o=>o.skeleton?.update())}
}
const safe=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
// Proxy comparisons deliberately keep any previous preference out of the review page.
export async function study({project,out,baseline},engine){
 check(project&&out&&!fs.existsSync(out),'USAGE','study-form --project DIR --out NEW')
 const source=path.resolve(project),intent=optional(source,'intent')
 check(intent?.directions?.length>=2,'FORM_INVALID','在 parts/intent.json 描述至少两种原理')
 const brief=JSON.parse(fs.readFileSync(path.join(source,'brief.json'),'utf8').replace(/^\uFEFF/,''));briefOK(brief)
 const design=await import(pathToFileURL(path.join(source,'design.mjs'))),cases=[],box=new T.Box3()
 function add(d,scene,clip,peak,viewer){
  const set=pose(scene,clip),times=[0,.25*peak,.5*peak,.75*peak,peak,(peak+clip.duration)/2,clip.duration]
  for(const t of times){set(t);box.expandByObject(scene,true)}
  const part=viewer.artifact?.parts?.find(p=>p.id===intent.focus?.[0])
  cases.push({d,scene,set,peak,clip:clip.name,times,focus:part?.node??intent.focus?.[0]})
 }
 for(const d of intent.directions){
  const {ctx,viewer,artifact}=await construct({source,design,direction:d.id},structuredClone(brief),optional(source,'genome'),{proxy:true})
  const clips=bake(ctx,viewer,brief),clip=clips.find(c=>c.name===viewer.defaultClip)??clips[0],peak=viewer.actions.find(a=>a.clip===clip.name)?.peakSec??viewer.peakSec??clip.duration*.5
  add(d,ctx.root,clip,peak,{artifact})
 }
 if(baseline){
  const v=JSON.parse(fs.readFileSync(path.join(baseline,'source','viewer.json'),'utf8'))
  const {scene,animations}=await readGLB(fs.readFileSync(path.join(baseline,'model.glb')))
  const clip=animations.find(c=>c.name===v.defaultClip)??animations[0]
  check(clip,'FORM_INVALID','原稿缺少代表动作。')
  add({id:'_original',reference:true,principle:'原稿 · 只读',mass:'保留原件',motion:clip.name,risk:'对照用'},scene,clip,v.actions?.find(a=>a.clip===clip.name)?.peakSec??v.peakSec??clip.duration/2,v)
 }
 const common={...frame(box),gray:true},directions=[],files=[],pairs=[],paths=[]
 let html='<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>构造比较</title><style>body{max-width:1130px;margin:auto;padding:3%;background:#162427;color:#ecf2ec;font:16px/1.7 system-ui}div{display:grid;grid-template-columns:repeat(6,1fr);gap:4px}img{width:100%}small{color:#add7ca}h2{margin:1.6em 0 .2em}@media(max-width:660px){div{grid-template-columns:repeat(3,1fr)}}</style><h1>'+safe(intent.signature)+'</h1>先看缩小后还能认出什么，再看它怎样动起来。'
 for(const {d,scene,set,peak,clip,times,focus} of cases){
  const pathMasks=times.map(t=>{set(t);return render(scene,common,'hero',160,true).mask})
  const changes=pathMasks.slice(1,4).map((m,i)=>distance([m,m],[pathMasks[i],pathMasks[i+2]]))
  const risk=times[1+changes.indexOf(Math.max(...changes))],views=[]
  html+='<h2>'+safe(d.principle)+'</h2><small>'+safe(d.id)+'　·　主视　侧后　俯视　展开　过渡　回落</small><div>'
  for(const [view,t,direction] of [['hero',0],['rear',0,[-1,.24,-.48]],['top',0],['peak',peak],['turn',risk],['return',times[5]]]){
   set(t)
   const {png,...v}=render(scene,{...common,direction},view,320),name=d.id+'-'+view+'.png'
   files.push([name,Buffer.from(png,'base64')])
   const mini=render(scene,{...common,direction},view,160)
   files.push(['small-'+name,Buffer.from(mini.png,'base64')])
   views.push({...v,name,time:t,holes:voids(v.mask),smallHoles:voids(mini.mask)})
   html+='<a href="'+name+'"><img alt="'+view+'" src="'+name+'"></a>'
  }
  html+='</div><p>'+[d.mass,d.motion,d.risk].map(safe).join(' · ')+'</p>'
  set(peak)
  for(let i=0;i<16;i++){
   const angle=i*Math.PI/8
   const direction=[Math.sin(angle),.24,Math.cos(angle)]
   files.push([d.id+'-spin'+i+'.png',Buffer.from(render(scene,{...common,direction},'hero',320).png,'base64')])
  }
  html+='<img style="max-width:320px" alt="展开转台" data-spin="'+safe(d.id)+'" src="'+safe(d.id)+'-spin0.png">'
  set(risk)
  const region=focus&&scene.getObjectByName(focus)
  if(region){
   const box=new T.Box3().setFromObject(region,true)
   if(!box.isEmpty()&&box.getSize(new T.Vector3()).length()>1e-6){
    const local=frame(box)
    local.span*=1.35
    html+='<details><summary>近看关注部位 · 正光与侧逆光</summary>'
    for(const rim of [false,true]){
     const name=d.id+(rim?'-rim.png':'-detail.png')
     files.push([name,Buffer.from(render(scene,{...local,rim,gray:true},'hero',320).png,'base64')])
     html+='<img style="max-width:320px" alt="局部" src="'+name+'">'
    }
    html+='</details>'
   }
  }
  const masks=views.map(v=>v.mask)
  for(const [i,r] of directions.entries()){
   const difference=distance(r.views.slice(0,4).map(v=>v.mask),masks.slice(0,4))
   const motion=distance(paths[i],pathMasks)
   pairs.push({reference:!!d.reference,a:r.id,b:d.id,difference,motion,distinctMotion:d.motion!==r.motion&&motion>=.035})
  }
  paths.push(pathMasks)
  directions.push({...d,clip,peak,views,change:distance([masks[0]],[masks[3]])})
 }
 const failures=pairs.filter(p=>!p.reference&&p.difference<.035&&!p.distinctMotion),status=failures.length?'failed':'passed'
 const report={schema:'genovate.study/1',sourceHash:sourceKey(source),engine,seed:brief.seed,common,directions,pairs,status,failures,prior:intent.selected,visualReview:'pending'}
 fs.mkdirSync(out,{recursive:true})
 for(const [name,b] of files)fs.writeFileSync(path.join(out,name),b)
 fs.writeFileSync(path.join(out,'index.html'),html+'<label style="position:sticky;bottom:0;padding:8px;background:#162427;display:block">同步旋转 <input type="range" style="width:65%" value="0" min="0" max="15" oninput="for(const e of document.querySelectorAll(\'[data-spin]\'))e.src=e.dataset.spin+\'-spin\'+this.value+\'.png\'"></label>')
 fs.writeFileSync(path.join(out,'study.json'),JSON.stringify(report,null,2))
 if(failures.length)fail('FORM_INVALID','study',null,'有两个方案看起来动起来都很接近。试着改变支撑方式或展开顺序。',failures)
 return {out,status,pairs,page:path.resolve(out,'index.html'),visualReview:'pending'}
}

export function chooseForm({project,run,out,id,reason,by='agent',shots}){
 check(project&&run&&out&&id&&reason?.trim()&&shots&&['agent','user'].includes(by),'USAGE','请先看灰模，再用 --id、--shots hero,turn 和 --reason 记录取舍。')
 const study=JSON.parse(fs.readFileSync(path.join(run,'study.json'),'utf8')),intent=optional(project,'intent')
 check(study.sourceHash===sourceKey(project),'STALE_CHOICE','作品已改动，请重新比较这版的灰模。')
 const d=study.directions.find(x=>x.id===id)
 check(study.status==='passed'&&d&&intent.directions.some(x=>x.id===id),'FORM_INVALID','没有找到可采用的方向。')
 const images=shots.split(',').map(s=>id+'-'+s.trim()+'.png')
 check(images.every(n=>d.views.some(v=>v.name===n)&&fs.existsSync(path.join(run,n))),'USAGE','请指出实际看的视图，例如 hero,turn。')
 const dest=path.resolve(out)
 check(!fs.existsSync(dest)&&!dest.startsWith(path.resolve(project)+path.sep),'VERSION_EXISTS','请把选择保存到工程外的新目录。')
 const choice={schema:'genovate.design-choice/1',selected:id,by,reason,images,prior:study.prior,source:study.sourceHash,alternatives:study.directions.filter(x=>!x.reference&&x.id!==id).map(x=>x.id)}
 fs.cpSync(project,dest,{recursive:true})
 const save=(k,v)=>fs.writeFileSync(path.join(dest,'parts',k+'.json'),JSON.stringify(v,null,2)+'\n')
 save('intent',{...intent,selected:id,reason});save('design-choice',choice)
 return {status:'selected',project:dest,choice}
}
export async function review(bytes,intent,artifact,evidence,baseline,meta){
 const {scene,animations}=await readGLB(bytes),features=[]
 scene.updateMatrixWorld(true)
 for(const f of intent.features??[]){
  const p=artifact.parts.find(x=>x.id===f.part),o=scene.getObjectByName(p.node),include=new Set(),required=intent.mustKeep?.includes(f.id)??false
  o.traverse(n=>include.add(n))
  let actual,ok
  if(f.test==='opening'){
   const image=render(scene,{...frame(new T.Box3().setFromObject(o,true)),include},f.view,320,true)
   actual=voids(image.mask);ok=actual.some(h=>h.area>=(f.minArea??0))
  }else if(f.test==='motion'){
   const names=new Set([...include].map(x=>x.name))
   actual=animations.find(c=>c.name===f.clip)?.tracks.filter(t=>names.has(t.name.split('.')[0])&&t.values.some((v,i)=>Math.abs(v-t.values[i%t.getValueSize()])>1e-6)).map(t=>t.name)??[]
   ok=actual.length>0
  }else if(f.test!=='manual'){
   const key={appearance:'material',geometry:'geometry',anchor:'binding'}[f.test]
   actual=evidence[f.part]?.[key]
   ok=!!actual&&(f.test!=='anchor'||!!p.anchors?.[f.anchor])&&(!baseline||baseline.export?.[f.part]?.[key]===actual)
  }
  features.push({...f,required,actual,status:ok===undefined?'pending':ok?'passed':'failed'})
 }
 const failures=features.filter(f=>f.required&&f.status==='failed')
 if(failures.length)fail('LOCK_CONFLICT','readback',failures[0].part,'导出结果未保留设计特征',failures)
 return {schema:'genovate.design-review/1',...meta,...intent,features,failures,status:features.some(f=>f.status!=='passed')?'degraded':'passed',visualReview:'pending'}
}
