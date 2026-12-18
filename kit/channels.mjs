export function channelState(a,source='init',{t=0,u,playing=false,reduced=false,mode='clip'}={}){
 const c=a.control,p=c.input,d=p.at(-1)[1]
 if(['init','reset','switch'].includes(source))t=timeAt(c,c.default,p[c.branch??0][1])
 else if(source==='trigger')t=reduced?(a.peakSec??d/2):(a.startSec??0)
 else if(u!=null)t=timeAt(c,Math.max(0,Math.min(1,u)),t)
 if(!Number.isFinite(t))throw Error('Invalid playhead')
 t=Math.max(0,Math.min(t,d))
 const i=p.findIndex(x=>x[1]>t)
 return {tSec:t,u:inputAt(c,t),branch:i<0?p.length-2:Math.max(0,i-1),source,playing,mode}
}
// Time in seconds is authoritative. Environmental inputs have an optional unloading branch.
export function prepareChannels(viewer,clips,parts){
 const test=(ok,reason)=>{if(!ok)throw Object.assign(Error(reason),{code:'ACTION_INVALID',exit:4})}
 const lab=viewer.lab
 if(lab){
   test(lab.markers?.length&&lab.markers.every(x=>parts.has(x.part)&&x.label&&(x.vertex==null||Number.isInteger(x.vertex)&&x.vertex>=0&&x.vertex<parts.get(x.part).geometry?.attributes.position.count))&&
     [...lab.shells??[],...lab.section??[]].every(x=>parts.has(x)),'观察部件不存在')
 }
 for(const [i,a] of viewer.actions.entries()){
   const clip=clips[i],d=clip.duration,c=a.control??={}
   c.range??=[0,100];c.unit??='%';c.label??=viewer.locale?.startsWith('en')?'Phase':'动作进度'
   c.input??=[[0,0],[1,d]]
   c.default??=0;c.loop??=true
   const beats=a.beats??(i===0?viewer.beats:null)
   c.events??=beats??[[0,a.label]]
   c.affected=[...new Set(clip.tracks.map(t=>t.name.split('.')[0]))]
   test(Array.isArray(c.range)&&c.range.length===2&&c.range.every(Number.isFinite)&&typeof c.unit==='string'&&typeof c.label==='string'&&Number.isFinite(c.default)&&typeof c.loop==='boolean','控制单位或范围无效')
   const [l,h]=c.range
   test(Number.isFinite(l+h)&&h>l&&c.default>=0&&c.default<=1&&c.input.length>=2&&
     c.input.every(([u,t],i,v)=>Number.isFinite(u+t)&&u>=0&&u<=1&&t<=d&&(i?t>v[i-1][1]&&u!==v[i-1][0]:t===0&&u===0))&&
     c.input.at(-1)[1]===d&&c.input.some(([u])=>u===1)&&c.events.every(([t,s],i,v)=>t>=0&&t<=d&&(!i||t>v[i-1][0])&&s),'控制曲线或事件无效 '+a.id)
   if(c.branch!=null)test(Number.isInteger(c.branch)&&c.branch>=0&&c.branch<c.input.length-1&&(c.default-c.input[c.branch][0])*(c.default-c.input[c.branch+1][0])<=0,'初始分支无效')
 }
}
export function inputAt(c,t){
 const p=c.input
 for(let i=1;i<p.length;i++){
   const [u,a]=p[i-1],[v,b]=p[i]
   if(t<=b)return u+(v-u)*Math.max(0,(t-a)/(b-a))
 }
 return p.at(-1)[0]
}
export function timeAt(c,u,from=0){
 const p=c.input
 // Keep the active branch on partial reversals. At a turning point take the next branch.
 let best,score=Infinity
 if(from===p.at(-1)[1]&&p.at(-1)[0]===0)from=0
 for(let i=1;i<p.length;i++){
   const [x,a]=p[i-1],[y,b]=p[i]
   if((u-x)*(u-y)>0)continue
   const t=a+(b-a)*(u-x)/(y-x)
   const cost=from>=a&&from<b?-1:Math.abs(from-t)
   if(cost<score){best=t;score=cost}
 }
 return best
}
