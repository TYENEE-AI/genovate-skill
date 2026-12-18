import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const dir=process.argv[2],out=process.argv[3]??dir+'/browser',cases=process.argv.slice(4)
fs.mkdirSync(out,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const stats={errors:[],browser:b.version(),checks:[]}
try{
 for(const id of cases){
 const width=id.endsWith('@')?390:1100,key=id.replace('@','')
 const p=await b.newPage({offline:true,hasTouch:width===390,viewport:{width,height:width===390?844:750}})
 p.on('console',m=>{if(m.type()==='error')stats.errors.push([id,m.text().slice(0,800)])});p.on('pageerror',e=>stats.errors.push([id,e.message.slice(0,200)]))
 p.on('request',r=>{if(/^https?:/.test(r.url()))stats.errors.push([id,r.url()])})
 p.setDefaultTimeout(15000)
 try{
 await p.goto(pathToFileURL(dir+'/'+key+'/index.html').href)
 await p.waitForFunction(()=>document.getElementById('error')?.hidden&&document.querySelector('canvas')?.width>256)
 const shot=label=>p.screenshot({path:out+'/'+id+'-'+label+'.jpg',quality:90})
 const read=()=>p.evaluate(()=>[+document.querySelector('#fieldPosition')?.value,document.querySelector('.fieldData')?.innerText?.slice(-48),document.querySelector('#taskHint')?.innerText])
 const report={id};stats.checks.push(report)
 await p.waitForTimeout(680);report.start=await read();await shot('start')
 const l=p.locator('#surfaceGrip'),pad=p.locator('#paper'),slider=p.locator('#fieldPosition')
 const drawn=await pad.count()>0
 if(await slider.count())await slider.press('End')
 await p.waitForTimeout(720);await p.locator('#whole').click()
 const probe=async n=>{
  await p.locator('#amount').evaluate((o,n)=>{o.value=n;o.dispatchEvent(new Event('input'))},n)
  await p.waitForFunction(n=>document.querySelector('#amountText').textContent===n+'%',n/10)
  const q=await p.evaluate(()=>{
   const svg=document.querySelector('#leaders')
   return {...svg.dataset,surface:[...svg.querySelectorAll('circle[data-surface]')].filter(x=>x.style.display!=='none').map(o=>[o.dataset.surface,+o.getAttribute('cx'),+o.getAttribute('cy')]),caption:document.querySelector('#transmission').textContent}
  })
  await shot(n);return q
 }
 report.half=await probe(530);report.open=await probe(1000)
 console.log(id,report.open.sequence,report.open.surface.length,report.half.surface.length)
 const choices=await p.locator('#groupPicker option').evaluateAll(os=>os.slice(1).map(o=>o.value))
 for(const c of choices){
  await p.locator('#groupPicker').selectOption(c)
  if(await p.locator('#section').isVisible()){
   await p.locator('#section').click();await p.waitForTimeout(550);await shot('cut');report.cut=c;break
  }
 }
 await p.locator('#assemble').click()
 await p.locator('#diagram').waitFor({state:'hidden',timeout:22000})
 await p.waitForTimeout(550);report.end=await read()
 assert(report.cut,'no solid cap')
 assert(report.open.surface.length&&report.half.surface.length,'leaders')
 if(report.start[0]!=null&&report.start[0]>=0)assert.equal(report.end[0],100)
  }catch(e){stats.errors.push([id,e.message.slice(0,220)])}
 await p.close()
 fs.writeFileSync(out+'/explode.json',JSON.stringify(stats,null,2))
 }
}finally{await b.close()}
console.log(stats.errors)
assert.equal(stats.errors.length,0)