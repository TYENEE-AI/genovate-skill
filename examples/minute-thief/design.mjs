// A misplaced minute slips from one eccentric ring into the next.
export async function build({T,root,add,mesh,mat,key,q,random,forma}){
 const tau=Math.PI*2
 const brass=mat(0xe4a355,.82,.23),bone=mat(0xffedc3,.4,.24,0x402510)
 const bronze=mat(0x904632,.72,.28),ink=mat(0x1e2131,.63,.26)
 const blue=mat(0x46c5ba,.44,.21,0x124e50),ember=mat(0xff8454,.25,.19,0xe73709)
 const ring=(p,id,r,w,m,z=0)=>{
   const o=mesh(p,id,new T.TorusGeometry(r,w,10,112),m);o.position.z=z;return o
 }
 const ball=new T.SphereGeometry(1,20,14)
 function bead(p,id,x,y,z,r,m){
   const b=mesh(p,id,ball,m);b.scale.setScalar(r);b.position.set(x,y,z);return b
 }
 const ease=x=>{x=T.MathUtils.clamp(x,0,1);return x*x*(3-2*x)}
 const steal=u=>ease((u-.16)/.34)-ease((u-.54)/.42)
 const outside=add(root,'outer'),inside=add(root,'inner')
 outside.position.set(-.14,.09,0);inside.position.set(.17,-.13,.14)
 // An annulus modeled by Forma lies on XZ. Rotate only its static child.
 const bezel=(await forma('bezel = pipe(1.73,1.42,0.10) | smooth()')).children[0]
 const dial=mesh(outside,'enamel',bezel.geometry,ink);dial.rotation.x=Math.PI/2
 ring(outside,'rim',1.74,.037,brass);ring(outside,'face',1.423,.022,brass,.06)
 ring(outside,'track',1.624,.009,bronze,.063)
 const mark=new T.BoxGeometry(1,1,1)
 for(let i=0;i<60;i++){
   const a=tau*i/60,big=i%5===0
   const o=mesh(outside,'minute_'+i,mark,big?bone:brass)
   o.position.set(-1.54*Math.sin(a),1.54*Math.cos(a),.068)
   o.scale.set(big?.032:.013,big?.168:.074,.022);o.rotation.z=a
   if(big)bead(outside,'jewel_'+i,-1.67*Math.sin(a),1.67*Math.cos(a),.076,i===0?.07:.028,i===0?ember:blue)
 }
 key(outside,'quaternion',(t,u)=>q(.14,.06,1.57*steal(u)))
 ring(inside,'moonrail',1.12,.045,bronze);ring(inside,'inlay',1.118,.012,bone,.045)
 ring(inside,'rim2',.93,.02,brass);ring(inside,'wire',.86,.008,blue)
 for(let i=0;i<24;i++){
   const a=tau*i/24
   const k=mesh(inside,'spoke_'+i,mark,i%3?brass:blue)
   k.position.set(-Math.sin(a),Math.cos(a),0);k.scale.set(.016,.17,.019);k.rotation.z=a
 }
 bead(inside,'moon',.71,.85,.085,.184,blue)
 key(inside,'quaternion',(t,u)=>q(-.22,.25,-2.36*steal(u)))
 const arm=add(root,'hand')
 arm.position.z=.48
 const shape=new T.Shape()
 shape.moveTo(-.055,-.49);shape.lineTo(.055,-.49);shape.lineTo(.08,.18);shape.lineTo(0,1.53);shape.lineTo(-.08,.18);shape.closePath()
 mesh(arm,'needle',new T.ExtrudeGeometry(shape,{depth:.03,bevelSize:.014,bevelThickness:.012,bevelSegments:2}),bone)
 bead(arm,'weight',0,-.47,.018,.105,ember)
 // The hand stays completely still during the hesitation, then catches up.
 key(arm,'quaternion',(t,u)=>q(0,0,-.62-1.84*ease((u-.17)/.21)+2.72*ease((u-.54)/.15)-.88*ease((u-.77)/.21)))
 const sun=bead(root,'sun',0,0,.55,.235,ember)
 key(sun,'scale',(t,u)=>Array(3).fill(.21+.085*steal(u)))
 ring(root,'halo',.35,.019,brass,.53)
 for(let i=0;i<2;i++){
   const arc=add(root,'orbit_'+i)
   ring(arc,'strand_'+i,1.97+i*.12,.011,i?brass:blue)
   for(let j=0;j<6;j++){
     const a=random()*tau,r=1.97+i*.12
     bead(arc,'satellite_'+i+'_'+j,r*Math.cos(a),r*Math.sin(a),0,j===0?.102:.045,j%2?brass:bone)
   }
   key(arc,'quaternion',(t,u)=>q(.63+i*.38,.48,i*2.49+.26*Math.sin(u*tau)))
 }
 key(root,'quaternion',(t,u)=>q(.06*Math.sin(u*tau),-.22+.09*Math.cos(u*tau),-.12))
 return {
   viewer:{title:'窃分仪',name:'Minute Thief',subtitle:'两道星轨相向倒转。指针迟疑一瞬，再追回失去的一分钟。',stage:'eclipse',accent:'#ffc482',camera:[.13,.08,1],focusId:'sun',defaultClip:'Stolen_minute',
    beats:[[0,'守时'],[.8,'星轨逆转'],[1.9,'指针停住了'],[2.7,'追赶时间'],[3.85,'重新同步']],
    actions:[{id:'steal',label:'偷走一分钟',clip:'Stolen_minute',startSec:.8,feedback:'时间开始倒流',effect:'pulse'}]},
   checks:[{part:'inner',times:[0,2.5],min:110},{part:'outer',times:[0,2.5],min:75},{part:'hand',times:[2.7,3.45],min:130}]
 }
}
