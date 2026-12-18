// Local comparisons live with the host's refinement notes. An uploaded page cannot nominate a path.
import fs from 'node:fs'
import path from 'node:path'
import {isDeepStrictEqual as same} from 'node:util'
import {PNG} from 'pngjs'
function asset(dir,file){
 const root=fs.realpathSync(dir),f=fs.realpathSync(path.resolve(root,file)),rel=path.relative(root,f)
 if(rel.startsWith('..')||path.isAbsolute(rel)||!fs.statSync(f).isFile()||fs.statSync(f).size>32*1024*1024)throw Error('invalid evidence')
 return fs.readFileSync(f)
}
function capture(dir,file){
 const report=JSON.parse(asset(dir,path.join(path.dirname(file),'study.json')))
 const frame=report.frames.find(f=>f.name+'.png'===path.basename(file))
 if(report.status!=='rendered'||!frame?.capture?.matrix||!frame.capture.projection||!frame.capture.light||!frame.capture.size)throw Error('missing capture')
 if(report.source&&(report.id!==report.source.project||report.revision!==report.source.revision))throw Error('wrong source')
 return {version:report.source?.node?.split('/').at(-1)??String(report.revision),id:report.id,revision:report.revision,source:report.source,params:frame.capture}
}
// Separate the observer's judgment from the host's later keep/revert decision.
export function reviewPair(dir,key,record){
 if(!/^[a-zA-Z0-9_-]+$/.test(key)||!['better','tie','worse','unclear'].includes(record.judgment)||
 !['agent','user'].includes(record.by)||!['location','effect','cost'].every(k=>record[k]?.trim?.()))throw Error('INCOMPLETE_REVIEW')
 const a=capture(dir,record.before),b=capture(dir,record.after)
 const file='review-'+key+'.json'
 fs.writeFileSync(path.join(dir,file),JSON.stringify({...record,a,b},null,2),{flag:'wx'})
 return file
}
export function compareEvidence(dir,item,version,baseline){
 const miss=reason=>({met:false,reason})
 if(!item||typeof item!=='object'||!item.change?.trim?.()||!item.reason?.trim?.())return miss('缺少具体改法或观察依据')
 if(!baseline||item.base!==baseline||item.candidate!==version||version===baseline)return miss('缺少可比版本')
 try{
  const before=asset(dir,item.before),after=asset(dir,item.after)
  if(!before.length||!after.length||before.equals(after))return miss('无可辨变化')
  if(item.kind==='visual'){
   const x=capture(dir,item.before),y=capture(dir,item.after)
   if(x.id!==y.id||x.version!==baseline||y.version!==version||same(x.source,y.source)&&x.revision===y.revision)return miss('实际拍摄修订不对应')
   if(!same(x.params,y.params))return miss('实际机位、投影、光照、时间或场景不一致')
   const a=PNG.sync.read(before),b=PNG.sync.read(after)
   if(!same(x.params.size,[a.width,a.height])||a.width!==b.width||a.height!==b.height||a.data.equals(b.data))return miss('尺寸不一致或像素无变化')
   if(!item.review)return miss('同条件画面可供评审，尚无独立观察')
   const r=JSON.parse(asset(dir,item.review))
   if(!same(r.a,x)||!same(r.b,y)||r.before!==item.before||r.after!==item.after||
      !['location','effect','cost'].every(k=>r[k]?.trim?.()))return miss('评审与画面不对应')
   return {met:r.judgment==='better',preserved:['better','tie'].includes(r.judgment),judgment:r.judgment,
    reason:r.effect,cost:r.cost,location:r.location,comparison:'visual',size:[a.width,a.height],by:r.by}
  }
  const a=JSON.parse(before),b=JSON.parse(after)
  if(!a.conditions||!same(a.conditions,b.conditions)||a.version!==baseline||b.version!==version)return miss('试验条件或修订不对应')
  const x=a.metrics?.[item.metric],y=b.metrics?.[item.metric]
  if(!Number.isFinite(x)||!Number.isFinite(y)||!['higher','lower'].includes(item.direction))return miss('读不到可比测量')
  const diff=(y-x)*(item.direction==='higher'?1:-1)
  const met=diff>0&&diff>=(item.minGain??0)&&(item.threshold==null||(item.direction==='higher'?y>=item.threshold:y<=item.threshold))
  return {met,preserved:diff>=0,reason:met?item.reason:'未改善或未达到要求',comparison:item.metric,from:x,to:y}
 }catch{return miss('无法读取对照文件')}
}
