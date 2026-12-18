export function build(c){
 const {T,mat,genome:g,fabrication:{plate,conduit,ferrule}}=c
 const {part,put,block,set,drive,finish,edges,groups}=c.stageKit()
 const {PI,sin,cos}=Math,tau=2*PI,n=9,high=c.direction==='tower',baseY=high?.31:-.72
 const jade=mat(0x316458,.32,.29),teal=mat(0x1c423e,.24,.32),gold=mat(0xb98546,.78,.24),cream=mat(0xf8edcf,.07,.31),pink=mat(0xcf806f,.16,.41),glaze=mat(0xf0bdaa,.08,.37),oak=mat(0x996743,.04,.65)
 const base=part('cup','莲心座',[0,0,0],null)
 const pin=(p,id,m,y,r,h,x=0,z=0)=>put(p,id,new T.CylinderGeometry(r,r*.97,h,60),m,[x,y,z])
 pin(base,'foot',teal,-1.129,.37,.19)
 pin(base,'trim',gold,-1.024,.37,.042)
 pin(base,'stem',teal,(baseY-1)*.5,high?.129:.368,baseY+1)
 put(base,'socket',ferrule(.26,.215,.31),gold,[0,baseY+.15,0]).rotation.x=PI/2
 for(let i=0;i<4;i++){const t=c.add(base,'tier'+i);t.position.y=baseY+.15;put(t,'level'+i,ferrule(.209-.027*i,.187-.027*i,.32),i%2?teal:gold).rotation.x=PI/2;drive(t,'hoist','slide',[0,1,0],0,(i+1)*[.91,1.135,.68][g.mode]/5,g.lag,[[0,0],[.33,0],[.89,1],[1,1]],.086)}
 const dial=part('pad','荷叶转盘',[0,-.966,0],[0,-1,0],undefined,0)
 const pts=Array.from({length:80},(_,i)=>{const a=-PI+.105+i*(tau-.21)/79,r=1.47+.031*cos(a*9)+.04*sin(2*a);return [r*cos(a),r*sin(a)]})
 put(dial,'blade',plate([...pts,[-.565,0]],.097,[[0,0,.408]],.026),jade).rotation.x=-PI/2
 for(let j=-8;j<=8;j++){
  const a=j*.346
  put(dial,'vein'+(j+8),conduit([.43,.71,1.03,1.37].map(r=>[r*cos(a),.053,r*sin(a+.052*r)]),.012,.066),j===0?gold:teal)
 }
 pin(dial,'handle',gold,.113,.108,.154,1.334,0)
 const lift=[.91,1.135,.68][g.mode]
 const basin=part('basin','回形针莲蓬',[0,baseY+.346,0],[0,1,0],undefined,2)
 drive(basin,'hoist','slide',[0,1,0],0,lift,g.lag,[[0,0],[.33,0],[.89,1],[1,1]],.086)
 drive(dial,'turn','hinge',[0,1,0],0,-1.76,.025)
 pin(basin,'piston',gold,-.154,.096,.38)
 pin(basin,'puck',jade,.028,.508,.175)
 put(basin,'lip',ferrule(.566,.479,.222),gold,[0,.095,0]).rotation.x=PI/2
 for(let j=0;j<7;j++){
  const a=j*tau/7
  pin(basin,'seed'+j,teal,.119,.072,.01,.312*sin(a),.312*cos(a))
 }
 for(let j=0;j<5;j++){
  const pts=[[-.076,0,.076],[-.076,0,-.24],[.062,0,-.24],[.062,0,.235],[-.118,0,.235],[-.118,0,-.136]]
  put(basin,'clip'+j,conduit(pts,.013,.061),j===3?pink:cream,[.19*sin(j*1.8),.139+j*.029,.14*cos(j*1.8)]).rotation.y=j*1.6
 }
 for(let j=0;j<n;j++){
  const a=tau*j/n,h=(1.52+.142*cos(a*3))*g.scale,x=.684*sin(a),z=.684*cos(a)
  const mount=c.add(base,'crown'+j);mount.position.set(x,baseY,z);mount.rotation.y=a
  const petal=part('sepal'+j,'瓷瓣 '+(j+1),[0,0,0],[sin(a),.25,cos(a)],mount.name,0)
  edges.at(-1).from={part:'cup',anchor:[x,baseY,z]}
  const shell=new T.SphereGeometry(1,32,36),v=shell.attributes.position
  for(let k=0;k<v.count;k++){
   const u=(v.getY(k)+1)/2,d=v.getX(k)
   v.setXYZ(k,(.349-.149*u)*d,u*h,.314*sin(PI*u)-.378*u*u+.063*v.getZ(k)-.067*d*d)
  }
  shell.computeVertexNormals()
  put(petal,'china'+j,shell,j%3===0?glaze:cream)
  for(const k of [-1,0,1]){
   const points=Array.from({length:18},(_,idx)=>{const u=.06+.049*idx,w=Math.sqrt(1-(2*u-1)**2),d=k*.52*w
    return [(.349-.149*u)*d,u*h,.314*sin(PI*u)-.378*u*u+.063*w*Math.sqrt(1-(k*.52)**2)-.067*d*d]})
   put(petal,'line'+j+'r'+(k+1),conduit(points,.008,.02),k?glaze:gold)
  }
  put(petal,'hinge'+j,new T.CylinderGeometry(.074,.074,.314,18),gold).rotation.z=PI/2
  const offset=j*.049
  drive(petal,'angle'+j,'hinge',[1,0,0],0,g.mode===1?1.28:g.mode===2?.81:1.08,.081,[[0,0],[.032+offset,0],[.565+offset,1],[1,1]],j*.012)
 }
 put(base,'rim',ferrule(.716,.585,.093),gold,[0,baseY-.032,0]).rotation.x=PI/2
 pin(base,'hub',teal,baseY-.059,.661,.068)
 if(g.mode){
  const p=part(g.mode===1?'sleeve':'lid',g.mode===1?'二级伸缩套':'低位分格盘',[0,g.mode===1?baseY+.47:.149,0],[0,1,0],g.mode===1?'cup':'basin',g.mode===1?3:0)
  if(g.mode===1){put(p,'collar',ferrule(.148,.108,.584),gold).rotation.x=PI/2;drive(p,'hoist','slide',[0,1,0],0,.52)}
  else pin(p,'partition',gold,.033,.034,.126)
 }
 block(oak,0,-1.425,0,18,.4,13)
 const paper=mat(0xeacda6,.02,.82)
 for(let j=0;j<4;j++)block(j===2?jade:paper,-3,-1.177+j*.049,-1.72,2.95,.044,3.69).rotation.y=.241+.148*sin(j)
 for(let i=0;i<8;i++)block(i%3?teal:gold,2.28+.25*i,.2,-4.02,.234,2.93+.61*sin(i),1.34)
 for(let i=0;i<17;i++)block(cream,-7+i*.68,.79,-5.61,.446,7,.21).rotation.y=.54
 for(let j=0;j<40;j++)block(j%3?oak:gold,0,-1.225,j*.31-6,16,.0015,.004)
 const item=finish({title:'叠露',name:'NYMPH   /   DESK',verb:'转叶',hint:'转动底下的荷叶，反转即可收起',observe:'让莲蓬托起回形针',success:'莲蓬正在升起',eye:[.82,.59,1.27],frame:1.18,focus:'pad',anchor:[1.334,.176,0],feedback:'举升',point:[0,-.989,1.82],color:'#733923',lighting:{ownGround:true,mist:[4.7,12],strength:3.8,direction:[-.9,1,.23],reflection:.55,sky:[0x9b6740,0xc4ae89,0xfff4d1]},presentation:{instrument:'fold',gauge:'seal',titleAxis:'stamp',controlEdge:'ledger'}})
 item.viewer.sceneTask.interaction.gesture='rotate'
 return item
}