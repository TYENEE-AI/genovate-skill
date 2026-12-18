import fs from 'node:fs'
import path from 'node:path'
import {PNG} from 'pngjs'
import {pinkStats} from './vendor/machine-skill/pink.mjs'
import {pack} from './page.mjs'

// Optional visual worker. Only the GLB and declarative camera settings enter Chrome.
export async function study(bytes,viewer,manifest,out,reference,locks){
 const {chromium}=await import('playwright-core').catch(()=>{throw Object.assign(new Error('请在带 Chrome 的审片环境安装开发依赖，再运行 review。构建结果未改动。'),{code:'REVIEW_UNAVAILABLE'})})
 const {html}=await pack(bytes,{...viewer,reviewOnly:true})
 const executablePath=process.env.GENOVATE_CHROME
 const browser=await chromium.launch({...(executablePath?{executablePath}:{channel:'chrome'}),args:['--enable-unsafe-swiftshader']})
 try{
   const page=await browser.newPage({viewport:{width:750,height:600},offline:true})
   page.setDefaultTimeout(18000)
   await page.setContent(html)
   await page.waitForFunction(()=>!!window.renderStudy)
   const d=manifest.duration,peak=viewer.actions.find(a=>a.clip===viewer.defaultClip)?.peakSec??viewer.peakSec??d/2,cam=viewer.camera??[.25,.2,1]
   const tuning=viewer.art??{},settings={scale:tuning.scale??1,exposure:tuning.exposure??(viewer.stage==='atelier'?.92:1)}
   const times=viewer.studyTimes??[0,d*.25,d*.5,d*.75]
   const shots=[['hero',peak],['clay',peak,cam],['profile',peak,[cam[2],.14,-cam[0]]],['reverse',peak,[-cam[0],.32,-cam[2]]],
     ['detail',peak,cam,viewer.detailId||viewer.focusId],...times.map((t,i)=>['phase'+i,t])]
   for(const [i,a] of viewer.actions.entries())if(i)shots.push(['action'+i,a.peakSec??manifest.clips[i].duration/2,cam,null,a.clip])
   if(viewer.features?.review93!==false&&viewer.artifact?.extensions){
    shots.push(['normals',peak,cam],['grazing',peak,[cam[2],.06,.12]],['unlit',peak,cam])
    const whole=viewer.inspectionPlan?.global
    if(whole)shots.push(['global',whole.pose.time,whole.frame.direction,null,whole.pose.clip,1])
    if(viewer.inspectionPlan?.active)shots.push(['apart',peak*.68,cam])
    for(const [i,id] of (viewer.artifact.extensions.intent?.focus??[]).slice(0,4).entries()){
     const node=viewer.artifact.parts.find(p=>p.id===id).node
     shots.push(['focus'+i,peak,cam,node,null,1.9],['back'+i,peak,cam.map(x=>-x),node,null,1.9])
    }
   }
   if((viewer.inspections?.length??0)>8)throw Error('最多八个特写机位')
   for(const [i,s] of (viewer.inspections??[]).entries()){
     const clip=s.clip??viewer.defaultClip,dur=manifest.clips.find(a=>a.name===clip)?.duration
     if(!s.part||!dur||!(s.time>=0&&s.time<=dur)||!(s.scale>=1&&s.scale<=12)||s.direction&&(!Array.isArray(s.direction)||s.direction.length!==3||!s.direction.every(Number.isFinite)||!Math.hypot(...s.direction)))throw Error('检查特写机位 '+i)
     shots.push(['inspect'+i,s.time,s.direction??cam,s.part,clip,s.scale])
   }
   if(reference){
     const ext=path.extname(reference).toLowerCase()
     if(!['.jpg','.jpeg','.png','.webp'].includes(ext))throw Error('参考图使用 PNG、JPEG 或 WebP。')
   }
   fs.mkdirSync(out,{recursive:true})
   const frames=[]
   async function take(name,time,direction,detail,art,clip){
     const data=await page.evaluate(args=>{
       const stats=window.renderStudy(args)
       return {stats,png:document.querySelector('canvas').toDataURL()}
     },{time,direction,detail,clip,gray:name==='clay',normals:name==='normals',unlit:name==='unlit',apart:name==='global'?'global':name==='apart',locked:locks?.[name],...art})
     const bytes=Buffer.from(data.png.split(',')[1],'base64')
     fs.writeFileSync(path.join(out,name+'.png'),bytes)
     const image=PNG.sync.read(bytes)
     data.stats.pigment=pinkStats({w:image.width,h:image.height,bpp:4,data:image.data})
     if(data.stats.pigment.solid>.01&&!viewer.intentionalMagenta)data.stats.advisory='检查占位色或设计本身的品红材料'
     frames.push({name,time,clip:clip??viewer.defaultClip,...data.stats})
     return data.png
   }
   const tiles=[]
   for(const [name,time,direction,detail,clip,zoom] of shots){
     const png=await take(name,time,direction,detail,{...settings,scale:zoom??(detail?(viewer.detailScale??2.9):direction&&!clip&&name!=='clay'?1:settings.scale)},clip)
     tiles.push([name+'   /   '+time.toFixed(2)+' s',png])
   }
   const key=frames.filter(f=>f.name==='hero'||f.name.startsWith('phase')||f.name.startsWith('action'))
   const fill=Math.max(...key.map(f=>Math.max(f.width,f.height)))
   const hints=[],proposal={...settings}
   if(key.some(f=>f.margin<4)||fill>.92){hints.push('有贴边风险，检查翼尖、脚底和字幕。');proposal.scale*=.86}
   else if(fill<.685){hints.push('主体较小，比较更紧的构图。');proposal.scale*=Math.min(1.36,.78/fill)}
   if(key.some(f=>f.bright>.07)){hints.push('高光可能吞掉面板细节。');proposal.exposure*=.82}
   else if(key.some(f=>f.dark>.18)){hints.push('暗部可能吞掉连接细节。');proposal.exposure*=1.18}
   if(hints.length){
     const alt=await take('candidate',peak,null,null,proposal)
     tiles.push(['candidate   /   '+peak.toFixed(2)+' s',alt])
   }
   if(reference)tiles.push(['reference','data:image/'+path.extname(reference).slice(1).replace(/^jpg$/,'jpeg')+';base64,'+fs.readFileSync(reference).toString('base64')])
   const sheet=await browser.newPage({viewport:{width:1440,height:650},offline:true})
   const backdrop=viewer.stage==='atelier'?'radial-gradient(#f6f5f1,#d5d6d1)':'#0c1921'
   await sheet.setContent('<style>body{background:#162025;display:grid;grid-template-columns:repeat(4,1fr);gap:10px;color:#f3efe7;font:14px monospace}img{background:'+backdrop+';display:block;width:100%;aspect-ratio:1.25;object-fit:contain;margin-bottom:7px}</style>'+tiles.map(([label,src])=>'<div><img src="'+src+'">'+label+'</div>').join(''))
   await sheet.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())))
   await sheet.screenshot({path:path.join(out,'sheet.png'),fullPage:true})
   const report={status:'rendered',id:manifest.id,revision:manifest.revision,source:viewer.revisionRef,settings,proposal,hints,frames,
     next:'查看 sheet.png，按用户意图评价轮廓、连接、动态和材料。必要时 revise 修改副本并用相同帧对照。'}
   fs.writeFileSync(path.join(out,'study.json'),JSON.stringify(report,null,2))
   return {status:'rendered',sheet:path.resolve(out,'sheet.png'),settings,proposal,hints}
 }finally{await browser.close()}
}
