export function build(c){
 const {T,root,mesh,add,mat,key}=c
 const wood=mat(0x612e2c,.3,.39),rim=mat(0xbb7344,.51,.31),edge=mat(0xf1b672,.3,.26)
 const p=[[ -2.55,-.17,.42],[-1.78,.18,-.59],[-1.19,-.08,1.02],[-.48,.42,-1.34],[.21,.13,.24],[.91,-.1,1.62],[1.28,.23,-.8],[2.08,.52,-1.61],[2.65,.12,.32]]
 const actions=[]
 for(const [i,[x,y,z]] of p.entries()){
  const lamp=add(root,'buoy'+i)
  lamp.position.set(x,y,z)
  const a=.28+.057*Math.sin(i*4.1),h=.33+.06*(i%3)
  const paper=mat(i%3===0?0xf86749:i%3===1?0xffd077:0xffead0,.08,.64)
  paper.emissive.set(i%3?0xff9f53:0xff563c);paper.emissiveIntensity=.48
  const body=mesh(lamp,'silk'+i,new T.LatheGeometry(Array.from({length:35},(_,k)=>new T.Vector2(a*(.65+.35*Math.sin(Math.PI*k/34))+.008*(k%2),h*(2*k/34-1))),24),paper)
  for(const j of [-1,1]){
   mesh(lamp,'cap'+i+'x'+(j+1),new T.CylinderGeometry(a*.73,a*.73,.058,40),wood).position.y=h*j
   mesh(lamp,'brass'+i+'x'+(j+1),new T.TorusGeometry(.72*a,.015,8,40).rotateX(Math.PI/2),edge).position.y=j*(h+.024)
  }
  for(let k=0;k<6;k++){
   const pts=Array.from({length:12},(_,j)=>{const r=a*(.65+.35*Math.sin(Math.PI*j/11))+.008;return new T.Vector3(r*Math.cos(k*1.047),h*(2*j/11-1),r*Math.sin(k*1.047))})
   mesh(lamp,'rib'+i+'x'+k,new T.TubeGeometry(new T.CatmullRomCurve3(pts),18,.007,6),rim)
  }
  mesh(lamp,'skirt'+i,new T.ConeGeometry(.071,.24,16).rotateZ(Math.PI),paper).position.y=-h-.136
  const wave=mesh(root,'ripple'+i,new T.TorusGeometry(.36,.009,6,64).rotateX(Math.PI/2),rim)
  wave.position.set(x,-1.04,z)
  key(lamp,'position',t=>[x,y+.115*Math.sin(t*Math.PI/3-i*.75),z])
  key(wave,'scale',t=>[1,1,1].map(()=>1+.21*Math.cos(t*Math.PI/3-i*.75)))
  c.describe({id:lamp.name,node:lamp.name,role:'浮灯',layer:'core'})
  actions.push({node:lamp.name,index:i,path:'position',axis:[0,1,0],amount:1.44},{node:lamp.name,index:i,amount:.61,delay:.08})
 }
 const edges=[[0,1],[0,2],[1,3],[2,4],[3,4],[4,5],[4,6],[6,7],[5,8],[7,8]]
 const field={title:'两岸灯语',sites:[0,8].map(index=>({input:'bank'+index,part:'buoy'+index,index,label:index?'提起右岸灯':'提起左岸灯',tap:true,release:'hold',anchor:[0,.06,.26]})),actions,edges:edges.flatMap(([x,y])=>[[x,y],[y,x]]),count:9,delay:.135,decay:.14}
 return {field,viewer:{title:'两岸灯语',name:'Evensong',subtitle:'拨起任意一岸的灯，看另一岸如何回应。松手之后，波纹会慢慢平息。',stage:'abyss',camera:[.19,.44,1],art:{scale:1.18},accent:'#ffbf82',focusId:'buoy4',detailId:'buoy2',defaultClip:'Greet',actions:[{id:'shoal',clip:'Greet',label:'晚风',feedback:'灯影起落',startSec:0,peakSec:1.5}],beats:[[0,'风起'],[3,'回落']],inspections:[{part:'buoy0',time:1.5,scale:2,direction:[0,.4,1]},{part:'buoy8',time:3,scale:2,direction:[0,.4,1]}]},checks:[{part:'buoy0',path:'position',axis:1,sign:-1,times:[1.5,4.5],min:.21}]}
}
