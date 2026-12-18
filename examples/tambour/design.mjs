export async function build(c){
 const {T,root,mesh,add,mat,key,q,fab:f}=c, P=Math.PI,g=c.genome??{}
 const cream=mat(0xffebc3,.06,.38), flax=mat(0xd3aa75,.03,.52), walnut=mat(0x703b20,.04,.38), copper=mat(0xa87542,.4,.32), trim=mat(0x99633d,.08,.48)
 const B=(p,n,s,m,v,r=.035)=>f.block(p,n,s,r,m,v)
 B(root,'base',[3.96,.17,2.8],cream,[0,.105,0],.075)
 B(root,'tray',[3.64,.077,2.37],flax,[0,.211,-.042],.026)
 B(root,'back',[3.78,1.56,.115],cream,[0,.939,-1.288])
 B(root,'roof',[3.69,.097,1.655],cream,[0,1.63,-.511])
 const arc=.88*P/2, path=s=>{
 let a=Math.min(P/2,Math.max(0,(s-.64)/.88))
 return [0,.27+Math.min(s,.64)+.88*Math.sin(a),.39+.88*Math.cos(a)-Math.max(0,s-.64-arc),a]
 }
 for(let i=0;i<2;i++){
 const side=i===0?-1:1
 let sh=new T.Shape();sh.moveTo(1.326,.145);sh.lineTo(-1.344,.145);sh.lineTo(-1.344,.91);sh.absarc(-.39,.91,.954,P,P/2,true);sh.lineTo(1.326,1.864);sh.closePath()
 const geom=new T.ExtrudeGeometry(sh,{depth:.111,bevelThickness:.028,bevelSize:.028,bevelSegments:4,curveSegments:36}).translate(0,0,-.0555).rotateY(P/2)
 mesh(root,'cheek'+i,geom,cream).position.x=side*1.89
 const points=Array.from({length:92},(_,k)=>{let [,y,z,a]=path(k*3.59/91);return new T.Vector3(side*1.8,y+.06*Math.sin(a),z+.06*Math.cos(a))})
 mesh(root,'rail'+i,new T.TubeGeometry(new T.CatmullRomCurve3(points),80,.027,10,false),trim)
 }
 const tones=(g.tone===1?[0x7b4630,0x70422c,0x965c39]:g.tone===2?[0x9ca48a,0xb2baa3,0xb6bdab]:[0xd89a5c,0xd39758,0xe0a667,0xd29a66,0xd99d61]).map(v=>mat(v,.04,.46))
 const pitch=1.946/(g.count-1)
 for(let i=0;i<g.count;i++){
 let slat=add(root,'slat'+i),s=pitch*i
 B(slat,'wood'+i,[3.606,pitch-.008,.061],tones[i%tones.length],[0,0,0],.016)
 if(i===0){
 for(let j=0;j<2;j++)B(slat,'mount'+j,[.082,.086,.136],copper,[j?.41:-.41,0,.076],.022)
 if(g.knob===1)for(let j=0;j<2;j++)B(slat,'knob'+j,[.31,.154,.125],walnut,[j?.41:-.41,0,.16],.042)
 else B(slat,'handle',[g.knob===2?1.56:1.065,.116,.132],walnut,[0,0,.166],.052)
 }
 }
 B(root,'latch',[.33,.076,.126],copper,[0,.205,1.27],.018)
 c.describe({id:'slat0',node:'slat0',role:'拉手',layer:'cover'})
 const drive={title:'手动开合',inputs:[{id:'lift',label:'打开'}],mechanisms:[{type:'tambour',input:'lift',delay:.36,duration:6,rise:g.rise,lift:g.lift,pitch,start:.64,radius:.88,y:.27,z:.39,latch:'latch',slats:Array.from({length:g.count},(_,i)=>'slat'+i)}],
 handles:[{part:'slat0',input:'lift',mode:'pull',axis:[0,1,-.46],travel:g.lift,anchor:[g.knob===1?.41:0,0,.166],label:'上下提拉木帘'}]}
 const geo=new T.SphereGeometry(1,280,164), pos=geo.attributes.position, col=[],power=(x,p)=>Math.sign(x)*Math.pow(Math.abs(x),p)
 for(let i=0;i<pos.count;i++){
 let x=1.43*power(pos.getX(i),.79), y=power(pos.getY(i),.86), z=.697*power(pos.getZ(i),.86),d=1
 for(let a of [-.64,0,.64])d=Math.min(d,Math.hypot((x-a-.43*z)/.115,(z-.15)/.455))
 const cut=y>.15?Math.max(0,1-d*d):0
 let grain=.5*Math.sin(68*x+17*z)*Math.sin(56*z-17*y)+.29*Math.sin(146*y-28*x+19*z)+.21*Math.cos(24*x+7*z); let tint=new T.Color(0x9b4218).lerp(new T.Color(0xdb8128),Math.max(0,.82-y)*.53).lerp(new T.Color(0xffca76),Math.min(1,cut*1.45)).multiplyScalar(1+grain*.155)
 col.push(...tint.toArray().map(v=>Math.min(1,v)));pos.setXYZ(i,x,.485+y*(y<0?.235:.573)-cut*.091+grain*.006,z+.189)
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(col,3));geo.computeVertexNormals()
 const crust=mat(0xffffff,0,.84);crust.vertexColors=true;mesh(root,'loaf',geo,crust)
 add(root,'crumb').position.set(0,.72,.37); return {drive,viewer:{title:'卷帘面包箱',name:'Matin',subtitle:'提起深色把手，木帘顺着弧边滑向箱顶。',stage:'atelier',art:{scale:.99,mobileScale:.86,exposure:.84},ground:0,accent:'#aa673c',camera:[.45,.34,1],focusId:'slat0',detailId:'crumb',detailScale:1.67,defaultClip:'Lift',beats:[[0,'合上木帘'],[.4,'向上提起'],[2.26,'刚好三道切口'],[3.76,'缓缓落帘']],actions:[{id:'lift',clip:'Lift',label:'打开看看',feedback:'木帘向后收起',startSec:.35,peakSec:3}],inspections:[{part:'loaf',time:3,scale:1.8,direction:[.1,.62,1]},{part:'slat0',time:1.64,scale:2,direction:[.6,.38,1]}]},checks:[{part:'slat0',path:'position',times:[0,3],axis:1,min:1.19}],relations:{hz:60,allClips:true,rules:[{id:'opening',clip:'*',kind:'travel',metric:'axis',axis:1,a:'slat0',frame:'base',min:1.21},...[0,5,11].map(i=>({id:'pitch'+i,clip:'*',kind:'bounds',metric:'distance',a:'slat'+i,b:'slat'+(i+1),min:pitch-.004,max:pitch+.002})),{id:'loafClear',clip:'*',kind:'bounds',metric:'gap',a:'wood0',b:'loaf',min:.09,clearanceOnly:true}]}}
}


