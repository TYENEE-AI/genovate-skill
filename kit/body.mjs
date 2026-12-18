// Optional coordinator. A clip has one writer. No second clock in the exported page.
import {flags} from './features.mjs'
const ok=(v,s)=>{if(!v)throw Object.assign(Error(s),{code:'BODY_INVALID',exit:4})}
export function compileBody(ctx,result,body){
 if(!body)return
 const v=result.viewer
 const has=id=>ctx.parts.has(id)
 ok(body.schema==='genovate.body/1'&&has(body.root)&&body.chain?.every(has)!==false,'请指定有效的身体根和关节链。')
 const bindings=result.motions??{},names=new Set()
 for(const a of body.clips){
  ok(!names.has(a.name)&&a.duration>0&&Number.isFinite(a.duration),'片段名重复或时长错误。')
  names.add(a.name)
  if(bindings[a.name]){
   ok(a.name===v.defaultClip?!ctx.channels.length:!ctx.extra.some(x=>x.name===a.name),'同一片段不能同时由两个动作求值器写入。')
   if(a.name===v.defaultClip)bindings[a.name]()
   else ctx.motion(a.name,a.duration,bindings[a.name])
  }
 }
 const clips=[{name:v.defaultClip,duration:ctx.duration},...ctx.extra]
 ok(body.clips.length===clips.length,'动作表和模型片段个数不一致。')
 v.actions??=[]
 for(const [i,a] of body.clips.entries()){
  ok(a.name===clips[i].name&&clips[i].duration===a.duration&&(!a.returnTo||names.has(a.returnTo)&&!a.loop),'检查片段顺序、时长和返回动作 '+a.name)
  const events=(body.events??[]).filter(e=>e.clip===a.name),label=a.label??a.name
  const action=v.actions[i]??={clip:a.name,label,id:'action'+i,feedback:a.feedback??label,startSec:0,peakSec:events[0]?.at??a.duration/2}
  ok(action.clip===a.name&&(a.loop==null||action.control?.loop==null||a.loop===action.control.loop),'片段与播放模式冲突 '+a.name)
  action.beats??=(i?null:v.beats)??[[0,label],...events.filter(e=>e.at>0&&e.at<a.duration).map(e=>[e.at,e.type])]
  if(a.loop!=null)(action.control??={}).loop=a.loop
  if(a.returnTo)action.returnTo=a.returnTo
  if(a.sync)action.sync=a.sync
 }
 for(const e of body.events??[])ok((e.part==null||has(e.part))&&e.at>=0&&e.at<=clips.find(a=>a.name===e.clip)?.duration&&e.type,'事件缺少节点或发生在片段之外。')
 for(const c of body.contacts??[])ok(c.length===3&&c.every(has)&&ctx.parts.get(c[2]).parent===ctx.parts.get(c[1])&&ctx.parts.get(c[1]).parent===ctx.parts.get(c[0]),'请按父子顺序给出两节肢体与末端。')
 if(flags().body95)v.body=body
}