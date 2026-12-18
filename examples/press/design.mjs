export async function build(c){
 const {T,root,mesh,add,mat,key,q,fab:f}=c, pi=Math.PI, g=c.genome??{}, R=g.throw??.59,L=2.7,X=-1.23,Y=1.51
 const green=mat(0x104b42,.32,.29), dark=mat(0x132c2a,.38,.32), gold=mat(0xe9af50,.69,.28), old=mat(0xb5772e,.53,.32), red=mat(0xc73226,.33,.28), steel=mat(0xcbd6da,.67,.26)
 const B=(p,n,s,m,v,r=.035)=>f.block(p,n,s,r,m,v)
 function axle(p,n,x,y,z,r,d,m,k=48){let a=mesh(p,n,new T.CylinderGeometry(r,r,d,k).rotateX(pi/2),m);a.position.set(x,y,z);return a}
 function ring(p,n,r,s,z,m){let a=mesh(p,n,new T.TorusGeometry(r,s,12,96),m);a.position.z=z}
 B(root,'plinth',[5.41,.18,1.31],dark,[.04,.09,0],.08)
 B(root,'bead',[5.29,.055,1.23],gold,[.04,.19,0],.026)
 B(root,'casting',[5.23,.19,1.17],green,[.04,.284,0],.072)
 B(root,'pedestal',[.53,1.17,.49],green,[X,.9,-.31],.07)
 axle(root,'bearing',X,Y,-.29,.32,.59,green)
 axle(root,'shaft',X,Y,.02,.123,.84,steel)
 for(let i=0;i<2;i++){
 const x=.49+2*i
 B(root,'pier'+i,[.31,.805,.77],green,[x,.757,0],.052)
 B(root,'flange'+i,[.52,.111,.94],old,[x,.409,0])
 B(root,'neck'+i,[.29,.68,.25],green,[x,1.41,-.28]); B(root,'cap'+i,[.4,.12,.83],green,[x,1.772,0])
 axle(root,'plug'+i,x,1.014,.398,.085,.05,gold,6)
 }
 for(let s of [-1,1]){
 let n=s<0?'low':'high'
 B(root,n+'Guide',[2.34,.11,.52],green,[1.49,Y+s*.287,.229])
 B(root,n+'Trim',[2.24,.041,.04],gold,[1.49,Y+s*.288,.5],.015)
 }
 const rotor=add(root,'rotor');rotor.position.set(X,Y,.19)
 let rim=new T.Shape();rim.absarc(0,0,1.072,0,2*pi,false);let bore=new T.Path();bore.absarc(0,0,.889,0,2*pi,true);rim.holes.push(bore)
 mesh(rotor,'rim',new T.ExtrudeGeometry(rim,{depth:.19,bevelSize:.019,bevelThickness:.019,bevelSegments:3,curveSegments:56}).translate(0,0,-.095),gold)
 ring(rotor,'rimLine',.981,.02,.114,old)
 for(let i=0;i<6;i++){
 let arm=add(rotor,'arm'+i);arm.rotation.z=i*pi/3
 B(arm,'spoke'+i,[.87,i===0?.188:.105,.135],gold,[.535,0,0],.044)
 }
 axle(rotor,'boss',0,0,.016,.243,.26,old)
 axle(rotor,'bossCover',0,0,.155,.172,.066,gold)
 axle(rotor,'nut',0,0,.2,.094,.06,dark,6)
 axle(rotor,'pin',R,0,.281,.114,.568,steel)
 let rod=add(root,'rod'), shoe=add(root,'shoe')
 B(shoe,'crosshead',[.636,.444,.574],steel,[0,0,0],.043)
 axle(shoe,'trunnion',0,0,.375,.108,.3,old)
 B(rod,'link',[L,.16,.117],red,[L/2,0,0],.052)
 B(rod,'web',[L-.37,.043,.016],mat(0x8b231d,.32,.39),[L/2,0,.059],.008)
 for(let i=0;i<2;i++){
 axle(rod,'eye'+i,L*i,0,0,.192,.146,red)
 axle(rod,'washer'+i,L*i,0,.084,.136,.046,gold)
 axle(rod,'bolt'+i,L*i,0,.123,.084,.054,steel,6)
 }
 c.describe({id:'rotor',node:'rotor',role:'曲柄',layer:'drive'})
 const drive={title:'转轮与连杆',inputs:[{id:'spin',label:'轮角',periodic:true}],
 mechanisms:[{type:'crank',input:'spin',wheel:'rotor',rod:'rod',shoe:'shoe',r:R,x:X,y:Y,length:L,guide:.185,depth:.635,ease:g.ease??.16,offset:1/6}],
 handles:[{part:'rotor',mode:'rotate',input:'spin',axis:[0,0,1],anchor:[R,0,.445],sweep:2*pi,label:'转动曲柄，滑块往复'}]}
 return {drive,viewer:{title:'往复机',name:'No. 06',subtitle:'转动飞轮，看红杆两端，一端画圆，另一端只走直线。',stage:'atelier',ground:0,accent:'#b33820',camera:[.18,.22,1],focusId:'rod',detailId:'eye0',defaultClip:'Turn',beats:[[0,'曲柄上行'],[1.9,'滑块折返'],[3.8,'推向右端'],[5.1,'再次回拉']],actions:[{id:'turn',clip:'Turn',label:'转一圈',feedback:'看偏心销转过一周',startSec:0}],inspections:[{part:'eye0',time:2,scale:3,direction:[.6,.32,1]}]},checks:[{part:'rotor',times:[0,3],min:2.8}],relations:{hz:60,allClips:true,rules:[{id:'crankPin',clip:'*',kind:'bounds',metric:'distance',a:{part:'rotor',at:[R,0,.445]},b:'rod',max:.003},{id:'wristPin',clip:'*',kind:'bounds',metric:'distance',a:{part:'rod',at:[L,0,0]},b:{part:'shoe',at:[0,0,.45]},max:.003},{id:'slide',clip:'*',kind:'travel',metric:'axis',axis:0,a:'shoe',frame:'plinth',min:1.02},...[0,1].map(i=>({id:'pierGap'+i,clip:'*',kind:'bounds',metric:'gap',a:'crosshead',b:'neck'+i,min:.035,clearanceOnly:true}))]}}
}

