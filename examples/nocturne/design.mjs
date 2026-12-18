// The rocks share a fracture direction, but no two peaks have the same silhouette.
export function build(c){
 const {root,T,mesh,add,mat,genome:g,proxy,describe}=c,{PI,sin,cos,exp}=Math
 const dark=mat(0x182935,.18,.43),edge=mat(0xa65f32,.64,.29),amber=mat(0xffbb61,.26,.24,0xee5b18),hot=mat(0xffce82,.12,.23,0xff6f1a),fog=mat(0x39767d,.35,.4)
 const stone=c.surface('Slate',(u,v)=>{
  const fold=sin(89*v+6*sin(u*3)+.35*sin(24*u)),grain=.023*sin(491*u+20*v)*cos(333*v),k=.06*fold+grain+.1*u
  return [.09+k,.235+k,.28+k,.17*fold+grain,.57-grain,.27,.85+.11*fold]
 },{size:512,relief:1.2,fallback:0x235363})
 const at=(o,...p)=>{o.position.set(...p);return o}
 const line=(o,n,fn,r,m)=>mesh(o,n,c.rail(fn,r,proxy?12:44,6),m)
 const hoop=(o,n,r,w,m)=>mesh(o,n,new T.TorusGeometry(r,w,proxy?5:10,proxy?44:120),m)
 const disk=at(add(root,'sun'),-.45,0,-.52)
 const wheel=mesh(disk,'horizon',new T.CircleGeometry(.794,96),hot)
 wheel.scale.y=.97
 hoop(disk,'corona',.81,.031,amber);hoop(disk,'echo',.92,.008,edge)
 for(let k=0;k<28;k++){
  const y=(k-13.5)*.055,w=Math.sqrt(.78**2-y*y)
  at(mesh(disk,'eon'+k,new T.BoxGeometry(w*1.97,.006+.018*(14-k)/28,.016),edge),0,y,.012)
 }
 for(let i=0;i<5;i++)at(hoop(disk,'stratum'+i,.83+i*.009,.003,edge),0,0,-.04*i)
 describe({id:'sun',node:'sun',role:'daylight',layer:'core',inspect:{label:'借日轮',explode:[-.28,.26,-.67]},joint:{type:'prismatic',axis:[0,1,0],limits:[-.15,1.12]},anchors:{tip:[0,.68,.03]}})
 describe({id:'horizon',node:'horizon',parent:'sun',role:'glow',layer:'core',inspect:{label:'光面'}})
 const inputs=[{id:'lift',source:'manual',label:'日轮高度',track:[[0,0],[.55,0],[2.7,1],[5.1,1],[7.35,0],[10,0]],defaultU:0},
 {id:'wind',source:'host',label:'模拟峡风',defaultU:.26,track:[[0,.26],[2,.46],[4.1,.94],[6,.32],[8,.6],[10,.26]],smoothSec:.24}]
 const states=[{id:'heat',op:'lag',from:'lift',riseSec:.23,fallSec:.77},{id:'day',op:'gate',from:'heat',low:.23,high:.63},{id:'afterglow',op:'lag',from:'day',riseSec:.44,fallSec:1.15}]
 const outputs=[{part:'sun',property:'position.y',from:'lift',range:[-.15,1.12]},{part:'horizon',property:'light',from:'afterglow',range:[.17,1.8]}]
 const events=[{part:'sun',signal:'day',threshold:.5,text:'岩层开始透光'},{part:'sun',signal:'afterglow',threshold:.5,down:true,text:'日轮落下，余烬消散'}]
 for(let j=0;j<13;j++){
  const u=(j-6)/6,x=u*2.82*g.spacing,h=(.95+.79*Math.abs(u)+.29*sin(j*1.51)+.24*cos(j*2.3))*g.rise
  const z=.27*sin(6*u)+.12*cos(j*2.1),id='ridge'+j
  const ridge=at(add(root,id),x,0,z),lean=.22*sin(j*1.47)
  describe({id,node:id,role:'ridge',layer:'structure',inspect:{label:'岩脊 '+(j+1),explode:[.46*u,.26*cos(j),.36*sin(j*.7)],order:Math.abs(j-6)}})
  const form=(a,t,dr=0)=>{
   const r=.065+.19*sin(PI*t)**.69+.053*sin(PI*t)*cos(3*a+j)+dr
   return [r*cos(a)+lean*t*t,(t-.52)*h+.108*cos(a+j)*(.45+t)+.075*sin(3*a+j)*t,r*sin(a)*1.26+.11*t*t]
  }
  for(let k=0;k<2;k++){
   const low=k?.415:0,high=k?1:.382
   const f=(u,v)=>form(2*PI*u,low+v*(high-low))
   mesh(ridge,'cliff'+j+'x'+k,c.sheet(proxy?12:24,proxy?8:26,f),k?stone:dark)
   for(const t of [low,high]){
    const end=t===low?'a':'b',m=t===high&&k?edge:dark
    const verts=[[lean*t*t,(t-.52)*h,.11*t*t]],faces=[]
    for(let r=0;r<24;r++){verts.push(form(2*PI*r/24,t));faces.push(0,r+1,1+(r+1)%24)}
    const lid=new T.BufferGeometry().setFromPoints(verts.map(p=>new T.Vector3(...p)))
    lid.setIndex(faces);lid.computeVertexNormals()
    mesh(ridge,'lid'+j+'x'+k+end,lid,m)
   }
  }
  const ember=mesh(ridge,'vein'+j,c.sheet(24,3,(u,v)=>form(2*PI*u,.38+.037*v,-.018)),amber)
  describe({id:ember.name,node:ember.name,parent:id,role:'light',layer:'signal',inspect:{label:'岩脉 '+(j+1)}})
  for(let n=0;n<4;n++)line(ridge,'band'+j+'x'+n,t=>form(2*PI*t,[.212,.35,.435,.79][n],.004),n===1?.013:.007,n===3?fog:edge)
  for(let n=0;n<3;n++){
   if(!proxy)line(ridge,'fissure'+j+'x'+n,t=>form(.32+n*.67+.1*sin(t*7+j)+.027*sin(43*t),.41+t*(.36+.08*cos(j+n)),.004),n===1?.005:.003,n===1?edge:fog)
   const start=form(.94+n*.69,0),len=.21+.52*(.5+.5*sin(4*j+n))
   line(ridge,'fall'+j+'x'+n,t=>[start[0]-.085*t,start[1]-len*t,start[2]-.08*t],.006,edge)
   at(mesh(ridge,'drop'+j+'x'+n,new T.OctahedronGeometry(.031),n===1?hot:fog),start[0]-.085,start[1]-len,start[2]-.08).scale.y=1.8
  }
  const pulse='sunrise'+j,wave='gust'+j,from='turn'+j
  states.push({id:pulse,op:'delay',from:'heat',delaySec:.04+g.delay*Math.abs(j-5)},{id:wave,op:'oscillator',from:'wind',periodSec:4.2,phase:.08*j,...(j?{with:'gust'+(j-1),coupling:.22}:{})},{id:from,op:'mix',from:pulse,with:wave,weight:.35})
  const y=-.37+.36*Math.abs(u)+.18*cos(j*2.03)
  outputs.push({part:id,property:'position.y',from:pulse,range:[y,y+.53*Math.abs(u)-.42*exp(-u*u*7)]},{part:id,property:'rotation.y',from,range:[-.22,1.24]},{part:id,property:'rotation.z',from:wave,range:[-.04,.26*u]},{part:ember.name,property:'light',from:pulse,range:[.1,2.25]})
 }
 describe({schema:'genovate.artifact/1',controls:[{id:'lift',clip:'Dawn'}],handles:[{part:'sun',anchor:'tip',mode:'slide',axis:[0,1,0],travel:1.27,input:'lift',control:'lift',label:'升起日轮'}]})
 const beats=[[0,'夜色封存'],[.55,'太阳升起'],[2.3,'山谷向两侧退让'],[4.9,'山脊逐一翻面'],[6.2,'光回到地下']]
 return {behavior:{schema:'genovate.behavior/1',inputs,states,outputs,events},viewer:{title:'借日山',name:'NOCTURNE   /   13',subtitle:'这里的早晨只有十秒。把落在峡谷里的太阳提起来，让十三道山脊轮流晒一会儿光。',stage:'lagoon',accent:'#ffbd68',camera:[.19,.12,1],art:{scale:1.19},focusId:'sun',detailId:'ridge8',detailScale:3.1,glow:.18,defaultClip:'Dawn',peakSec:4.9,beats,actions:[{id:'lift',clip:'Dawn',label:'向山谷借一天',startSec:.35,feedback:'日轮沿地平线升起',peakSec:4.9,control:{label:'表演进度'}}]},checks:[{part:'sun',path:'position',axis:1,times:[0,4.9],min:1.2},{part:'ridge6',times:[0,4.9],min:38}]}
}
