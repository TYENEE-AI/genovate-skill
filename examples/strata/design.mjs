const {sin,cos,PI,abs,exp,sqrt,max,min,hypot}=Math,T=2*PI
const bell=(x,w)=>exp(-((x/w)**2))
const sat=x=>min(1,max(0,x))
function hide(u,v,seed){
  const s=abs(2*v-1),a=(u-.5)*T,d=sin(a),flank=sat((s-.12)*4)
  const z=u+.095*sin(PI*s)+.041*sin(s*PI*2+d)+.026*cos(8*s+2*d)
  const rib=bell(sin(z*PI*51),.31)*flank
  const cells=sin(104*s+4*cos(z*48))*sin(141*z+3*cos(61*s))
  const ripple=.025*sin(430*u+seed)*cos(357*v)
  const tint=sat(.68+.3*sin(13*z+2*s)+.28*cos(17*s-11*z)+.13*cells)
  const trace=bell(z-.593,.006)*flank+bell(z-.707,.003)
  const x=s*21,y=(z-.52)*44
  const spot=bell(hypot(x-Math.round(x),y-Math.round(y)),.15)*bell(z-.581,.103)*flank
  const vein=bell(sin(39*s+.6*cos(18*z)+10*z),.074)*flank*bell(z-.52,.14)
  const seam=bell(z-.43,.003)*flank
  const ink=.66*sat(trace)+.65*spot+.32*vein+.65*seam
  const c=[.044+.043*tint,.092+.23*tint,.117+.238*tint]
  const pale=sat((-cos(a)-.24)*2.2)
  return [...c.map((k,i)=>(k+ripple+.043*rib)*(1-pale)+[.58,.64,.62][i]*pale+ink*[.81,.68,.38][i]),.037*rib+.07*spot+ripple,.37+.18*tint,.28+.26*trace,.87+.13*tint]
}
export function build({T:B,root,mesh,add,mat,q,key,cycle,sweep,surface,art,phrase},brief){
  const {joint,alloy,shell,signal,trim}=art()
  const rig=add(root,'glider')
  const plate=surface('Abyss',hide,{size:512,relief:1.6,wrapU:true,fallback:0x224a54})
  const ramp=phrase([0,0],[.68,0],[1.5,.075],[2.55,.49],[3.44,.73],[5.28,.97],[6,1])
  const phase=(t,u)=>u+ramp(t)
  const span=3.28
  const fin=sweep(100,48,v=>{const x=2*v-1;return [span*x,0,0]},(v,a)=>{
    const s=abs(2*v-1),t=a-PI
    const lead=1.42-1.81*s**1.44-.13*bell(s,.11)
    const trail=-.55-1.06*bell(s,.306)-.22*sin(PI*s)+.138*s
    const chord=(lead-trail)*.5
    const thick=(.076+.309*bell(s,.25))*(.055+.945*sqrt(1-s**4))
    return [thick*cos(t)*(1+.22*sin(t))+.098*s*s+.053*sin(PI*s),trail+chord*(1+sin(t))]
  })
  const wing=mesh(rig,'mantle',fin,plate)
  cycle(wing,(p,x,y,z,u,v)=>{
    const s=abs(v*2-1),l=T*(p-.32*s+.106*z)
    return [x*(1-.11*s*s*sin(l)**2),y+1.39*s**1.78*sin(l)+.113*s*sin(l*2),z-.16*s*s*cos(l)]
  },phase,8)
  const cord=sweep(60,10,v=>[.08*sin(v*PI),-.035-.23*v,-1.27-v*2.54],(v,a)=>[.064*(1-.94*v)*cos(a),.058*(1-.94*v)*sin(a)])
  const tail=mesh(rig,'whip',cord,joint)
  cycle(tail,(p,x,y,z,u,v)=>[x+.65*v*sin(T*(p-.65*v)),y+.44*v*sin(T*(p-.46*v)),z],phase)
  mesh(rig,'gasket',sweep(40,24,t=>[0,.17+.09*sin(PI*t),1.32-2.68*t],(t,a)=>{
    const r=.01+sin(PI*t)**.76*(1.5-t)
    return [.218*r*cos(a),.527*r*sin(a)]
  }),joint)
  mesh(rig,'dorsal',sweep(48,30,t=>[0,.24+.077*sin(PI*t),1.26-2.56*t],(t,a)=>{
    const r=.018+sin(PI*t)**.72*(1.48-t)
    return [.197*r*cos(a),.45*r*sin(a)]
  }),shell)
  for(const side of [-1,1]){
    const label=side<0?'port':'starboard'
    const horn=mesh(rig,label+'Scoop',sweep(32,16,t=>[side*(.48+.14*sin(t*PI)-.095*t),.038+t*t*.24,1.01+.76*t],(t,a)=>{
      const r=(1.03-.96*t)
      return [.095*cos(a)*r,.158*sin(a)*r]
    }),shell)
    key(horn,'quaternion',(t,u)=>q(.055*sin(T*phase(t,u)),side*.019*sin(T*u),0))
    for(let i=0;i<2;i++){
      mesh(rig,label+'Blade'+i,sweep(40,14,t=>{
        const h=.21+.7*t
        return [side*(.33+.105*i+.15*sin(PI*h)-.25*t*t),.238+.075*sin(PI*t)-.155*t*t-.04*i,.84-1.95*t+.15*i]
      },(t,a)=>{
        const r=.01+sin(PI*t)**.71
        return [.064*r*cos(a),.087*r*sin(a)]
      }),i?alloy:shell)
    }
    mesh(rig,label+'Rail',sweep(36,8,t=>{
      const h=.12+.71*t,r=.018+sin(PI*h)**.72*(1.48-h)
      return [side*.091*r,.24+.077*sin(PI*h)+.193*r,1.26-2.56*h]
    },(t,a)=>[.009*cos(a),.009*sin(a)]),alloy)
    for(let i=0;i<9;i++){
      const t=.24+i*.047
      const rib=mesh(rig,label+'Vent'+i,sweep(12,6,f=>{
        const a=.32+f*1.13,h=t+f*.076,r=.018+sin(PI*h)**.72*(1.48-h)
        return [side*.454*r*sin(a),.24+.077*sin(PI*h)+.199*r*cos(a),1.26-2.56*h]
      },(v,a)=>[.014*cos(a),.012*sin(a)]),i===0?trim:joint)
    }
  }
  const eye=mesh(rig,'scanner',new B.SphereGeometry(1,32,16),joint)
  eye.scale.set(.237,.092,.247);eye.position.set(0,.307,1.038)
  for(let i=-3;i<=3;i++){
    const l=mesh(rig,'optic'+(i+3),new B.CylinderGeometry(.016,.018,.018,12),signal)
    l.rotation.x=1.14;l.position.set(.045*i,.345,1.255-.012*i*i)
  }
  key(rig,'quaternion',(t,u)=>q(-.03+.07*sin(T*phase(t,u)),-.15*sin(T*u),.24*sin(T*u-.5)))
  key(rig,'position',(t,u)=>[0,.14*sin(T*phase(t,u)-.85),.22*cos(T*u)])
  return {viewer:{title:'潜潮',name:'Strata  /  01',stage:'atelier',camera:[.52,.77,1],art:{scale:1.36,mobileScale:1.02},accent:'#a4532b',focusId:'scanner',detailId:'dorsal',detailScale:3.8,defaultClip:'Swim',peakSec:2.38,
    subtitle:'一台用翼面感知洋流的测绘仪。压力波从翼根传向翼尖，尾索稍后才转向。',beats:[[0,'平缓滑翔'],[1.17,'翼根蓄力'],[1.86,'波峰抵达外翼'],[2.72,'尾索随流'],[4.61,'恢复巡航']],
    actions:[{id:'surge',label:'逆流滑翔',feedback:'翼面开始弯曲。',clip:'Swim',startSec:.9}]},
    checks:[{part:'mantle',path:'vertex',vertex:98*49+24,times:[0,2.38],min:.65},{part:'whip',path:'vertex',vertex:660,times:[.4,2.5],min:.28}]}
}
