const {sin,cos,PI,sqrt,abs,pow}=Math,TAU=2*PI
const cols=36,rows=132,unit=.105
const sign=x=>x<0?-1:1
const mm=v=>v*unit
const clamp=x=>Math.min(1,Math.max(0,x))
function sheetPose(k){
 const frames=[]
 let x=.45,y=.17
 const slope=t=>3.05-3.28*t-1.61*t*t-k*(3.11*t*t+.54*t)
 for(let i=0;i<=rows;i++){
   const v=i/rows,mid=slope((i-.5)/rows)
   if(i){x+=5.5/rows*cos(mid);y+=5.5/rows*sin(mid)}
   const a=slope(v),bank=sin(PI*v)*(.65*cos(PI*v*1.54)-.22*k)+.28*v
   const width=(.378+.31*sin(PI*v)**1.24)*(1-.48*v**4)
   frames.push({x,y,a,bank,width,z:.125*sin(PI*v)*sin(6*v+.42*k)})
 }
 return (u,v)=>{
   const {x,y,a,bank,width,z}=frames[Math.round(v*rows)]
   const h=sin(TAU*u),s=-cos(TAU*u),sh=s*width
   const lip=.015*sign(h)*pow(abs(h),.34)*(.045+.955*clamp((1-v)*132))+.055*(1-s*s)*sin(PI*v)
   const q=sin(bank)*sh+cos(bank)*lip
   return [mm(x-sin(a)*q),mm(y+cos(a)*q),mm(z+sh*cos(bank)-lip*sin(bank))]
 }
}
export function build({T,root,sheet,mesh,mat,surface,flex,phrase}){
 const base=mat(0x25282a,.36,.54),copper=mat(0xbf7245,.84,.31),shadow=mat(0x161a1d,.52,.46)
 function lathe(id,profile,m,aspect){
   const g=new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(mm(r),mm(h))),96)
   g.normalizeNormals()
   const part=mesh(root,id,g,m);part.scale.z=aspect
   return part
 }
 lathe('foot',[[.001,.001],[.81,.001],[.824,.012],[.824,.035],[.77,.055],[.001,.055]],shadow,.68)
 lathe('plinth',[[.001,.036],[.972,.036],[.988,.043],[.992,.052],[.992,.116],[.98,.127],[.001,.127]],base,.63)
 lathe('reveal',[[.966,.043],[.993,.043],[.993,.055],[.966,.055]],copper,.63)
 // Section follows the slight angle of the emerging sheet. Both ends are capped.
 function clampRail(id,points,width,m){
   const curve=new T.Shape(points.map(([x,y])=>new T.Vector2(mm(x-.41),mm(y-.16))))
   const g=new T.ExtrudeGeometry(curve,{depth:mm(width),bevelSegments:4,bevelSize:mm(.005),bevelThickness:mm(.008),steps:1})
   g.translate(0,0,-mm(width)*.5)
   const rail=mesh(root,id,g,m);rail.position.set(mm(.41),mm(.16),0);return rail
 }
 clampRail('shoe',[[.305,.197],[.312,.205],[.376,.21],[.441,.208],[.474,.196],[.491,.186],[.505,.163],[.511,.138],[.376,.138],[.374,.19]],.802,copper)
 clampRail('gasket',[[.292,.127],[.298,.153],[.302,.161],[.46,.149],[.48,.14],[.512,.137],[.52,.127]],.79,shadow)
 for(const s of [-1,1]){
   const g=new T.CylinderGeometry(mm(.021),mm(.021),mm(.003),24)
   const rim=mesh(root,'socket'+(s+1),g,shadow)
   rim.position.set(mm(.394),mm(.214),mm(.338*s))
   const inset=mesh(root,'button'+(s+1),new T.CylinderGeometry(mm(.015),mm(.016),mm(.002),24),copper)
   inset.position.set(mm(.394),mm(.216),mm(.338*s))
 }
 const brushed=surface('BrushedTi',(u,v,seed)=>{
  const grain=sin(1142*u+sin(v*7.8+seed))*.44+.33*sin(1553*u+sin(1.4*v))+.21*sin(929*u+sin(v*17))
  const g=grain*.046+.012*sin(v*44.2+u*78)
  const stripe=clamp((.038-abs(u-.5))*750)
  const edge=clamp((abs(cos(TAU*u))-.978)*46)
  const c=[.59+g,.63+g,.654+g]
  return [...c.map((x,i)=>x*(1-stripe)+[.83,.49,.29][i]*stripe),.036*grain+.012*stripe,.337+.075*grain-.058*edge,.83+.08*edge,.94+.06*v]
 },{size:512,relief:.64,wrapU:true,fallback:0x899197})
 const blank=sheet(cols,rows,sheetPose(0))
 blank.userData.ringSegments=cols
 const ribbon=mesh(root,'breathingMetal',blank,brushed)
 const curl=phrase([0,0],[.57,0],[3.88,1],[4.56,1],[8.82,0],[9,0])
 const poses=Array.from({length:7},(_,i)=>sheetPose(i/6))
 flex(ribbon,poses.map(f=>(x,y,z,u,v)=>f(u,v)),t=>{
   const n=curl(t)*6,k=Math.floor(n),a=n-k,weights=Array(7).fill(0)
   const b=[(1-a)**3,4-6*a*a+3*a**3,1+3*a+3*a*a-3*a**3,a**3]
   for(let i=0;i<4;i++)weights[Math.max(0,Math.min(6,k+i-1))]+=b[i]/6
   return weights
 })
 return {viewer:{title:'息弧',name:'Still Air',stage:'atelier',ground:0,camera:[.54,.28,1],accent:'#965332',defaultClip:'Breath',focusId:'shoe',detailId:'shoe',detailScale:3.4,peakSec:4.18,studyTimes:[0,2.36,4.18,7.33],subtitle:'风停之后，一片钛仍在呼吸。铜线沿弧面收拢，留下一小圈空气。',beats:[[0,'静止'],[.64,'缓慢卷入'],[3.88,'屏息'],[4.56,'舒展开来'],[8.71,'归于静止']],actions:[{id:'breathe',label:'看一次呼吸',feedback:'弧线从底部收紧。',clip:'Breath',startSec:.48}]},
 checks:[{part:'breathingMetal',path:'vertex',vertex:rows*(cols+1)+18,times:[0,4.18],min:.095},{part:'breathingMetal',path:'vertex',vertex:88*(cols+1),times:[0,4.18],min:.045}]}
}
