// Run against the standalone file exactly as delivered. No audit globals.
import path from 'node:path'
import {pathToFileURL} from 'node:url'
export async function playbackCheck(browser,a,timeout=20000){
 const p=await browser.newPage({offline:true,reducedMotion:'reduce'}),errors=[]
 const report={gesture:null,assembly:false,offline:true}
 try{
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,450))})
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('external request')})
  p.setDefaultTimeout(timeout)
  await p.goto(pathToFileURL(path.join(a.product,'index.html')).href)
  const t=a.viewer.sceneTask,control=p.locator('#fieldPosition'),face=p.locator('#surfaceGrip')
  await p.locator('#moreTask').waitFor()
  if(t.responds){
   if(t.interaction?.channel&&await face.isVisible()){
    const prev=await face.getAttribute('aria-pressed')
    await face.press('End')
    await p.waitForFunction(()=>document.querySelector('#surfaceGrip').getAttribute('aria-pressed')==='true')
    await face.press('Home')
    await face.press('Enter')
    if(prev==='true')await face.press('Enter')
    report.gesture=t.interaction.channel
   }
   if(await control.isVisible()){
    const start=await control.inputValue()
    await control.press(+start>50?'Home':'End')
    report.input=[start,await control.inputValue()]
    if(start===report.input[1])throw Error('NO_INPUT')
    report.gesture??=await control.getAttribute('aria-label')
   }
   if(!report.gesture)throw Error('PRIMARY_GESTURE_REQUIRED')
  }
  if(a.viewer.inspectionPlan?.global){
   await p.locator('#whole').click()
   await p.waitForFunction(()=>+document.querySelector('#amount').value===1000)
   await p.locator('#assemble').click()
   await p.waitForFunction(()=>document.body.classList.contains('onSite')&&!document.body.classList.contains('overview'))
   if(report.input&&await control.inputValue()!==report.input[1])throw Error('RESTORE_FAILED')
   report.assembly=true
  }
  await p.locator('#moreTask').click()
  await p.locator('#basicView').click()
  if(errors.length)throw Error(errors[0])
  return report
 }finally{await p.close()}
}
