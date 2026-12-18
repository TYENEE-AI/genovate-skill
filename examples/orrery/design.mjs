// An offset procession of letter leaves. All sockets live in the XY plane.
export async function build(c){
 const {T,root,add,mesh,mat,key,q,genome:g,proxy}=c,{sin,cos,PI}=Math
 const brass=mat(0xd28b40,.78,.26),jade=mat(0x16484b,.52,.28),ink=mat(0x132731,.52,.25)
 const coral=mat(0xdd4927,.27,.34),lamp=mat(0xffc076,.22,.28,0xc7430a)
 const paper=c.surface('DawnPaper',(u,v)=>{
  const f=.022*sin(1250*v+.8*sin(u*33))*cos(u*198),edge=Math.min(u,1-u)
  const stripe=Math.abs(v-.76)<.007||Math.abs(v-.81)<.002||edge<.016
  return stripe?[.82,.49,.18,.18,.32,.52,.85]:[.945+f,.874+f,.714+f,f+.024*sin(u*104),.52+f,.1,.96]
 },{size:512,fallback:0xffdfae})
 const at=(o,...p)=>{o.position.set(...p);return o}
 const disk=(p,name,r,h,m,x,y,z)=>{
  const o=at(mesh(p,name,new T.CylinderGeometry(r,r,h,proxy?12:36),m),x,y,z);o.rotation.x=PI/2;return o
 }
 const hoop=(p,name,R,r,m,z=0)=>at(mesh(p,name,new T.TorusGeometry(R,r,proxy?5:12,proxy?48:128),m),0,0,z)
 const ring=add(root,'rim')
 c.describe({id:'rim',node:'rim',role:'hub',layer:'structure',anchors:{center:[0,0,0]},inspect:{label:'透光舷窗'}})
 hoop(ring,'liner',.577,.081,jade)
 hoop(ring,'rail',.733,.042,brass)
 hoop(ring,'track',.692,.029,ink,.082)
 hoop(ring,'lip',.56,.024,brass,.078)
 hoop(ring,'lumen',.518,.012,lamp,.039)
 if(!proxy)for(let i=0;i<72;i++){
  const angle=i*PI/36,o=at(mesh(ring,'mark'+i,new T.BoxGeometry(i%6?.029:.064,.009,.009),i%6?brass:paper),.6*cos(angle),.6*sin(angle),.082)
  o.rotation.z=angle
 }
 const seal=add(ring,'seal')
 disk(seal,'sealCase',.158,.13,brass,.64,0,.12)
 disk(seal,'wax',.132,.15,coral,.64,0,.135)
 for(let i=-1;i<=1;i++)at(mesh(seal,'stamp'+(i+1),new T.BoxGeometry(.018,.15-Math.abs(i)*.05,.014),brass),.64+.043*i,0,.212)
 c.describe({id:'seal',node:'seal',parent:'rim',role:'stamp',layer:'drive',inspect:{label:'巡游邮戳',explode:[0,0,.38]}})
 const travel=c.curve([[0,.02],[.42,.02],[4,4.86],[4.8,4.86],[7.76,.02],[8,.02]])
 key(seal,'quaternion',t=>q(0,0,travel(t)))
 const checks=[{part:'seal',times:[0,2.5],min:60}]
 for(const mod of c.modules){
  const {id,phase,port:{angle:a}}=mod,slim=mod.type==='quill'
  const socket=at(add(ring,id+'Base'),.726*cos(a),.726*sin(a),0)
  socket.rotation.z=a
  const wing=add(socket,id)
  const open=c.phrase([0,0],[.33+g.lag*phase,0],[2.74+g.lag*phase,1],[4.52,1],[6.46+g.lag*(1-phase),0],[8,0])
  const tilt=t=>1.39-mod.fromUnit(g.stroke/1.35)*open(t)
  key(wing,'quaternion',t=>q(0,-tilt(t),-.085*sin(PI*open(t))))
  const length=g.reach*(slim?1.395:1+.12*sin(3*a)),half=slim?.19:.32
  const surface=(u,v,h=0)=>{
   const x=2*u-1,r=.25+.75*sin(PI*(.015+.948*v))**.78
   return [.085+v*length-.09*x*x*v**6,half*x*r+v*v*(slim?.245:.128),g.arch*sin(v*PI)*(.95-.42*x*x)+.068*x*v+.022*cos(x*PI)*r+h]
  }
  at(mesh(wing,id+'Clevis',new T.BoxGeometry(.124,.143,.034),brass),.087,0,-.003)
  mesh(wing,id+'Enamel',c.panel(proxy?4:16,proxy?9:32,surface,.027,.018),slim?jade:paper)
  for(const u of [0,1])mesh(wing,id+'Edge'+u,c.rail(v=>surface(u,v,.003),.011,proxy?10:35,6),brass)
  mesh(wing,id+'Rib',c.rail(v=>surface(.5,v,.009),.017,proxy?10:36,7),slim?brass:coral)
  if(!proxy)for(let j=0;j<6;j++){
   const f=.24+j*.085
   for(const side of [-1,1]){
    mesh(wing,id+'Vein'+j+(side+1),c.rail(t=>surface(.5+side*.4*t,f+t*.16,.007),.004,9,5),brass)
   }
  }
  const h=mesh(socket,id+'Axle',new T.CylinderGeometry(.063,.063,.24,20),brass)
  for(const s of [-1,1]){
   at(mesh(socket,id+'Bearing'+(s+1),new T.CylinderGeometry(.083,.083,.052,20),ink),0,.119*s,0)
   at(mesh(socket,id+'Rivet'+(s+1),new T.CylinderGeometry(.048,.048,.016,16),brass),0,.152*s,0)
  }
  const tip=surface(.5,.93,.015)
  at(mesh(wing,id+'Seal',new T.SphereGeometry(.042,12,8),lamp),...tip)
  c.describe({id,node:id,parent:'rim',role:'leaf',layer:'skin',anchors:{pivot:[0,0,0],tip},joint:{type:'revolute',pivot:'pivot',axis:[0,1,0],limits:[-1.39,.15]},inspect:{label:(slim?'羽笔':'瓷信')+' '+(mod.rank+1),order:mod.rank,explode:[.48*cos(a),.48*sin(a),.23]}})
  checks.push({part:id,times:[0,4.1],min:25})
 }
 const beats=[[0,'信翼封合'],[.33,'邮戳寻址'],[1.5,'瓷翼次第打开'],[4.1,'让光穿过天窗'],[4.52,'逆序收信'],[7.95,'封存']]
 return {checks,viewer:{title:'日蚀邮局',name:'ECLIPSE POST   /   JOVIAN',subtitle:'邮戳沿着风暴眼寻找名字。每一片瓷信翻开时，都给阳光留一条回去的路。',stage:'atelier',camera:[.35,.28,1],accent:'#b54c2d',focusId:'seal',detailId:'leaf0',detailScale:2.9,art:{scale:1.17,exposure:.98},defaultClip:'Unseal',peakSec:4.1,beats,actions:[{id:'read',clip:'Unseal',startSec:.33,peakSec:4.1,label:'念出名字',feedback:'邮戳开始寻址',beats,control:{label:'寻址进度',input:[[0,0],[1,4.1],[0,8]]}}]}}
}
