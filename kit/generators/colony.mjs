import {checkOrganization,ring,helix,anchor} from '../shared/organism.mjs'
import {worlds} from '../shared/world.mjs'
const pi=Math.PI,tau=pi*2
export function colony(c,options={}){
 const {T,root,add,mat,mesh,proxy}=c
 const g=c.genome??{}
 const graph=checkOrganization(g.graph??(g.form==='helix'?helix:ring)(g.count??11))
 const world={id:g.world??'iceSea',radius:g.radius??2.6}
 const env=worlds[world.id]
 const ink=g.soft?mat(0x276572,.04,.53):mat(0x073343,.22,.32)
 const palette=g.palette??[0x51ced0,0xfbac5c,0xf7e8ab]
 const edge=mat(palette[0],.2,.22,0x103344)
 const collar=mat(0xcaf7ea,.18,.24,0x132426)
 const gold=mat(palette[1],.24,.31,0x6a2f0f)
 const pearl=mat(palette[2],.21,.22,0xb06522)
 const shell=mat(palette[0],.2,.21,0x062a36)
 Object.assign(shell,{transparent:true,opacity:g.opacity??.38,depthWrite:false,side:T.DoubleSide})
 const glass=mat(0x96f3dc,.12,.21,0x061f25)
 Object.assign(glass,{transparent:true,opacity:.23,depthWrite:false})
 const V=T.Vector3,sphere=new T.SphereGeometry(1,proxy?8:24,proxy?6:16)
 function bulb(parent,id,m,pos,scale){
  const b=mesh(parent,id,sphere,m);b.position.fromArray(pos);b.scale.fromArray(scale);return b
 }
 function line(parent,id,m,points,radius){
  const curve=new T.CatmullRomCurve3(points.map(p=>new V(...p)))
  return mesh(parent,id,new T.TubeGeometry(curve,proxy?8:Math.max(14,points.length*2),radius,proxy?4:7,false),m)
 }
 const chain=add(root,'plexus')
 const register=(obj,role,layer,anchors={center:[0,0,0]})=>c.describe({id:obj.name,node:obj.name,role,layer,anchors})
 register(chain,'lattice','frame')
 const map=new Map(graph.nodes.map(n=>[n.id,n]))
 const edges=[]
 const wire=(a,b,i)=>{
  const A=map.get(a),B=map.get(b)
  const wrap=Math.atan2(Math.sin(B.a-A.a),Math.cos(B.a-A.a))
  const arc=(offset,depth)=>Array.from({length:10},(_,k)=>{
   const t=k/9,phase=A.a+t*wrap
   return anchor({a:phase},A.r+(B.r-A.r)*t+offset+.04*Math.sin(t*pi),A.z+(B.z-A.z)*t+depth)
  })
  line(chain,'trunk'+i,ink,arc(0,0),.077)
  line(chain,'relay'+i,edge,arc(-.04,.052),.022)
  if(!proxy){
   line(chain,'fibre'+i,collar,arc(-.105,.012),.009)
   line(chain,'vein'+i,gold,arc(.086,.022),.01)
  }
  edges.push({from:{part:'organ_'+a,anchor:'center'},to:{part:'organ_'+b,anchor:'center'},type:'signal'})
 }
 graph.edges.forEach(([a,b],i)=>wire(a,b,i))
 const skins=[],markers=[],handles=[],joints={}
 for(const [i,n] of graph.nodes.entries()){
  const id=n.id,scale=n.size
  const pivot=add(root,'veil_'+id),leaf=add(pivot,'fold_'+id),organ=add(root,'organ_'+id)
  register(pivot,'shell','skin');skins.push(pivot.name)
  register(organ,n.role,'core',{center:[0,0,0],tip:[.18*scale,0,.07]})
  markers.push({part:organ.name,label:({sensor:'回声须',reservoir:'储能囊',collector:'集光囊',relay:'中继节'})[n.role]+' '+(i+1),at:[0,0,0]})
  const at=anchor(n)
  bulb(chain,'socket_'+id,ink,at,[.106,.106,.095])
  bulb(chain,'cap_'+id,edge,[at[0],at[1],at[2]+.061],[.058,.058,.059])
  const length=scale*(.91+.16*Math.sin(n.a*2+.8)),half=scale*(.205+.036*Math.cos(i*3.31))
  const swept=g.form==='helix'||g.swept
  // Fluted saddle with a rolled lip. All ridges share the same material coordinates.
  const point=(u,v,d=0)=>{
   const w=(.24+.81*Math.sin(pi*u)**.65)*half
   const curve=(g.curl??0)*Math.sin(u*4.2)*Math.sin(i*2.18+.56)
   if(swept)return [length*(.45*u-.35)+v*half*(g.swept?.77:1.42)+.1*Math.sin(u*4+i)+curve,
    (n.hand??1)*(length*((g.swept?1.41:1.13)*u-.36)+v*.1-.24*u*u),.15+.46*Math.sin(u*2.88)-.22*v*v+.14*u+.019*Math.cos(14*v+u*3)+d+curve*u]
   return [length*(u-.36)+curve,(n.hand??1)*(w*v+.077*Math.sin(u*3.4+i)),
    .063+.22*Math.sin(u*2.7)+.11*u*u-.125*v*v+.03*Math.sin(v*12.57+.49*u)*Math.sin(u*pi)+d]
  }
  const sheet=(cols,rows)=>{
   const xyz=[],uv=[],tri=[]
   for(let k=0;k<=rows;k++)for(let j=0;j<=cols;j++){
    xyz.push(...point(k/rows,2*j/cols-1));uv.push(k/rows,j/cols)
    if(k&&j){const a=k*(cols+1)+j;tri.push(a-cols-2,a-1,a,a-cols-2,a,a-cols-1)}
   }
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
   geo.setIndex(tri);geo.computeVertexNormals();return geo
  }
  mesh(leaf,'canopy_'+id,sheet(proxy?6:26,proxy?12:34),shell).renderOrder=3
  const strip=(name,v,r,m)=>line(leaf,name+'_'+id,m,Array.from({length:16},(_,k)=>point(k/15,v,.008)),r)
  strip('port',-1,.013,collar);strip('starboard',1,.013,edge);strip('keel',0,.016,edge)
  if(swept){
   const under=mesh(leaf,'lamina_'+id,sheet(proxy?6:20,proxy?9:22),glass)
   under.scale.set(.81,.93,.8);under.position.z=-.13
   under.renderOrder=1
   if(!proxy)for(let j=0;j<9;j++){
    const a=.025+.092*j
    line(leaf,'suture'+j+'_'+id,edge,Array.from({length:8},(_,k)=>point(a+k*.019,k/3.5-1,.007)),.004)
   }
   if(i<3||i>=graph.nodes.length-2)for(let j=0;j<4;j++){
    const start=point(i<3?0:1,(j-1.5)*.48),sign=i<3?-1:1
    const pts=Array.from({length:24},(_,k)=>{
     const u=k/23
     return [start[0]+u*(.48+.09*j)+.11*Math.sin(6*u),start[1]+sign*u*(1.29-i%3*.28-j*.12),start[2]+u*.51*Math.sin(5*u+.5*j)]
    })
    line(leaf,'cilia'+j+'_'+id,j===1?gold:edge,pts,.009)
    bulb(leaf,'spark'+j+'_'+id,pearl,pts.at(-1),[.03,.047,.03])
   }
  }
  if(!proxy)for(const v of [-.69,-.4,.4,.69])strip('filament'+Math.round((v+1)*100),v,.004,collar)
  if(!g.soft)for(let j=0;j<4;j++)bulb(leaf,'bead'+j+'_'+id,j===3?pearl:edge,point(.44+j*.151,-1,.012),[.022,.015,.016])
  const factor=n.role==='reservoir'?1.53:n.role==='relay'?.6:1
  const size=.17*scale*factor
  bulb(organ,'vitreous_'+id,glass,[0,0,0],[size*1.6,size*.88,size*.96]).renderOrder=2
  bulb(organ,'lumen_'+id,pearl,[0,0,0],[size*1.16,size*.43,size*.54])
  for(let j=0;j<5;j++){
   const theta=tau*j/5
   line(organ,'fret'+j+'_'+id,j===3?collar:gold,Array.from({length:9},(_,k)=>{
    const t=k/8,h=size*.69*Math.sin(t*pi),a=theta+t*1.7
    return [(t-.5)*size*2.81,h*Math.cos(a),h*Math.sin(a)]
   }),.009)
  }
  if(n.role==='sensor'){
   const probe=add(organ,'probe_'+id)
   for(let j=0;j<3;j++){
    const pts=[[.09,0,0],[.32,.055*(j-1),.08],[.61,(j-1)*.15,.13],[.96+.19*(j%2),(j-1)*.32,.38]]
    line(probe,'thread'+j+'_'+id,collar,pts,.014)
    bulb(probe,'receptor'+j+'_'+id,gold,pts.at(-1),[.046,.025,.025])
   }
   register(probe,'antenna','core',{center:[0,0,0],tip:[1.15,0,.38]})
  }
  const sensor=n.role==='sensor'
  handles.push({part:sensor?'probe_'+id:organ.name,mode:'pull',input:'pressure',anchor:sensor?[.56,0,.125]:'tip',axis:[0,-1,0],travel:1.18,release:'hold',stimulus:id,label:sensor?'轻触回声须':'按住光囊向下压',priority:sensor?10:1})
  joints[organ.name]={type:'flex',limits:[0,1]}
 }
 handles.sort((a,b)=>b.priority-a.priority)
 const drive={title:'环境与刺激',inputs:[{id:'pressure',label:'模拟压力'},{id:'sourceX',label:'流源左右'},{id:'sourceY',label:'流源升降'},{id:'strength',label:'局部强度'},{id:'rock',defaultU:.85,label:'移动洞壁凸岩'}],handles,joints,
 mechanisms:[{type:'mantle',graph,world,rest:g.rest??0,lag:g.lag??.082,recovery:g.recovery??.43,design:{...g,graph}}]}
 c.describe({schema:'genovate.artifact/1',edges})
 return {drive,viewer:{title:options.title??'霁渊',name:options.name??'HALOZOA    /    EUROPA',subtitle:options.subtitle??'裂光穿过冰顶。试着加压，剥开薄壳，看看藏在下面的光囊如何让位。',focusId:'plexus',stage:'abyss',camera:[.39,.34,1.55],art:{scale:graph.nodes.some(n=>n.role==='sensor')?.99:1.14,lighting:{key:'#d7ffff',rim:'#87f6f7',edge:2.4,environment:.63}},accent:'#97efd8',glow:0,detailId:handles[0].part,detailScale:2.45,defaultClip:'Respire',actions:[{id:'respond',clip:'Respire',label:'压力潮汐',feedback:env.effect,startSec:0,peakSec:c.duration*.42,beats:[[0,'静息'],[c.duration*.17,'外膜收束'],[c.duration*.45,'光囊错位'],[c.duration*.63,'释压回弹']]}],lab:{markers,shells:skins}},
 checks:world.id==='iceSea'?[{part:'fold_'+graph.nodes[0].id,times:[0,c.duration*.4],min:12}]:
  [{part:'organ_'+graph.nodes[0].id,path:'position',times:[0,c.duration*.5],min:.15},
   ...graph.nodes.filter(n=>n.role==='sensor').slice(0,1).map(n=>({part:'probe_'+n.id,times:[0,c.duration*.5],min:12}))]}
}
