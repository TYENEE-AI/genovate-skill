const {PI,sin,cos,exp,abs,hypot,max,min}=Math,tau=PI*2
const line=(d,w)=>exp(-((d/w)**2))
const repeat=x=>x-Math.round(x)
function lacquer(u,v,seed){
  // Scalloped gold wires over a cinnabar ground, with a separate midnight border.
  const edge=min(v,1-v),angle=tau*u
  const rim=edge<.143
  const vein=sin(32*angle+.65*cos(23*v+seed))
  const x=repeat(u*2),y=v-.5,d=hypot(x,y)
  const rose=.194+.077*cos(6*Math.atan2(y,x))
  const scroll=.245+.059*cos(2*angle)
  let wire=max(line(d-rose,.016),line(d-.072,.017),line(d,.035),
    line(abs(y)-scroll,.017),line(abs(y)-scroll-.043,.007),
    line(hypot(abs(x)-.47,y)-.118,.018))
  if(rim)wire=max(line(edge-.032,.009),line(edge-.116,.008),line(abs(repeat(6*u))*.091+abs(edge-.074)-.033,.006))
  const gold=max(wire,line(edge-.146,.008))
  const c=rim?[.022,.12,.17]:[.59+.27*v+.064*vein,.058+.065*v,.037+.056*v]
  return [...c.map((x,i)=>x*(1-gold)+[1,.73,.31][i]*gold),.2*gold+.013*vein,.28+.06*vein-.08*gold,.09+.72*gold,.86+.14*gold]
}
export function build({T,root,mat,add,mesh,phrase,surface,q,key}){
  const red=surface('Vermilion',lacquer,{size:256,wrapU:true,relief:1.1,fallback:0xa11b0a})
  const gold=mat(0xe8a047,.84,.24,0x361300),brass=mat(0xffda82,.59,.27,0x321506),ink=mat(0x092e38,.41,.32)
  const pearl=mat(0xffdaa0,.2,.34,0x4c210e),glint=mat(0xffb142,.15,.24,0xff5a04)
  function lathe(parent,id,rows,m){
    const g=new T.LatheGeometry(rows.map(p=>new T.Vector2(...p)),112)
    g.normalizeNormals()
    const uv=g.attributes.uv
    if(m===red)for(let i=0;i<uv.count;i++)uv.setX(i,4*uv.getX(i))
    return mesh(parent,id,g,m)
  }
  function hoop(parent,id,r,y,thick,m){
    const h=mesh(parent,id,new T.TorusGeometry(r,thick,10,96),m)
    h.rotation.x=PI/2;h.position.y=y;return h
  }
  const sphere=new T.SphereGeometry(1,32,20)
  function bead(parent,id,p,s,m){
    const b=mesh(parent,id,sphere,m);b.position.set(...p);b.scale.set(...s);return b
  }
  const lid=add(root,'canopy'),base=add(root,'bowl'),land=add(root,'landscape')
  const turn=phrase([0,0],[.68,0],[1.02,-.12],[1.59,.83],[1.85,.76],[6.75,.76],[7.31,-.055],[7.59,0])
  const open=phrase([0,0],[1.47,0],[2.81,1.025],[3.18,1],[5.78,1],[6.9,0])
  const dawn=phrase([0,0],[2.21,0],[3.87,1.03],[4.23,1],[5.16,1],[6.4,0])
  key(lid,'quaternion',t=>q(0,turn(t),0))
  key(lid,'position',t=>[0,1.27*open(t),0])
  key(base,'position',t=>[0,-.32*open(t),0])
  key(land,'position',t=>[0,-.17-.14*open(t),0])
  key(land,'quaternion',t=>q(0,-.45+.76*open(t-.27),0))
  lathe(lid,'lacquerDome',[[1.01,.025],[1.04,.105],[1.025,.185],[.983,.26],[.9,.34],[.78,.424],[.63,.5],[.47,.568],[.31,.612],[.19,.63]],red)
  lathe(base,'lacquerBowl',[[.39,-.73],[.48,-.68],[.65,-.615],[.82,-.53],[.96,-.41],[1.036,-.29],[1.061,-.19],[1.05,-.094],[1.01,-.018]],red)
  for(const [parent,id,y,r] of [[base,'foot',-.706,.451],[base,'lip',-.024,1.026],[lid,'brim',.034,1.026],[lid,'knob',.63,.212]]){
    hoop(parent,id,r,y,.035,gold)
    hoop(parent,id+'Fine',r+.004,y+(parent===base?-.046:.046),.009,brass)
  }
  for(const [parent,id,y] of [[base,'lake',-.046],[lid,'sky',.055]])mesh(parent,id,new T.CylinderGeometry(1.014,1.014,.052,96),ink).position.y=y
  lathe(base,'stand',[[.001,-.83],[.57,-.83],[.576,-.787],[.405,-.756],[.43,-.693]],ink)
  hoop(base,'rim',.572,-.801,.017,gold)
  lathe(lid,'spire',[[.215,.625],[.19,.694],[.083,.734],[.057,.806],[.001,.822]],gold)
  const handle=mesh(lid,'handle',new T.TorusGeometry(.172,.03,12,64),brass)
  handle.position.y=.888
  bead(lid,'carnelian',[0,.852,0],[.071,.115,.071],ink)
  for(let i=0;i<24;i++){
    const a=tau*i/24
    bead(lid,'rivet'+i,[1.045*sin(a),.106,1.045*cos(a)],[.024,.024,.024],brass)
  }
  const sun=bead(root,'sun',[0,0,0],[.313,.313,.3],glint)
  key(sun,'position',t=>[-.14+.16*dawn(t),-.39+1.06*dawn(t),-.24])
  const rays=add(root,'rays')
  key(rays,'position',t=>[-.14+.16*dawn(t),-.39+1.06*dawn(t),-.24])
  key(rays,'quaternion',(t,u)=>q(0,0,tau*u))
  key(rays,'scale',t=>Array(3).fill(.001+.999*dawn(t)))
  mesh(rays,'halo',new T.TorusGeometry(.365,.009,8,72),brass)
  for(let i=0;i<24;i++){
    const a=i*tau/24
    const ray=mesh(rays,'ray'+i,new T.OctahedronGeometry(1),brass)
    ray.scale.set(.013,i%3===0?.092:.043,.014)
    ray.rotation.z=-a;ray.position.set(.44*sin(a),.44*cos(a),0)
  }
  const peaks=[mat(0x0e4954,.28,.45),mat(0x208184,.21,.43),mat(0x56aaa1,.36,.42)]
  for(let i=0;i<11;i++){
    const a=i*2.399,r=i<3?.26:.63,h=.29+.26*(.5+.5*cos(a*2))+.16*(i===2||i===7)
    const m=add(land,'ridge'+i)
    m.position.set(r*sin(a),-.036,r*cos(a))
    const mountain=mesh(m,'jade'+i,new T.ConeGeometry(.266,h,6),peaks[i%3])
    mountain.position.y=h/2
    const snow=mesh(m,'summit'+i,new T.ConeGeometry(.092,h*.34,6),i%2?brass:pearl)
    snow.position.y=.84*h
    key(m,'scale',t=>{const f=open(t-.04*(i%6));return [.28+.72*f,.03+.97*f,.28+.72*f]})
  }
  for(let i=0;i<4;i++){
    const a=i*PI/2+.46,cloud=add(root,'cloud'+i)
    for(let j=-2;j<=2;j++)bead(cloud,'mist'+i+'_'+(j+2),[.106*j,.02*cos(j*2),0],[.135,.074-.015*abs(j),.09],pearl)
    key(cloud,'position',(t,u)=>{
      const angle=a+.41*dawn(t)+.1*sin(tau*u+i)
      return [.68*sin(angle),-.47+(.69+.11*i)*open(t-.12*i),.65*cos(angle)]
    })
    key(cloud,'scale',t=>Array(3).fill(.001+.999*open(t-.1*i)))
  }
  return {viewer:{title:'一匣朝霞',name:'Daybreak',stage:'eclipse',camera:[.24,.21,1],accent:'#ffd797',focusId:'sun',glow:.42,
    subtitle:'拧开朱漆匣，等山峦浮起。太阳总比云海晚到一步。',defaultClip:'Daybreak',peakSec:4.18,
    beats:[[0,'清晨还在匣子里'],[.78,'金扣松开了'],[1.6,'云海浮起'],[2.85,'太阳越过山脊'],[4.12,'天亮了'],[5.6,'晚安，明天见'],[7.35,'已收好']],
    actions:[{id:'dawn',clip:'Daybreak',label:'拧开匣盖',startSec:.71,feedback:'咔哒，晨光醒了。'}]},
    checks:[{part:'canopy',times:[0,1.62],min:40},{part:'canopy',path:'position',axis:1,times:[0,3],min:1.2},{part:'sun',path:'position',axis:1,times:[2.2,4],min:1},{part:'ridge2',path:'scale',axis:1,times:[0,3],min:.9}]}
}
