import {requireThat as check} from './scene.mjs'
import {matchRecipe} from './craft12.mjs'
import {observations} from './observations.mjs'
import {worlds} from './shared/world.mjs'
// A design declares which geometry and control variables each habitat can change.
// Untrusted requests only select among these directions. Never copy request code.
export function withWorld(p,r){
 const e=r.environment
 if(!e)return r
 const ref=r.source
 check(!ref||ref.project===p.brief.id&&ref.revision===p.brief.revision&&(!ref.node||ref.node===p.lineage?.node),'STALE_CHOICE','请回到保存环境的版本再继续。')
 check(Object.hasOwn(worlds,e.world)&&Math.abs(e.x)<=1&&e.strength>0&&e.strength<=1,'USAGE','请选择一个仍在作用的环境。')
 const rule=p.config.environments?.[e.world]
 check(rule,'NO_ADAPTER','已保留刺激条件。需要先给这件作品标出可适应的结构和行为性状。')
 const direction={...rule.body,...rule.control,...(e.x<0?rule.left:rule.right)}
 const blocked=new Set([...r.preserve??[],...r.locks?.map(x=>x.path)??[]])
 const mutable=Object.keys(direction).filter(k=>!blocked.has(k)&&(!r.mutable||r.mutable.includes(k))&&(!r.behaviorOnly||p.config.behaviorTraits?.includes(k)))
 check(mutable.length,'LOCK_CONFLICT','环境可能影响的部位都已锁定。')
 return {...r,mutable,direction:Object.fromEntries(mutable.map(k=>[k,direction[k]])),worldNote:worlds[e.world].title+' · '+rule.tradeoff}
}
export function graft(p,b,genome,op,proof){
 check(op.source?.role&&op.source.port&&op.target&&op.recipe,'PORT_MISMATCH','请选择来源和受体端口')
 const read=rules=>matchRecipe((rules??[]).filter(x=>x.recipe===op.recipe),op.source)
 const rule=read(b.genome.craft)??read(b.brief.design?.craft)
 const target=p.config.ports?.filter(x=>x.id===op.target&&x.role===op.source.role&&x.port===op.source.port&&x.accept?.includes(op.recipe))
 check(rule&&target?.length===1,'PORT_MISMATCH','需要唯一同源端口及受体支持的制作方法。')
 const port=target[0],next={module:port.id,role:port.role,port:port.port,side:port.side,recipe:op.recipe}
 for(const [name,[lo,hi]] of Object.entries(port.parameters??{})){
  const v=rule[name]
  check(Number.isFinite(v)&&v>=lo&&v<=hi,'PORT_MISMATCH','制作参数超出受体范围 '+name)
  next[name]=v
 }
 genome.craft=[...(genome.craft??[]).filter(x=>x.module!==port.id||x.port!==port.port),next]
 proof.craft={source:b.brief.id,role:port.role,port:port.port,target:port.id,recipe:next.recipe}
 return '在 '+port.id+' 重建 '+next.recipe
}
function lag(actual,names){
 const [a,b]=names.map(k=>actual.motion[k])
 check(a&&b&&a.unit===b.unit&&b.onset-a.onset>Math.max(a.step,b.step),'PORT_MISMATCH','成品没有可区分的感知和跟随事件。')
 return +(b.onset-a.onset).toFixed(6)
}
export function borrowDelay(p,b,model,g,op,proof){
 const target=p.config.delayPort,src=b.config.delayPort
 check(src?.tracks?.length===2&&target?.tracks?.length===2&&target.key&&src.role===target.role&&p.config.behaviorTraits?.includes(target.key),'PORT_MISMATCH','需要匹配的感知与从动端口。')
 const clip=model.animations.find(x=>x.name===b.config.clip)
 check(clip,'PORT_MISMATCH','供体缺少对应成品动作')
 const measured=lag(observations(model.scene,clip),src.tracks)
 const {min,max}=p.config.traits[target.key]
 check(measured>=min&&measured<=max,'MOTION_UNREACHABLE','供体延迟超出接收范围。')
 g[target.key]=measured
 proof.delay={source:b.brief.id,tracks:target.tracks,sourceTracks:src.tracks,measured,key:target.key}
 return '借用感知延迟 '+measured+' 秒'
}
export function verifyDelay(proof,actual){
 const row=proof?.delay
 if(!row)return
 const value=lag(actual,row.tracks)
 const tolerance=Math.max(...row.tracks.map(k=>actual.motion[k].step))*1.51
 check(Math.abs(value-row.measured)<=tolerance,'MOTION_UNREACHABLE','从动实测延迟与供体差别超过采样容差。')
 Object.assign(row,{value,tolerance})
}
