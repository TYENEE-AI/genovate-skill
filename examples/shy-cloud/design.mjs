export async function build({T,root,mesh,add,mat,key,q,random}){
 const pi=Math.PI
 const paper=mat(0xf4f0fb,.04,.65),cream=mat(0xffdebe,.12,.52)
 const ink=mat(0x1f1639,.15,.28),rose=mat(0xfb927e,.14,.48)
 const knot=mat(0xffac57,.5,.25,0x462108)
 const blues=[0x8bb8fa,0xb9d4ff,0x7079c4,0xb0aff4,0xd1c7ff,0xffd2c1].map(c=>mat(c,.11,.54))
 const ease=x=>{x=T.MathUtils.clamp(x,0,1);return x*x*(3-2*x)}
 const fold=u=>ease((u-.16)/.19)-.28*ease((u-.52)/.1)+.23*ease((u-.62)/.08)-.95*ease((u-.71)/.25)
 function ell(p,id,xyz,scale,m,detail=1){
   const o=mesh(p,id,new T.IcosahedronGeometry(1,detail),m)
   o.position.set(...xyz);o.scale.set(...scale);return o
 }
 function facet(p,id,verts,m){
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(verts.flat(),3))
   g.computeVertexNormals()
   return mesh(p,id,g,m)
 }
 const face=add(root,'face')
 ell(face,'brow',[0,.17,0],[.79,.69,.6],paper)
 ell(face,'chin',[0,-.16,.09],[.87,.46,.57],paper)
 for(const sign of [-1,1]){
   const s=sign<0?'left':'right'
   ell(face,s+'_puff',[sign*.61,.04,-.07],[.46,.43,.48],paper)
   const eye=ell(face,s+'_eye',[sign*.26,.05,.625],[.052,.095,.056],ink,2)
   key(eye,'scale',(t,u)=>[.052,.095-.079*fold(u),.056])
   ell(face,s+'_blush',[sign*.436,-.081,.545],[.084,.036,.03],rose)
   const wing=add(root,s+'_wing')
   wing.position.set(.71*sign,-.37,.7+(sign>0?.11:0))
   // A pleated fan. Its base rises and the leading edge sweeps across the face.
   const ridges=[]
   for(let i=0;i<=8;i++){
     const u=i/8,a=-.24+u*1.7,L=1.25+.61*Math.sin(pi*u)+(i%2?-.17:.06)
     ridges.push([sign*L*Math.cos(a),L*Math.sin(a),.18+(i%2?.02:.29)])
   }
   for(let i=0;i<8;i++){
     const a=ridges[i],b=ridges[i+1],f=a.map((x,j)=>(x+b[j])*.31)
     f[2]=i%2?.36:.13
     facet(wing,'panel_'+s+i,[[0,0,0],a,f],blues[(i+1)%5])
     facet(wing,'pleat_'+s+i,[[0,0,0],f,b],blues[(i+3)%5])
     facet(wing,'hem_'+s+i,[a,b,f],i%3?paper:cream)
   }
   ell(wing,s+'_hinge',[0,0,0],[.107,.107,.107],knot)
   key(wing,'quaternion',(t,u)=>q(.04,-sign*.1,sign*(.065*Math.sin(t*pi/3)+1.69*fold(u-(sign>0?.022:0)))))
   key(wing,'scale',(t,u)=>[1-.22*fold(u),1-.31*fold(u),1])
 }
 key(face,'position',(t,u)=>[.085*Math.sin(pi*2*u),.04-.25*fold(u)+.14*ease((u-.48)/.08)*(1-ease((u-.61)/.08)),0])
 key(root,'quaternion',(t,u)=>q(.05+.14*fold(u),.16*Math.sin(2*pi*u),-.055*Math.cos(2*pi*u)))
 key(root,'position',(t,u)=>[0,.11*Math.sin(2*pi*u),0])
 for(let i=0;i<7;i++){
   const x=(i-3)*.207,depth=random()*.24-.12,rest=-.8-random()*.49
   const drop=mesh(root,'rain_'+i,new T.OctahedronGeometry(.091),i%2?blues[0]:knot)
   drop.scale.set(.68,1.51,.7)
   key(drop,'position',(t,u)=>[x+.05*Math.sin(2*pi*u+i),rest+.3*fold(u)+.16*Math.cos(2*pi*u+i),depth])
 }
 return {
  viewer:{title:'怕羞云',name:'Paper Nimbus',subtitle:'一靠近，它就拿纸翼遮住脸。再等一下，它会偷偷看你。',stage:'dusk',accent:'#d4cdff',focusId:'face',camera:[.1,.05,1],defaultClip:'Peek',
   beats:[[0,'慢慢飘来'],[.96,'发现你了'],[2.13,'藏好了'],[3.22,'偷看一眼'],[3.99,'又躲回去'],[4.44,'放下翅膀']],
   actions:[{id:'approach',clip:'Peek',label:'靠近一点',feedback:'纸翼合起来了',effect:'none',startSec:.96}]},
  checks:[{part:'left_wing',times:[0,3],min:88},{part:'right_wing',times:[0,3],min:88},{part:'face',path:'position',axis:1,times:[3,3.6],min:.1}]
 }
}
