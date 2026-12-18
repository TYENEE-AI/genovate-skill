import {Raycaster,EdgesGeometry,LineSegments,LineBasicMaterial} from 'three'
// A reversible display layer. Never recolor shared materials or change GLB data.
export function origins({root,cam,canvas,cfg,menu,more,say,button,play,read,active,grips}){
 const map=cfg.ancestry,groups=new Map(),changed=[],outlines=[]
 const key={A:'A · 主体',B:'B · 功能装配',joint:'重新连接 · 控制'}
 const colors={A:0x499eb6,B:0xdb672a,joint:0xedbd58}
 for(const k of ['A','B','joint'])for(const id of map[k]){
  const node=root.getObjectByName(id)
  if(node)groups.set(node,k)
 }
 const owner=o=>{while(o&&!groups.has(o))o=o.parent;return o}
 const layer=document.createElement('div')
 layer.id='origins';document.body.append(layer);layer.hidden=true
 const close=button(layer,'dismissOrigin','原材质',clear),ray=new Raycaster()
 let focus,until
 function clear(){
  layer.hidden=true
  for(const [o,m] of changed){o.material.dispose();o.material=m}
  for(const o of outlines){o.parent.remove(o);o.material.dispose();o.geometry.dispose()}
  outlines.length=changed.length=0;focus=null
 }
 function select(o){
  if(!o)return
  focus=o;until=performance.now()+2900
  const id=o.name
  const h=grips?.handles.find(h=>{let p=h.obj;while(p&&p!==o)p=p.parent;return p})
  if(h)grips.choose(h.part)
  const label=cfg.artifact.parts.find(x=>x.node===id)?.role??id
  for(const [x] of changed)x.material.emissiveIntensity=owner(x)===o?.9:.08
  say(key[groups.get(o)]+' · '+label+' · 观察它在本轮的动作')
  play(true)
 }
 button(more,'showOrigins','看变化',()=>{
  menu(false);clear()
  if(!active()){say('回到场景后再查看来源');return}
  layer.hidden=false
  root.traverse(o=>{
   if(!o.isMesh||!o.material?.emissive)return
   const k=groups.get(owner(o));if(!k)return
   changed.push([o,o.material]);o.material=o.material.clone()
   o.material.emissive.setHex(colors[k]);o.material.emissiveIntensity=.43
  })
  for(const [o] of changed){
   const k=groups.get(owner(o))
   if(k==='A'||o.isSkinnedMesh||outlines.length>=80)continue
   const lines=new LineSegments(new EdgesGeometry(o.geometry,35),new LineBasicMaterial({color:colors[k],transparent:true,opacity:.64}))
   lines.raycast=()=>{};o.add(lines);outlines.push(lines)
  }
  say('蓝色 A 主体 · 橙色 B 装配 · 金色重接处。点选查看',4600)
 })
 for(const k of ['A','B','joint'])button(layer,'origin'+k,key[k],()=>select([...groups.keys()].find(o=>groups.get(o)===k)))
 canvas.addEventListener('click',e=>{
  if(layer.hidden)return
  const rect=canvas.getBoundingClientRect()
  ray.setFromCamera({x:2*(e.clientX-rect.x)/rect.width-1,y:1-2*(e.clientY-rect.y)/rect.height},cam)
  select(owner(ray.intersectObject(root,true).find(x=>x.object.isMesh)?.object))
 })
 return {clear,update(){
  if(focus&&performance.now()>until){focus=null;for(const [o] of changed)o.material.emissiveIntensity=.43}
 }}
}
