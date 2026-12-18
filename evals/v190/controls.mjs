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
 p.on('pageerror',e=>stats.errors.push([id,e.message.slice(0,200)]))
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
 if(drawn){
  await pad.waitFor()
  const {x,y,width:w}=await pad.boundingBox()
  const touch=width===390?await p.context().newCDPSession(p):null
  for(let i=0;i<=26;i++){
   const a=2*Math.PI*i/26,X=x+w*(.5+.40*Math.cos(a)),Y=y+w*(.5+.26*Math.sin(a))
   if(touch)await touch.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[{x:X,y:Y}]})
   else {await p.mouse.move(X,Y);if(!i)await p.mouse.down()}
  }
  if(touch)await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await p.mouse.up()
 }else await l.press('End')
 await p.waitForTimeout(1700);report.direct=await read();await shot('direct')
 if(drawn){
  await p.locator('#moreTask').click()
  const [download]=await Promise.all([p.waitForEvent('download'),p.locator('#sceneSample').click()])
  const dest=out+'/'+id+'-sample.json'
  await download.saveAs(dest)
  const scene=JSON.parse(fs.readFileSync(dest))
  report.sample=scene.stimulus?.events?.length
  assert(report.sample>0,'no stroke')
 }
 if(drawn)await pad.press('Home');else await l.press('Home')
 await p.waitForTimeout(1200);report.reverse=await read()
 if(!drawn){
  const box=await l.boundingBox()
  if(box){
   const x=box.x+box.width*.5,y=box.y+box.height*.5
   await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+90,y-32,{steps:4});await p.keyboard.press('Escape');await p.mouse.up()
   await p.waitForTimeout(400);report.cancel=await read()
  }
 }
 await slider.press('End');await p.waitForTimeout(1300);report.slider=await read();await shot('slider')
 console.log(id,report.direct,report.reverse,report.cancel,report.slider)
 assert(report.direct[0]>65&&report.reverse[0]===0&&(drawn||report.cancel?.[0]===0)&&report.slider[0]===100,'operation mismatch')
 assert(parseFloat(report.direct[1].match(/[0-9.]+$/)?.[0])>.5,'follower')
 }catch(e){stats.errors.push([id,e.message.slice(0,220)])}
 await p.close()
 fs.writeFileSync(out+'/controls.json',JSON.stringify(stats,null,2))
 }
}finally{await b.close()}
console.log(stats.errors)
assert.equal(stats.errors.length,0)