import fs from 'node:fs'
import path from 'node:path'
import {study} from './study.mjs'
import {validate} from './verify.mjs'
import {requireThat as check} from './scene.mjs'
const read=file=>JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''))
const write=(file,data)=>fs.writeFileSync(file,JSON.stringify(data,null,2)+'\n')
async function inspect(dir){
 const f=n=>path.join(dir,n)
 const bytes=fs.readFileSync(f('model.glb')),m=read(f('manifest.json')),viewer=read(f('source/viewer.json'))
 const result=await validate(bytes,{...m,viewer})
 check(fs.readFileSync(f('index.html'),'utf8').includes(bytes.toString('base64')),'DOWNLOAD_MISMATCH',dir)
 return {m,viewer,bytes,result}
}
export async function compare(dirs,out,reference){
 check(dirs[0]&&dirs.length>=2&&dirs.length<=3&&out&&!fs.existsSync(out),'USAGE','compare --dir BASE --candidate OTHER [--candidate THIRD] --out NEW')
 const candidates=[]
 let base,locks,clips,id
 fs.mkdirSync(path.dirname(out),{recursive:true})
 const tmp=fs.mkdtempSync(out+'.tmp-')
 try{
   for(const [i,dir] of dirs.entries()){
     const {m,viewer,bytes,result}=await inspect(dir)
     const signature=JSON.stringify(result.clips.map(c=>[c.name,c.duration]))
     if(!i){
       const last=read(path.join(dirs.at(-1),'source/viewer.json'))
       base={...viewer,studyTimes:last.studyTimes??viewer.studyTimes,inspections:last.compareInspections??viewer.inspections}
       if(last.compareScale!=null){
         check(Number.isFinite(last.compareScale)&&last.compareScale>0&&last.compareScale<=3,'INCOMPATIBLE_STUDY','检查同机位画面占比')
         base.art={...base.art,scale:last.compareScale}
       }
       id=m.id;clips=signature
     }
     check(m.id===id&&JSON.parse(clips).every(([n,d],k)=>result.clips[k]?.name===n&&Math.abs(result.clips[k].duration-d)<.0001),'INCOMPATIBLE_STUDY','需要同一作品和一致的基线动作时间轴，允许末尾增加动作')
     const dest=path.join(tmp,String(i))
     await study(bytes,{...base,revisionRef:viewer.revisionRef,sceneTask:viewer.sceneTask},m,dest,reference,locks)
     const report=read(path.join(dest,'study.json'))
     locks??=Object.fromEntries(report.frames.map(f=>[f.name,f.locked]))
     const frames=report.frames.filter(f=>f.name!=='candidate')
     const fitFile=path.join(dir,'fit.json')
     const brief=read(path.join(dir,'source/brief.json'))
     candidates.push({index:i,extraClips:JSON.parse(signature).slice(JSON.parse(clips).length),dir:path.relative(path.resolve(out),path.resolve(dir)),revision:m.revision,change:brief.change,keep:brief.preserve,
       hints:report.hints,frames,fit:fs.existsSync(fitFile)?read(fitFile).views:undefined,observations:result.observations})
   }
   const names=candidates[0].frames.map(x=>x.name)
   const rows=names.map(n=>'<section>'+candidates.map(c=>'<figure><img src="'+c.index+'/'+n+'.png"><figcaption>'+c.index+'　 /　'+n+'　 ·　'+c.frames.find(f=>f.name===n).time.toFixed(2)+' s</figcaption></figure>').join('')+'</section>').join('')
   fs.writeFileSync(path.join(tmp,'index.html'),'<!doctype html><html lang="zh"><meta charset="UTF-8"><meta name="viewport" content="width=device-width"><title>Genovate · 版本对照</title><style>body{margin:4%;background:#14292d;color:#e9ede6;font:16px system-ui}section{display:grid;grid-template-columns:repeat('+dirs.length+',1fr);gap:12px}figure{margin:0 0 24px}img{width:100%;background:radial-gradient(#faf8f3,#d8dad6)}figcaption{margin:8px 0;font:14px monospace}a{color:#a3e3cf}</style><h1>同机位对照 · '+id+'</h1><p>左起为基线与修订稿。镜头、光照和时间固定。仅比较基线已有动作。<a href="comparison.json">查看测量记录</a></p>'+rows+'</html>')
   write(path.join(tmp,'comparison.json'),{id,status:'awaiting_review',candidates})
   fs.renameSync(tmp,out)
   return {status:'awaiting_review',out,frames:names.length,candidates:candidates.map(c=>({index:c.index,hints:c.hints}))}
 }catch(e){fs.rmSync(tmp,{recursive:true,force:true});throw e}
}
export async function select(dir,out,pick,reason){
 check(dir&&out&&!fs.existsSync(out)&&/^[0-2]$/.test(pick)&&reason?.trim(),'USAGE','select --dir STUDY --out NEW --pick 0|1|2 --reason TEXT')
 const {id,candidates}=read(path.resolve(dir,'comparison.json')),c=candidates[Number(pick)]
 check(c,'USAGE','请选择有效编号')
 const source=path.resolve(dir,c.dir),{m,result}=await inspect(source)
 check(m.id===id&&m.revision===c.revision&&JSON.stringify(result.observations)===JSON.stringify(c.observations),'STALE_STUDY','候选已变动，请重新比较')
 const record={id,status:'selected',index:c.index,revision:c.revision,source:path.relative(path.resolve(out),source),reason,keep:c.keep,hints:c.hints}
 fs.mkdirSync(out,{recursive:true});write(path.join(out,'decision.json'),record)
 return record
}
