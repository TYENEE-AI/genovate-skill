// 折雨井。Y 向上。褶膜、包边和水线共用一张参数面。
export function build(c){
 const {root,T,mesh,add,mat,describe,proxy}=c
 const {sin,cos,PI}=Math, tau=2*PI, g=c.genome??{span:2.28,depth:1.5}
 const path=c.direction, n=12, cols=proxy?96:216, rows=proxy?10:26
 const sea=mat(0x24878b,.25,.36), trim=mat(0xe6c27d,.51,.3), dew=mat(0xb6faff,.18,.17,0x335a6b)
 const honey=mat(0xf58526,.31,.21,0x582000), dark=mat(0x123e48,.43,.34)
 const salt=mat(0xe3d5bf,.07,.76), shade=mat(0xaa9680,.08,.74)
 const outputs=[], bind=(part,property,range,from='draw')=>outputs.push({part,property,from,range})
 const states=Array.from({length:6},(_,i)=>({op:'map',id:'flow'+i,from:'draw',gain:6,bias:-i}))
 const part=(id,role,layer,anchors={})=>describe({id,node:id,role,layer,anchors,inspect:{label:role}})
 function at(obj,p){obj.position.fromArray(p);return obj}
 const wall=add(root,'salt');part('salt','悬盐井壁','site')
 // An eroded crescent behind the front opening.
 for(let i=0;i<27;i++){
   const a=PI*(1.015+i*.97/26),r=2.65+.14*cos(11*a), h=.28+.72*sin(7*a)**4+.3*sin(3*a)**2
   const rock=at(mesh(wall,'crust'+i,new T.CylinderGeometry(.21,.11,h,5),i%5===0?shade:salt),[r*cos(a),1.21-h*.5+.24*cos(3*a),r*sin(a)])
   rock.rotation.z=.18*cos(a);rock.rotation.y=a
 }
 function surface(u,v,k){
   const phi=tau*u,flute=cos(n*phi),rise=sin(PI*v)
   let a=phi+.22*v, r=.166+(g.span-.166)*v*(1-.345*k)*(1+.059*flute+.056*sin(3*phi))
   let y=-.18-g.depth*k*(1-v)+.52*v-.18*rise+(.14+.19*k)*v*flute+.095*v*sin(3*phi)
   let x=r*cos(a),z=r*sin(a)
   if(path==='sling'){x*=1.06;z*=.48+.23*k;y+=v*(.78-.43*k)*cos(2*a)}
   if(path==='scroll'){a=phi*.84+v*(.44+k*.45);x=r*cos(a);z=r*sin(a);y+=v*(u-.5)*(1.45+k)}
   return [x,y,z]
 }
 function skin(id,role,color,fn,w,h){
   const m=mesh(root,id,c.sheet(w,h,(u,v)=>fn(u,v,0)),color)
   c.flex(m,[(x,y,z,u,v)=>fn(u,v,1)],null);part(id,role,'skin');bind(id,'morph.0',[0,1]);return m
 }
 const film=skin('veil','十二褶集雨膜',sea,surface,cols,rows)
 const colors=[]
 for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
   const f=(1+cos(n*tau*i/cols))*.5
   colors.push(.26+f*.7,.43+f*.56,.56+.43*f)
 }
 film.geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));sea.vertexColors=true
 skin('seam','压边金线',trim,(u,v,k)=>{let p=surface(u,.975+.025*v,k);p[1]+=.008;return p},cols,2)
 // Fold troughs are narrow contrasting ribbons. Droplet motion is illustrative.
 for(let i=0;i<n;i++){
   const u=(i+.5)/n
   skin('gutter'+i,'导雨线 '+(i+1),dew,(s,v,k)=>{const p=surface(u+.004*(s-.5),.02+.945*v,k);p[1]+=.008;return p},2,rows)
   const route=Array.from({length:7},(_,j)=>{
     const k=j/6,v=(.72+.15*sin(i*3))*(1-k)+.038*k,p=surface(u,v,k)
     p[1]+=.066+.014*(i%3)
     return p
   })
   const a=route[0]
   const id='dew'+i,m=at(mesh(root,id,new T.SphereGeometry(.056+.014*(i%3),12,8),dew),a)
   part(id,'雨珠 '+(i+1),'water')
   for(let j=0;j<3;j++)for(let s=0;s<6;s++){
     const base=s?0:a[j]
     outputs.push({part:id,property:'position.'+'xyz'[j],from:'flow'+s,combine:'add',range:[base,base+route[s+1][j]-route[s][j]]})
   }
 }
 const p=at(add(root,'pendant'),[0,-.18,0]);part('pendant','琥珀集水坠','control',{grip:[0,-.49,0],mouth:[0,0,0]})
 const stone=mesh(p,'glass',c.form.profile([[0,-.89],[.09,-.86],[.187,-.77],[.236,-.61],[.231,-.49],[.176,-.33],[.105,-.23],[.108,-.14],[.19,-.07],[.21,0],[.132,.018],[.109,-.084],[0,-.11]],{segments:48}),honey)
 for(const [i,r,y] of [[0,.19,0],[1,.116,-.20],[2,.228,-.48]]){
   at(mesh(p,'rim'+i,new T.TorusGeometry(r,.019,8,44),i===1?dark:trim),[0,y,0]).rotation.x=PI/2
 }
 bind('pendant','position.y',[-.18,-.18-g.depth])
 describe({schema:'genovate.artifact/1',controls:[{id:'draw',clip:'Gather'}],handles:[{part:'pendant',anchor:'grip',control:'draw',input:'draw',mode:'slide',axis:[0,-1,0],travel:g.depth,release:'hold',required:true,label:'下拉琥珀坠'}]})
 const behavior={schema:'genovate.behavior/1',tickHz:60,inputs:[{id:'draw',source:'manual',label:'拉深井心',defaultU:0,track:[[0,0],[.5,0],[2.1,1],[2.9,1],[4.6,0],[6,0]]}],states,outputs,events:[{signal:'draw',threshold:.85,part:'pendant',text:'水珠汇到井心'}]}
 const viewer={title:'折雨井',name:'FOLDRAIN  /  01',subtitle:'下拉琥珀坠拢雨，松手停住。',stage:'eclipse',glow:0,accent:'#ffb65e',camera:[.21,.23,1],focusId:'pendant',detailId:'glass',detailScale:2.2,defaultClip:'Gather',peakSec:2.4,beats:[[0,'摊开接雨'],[.5,'褶缝收深'],[2.1,'雨珠归井'],[2.9,'松开回弹']],actions:[{id:'gather',clip:'Gather',label:'拢雨',feedback:'井心下沉，接雨的面积也缩小了。',startSec:0,peakSec:2.4,control:{label:'拉深井心',input:[[0,0],[1,2.4],[0,6]]}}],lab:{markers:[{part:'pendant',label:'集水坠',at:[0,-.55,0]}],shells:['veil']}}
 return {viewer,behavior,checks:[{part:'pendant',path:'position',axis:1,sign:-1,times:[0,2.4],min:1},{part:'veil',path:'vertex',vertex:0,times:[0,2.4],min:1}],relations:{hz:30,allClips:true,rules:[{id:'stroke',kind:'travel',metric:'distance',a:'pendant',b:'salt',min:1,clip:'*'}]}}
}




