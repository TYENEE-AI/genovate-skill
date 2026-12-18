import * as T from 'three'
// Ported methods: AnyMachine/stilt/build_stilt.py (surf_panel, fork_side, ACT_DEF, walk_state)
// and Airsup machine-skill/kit/lab-kit.js (cambered blade). MIT notices in THIRD-PARTY.txt.
const V=T.Vector3,pi=Math.PI,vec=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite)
const need=(ok,msg)=>{if(!ok)throw Object.assign(Error(msg),{code:'CRAFT_INVALID',exit:4})}
const mix=(a,b,t)=>a+(b-a)*t
const val=(v,t)=>typeof v==='function'?v(t):Array.isArray(v)?mix(v[0],v[1],t):v
// Shared samples on front, rear and returns. Normals follow the actual curved surface.
export function plate(fn,{rows=26,cols=18,depth=.015,lift=0,edge=.003,reverse=false}={}){
 need([rows,cols].every(n=>Number.isInteger(n)&&n>=3)&&rows*cols<=120000&&Number.isFinite(lift)&&edge>=0,'片壳网格或偏移无效')
 const points=[],uv=[],ix=[],pos=[],w=cols+1,k=w*(rows+1)
 for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
   const a=fn(i/cols,j/rows);need(vec(a),'片壳点无效');points.push(new V(...a))
 }
 const at=(i,j)=>points[Math.max(0,Math.min(cols,i))+Math.max(0,Math.min(rows,j))*w]
 const triangle=(a,b,c)=>reverse?ix.push(a,c,b):ix.push(a,b,c)
 for(let l=0;l<2;l++)for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
   const u=i/cols,v=j/rows,p=at(i,j),n=at(i+1,j).clone().sub(at(i-1,j)).cross(at(i,j+1).clone().sub(at(i,j-1)))
   const d=typeof depth==='function'?depth(u,v):depth
   need(n.lengthSq()>1e-24&&Number.isFinite(d)&&d>edge,'退化片壳或边缘比壁厚更深')
   const rim=!i||!j||i===cols||j===rows
   pos.push(...p.clone().addScaledVector(n.normalize(),(reverse?-1:1)*(lift-(l?d:rim?edge:0))).toArray())
   uv.push(u,v)
   const a=l*k+j*w+i,b=a+1,c=a+w
   if(i<cols&&j<rows){
     if(l){triangle(a,c,b);triangle(c,c+1,b)}
     else{triangle(a,b,c);triangle(c,b,c+1)}
   }
 }
 function wall(a,b){triangle(a,a+k,b);triangle(b,a+k,b+k)}
 for(let i=0;i<cols;i++){wall(i,i+1);wall(k-w+i+1,k-w+i)}
 for(let j=0;j<rows;j++){wall((j+1)*w,j*w);wall(j*w+cols,(j+1)*w+cols)}
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals()
 return g
}
// Root to tip on +X. Independent tapered chord, swept centreline and twist, with finite edges.
export function foil({length,chord,thickness=.12,camber=.06,twist=0,sweep=0,lean=0,rows=36,cols=22}){
 need(length>0&&Number.isFinite(length),'叶片长度无效')
 function point(u,v,side=1){
   const w=val(chord,v),t=val(thickness,v),a=val(twist,v),h=val(camber,v)
   need(w>0&&t>0&&Math.abs(h)<.5,'弦长、弯度或厚度无效')
   const y=w*(u-.5),z=w*(4*h*u*(1-u)+side*(.006+5*t*(.2969*Math.sqrt(u)-.126*u-.3516*u*u+.2843*u**3-.1036*u**4)))
   return [length*v,val(sweep,v)+y*Math.cos(a)-z*Math.sin(a),val(lean,v)+y*Math.sin(a)+z*Math.cos(a)]
 }
 const geometry=plate((u,v)=>point(u,v),{rows,cols,depth:(u,v)=>new V(...point(u,v)).distanceTo(new V(...point(u,v,-1))),reverse:true,edge:0})
 return {point,geometry}
}
// In-place loop. During stance the pad travels at exactly the speed of the virtual floor.
export function gait(u,{phase=0,swing=.34,stride=.46,lift=.19}={}){
 need([u,phase,swing,stride,lift].every(Number.isFinite)&&swing>0&&swing<1&&lift>=0,'步态参数无效')
 const p=u-phase-Math.floor(u-phase),t=Math.min(p/swing,1),e=t*t*(3-2*t)
 const arc=Math.sin(pi*t**.87)**2
 return {x:stride*(e-p-(1-swing)/2),y:arc*lift,curl:Math.sin(pi*t)**2,stance:p>=swing,phase:p}
}
export function workshop(ctx){
 const {fab:f,mesh,root}=ctx,requests=[]
 function fork(prox,dist,id,{r=.1,width=.16,side=1,palette=ctx.art(),arm=2,bolts=8}={}){
   need(dist.parent===prox&&r>0&&width>0&&Math.abs(side)===1&&Number.isInteger(bolts)&&bolts>=3&&bolts<=24&&arm>1,id+' 叉耳需要直接父子节点和局部 Z 铰轴')
   const {alloy:A,joint:J,shell:W,trim:C}=palette
   const base=f.piece(prox,id+'Fork','clevis');base.position.copy(dist.position)
   const tongue=f.piece(dist,id+'Tongue','tongue')
   const lug=(o,label,s,z,h,m)=>{
     const b=new T.Shape()
     b.moveTo(-arm*r,-.49*r);b.lineTo(-.43*r,-.9*r)
     b.absarc(0,0,r,-2.01,2.01,false);b.lineTo(-arm*r,.49*r);b.closePath()
     const hole=new T.Path();hole.absarc(0,0,.39*r,0,2*pi,true);b.holes.push(hole)
     const g=new T.ExtrudeGeometry(b,{curveSegments:14,depth:h,bevelSize:r*.023,bevelThickness:r*.023,bevelSegments:2})
     g.translate(0,0,-h/2)
     const m1=mesh(o,id+label,g,m);m1.position.z=z;if(s<0)m1.rotation.z=pi
   }
   for(const s of [-1,1])lug(base,s===side?'Outer':'Inner',1,s*.405*width,.165*width,A)
   lug(tongue,'Web',-1,0,.48*width,J)
   f.drum(base,id+'Pin',.364*r,1.13*width,C)
   for(const s of [-1,1]){
     const tag=id+(s===side?'Drive':'Back')
     const flange=(i,radius,h,z,m)=>f.drum(base,tag+i,radius*r,h*r,m,s*(width*.5+z*r),36)
     flange('Seal',.95,.084,.04,J);flange('Rim',.87,.095,.116,A)
     flange('Recess',.556,.13,.2,J)
     if(s===side){
       flange('Skirt',.52,.069,.293,C)
       const dome=mesh(base,tag+'Cap',new T.SphereGeometry(.48*r,24,12),W)
       dome.scale.z=.48;dome.position.z=s*(width*.5+.30*r)
     }else flange('Lock',.37,.075,.294,C)
     for(let i=0;i<bolts;i++){
       const bolt=f.drum(base,tag+'Fastener'+i,.065*r,.055*r,J,s*(width*.5+.188*r),6)
       bolt.position.x=.713*r*Math.cos(i*2*pi/bolts);bolt.position.y=.713*r*Math.sin(i*2*pi/bolts)
     }
   }
   f.rules.push({id:id+'Axis',kind:'bounds',clip:'*',metric:'distance',a:f.at(base,[0,0,width/2]),b:f.at(tongue,[0,0,width/2]),max:.0005})
   return {base,tongue}
 }
 function fit(id,A,B,options){
   need(A?.length&&B?.length&&A.length*B.length<=256&&[...A,...B].every(a=>ctx.parts.has(a.part)&&vec(a.at)),id+' 安装点无效')
   const {pivot,margin=.01,engagement=.015,minLever=.001}=options
   need(ctx.parts.has(pivot)&&[margin,engagement,minLever].every(v=>v>0&&Number.isFinite(v)),id+' 需要转轴、行程余量和力臂')
   requests.push({id,A,B,options,margin,engagement,minLever,pivot})
 }
 function resolve(clips){
   if(!requests.length)return
   const list=requests.map(r=>({...r,pairs:r.A.flatMap(a=>r.B.map(b=>({a,b,lo:Infinity,hi:0,lever:Infinity})))}))
   let samples=0
   const get=p=>new V(...p.at).applyMatrix4(ctx.parts.get(p.part).matrixWorld)
   for(const clip of clips){
     const mixer=new T.AnimationMixer(root),action=mixer.clipAction(clip).setLoop(T.LoopOnce,1).play()
     action.clampWhenFinished=true
     try{
       const count=Math.ceil(clip.duration*60)
       need(count<=72000,'安装点搜索时长超限')
       for(let i=0;i<=count;i++){
         action.paused=false;mixer.setTime(i*clip.duration/count);root.updateMatrixWorld(true);samples++
         for(const r of list){
           const pivot=ctx.parts.get(r.pivot).getWorldPosition(new V()),pts=new Map([...r.A,...r.B].map(p=>[p,get(p)]))
           for(const x of r.pairs){
             const a=pts.get(x.a),dir=pts.get(x.b).clone().sub(a),len=dir.length()
             x.lo=Math.min(x.lo,len);x.hi=Math.max(x.hi,len)
             x.lever=Math.min(x.lever,pivot.clone().sub(a).cross(dir).length()/Math.max(1e-9,len))
           }
         }
       }
     }finally{mixer.stopAllAction();root.updateMatrixWorld(true)}
   }
   for(const r of list){
     const {id,engagement,margin,minLever,options}=r
     const choices=r.pairs.filter(x=>x.lever>=minLever&&2*(x.lo-margin)>=x.hi+engagement+margin&&x.lo-margin>engagement)
     const win=choices.sort((a,b)=>b.lever-a.lever||a.hi-b.hi)[0]
     need(win,id+' 全动作内没有合法推杆安装点，修改候选点或运动范围')
     const barrel=win.lo-margin,rod=Math.max(engagement+margin,win.hi+engagement+margin-barrel)
     f.piston(id,win.a,win.b,{...options,barrel,rod,engagement})
     Object.assign(f.items.at(-1),{fit:{samples,clips:clips.map(x=>x.name),tested:r.pairs.length,feasible:choices.length,minLength:win.lo,maxLength:win.hi,minLever:win.lever,margin}})
     options.mount?.(win.a,win.b)
   }
   requests.length=0
 }
 const shadows=[]
 function fan(parent,id,anchor,spec,material,at){
   const joint=ctx.add(parent,id)
   joint.position.fromArray(anchor)
   for(let j=0;j<spec.bladeCount;j++){
     const f=foil({length:spec.length,chord:u=>spec.length*(.018+.21*Math.sin(pi*u)),thickness:.15,twist:spec.twist,rows:12,cols:6})
     const blade=ctx.mesh(joint,id+'b'+j,f.geometry,material)
     const k=j-(spec.bladeCount-1)/2
     ctx.key(blade,'quaternion',t=>ctx.q(.3*k,.08*k+.25*k*at(t),.2*at(t)))
   }
   return joint
 }
 return {fan,plate,foil,fork,gait,fit,resolve,shadows,shade:job=>shadows.push(job)}
}
