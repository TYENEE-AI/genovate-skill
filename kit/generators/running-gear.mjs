// Serviceable walking module. Knee is the origin, X points at the ankle,
// local Z is the hinge pin. All hoses in this module use one rigid frame.
export function runningGear(c,{a,b,h,pad,id,front,rear,side,palette,B}){
 const {T,mech:{place,line,group,axle,bolts},fab:{block}}=c
 const {skin,rib,alloy,inlay,accent}=palette
 const {sin,cos,PI}=Math
 const p=(type)=>type+id
 const cool=c.mat(0x19535a,.35,.29,0x075563)
 const bush=(parent,key,x,y,z,outer,inner,length,material)=>{
  const dir=group(parent,p(key),x,y,z);dir.rotation.x=PI/2
  axle(dir,p(key+'Seat'),material,outer,length,[0,0,0],inner)
  return dir
 }
 // A stepped, through-bored outer race supports the former floating seal.
 const joint=bush(b,'bossK',0,0,0,.184,.104,.425,alloy)
 for(const sign of [-1,1]){
  const end=sign<0?'In':'Out'
  const lock=group(joint,p('nut'+end),0,sign*.207,0)
  if(sign<0)lock.rotation.z=PI
  axle(lock,p('sealRing'+end),rib,.192,.04,[0,0,0],.139)
  axle(lock,p('bearing'+end),alloy,.116,.063,[0,.011,0],.074)
  if(!c.proxy)place(lock,p('stud'+end),bolts(8,.17,.014,.013,{y:.024}),inlay)
 }
 const barrel=(name,x1,x2,width,angle,material)=>{
  const surface=(u,v,d)=>{
   const alpha=(v-.5)*angle
   const r=(width*(1-.29*u)+d)*(.91+.09*sin(PI*u)**.48)
   return [x1+(x2-x1)*u,r*cos(alpha),r*sin(alpha)]
  }
  place(b,p(name),c.form.panel(surface,{rows:14,cols:18,thickness:.029,reverse:true}),material)
  return surface
 }
 const seat=barrel('saddle',.11,.42,.251,3.39,rib)
 const cover=barrel('shield',.45,front?.94:rear?.83:.91,.232,2.77,front?inlay:skin)
 const band=(fn,t,key,m,w)=>line(b,p(key),m,Array.from({length:17},(_,i)=>fn(t,.018+.964*i/16,.008)),w,16)
 band(seat,.78,'lip',alloy,.016)
 band(seat,.22,'oilSeal',rib,.014)
 for(let j=0;j<4;j++)line(b,p('coolant'+j),j===0?alloy:rib,Array.from({length:9},(_,k)=>seat(.34+j*.095,.35+.3*k/8,.005)),.009,10)
 band(cover,.1,'gasket',rib,.014)
 band(cover,.82,'clamp',front?accent:rib,.022)
 for(const sign of [-1,1]){
  const k=sign>0?'P':'N'
  block(b,p('lugCase'+k),[.21,.11,.083],.021,alloy,[.341,.054,sign*.164])
  block(b,p('tipCase'+k),[.175,.136,.093],.018,rib,[1.182,.03,sign*.115])
  const start=[.366,.09,sign*.192],end=[1.16,.079,sign*.147]
  line(b,p('serviceLine'+k),sign<0?rib:accent,[start,[.51,.15,sign*.249],[.77,.115,sign*.241],[1.02,.082,sign*.206],end],.022,17)
  for(const [i,v] of [start,end].entries()){
   const nut=group(b,p('ferrule'+k+i),...v);nut.rotation.x=sign*PI/2
   axle(nut,p('collarEnd'+k+i),alloy,.05,.092,[0,0,0],.019)
   axle(nut,p('clinch'+k+i),rib,.055,.026,[0,.025,0],.036)
  }
  block(b,p('slide'+k),[.52,.074,.072],.013,alloy,[1.143,-.028,sign*.135])
 }
 // Capture both lower rails in the ankle fork. No change in pad orientation
 // is propagated into the fixed hydraulic lines above this last joint.
 bush(b,'ankle',B,0,0,.118,.055,.335,alloy)
 for(const s of [-1,1])block(b,p('fork'+(s<0?'a':'b')),[.25,.143,.058],.025,rib,[B-.095,0,s*.131])
 if(front){
  const feeler=group(pad,p('whisker'),.03,-.08,.19)
  block(feeler,p('guard'),[.494,.131,.16],.034,rib,[0,.049,.047])
  for(let j=0;j<3;j++)block(feeler,p('signal'+j),[.083,.026,.061],.007,j===1?inlay:cool,[(j-1)*.117,.108,.076])
  for(const s of [-1,1]){
   const k=s<0?'a':'b'
   line(feeler,p('detector'+k),alloy,[[s*.13,0,0],[s*.18,.026,.21],[s*.174,-.03,.385]],.029)
   block(feeler,p('sonar'+k),[.125,.093,.114],.022,accent,[s*.174,-.03,.385])
   block(feeler,p('lens'+k),[.088,.044,.04],.012,cool,[s*.174,-.03,.448])
  }
 }else if(rear){
  block(pad,p('brake'),[.54,.21,.34],.047,rib,[0,-.113,-.272])
  for(const s of [-1,1])line(pad,p('heelBrace'+(s<0?'a':'b')),accent,[[s*.12,0,-.01],[s*.23,.052,-.18],[s*.23,-.1,-.37]],.043)
  for(let k=0;k<4;k++)block(pad,p('cleat'+k),[.102,.079,.407],.012,k===0?accent:alloy,[(k-1.5)*.128,-.203,-.31])
  barrel('heel',.86,1.35,.182,3.38,rib)
 }else{
  // Load shoes have a split guide, collars and an exposed polished section.
  const body=group(b,p('jack'),.97,.112,0);body.rotation.z=-PI/2
  axle(body,p('shellJack'),rib,.104,.32,[0,0,0],.057)
  axle(body,p('slideJack'),alloy,.052,.37,[0,.188,0])
  for(let k=0;k<3;k++)axle(body,p('wiper'+k),k===0?accent:inlay,.109,.031,[0,.092+k*.041,0],.053)
  block(pad,p('stabilizer'),[.674,.105,.331],.033,skin,[0,-.112,0])
 }
 // Diagonal braces lead from the deck socket into the yaw yoke.
 for(const sign of [-1,1]){
  const suffix=sign<0?'n':'p'
  line(h,p('stay'+suffix),alloy,[[-.053,.081,.124*sign],[.114,.155,.125*sign],[.18,.091,.129*sign]],.034)
  block(a,p('keeper'+suffix),[.19,.103,.082],.023,rib,[.152,.061,.153*sign])
 }
}
