export const worlds={
 iceSea:{title:'冰下深海',label:'压力',effect:'外膜收紧，光囊退入内腔',tint:0x6ee9ec,bg:'#134858',cost:'外膜开放面积',verb:'加压'},
 cave:{title:'无光洞穴',label:'回声',effect:'触须先感知，声波沿支路传递',tint:0xffbf7b,bg:'#493248',cost:'探测等待',verb:'发出回声'},
 orbit:{title:'微重力',label:'牵引',effect:'外缘向浮标伸展，内腔反向配平',tint:0xd5c0ff,bg:'#312c5a',cost:'交接行程',verb:'牵引'},
 gale:{title:'强风星球',label:'阵风',effect:'迎风侧折叠，背风侧延迟回收',tint:0xf9e2a6,bg:'#725344',cost:'迎风投影',verb:'施加阵风'},
 terminator:{title:'永昼永夜交界',label:'热锋',effect:'受热面先收，反光层沿环翻转',tint:0xff9c68,bg:'#522b37',cost:'热面暴露',verb:'推入热锋'}
}
export function sampleWorld(world,point){
 const delta=point.map((x,i)=>x-world.position[i])
 const d=Math.hypot(...delta),r=world.radius
 const fall=Math.max(0,1-d/r)**2
 let energy=world.strength*fall
 let deflection=0
 if(world.id==='cave'){
  const [x,y]=world.position,[dx,dy]=delta
  const t=Math.min(1,Math.max(0,((world.rock-x)*dx+(.32-y)*dy)/(dx*dx+dy*dy+1e-8)))
  const offset=x+t*dx-world.rock
  const shadow=Math.max(0,1-Math.hypot(offset,y+t*dy-.32)/.52)
  deflection=Math.sign(offset||1)*shadow*world.strength
  energy*=1-.94*shadow
 }
 const direction=world.direction??[1,0,0]
 return {distance:d,energy,deflection,flow:direction.map(x=>x*energy),resource:fall*(world.resource??1)}
}
export function movingSource(input,habitat){
 const x=(input.sourceX-.5)*5.2,y=(input.sourceY-.5)*5.2
 const n=Math.hypot(x,y)||1
 return {id:input.world??habitat.id,rock:((input.rock??.85)-.5)*4.4,position:[x,y,.22],direction:[-x/n,-y/n,0],strength:input.strength,radius:habitat.radius??2.5,resource:input.resource}
}
export function response(field,role,side){
 const {energy:e}=field
 const sensitive=role==='sensor'?1.6:1
 return {
  iceSea:[-.08*e,.39*e,.08*e],
  cave:[.38*e*sensitive,.28*e*sensitive,-.35*e+.68*(field.deflection??0)],
  orbit:[.48*e,-.16*e,-.41*side*e],
  gale:[-.34*e,.87*e,.31*side*e],
  terminator:[-.16*e,.43*e,1.14*e]
 }
}
