import {gzipSync} from 'node:zlib'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
import {load,read} from './studio.mjs'
import {digest} from './session.mjs'
import {bake,writeGLB,requireThat as check} from './scene.mjs'
import {construct} from './project.mjs'
// Opt-in material-free proxies. No candidate JS or evaluation code is shipped to the browser.
export async function playground({run,round}){
 const s=read(path.join(run,'run.json')),r=s.rounds.find(x=>x.key===(round??s.current))
 check(r&&/^R\d+$/.test(r.key),'USAGE','请选择现有轮次。')
 const p=await load(path.join(run,'project'))
 check(s.source===digest(p,s.digestVersion),'STALE_CHOICE','请恢复原工程。')
 const {clip,view}=r.obs.plan,cards=[]
 for(const id of [...r.parents,...r.shown]){
   const genome=s.nodes.find(n=>n.id===id).genome
   const brief=structuredClone(p.brief);brief.behavior.sampleHz=12
   const {ctx:c,viewer}=await construct(p,brief,genome,{proxy:true})
   const anim=bake(c,viewer,brief).find(x=>x.name===clip)
   check(anim,'NO_ADAPTER','缺少该观察动作。')
   const mats=new Map()
   c.root.traverse(o=>{
     if(!o.isMesh)return
     if(!mats.has(o.material))mats.set(o.material,c.mat(o.material.color,.12,.54))
     o.material=mats.get(o.material)
   })
   const glb=await writeGLB(c.root,anim)
   check(glb.length<=8*1024**2,'BUDGET_LIMIT','预览过大，请保留静帧比较。')
   const preview=read(path.join(run,r.parents.includes(id)?'rounds/'+r.key+'/anchor-'+id+'.json':'nodes/'+id+'/preview.json'))
   cards.push({id,name:r.parents.includes(id)?'亲本 '+id:String(r.shown.indexOf(id)+1)+' 号',d:anim.duration,glb:gzipSync(glb,{level:4}).toString('base64'),image:preview.pictures.find(x=>x.clip===clip)?.png})
 }
 const file=path.join(run,'rounds',r.key,'motion.html')
 const js=(await build({entryPoints:[fileURLToPath(new URL('viewer/sync.mjs',import.meta.url))],bundle:true,minify:true,write:false,legalComments:'inline'})).outputFiles[0].text
 const data=JSON.stringify({cards,span:p.config.span,center:p.config.center,view,clip}).replaceAll('<','\\u003c')
 const license=fs.readFileSync(new URL('../LICENSE',import.meta.resolve('three')),'utf8')
 const html=`<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>同台看动作 · Genovate</title><style>
 *{box-sizing:border-box}body{background:#f4f3ee;color:#163336;font:15px system-ui;margin:3% auto;max-width:1250px;padding:0 16px}a{color:inherit}button,select{background:white;color:inherit;font:inherit;border:1px solid #bec7bf;padding:10px;border-radius:10px}button[aria-pressed=true],#play{background:#154b45;color:white}header,footer{display:flex;align-items:center;flex-wrap:wrap;gap:10px}h2{margin-right:auto;font-weight:500}main{position:relative;display:grid;grid-template-columns:repeat(auto-fit,minmax(28%,1fr));gap:6px;margin:15px 0}article{position:relative;text-align:center;height:min(30vh,27vw);background:#e6e6de;border-radius:12px}img{height:100%;max-width:100%;object-fit:contain}article button{position:absolute;top:3%;left:3%;z-index:2;font-size:13px}canvas{position:absolute;inset:0;pointer-events:none}input{accent-color:#15564b;flex:1;min-width:110px;height:35px}output{font-variant-numeric:tabular-nums}main.solo{grid-template-columns:1fr}main.solo article{height:54vh}@media(max-width:650px){main{grid-template-columns:1fr 1fr}article{height:23vh}article button{padding:6px;font-size:11px}}
 </style><header><h2>同台看动作</h2><a href="index.html">返回选择</a></header><div id="note">点编号可单看。固定镜头，简化材质和细节。按秒比较时，先结束的作品停在末帧。</div><main></main><footer><button id="play">播放</button><input aria-label="比较进度" type="range" value="0" min="0" max="1000"><output></output><select aria-label="比较方式"><option>同一秒</option><option>同一进度</option></select><button id="all">全部同看</button></footer><script type="application/json" id="data">${data}</script><script>${js.replaceAll('</script','<\\/script')}</script><!-- ${license} --></html>`
 fs.writeFileSync(file+'.part',html);fs.renameSync(file+'.part',file)
 const choice=path.join(path.dirname(file),'index.html')
 const original=fs.readFileSync(choice,'utf8')
 if(!original.includes('href="motion.html"'))fs.writeFileSync(choice,original.replace('<h1>','<a style="color:inherit" href="motion.html">同台看动作 ↗</a><h1>'))
 return {page:file,status:'passed',clip,count:cards.length,bytes:Buffer.byteLength(html)}
}
