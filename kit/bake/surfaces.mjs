// Automatic material discovery. Only enrich previously bare standard materials.
// Unique projected relief keeps its own charts, repeated parts share physical trim sheets.
import * as T from 'three'
import {surface,hasRecipe} from '../texture.mjs'
const clamp=x=>Math.max(0,Math.min(1,x))
function classify(m,language){
 if(m.userData.finishRole)return m.userData.finishRole
 const name=m.name.toLowerCase()
 if(/rubber|gasket|silicone|seal/.test(name))return 'seal'
 if(/paint|ceramic|enamel|coat/.test(name))return 'coat'
 if(/casting|forged/.test(name))return 'cast'
 if(/brushed|turned|milled/.test(name))return 'milled'
 if(m.metalness>.6)return 'milled'
 if(m.roughness>.68)return 'cast'
 if(/organic|soft|alien/.test(language))return 'fibre'
 if(Math.max(m.color.r,m.color.g,m.color.b)<.021)return 'seal'
 return 'coat'
}
function usable(g){
 const {uv,position}=g.attributes
 if(!uv||uv.count!==position.count||!uv.array.every(Number.isFinite))return false
 const ix=g.index?.array
 for(let j=0;j<(ix?.length??uv.count);j+=3){
  const a=ix?.[j]??j,b=ix?.[j+1]??j+1,c=ix?.[j+2]??j+2
  if(Math.abs((uv.getX(b)-uv.getX(a))*(uv.getY(c)-uv.getY(a))-(uv.getY(b)-uv.getY(a))*(uv.getX(c)-uv.getX(a)))>1e-7)return true
 }
 return false
}
function coords(src){
 const g=src.clone()
 const {position:p}=g.attributes
 g.computeBoundingBox()
 const d=g.boundingBox.getSize(new T.Vector3()).toArray()
 if(!g.attributes.normal)g.computeVertexNormals()
 if(!usable(g)){
  const [a,b]=[0,1,2].sort((i,j)=>d[j]-d[i])
  const attr=new T.BufferAttribute(new Float32Array(p.count*2),2)
  for(let i=0;i<p.count;i++)attr.setXY(i,p.getComponent(i,a),p.getComponent(i,b))
  g.setAttribute('uv',attr)
 }
 if(!usable(g))return
 const uv=g.attributes.uv
 const lo=[Infinity,Infinity],hi=[-Infinity,-Infinity]
 for(let i=0;i<uv.count;i++)for(let j=0;j<2;j++){
  const v=uv.getComponent(i,j);lo[j]=Math.min(lo[j],v);hi[j]=Math.max(hi[j],v)
 }
 const lengths=d.sort((a,b)=>b-a),tile=new T.BufferAttribute(new Float32Array(p.count*2),2)
 for(let i=0;i<uv.count;i++){
  const a=(uv.getX(i)-lo[0])/(hi[0]-lo[0]),b=(uv.getY(i)-lo[1])/(hi[1]-lo[1])
  uv.setXY(i,a,b)
  tile.setXY(i,a*lengths[0],b*lengths[1])
 }
 if(!g.attributes.uv1)g.setAttribute('uv1',tile)
 g.deleteAttribute('tangent')
 return g
}
// Relief follows the grain; recesses affect height and AO, wear opens roughness at edges.
export function finishPaint(role,metal,rough,wear=.42,contact){
 const brushed=role==='milled',woven=role==='fibre',coated=role==='coat',cast=role==='cast'
 
 const pi=Math.PI
 return (u,v,seed)=>{
  u-=Math.floor(u);v-=Math.floor(v)
  const x=u*512|0,y=v*512|0
  let h=Math.imul(x+seed,73856093)^Math.imul(y,19349663)
  h=Math.imul(h^(h>>>16),0x45d9f3b);h=Math.imul(h^(h>>>16),0x45d9f3b)
  const grain=((h^(h>>>16))>>>0)/4294967296-.5
  const cut=brushed?Math.sin((340*v+.5*Math.sin(u*9))*pi)*.6+Math.sin(v*202*pi)*.4:
   woven?Math.sin(106*pi*u)*Math.cos(132*pi*v):cast?Math.sin(52*u+Math.cos(v*73)*2)*.5+Math.sin(65*v)*.5:Math.sin(82*u)*Math.cos(98*v)*.21
  const edge=Math.min(u,v,1-u,1-v),rim=clamp(1-edge*42)
  const stain=clamp((Math.cos(u*31+Math.sin(13*v))*Math.sin(v*25)+.32)*.7)*wear
  // Rub direction, finite travel and seal seats use local UV coordinates.
  const along=contact?.axis==='v'?v:u,cross=contact?.axis==='v'?u:v
  const rail=contact?clamp(1-Math.abs(cross-contact.center)/contact.width)*clamp((along-contact.start)*24)*clamp((contact.end-along)*24):0
  const polishing=rail*(.74+.26*Math.cos(cross*357+Math.sin(along*18)))
  const scuff=.62*polishing+wear*rim*(.6+.4*Math.cos(122*u+17*Math.sin(v*44)))
  const recess=coated?clamp(1-Math.abs(edge-.042)*330)*.34:0
  const mottling=stain*(.3+.7*rim)
  const fleck=grain*(cast?.13:.041)+cut*(brushed?.044:.018)
  const gray=.946+fleck+.05*scuff-.11*mottling-.43*recess
  return [gray,gray-mottling*.027,gray-mottling*.045,
   cut*(woven?.077:brushed?.023:.016)+grain*(cast?.09:.028)-.35*recess,
   clamp(rough-.21*polishing+.14*mottling+(woven?.082:brushed?.041:.022)*cut+.081*grain-.15*scuff+.04*recess),clamp(metal+scuff*(1-metal)),1-.36*recess]
 }
}
// Four small ownership buffers drive priorities. Occluded stock can still
// receive a shared trim sheet for disassembly. Analytical layers are separate.
async function coverage(root,clip,viewer){
 const {render}=await import('../concept.mjs')
 const N=144,owners=new Map(),names=[''],include=new Set(),out=Object.create(null)
 root.traverseVisible(o=>{
  if(o.isMesh&&!Array.isArray(o.material)&&!o.material.transparent){
   include.add(o);owners.set(o,names.push(o.name)-1)
  }
 })
 if(!include.size||[...include].some(o=>o.isInstancedMesh))return
 const dir=viewer.sceneTask?.eye??viewer.camera??[1,.4,.75],size=new T.Vector3()
 const mixer=new T.AnimationMixer(root),action=mixer.clipAction(clip)
 action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;action.play()
 const views={}
 try{
  for(const [key,time,eye,zoom] of [['home',0,dir],['peak',viewer.peakSec??clip.duration*.5,dir],['back',0,[-dir[0],dir[1],-dir[2]]],['detail',viewer.peakSec??0,dir,.4]]){
   action.reset().play();mixer.setTime(time);root.updateMatrixWorld(true)
   root.traverse(o=>o.skeleton?.update())
   const box=new T.Box3().setFromObject(root,true),center=box.getCenter(new T.Vector3())
   if(zoom)root.getObjectByName(viewer.sceneTask?.interaction?.node??viewer.detailId)?.getWorldPosition(center)
   const ids=new Uint32Array(N*N),span=box.getSize(size).length()*(zoom??1.05)
   try{render(root,{span,center:center.toArray(),direction:eye,capture:{owners,ids},include},'hero',N,true)}
   catch(e){if(e.code==='EMPTY_VIEW')continue;throw e}
   const counts=new Uint32Array(names.length)
   for(const id of ids)counts[id]++
   views[key]=N*N-counts[0]
   for(let i=1;i<names.length;i++)if(counts[i])(out[names[i]]??={})[key]=counts[i]*(900/N)**2
  }
 }finally{mixer.stopAllAction();mixer.uncacheRoot(root);root.updateMatrixWorld(true);root.traverse(o=>o.skeleton?.update())}
 return {out,views}
}
export async function discover(ctx,brief,viewer,clips){
 const settings=brief.delivery,root=ctx.root,rows=[],skipped={},families=new Map()
 if(settings.profile!=='textured'||settings.surfaceMode==='manual')return
 root.updateMatrixWorld(true)
 const span=new T.Box3().setFromObject(root).getSize(new T.Vector3()).length()||1
 const key=viewer.sceneTask?.interaction?.node??viewer.sceneTask?.interaction?.feedback?.anchor??viewer.detailId
 const observed=!ctx.visibility&&clips?.length?await coverage(root,clips[0],viewer):null
 const skip=why=>skipped[why]=(skipped[why]??0)+1
 root.traverseVisible(o=>{
  if(!o.isMesh)return
  const m=o.material
  if(Array.isArray(m)||!m?.isMeshStandardMaterial||m.isMeshPhysicalMaterial||m.map||hasRecipe(m))return skip('authored')
  if(m.transparent||m.opacity<1||m.emissive.getHex()||m.userData.analytic)return skip('analytical')
  let focus=false,quiet=false
  for(let p=o;p;p=p.parent){
   if(p.name===key||Array.isArray(brief.design?.hero)&&brief.design.hero.includes(p.name))focus=true
   if(Array.isArray(brief.design?.quiet)&&brief.design.quiet.includes(p.name))quiet=true
  }
  o.geometry.computeBoundingBox()
  const size=o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld).getSize(new T.Vector3())
  const px=Math.sqrt(size.x*size.y+size.z*(size.x+size.y))*1080/span,obs=ctx.visibility?.[o.name]??observed?.out[o.name]
  const score=obs?Math.max(...Object.values(obs).map(v=>Math.sqrt(v)*2),Math.min(60,px*.38)):px*(observed ? .56 : 1)
  if(!families.has(m))families.set(m,{meshes:[],role:classify(m,brief.design?.language?.primary??''),score:0,weight:0})
  const f=families.get(m)
  f.score=Math.max(f.score,score*(focus?2:1));f.weight+=score*score*(focus?2:quiet?.55:1)/Math.sqrt(1+f.meshes.length*.32)
  f.meshes.push(o);(f.rank??=new Map()).set(o,score*(focus?2:1))
 })
 const priority=m=>m.userData.contactBand||m.userData.precision?1:0
 const groups=[...families].sort((a,b)=>priority(b[0])-priority(a[0])||b[1].weight-a[1].weight)
 const converted=new Map(),shared=new Map(),chartRoles=new Set()
 const {atlas}=await import('./atlas.mjs')
 const charts=[],seen=new Map()
 for(const [,family] of groups)for(const o of family.meshes)seen.set(o.geometry,1+(seen.get(o.geometry)??0))
 for(const [original,f] of groups){
  const {role,score,weight}=f
  const rub=original.userData.contactBand
  const key=[JSON.stringify(rub),role,original.color.getHexString(),original.roughness,original.metalness,original.side,original.vertexColors,original.flatShading,original.name].join('|')
  let mat=shared.get(key)
  if(!mat){
   if(shared.size>=24||score<5&&weight<120){skip('minor');continue}
   const size=shared.size===0&&process.env.GENOVATE_PRECISION_ALLOWED==='1'&&settings.precisionSize===4096?4096:shared.size===0?1024:weight>85000&&shared.size<5?512:score>90?256:128
   const id='Stock_'+role+'_'+shared.size
   mat=surface(id,finishPaint(role,original.metalness,original.roughness,brief.design?.wear,rub),{stock:['v17',rub??null,role,original.metalness,original.roughness,brief.design?.wear],tint:original.color.clone(),fallback:original.color.clone(),size,relief:.92,priority:Math.max(.3,score/300),screenPx:score})
   mat.color.copy(original.color);mat.side=original.side;mat.vertexColors=original.vertexColors;mat.flatShading=original.flatShading
   mat.userData={...original.userData,finishRole:role}
   shared.set(key,mat)
  }
  const members=[]
  let special
  const hero=priority(original),zone=hero?role+'_'+charts.length:role
  if(chartRoles.size<3&&!chartRoles.has(zone)&&weight>(hero?2400:11000)&&settings.charts!==false){
   const best=f.meshes.filter(o=>seen.get(o.geometry)===1&&o.geometry.attributes.position.count<4300&&!o.isSkinnedMesh&&!o.geometry.attributes.uv1&&f.rank.get(o)>(hero?34:80))
    .sort((a,b)=>f.rank.get(b)-f.rank.get(a)).slice(0,3)
   for(const mesh of best){
    const geo=coords(mesh.geometry)
    if(!geo)continue
    try{
     const size=hero?1024:512
     const {geo:unique,boxes,mode}=await atlas(geo,{size,mode:'auto',paddingPx:5})
     const id='Zone_'+role+'_'+charts.length,brush=finishPaint(role,original.metalness,original.roughness,brief.design?.wear,rub)
     const gravity=new T.Vector3(0,1,0).transformDirection(mesh.matrixWorld.clone().invert())
     const dims=geo.boundingBox.getSize(new T.Vector3()),bottom=geo.boundingBox.min.y
     const local=(u,v,seed,p,n)=>{
      const a=brush(p.x*.73+p.z*.31+.11,p.y*.83+p.z*.53+.3,seed)
      const dust=clamp(n.dot(gravity))*.14+.12*clamp(1-(p.y-bottom)/Math.max(dims.y,.01)*6)
      const stripe=clamp(Math.sin(p.z*65+p.y*10)*.6+.36)
      for(let i=0;i<3;i++)a[i]*=1-dust*(.48+.34*stripe)
      a[4]=clamp(a[4]+dust);return a
     }
     const coat=surface(id,local,{spatial:true,tint:original.color.clone(),size,relief:.72,screenPx:f.rank.get(mesh),priority:2})
     coat.side=original.side;coat.flatShading=original.flatShading;coat.vertexColors=original.vertexColors
     coat.userData={...original.userData,finishRole:role}
     mesh.geometry=unique;mesh.material=coat;special=mesh
     chartRoles.add(zone);charts.push({id,size,node:mesh.name,islands:boxes.length,mode:mode??'unique'})
     rows.push({role,sheet:id,screenPx:Math.round(f.rank.get(mesh)),members:[mesh.name]});break
    }catch(e){if(e.code!=='UV_INVALID')throw e;skip('sharedInstead')}
   }
  }
  for(const mesh of f.meshes){
   if(mesh===special)continue
   if(mesh.geometry.attributes.uv1)mat.userData.originalUv1=true
   if(!converted.has(mesh.geometry))converted.set(mesh.geometry,coords(mesh.geometry))
   const uv=converted.get(mesh.geometry)
   if(!uv){skip('noChart');continue}
   mesh.geometry=uv;mesh.material=mat;members.push(mesh.name)
  }
  if(members.length)rows.push({role,sheet:mat.name,screenPx:Math.round(score),members})
 }
 return {mode:'automatic',estimate:ctx.visibility?'visible':observed?'cpu-id':'bounds',views:observed?.views,materials:rows,charts,skipped}
}


