import * as T from 'three'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {colony} from '../generators/colony.mjs'
import {adapt,compare} from '../shared/adapt.mjs'
import {drivePose,evaluateDrive} from '../shared/drive.mjs'
import {worlds} from '../shared/world.mjs'
import {taste,prefer,interpret,describeTaste,tailor,labels} from '../shared/taste.mjs'
const el=id=>document.getElementById(id)
const link=(filename,blob)=>{
 const url=URL.createObjectURL(blob),a=document.createElement('a')
 a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000)
}
export function template(){
 const shell=document.documentElement.cloneNode(true)
 shell.querySelector('#model').textContent=''
 shell.querySelector('#config').textContent=''
 return shell
}
function generate(genome,duration){
 const root=new T.Group(),parts=[],byName=new Map()
 let edges
 function put(o,p,id){o.name=id;p.add(o);byName.set(id,o);return o}
 const {drive,viewer}=colony({T,root,genome,duration,
  add:(p,id)=>put(new T.Group(),p,id),mesh:(p,id,g,m)=>put(new T.Mesh(g,m),p,id),
  mat:(color,metalness,roughness,emissive=0)=>new T.MeshStandardMaterial({color,metalness,roughness,emissive,side:T.DoubleSide}),
  describe:p=>p.edges?edges=p.edges:parts.push(p)})
 for(const p of parts)if(drive.joints[p.id])p.joint=drive.joints[p.id]
 return {drive,root,byName,viewer,parts,edges}
}
function projectPreview(stage,input,renderer,cam){
 const {root,drive,byName}=stage
 for(const [k,v] of Object.entries(drivePose(drive,input))){
  const [id,path]=k.split('.');byName.get(id)[path].fromArray(v)
 }
 const scene=new T.Scene(),sun=new T.DirectionalLight(0xd2ffff,2.3)
 sun.position.set(4,6,3);scene.add(root,new T.HemisphereLight(0xffffff,0x435c74,1.9),sun)
 const camera=cam.clone();camera.clearViewOffset();camera.aspect=1.28;camera.zoom=1.19;camera.updateProjectionMatrix()
 camera.position.set(2,2,13);camera.lookAt(0,0,0)
 renderer.render(scene,camera)
 const img=new Image();img.src=renderer.domElement.toDataURL();img.alt='同一压力下的三维候选'
 root.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
 return img
}
async function documentFor(shell,base,tree,duration){
 const entry=tree.nodes[tree.current]
 const {root,drive,viewer,parts,edges}=generate(entry.design,duration)
 const clip=viewer.defaultClip,times=Array.from({length:Math.round(duration*30)+1},(_,i)=>Math.min(i/30,duration))
 const samples=times.map(t=>evaluateDrive(drive,clip,t/duration))
 const tracks=Object.keys(samples[0]).map(k=>{
  const Track=k.endsWith('.quaternion')?T.QuaternionKeyframeTrack:T.VectorKeyframeTrack
  return new Track(k,times,samples.flatMap(x=>x[k]))
 })
 const animation=new T.AnimationClip(clip,duration,tracks)
 const result=await new GLTFExporter().parseAsync(root,{binary:true,animations:[animation],trs:true})
 const bytes=new Uint8Array(result)
 let raw=''
 for(let i=0;i<bytes.length;i+=24576)raw+=String.fromCharCode(...bytes.subarray(i,i+24576))
 const handles=drive.handles.map(h=>({...h,clips:[clip],control:'drive_'+clip}))
 viewer.actions[0].control={...base.actions[0].control,affected:[...new Set(tracks.map(t=>t.name.split('.')[0]))]}
 const config={...base,...viewer,poster:undefined,guide:undefined,lineage:tree,
  artifact:{...base.artifact,parts,edges,handles},behavior:{...base.behavior,drive,inputs:drive.inputs}}
 shell.querySelector('#model').textContent=btoa(raw)
 shell.querySelector('#config').textContent=JSON.stringify(config).replaceAll('<','\\u003c')
 const notice=[...document.childNodes].filter(n=>n.nodeType===8).map(x=>'<!--'+x.data+'-->').join('')
 return new Blob(['<!doctype html>',shell.outerHTML,notice],{type:'text/html;charset=utf-8'})
}
export function lineage({cfg,m,host,cam,shell,mark,recall,visit,read,play}){
 const tree=structuredClone(cfg.lineage??{schema:'genovate.lineage/1',seed:cfg.seed,current:0,nodes:[{title:'冰下初代',design:m.design}]})
 const active=tree.nodes[tree.current]
 const d=document.createElement('dialog');d.id='branch'
 d.innerHTML=`<form method="dialog"><button aria-label="关闭" id="closeTree">返回作品</button></form>
 <h2>沿此形态继续</h2><p id="inherit"></p><div id="treeStrip"></div>
 <div class="world-line"><button id="keepOutline">保留轮廓</button><button id="lessFilm">少一点半透</button><button id="different">换个方向</button></div>
 <details id="taste"><summary>沿用外形、动作或材质</summary>
 <div id="samples"></div>
 <div class="world-line"><select id="prefScope" aria-label="沿用范围"><option value="branch">本分支</option><option value="once">仅下一轮</option><option value="project">整个项目</option></select>
 <input id="opinion" placeholder="第一版造型，第三版动作，别像花" maxlength="240" aria-label="偏好">
 <button id="applyPref">采用</button><button id="suspend">临时停用</button><button id="forget">清空偏好</button></div>
 <div id="used"></div></details><p id="tasteLine"></p>
 <div class="world-line"><select aria-label="目标世界" id="destination"></select><button id="visit">先体验原个体</button><button id="variants">比较三稿</button></div>
 <div id="offspring"></div><p id="genNote" role="status"></p>
 <button id="archive">保存可重开网页</button> <button id="exportTree">下载谱系</button>`
 document.body.append(d)
 const dest=el('destination')
 for(const [id,w] of Object.entries(worlds))dest.add(new Option(w.title,id))
 let bookmark,round=tree.current,busy=false,saved,visitor=false
 const status=s=>el('genNote').textContent=s
 let once={}
 function clearCards(){el('offspring').replaceChildren();round=tree.current;el('variants').textContent='比较三稿'}
 function refresh(){
  clearCards()
  const effective=taste(tree,once)
  el('tasteLine').textContent=effective.pause?.value?'本轮暂停偏好':describeTaste(effective)
  el('used').replaceChildren()
  const notes=[...tree.unmapped??[],...active.unmapped??[],...once.unmapped??[]]
  if(notes.length)el('used').append('已记为文字，尚未应用 · '+notes.join('、'))
  for(const [key,x] of Object.entries(effective)){
   const b=document.createElement('button');b.textContent='忘记 · '+labels[key];b.title=x.text
   b.onclick=()=>{const source=once[key]?once:active.preferences?.[key]?active.preferences:tree.preferences;delete source[key];refresh()}
   el('used').append(b)
  }
  el('suspend').textContent=effective.pause?.value?'恢复偏好':'临时停用'
 }
 for(const [id,key,value] of [['keepOutline','silhouette',tree.current],['lessFilm','translucent',false],['different','strange',true]]){
  el(id).onclick=()=>{prefer(tree,once,{key,value,scope:el('prefScope').value,text:el(id).textContent});refresh();branch()}
 }
 el('applyPref').onclick=()=>{
  try{
   const unknown=interpret(tree,once,el('opinion').value,el('prefScope').value);refresh()
   status(unknown.length?'已记为文字，尚未应用 · '+unknown.join('、'):'请核对识别到的偏好。')
  }catch(e){status(e.message)}
 }
 el('forget').onclick=()=>{delete active.preferences;delete tree.preferences;delete tree.unmapped;delete active.unmapped;once={};el('opinion').value='';refresh()}
 el('suspend').onclick=()=>{if(once.pause)delete once.pause;else once.pause={value:true};refresh()}
 el('taste').ontoggle=()=>{
  if(!el('taste').open||el('samples').children.length)return
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true});renderer.setSize(144,112)
  try{
   for(const [i,n] of tree.nodes.entries()){
    const block=document.createElement('div')
    block.append(projectPreview(generate(n.design,read().d),{...mark().input,world:dest.value},renderer,cam),'第 '+(i+1)+' 版')
    for(const key of ['silhouette','motion','material']){
     const b=document.createElement('button');b.textContent='用'+labels[key]
     b.onclick=()=>{prefer(tree,once,{key,value:i,scope:el('prefScope').value});refresh()}
     block.append(b)
    }
    el('samples').append(block)
   }
  }finally{renderer.dispose();renderer.forceContextLoss()}
 }
 const save=()=>{if(!visitor)active.mark=bookmark}
 async function load(next,download=false){
  if(busy)return
  busy=true;status('正在写入完整几何与动画…')
  try{
   const blob=await documentFor(shell,cfg,next,read().d)
   if(download){link('genovate-'+next.current+'.html',blob);status('已写入当前状态和各代设计。')}
   else location.assign(URL.createObjectURL(blob))
  }catch(e){status('生成失败，保留原作品。'+e.message)}
  finally{busy=false}
 }
 function branch(){
  const target=dest.value,box=el('offspring')
  box.replaceChildren()
  const pref=taste(tree,once)
  const choices=adapt(active.design,bookmark,target,round++).map(c=>tailor(tree,c,pref))
  if(pref.strange?.value&&!pref.pause?.value&&choices.length>1)choices.unshift(choices.pop())
  once={}
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true});renderer.setSize(320,250)
  try{
   for(const [i,c] of choices.entries()){
    const btn=document.createElement('button');btn.className='chooseBud'
    const input={...mark().input,world:target}
    const img=projectPreview(generate(c.design,read().d),input,renderer,cam)
    const comparison=compare(active.design,c.design,input)
    const text=comparison.map((x,i)=>['原件','只改形态','协同'][i]+' '+x.opening+' / '+x.exposure+' / '+x.signalMs+' / '+(x.restoreMs??'>2100')).join('\n')
    btn.append(img,c.title,document.createElement('br'),text,document.createElement('br'),'选择并继续 →')
    btn.onclick=()=>{
     save()
     const next=structuredClone(tree)
     next.current=next.nodes.length
     next.nodes.push({...c,parent:tree.current,comparison,input,preferences:structuredClone(active.preferences)})
     load(next)
    }
    box.append(btn)
   }
  }finally{renderer.dispose();renderer.forceContextLoss()}
  status(choices.length?'每稿依次为原型、仅改形态、联合改造。依次看开口、受刺激面积代理、传播与回弹时长（毫秒）。点击选择，未选择不产生后代。':'当前保护范围内没有可接入的端点。')
  el('variants').textContent='换一批'
 }
 el('variants').onclick=branch
 dest.onchange=()=>{el('offspring').replaceChildren();status('先试新环境或生成候选。')}
 el('visit').onclick=()=>{
  if(!visitor){saved=bookmark;save()}
  visitor=true;d.close();visit(dest.value)
  el('keepForm').textContent='比较后代 · 返回原境'
 }
 el('archive').onclick=()=>{save();load(tree,true)}
 el('exportTree').onclick=()=>{save();link('lineage.json',new Blob([JSON.stringify(tree,null,2)],{type:'application/json'}))}
 el('keepForm').onclick=()=>{
  play(false)
  bookmark=visitor?saved:mark()
  const strip=el('treeStrip');strip.replaceChildren()
  tree.nodes.forEach((n,i)=>{
   const b=document.createElement('button');b.textContent=i+' · '+n.title
   b.disabled=i===tree.current&&!visitor
   b.onclick=()=>{
    if(i===tree.current){recall(saved);visitor=false;el('keepForm').textContent='沿此形态继续';d.close();return}
    save();load({...tree,current:i})
   }
   strip.append(b)
  })
  dest.value=visitor?mark().world:bookmark.world==='iceSea'?'cave':bookmark.world
  el('inherit').textContent='第 '+tree.current+' 个节点 · '+worlds[bookmark.world].title+' · 膜收拢 '+Math.round(bookmark.silhouette.contraction*100)+'%。'+(bookmark.world==='iceSea'?'将收拢量拟合为静息轮廓，':'沿用原静息轮廓，')+'保留主孔和光囊相对次序。剥层、镜头和瞬时刺激只存入书签。'
  refresh()
  status('可以直接保存这一刻，也可以先让当前个体体验新世界。')
  d.showModal()
 }
 if(active.mark)recall(active.mark)
}
