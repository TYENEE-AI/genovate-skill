import fs from 'node:fs'
import path from 'node:path'
import {load,copy,save,read,validate,allowed} from './studio.mjs'
import {optional} from './artifact.mjs'
import {verifyLocks,locks} from './evolve.mjs'
import {preview,distance} from './concept.mjs'
import {requireThat as check} from './scene.mjs'
import {flags} from './features.mjs'
import {applyEdit,ruleEdits,protectedParts} from './variation.mjs'
import {proposals} from './modules.mjs'
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const median=a=>{const x=a.slice().sort((x,y)=>x-y);return (x[(x.length-1)>>1]+x[x.length>>1])/2}
// Normalize each image to its own bounding box using the same number of pixels per axis.
// A single scale factor preserves aspect. Keep absolute silhouettes as a separate measurement.
export function normalize(mask){
 const data=Buffer.from(mask,'base64'),pts=[]
 let l=64,r=0,t=64,b=0
 for(let i=0;i<4096;i++)if(data[i>>3]&(1<<(i&7))){
  const x=i%64,y=i>>6
  pts.push([x,y]);l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)
 }
 const buf=Buffer.alloc(512),s=60/Math.max(r-l+1,b-t+1)
 for(const [x,y] of pts){
  const x0=32+(x-(l+r+1)/2)*s,y0=32+(y-(t+b+1)/2)*s
  for(let j=Math.floor(y0);j<y0+s;j++)for(let k=Math.floor(x0);k<x0+s;k++){const q=j*64+k;buf[q>>3]|=1<<(q&7)}
 }
 return buf.toString('base64')
}
export function diff(a,b){
 const flipped=m=>{
  const d=Buffer.from(m,'base64')
  for(let j=0;j<512;j+=8){const row=d.subarray(j,j+8);row.reverse()
   for(let k=0;k<8;k++){let x=row[k];x=(x>>4)|(x<<4&240);x=((x&204)>>2)|((x&51)<<2);row[k]=((x&170)>>1)|((x&85)<<1)}
  }
  return d.toString('base64')
 }
 const scores=a.normal.map((x,i)=>Math.min(distance([x],[b.normal[i]]),distance([flipped(x)],[b.normal[i]])))
 return {outline:median(scores),fixed:distance(a.shot.masks,b.shot.masks),views:new Set(scores.flatMap((x,i)=>x>.095?[i%4]:[])).size}
}
export async function explore(v){
 check(flags().showcase96,'FEATURE_DISABLED','当前环境关闭多构型探索。')
 check(v.project&&v.out&&!fs.existsSync(v.out),'USAGE','explore --project PROJECT --out NEW [--request JSON]')
 const p=await load(v.project),space=optional(p.source,'design-space'),modules=optional(p.source,'modules')
 const request=v.request?read(v.request):{},tier=request.quality??'showcase',limit=tier==='standard'?3:Math.min(16,Math.max(8,request.count??10))
 const seed=request.seed??p.brief.seed
 check(['standard','showcase'].includes(tier)&&Number.isSafeInteger(seed)&&(request.count==null||Number.isSafeInteger(request.count)),'USAGE','检查候选数量、档位和种子')
 check(!path.resolve(v.out).startsWith(path.resolve(p.source)+path.sep),'USAGE','请将候选放在工程目录之外')
 let state=seed>>>0
 const rand=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296)
 const rules={...request,constraints:[...p.lineage?.constraints??[],...request.constraints??[]],preserve:[...p.lineage?.preserve??[],...request.preserve??[]],locks:[...p.lineage?.locks??[],...request.locks??[]]}
 const frozen=locks(p,rules),axes=space?.axes??Object.keys(p.config.traits).map(id=>({id,domain:'geometry'}))
 const open=axes.filter(a=>!frozen.has(a.id)&&(!request.mutable||request.mutable.includes(a.id)))
 const layouts=open.filter(a=>a.domain==='layout'&&a.values?.length),vary=open.filter(a=>a.domain==='geometry')
 const edits=modules&&!frozen.has('moduleGraph')&&flags().structure&&!request.mutable?proposals(modules,p.genome,{},'parent'):[]
 const principles=ruleEdits(p,p.genome).filter(x=>x.repairs[0].changed.every(k=>open.some(a=>a.id===k)))
 const pool=[],attempts=[],selected=[],started=performance.now()
 const make=async(genome,full)=>preview(p,genome,{layout:true,full,plan:{clip:p.config.clip,seconds:[0,p.config.stage[1],p.config.stage.at(-1)],skipFit:false}})
 for(let i=0;i<limit;i++){
  const row={id:'C'+String(i+1).padStart(2,'0')};attempts.push(row)
  try{
   let genome=structuredClone(p.genome)
   if(i&&i<=principles.length){
    genome=principles[i-1].genome;row.principle=principles[i-1].repairs[0]
   }else if(i){
    for(const a of layouts)genome[a.id]=(genome[a.id]+i)%a.values.length
    if(edits.length&&(!layouts.length||i%3===0))genome=applyEdit(modules,genome,edits[(i-1)%edits.length],protectedParts(p.source)).genome
    if(vary.length){
     for(let j=0;j<Math.min(2,vary.length);j++){
      const key=vary[(i+j)%vary.length].id,t=p.config.traits[key],n=t.min+(t.max-t.min)*(.06+.88*rand())
      genome[key]=t.kind==='integer'?Math.round(n):+n.toFixed(5)
     }
    }
   }
   validate(p,genome);verifyLocks(p,rules,genome)
   const shot=await make(genome,false);allowed(shot.metrics,rules.constraints)
   const label=row.principle?.label||layouts.map(a=>a.values[genome[a.id]]).join(' · ')||genome.moduleGraph?.map(x=>x.type).join(' / ')||'体量探索'
   const item={shot,normal:shot.masks.map(normalize),label,genome,row}
   row.layout=label;row.topology=shot.metrics.topology
   const nearest=pool.map(x=>diff(x,item)).sort((x,y)=>x.outline-y.outline)[0]
   if(nearest)row.nearest=nearest
   if(nearest&&(nearest.outline<.06||nearest.views<2)){row.rejected='近似轮廓';continue}
   pool.push(item)
  }catch(e){if(!e.code)throw e;row.rejected=e.message}
 }
 let refined=0
 while(pool.length&&selected.length<3&&refined++<6){
  function rank(x){
   if(!selected.length)return -attempts.indexOf(x.row)
   return Math.min(...selected.map(y=>diff(x,y).outline+(x.label===y.label?0:.35)))
  }
  const item=pool.sort((a,b)=>rank(b)-rank(a)).shift()
  try{
   const shot=await make(item.genome,true);allowed(shot.metrics,rules.constraints)
   item.row.finalMargin=shot.metrics.framing.minMargin
   item.shot=shot;item.normal=shot.masks.map(normalize)
   const d=selected.map(x=>diff(x,item))
   if(d.some(x=>x.outline<.06||x.views<2)){item.row.rejected='精建后相似';continue}
   item.row.compared=d;selected.push(item)
  }catch(e){if(!e.code)throw e;item.row.rejected=e.message}
 }
 check(selected.length,'NO_VARIATION','没有通过画面检查的构型，请检查运动范围和取景。')
 const root=path.resolve(v.out)
 check(!root.startsWith(path.resolve(p.source,'parts')+path.sep),'USAGE','输出到工程外')
 const cards=[]
 for(const x of selected){
  const d=path.join(root,x.row.id)
  copy(p.source,d);save(path.join(d,'parts/genome.json'),x.genome)
  const gray=await preview({...p,config:{...p.config,gray:true}},x.genome,{layout:true,full:true,plan:{clip:p.config.clip,seconds:[0,p.config.stage[1],p.config.stage.at(-1)]}})
  const imgs=x.shot.pictures.map(({png,t,view},j)=>'<figure><img data-gray="data:image/png;base64,'+gray.pictures[j].png+'" src="data:image/png;base64,'+png+'"><figcaption>'+esc(view)+' / '+t.toFixed(2)+' s</figcaption></figure>')
  cards.push('<section><h2>'+x.row.id+'　'+esc(x.label)+'</h2><p>'+esc(x.row.principle?.world??'')+'</p><div>'+imgs.join('')+'</div></section>')
 }
 const report={status:'awaiting_choice',quality:tier,seed,ms:Math.round(performance.now()-started),attempts,choices:selected.map(x=>x.row.id)}
 save(path.join(root,'explore.json'),report)
 fs.writeFileSync(path.join(root,'index.html'),'<!doctype html><meta charset=utf-8><meta name="viewport" content="width=device-width, initial-scale=1"><title>Genovate · 选形</title><style>body{max-width:960px;margin:auto;padding:4%;background:#f7f6f0;color:#18373a;font:15px system-ui}section{margin:3em 0;border-top:2px solid #006c68}div{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}figure{margin:0;text-align:center;background:#e3e5de}img{width:100%}figcaption{font:11px monospace;padding:5px}button{background:#16494a;color:white;border:0;border-radius:30px;padding:12px 22px}@media(max-width:580px){div{grid-template-columns:repeat(2,1fr)}}</style><h1>选择一种身体</h1><p>'+esc(p.brief.prompt)+'</p><button onclick="for(const i of document.images){const a=i.src;i.src=i.dataset.gray;i.dataset.gray=a}">切换灰模</button>'+cards.join(''))
 return {...report,page:path.join(root,'index.html')}
}