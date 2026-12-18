import {flags} from './features.mjs'
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
const file=p=>fileURLToPath(new URL(p,import.meta.url))
const html=fs.readFileSync(file('viewer/index.html'),'utf8').replace('</style>',()=>fs.readFileSync(file('viewer/field.css'),'utf8')+'</style>')
const license=fs.readFileSync(file('../THIRD_PARTY_NOTICES.md'),'utf8')+'\n'+fs.readFileSync(new URL('../LICENSE',import.meta.resolve('three')),'utf8')
async function runtime(define){
 return (await build({define:{__AUDIT__:"false",...define},entryPoints:[file('viewer/view.mjs')],bundle:true,write:false,legalComments:'inline',minify:true})).outputFiles[0].text
}
export async function viewerSDK(){
 const program=await runtime({__LIVE__:'true',__GRIPS__:'true',__GUIDE__:'true',__COLONY__:'true'})
 const template=html.slice(0,html.indexOf('<script id="config"'))
  .replace('<header>GENOVATE','<header>').replace('</style>','body header:before,body #save,body #refineRequest,body #refineGroup{display:none!important}body header{justify-content:flex-end!important}</style>')+'</body></html>'
 const {createViewer}=await import('./viewer/embed.mjs')
 return 'const GenovateViewer=('+createViewer.toString()+')('+JSON.stringify({template,program,defaults:flags()})+');\n'+
  'globalThis.GenovateViewer=GenovateViewer;\n/* '+license.replaceAll('*/','* /')+' */'
}
export async function pack(bytes,viewer){
  const enabled={...flags(),...viewer.features}
  const define={__AUDIT__:String(viewer.auditOnly===true),__LIVE__:String(Boolean(enabled.live&&viewer.behavior)),__GRIPS__:String(Boolean(enabled.handles&&viewer.artifact?.handles?.length)),__GUIDE__:String(Boolean(enabled.guide&&viewer.guide))}
  define.__COLONY__=String(!!viewer.behavior?.drive?.mechanisms.some(m=>m.type==='mantle'&&m.design))
  const js=await runtime(define)
  const payload=JSON.stringify({...viewer,enabled}).replaceAll('<','\\u003c')
  return {html:html.replace('@@MODEL@@',()=>bytes.toString('base64')).replace('@@CONFIG@@',()=>payload)
    .replace('@@CODE@@',()=>js.replaceAll('</script','<\\/script'))+'\n<!-- '+license.replaceAll('--','—')+' -->',license}
}
