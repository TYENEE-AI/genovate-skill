// A directed signal graph is independent of the scene hierarchy. Nodes use
// cylindrical attachment coordinates; multiple inlets are legitimate.
const roles=['collector','sensor','reservoir','relay']
const ok=(v,msg)=>{if(!v)throw Object.assign(Error(msg),{code:'ORGANIZATION_INVALID'})}
const name=x=>typeof x==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,44}$/.test(x)&&!(x in Object.prototype)
export function checkOrganization(g){
 ok(g?.nodes?.length>=2&&g.nodes.length<=60&&Array.isArray(g.edges)&&g.edges.length<=200,'检查组织规模')
 const ids=new Set()
 for(const n of g.nodes){
  ok(name(n.id)&&!ids.has(n.id)&&roles.includes(n.role)&&[n.a,n.r,n.z,n.size].every(Number.isFinite)&&n.r>.4&&n.r<6&&n.size>.12&&n.size<=2&&Math.abs(n.z)<4,'无效节点 '+n.id)
  ids.add(n.id)
 }
 ok(ids.has(g.source),'刺激入口丢失')
 const links=new Set()
 for(const [from,to] of g.edges){
  ok(ids.has(from)&&ids.has(to)&&from!==to&&!links.has(from+'>'+to),'重复或失效信号边 '+from+' → '+to)
  links.add(from+'>'+to)
 }
 ok(Object.keys(distances(g)).length===ids.size,'存在无法从入口到达的器官')
 return g
}
export function ring(count=10,r=1.35,gap=.25){
 const nodes=Array.from({length:count},(_,i)=>({
  id:'cell'+i,a:.56*Math.PI+gap+i*(Math.PI*2-2*gap)/(count-1),
  r:r+.12*Math.sin(i*1.3),z:.19*Math.sin(i*1.63),size:.97+.12*Math.sin(i*2.83),role:'collector'
 }))
 return checkOrganization({nodes,source:nodes[0].id,edges:nodes.slice(1).map((n,i)=>[nodes[i].id,n.id])})
}
export function helix(count){
 const g=ring(count)
 for(const [i,n] of g.nodes.entries()){
  const u=i/(count-1)
  n.a=-2.39+u*6.68
  n.r=1.7-.92*u+.13*Math.cos(n.a*2)+.08*Math.sin(i)
  n.z=.82-.18*i+.28*Math.cos(1.5*n.a)
  n.size=.66+.52*Math.sin(u*Math.PI)+.14*Math.cos(i*1.4)
  n.role=i===0||i===count-1?'reservoir':'collector'
 }
 return g
}
export function rewrite(base,ops,locks=[]){
 checkOrganization(base)
 const g=structuredClone(base)
 for(const o of ops){
  const node=id=>g.nodes.find(n=>n.id===id)
  const a=node(o.from),b=node(o.to)
  ok((o.to==null||b)&&(!o.at||Object.keys(o.at).every(k=>['r','z','a','size'].includes(k))),'无效承点或局部参数')
  ok(a&&!locks.includes(a.id),'没有可编辑来源 '+o.from)
  const add=(id,values)=>{
   ok(name(id)&&!node(id),'新实例名称已使用 '+id)
   const n={...a,...values,id,origin:a.id}
   g.nodes.push(n);return n
  }
  const attach=(x,y)=>{if(x!==y&&!g.edges.some(([i,j])=>i===x&&j===y))g.edges.push([x,y])}
  const substitute=(id,next)=>{
   const edges=g.edges;g.edges=[]
   for(const [p,q] of edges)attach(p===id?next:p,q===id?next:q)
   if(g.source===id)g.source=next
   g.nodes=g.nodes.filter(n=>n.id!==id)
  }
  switch(o.op){
   case 'Duplicate':
   case 'Mirror':
   case 'Branch':{
    const mirror=o.op==='Mirror'
    const values=mirror?{a:Math.PI-a.a,hand:-(a.hand??1)}:{r:a.r+.63,z:a.z+.2,a:a.a+.11}
    add(o.id,{...values,...o.at})
    if(o.op==='Branch'){
     ok(b&&g.edges.some(([i,j])=>i===a.id&&j===b.id),'分枝点必须在有效边上')
     const junction=add(o.junction,{r:(a.r+b.r)/2,z:(a.z+b.z)/2,a:(a.a+b.a)/2,role:'relay',size:.26})
     g.edges=g.edges.filter(([i,j])=>i!==a.id||j!==b.id)
     attach(a.id,junction.id);attach(junction.id,b.id);attach(junction.id,o.id)
    }else attach(b?.id??a.id,o.id)
    break
   }
   case 'Split':{
    const right=add(o.id,{a:a.a+.13,r:a.r+.18,z:a.z+.18,size:a.size*.63,...o.at})
    a.a-=.13;a.size*=.68
    g.edges=g.edges.map(([i,j])=>[i===a.id?right.id:i,j]);attach(a.id,right.id);break
   }
   case 'Fuse':
    ok(b&&a!==b&&!locks.includes(b.id),'需要两个未锁定的模块')
    a.parents=[a.id,b.id];a.size=Math.min(1.45,Math.hypot(a.size,b.size)*.84)
    a.r=(a.r+b.r)*.5;a.z=(a.z+b.z)*.5
    substitute(b.id,a.id);break
   case 'Relocate':{
    ok(b&&a!==b&&a.id!==g.source,'迁移需要合法承点')
    g.edges=g.edges.filter(([,j])=>j!==a.id)
    attach(b.id,a.id)
    Object.assign(a,o.at??{a:b.a+.1,r:b.r+.57,z:b.z-.19})
    break
   }
   case 'Differentiate':
    ok(o.role!==a.role&&roles.includes(o.role),'必须更换功能')
    a.role=o.role
    if(a.role==='sensor'&&!g.edges.some(([p])=>p===a.id)){
     const inlet=g.edges.find(([,q])=>q===a.id)?.[0]
     const onward=g.edges.find(([p,q])=>p===inlet&&q!==a.id)?.[1]
     if(inlet)attach(a.id,onward??inlet)
    }
    break
   case 'Remove':{
    ok(a.id!==g.source,'不能删除唯一的刺激入口')
    const prev=g.edges.filter(([,j])=>j===a.id),next=g.edges.filter(([i])=>i===a.id)
    g.nodes=g.nodes.filter(n=>n!==a);g.edges=g.edges.filter(pair=>!pair.includes(a.id))
    if(o.reroute!==false)for(const [i] of prev)for(const [,j] of next)attach(i,j)
    break
   }
   default:throw Error('未知图编辑 '+o.op)
  }
  checkOrganization(g)
 }
 for(const k of locks){
  const sub=x=>JSON.stringify([x.nodes.find(n=>n.id===k),x.edges.filter(e=>e.includes(k))])
  ok(sub(base)===sub(g),'保护的节点或接口将改变 '+k)
 }
 return g
}
export function distances(g,start=g.source){
 const dist={[start]:0},queue=[start]
 for(const id of queue)for(const [a,b] of g.edges)if(a===id&&dist[b]==null){dist[b]=dist[id]+1;queue.push(b)}
 return dist
}
export function anchor(n,r=n.r,z=n.z){return [r*Math.cos(n.a),r*Math.sin(n.a),z]}
