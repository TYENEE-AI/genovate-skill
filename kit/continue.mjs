import fs from 'node:fs'
import path from 'node:path'
import {read,save} from './studio.mjs'
import {mechanism} from './shared/adapt.mjs'
import {rewrite} from './shared/organism.mjs'
import {isDeepStrictEqual as same} from 'node:util'
import {worlds} from './shared/world.mjs'
import {projectShape} from './shared/taste.mjs'
const check=(ok,message)=>{if(!ok)throw Object.assign(Error(message),{code:'LINEAGE_INVALID'})}
export function resumeColony({request,out,id}){
 check(request&&out&&!fs.existsSync(out),'请指定下载的谱系和新的项目目录')
 check(fs.statSync(request).size<4*1024*1024,'谱系文件过大')
 const tree=read(request)
 if(id!=null)tree.current=Number(id)
 check(tree.schema==='genovate.lineage/1'&&Number.isInteger(tree.current)&&Array.isArray(tree.nodes)&&tree.nodes.length<=128&&Number.isSafeInteger(tree.seed)&&tree.nodes[tree.current],'谱系缺少可重开节点')
 for(const [i,n] of tree.nodes.entries()){
  check(n.design?.adapter==='colony@1'&&typeof n.title==='string','仅支持群落构造器')
  mechanism(n.design)
  if(i){
   check(Number.isInteger(n.parent)&&n.parent>=0&&n.parent<i,'祖先缺失')
   const parent=tree.nodes[n.parent].design
   check(Array.isArray(n.ops)&&n.ops.length<=6,'修改记录超出单次限制')
   const graph=rewrite(parent.graph,n.ops)
   if(n.profile){
    check(Number.isInteger(n.profile.source)&&n.profile.source>=0&&n.profile.source<i&&Array.isArray(n.profile.locks),'外形来源无效')
    projectShape(graph,tree.nodes[n.profile.source].design,n.profile.locks)
   }
   check(same(graph,n.design.graph),'修改记录与实际形态不一致')
  }
  const b=n.mark
  if(b){
   check(b.seed===tree.seed&&b.node===i&&Object.hasOwn(worlds,b.world)&&b.time>=0&&b.time<=8&&b.input?.world===b.world,'书签归属不符')
   check([b.observation.camera,b.observation.target].every(v=>v.length===3&&v.every(Number.isFinite))&&[0,1,2].includes(b.observation.layer),'观察状态不完整')
  }
 }
 const n=tree.nodes[tree.current]
 const brief={schemaVersion:'1.0',id:'colony-'+tree.current,revision:tree.current+1,parentRevision:n.parent==null?null:n.parent+1,
  prompt:n.title,preserve:['中央孔隙','既有光囊次序'],avoid:['花瓣'],seed:tree.seed,
  behavior:{verb:'Respire',durationSec:8,sampleHz:30,trigger:'respond'},delivery:{profile:'standard',locale:'zh-CN'}}
 fs.mkdirSync(path.dirname(path.resolve(out)),{recursive:true})
 const tmp=fs.mkdtempSync(out+'.stage-')
 try{
  save(path.join(tmp,'brief.json'),brief)
  save(path.join(tmp,'parts/genome.json'),n.design)
  save(path.join(tmp,'parts/branches.json'),tree)
  fs.writeFileSync(path.join(tmp,'design.mjs'),'export const build=c=>c.colony()\n')
  fs.renameSync(tmp,out)
 }finally{if(fs.existsSync(tmp))fs.rmSync(tmp,{recursive:true,force:true})}
 return {status:'ready_for_edit',project:path.resolve(out),node:tree.current,world:n.design.world}
}
