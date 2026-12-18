// Explicit decisions belong to a tree. A branch inherits a snapshot only at
// acceptance. One-turn exceptions never become defaults on the new branch.
export const labels={translucent:'半透明薄膜',silhouette:'外形',motion:'动作',material:'材质',soft:'弱化机械感',noPetals:'减少花瓣感',strange:'更陌生',pause:'暂停偏好'}
export function taste(tree,once={}){
 const active=tree.nodes[tree.current]
 const {unmapped,...effective}=once;return {...tree.preferences,...active.preferences,...effective}
}
export function prefer(tree,once,{key,value,scope='branch',text}){
 if(!Object.hasOwn(labels,key)||!['branch','project','once'].includes(scope))throw Error('未知偏好或范围')
 const active=tree.nodes[tree.current]
 const dest=scope==='project'?(tree.preferences??={}):scope==='branch'?(active.preferences??={}):once
 if(value==null){delete dest[key];return}
 if(['motion','silhouette','material'].includes(key)&&(!Number.isInteger(value)||!tree.nodes[value]))throw Error('需要本项目的历史版本')
 dest[key]={value,scope,version:tree.current,intent:['motion','silhouette','material'].includes(key)?'preserve':key==='noPetals'||value===false?'avoid':'prefer',text:String(text??labels[key]).slice(0,240)}
}
export function interpret(tree,once,text,scope='branch'){
 let matched=false
 const unknown=[],src=text.trim(),set=(key,value)=>{matched=true;prefer(tree,once,{key,value,text:src,scope})}
 const parts=src.split(/[，。；,]/)
 if(/项目以后|整个项目/.test(src))scope='project'
 if(/仅这轮|这次先/.test(src))scope='once'
 let n
 for(const s of parts){
  matched=false
  if(/半透明|透光膜/.test(s))set('translucent',!/少点|少一点|避免|不要/.test(s))
  const v=s.match(/第([一二三四五六七八九]|\d+)版/)
  if(v)n=(Number(v[1])||'一二三四五六七八九'.indexOf(v[1])+1)-1
  if(/太机械|少点机械/.test(s))set('soft',true)
  if(/不要.*花|别.*花|太像花|避免.*花|减少.*花/.test(s))set('noPetals',true)
  if(/允许.*花|恢复花/.test(s))set('noPetals',false)
  if(/陌生|异质/.test(s))set('strange',!/少些|少一点|降低|不要/.test(s))
  if(n!=null&&!/太机械|不要|别|太像/.test(s)){
   if(/造型|外形|轮廓/.test(s))set('silhouette',n)
   if(/动作|节奏/.test(s))set('motion',n)
   if(/材质|配色/.test(s))set('material',n)
  }
  if(!matched&&s.trim())unknown.push(s.trim())
 }
 if(unknown.length){
  const store=scope==='once'?once:scope==='project'?tree:tree.nodes[tree.current]
  store.unmapped=[...store.unmapped??[],...unknown].slice(-12)
 }
 return unknown
}
export function describeTaste(pref){
 return Object.entries(pref).filter(([k,x])=>Object.hasOwn(labels,k)).map(([k,x])=>Number.isInteger(x.value)?'第 '+(x.value+1)+' 版'+labels[k]:(x.value===false?'少一点 · ':'')+labels[k]).join(' · ')
}
export function tailor(tree,candidate,pref,locks=[]){
 const g=candidate.design
 if(pref.pause?.value)return candidate
 const from=k=>tree.nodes[pref[k]?.value]?.design,shape=from('silhouette'),movement=from('motion'),paint=from('material')
 if(shape){
  g.rest=shape.rest;g.form=shape.form
  // Keep the envelope and aperture of the reference on common identities.
  // Subsequent graph rewrites continue to own new organs and their edges.
  projectShape(g.graph,shape,locks)
  candidate.profile={source:pref.silhouette.value,locks}
 }
 if(movement){g.lag=movement.lag;g.recovery=movement.recovery??.43}
 if(paint){g.opacity=paint.opacity;g.palette=paint.palette??[0x51ced0,0xfbac5c,0xf7e8ab]}
 if(pref.translucent)g.opacity=pref.translucent.value?.34:.72
 if(pref.soft)g.soft=pref.soft.value
 if(pref.noPetals)g.swept=pref.noPetals.value
 if(pref.strange)g.curl=pref.strange.value?.49:0
 return candidate
}
export function projectShape(graph,shape,locks){
 for(const n of graph.nodes){
  const ref=shape.graph.nodes.find(v=>v.id===n.id)
  if(ref&&!locks.includes(n.id))Object.assign(n,{r:ref.r,a:ref.a,z:ref.z})
 }
 return graph
}
