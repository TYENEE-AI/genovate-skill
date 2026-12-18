export function build({T,root,add,mesh,mat,phrase,surface,sheet,key,q,random}){
  const {PI,sin,cos,abs,sqrt,pow,exp}=Math,TAU=2*PI
  const clay=mat(0xd86d38,.05,.58),cream=mat(0xffda94,.05,.48),rose=mat(0xf88c76,.08,.48)
  const ink=mat(0x251332,.18,.2),shiny=mat(0xf5ad44,.63,.29),gold=mat(0xffdc7a,.55,.27,0x4d2503)
  const teal=mat(0x08787e,.27,.28),aqua=mat(0x58e0ca,.17,.26),sand=mat(0xef9b53,.1,.65),stone=mat(0x712c39,.1,.66)
  const white=mat(0xfffaed,.03,.21,0x77725d)
  const sphere=new T.SphereGeometry(1,32,22),tiny=new T.SphereGeometry(1,16,11)
  function oval(parent,id,pos,sc,m,r=0){
    const o=mesh(parent,id,Math.max(...sc)<.16?tiny:sphere,m)
    o.position.set(...pos);o.scale.set(...sc);o.rotation.z=r;return o
  }
  function line(parent,id,pts,rad,m){
    return mesh(parent,id,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p))),Math.max(20,pts.length*2),rad,8),m)
  }
  const gather=phrase([0,0],[.94,0],[1.36,-.045],[2.36,.32],[3.38,1],[4.26,1],[5.32,.63],[6.64,0])
  const blink=phrase([0,1],[.79,1],[.87,.07],[.97,1],[3.92,1],[4.05,.09],[4.24,1],[5.27,1],[5.38,.11],[5.5,1])
  const breathe=(t,u)=>sin(2*TAU*u)
  const animal=add(root,'dwell')
  key(animal,'position',(t,u)=>[0,.019*breathe(t,u)-.033*gather(t),0])
  oval(animal,'belly',[-.06,.59,0],[1.05,.53,.62],cream)
  const face=add(animal,'face');face.position.set(-.94,.69,0)
  key(face,'quaternion',(t,u)=>q(.03*sin(TAU*u),.31+.25*gather(t-.12),-.045-.19*gather(t)+.04*breathe(t,u)))
  oval(face,'skull',[0,0,0],[.61,.532,.565],clay)
  oval(face,'chin',[-.22,-.111,0],[.506,.322,.505],cream)
  oval(face,'muzzle',[-.586,-.073,0],[.227,.147,.212],cream)
  oval(face,'sniff',[-.778,-.019,0],[.088,.071,.119],ink)
  oval(face,'forehead',[-.516,.28,0],[.022,.082,.046],cream,-.58)
  for(const side of [-1,1]){
    const tag=side<0?'Far':'Near'
    const ear=add(face,'ear'+tag);ear.position.set(.05,.29,side*.29)
    key(ear,'quaternion',(t,u)=>q(side*(.34+.21*gather(t-.18)),0,-.35+.24*gather(t-.19)+.08*sin(3*TAU*u+side)))
    const petal=sheet(28,24,(u,v)=>{
      const a=TAU*u,r=(.04+.96*pow(sin(PI*v),.75))*(1.3-.72*v)
      return [.17*r*cos(a),.72*v,.23*r*sin(a)]
    })
    mesh(ear,'flame'+tag,petal,clay)
    oval(ear,'lining'+tag,[-.11,.327,.035*side],[.087,.26,.139],rose,-.13)
    const eye=add(face,'eye'+tag);eye.position.set(-.4,.067,side*.388)
    key(eye,'scale',t=>[1,blink(t),1])
    oval(eye,'obsidian'+tag,[0,0,0],[.103,.129,.097],ink)
    oval(eye,'spark'+tag,[-.052,.049,.073*side],[.033,.032,.024],white)
    oval(face,'cheek'+tag,[-.227,-.096,.498*side],[.097,.044,.021],rose)
    oval(face,'brow'+tag,[-.415,.24,side*.318],[.039,.025,.071],cream,.4)
    for(let i=0;i<3;i++)oval(face,'freckle'+tag+i,[-.109+i*.065,.085+i*.026,(.541-i*.003)*side],[.022,.021,.014],cream)
    for(let i=0;i<2;i++){
      const x=i?.62:-.62
      oval(animal,'hip'+tag+i,[x,.34,.358*side],[.227,.207,.182],clay)
      oval(root,'paw'+tag+i,[x,.207,.394*side],[.265,.19,.219],clay)
      oval(root,'toe'+tag+i,[x-.112,.122,.426*side],[.217,.109,.196],cream)
    }
  }
  // The same pattern drives physical ridges and the fine tangent-space engraving.
  function relief(u,v){
    const a=u*4+.05,b=v*5
    const dx=abs(a-Math.round(a)),dy=abs(b-Math.round(b))
    const d=dx+dy,s=sin(PI*d)
    const wire=exp(-(((d-.48)*39)**2)),ring=exp(-(((d-.27)*39)**2))
    return {d,wire,ring,h:.68*s**6+.57*ring+.26*wire,odd:(Math.round(a)+Math.round(b))%2}
  }
  const shell=surface('DesertEnamel',(u,v,seed)=>{
    const {d,wire,ring,h,odd}=relief(u,v)
    const ink=d<.105?[1,.81,.35]:d<.27?[.99,.38,.18]:d<.48?[.045,.69,.63]:odd?[.024,.22,.34]:[.029,.32,.4]
    const f=Math.min(1,wire+ring),grain=.015*sin(430*u+seed)*sin(390*v)
    return [...ink.map((x,i)=>x+( [1,.77,.25][i]-x)*f+grain),.56*h+grain,.42-.16*f,.14+.55*f,.79+.21*Math.min(h,1)]
  },{size:256,relief:1.22,fallback:0x098683})
  function back(u,v){
    const angle=(.5-v)*3.16,arch=.14+.86*sin(PI*u)**.66
    const r=arch*(1+.049*relief(u,v).h)
    return [-.757+1.79*u,.61+.785*r*cos(angle),.707*r*sin(angle)]
  }
  mesh(animal,'carapace',sheet(120,120,back),shell)
  for(const v of [0,1])line(animal,'hem'+v,Array.from({length:48},(_,i)=>back(i/47,v)),.026,shiny)
  // A string of overlapping turquoise scales closes into a spiral around the sun.
  const curl=add(animal,'coil')
  const N=24
  for(let i=0;i<=N;i++){
    const f=i/N,s=.156-.069*f
    const part=add(curl,'segment'+i)
    const pose=t=>{
      const g=gather(t-.13*f),a=-1.41+(3.07+2.51*g)*f,r=(.977-.272*g)*(1-.12*f)
      return [1.063+r*cos(a),.72+(.977-.272*g)+r*sin(a),-.065+f*.212]
    }
    key(part,'position',pose)
    oval(part,'scale'+i,[0,0,0],[s,s,s],i===N?gold:i%4===0?shiny:i%4===1?aqua:teal)
    if(i%4===2)oval(part,'pearl'+i,[0,0,s*.934],[.036,.036,.025],gold)
  }
  oval(animal,'rump',[.964,.668,-.05],[.272,.217,.229],clay)
  const sun=add(animal,'sun')
  const rays=add(sun,'corona')
  const fire=mat(0xffb322,.12,.28,0xe34d02)
  oval(sun,'ember',[0,0,0],[.421,.421,.375],fire)
  mesh(sun,'rim',new T.TorusGeometry(.455,.014,8,80),gold)
  for(let i=0;i<12;i++){
    const a=i*TAU/12
    oval(rays,'ray'+i,[.516*cos(a),.516*sin(a),0],[i%2?.033:.055,.017,.019],gold,a)
  }
  key(sun,'position',(t,u)=>{const g=gather(t);return [.2+.859*g,2.09-.66*g+.038*sin(TAU*u),.018]})
  key(sun,'scale',t=>{const a=1-.104*gather(t);return [a,a,a]})
  key(rays,'quaternion',(t,u)=>q(0,0,TAU*u+gather(t)))
  const base=add(root,'dune')
  oval(base,'mesa',[0,-.134,0],[2.02,.187,1.036],sand)
  oval(base,'ochre',[0,-.2,0],[1.85,.204,.94],stone)
  for(let i=0;i<47;i++){
    const a=random()*TAU,r=.74+random()*.208,s=.017+random()*.036
    oval(base,'grain'+i,[1.97*r*cos(a),-.135+.19*sqrt(1-r*r),r*sin(a)],[s,s*.69,s*.84],i%3===0?gold:i%3===1?clay:cream)
  }
  return {viewer:{title:'卷日兽',name:'Dusk Roller',subtitle:'它在沙丘上等了一天，只为把最后一缕暖意卷进尾巴。',stage:'eclipse',accent:'#ffcb76',camera:[-.44,.32,1],focusId:'sun',glow:.39,defaultClip:'GatherTheSun',peakSec:3.7,beats:[[0,'尾尖悄悄探向余晖'],[1.5,'等太阳落下来'],[2.4,'一圈，再收紧一点'],[3.5,'暖和了。'],[4.75,'把光送还给天空'],[6.2,'明天还来吗？']],actions:[{id:'curl',label:'收起落日',feedback:'嘘，它正竖起耳朵。',clip:'GatherTheSun',startSec:.94}]},checks:[{part:'segment24',path:'position',times:[0,3.7],min:1.1},{part:'sun',path:'position',times:[0,3.7],min:.88},{part:'earNear',times:[0,3.7],min:12}]}
}
