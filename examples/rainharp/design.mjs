export async function build(c){
 const {T,root,add,key,mesh,q,mat,genome:g,proxy}=c,{PI,sin,cos}=Math
 const jade=mat(0x205963,.5,.31),gold=mat(0xf1ac54,.72,.25),shell=mat(0xf4dec0,.18,.42),ink=mat(0x152737,.4,.35)
 const opal=mat(0x77faff,.2,.19,0x158899),ruby=mat(0xe66c40,.23,.29,0x471b08)
 const silk=c.surface('RainSilk',(u,v)=>{
  const t=.04*sin(167*v)*cos(316*u),a=.035*cos(54*u+7*sin(12*v))
  return [.71+t,.232+a+t,.097+t,.5*t,.48+t,.15,.96]
 },{size:256,fallback:0xc45122})
 const at=(o,p)=>{o.position.set(...p);return o}
 const pearl=(p,id,pos,r,m)=>{const o=at(mesh(p,id,new T.SphereGeometry(1,proxy?10:20,12),m),pos);o.scale.set(...r);return o}
 const rail=(p,id,fn,r,m)=>mesh(p,id,c.rail(fn,r,proxy?10:38,7),m)
 const arc=[[-1.37,-1,0],[-1.22,.22,0],[-.81,1.3,0],[.08,1.55,0],[1.35,.76,0],[1.51,.18,0],[1.32,-.98,0]]
 const shape=arc.map(([x,y,z])=>[x*g.bow,y,z])
 const parts=shape.slice(1).map((to,i)=>({kind:'capsule',id:'arc'+i,from:shape[i],to,radius:[.154,.145,.168,.13,.137,.14][i],smooth:.21}))
 parts.push({kind:'box',id:'saddle',center:[0,-1.04,0],half:[1.55*g.bow,.23,.256],round:.16,smooth:.28})
 const harp=mesh(root,'yoke',await c.implicit(parts,{resolution:proxy?32:69,components:1,holes:1}),shell)
 c.describe({id:'yoke',node:'yoke',role:'arch',layer:'structure',inspect:{label:'盐晶共鸣框'}})
 const spine=new T.CatmullRomCurve3(shape.map(p=>new T.Vector3(...p)),false,'catmullrom',.19)
 for(let j=0;j<2;j++)rail(harp,'inlay'+j,u=>spine.getPoint(u).add(new T.Vector3(0,j*.039,.127)).toArray(),j?.009:.023,j?gold:jade)
 const cap=(i,x,y)=>{pearl(root,'cap'+i,[x,y,.03],[.185,.105,.185],jade);pearl(root,'dot'+i,[x,y,.204],[.061,.061,.041],gold)}
 cap(0,shape[2][0],1.3);cap(1,shape[3][0],1.55);cap(2,shape[4][0],.76)
 // Rolled brass ferrules tie the mineral bows into the string bed.
 for(const [index,edge] of [0,5].entries()){
  const a=new T.Vector3(...shape[edge]),b=new T.Vector3(...shape[edge+1]),d=b.clone().sub(a).normalize()
  for(const [j,f] of [.19,.22,.28,.32,.64,.68].entries()){
   const tor=at(mesh(harp,'bind'+index+'_'+j,new T.TorusGeometry(index?.142:.155,j===2?.034:.013,8,36),j===2?jade:gold),a.clone().lerp(b,f).toArray())
   tor.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),d)
  }
 }
 const tree=c.generate({kind:'branch',id:'salt',material:gold,tipMaterial:opal,jointMaterial:jade,origin:shape[2],direction:[-.34,1,0],radius:.045,depth:4,length:.41,taper:.78,decay:.73,spread:g.fan,bend:.16,seed:23})
 for(const [i,tip] of tree.tips.entries()){
  const cry=at(mesh(tree.root,'crystal'+i,new T.OctahedronGeometry(.079),opal),tip.xyz)
  cry.scale.y=1.85;cry.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(...tip.direction))
 }
 const wave=c.curve([[0,0],[.6,0],[3.27,1],[4.12,1],[6.9,0],[8,0]])
 const width=1.38*g.bow
 const foot=at(mesh(root,'foot',new T.CylinderGeometry(1,1,.053,52),jade),[0,-1.754,0])
 foot.scale.set(width*.48,1,.17)
 for(let i=0;i<17;i++){
  const x=(i-8)*.135*g.bow
  pearl(root,'marker'+i,[x,-1.046,.309],[.013,.034,.012],i%4?gold:opal)
 }
 c.generate({kind:'membrane',id:'bellows',material:silk,layer:'skin',weight:wave,at:[0,-1.17,0],surface:(u,v,k)=>{
  const a=u*2*PI,r=1-.53*v+.07*sin(9*PI*v)+.21*k*sin(v*PI)
  return [r*width*cos(a),-.57*v,r*.36*sin(a)]
 }})
 for(const i of [0,1]){
  const r=1-.53*i
  rail(root,'hem'+i,u=>[width*r*cos(2*PI*u),-1.17-.57*i,r*.36*sin(2*PI*u)],.037,gold)
 }
 c.generate({kind:'skinPanels',id:'bridge',material:jade,layer:'skin',cols:15,rows:1,gap:.08,depth:.02,surface:(u,v,h)=>[(u-.5)*width*2,-1.175+.29*v,.255+h+.045*sin(PI*v)],paint:i=>i%4?jade:gold})
 const notes=[],checks=[],n=9
 for(let i=0;i<n;i++){
  const x=(-1.03+.265*i)*g.bow
  const j=shape.findIndex((p,j)=>j&&p[0]>=x),a=shape[j-1],b=shape[j]
  const y=a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0])
  const t0=.43+i*.216,up=c.curve([[0,0],[t0,0],[t0+1.65,1],[4.46,1],[6.12+.175*i,0],[8,0]])
  const x0=x+.05*sin(i)
  c.generate({kind:'route',id:'wire'+i,material:gold,points:[[x0,-.91,.04],[x,.04,.05],[x,y,.045]],radius:.0095,ferrule:ink,collarRadius:.043,steps:18})
  const p=pearl(root,'rain'+i,[x0,-.66,.06],[.065,.113,.065],i===5?ruby:opal)
  key(p,'position',t=>{const k=up(t),h=-.66+(y+.35)*k;return [x+(x0-x)*Math.max(0,(.04-h)/.95),h,.061]})
  key(p,'scale',t=>[.067,.096+.08*sin(up(t)*PI),.067])
  checks.push({part:p.name,path:'position',axis:1,min:.8,times:[0,4.1]})
  notes.push({id:'n'+i,pivot:[x0,-.92,.073],axis:[1,0,0],label:'音锤 '+(i+1),tip:[0,.03,.42]})
  pearl(root,'tuner'+i,[x,y,.12],[.054,.058,.046],gold)
 }
 c.generate({kind:'deploy',id:'keys',panels:notes,limits:[-1.4,0],angle:(t,u,i)=>-g.stroke*wave(Math.max(0,t-.1*i)),make(c,o,p,i){
  const shaft=at(mesh(o,p.id+'Arm',new T.BoxGeometry(.073,.055,.437),gold),[0,0,.19])
  for(const end of [.1,.31]){const ferrule=at(mesh(o,p.id+'Cuff'+Math.round(end*100),new T.TorusGeometry(.047,.011,7,16),jade),[0,0,end])}
  pearl(o,p.id+'Hammer',[0,0,.41],[.088,.081,.119],i%3===0?ruby:ink)
  pearl(o,p.id+'Pin',[0,0,0],[.075,.075,.075],jade)
 }})
 checks.push({part:'keys_n1',times:[0,4],min:29},{part:'bellows_Film',path:'morphTargetInfluences',times:[0,4],min:.75})
 const beats=[[0,'盐洞静默'],[.44,'第一滴逆流'],[2.2,'雨声追逐'],[4,'琴腹吸满云雾'],[4.65,'最后一排回响'],[7.7,'回到寂静']]
 return {checks,viewer:{title:'逆雨琴',name:'RAIN HARP   /   HALITE CAVERN',subtitle:'一场雨在盐洞里倒着落下。铜弦送回水滴，风箱把余音留在洞底。',focusId:'rain5',detailId:'keys_n4',detailScale:3.4,stage:'eclipse',camera:[.45,.22,1],art:{scale:1.16,exposure:1.08},accent:'#ffbd6c',defaultClip:'Call',peakSec:2.28,beats,actions:[{id:'play',label:'让雨倒流',clip:'Call',feedback:'铜弦依次唤起雨滴',startSec:.2,peakSec:3.74,beats,control:{label:'回响',input:[[0,0],[1,4],[0,8]]}}]}}
}
