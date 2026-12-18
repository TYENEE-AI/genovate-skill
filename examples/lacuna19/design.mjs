export function build(c){
 const {T,mat,genome:g,fabrication:{conduit}}=c,{part,drive,put,set,finish,responses,edges}=c.stageKit()
 const {PI,sin,cos,pow}=Math,tau=PI*2,n=12,line=c.direction==='strand',m=g.mode
 const ink=mat(0x073b4b,.4,.29),aqua=mat(0x13a89b,.28,.27,0x032425),kelp=mat(0x143865,.32,.3),pear=mat(0xd4e86a,.26,.26,0x52411b),op=mat(0x91dfc7,.19,.24,0x042927),flame=mat(0xeb744e,.32,.31,0x592017)
 const core=part('pool','空心母苔',[0,0,0],null)
 const seed=(p,id,s,x,y,z,r,a=r,b=r)=>put(p,id,new T.SphereGeometry(1,16,10).scale(r,a,b),s,[x,y,z])
 const root=i=>line?[(i-5.5)*.54,.32*sin(i*.77),0]:[.557*cos(i*tau/n),.557*sin(i*tau/n),.073*sin(i*PI*.5)]
 if(line)put(core,'limb',conduit(Array.from({length:n},(_,i)=>root(i)),.081,.22),ink)
 else for(let j=0;j<3;j++){
  const ring=new T.TorusGeometry(.558+.044*(j-1),j===1?.069:.025,12,96)
  const a=ring.attributes.position
  for(let k=0;k<a.count;k++)a.setZ(k,a.getZ(k)+.073*sin(3*Math.atan2(a.getY(k),a.getX(k)))-.22+.031*j)
  ring.computeVertexNormals();put(core,'braid'+j,ring,j===0?op:ink)
 }
 const objects=[]
 for(let i=0;i<n;i++){
  const [x,y,z]=root(i),angle=line?(i%2?PI/2:-PI/2):i*tau/n,w=cos(angle),d=sin(angle)
  const lumen=m===1&&i%3===0,middle=m===2&&i%2===0
  const size=(1.43+.19*sin(2*angle+.2)+.16*cos(5*angle))*g.scale
  const b=c.add(core,'neck'+i);b.position.set(x,y,z);b.rotation.z=angle
  seed(b,'bulb'+i,ink,0,0,-.062,.147,.143,.206)
  seed(b,'pore'+i,pear,-.082,0,.16,.043)
  const hub=part('petal'+i,'浮囊 '+(i+1),[0,0,0],[w,d,.85],b.name,1)
  edges.at(-1).from={part:'pool',anchor:[x,y,z]}
  const leaf=new T.SphereGeometry(1,30,34),v=leaf.attributes.position
  for(let j=0;j<v.count;j++){
   const u=(v.getY(j)+1)*.5,l=v.getX(j),e=v.getZ(j),t=(.22+.21*u)*l
   v.setXYZ(j,-t,.084*e+.13*l*l+.096*sin(u*PI*2)+.04*l*sin(u*12),u*size)
  }
  leaf.computeVertexNormals()
  put(hub,'silk'+i,leaf,i%3===1?aqua:kelp)
  for(let j=-1;j<=1;j++){
   const path=Array.from({length:14},(_,k)=>{const u=.055+k*.069,l=j*.78*sin(PI*u)
    return [-l*(.22+.21*u),.093+.125*l*l+.096*sin(u*PI*2)+.04*l*sin(u*12),u*size]})
   put(hub,'vein'+i+'v'+(j+1),conduit(path,j===0?.016:.008,.026),j?op:pear)
  }
  seed(hub,'eye'+i,i%3?op:flame,0,.036,size,.043,.042,.093)
  drive(hub,'reach'+i,'hinge',[0,1,0],.22,lumen?1.81:middle?.94:1.46,g.lag*(1+.26*sin(i)),[[0,0],[1,1]],.009*i)
  if(lumen||middle){
   const p=part('lens'+i,lumen?'分枝采光':'内卷贮光',[0,.04,size*.81],[w,d,1],hub.name,0)
   seed(p,'collector'+i,flame,0,.066,0,.18,.075,.213)
   drive(p,'reach'+i,'hinge',[0,1,0],0,lumen?.55:-.76)
   for(let k=0;k<3;k++)seed(p,'ray'+i+'q'+k,pear,.168*(k-1),.072,.173,.018,.024,.22)
  }
  if(i)objects.push({id:'ray'+i,label:'光丝 '+(i+1),center:[0,-4.7-i*.15,-4],shape:'sphere',radius:.018,color:0x41bdba,dragAxis:[1,0,0],range:[0,1]})
 }
 const dust=mat(0x38bab0,.13,.39,0x11665a)
 for(let j=0;j<128;j++){
  const a=j*2.4,r=2.53+3.4*pow(sin(13*j),2),x=r*cos(a),y=r*sin(a)
  set(new T.SphereGeometry(.013+.017*(j%7)/7,6,5),j%7?dust:pear,x,y,-4+sin(j*1.3)*6)
 }
 for(let j=0;j<6;j++)set(new T.TorusGeometry(4+j*.53,.042+.02*j,8,90),ink,2*cos(j),2*sin(j),-3-j*.6).rotation.x=j*.23
 const a=finish({title:'无隙',name:'LACUNA   /   PELAGIC',verb:'织光',hint:'拨动光丝，观察浮囊舒展',observe:'十二片叶各记住一道光',success:'第一条叶脉正在舒展',eye:[.035,.07,1],frame:1.15,point:[0,-2.25,.08],focus:'petal0',anchor:[0,.08,.9],color:'#85dfcf',sky:0x071828,feedback:'开度',world:'ocean',objects,extra:{lightUI:false},presentation:{titleAxis:'spine',gauge:'halo',controlEdge:'inset',instrument:'pulse'},lighting:{sky:[0x092538,0x0d2244,0x034960],ownGround:true,mist:[4,14],direction:[.36,.83,.48],reflection:.56,strength:3.58}})
 a.viewer.sceneTask.responses.forEach((r,i)=>{if(i)r.object='ray'+i})
 a.viewer.sceneTask.interaction.contour=a.viewer.sceneTask.responses.map(r=>r.object)
 return a
}