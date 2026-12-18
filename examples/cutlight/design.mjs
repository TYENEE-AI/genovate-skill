export function build(c){
 const {genome:g,root,add,mat,fab:{block}}=c
 const base=add(root,'contactPrint'),bronze=mat(0xbc9353,.6,.33),slate=mat(0x253738,.51,.41)
 block(base,'easel',[3.41,.25,2.89],.094,slate,[0,-.12,.06])
 for(const j of [-1,1]){
  block(base,'slide'+(j+1),[.122,.122,2.43],.024,bronze,[j*1.48,.05,.06])
  block(base,'trim'+(j+1),[2.83,.084,.082],.019,bronze,[0,.045,j*1.12])
 }
 for(let i=0;i<49;i++)block(base,'scale'+i,[.018,.012,i%4?.045:.097],.003,slate,[(i-24)*.055,.09,1.12])
 c.describe({schema:'genovate.artifact/1',parts:[{id:base.name,node:base.name,role:'印相台',layer:'structure',anchors:{base:[0,0,0]}}],edges:[]})
 const sceneTask={world:'tabletop',goal:'shade',target:'film',light:'lamp',floor:-.25,eye:[1,.76,1.12],lookAt:[0,.7,0],frame:1.1,hint:'转动翼片，遮住底片上的白点',objects:[
 {id:'lamp',label:'台灯',shape:'lamp',size:[.2,.18,.2],center:[0,1.52,2.43],dragAxis:[1,0,0],range:[-2,2]},
 {id:'film',label:'底片',shape:'film',size:[1.41,.03,1],center:[0,.05,-.41]}],shades:[],control:{lag:.12},traits:['width','chord','sweep']}
 return {viewer:{title:'印相暗盒',name:'CONTACT   /   07',subtitle:'转动翼片，比较底片上的漏光。',stage:'atelier',accent:'#bd7133',camera:[1,.72,1],focusId:base.name,detailId:'sail',defaultClip:'Shade',peakSec:3,beats:[[0,'开翼'],[3,'遮住底片'],[5,'放开']],actions:[{id:'follow',clip:'Shade',label:'拦住直射光',feedback:'白点随遮光翼转动而消失',startSec:0,peakSec:3}],sceneTask,explanation:{order:[base.name,'sail'],summary:'翼片收起露出底片。'}},
 extension:{kind:'screen',parent:base.name,anchor:[0,1.32,.45],width:g.width,chord:g.chord,sweep:g.sweep},
 checks:[{part:'sail',times:[0,3],min:24}],drive:{inputs:[],mechanisms:[],handles:[],joints:{},title:'遮光轴'},
 inspection:{schema:'genovate.inspection/1',global:{reference:base.name,groups:[{id:base.name,parts:[base.name],fixed:true,label:'印相座',order:0}],strategy:'auto',direction:[1,.81,1],labels:[base.name,'sailRail'],pose:{clip:'Shade',time:0}}}}
}
