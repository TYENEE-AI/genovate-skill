export function build(c){
 const {T,mesh,mat,root,add,key,q,genome:g,craft:d}=c,{sin,cos,PI}=Math
 const gold=mat(0xdfa667,.68,.22),ink=mat(0x192e42,.52,.29),light=mat(0xffd094,.24,.16,0xeb7231)
 const at=(o,...v)=>{o.position.fromArray(v);return o}
 const tube=(o,id,fn,m,r=.01)=>mesh(o,id,c.sweep(42,8,fn,(_,a)=>[r*cos(a),r*sin(a)]),m)
 const ball=(o,id,m,r,...p)=>at(mesh(o,id,new T.SphereGeometry(r,20,12),m),...p)
 const gauze=c.finish('Lapis',{kind:'vein',frequency:14,base:[.041,.19,.31],accent:[.29,.79,.75]})
 const core=ball(root,'heart',light,.233,0,-.72,0)
 for(let i=0;i<3;i++){
  const a=i*2*PI/3
  tube(root,'spine'+i,t=>[.32*cos(a+t*2),3.35*(t-.5),.32*sin(a+t*2)],gold,.018)
 }
 for(let i=0;i<7;i++){
  const h=(i-3)*.428,ring=at(add(root,'layer'+i),0,h,0)
  const radius=g.span*(.55+.61*sin(PI*(i+.2)/6.4)**.8)
  const atMembrane=(u,v,k)=>{
   const a=PI*2*u+i*.28,r=.31+v*radius*(.72+.13*cos(g.lobes*a))*(1-.33*k)
   return [r*cos(a),-.124*v+.075*sin(PI*v)+g.folds*v*(.21+.79*k)*sin(2*g.lobes*a),r*sin(a)]
  }
  const membrane=mesh(ring,'membrane'+i,c.sheet(c.proxy?60:156,12,(u,v)=>atMembrane(u,v,0)),gauze)
  c.flex(membrane,[(x,y,z,u,v)=>atMembrane(u,v,1)],null)
  const trim=mesh(ring,'frill'+i,c.sheet(c.proxy?60:156,3,(u,v)=>atMembrane(u,.962+.038*v,0)),i%3===0?light:gold)
  c.flex(trim,[(x,y,z,u,v)=>atMembrane(u,.962+.038*v,1)],null)
  mesh(ring,'brace'+i,new T.TorusGeometry(.313,.019,8,52),gold).rotation.x=PI/2
  for(let j=0;j<g.lobes;j++)ball(ring,'sensor'+i+'x'+j,light,.028,...atMembrane(j/g.lobes,0,0))
 }
 const inputs=[{id:'pressure',source:'manual',label:'模拟水压',defaultU:0,track:[[0,0],[.54,0],[1.34,1],[3.46,1],[4.2,0],[8,0]]},{id:'current',source:'manual',label:'侧向洋流',defaultU:.5}]
 const states=[{id:'compress',op:'lag',from:'pressure',riseSec:.17,fallSec:.58},{id:'delayed',op:'delay',from:'compress',delaySec:g.drift},{id:'wake',op:'lag',from:'delayed',riseSec:.28,fallSec:.6}]
 const outputs=[{part:'heart',property:'position.y',from:'wake',range:[-.72,.71]},{part:'heart',property:'position.x',from:'current',range:[-.065,.065]},{part:'heart',property:'light',from:'wake',range:[.3,1.55]}]
 c.describe({id:'heart',node:'heart',layer:'core',role:'signal',inspect:{label:'浮动灯芯',explode:[.65,0,.42]}})
 for(let i=0;i<7;i++){
  const k=i?'pulse'+i:'compress'
  if(i)states.push({id:k,op:'delay',from:'compress',delaySec:g.delay*i})
  const id='layer'+i
  c.describe({id,node:id,role:'brace',layer:'structure',inspect:{label:'承压环 '+(i+1),explode:[0,(i-3)*.24,0]}})
  outputs.push({part:id,property:'rotation.y',from:k,range:[0,.55]})
  for(const prefix of ['membrane','frill']){
   const node=prefix+i
   c.describe({id:node,node,parent:id,role:prefix,layer:'skin',anchors:{lip:atLip(i)},inspect:{label:(prefix==='frill'?'金边 ':'薄膜 ')+(i+1)}})
   outputs.push({part:node,property:'morph.0',from:k,range:[0,1]})
  }
 }
 function atLip(i){return [.31+.7*g.span*(.55+.61*sin(PI*(i+.2)/6.4)**.8),-.09,0]}
 c.describe({schema:'genovate.artifact/1',controls:[{id:'pressure',clip:'Answer'}],handles:[{part:'membrane3',control:'pressure',input:'pressure',anchor:'lip',mode:'morph',axis:[0,1,0],travel:.72,label:'挤压薄膜',release:'spring'}]})
 const behavior={schema:'genovate.behavior/1',inputs,states,outputs,events:[{signal:'compress',threshold:.5,part:'membrane0',text:'首层薄膜收拢过半'},{signal:'wake',threshold:.5,part:'heart',text:'灯芯上浮过半'},{signal:'wake',threshold:.5,down:true,part:'heart',text:'释压后灯芯回沉'}]}
 return {behavior,viewer:{lab:{markers:[{part:'heart',label:'浮动灯芯'},{part:'layer3',at:[.31,0,0],label:'承压内圈'}],shells:Array.from({length:7},(_,i)=>'membrane'+i)},title:'潮汐肺',"name":"NAUTILUS  /  09","subtitle":"水压沿七层金边向上传递。透过薄膜，看见一颗温暖的灯芯慢半拍浮起。","stage":"eclipse","accent":"#f6c381","camera":[0.45,0.31,1],"focusId":"heart","detailId":"membrane3","detailScale":3.7,"defaultClip":"Answer","peakSec":3.3,"beats":[[0,"静候"],[0.6,"感知"],[3.3,"送入压力波"],[6.6,"余韵"]],"actions":[{"id":"signal",control:{label:"模拟压力",input:[[0,0],[1,3.46],[0,8]],events:[[0,"等待"],[.54,"外缘内折"],[.54+g.drift,"灯芯上浮"],[3.46,"释压"],[6.4,"回弹"]]},"clip":"Answer","label":"送入压力波","startSec":0.2,"feedback":"深海的水压把一圈薄膜挤成褶子。灯芯沿…","peakSec":3.3}]},checks:[{"part":"heart","path":"position","axis":1,"sign":1,"times":[0,3.9],"min":1}],relations:{hz:60,allClips:true,rules:[{"id":"pressure","kind":"sequence","clip":"*","events":[{"metric":"angle","a":"layer0","b":"body","when":"above","level":15},{"metric":"angle","a":"layer3","b":"body","when":"above","level":15},{"metric":"angle","a":"layer6","b":"body","when":"above","level":15}]}]}}
}
