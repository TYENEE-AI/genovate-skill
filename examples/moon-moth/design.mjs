const {PI,sin,cos,exp,pow,hypot}=Math,tau=2*PI
const clamp=x=>Math.max(0,Math.min(1,x))
const mix=(a,b,w)=>a.map((x,i)=>x+(b[i]-x)*clamp(w))
const line=(d,w)=>exp(-((d/w)**2))
function scales(u,v,seed){
  const bend=v+.023*sin(u*7+v*4)+.015*cos(v*16+u*3)
  const cells=sin(PI*10*bend),ridge=line(cells,.135)
  const edge=u+.016*cos(bend*20*PI),dust=sin(u*310+cos(v*118)*2+seed)*cos(v*321)
  let c=mix([.028,.063,.18],[.05,.81,.80],line(u-.62-.065*sin(v*8),.26)*(.62+.38*cells*cells))
  c=mix(c,[.29,.22,.78],.72*line(u-.34+.12*v,.14))
  c=mix(c,[.011,.033,.113],ridge*.88+.85*line(u-.92,.06))
  const gilt=Math.max(line(edge-.824,.009),line(edge-.974,.008),line(bend*10-Math.round(bend*10),.014)*.44)
  const pearl=line(u-.903,.021)*pow(Math.abs(cells),12)
  c=mix(c,[1,.66,.22],gilt);c=mix(c,[1,.94,.63],pearl)
  const dx=(u-.625)*1.03,dy=(v-.545)*.83,d=hypot(dx,dy)
  const gold=line(d-.154,.013)+.78*line(d-.19,.004)
  c=mix(c,[.02,.045,.132],clamp((.156-d)*180))
  c=mix(c,[1,.75,.28],gold)
  const moon=clamp((.112-d)*200)*clamp((hypot(dx-.034,dy-.032)-.098)*200)
  c=mix(c,[1,.975,.78],moon)
  const star=line(dx-.045,.008)*line(dy-.028,.043)+line(dx-.045,.034)*line(dy-.028,.008)
  c=mix(c,[.92,1,1],star)
  const metal=clamp(gilt+gold+moon)
  return [...c.map(x=>x*(.97+.035*dust)),.11*ridge+.13*metal+.017*dust,.43-.18*metal+.04*dust,.23+.46*metal,.98-.24*ridge]
}
export function build({T,add,mesh,root,surface,mat,sheet,key,q,phrase}){
  const silk=surface('LunarSilk',scales,{size:512,relief:1.4,fallback:0x097585})
  const gold=mat(0xf8bc55,.78,.27,0x3b1d04),night=mat(0x102449,.43,.35),light=mat(0xb0ffed,.14,.23,0x3fa29a)
  const moth=add(root,'moth'),ball=new T.SphereGeometry(1,24,16)
  function bead(parent,id,m,p,scale){
    const o=mesh(parent,id,ball,m);o.position.set(...p);o.scale.set(...scale);return o
  }
  const tube=(parent,id,points,r,m)=>mesh(parent,id,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(a=>new T.Vector3(...a))),46,r,7),m)
  const lift=phrase([0,0],[.85,0],[1.3,-.08],[2.05,.15],[2.6,.09],[3.6,.16],[4.52,.035],[5.45,0])
  const spread=phrase([0,.32],[.7,.32],[1.05,.12],[1.24,.29],[1.52,0],[2.26,1.08],[2.64,.90],[3.2,1],[3.82,.97],[4.38,.53],[4.72,.72],[5.55,.32])
  key(moth,'position',(t,u)=>[.045*sin(tau*u),lift(t)+.037*sin(tau*2*u),0])
  key(moth,'quaternion',(t,u)=>q(-.13+.06*sin(tau*2*u),.16*sin(tau*u),.035*sin(2*tau*u)))
  bead(moth,'thorax',night,[0,.025,0],[.124,.41,.128])
  bead(moth,'crown',gold,[0,.375,.02],[.113,.127,.11])
  bead(moth,'heart',light,[0,.145,.104],[.063,.147,.054])
  for(let i=0;i<8;i++)bead(moth,'scale_'+i,i%3===0?gold:night,[0,-.24-i*.079,.006],[.093-i*.007,.085,.089-i*.006])
  for(const s of [-1,1]){
    const side=s<0?'L':'R'
    bead(moth,'eye'+side,night,[s*.072,.409,.084],[.044,.062,.048])
    const feel=add(moth,'feel'+side);feel.position.set(.045*s,.435,0)
    const tip=[.53*s,.476,.02]
    tube(feel,'silk'+side,[[0,0,0],[.117*s,.265,.015],[.365*s,.49,0],tip],.009,gold)
    bead(feel,'tip'+side,light,tip,[.028,.036,.028])
    key(feel,'quaternion',(t,u)=>q(0,0,s*(.07*sin(tau*3*u)-.26*spread(t-.12))))
    for(const rear of [true,false]){
      const id=(rear?'tail':'wing')+side
      const pivot=add(moth,id)
      pivot.position.set(.035*s,rear?-.136:.066,rear?-.032:.018)
      function wing(u,v){
        const a=rear?-1.19+1.31*v:-.14+1.13*v
        const lobes=.035*cos(20*PI*v)*u**4
        const r=rear?(.71+.59*sin(2.68*v)+.85*line(v-.133,.079)+lobes):1.08+.79*sin(PI*v)**.68+.24*v+lobes
        const along=(.016+.984*u)*r
        return [s*(along*cos(a)+(rear?-.072:.32)*u*u*v),along*sin(a)+.063*u*u,
          .16*sin(PI*u)+.025*sin(v*20*PI)*u**4+.17*u*v+(rear?-.1:.02)*u]
      }
      mesh(pivot,id+'Membrane',sheet(38,84,wing),silk)
      tube(pivot,id+'Edge',Array.from({length:61},(_,i)=>wing(1,i/60)),.009,gold)
      tube(pivot,id+'Rib',Array.from({length:12},(_,i)=>wing(i/11,1)),.015,gold)
      key(pivot,'quaternion',(t,u)=>{
        const f=spread(t-(rear?.175:0)-(s<0?.055:0))
        return q(rear?-.10:.025,-s*(1.24-1.22*f+.044*sin(tau*4*u)),s*(rear?-.18+.206*f:.26-.26*f))
      })
    }
  }
  return {viewer:{title:'藏月蛾',name:'Lunar Veil',stage:'lagoon',accent:'#9cf7e2',subtitle:'白天它把月亮折进翅膀。敲两下，等第二次振翅。',camera:[.13,.12,1],focusId:'heart',glow:.24,defaultClip:'Reveal',peakSec:3.2,
    beats:[[0,'月亮还藏着'],[.85,'它听见了'],[1.48,'收紧翅膀'],[2.16,'一对新月醒了'],[4.25,'把月色折回去'],[5.5,'静候下一声']],
    actions:[{id:'knock',clip:'Reveal',label:'轻敲两下',feedback:'笃、笃。触角动了。',startSec:.72,effect:'pulse'}]},
    checks:[{part:'wingL',times:[1.55,3.2],min:60},{part:'tailR',times:[1.7,3.35],min:58},{part:'moth',path:'position',axis:1,times:[1.3,2.1],min:.13}]}
}
