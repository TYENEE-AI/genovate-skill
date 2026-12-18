// Compile a small number of declared local responses over the original rest
// motion. This leaves all unrelated channels, including other clips, alone.
export function compileField(ctx,viewer,spec,duration){
 const {actions,sites,count,edges,bridge,switchNode,delay=.082,decay=.22,title}=spec
 if(!Number.isInteger(count)||count>128||count<1||!sites?.length||actions.length>260)throw Error('响应区规模无效')
 const links=edges??Array.from({length:count-1},(_,i)=>[i,i+1])
 const m={type:'field',count,edges:links,bridge,switchNode,delay,decay,reverseRecovery:!!spec.reverseRecovery,actions:[],sites:sites.map(a=>a.input),origins:sites.map(a=>a.index)}
 const keys=new Set()
 for(const a of actions){
  const {node,path='quaternion',axis=[0,0,1],index,amount}=a
  const part=ctx.parts.get(node)
  if(!part||!Number.isInteger(index)||index<0||index>=count||!Number.isFinite(amount)||keys.has(node+'.'+path))throw Error('检查响应区绑定 '+node)
  keys.add(node+'.'+path)
  const n=ctx.channels.findIndex(c=>c.obj===part&&c.path===path)
  const channel=n<0?null:ctx.channels.splice(n,1)[0]
  const frames=channel?Math.round(duration*60):1
  const values=Array.from({length:frames+1},(_,i)=>channel?channel.sample(duration*i/frames,i/frames):part[path].toArray())
  m.actions.push({...a,path,axis,keys:values.map(v=>v.map(x=>Math.round(x*1e7)/1e7))})
 }
 return {title,mechanisms:[m],inputs:[...sites.map(({input:id,label,neutral=.5})=>({id,label,defaultU:neutral})),...(bridge!=null?[{id:'cut',label:'断开中继'}]:[])],
  handles:sites.map(({index,neutral,tap,...x})=>({mode:'pull',release:'hold',axis:[0,1,0],travel:1.32,anchor:[0,0,0],...x,...(tap?{stimulus:x.input}:{})}))}
}
