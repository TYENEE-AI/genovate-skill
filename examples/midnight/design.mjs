export function build(c){
 const {root,T,mat,key,q,mech:m,genome:g,direction,body:{tau,relay,response}}=c,{sin,cos,PI}=Math
 const {part,group,pod,plate,line}=m
 const sea=m.alloy('indigo','cast',[.18,.51,.62],.38,.25),mist=mat(0x8adde7,.21,.3),light=mat(0xb6ffea,.2,.2,0x21ccb4),dusk=mat(0xff9a77,.25,.28,0xe35532)
 mist.transparent=true;mist.depthWrite=false;mist.opacity=.48
 const n=17,points=Array.from({length:n},(_,i)=>{
  const u=i/(n-1),a=i*tau/n
  if(direction==='orbit')return [g.width*2.6*cos(a),1.8*sin(a),.51*sin(a*3)]
  if(direction==='shoal')return [g.width*(i%5-2)*1.34,1.55-(i/5|0)*1.1,.51*sin(i*1.4)]
  return [(u-.5)*5.79*g.width,sin(u*tau+.42)*.93+(i%2?-.72:.72),cos(a*2)*.74+sin(i*3.4)*.31]
 })
 const delays=relay(points,0,2.6,4),mx=Math.max(...delays)
 for(const [i,at] of points.entries()){
  const o=part(root,'cell'+i,'浮游单元 '+(i+1),at,i%2?'lower':'upper'),d=delays[i]*3.7/mx,k=.56+.36*(.5+.5*cos(i*2.41))
  o.scale.setScalar(k)
  const burst=t=>response(t,{start:.13+d,rise:.51,hold:.12,fall:1.35})*g.pulse
  key(o,'position',(t,u)=>[at[0]+.13*sin(u*tau+i)+.31*burst(t),at[1]+.15*cos(u*tau+i)-.57*burst(t),at[2]+.18*sin(u*tau*2+i)+.46*burst(t)])
  key(o,'quaternion',(t,u)=>q(.29*cos(tau*u+i),.53*sin(tau*u+i),-.36+.59*burst(t)))
  pod(o,'globe'+i,sea,[0,.1,0],[.186,.205,.16],.14)
  const bulb=pod(o,'flare'+i,i%4?light:dusk,[.014,.26,0],[.143,.184,.125])
  key(bulb,'scale',t=>[1+burst(t)*.75,1+burst(t)*.4,1+burst(t)*.75])
  for(let j=0;j<5;j++){
   const id='silk'+i+'_'+j,a=tau*j/5,f=group(o,id,0,.195,0)
   key(f,'quaternion',(t,u)=>q(0,a,.31+.17*sin(u*tau*2+i+j*.21)+burst(t)*.77))
   const field=(u,v,h)=>[.106+.123*sin(u*PI)+h,-u*(.645+.071*cos(i+j))*g.veil,(v-.5)*(.029+.232*sin(PI*u))+.124*u*u]
   plate(f,id+'Film',mist,field,.012,12,5)
   line(f,id+'Edge',j===0?dusk:light,Array.from({length:8},(_,k)=>field(k/7,.48,0)),.009,12)
  }
 }
 const actions=[{clip:'Call',id:'call',label:'扰动群落',startSec:0,peakSec:2.7,feedback:'远处的个体要等近邻亮起后才会张开。'}]
 return {viewer:{title:'极夜牧群',name:'MIDNIGHT',subtitle:'冰盖下的微光自左向右传递。没有领航者，每一簇都在听邻居的回声。',camera:[.09,.12,1],art:{scale:1.12},stage:'eclipse',accent:'#86f5de',focusId:'cell7',detailId:'cell7',detailScale:4,actions,defaultClip:'Call',peakSec:2.7,beats:[[0,'第一声'],[1.1,'近邻张开'],[2.7,'两支交汇'],[4.1,'余波'],[5.4,'散开']]},checks:[{part:'flare0',path:'scale',times:[0,.69],min:.2}],inspection:{schema:'genovate.inspection/1',mode:'relation',explain:'光帷依照邻近距离逐簇展开，选择单元观察响应。'}}
}