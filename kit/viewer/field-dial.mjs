// Project instruments render measured values only. Coordinates in the acoustic
// plot are relative to the sensor; neither direction nor distance is predicted.
export function dial(parent,t,kind,form){
 const type=t.presentation?.readout??(kind==='ice'?'echo':kind==='cave'?'section':t.surfaces?.length?'arc':kind==='orbit'?'bearing':null)
 if(!['echo','section','arc','bearing','travel','load','fold','pulse','compass','differential'].includes(type))return
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
 parent.dataset.readout=type
 canvas.width=368;canvas.height=206;canvas.className='siteDial'
 canvas.setAttribute('aria-hidden','true')
 parent.prepend(canvas)
 const ink=t.presentation?.accent??(type==='arc'?'#74341a':type==='section'?'#ffc484':'#9ff5ff')
 const pi=Math.PI
 function line(path,a=1,w=1){
  ctx.beginPath();ctx.globalAlpha=a;ctx.lineWidth=w;ctx.strokeStyle=ink
  path.forEach(([x,y])=>ctx.lineTo(x,y));ctx.stroke()
 }
 function arc(x,y,r,start,end,a,w=1){
  ctx.beginPath();ctx.lineWidth=w;ctx.globalAlpha=a;ctx.strokeStyle=ink
  ctx.arc(x,y,r,start,end);ctx.stroke()
 }
 const point=(x,y,r,a)=>[x+r*Math.cos(a),y+r*Math.sin(a)]
 let previous
 return s=>{
  const key=[s.tick,s.result.locked,s.result.response,s.result.trace,s.input[t.interaction?.channel],s.input[t.control.scan],s.result.illumination,s.result.clearance,s.input[t.branch?.input],...Object.values(s.objects).flat()].join('/')
  if(previous===key)return
  previous=key
  ctx.setTransform(2,0,0,2,0,0);ctx.clearRect(0,0,184,103)
  if(type==='differential'){
   const sweep=u=>-Math.PI/2+(u-.5)*2.12
   const at=(r,u)=>point(92,94,r,sweep(u))
   for(let i=0;i<=40;i++)line([at(i%5?78:72,i/40),at(82,i/40)],.72,i%5?.7:1.5)
   const keys=t.presentation.needles??[]
   keys.slice(0,3).forEach((k,i)=>{
    const u=s.input[k]
    if(!Number.isFinite(u))return
    arc(92,94,67-9*i,sweep(0),sweep(u),.34,2)
    line([at(24,u),at(74-10*i,u)],i===1?1:.63,i===1?3:1.5)
    arc(...at(67-9*i,u),2.2,0,2*pi,1,1.8)
   })
   arc(92,94,19,pi,2*pi,.64)
   return
  }
  if(form==='fulcrum'){
   const pos=s.result.response??0
   const alpha=-pos*.58
   arc(91,54,74,-.69,.1,.65,1)
   for(let i=0;i<=10;i++)line([point(91,54,68,-i*.061),point(91,54,i%5?73:77,-i*.061)],.72)
   line([[78,77],[91,54],[104,77],[78,77]],1,2)
   line([point(91,54,-70,alpha),point(91,54,70,alpha)],1,4)
   arc(91,54,6,0,pi*2,1,2)
  }else if(form==='occlusion'){
   for(const [i,o] of (s.samples??[]).entries()){
    const x=8+(i+.5)*167/s.samples.length
    line([[x,15],[x,o.blocker?29:78]],o.blocker?.28:1,Math.min(12,127/s.samples.length))
   }
   line([[7,83],[177,83]],.72)
  }else if(type==='compass'){
   const opening=s.result.response??0, bank=s.input.trim??.5
   for(let i=-16;i<=16;i++){
    const x=92+i*5,y=56+Math.abs(i)*.72
    line([[x,y],[x,y+(i%4?5:11)]],i%4?.37:.95)
   }
   const e=point(92,55,41,-pi*.5+(opening-.5)*1.9)
   line([[75,56],[92,48],[109,56]],.9,2);line([[92,55],e],1,2)
   line([[9,33+17*(bank-.5)],[175,33-17*(bank-.5)]],.6)
  }else if(type==='travel'){
   for(const y of [43,73]){
    line([[7,y],[177,y]],.38,2)
    for(let j=0;j<=20;j++)line([[7+j*8.5,y],[7+j*8.5,y+(j%5?5:12)]],.65)
    line([[7,y],[7+170*s.result.response,y]],.9,3)
   }
   const x=7+170*s.result.response
   line([[x,34],[x,78]],1,3)
   if(s.result.locked)line([[x-8,25],[x-3,30],[x+9,16]],1,3)
  }else if(type==='load'){
   const loads=s.loads??[]
   for(const [j,p] of loads.entries()){
    const x=14+j*155/Math.max(1,loads.length-1),q=Number(p.load??p.force??p)
    line([[x,84],[x,82-66*(Number.isFinite(q)?Math.min(q*3,1):0)]],.9,8)
   }
   line([[6,87],[178,87]],.65)
  }else if(type==='fold'||type==='pulse'){
   const vals=s.trace?.cells??[]
   if(type==='pulse'){
     for(const r of [17,27,38])arc(92,52,r,0,2*pi,.28)
     for(let k=0;k<48;k++)line([point(92,52,43,k*pi/24),point(92,52,k%6?45:50,k*pi/24)],.7)
     if(vals.length>1)line(vals.map((v,i)=>point(92,52,20+22*v,2*pi*i/(vals.length-1)-pi/2)),.96,2)
     for(const [i,x] of (s.result.localFlow??[]).entries())arc(92,52,29+i*4,i*2,i*2+Math.abs(x)*5,.88,2)
    }
   else{
    const a=Math.PI*.5*(1-(s.result.response??0))
    for(let j=0;j<6;j++)line([[8+28*j,81],[22+28*j,70-55*Math.sin(a)],[36+28*j,81]],.5+.08*j,1.4)
   }
  }else if(type==='echo'){
   const x=92,y=94
   for(let j=1;j<=4;j++)arc(x,y,21*j,pi,2*pi,.16+j*.09)
   for(let j=0;j<=40;j++){
    const a=pi*(1+j/40)
    line([point(x,y,j%5?82:77,a),point(x,y,85,a)],.76)
   }
   line([[5,94],[179,94]],.63)
   for(const [j,p] of s.probes.entries()){
    const a=pi*1.5+Math.atan2(p.dir[2],Math.abs(p.dir[0]))
    const end=point(x,y,Math.min(80,80*(p.block?.distance??t.sensors[j].limit)/(t.sensors[j].limit||13)),a)
    line([[x,y],end],.92,1.5)
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&p.block){
     // Display sweep only. The solver measures the ray instantly.
     const reach=Math.hypot(end[0]-x,end[1]-y)
     const travel=1-Math.abs(1-2*((s.tick%72)/72))
     arc(x,y,Math.max(1,reach*travel),a-.105,a+.105,.85,3)
    }
    for(const h of [p.block,...p.edges])if(h){
     const angle=1.5*pi+Math.atan2(h.point[2]-p.at[2],Math.abs(h.point[0]-p.at[0]))
     const range=Math.min(80,80*h.distance/(t.sensors[j].limit||13))
     arc(x,y,Math.max(2,range),angle-.07,angle+.07,1,3)
    }
   }
  }else if(type==='arc'){
   const x=92,y=93
   for(let i=0;i<12;i++){
    const a=pi+i*pi/12,lit=s.samples[i]
    arc(x,y,71,a+.025,a+pi/12-.025,lit?.blocker ? .14 : .23+.77*(lit?.gain??0),15)
    line([point(x,y,82,a),point(x,y,87,a)],.8)
   }
   arc(x,y,55,pi,2*pi,.38)
   const angle=pi*(1+(s.input[t.irradiance?.shutters]??0))
   line([point(x,y,8,angle),point(x,y,58,angle)],1,1.6)
   arc(x,y,4,0,2*pi,1,2)
  }else if(type==='section'){
   const [left,right]=[-1,1].map(side=>Math.max(0,Math.min(72,30*(s.sideGap?.[side]??2.4))))
   for(const sign of [-1,1]){
    const inner=92+sign*(14+(sign<0?left:right))
    for(let j=0;j<6;j++)line([[inner+sign*j*4,10],[inner+sign*(j*4-3),44],[inner+sign*(j*4+2),82]],1-j*.14)
   }
   const w=Math.min(32,(s.result.width??2)*6)
   line([[92-w,53],[92,27],[92+w,53],[92,71],[92-w,53]],1,2)
   line([[92-w,53],[78-left,53]],.65);line([[92+w,53],[106+right,53]],.65)
   line([[40,94],[144,94]],.32)
   line([[40,94],[40+104*(s.result.energy??0),94]],1,4)
  }else{
   for(const r of [16,32,45])arc(92,51,r,0,2*pi,.45)
   const to=s.objects[t.target],u=to.map((n,i)=>n-s.position[i])
   const scale=42/Math.max(1,Math.hypot(u[1],u[2]))
   line([[43,51],[141,51]],.4);line([[92,2],[92,100]],.4)
   arc(92+u[2]*scale,51-u[1]*scale,4,0,2*pi,1,2)
  }
 }
}

