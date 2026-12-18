export function build(c){
 const {T,root,mesh,mat,cycle}=c,g=c.genome??{width:1,height:.62}
 const N=144,M=60,{sin,cos,exp,PI,abs}=Math,k=2*PI,gauss=x=>exp(-x*x)
 const geo=new T.BufferGeometry(),pos=[],uv=[],rgb=[],index=[]
 // x follows the tapered spine. z loops back on itself near the rim at each crest.
 function shape(p,u,v){
  const r=abs(v),a=k*(p-1.26*u-.055*v),w=.025+sin(PI*u)**.51*(1.56-.8*u)+.43*gauss((u-.04)/.07)
  const gather=.5+.5*cos(a),hem=r**3,edge=.05*sin(k*10*u+.4*v)*hem
  const x=(u-.5)*5.3-.24*gauss((u-.015)/.039)*gauss((r-.57)/.16)
  const y=.26*w*gauss(v/.25)+w*(.10*r*r+hem*(.1+g.height*cos(a)+edge*2))+.13*sin(a+.7)+(.85+.09*cos(a))*gauss((u-.034)/.023)*gauss((r-.57)/.132)+.14*gauss((u-.09)/.11)
  const z=w*g.width*v*(1+edge-.38*gather*r**4)+.16*sin(k*u+.22)+.13*sin(a-.4)
  return [x,y,z]
 }
 for(let i=0;i<=N;i++)for(let j=0;j<=M;j++){
  const u=i/N,v=j/M*2-1,r=abs(v),ix=i*(M+1)+j
  pos.push(...shape(0,u,v));uv.push(u,j/M)
  const rib=Math.pow(.5+.5*cos(k*(10*u-1.55*r**1.54)),9)
  const col=new T.Color(0x351445).lerp(new T.Color(0x862663),.17+.51*r+.23*rib+.09*sin(17*u))
  col.lerp(new T.Color(0xe193a5),.64*gauss(r/.052)+.18*rib)
  if(r>.925)col.setHex(0xffdf87)
  else if(r>.875)col.setHex(0x631e4f)
  rgb.push(...col.toArray())
  if(i<N&&j<M)index.push(ix,ix+1,ix+M+1,ix+1,ix+M+2,ix+M+1)
 }
 for(const [name,data,size] of [['position',pos,3],['uv',uv,2],['color',rgb,3]])geo.setAttribute(name,new T.Float32BufferAttribute(data,size))
 geo.setIndex(index);geo.computeVertexNormals()
 const silk=mat(0xffffff,.07,.42);silk.vertexColors=true
 const m=mesh(root,'silk',geo,silk)
 c.describe({id:'silk',node:'silk',role:'紫苏色游膜',layer:'skin'})
 cycle(m,(p,x,y,z,u,v)=>shape(p,u,v*2-1),(t,u)=>2*u,8)
 const offset=geo.attributes.position.clone()
 for(let i=0;i<offset.count;i++){
  const u=geo.attributes.uv.getX(i),v=geo.attributes.uv.getY(i)
  offset.setXYZ(i,0,Math.exp(-((u-.37)**2)*29)*v**3,0)
 }
 geo.morphAttributes.position.push(offset)
 const norm=offset.clone();norm.array.fill(0);geo.morphAttributes.normal.push(norm)
 m.updateMorphTargets()
 const channel=c.channels.find(q=>q.obj===m),original=channel.sample
 channel.sample=(...x)=>[...original(...x),0]
 // The local ripple is independent of the travelling rest wave.
 const field={title:'膜缘扰动',count:1,sites:[{part:'silk',index:0,anchor:[-.65,.24,.92],input:'crest',label:'向上卷起膜缘',tap:true}],
 actions:[{index:0,node:'silk',path:'morphTargetInfluences',axis:[0,0,0,0,0,0,0,0,1],amount:1}]}
 const at=(i,j)=>({part:'silk',vertex:i*(M+1)+j})
 return {field,viewer:{title:'紫苏潮',name:'SELVEDGE',subtitle:'上下拨动浅黄的边。每一道褶子都从宽头游向尖尾。',stage:'atelier',accent:'#7a285d',camera:[-.48,.99,1.49],art:{scale:1.24},focusId:'silk',defaultClip:'Ripple',studyTimes:[0,.43,.89,1.34],beats:[[0,'卷起前缘'],[1.35,'波峰掠过背脊'],[2.57,'尾端舒展'],[3,'下一道波']],actions:[{clip:'Ripple',id:'start',label:'再游一次',feedback:'顺着两道金边看向尾尖。',startSec:0,peakSec:1.35}]},
 checks:[0,M].map(j=>({...at(54,j),path:'vertex',times:[0,1.5],min:.55})),
 relations:{allClips:true,hz:48,rules:[0,M].map(j=>({id:'wave'+j,kind:'sequence',clip:'Ripple',events:[30,54,76].map(i=>({metric:'axis',a:at(i,j),axis:1,when:'above',level:.48}))}))}}
}

