export function build(c){
 const {T,mesh,add,mat,key,q,root,direction}=c
 const sea=c.finish('Glaze',{kind:'nacre',base:[.08,.43,.48],accent:[.26,.71,.67],frequency:7}),gold=mat(0xf3ae60,.73,.25),glow=mat(0xffc58a,.2,.22,0xf44214)
 const iris=add(root,'iris'),pearl=add(root,'pearl')
 for(const [id,role] of [['iris','潮尺'],['pearl','潮珠']])c.describe({id,node:id,role,inspect:{label:role},layer:id==='iris'?'shell':'core'})
 const rise=t=>Math.sin(t*Math.PI/4)**2
 mesh(iris,'rim',new T.TorusGeometry(.65,.09,12,64),gold)
 mesh(pearl,'sun',new T.SphereGeometry(.28,24,16),glow)
 if(direction==='bell'){
  mesh(iris,'hood',new T.CylinderGeometry(.5,1.23,1.4,32),sea)
  key(iris,'position',t=>[0,.9*rise(t),0])
 }else if(direction==='orbit'){
  mesh(iris,'hour',new T.TorusGeometry(1,.18,12,64),sea)
  key(iris,'quaternion',t=>q(0,.8*rise(t),0))
 }else for(let i=0;i<13;i++){
  const pivot=add(iris,'arm'+i)
  pivot.rotation.z=i*Math.PI*2/13
  const fin=mesh(pivot,'fin'+i,c.form.blade({r0:-.41,r1:.45,chord:[.19,.47],thick:[.26,.11],pitch:1.2,twist:.95,sweep:.12,lean:.15,nS:c.proxy?6:18,nC:c.proxy?8:20}),sea)
  fin.position.y=1.025
  key(fin,'quaternion',t=>q(.68*rise(t),1.3*rise(t-i/19),.22))
 }
 key(pearl,'position',t=>[0,.28*rise(t),-.47+1.22*rise(t)])
 return {viewer:{title:'潮眼',name:'TIDEGLASS',subtitle:'一枚收集潮汐的计时器',camera:[.42,.29,1],stage:'eclipse',accent:'#73d8c9',focusId:'iris',detailId:'rim',defaultClip:'Tide',peakSec:2,beats:[[0,'潮退'],[2,'潮起']],actions:[{id:'wake',label:'涨潮',clip:'Tide',startSec:0,peakSec:2,feedback:'潮珠浮出'}]},checks:[{part:'pearl',path:'position',axis:2,times:[0,2],min:1}]}
}
